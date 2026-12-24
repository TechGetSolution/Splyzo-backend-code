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
  // discountPrice hai to wahi effective (sale) price hai, warna normal price.
  const effectivePrice = p.discountPrice != null && p.discountPrice < p.price ? p.discountPrice : p.price;
  const base = p.mrp && p.mrp > effectivePrice ? p.mrp : p.price;
  const discountPercent = base > effectivePrice ? Math.round(((base - effectivePrice) / base) * 100) : 0;
  return {
    ...p,
    discountPrice: p.discountPrice ?? null,
    deliveryMinutes: p.deliveryMinutes ?? 240,
    isBestSeller: !!p.isBestSeller,
    isTrending: !!p.isTrending,
    variants: Array.isArray(p.variants) ? p.variants
      : (typeof p.variants === 'string' && p.variants ? JSON.parse(p.variants) : []),
    effectivePrice, discountPercent,
    inStock: p.stock > 0, categoryName: c ? c.name : null, supplierName: s ? s.name : null,
  };
};

// Coupon hisaab: subtotal par discount kitna milega.
async function evaluateCoupon(code, subtotal) {
  const coupon = await store.getCoupon(code);
  if (!coupon) return { valid: false, error: 'Coupon code galat hai' };
  if (subtotal < coupon.minSubtotal) {
    return { valid: false, coupon, error: `Ye coupon Rs ${coupon.minSubtotal}+ ke order par lagega` };
  }
  let discount = 0;
  if (coupon.type === 'PERCENT') discount = Math.min(Math.round((subtotal * coupon.value) / 100), coupon.maxDiscount || Infinity);
  if (coupon.type === 'FLAT') discount = Math.min(coupon.value, subtotal);
  return {
    valid: true, coupon, code: coupon.code, title: coupon.title,
    discount, freeDelivery: !!coupon.freeDelivery,
    finalSubtotal: subtotal - discount,
    message: coupon.freeDelivery ? 'Free delivery lagegi' : `Rs ${discount} ka discount mila`,
  };
}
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


// ---- Nearby / store timing helpers ----
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
const toMinutes = (hhmm, fallback) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};
// Dukaan abhi khuli hai ya nahi (openTime-closeTime se). Demo openNow flag bhi respect hota hai.
function supplierOpenNow(s, at = new Date()) {
  const cur = at.getHours() * 60 + at.getMinutes();
  const open = toMinutes(s.openTime, 8 * 60);
  const close = toMinutes(s.closeTime, 22 * 60);
  const inHours = close > open ? (cur >= open && cur < close) : (cur >= open || cur < close);
  return inHours;
}
async function storeStatus() {
  const settings = await store.getSettings();
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const open = toMinutes(settings.storeOpenTime, 8 * 60);
  const close = toMinutes(settings.storeCloseTime, 22 * 60);
  const isOpen = cur >= open && cur < close;
  const suppliers = (await store.listSuppliers()).filter((x) => x.status === 'APPROVED');
  const openSuppliers = suppliers.filter((x) => supplierOpenNow(x, now)).length;
  return {
    isOpen,
    openTime: settings.storeOpenTime || '08:00',
    closeTime: settings.storeCloseTime || '22:00',
    opensAt: isOpen ? null : (settings.storeOpenTime || '08:00'),
    message: isOpen ? 'Store open hai, 30 minute delivery available hai'
      : `Store is closed. We'll open at ${settings.storeOpenTime || '08:00'}.`,
    deliveryAvailable: isOpen && openSuppliers > 0,
    expressDeliveryMinutes: 30,
    openSuppliers,
    totalSuppliers: suppliers.length,
    areaName: settings.areaName || 'Lal Bazar',
    areaLatitude: settings.areaLatitude ?? null,
    areaLongitude: settings.areaLongitude ?? null,
    serverTime: now.toISOString(),
  };
}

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


// ---------- Store status (home banner / availability pill) ----------
api.get('/store/status', h(async (req, res) => ok(res, await storeStatus())));

