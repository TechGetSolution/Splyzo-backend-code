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
  check('categories 8', r.status === 200 && r.j.data.length === 8, r.j && r.j.data.length);
  r = await call('GET', '/api/v1/suppliers');
  check('suppliers approved only', r.status === 200 && r.j.data.length === 4 && r.j.data.every(s => s.status === 'APPROVED'), r.j && r.j.data.map(s => s.id));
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
  check('admin stats', r.status === 200 && r.j.data.totalSuppliers === 5 && r.j.data.totalOrders >= 4, r.j && r.j.data.totalOrders);
  r = await call('GET', '/api/v1/admin/payments', undefined, adm);
  check('admin payments has COD pending', r.j.data.some(p => p.orderId === orderId && p.status === 'PENDING' && p.provider === 'cod'), r.j.data.slice(0, 2));

  // online demo payment
  r = await call('POST', '/api/v1/orders', { items: [{ productId: 'prod-bricks-red', quantity: 1000 }], address: 'x', contactName: 'Demo', contactPhone: '9876543210', paymentMethod: 'ONLINE' }, cust);
  check('order ONLINE (demo=PAID / razorpay=PENDING)', r.status === 201 && r.j.data.payment && ['PAID', 'PENDING'].includes(r.j.data.payment.status), r.j && r.j.data.payment);
  console.log('  online payment:', JSON.stringify(r.j.data.payment));

  console.log(`\nRESULT: ${pass} pass, ${fail} fail`);
  if (server) server.kill();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERROR', e); process.exit(2); });
