'use strict';
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { DB_MODE, store } = require('./store');
const sms = require('./providers/sms');
const payment = require('./providers/payment');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-in-production';
const OTP_TTL_MS = Number(process.env.OTP_TTL_MINUTES || 5) * 60 * 1000;
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
// rawBody Razorpay webhook signature verify ke liye chahiye.
app.use(express.json({ limit: '1mb', verify: (req, res, buf) => { req.rawBody = buf; } }));

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const fail = (res, status, message) => res.status(status).json({ success: false, error: message });
// Async route wrapper: store/provider error seedha error handler tak.
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const publicUser = (u) => u && ({ id: u.id, name: u.name, phone: u.phone, role: u.role, supplierId: u.supplierId || null, address: u.address || null, createdAt: u.createdAt });
const publicPayment = (p) => p && ({
  id: p.id, orderId: p.orderId, amount: p.amount, method: p.method, status: p.status,
  provider: p.provider, providerRef: p.providerRef || null, providerOrderId: p.providerOrderId || null,
});
const enrichProduct = (p, categories, suppliers) => {
  const c = categories.find((x) => x.id === p.categoryId);
  const s = suppliers.find((x) => x.id === p.supplierId);
  return { ...p, inStock: p.stock > 0, categoryName: c ? c.name : null, supplierName: s ? s.name : null };
};
async function enrichedProducts() {
  const [products, categories, suppliers] = await Promise.all([
    store.listProducts(), store.listCategories(), store.listSuppliers(),
  ]);
  return { products, categories, suppliers, enriched: products.map((p) => enrichProduct(p, categories, suppliers)) };
}

const auth = h(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return fail(res, 401, 'Login zaroori hai (token missing)');
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (e) { return fail(res, 401, 'Token invalid ya expire ho gaya'); }
  const user = await store.getUserById(payload.sub);
  if (!user) return fail(res, 401, 'User nahi mila');
  req.user = user;
  return next();
});
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : fail(res, 403, `Ye kaam sirf ${roles.join('/')} kar sakta hai`);

const api = express.Router();

// ---------- Health ----------
const health = (req, res) => {
  const smsCfg = sms.smsConfig();
  const payCfg = payment.paymentConfig();
  return ok(res, {
    status: 'ok', service: 'splyzo-backend', version: '1.0.0', dbMode: DB_MODE,
    otpDemoMode: smsCfg.mode === 'demo',
    smsProvider: smsCfg.mode === 'demo' ? 'demo' : smsCfg.provider,
    paymentProvider: payCfg.mode === 'demo' ? 'demo' : payCfg.provider,
    time: new Date().toISOString(),
  });
};
app.get('/health', health);
api.get('/health', health);

// ---------- Auth (OTP) ----------
// Demo mode: OTP hamesha 123456, koi SMS nahi jata (pehle jaisa hi).
// Real mode: OTP_DEMO_MODE=false + MSG91/Twilio keys. OTP random banta hai,
// hash karke store hota hai (5 min expiry), SMS provider se jata hai.
api.post('/auth/request-otp', h(async (req, res) => {
  const { phone, role = 'customer' } = req.body || {};
  if (!/^[6-9]\d{9}$/.test(String(phone || ''))) return fail(res, 400, 'Sahi 10-digit mobile number do');
  if (!['customer', 'supplier', 'admin'].includes(role)) return fail(res, 400, 'Role customer/supplier/admin hona chahiye');
  const cfg = sms.smsConfig();
  if (cfg.mode === 'demo') {
    return ok(res, { phone, message: `Demo mode: OTP ${sms.DEMO_OTP} use karo (koi SMS nahi gaya)`, demoOtp: sms.DEMO_OTP });
  }
  if (cfg.mode === 'unconfigured') {
    return fail(res, 503, 'SMS provider configured nahi hai. .env mein MSG91 (MSG91_AUTH_KEY + MSG91_TEMPLATE_ID) ya Twilio keys do, ya demo ke liye OTP_DEMO_MODE=true rakho.');
  }
  const otp = sms.generateOtp();
  await store.saveOtpChallenge(String(phone), role, sms.hashOtp(String(phone), role, otp), new Date(Date.now() + OTP_TTL_MS));
  try {
    await sms.sendOtpSms(String(phone), otp);
  } catch (e) {
    await store.deleteOtpChallenge(String(phone), role);
    throw e;
  }
  return ok(res, { phone, message: 'OTP SMS se bheja gaya' });
}));