// ---------- Nearby suppliers (map + list) ----------
api.get('/suppliers/nearby', h(async (req, res) => {
  const settings = await store.getSettings();
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : Number(settings.areaLatitude);
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : Number(settings.areaLongitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return fail(res, 400, 'lat aur lng sahi number do');
  const radiusKm = req.query.radiusKm !== undefined ? Number(req.query.radiusKm) : 10;
  const now = new Date();
  let list = (await store.listSuppliers())
    .filter((x) => x.status === 'APPROVED')
    .map((x) => {
      const distanceKm = (x.latitude != null && x.longitude != null)
        ? Math.round(haversineKm(lat, lng, x.latitude, x.longitude) * 10) / 10
        : x.distanceKm;
      const openNow = supplierOpenNow(x, now);
      return {
        ...x, distanceKm, openNow,
        etaMinutes: Math.max(15, Math.round(distanceKm * 12) + 10),
        deliveryAvailable: openNow,
      };
    })
    .filter((x) => x.distanceKm <= radiusKm);
  if (req.query.openNow === 'true') list = list.filter((x) => x.openNow);
  if (req.query.category) list = list.filter((x) => x.categories.includes(String(req.query.category)));
  const sort = req.query.sort || 'distance';
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
  else if (sort === 'fastest') list.sort((a, b) => a.etaMinutes - b.etaMinutes);
  else list.sort((a, b) => a.distanceKm - b.distanceKm);
  return ok(res, {
    center: { latitude: lat, longitude: lng },
    radiusKm, count: list.length,
    openCount: list.filter((x) => x.openNow).length,
    suppliers: list,
  });
}));

// ---------- Price compare (wahi material, alag suppliers) ----------
async function compareHandler(req, res) {
  const settings = await store.getSettings();
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : Number(settings.areaLatitude);
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : Number(settings.areaLongitude);
  const quantity = Math.max(1, Number(req.query.quantity) || 1);
  const { enriched, suppliers } = await enrichedProducts();
  let candidates = enriched.filter((p) => p.inStock);
  if (req.params.id) {
    const base = enriched.find((p) => p.id === req.params.id);
    if (!base) return fail(res, 404, 'Product nahi mila');
    // Wahi naam/brand-category wala material dusre suppliers par bhi.
    const key = base.name.toLowerCase().replace(/\s+/g, ' ').trim();
    candidates = candidates.filter((p) => p.categoryId === base.categoryId
      && (p.id === base.id || p.name.toLowerCase().replace(/\s+/g, ' ').trim() === key));
  } else if (req.query.categoryId) {
    candidates = candidates.filter((p) => p.categoryId === req.query.categoryId);
  } else if (req.query.search) {
    const q = String(req.query.search).toLowerCase();
    candidates = candidates.filter((p) => (p.name + ' ' + p.brand).toLowerCase().includes(q));
  } else {
    return fail(res, 400, 'categoryId ya search do, ya /products/:id/compare use karo');
  }
  const now = new Date();
  const rows = candidates.map((p) => {
    const sup = suppliers.find((x) => x.id === p.supplierId) || {};
    const distanceKm = (sup.latitude != null && sup.longitude != null && Number.isFinite(lat))
      ? Math.round(haversineKm(lat, lng, sup.latitude, sup.longitude) * 10) / 10
      : (sup.distanceKm ?? null);
    const deliveryCharge = sup.deliveryCharge ?? 0;
    const itemTotal = p.effectivePrice * quantity;
    return {
      productId: p.id, productName: p.name, brand: p.brand, unit: p.unit,
      price: p.effectivePrice, mrp: p.mrp, discountPercent: p.discountPercent,
      quantity, itemTotal, deliveryCharge, total: itemTotal + deliveryCharge,
      supplierId: p.supplierId, supplierName: sup.name || p.supplierName,
      supplierRating: sup.rating ?? null, distanceKm,
      deliveryMinutes: p.deliveryMinutes,
      etaMinutes: distanceKm != null ? Math.max(15, Math.round(distanceKm * 12) + 10) : p.deliveryMinutes,
      openNow: supplierOpenNow(sup, now),
      variants: p.variants || [],
    };
  }).sort((a, b) => a.total - b.total);
  if (rows.length) {
    rows[0].isCheapest = true;
    const nearest = [...rows].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))[0];
    nearest.isNearest = true;
    const fastest = [...rows].sort((a, b) => a.etaMinutes - b.etaMinutes)[0];
    fastest.isFastest = true;
  }
  return ok(res, { quantity, count: rows.length, results: rows });
}
api.get('/products/:id/compare', h(compareHandler));
api.get('/compare', h(compareHandler));

