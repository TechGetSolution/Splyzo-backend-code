'use strict';
// In-memory demo store (DB_MODE=memory, default).
// Data RAM mein rehta hai, server restart par seed data wapas aa jata hai.
// Interface prismaStore.js jaisa hi hai, taaki routes dono mode mein same chalein.
const { seed } = require('../seedData');
const { httpError } = require('../providers/sms');

class MemoryStore {
  constructor() {
    this.db = seed();
    // Purane demo payments mein providerOrderId nahi tha — shape ek jaisa rakho.
    this.db.payments.forEach((p) => { if (p.providerOrderId === undefined) p.providerOrderId = null; });
    this.seq = 2000;
    this.otpChallenges = new Map(); // `${phone}:${role}` -> { codeHash, expiresAt, attempts }
  }

  nextId(p) { return `${p}-${++this.seq}`; }

  // ---- Users ----
  async getUserById(id) { return this.db.users.find((u) => u.id === id) || null; }
  async getUserByPhoneRole(phone, role) {
    return this.db.users.find((u) => u.phone === String(phone) && u.role === role) || null;
  }
  async listUsers() { return this.db.users; }
  async createUser({ name, phone, role }) {
    const user = {
      id: this.nextId('usr'), name: name || 'Splyzo User', phone: String(phone), role,
      supplierId: null, address: null, createdAt: new Date().toISOString(),
    };
    this.db.users.push(user);
    return user;
  }
  async updateUser(id, data) {
    const u = await this.getUserById(id);
    if (!u) return null;
    if (data.name) u.name = data.name;
    if (data.address !== undefined) u.address = data.address;
    return u;
  }

  // ---- Categories ----
  async listCategories() { return [...this.db.categories].sort((a, b) => a.sortOrder - b.sortOrder); }
  async createCategory({ name, icon }) {
    const c = {
      id: this.nextId('cat'), name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      icon: icon || '📦', sortOrder: this.db.categories.length + 1,
    };
    this.db.categories.push(c);
    return c;
  }
  async updateCategory(id, { name, icon }) {
    const c = this.db.categories.find((x) => x.id === id);
    if (!c) return null;
    if (name) { c.name = name; c.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
    if (icon) c.icon = icon;
    return c;
  }
  async deleteCategory(id) {
    const i = this.db.categories.findIndex((x) => x.id === id);
    if (i < 0) return false;
    this.db.categories.splice(i, 1);
    return true;
  }

  // ---- Suppliers ----
  async listSuppliers() { return this.db.suppliers; }
  async getSupplier(id) { return this.db.suppliers.find((s) => s.id === id) || null; }
  async updateSupplierStatus(id, status, verified) {
    const s = await this.getSupplier(id);
    if (!s) return null;
    s.status = status;
    s.verified = verified;
    return s;
  }

  // ---- Products ----
  async listProducts() { return this.db.products; }
  async getProduct(id) { return this.db.products.find((p) => p.id === id) || null; }
  async createProduct(data) {
    const p = { id: this.nextId('prod'), rating: 0, imageUrl: null, createdAt: new Date().toISOString(), ...data };
    this.db.products.unshift(p);
    return p;
  }
  async updateProduct(id, data) {
    const p = await this.getProduct(id);
    if (!p) return null;
    Object.assign(p, data);
    return p;
  }
  async deleteProduct(id) {
    const i = this.db.products.findIndex((x) => x.id === id);
    if (i < 0) return false;
    this.db.products.splice(i, 1);
    return true;
  }

  // ---- Orders + Payments ----
  async listOrders() { return this.db.orders; }
  async getOrder(id) { return this.db.orders.find((o) => o.id === id) || null; }
  async createOrder({ customerId, supplierId, lines, subtotal, discount = 0, couponCode = null, deliveryType = 'STANDARD', scheduledDate = null, deliveryFee, total, address, contactName, contactPhone, paymentMethod, payment }) {
    // Stock dobara check + kam karo (route ne pehle bhi check kiya hota hai).
    for (const l of lines) {
      const p = this.db.products.find((x) => x.id === l.productId);
      if (!p) throw httpError(400, `Product nahi mila: ${l.productId}`);
      if (l.quantity > p.stock) throw httpError(400, `${p.name} ka stock sirf ${p.stock} ${p.unit} hai`);
    }
    lines.forEach((l) => { this.db.products.find((x) => x.id === l.productId).stock -= l.quantity; });
    const now = new Date().toISOString();
    const order = {
      id: this.nextId('ord'), customerId, supplierId,
      items: lines.map(({ supplierId: _s, ...rest }) => rest),
      subtotal, discount, couponCode, deliveryType, scheduledDate, deliveryFee, total, status: 'PLACED',
      address, contactName, contactPhone, paymentMethod,
      createdAt: now, timeline: [{ status: 'PLACED', at: now }],
    };
    this.db.orders.unshift(order);
    const pay = {
      id: this.nextId('pay'), orderId: order.id, customerId, amount: total,
      method: paymentMethod, status: payment.status, provider: payment.provider,
      providerRef: payment.providerRef || null, providerOrderId: payment.providerOrderId || null,
      createdAt: now,
    };
    this.db.payments.unshift(pay);
    return { order, payment: pay };
  }
  async updateOrderStatus(id, status) {
    const o = await this.getOrder(id);
    if (!o) return null;
    o.status = status;
    o.timeline.push({ status, at: new Date().toISOString() });
    if (status === 'DELIVERED') {
      const pay = this.db.payments.find((p) => p.orderId === o.id);
      if (pay) pay.status = 'PAID';
    }
    return o;
  }
  async listPayments() { return this.db.payments; }
  async getPaymentByOrderId(orderId) { return this.db.payments.find((p) => p.orderId === orderId) || null; }
  async getPaymentByProviderOrderId(providerOrderId) {
    return this.db.payments.find((p) => p.providerOrderId && p.providerOrderId === providerOrderId) || null;
  }
  async updatePayment(id, data) {
    const p = this.db.payments.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, data);
    return p;
  }