api.post('/auth/verify-otp', h(async (req, res) => {
  const { phone, otp, role = 'customer', name } = req.body || {};
  if (!/^[6-9]\d{9}$/.test(String(phone || ''))) return fail(res, 400, 'Sahi 10-digit mobile number do');
  if (!['customer', 'supplier', 'admin'].includes(role)) return fail(res, 400, 'Role galat hai');
  const cfg = sms.smsConfig();
  if (cfg.mode === 'demo') {
    if (String(otp) !== sms.DEMO_OTP) return fail(res, 401, `Galat OTP. Demo OTP ${sms.DEMO_OTP} hai`);
  } else if (cfg.mode === 'unconfigured') {
    return fail(res, 503, 'SMS provider configured nahi hai. .env mein MSG91/Twilio keys do, ya demo ke liye OTP_DEMO_MODE=true rakho.');
  } else {
    const challenge = await store.getOtpChallenge(String(phone), role);
    if (!challenge) return fail(res, 401, 'OTP nahi mila, pehle OTP maango');
    if (new Date(challenge.expiresAt).getTime() < Date.now()) {
      await store.deleteOtpChallenge(String(phone), role);
      return fail(res, 401, 'OTP expire ho gaya, naya OTP maango');
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      await store.deleteOtpChallenge(String(phone), role);
      return fail(res, 429, 'Bahut zyada galat try. Naya OTP maango');
    }
    if (!sms.otpMatches(String(phone), role, String(otp), challenge.codeHash)) {
      await store.incrementOtpAttempts(String(phone), role);
      return fail(res, 401, 'Galat OTP');
    }
    await store.deleteOtpChallenge(String(phone), role);
  }
  let user = await store.getUserByPhoneRole(String(phone), role);
  if (!user) {
    user = await store.createUser({ name, phone: String(phone), role });
  } else if (name) {
    user = await store.updateUser(user.id, { name });
  }
  const token = jwt.sign({ sub: user.id, role: user.role, phone: user.phone }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  return ok(res, { token, user: publicUser(user) });
}));

api.get('/me', auth, (req, res) => ok(res, publicUser(req.user)));
api.patch('/me', auth, h(async (req, res) => {
  const { name, address } = req.body || {};
  const user = await store.updateUser(req.user.id, { name, address });
  return ok(res, publicUser(user));
}));

// ---------- Categories / Suppliers / Products (public) ----------
api.get('/categories', h(async (req, res) => ok(res, await store.listCategories())));

api.get('/suppliers', h(async (req, res) => {
  let list = (await store.listSuppliers()).filter((s) => s.status === 'APPROVED');
  const { search, openNow, topRated, category } = req.query;
  if (search) list = list.filter((s) => (s.name + s.area).toLowerCase().includes(String(search).toLowerCase()));
  if (openNow === 'true') list = list.filter((s) => s.openNow);
  if (category) list = list.filter((s) => s.categories.includes(String(category)));
  if (topRated === 'true') list = [...list].sort((a, b) => b.rating - a.rating);
  return ok(res, list);
}));
api.get('/suppliers/:id', h(async (req, res) => {
  const s = await store.getSupplier(req.params.id);
  if (!s) return fail(res, 404, 'Supplier nahi mila');
  const { enriched } = await enrichedProducts();
  return ok(res, { ...s, products: enriched.filter((p) => p.supplierId === s.id) });
}));

api.get('/products', h(async (req, res) => {
  const { categories, enriched } = await enrichedProducts();
  let list = enriched;
  const { search, categoryId, supplierId, inStock } = req.query;
  if (search) list = list.filter((p) => (p.name + ' ' + p.brand + ' ' + (p.categoryName || '')).toLowerCase().includes(String(search).toLowerCase()));
  if (categoryId) list = list.filter((p) => p.categoryId === categoryId || categories.find((c) => c.slug === categoryId)?.id === p.categoryId);
  if (supplierId) list = list.filter((p) => p.supplierId === supplierId);
  if (inStock === 'true') list = list.filter((p) => p.inStock);
  return ok(res, list);
}));
api.get('/products/:id', h(async (req, res) => {
  const p = await store.getProduct(req.params.id);
  if (!p) return fail(res, 404, 'Product nahi mila');
  const [categories, suppliers] = await Promise.all([store.listCategories(), store.listSuppliers()]);
  return ok(res, enrichProduct(p, categories, suppliers));
}));

// ---------- Orders ----------
const FLOW = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
api.post('/orders', auth, h(async (req, res) => {
  const { items, address, contactName, contactPhone, paymentMethod = 'COD' } = req.body || {};
  if (!Array.isArray(items) || !items.length) return fail(res, 400, 'Cart khaali hai, items do');
  if (!address || !contactName || !contactPhone) return fail(res, 400, 'address, contactName, contactPhone zaroori hain');
  const products = await store.listProducts();
  const lines = [];
  for (const it of items) {
    const p = products.find((x) => x.id === it.productId);
    if (!p) return fail(res, 400, `Product nahi mila: ${it.productId}`);
    const qty = Number(it.quantity);
    if (!qty || qty <= 0) return fail(res, 400, 'Quantity sahi do');
    if (qty > p.stock) return fail(res, 400, `${p.name} ka stock sirf ${p.stock} ${p.unit} hai`);
    lines.push({ productId: p.id, name: p.name, price: p.price, quantity: qty, unit: p.unit, supplierId: p.supplierId });
  }
  const settings = await store.getSettings();
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const deliveryFee = subtotal >= settings.freeDeliveryAbove ? 0 : settings.deliveryFee;
  const total = subtotal + deliveryFee;

  // Payment: COD = delivery par. ONLINE + Razorpay keys = Razorpay order,
  // payment PENDING rahega jab tak verify/webhook na ho. ONLINE bina keys =
  // demo-gateway PAID (pehle jaisa, real paisa nahi katega).
  let payInfo;
  let checkout = null;
  if (paymentMethod === 'ONLINE') {
    const cfg = payment.paymentConfig();
    if (cfg.mode === 'real') {
      const rzOrder = await payment.createRazorpayOrder({
        amountInr: total,
        receipt: `splyzo_${Date.now()}`,
        notes: { customerId: req.user.id, customerPhone: String(contactPhone) },
      });
      payInfo = { status: 'PENDING', provider: 'razorpay', providerRef: null, providerOrderId: rzOrder.id };
      checkout = { provider: 'razorpay', keyId: cfg.keyId, razorpayOrderId: rzOrder.id, amount: rzOrder.amount, currency: rzOrder.currency };
    } else if (cfg.mode === 'unconfigured') {
      return fail(res, 503, 'Razorpay configured nahi hai. .env mein RAZORPAY_KEY_ID aur RAZORPAY_KEY_SECRET do, ya PAYMENT_PROVIDER=demo rakho.');
    } else {
      payInfo = { status: 'PAID', provider: 'demo-gateway', providerRef: null, providerOrderId: null };
    }
  } else {
    payInfo = { status: 'PENDING', provider: 'cod', providerRef: null, providerOrderId: null };
  }

  const { order, payment: pay } = await store.createOrder({
    customerId: req.user.id, supplierId: lines[0].supplierId, lines,
    subtotal, deliveryFee, total, address, contactName, contactPhone, paymentMethod,
    payment: payInfo,
  });
  return ok(res, { ...order, payment: publicPayment(pay), ...(checkout ? { checkout } : {}) }, 201);
}));

api.get('/orders', auth, h(async (req, res) => {
  let list = await store.listOrders();
  if (req.user.role === 'customer') list = list.filter((o) => o.customerId === req.user.id);
  if (req.user.role === 'supplier') list = list.filter((o) => o.supplierId === req.user.supplierId);
  if (req.query.status) list = list.filter((o) => o.status === req.query.status);
  return ok(res, list);
}));
api.get('/orders/:id', auth, h(async (req, res) => {
  const o = await store.getOrder(req.params.id);
  if (!o) return fail(res, 404, 'Order nahi mila');
  if (req.user.role === 'customer' && o.customerId !== req.user.id) return fail(res, 403, 'Ye order tumhara nahi hai');
  const pay = await store.getPaymentByOrderId(o.id);
  return ok(res, { ...o, payment: publicPayment(pay) });
}));
api.patch('/orders/:id/status', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const o = await store.getOrder(req.params.id);
  if (!o) return fail(res, 404, 'Order nahi mila');
  if (req.user.role === 'supplier' && o.supplierId !== req.user.supplierId) return fail(res, 403, 'Ye order tumhari shop ka nahi hai');
  const { status } = req.body || {};
  if (![...FLOW, 'CANCELLED'].includes(status)) return fail(res, 400, `Status inme se ho: ${[...FLOW, 'CANCELLED'].join(', ')}`);
  if (o.status === 'DELIVERED' || o.status === 'CANCELLED') return fail(res, 400, `Order pehle se ${o.status} hai, change nahi hoga`);
  if (status !== 'CANCELLED' && FLOW.indexOf(status) < FLOW.indexOf(o.status)) return fail(res, 400, 'Status peeche nahi ja sakta');
  const updated = await store.updateOrderStatus(o.id, status);
  return ok(res, updated);
}));