// ---------- Suggest a product ----------
const optionalAuth = h(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) { req.user = null; return next(); }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET);
    req.user = await store.getUserById(payload.sub);
  } catch (e) { req.user = null; }
  return next();
});
api.post('/suggestions', optionalAuth, h(async (req, res) => {
  const { productName, category, brand, quantity, note } = req.body || {};
  if (!productName || !String(productName).trim()) return fail(res, 400, 'productName zaroori hai');
  const sug = await store.createSuggestion({
    customerId: req.user ? req.user.id : null,
    productName: String(productName).trim(),
    category: category || null, brand: brand || null,
    quantity: quantity !== undefined && quantity !== null ? String(quantity) : null,
    note: note || null,
  });
  return ok(res, { ...sug, message: 'Dhanyavaad! Hamari sourcing team is product ko catalog mein laane ki koshish karegi.' }, 201);
}));
api.get('/suggestions', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listSuggestions())));
api.get('/admin/suggestions', auth, requireRole('admin'), h(async (req, res) => ok(res, await store.listSuggestions())));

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
  const { search, categoryId, supplierId, inStock, bestSeller, trending, onSale } = req.query;
  if (search) list = list.filter((p) => (p.name + ' ' + p.brand + ' ' + (p.categoryName || '')).toLowerCase().includes(String(search).toLowerCase()));
  if (categoryId) list = list.filter((p) => p.categoryId === categoryId || categories.find((c) => c.slug === categoryId)?.id === p.categoryId);
  if (supplierId) list = list.filter((p) => p.supplierId === supplierId);
  if (inStock === 'true') list = list.filter((p) => p.inStock);
  if (bestSeller === 'true') list = list.filter((p) => p.isBestSeller);
  if (trending === 'true') list = list.filter((p) => p.isTrending);
  if (onSale === 'true') list = list.filter((p) => p.discountPrice != null && p.discountPrice < p.price);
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
  const {
    items, address, contactName, contactPhone, paymentMethod = 'COD',
    couponCode, deliveryType = 'STANDARD', scheduledDate,
  } = req.body || {};
  if (!['EXPRESS', 'STANDARD', 'SCHEDULED'].includes(deliveryType)) {
    return fail(res, 400, 'deliveryType EXPRESS, STANDARD ya SCHEDULED hona chahiye');
  }
  if (deliveryType === 'SCHEDULED' && !scheduledDate) {
    return fail(res, 400, 'SCHEDULED delivery ke liye scheduledDate do (YYYY-MM-DD)');
  }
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
    const effectivePrice = p.discountPrice != null && p.discountPrice < p.price ? p.discountPrice : p.price;
    // Variant (pack size) chuna hai to usi ka price/unit lagega.
    let variant = null;
    const variants = Array.isArray(p.variants) ? p.variants
      : (typeof p.variants === 'string' && p.variants ? JSON.parse(p.variants) : []);
    if (it.variantId) {
      variant = variants.find((v) => v.id === it.variantId);
      if (!variant) return fail(res, 400, `${p.name} ka ye pack size nahi hai: ${it.variantId}`);
    }
    lines.push({
      productId: p.id,
      name: variant ? `${p.name} (${variant.label})` : p.name,
      price: variant ? variant.price : effectivePrice,
      quantity: qty,
      unit: variant ? (variant.unit || p.unit) : p.unit,
      variantId: variant ? variant.id : null,
      variantLabel: variant ? variant.label : null,
      supplierId: p.supplierId,
    });
  }
  const settings = await store.getSettings();
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  // Coupon (agar diya hai to sahi hona chahiye, warna order reject).
  let discount = 0;
  let appliedCoupon = null;
  let couponFreeDelivery = false;
  if (couponCode) {
    const result = await evaluateCoupon(couponCode, subtotal);
    if (!result.valid) return fail(res, 400, result.error);
    discount = result.discount;
    appliedCoupon = result.code;
    couponFreeDelivery = result.freeDelivery;
  }
  // Delivery charge: EXPRESS (30 min) hamesha charge, STANDARD/SCHEDULED
  // bade order par free. No minimum quantity - chhota order bhi chalega.
  let deliveryFee;
  if (deliveryType === 'EXPRESS') deliveryFee = settings.expressDeliveryFee ?? 299;
  else if (deliveryType === 'SCHEDULED') deliveryFee = subtotal >= settings.freeDeliveryAbove ? 0 : (settings.scheduledDeliveryFee ?? 99);
  else deliveryFee = subtotal >= settings.freeDeliveryAbove ? 0 : settings.deliveryFee;
  if (couponFreeDelivery) deliveryFee = 0;
  const total = subtotal - discount + deliveryFee;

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
    subtotal, discount, couponCode: appliedCoupon, deliveryType,
    scheduledDate: deliveryType === 'SCHEDULED' ? scheduledDate : null,
    deliveryFee, total, address, contactName, contactPhone, paymentMethod,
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


