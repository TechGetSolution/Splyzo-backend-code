'use strict';
// Smoke test: health, OTP auth, categories/suppliers/products, order, stock,
// supplier status, quote, admin stats/payments, online demo payment.
// Chalao:  npm test                      (apna memory-mode server khud uthayega)
//     ya:  BASE=http://localhost:4000 npm test   (pehle se chalte server par)
// Prisma mode test: DB_MODE=prisma DATABASE_URL=... npm test
const { spawn } = require('child_process');
const path = require('path');
let server = null;
let BASE = process.env.BASE;
if (!BASE) {
  const port = process.env.TEST_PORT || '4019';
  BASE = `http://localhost:${port}`;
  server = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'index.js')], {
    env: { ...process.env, PORT: port, DB_MODE: process.env.DB_MODE || 'memory' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => process.stdout.write('[server] ' + d));
  server.stderr.on('data', (d) => process.stderr.write('[server] ' + d));
}
async function waitForHealth() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/health'); if (r.ok) return; } catch (e) {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server start nahi hua: ' + BASE);
}

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra ? JSON.stringify(extra).slice(0, 300) : ''); }
}
async function call(method, path, body, token, headers) {
  const r = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(headers || {}) },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
  });
  let j = null; try { j = await r.json(); } catch (e) {}
  return { status: r.status, j };
}
(async () => {
  await waitForHealth();
  let r = await call('GET', '/health');
  check('health', r.status === 200 && r.j.data.status === 'ok', r.j);
  console.log('  dbMode=', r.j && r.j.data.dbMode, 'otpDemo=', r.j && r.j.data.otpDemoMode, 'sms=', r.j && r.j.data.smsProvider, 'payment=', r.j && r.j.data.paymentProvider);

  r = await call('POST', '/api/v1/auth/request-otp', { phone: '9876543210', role: 'customer' });
  check('request-otp demo', r.status === 200 && r.j.data.demoOtp === '123456', r.j);
  r = await call('POST', '/api/v1/auth/verify-otp', { phone: '9876543210', otp: '000000', role: 'customer' });
  check('verify-otp wrong rejected', r.status === 401, r.j);
  r = await call('POST', '/api/v1/auth/verify-otp', { phone: '9876543210', otp: '123456', role: 'customer' });
  check('verify-otp customer', r.status === 200 && !!r.j.data.token && r.j.data.user.phone === '9876543210', r.j);
  const cust = r.j.data.token;
  r = await call('GET', '/api/v1/me', undefined, cust);
  check('me', r.status === 200 && r.j.data.role === 'customer', r.j);

  r = await call('GET', '/api/v1/categories');
  check('categories 14+', r.status === 200 && r.j.data.length >= 14, r.j && r.j.data.length);
  r = await call('GET', '/api/v1/suppliers');
  check('suppliers approved only', r.status === 200 && r.j.data.length >= 8 && r.j.data.every(s => s.status === 'APPROVED'), r.j && r.j.data.map(s => s.id));
  r = await call('GET', '/api/v1/products?search=cement');
  check('products search cement', r.status === 200 && r.j.data.length >= 2 && !!r.j.data[0].categoryName && !!r.j.data[0].supplierName, r.j && r.j.data.length);
  r = await call('GET', '/api/v1/products/prod-cement-ultratech');
  const stockBefore = r.j.data.stock;
  check('product detail', r.status === 200 && stockBefore > 0, r.j);

  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', quantity: 2 }], address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', paymentMethod: 'COD' }, cust);
  check('order COD placed', r.status === 201 && r.j.data.status === 'PLACED' && r.j.data.subtotal === 770 && r.j.data.deliveryFee === 199 && r.j.data.total === 969, r.j);
  const orderId = r.j.data.id;
  r = await call('GET', '/api/v1/products/prod-cement-ultratech');
  check('stock decremented', r.j.data.stock === stockBefore - 2, r.j.data.stock);
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', quantity: 999999 }], address: 'x', contactName: 'x', contactPhone: '9876543210' }, cust);
  check('order over-stock rejected', r.status === 400, r.j);
  r = await call('GET', '/api/v1/orders', undefined, cust);
  check('my orders has new order', r.j.data.some(o => o.id === orderId), r.j.data.map(o => o.id));

  // supplier flow
  r = await call('POST', '/api/v1/auth/verify-otp', { phone: '9811111111', otp: '123456', role: 'supplier' });
  const sup = r.j.data.token;
  check('supplier login supplierId', r.j.data.user.supplierId === 'sup-sharma', r.j.data.user);
  r = await call('PATCH', `/api/v1/orders/${orderId}/status`, { status: 'CONFIRMED' }, sup);
  check('supplier confirms order', r.status === 200 && r.j.data.status === 'CONFIRMED' && r.j.data.timeline.length >= 2, r.j);
  r = await call('GET', '/api/v1/supplier/dashboard', undefined, sup);
  check('supplier dashboard', r.status === 200 && r.j.data.totalOrders >= 1, r.j);

  // quote + admin
  r = await call('POST', '/api/v1/quotes', { supplierId: 'sup-sharma', material: 'Cement', quantity: 100, unit: 'bag' }, cust);
  check('quote created', r.status === 201 && r.j.data.status === 'PENDING', r.j);
  r = await call('POST', '/api/v1/auth/verify-otp', { phone: '9999999999', otp: '123456', role: 'admin' });
  const adm = r.j.data.token;
  r = await call('GET', '/api/v1/admin/stats', undefined, adm);
  check('admin stats', r.status === 200 && r.j.data.totalSuppliers >= 9 && r.j.data.totalOrders >= 4, r.j && r.j.data.totalOrders);
  r = await call('GET', '/api/v1/admin/payments', undefined, adm);
  check('admin payments has COD pending', r.j.data.some(p => p.orderId === orderId && p.status === 'PENDING' && p.provider === 'cod'), r.j.data.slice(0, 2));

  // online demo payment
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-bricks-red', quantity: 1000 }], address: 'x', contactName: 'Demo', contactPhone: '9876543210', paymentMethod: 'ONLINE' }, cust);
  check('order ONLINE (demo=PAID / razorpay=PENDING)', r.status === 201 && r.j.data.payment && ['PAID', 'PENDING'].includes(r.j.data.payment.status), r.j && r.j.data.payment);
  console.log('  online payment:', JSON.stringify(r.j.data.payment));


  // ---- naye features: catalog flags, services, offers/coupon, delivery type ----
  r = await call('GET', '/api/v1/products?bestSeller=true');
  check('products bestSeller filter', r.status === 200 && r.j.data.length >= 1 && r.j.data.every(p => p.isBestSeller), r.j && r.j.data.length);
  r = await call('GET', '/api/v1/products?trending=true');
  check('products trending filter', r.status === 200 && r.j.data.length >= 1 && r.j.data.every(p => p.isTrending), r.j && r.j.data.length);
  r = await call('GET', '/api/v1/products?onSale=true');
  check('products onSale discountPrice', r.status === 200 && r.j.data.length >= 1 && r.j.data.every(p => p.discountPrice && p.effectivePrice === p.discountPrice && p.discountPercent > 0), r.j && r.j.data.slice(0, 1));
  r = await call('GET', '/api/v1/products/prod-ceiling-light');
  check('out of stock product', r.status === 200 && r.j.data.stock === 0 && r.j.data.inStock === false, r.j);
  r = await call('GET', '/api/v1/products/prod-cement-ultratech');
  check('product deliveryMinutes badge', r.j.data.deliveryMinutes === 30 && r.j.data.effectivePrice === 385, r.j.data);

  r = await call('GET', '/api/v1/services');
  check('services list 6', r.status === 200 && r.j.data.length === 6 && r.j.data.some(x => x.slug === 'plumber' && x.baseCharge > 0), r.j && r.j.data.map(x => x.slug));
  r = await call('POST', '/api/v1/services/bookings', { serviceId: 'svc-electrician', address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', preferredDate: '2026-12-26', preferredTime: '11:00 AM', note: 'Fan lagana hai' }, cust);
  check('service booking created', r.status === 201 && r.j.data.status === 'PENDING' && r.j.data.serviceName === 'Electrician' && r.j.data.charge > 0, r.j);
  const bookingId = r.j.data.id;
  r = await call('GET', '/api/v1/services/bookings', undefined, cust);
  check('my service bookings', r.status === 200 && r.j.data.some(b => b.id === bookingId), r.j && r.j.data.map(b => b.id));
  r = await call('POST', '/api/v1/services/bookings', { serviceId: 'svc-nahi-hai', address: 'x', contactName: 'x', contactPhone: '9876543210' }, cust);
  check('service booking bad service rejected', r.status === 404, r.j);

  r = await call('GET', '/api/v1/offers');
  check('offers + coupons', r.status === 200 && r.j.data.offers.length >= 3 && r.j.data.coupons.some(c => c.code === 'SPL10'), r.j && r.j.data);
  r = await call('POST', '/api/v1/coupons/validate', { code: 'SPL10', subtotal: 1155 });
  check('coupon SPL10 valid', r.status === 200 && r.j.data.valid === true && r.j.data.discount === 116 && r.j.data.finalSubtotal === 1039, r.j);
  r = await call('POST', '/api/v1/coupons/validate', { code: 'GALATCODE', subtotal: 1155 });
  check('coupon invalid', r.status === 200 && r.j.data.valid === false, r.j);
  r = await call('POST', '/api/v1/coupons/validate', { code: 'SPL10', subtotal: 100 });
  check('coupon below min subtotal', r.status === 200 && r.j.data.valid === false, r.j);

  // coupon + standard delivery: 3 bag cement = 1155, discount 116, delivery 199
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', quantity: 3 }], address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', paymentMethod: 'COD', couponCode: 'SPL10', deliveryType: 'STANDARD' }, cust);
  check('order with coupon', r.status === 201 && r.j.data.subtotal === 1155 && r.j.data.discount === 116 && r.j.data.couponCode === 'SPL10' && r.j.data.deliveryFee === 199 && r.j.data.total === 1238, r.j);
  // express delivery: 1 bag = 385, express fee 299, koi minimum quantity nahi
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', quantity: 1 }], address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', paymentMethod: 'COD', deliveryType: 'EXPRESS' }, cust);
  check('order express delivery', r.status === 201 && r.j.data.deliveryType === 'EXPRESS' && r.j.data.deliveryFee === 299 && r.j.data.total === 684, r.j);
  // scheduled + free delivery coupon
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-bricks-red', quantity: 100 }], address: 'x', contactName: 'Demo', contactPhone: '9876543210', paymentMethod: 'COD', couponCode: 'FREEDEL', deliveryType: 'SCHEDULED', scheduledDate: '2026-12-27' }, cust);
  check('order scheduled + FREEDEL', r.status === 201 && r.j.data.deliveryType === 'SCHEDULED' && r.j.data.scheduledDate === '2026-12-27' && r.j.data.deliveryFee === 0 && r.j.data.total === 900, r.j);
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', quantity: 1 }], address: 'x', contactName: 'x', contactPhone: '9876543210', couponCode: 'GALATCODE' }, cust);
  check('order bad coupon rejected', r.status === 400, r.j);
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', quantity: 1 }], address: 'x', contactName: 'x', contactPhone: '9876543210', deliveryType: 'SCHEDULED' }, cust);
  check('order scheduled without date rejected', r.status === 400, r.j);
  // discountPrice wala product order mein sale rate lagega (LED bulb 399)
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-led-bulb', quantity: 2 }], address: 'x', contactName: 'Demo', contactPhone: '9876543210', paymentMethod: 'COD' }, cust);
  check('order uses discountPrice', r.status === 201 && r.j.data.subtotal === 798 && r.j.data.items[0].price === 399, r.j);

  // admin saari service bookings dekh sakta hai + status badal sakta hai
  r = await call('GET', '/api/v1/services/bookings', undefined, adm);
  check('admin all service bookings', r.status === 200 && r.j.data.length >= 2 && r.j.data.some(b => b.id === bookingId), r.j && r.j.data.length);
  r = await call('PATCH', `/api/v1/services/bookings/${bookingId}/status`, { status: 'CONFIRMED' }, adm);
  check('admin confirms booking', r.status === 200 && r.j.data.status === 'CONFIRMED', r.j);


  // ---- advance: nearby, compare, store status, suggestions, variants, tracking ----
  r = await call('GET', '/api/v1/store/status');
  check('store status', r.status === 200 && typeof r.j.data.isOpen === 'boolean' && !!r.j.data.message && r.j.data.totalSuppliers >= 8, r.j);
  r = await call('GET', '/api/v1/suppliers/nearby?lat=28.6139&lng=77.2090&radiusKm=10');
  check('nearby suppliers sorted by distance', r.status === 200 && r.j.data.count >= 8
    && r.j.data.suppliers.every((x, i, a) => i === 0 || a[i - 1].distanceKm <= x.distanceKm)
    && r.j.data.suppliers[0].distanceKm < 2 && typeof r.j.data.suppliers[0].openNow === 'boolean', r.j && r.j.data.suppliers.map(x => [x.name, x.distanceKm]));
  r = await call('GET', '/api/v1/suppliers/nearby?lat=28.6139&lng=77.2090&radiusKm=1');
  check('nearby radius filter', r.status === 200 && r.j.data.suppliers.every(x => x.distanceKm <= 1), r.j && r.j.data.count);
  r = await call('GET', '/api/v1/products/prod-cement-ultratech/compare?lat=28.6139&lng=77.2090&quantity=10');
  check('price compare cement', r.status === 200 && r.j.data.count >= 3
    && r.j.data.results[0].isCheapest === true
    && r.j.data.results.some(x => x.isNearest)
    && r.j.data.results.every(x => x.total === x.itemTotal + x.deliveryCharge), r.j && r.j.data.results.map(x => [x.supplierName, x.price, x.total]));
  r = await call('GET', '/api/v1/compare?search=copper%20wire&lat=28.6139&lng=77.2090');
  check('compare by search', r.status === 200 && r.j.data.count >= 2, r.j && r.j.data.count);
  r = await call('GET', '/api/v1/products');
  check('catalog 60+ products with images+variants', r.j.data.length >= 60
    && r.j.data.every(p => !!p.imageUrl)
    && r.j.data.filter(p => p.variants && p.variants.length >= 2).length >= 15, r.j.data.length);

  r = await call('POST', '/api/v1/suggestions', { productName: 'Test Material XYZ', category: 'Tools', quantity: '5' }, cust);
  check('suggest product created', r.status === 201 && r.j.data.status === 'PENDING', r.j);
  const sugId = r.j.data.id;
  r = await call('GET', '/api/v1/suggestions', undefined, adm);
  check('admin suggestions list', r.status === 200 && r.j.data.some(x => x.id === sugId), r.j && r.j.data.length);
  r = await call('GET', '/api/v1/suggestions', undefined, cust);
  check('customer cannot list suggestions', r.status === 403, r.j);
  r = await call('POST', '/api/v1/suggestions', { category: 'Tools' }, cust);
  check('suggest without name rejected', r.status === 400, r.j);

  // variant order: 25kg cement = 210, qty 2 = 420 + delivery 199 = 619
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', variantId: 'v-25kg', quantity: 2 }], address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', paymentMethod: 'COD' }, cust);
  check('order with variant price', r.status === 201 && r.j.data.subtotal === 420 && r.j.data.items[0].variantId === 'v-25kg' && r.j.data.items[0].price === 210 && r.j.data.total === 619, r.j);
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-cement-ultratech', variantId: 'v-galat', quantity: 1 }], address: 'x', contactName: 'x', contactPhone: '9876543210' }, cust);
  check('order bad variant rejected', r.status === 400, r.j);

  // tracking: seed order OUT_FOR_DELIVERY
  r = await call('GET', '/api/v1/orders/ord-1001/tracking', undefined, cust);
  check('tracking seed order', r.status === 200 && r.j.data.status === 'OUT_FOR_DELIVERY'
    && !!r.j.data.currentLocation && !!r.j.data.destination
    && r.j.data.routePoints.length === 5 && r.j.data.etaMinutes === 15
    && r.j.data.deliveryPartner && !!r.j.data.deliveryPartner.name, r.j);
  r = await call('PATCH', '/api/v1/orders/ord-1001/location', { latitude: 28.6155, longitude: 77.2102, etaMinutes: 8 }, sup);
  check('supplier updates location', r.status === 200 && r.j.data.currentLat === 28.6155 && r.j.data.etaMinutes === 8, r.j);
  r = await call('GET', '/api/v1/orders/ord-1001/tracking', undefined, cust);
  check('tracking reflects new location', r.j.data.currentLocation.latitude === 28.6155 && r.j.data.etaMinutes === 8, r.j);
  r = await call('PATCH', '/api/v1/orders/ord-1001/location', { latitude: 28.6, longitude: 77.2 }, cust);
  check('customer cannot update location', r.status === 403, r.j);
  r = await call('GET', '/api/v1/orders/ord-1002/tracking', undefined, cust);
  check('tracking other customer order blocked', r.status === 403, r.j);

  console.log(`\nRESULT: ${pass} pass, ${fail} fail`);
  if (server) server.kill();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERROR', e); process.exit(2); });