// ---------- Payments (Razorpay) ----------
// App ko checkout kholne ke liye: provider demo hai ya razorpay, aur keyId (public hai).
api.get('/payments/config', (req, res) => {
  const cfg = payment.paymentConfig();
  return ok(res, {
    provider: cfg.mode === 'demo' ? 'demo' : 'razorpay',
    configured: cfg.mode !== 'unconfigured',
    keyId: cfg.mode === 'real' ? cfg.keyId : null,
    currency: 'INR',
  });
});

// App checkout ke baad signature verify karke payment PAID karo.
api.post('/payments/razorpay/verify', auth, h(async (req, res) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return fail(res, 400, 'orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature zaroori hain');
  }
  const cfg = payment.paymentConfig();
  if (cfg.mode !== 'real') return fail(res, 503, 'Razorpay configured nahi hai (demo mode mein payment pehle se PAID hota hai)');
  const order = await store.getOrder(orderId);
  if (!order) return fail(res, 404, 'Order nahi mila');
  if (req.user.role === 'customer' && order.customerId !== req.user.id) return fail(res, 403, 'Ye order tumhara nahi hai');
  const pay = await store.getPaymentByOrderId(orderId);
  if (!pay) return fail(res, 404, 'Payment nahi mila');
  if (pay.status === 'PAID') return ok(res, { orderId, payment: publicPayment(pay), message: 'Payment pehle se PAID hai' });
  if (pay.providerOrderId !== razorpay_order_id) return fail(res, 400, 'Razorpay order id is order se match nahi karta');
  const valid = payment.verifyCheckoutSignature({
    razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id, signature: razorpay_signature,
  });
  if (!valid) return fail(res, 400, 'Payment signature galat hai');
  const updated = await store.updatePayment(pay.id, { status: 'PAID', providerRef: razorpay_payment_id });
  return ok(res, { orderId, payment: publicPayment(updated) });
}));