// ---------- Order tracking (map) ----------
api.get('/orders/:id/tracking', auth, h(async (req, res) => {
  const o = await store.getOrder(req.params.id);
  if (!o) return fail(res, 404, 'Order nahi mila');
  if (req.user.role === 'customer' && o.customerId !== req.user.id) return fail(res, 403, 'Ye order tumhara nahi hai');
  if (req.user.role === 'supplier' && o.supplierId !== req.user.supplierId) return fail(res, 403, 'Ye order tumhari shop ka nahi hai');
  const supplier = o.supplierId ? await store.getSupplier(o.supplierId) : null;
  const settings = await store.getSettings();
  const destLat = o.destinationLat ?? settings.areaLatitude ?? null;
  const destLng = o.destinationLng ?? settings.areaLongitude ?? null;
  const supLat = supplier ? supplier.latitude : null;
  const supLng = supplier ? supplier.longitude : null;
  // Demo simulation: status ke hisaab se truck supplier se ghar ki taraf.
  const progressByStatus = { PLACED: 0, CONFIRMED: 0.05, PACKED: 0.15, OUT_FOR_DELIVERY: 0.55, DELIVERED: 1, CANCELLED: 0 };
  const progress = progressByStatus[o.status] ?? 0;
  let curLat = o.currentLat ?? null;
  let curLng = o.currentLng ?? null;
  if ((curLat == null || curLng == null) && supLat != null && destLat != null) {
    curLat = supLat + (destLat - supLat) * progress;
    curLng = supLng + (destLng - supLng) * progress;
  }
  const remainingKm = (curLat != null && destLat != null)
    ? Math.round(haversineKm(curLat, curLng, destLat, destLng) * 10) / 10 : null;
  const etaMinutes = o.status === 'DELIVERED' ? 0
    : (o.etaMinutes ?? (remainingKm != null ? Math.max(5, Math.round(remainingKm * 12)) : null));
  const routePoints = [];
  if (supLat != null && destLat != null) {
    for (let i = 0; i <= 4; i++) {
      routePoints.push({
        latitude: supLat + (destLat - supLat) * (i / 4),
        longitude: supLng + (destLng - supLng) * (i / 4),
      });
    }
  }
  return ok(res, {
    orderId: o.id, status: o.status, timeline: o.timeline || [],
    deliveryPartner: o.deliveryPartnerName
      ? { name: o.deliveryPartnerName, phone: o.deliveryPartnerPhone } : null,
    supplier: supplier ? { id: supplier.id, name: supplier.name, latitude: supLat, longitude: supLng } : null,
    currentLocation: curLat != null ? { latitude: curLat, longitude: curLng } : null,
    destination: destLat != null ? { latitude: destLat, longitude: destLng, address: o.address } : null,
    routePoints, progress, remainingKm, etaMinutes,
    message: o.status === 'DELIVERED' ? 'Order deliver ho gaya'
      : o.status === 'OUT_FOR_DELIVERY' ? `Order raste mein hai, lagbhag ${etaMinutes} minute mein pahunchega`
        : o.status === 'CANCELLED' ? 'Order cancel ho gaya hai'
          : 'Order taiyaar ho raha hai',
  });
}));
api.patch('/orders/:id/location', auth, requireRole('supplier', 'admin'), h(async (req, res) => {
  const o = await store.getOrder(req.params.id);
  if (!o) return fail(res, 404, 'Order nahi mila');
  if (req.user.role === 'supplier' && o.supplierId !== req.user.supplierId) return fail(res, 403, 'Ye order tumhari shop ka nahi hai');
  const { latitude, longitude, etaMinutes, deliveryPartnerName, deliveryPartnerPhone } = req.body || {};
  const patch = {};
  if (latitude !== undefined) {
    if (!Number.isFinite(Number(latitude))) return fail(res, 400, 'latitude sahi number do');
    patch.currentLat = Number(latitude);
  }
  if (longitude !== undefined) {
    if (!Number.isFinite(Number(longitude))) return fail(res, 400, 'longitude sahi number do');
    patch.currentLng = Number(longitude);
  }
  if (etaMinutes !== undefined) patch.etaMinutes = Math.max(0, Math.round(Number(etaMinutes)));
  if (deliveryPartnerName !== undefined) patch.deliveryPartnerName = deliveryPartnerName;
  if (deliveryPartnerPhone !== undefined) patch.deliveryPartnerPhone = deliveryPartnerPhone;
  if (!Object.keys(patch).length) return fail(res, 400, 'latitude/longitude ya etaMinutes do');
  const updated = await store.updateOrderLocation(o.id, patch);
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


// ---------- Expert Services (professional booking) ----------
api.get('/services', h(async (req, res) => ok(res, await store.listServices())));
api.post('/services/bookings', auth, requireRole('customer'), h(async (req, res) => {
  const { serviceId, address, contactName, contactPhone, preferredDate, preferredTime, note } = req.body || {};
  if (!serviceId) return fail(res, 400, 'serviceId zaroori hai');
  if (!address || !contactName || !contactPhone) return fail(res, 400, 'address, contactName, contactPhone zaroori hain');
  const service = await store.getService(serviceId);
  if (!service) return fail(res, 404, 'Service nahi mili');
  const booking = await store.createServiceBooking({
    customerId: req.user.id, serviceId: service.id, serviceName: service.name,
    charge: service.baseCharge, address, contactName, contactPhone,
    preferredDate: preferredDate || null, preferredTime: preferredTime || null, note: note || '',
  });
  return ok(res, booking, 201);
}));
api.get('/services/bookings', auth, h(async (req, res) => {
  if (req.user.role === 'supplier') return fail(res, 403, 'Service bookings sirf customer/admin dekh sakta hai');
  let list = await store.listServiceBookings();
  if (req.user.role === 'customer') list = list.filter((b) => b.customerId === req.user.id);
  return ok(res, list);
}));
api.patch('/services/bookings/:id/status', auth, requireRole('admin'), h(async (req, res) => {
  const { status } = req.body || {};
  if (!['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    return fail(res, 400, 'Status PENDING, CONFIRMED, COMPLETED ya CANCELLED hona chahiye');
  }
  const updated = await store.updateServiceBookingStatus(req.params.id, status);
  return updated ? ok(res, updated) : fail(res, 404, 'Booking nahi mili');
}));

// ---------- Offers / Coupons ----------
api.get('/offers', h(async (req, res) => {
  const [offers, coupons] = await Promise.all([store.listOffers(), store.listCoupons()]);
  return ok(res, { offers: offers.filter((o) => o.active), coupons: coupons.filter((c) => c.active) });
}));
api.post('/coupons/validate', h(async (req, res) => {
  const { code, subtotal } = req.body || {};
  if (!code) return fail(res, 400, 'Coupon code do');
  const amount = Number(subtotal);
  if (!Number.isFinite(amount) || amount < 0) return fail(res, 400, 'Sahi subtotal do');
  const result = await evaluateCoupon(code, amount);
  const { coupon, ...rest } = result;
  return ok(res, { ...rest, subtotal: amount });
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
  const { name, brand = '', categoryId, price, mrp, discountPrice, deliveryMinutes, isBestSeller, isTrending, unit = 'piece', stock = 0, description } = req.body || {};
  if (!name || !categoryId || price === undefined) return fail(res, 400, 'name, categoryId, price zaroori hain');
  const p = await store.createProduct({
    name, brand, categoryId, supplierId: req.user.supplierId,
    price: Number(price), mrp: Number(mrp || price),
    discountPrice: discountPrice === undefined || discountPrice === null ? null : Number(discountPrice),
    deliveryMinutes: deliveryMinutes === undefined ? 240 : Number(deliveryMinutes),
    isBestSeller: !!isBestSeller, isTrending: !!isTrending,
    unit, stock: Number(stock),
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
  ['price', 'mrp', 'stock', 'deliveryMinutes'].forEach((k) => { if (req.body[k] !== undefined) patch[k] = Number(req.body[k]); });
  if (req.body.discountPrice !== undefined) patch.discountPrice = req.body.discountPrice === null ? null : Number(req.body.discountPrice);
  ['isBestSeller', 'isTrending'].forEach((k) => { if (req.body[k] !== undefined) patch[k] = !!req.body[k]; });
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