  // ---- Quotes ----
  async listQuotes() { return this.db.quotes; }
  async getQuote(id) { return this.db.quotes.find((q) => q.id === id) || null; }
  async createQuote(data) {
    const q = { id: this.nextId('quo'), createdAt: new Date().toISOString(), ...data };
    this.db.quotes.unshift(q);
    return q;
  }
  async updateQuote(id, data) {
    const q = await this.getQuote(id);
    if (!q) return null;
    Object.assign(q, data);
    return q;
  }

  // ---- Expert services + bookings ----
  async listServices() { return this.db.services; }
  async getService(id) { return this.db.services.find((x) => x.id === id || x.slug === id) || null; }
  async listServiceBookings() { return this.db.serviceBookings; }
  async createServiceBooking(data) {
    const b = { id: this.nextId('svb'), status: 'PENDING', createdAt: new Date().toISOString(), ...data };
    this.db.serviceBookings.unshift(b);
    return b;
  }
  async updateServiceBookingStatus(id, status) {
    const b = this.db.serviceBookings.find((x) => x.id === id);
    if (!b) return null;
    b.status = status;
    return b;
  }

  // ---- Offers / Coupons ----
  async listOffers() { return this.db.offers; }
  async listCoupons() { return this.db.coupons; }
  async getCoupon(code) {
    return this.db.coupons.find((c) => c.code === String(code || '').trim().toUpperCase() && c.active) || null;
  }

  async updateOrderLocation(id, data) {
    const o = await this.getOrder(id);
    if (!o) return null;
    Object.assign(o, data);
    return o;
  }

  // ---- Product suggestions ----
  async listSuggestions() { return this.db.suggestions || []; }
  async createSuggestion(data) {
    if (!this.db.suggestions) this.db.suggestions = [];
    const sug = { id: this.nextId('sug'), status: 'PENDING', createdAt: new Date().toISOString(), ...data };
    this.db.suggestions.unshift(sug);
    return sug;
  }

  // ---- Banners / Settings ----
  async listBanners() { return this.db.banners; }
  async getSettings() { return this.db.settings; }
  async updateSettings(data) { Object.assign(this.db.settings, data); return this.db.settings; }

  // ---- OTP challenges (sirf real SMS mode mein use hota hai) ----
  async saveOtpChallenge(phone, role, codeHash, expiresAt) {
    this.otpChallenges.set(`${phone}:${role}`, { phone, role, codeHash, expiresAt, attempts: 0 });
  }
  async getOtpChallenge(phone, role) { return this.otpChallenges.get(`${phone}:${role}`) || null; }
  async incrementOtpAttempts(phone, role) {
    const c = await this.getOtpChallenge(phone, role);
    if (c) c.attempts += 1;
    return c;
  }
  async deleteOtpChallenge(phone, role) { this.otpChallenges.delete(`${phone}:${role}`); }
}

module.exports = { MemoryStore };