// Razorpay webhook: dashboard mein URL = <server>/api/v1/payments/razorpay/webhook,
// secret = RAZORPAY_WEBHOOK_SECRET. payment.captured / order.paid par PAID.
api.post('/payments/razorpay/webhook', h(async (req, res) => {
  const cfg = payment.paymentConfig();
  if (cfg.mode !== 'real' || !cfg.webhookSecret) {
    return fail(res, 503, 'Razorpay webhook configured nahi hai (RAZORPAY_WEBHOOK_SECRET chahiye)');
  }
  const signature = req.headers['x-razorpay-signature'];
  if (!payment.verifyWebhookSignature(req.rawBody || Buffer.from(''), signature)) {
    return fail(res, 400, 'Webhook signature galat hai');
  }
  const event = req.body?.event;
  const entity = req.body?.payload?.payment?.entity;
  if (entity && entity.order_id) {
    const pay = await store.getPaymentByProviderOrderId(entity.order_id);
    if (pay && pay.status !== 'PAID') {
      if (event === 'payment.captured' || event === 'order.paid') {
        await store.updatePayment(pay.id, { status: 'PAID', providerRef: entity.id });
      } else if (event === 'payment.failed') {
        await store.updatePayment(pay.id, { status: 'FAILED', providerRef: entity.id });
      }
    }
  }
  return ok(res, { received: true });
}));

// ---------- Bulk Quotes ----------
api.post('/quotes', auth, h(async (req, res) => {
  const { supplierId, material, quantity, unit = 'bag', note, deliveryAddress } = req.body || {};
  if (!material || !quantity) return fail(res, 400, 'material aur quantity zaroori hain');
  const quote = await store.createQuote({
    customerId: req.user.id, supplierId: supplierId || null, material,
    quantity: Number(quantity), unit, note: note || '', deliveryAddress: deliveryAddress || '',
    status: 'PENDING', supplierPrice: null, supplierMessage: null,
  });
  return ok(res, quote, 201);
}));
api.get('/quotes', auth, h(async (req, res) => {
  let list = await store.listQuotes();
  if (req.user.role === 'customer') list = list.filter((q) => q.customerId === req.user.id);
  if (req.user.role === 'supplier') list = list.filter((q) => !q.supplierId || q.supplierId === req.user.supplierId);
  return ok(res, list);
}));
api.patch('/quotes/:id/respond', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const q = await store.getQuote(req.params.id);
  if (!q) return fail(res, 404, 'Quote nahi mila');
  const { price, message, status } = req.body || {};
  const patch = { status: status || 'RESPONDED' };
  if (price !== undefined) patch.supplierPrice = Number(price);
  if (message !== undefined) patch.supplierMessage = message;
  if (!q.supplierId && req.user.supplierId) patch.supplierId = req.user.supplierId;
  return ok(res, await store.updateQuote(q.id, patch));
}));

// ---------- Supplier ----------
api.get('/supplier/dashboard', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const sid = req.user.supplierId;
  const [orders, products, quotes, supplier] = await Promise.all([
    store.listOrders(), store.listProducts(), store.listQuotes(),
    sid ? store.getSupplier(sid) : Promise.resolve(null),
  ]);
  const myOrders = orders.filter((o) => o.supplierId === sid);
  const myProducts = products.filter((p) => p.supplierId === sid);
  return ok(res, {
    supplier: supplier || null,
    totalOrders: myOrders.length,
    pendingOrders: myOrders.filter((o) => o.status === 'PLACED').length,
    totalProducts: myProducts.length,
    lowStock: myProducts.filter((p) => p.stock < 50).length,
    earnings: myOrders.filter((o) => o.status === 'DELIVERED').reduce((s, o) => s + o.total, 0),
    totalSales: myOrders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + o.total, 0),
    pendingQuotes: quotes.filter((q) => q.supplierId === sid && q.status === 'PENDING').length,
    recentOrders: myOrders.slice(0, 5),
  });
}));
api.post('/supplier/products', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const { name, brand = '', categoryId, price, mrp, unit = 'piece', stock = 0, description } = req.body || {};
  if (!name || !categoryId || price === undefined) return fail(res, 400, 'name, categoryId, price zaroori hain');
  const p = await store.createProduct({
    name, brand, categoryId, supplierId: req.user.supplierId,
    price: Number(price), mrp: Number(mrp || price), unit, stock: Number(stock),
    rating: 0, imageUrl: null, description: description || '',
  });
  const [categories, suppliers] = await Promise.all([store.listCategories(), store.listSuppliers()]);
  return ok(res, enrichProduct(p, categories, suppliers), 201);
}));
api.patch('/supplier/products/:id', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const p = await store.getProduct(req.params.id);
  if (!p) return fail(res, 404, 'Product nahi mila');
  if (req.user.role === 'supplier' && p.supplierId !== req.user.supplierId) return fail(res, 403, 'Ye product tumhara nahi hai');
  const patch = {};
  ['name', 'brand', 'categoryId', 'unit', 'description'].forEach((k) => { if (req.body[k] !== undefined) patch[k] = req.body[k]; });
  ['price', 'mrp', 'stock'].forEach((k) => { if (req.body[k] !== undefined) patch[k] = Number(req.body[k]); });
  const updated = await store.updateProduct(p.id, patch);
  const [categories, suppliers] = await Promise.all([store.listCategories(), store.listSuppliers()]);
  return ok(res, enrichProduct(updated, categories, suppliers));
}));
api.delete('/supplier/products/:id', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const p = await store.getProduct(req.params.id);
  if (!p) return fail(res, 404, 'Product nahi mila');
  if (req.user.role === 'supplier' && p.supplierId !== req.user.supplierId) return fail(res, 403, 'Ye product tumhara nahi hai');
  await store.deleteProduct(p.id);
  return ok(res, { deleted: true });
}));

// ---------- Admin ----------
api.get('/admin/stats', auth, requireRole('admin'), h(async (req, res) => {
  const [users, suppliers, products, categories, orders, quotes] = await Promise.all([
    store.listUsers(), store.listSuppliers(), store.listProducts(),
    store.listCategories(), store.listOrders(), store.listQuotes(),
  ]);
  return ok(res, {
    totalUsers: users.length,
    totalCustomers: users.filter((u) => u.role === 'customer').length,
    totalSuppliers: suppliers.length,
    pendingSuppliers: suppliers.filter((s) => s.status === 'PENDING').length,
    totalProducts: products.length,
    totalCategories: categories.length,
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === 'PLACED').length,
    deliveredOrders: orders.filter((o) => o.status === 'DELIVERED').length,
    totalRevenue: orders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + o.total, 0),
    totalQuotes: quotes.length,
    pendingQuotes: quotes.filter((q) => q.status === 'PENDING').length,
    ordersByStatus: FLOW.concat('CANCELLED').map((st) => ({ status: st, count: orders.filter((o) => o.status === st).length })),
    recentOrders: orders.slice(0, 5),
  });
}));
api.get('/admin/users', auth, requireRole('admin'), h(async (req, res) => {
  let list = (await store.listUsers()).map(publicUser);
  if (req.query.role) list = list.filter((u) => u.role === req.query.role);
  return ok(res, list);
}));
api.get('/admin/suppliers', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listSuppliers())));
api.patch('/admin/suppliers/:id/approve', auth, requireRole('admin'), h(async (req, res) => {
  const s = await store.getSupplier(req.params.id);
  if (!s) return fail(res, 404, 'Supplier nahi mila');
  const approved = req.body?.approved !== false && req.body?.status !== 'REJECTED';
  return ok(res, await store.updateSupplierStatus(s.id, approved ? 'APPROVED' : 'REJECTED', approved));
}));
api.patch('/admin/suppliers/:id/reject', auth, requireRole('admin'), h(async (req, res) => {
  const s = await store.getSupplier(req.params.id);
  if (!s) return fail(res, 404, 'Supplier nahi mila');
  return ok(res, await store.updateSupplierStatus(s.id, 'REJECTED', false));
}));
api.post('/admin/categories', auth, requireRole('admin'), h(async (req, res) => {
  const { name, icon = '📦' } = req.body || {};
  if (!name) return fail(res, 400, 'Category name do');
  return ok(res, await store.createCategory({ name, icon }), 201);
}));
api.patch('/admin/categories/:id', auth, requireRole('admin'), h(async (req, res) => {
  const c = await store.updateCategory(req.params.id, { name: req.body?.name, icon: req.body?.icon });
  return c ? ok(res, c) : fail(res, 404, 'Category nahi mili');
}));
api.delete('/admin/categories/:id', auth, requireRole('admin'), h(async (req, res) => {
  const deleted = await store.deleteCategory(req.params.id);
  return deleted ? ok(res, { deleted: true }) : fail(res, 404, 'Category nahi mili');
}));
api.get('/admin/orders', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listOrders())));
api.get('/admin/payments', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listPayments())));
api.get('/admin/quotes', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listQuotes())));
api.get('/admin/products', auth, requireRole('admin'), h(async (req, res) => {
  const { enriched } = await enrichedProducts();
  return ok(res, enriched);
}));
api.delete('/admin/products/:id', auth, requireRole('admin'), h(async (req, res) => {
  const deleted = await store.deleteProduct(req.params.id);
  return deleted ? ok(res, { deleted: true }) : fail(res, 404, 'Product nahi mila');
}));
api.get('/admin/banners', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listBanners())));
api.get('/banners', h(async (req, res) => ok(res, (await store.listBanners()).filter((b) => b.active))));
api.get('/admin/settings', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.getSettings())));
api.patch('/admin/settings', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.updateSettings(req.body || {}))));

app.use('/api/v1', api);
app.get('/', (req, res) => {
  const cfg = sms.smsConfig();
  return ok(res, {
    service: 'Splyzo API', health: '/health', base: '/api/v1',
    demoOtp: cfg.mode === 'demo' ? sms.DEMO_OTP : undefined,
  });
});
app.use((req, res) => fail(res, 404, `Route nahi mila: ${req.method} ${req.originalUrl}`));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => fail(res, err.status || 500, err.message || 'Server error'));

module.exports = app;
