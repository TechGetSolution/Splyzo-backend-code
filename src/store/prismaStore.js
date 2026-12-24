'use strict';
// PostgreSQL store (DB_MODE=prisma). Interface memoryStore.js jaisa hi hai,
// aur har row ko API ke purane shape mein map karke deta hai (dates ISO string,
// order items/timeline andar, supplier categories array), taaki customer /
// supplier / admin apps ko dono mode mein ek jaisa response mile.
//
// Chalane ke liye: DATABASE_URL .env mein, phir
//   npx prisma generate && npx prisma db push && npm run seed
const { httpError } = require('../providers/sms');
const { seed } = require('../seedData');

const iso = (d) => (d instanceof Date ? d.toISOString() : d || null);
// PostgreSQL mein timeline Json column hai. Sirf SQLite test schema mein
// Json nahi hota, wahan PRISMA_TIMELINE_AS_JSON_STRING=1 se string jata hai.
const timelineValue = (timeline) =>
  process.env.PRISMA_TIMELINE_AS_JSON_STRING === '1' ? JSON.stringify(timeline) : timeline;

function mapUser(u) {
  return u && {
    id: u.id, name: u.name, phone: u.phone, role: u.role,
    supplierId: u.supplierId || null, address: u.address || null, createdAt: iso(u.createdAt),
  };
}
function mapCategory(c) {
  return c && { id: c.id, name: c.name, slug: c.slug, icon: c.icon, imageUrl: c.imageUrl || null, sortOrder: c.sortOrder };
}
function mapSupplier(s) {
  if (!s) return null;
  let categories = s.categories || [];
  if (typeof categories === 'string') {
    // SQLite test schema mein String[] nahi hota, wahan JSON string rehti hai.
    try { categories = JSON.parse(categories); } catch (e) { categories = categories.split(',').filter(Boolean); }
  }
  return {
    id: s.id, name: s.name, ownerName: s.ownerName, phone: s.phone, area: s.area,
    address: s.address, distanceKm: s.distanceKm, rating: s.rating, ratingCount: s.ratingCount,
    openNow: s.openNow, verified: s.verified, status: s.status,
    deliveryTime: s.deliveryTime, imageUrl: s.imageUrl || null,
    latitude: s.latitude ?? null, longitude: s.longitude ?? null,
    deliveryCharge: s.deliveryCharge ?? 0,
    openTime: s.openTime || '08:00', closeTime: s.closeTime || '22:00',
    categories,
  };
}
function parseVariants(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string' && v) { try { return JSON.parse(v); } catch (e) { return []; } }
  return [];
}
function mapProduct(p) {
  return p && {
    id: p.id, name: p.name, brand: p.brand || '', description: p.description || '',
    imageUrl: p.imageUrl || null, price: p.price, mrp: p.mrp, unit: p.unit,
    discountPrice: p.discountPrice ?? null, deliveryMinutes: p.deliveryMinutes ?? 240,
    isBestSeller: !!p.isBestSeller, isTrending: !!p.isTrending, variants: parseVariants(p.variants),
    stock: p.stock, rating: p.rating, categoryId: p.categoryId, supplierId: p.supplierId,
    createdAt: iso(p.createdAt),
  };
}
function mapOrder(o) {
  if (!o) return null;
  let timeline = o.timeline || [];
  if (typeof timeline === 'string') {
    try { timeline = JSON.parse(timeline); } catch (e) { timeline = []; }
  }
  return {
    id: o.id, customerId: o.customerId, supplierId: o.supplierId,
    items: (o.items || []).map((i) => ({
      productId: i.productId, name: i.name, price: i.price, quantity: i.quantity, unit: i.unit,
      variantId: i.variantId || null, variantLabel: i.variantLabel || null,
    })),
    subtotal: o.subtotal, discount: o.discount ?? 0, couponCode: o.couponCode || null,
    deliveryType: o.deliveryType || 'STANDARD', scheduledDate: o.scheduledDate || null,
    deliveryFee: o.deliveryFee, total: o.total, status: o.status,
    address: o.address, contactName: o.contactName, contactPhone: o.contactPhone,
    paymentMethod: o.paymentMethod, createdAt: iso(o.createdAt), timeline,
    deliveryPartnerName: o.deliveryPartnerName || null,
    deliveryPartnerPhone: o.deliveryPartnerPhone || null,
    currentLat: o.currentLat ?? null, currentLng: o.currentLng ?? null,
    destinationLat: o.destinationLat ?? null, destinationLng: o.destinationLng ?? null,
    etaMinutes: o.etaMinutes ?? null,
  };
}
function mapPayment(p) {
  return p && {
    id: p.id, orderId: p.orderId, customerId: p.customerId, amount: p.amount,
    method: p.method, status: p.status, provider: p.provider,
    providerRef: p.providerRef || null, providerOrderId: p.providerOrderId || null,
    createdAt: iso(p.createdAt),
  };
}
function mapQuote(q) {
  return q && {
    id: q.id, customerId: q.customerId, supplierId: q.supplierId, material: q.material,
    quantity: q.quantity, unit: q.unit, note: q.note || '', deliveryAddress: q.deliveryAddress || '',
    status: q.status, supplierPrice: q.supplierPrice, supplierMessage: q.supplierMessage,
    createdAt: iso(q.createdAt),
  };
}

function mapServiceBooking(b) {
  return b && {
    id: b.id, customerId: b.customerId, serviceId: b.serviceId, serviceName: b.serviceName,
    charge: b.charge, address: b.address, contactName: b.contactName, contactPhone: b.contactPhone,
    preferredDate: b.preferredDate || null, preferredTime: b.preferredTime || null,
    note: b.note || '', status: b.status, createdAt: iso(b.createdAt),
  };
}

const DEFAULT_SETTINGS = {
  appName: 'Splyzo', deliveryFee: 199, expressDeliveryFee: 299, scheduledDeliveryFee: 99, freeDeliveryAbove: 5000,
  supportPhone: '1800-000-0000', supportEmail: 'support@splyzo.example',
  storeOpenTime: '08:00', storeCloseTime: '22:00', areaName: 'Lal Bazar',
  areaLatitude: 28.6139, areaLongitude: 77.2090,
};

class PrismaStore {
  constructor() {
    if (!process.env.DATABASE_URL) {
      throw new Error('DB_MODE=prisma hai lekin DATABASE_URL .env mein nahi hai. Pehle DATABASE_URL set karo, ya DB_MODE=memory rakho.');
    }
    // Lazy require: memory mode mein Prisma client ki zaroorat hi nahi padti.
    const { PrismaClient } = require('@prisma/client');
    this.prisma = new PrismaClient();
  }

  // ---- Users ----
  async getUserById(id) { return mapUser(await this.prisma.user.findUnique({ where: { id } })); }
  async getUserByPhoneRole(phone, role) {
    return mapUser(await this.prisma.user.findUnique({ where: { phone_role: { phone: String(phone), role } } }));
  }
  async listUsers() {
    const rows = await this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(mapUser);
  }
  async createUser({ name, phone, role }) {
    return mapUser(await this.prisma.user.create({
      data: { name: name || 'Splyzo User', phone: String(phone), role },
    }));
  }
  async updateUser(id, data) {
    const patch = {};
    if (data.name) patch.name = data.name;
    if (data.address !== undefined) patch.address = data.address;
    try {
      return mapUser(await this.prisma.user.update({ where: { id }, data: patch }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }

  // ---- Categories ----
  async listCategories() {
    const rows = await this.prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
    return rows.map(mapCategory);
  }
  async createCategory({ name, icon }) {
    const count = await this.prisma.category.count();
    return mapCategory(await this.prisma.category.create({
      data: {
        name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        icon: icon || '📦', sortOrder: count + 1,
      },
    }));
  }
  async updateCategory(id, { name, icon }) {
    const patch = {};
    if (name) { patch.name = name; patch.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
    if (icon) patch.icon = icon;
    try {
      return mapCategory(await this.prisma.category.update({ where: { id }, data: patch }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }
  async deleteCategory(id) {
    try {
      await this.prisma.category.delete({ where: { id } });
      return true;
    } catch (e) {
      if (e.code === 'P2025') return false;
      // Category ke products hain to FK rokega — saaf message do.
      if (e.code === 'P2003') throw httpError(400, 'Is category mein products hain, pehle unhe hatao ya category badlo');
      throw e;
    }
  }

  // ---- Suppliers ----
  async listSuppliers() {
    const rows = await this.prisma.supplier.findMany({ orderBy: { createdAt: 'asc' } });
    return rows.map(mapSupplier);
  }
  async getSupplier(id) { return mapSupplier(await this.prisma.supplier.findUnique({ where: { id } })); }
  async updateSupplierStatus(id, status, verified) {
    try {
      return mapSupplier(await this.prisma.supplier.update({ where: { id }, data: { status, verified } }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }

  // ---- Products ----
  async listProducts() {
    const rows = await this.prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(mapProduct);
  }
  async getProduct(id) { return mapProduct(await this.prisma.product.findUnique({ where: { id } })); }
  async createProduct(data) {
    const d = { ...data };
    if (Array.isArray(d.variants)) d.variants = JSON.stringify(d.variants);
    return mapProduct(await this.prisma.product.create({ data: d }));
  }
  async updateProduct(id, data) {
    const d = { ...data };
    if (Array.isArray(d.variants)) d.variants = JSON.stringify(d.variants);
    try {
      return mapProduct(await this.prisma.product.update({ where: { id }, data: d }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }
  async deleteProduct(id) {
    try {
      await this.prisma.product.delete({ where: { id } });
      return true;
    } catch (e) {
      if (e.code === 'P2025') return false;
      if (e.code === 'P2003') throw httpError(400, 'Ye product purane orders mein hai, delete nahi hoga. Stock 0 kar do.');
      throw e;
    }
  }

  // ---- Orders + Payments ----
  async listOrders() {
    const rows = await this.prisma.order.findMany({
      include: { items: true }, orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapOrder);
  }
  async getOrder(id) {
    return mapOrder(await this.prisma.order.findUnique({ where: { id }, include: { items: true } }));
  }
  async createOrder({ customerId, supplierId, lines, subtotal, discount = 0, couponCode = null, deliveryType = 'STANDARD', scheduledDate = null, deliveryFee, total, address, contactName, contactPhone, paymentMethod, payment }) {
    const now = new Date().toISOString();
    // Ek hi transaction: stock check + kam, order, items, payment.
    // Beech mein kuch fail ho to sab rollback — aadha order nahi banta.
    const created = await this.prisma.$transaction(async (tx) => {
      for (const l of lines) {
        const p = await tx.product.findUnique({ where: { id: l.productId } });
        if (!p) throw httpError(400, `Product nahi mila: ${l.productId}`);
        if (l.quantity > p.stock) throw httpError(400, `${p.name} ka stock sirf ${p.stock} ${p.unit} hai`);
        await tx.product.update({ where: { id: p.id }, data: { stock: { decrement: l.quantity } } });
      }
      return tx.order.create({
        data: {
          customerId, supplierId, subtotal, discount, couponCode, deliveryType, scheduledDate, deliveryFee, total, status: 'PLACED',
          address, contactName, contactPhone, paymentMethod,
          timeline: timelineValue([{ status: 'PLACED', at: now }]),
          items: {
            create: lines.map((l) => ({
              productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, unit: l.unit,
              variantId: l.variantId || null, variantLabel: l.variantLabel || null,
            })),
          },
          payment: {
            create: {
              customerId, amount: total, method: paymentMethod, status: payment.status,
              provider: payment.provider, providerRef: payment.providerRef || null,
              providerOrderId: payment.providerOrderId || null,
            },
          },
        },
        include: { items: true, payment: true },
      });
    });
    return { order: mapOrder(created), payment: mapPayment(created.payment) };
  }
  async updateOrderStatus(id, status) {
    const existing = await this.prisma.order.findUnique({ where: { id } });
    if (!existing) return null;
    let timeline = existing.timeline || [];
    if (typeof timeline === 'string') {
      try { timeline = JSON.parse(timeline); } catch (e) { timeline = []; }
    }
    timeline = [...timeline, { status, at: new Date().toISOString() }];
    const updated = await this.prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { id }, data: { status, timeline: timelineValue(timeline) }, include: { items: true },
      });
      if (status === 'DELIVERED') {
        await tx.payment.updateMany({ where: { orderId: id }, data: { status: 'PAID' } });
      }
      return o;
    });
    return mapOrder(updated);
  }
  async listPayments() {
    const rows = await this.prisma.payment.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(mapPayment);
  }
  async getPaymentByOrderId(orderId) {
    return mapPayment(await this.prisma.payment.findUnique({ where: { orderId } }));
  }
  async getPaymentByProviderOrderId(providerOrderId) {
    if (!providerOrderId) return null;
    return mapPayment(await this.prisma.payment.findFirst({ where: { providerOrderId } }));
  }
  async updatePayment(id, data) {
    try {
      return mapPayment(await this.prisma.payment.update({ where: { id }, data }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }

  // ---- Quotes ----
  async listQuotes() {
    const rows = await this.prisma.quote.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(mapQuote);
  }
  async getQuote(id) { return mapQuote(await this.prisma.quote.findUnique({ where: { id } })); }
  async createQuote(data) { return mapQuote(await this.prisma.quote.create({ data })); }
  async updateQuote(id, data) {
    try {
      return mapQuote(await this.prisma.quote.update({ where: { id }, data }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }

  // ---- Expert services + bookings ----
  // Services/offers/coupons ki catalog seedData se aati hai (dono mode mein ek jaisi),
  // bookings asal DB mein save hoti hain.
  async listServices() { return seed().services; }
  async getService(id) { return seed().services.find((x) => x.id === id || x.slug === id) || null; }
  async listServiceBookings() {
    const rows = await this.prisma.serviceBooking.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(mapServiceBooking);
  }
  async createServiceBooking(data) {
    return mapServiceBooking(await this.prisma.serviceBooking.create({ data }));
  }
  async updateServiceBookingStatus(id, status) {
    try {
      return mapServiceBooking(await this.prisma.serviceBooking.update({ where: { id }, data: { status } }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }

  // ---- Offers / Coupons ----
  async listOffers() { return seed().offers; }
  async listCoupons() { return seed().coupons; }
  async getCoupon(code) {
    return seed().coupons.find((c) => c.code === String(code || '').trim().toUpperCase() && c.active) || null;
  }

  async updateOrderLocation(id, data) {
    try {
      return mapOrder(await this.prisma.order.update({ where: { id }, data, include: { items: true } }));
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }

  // ---- Product suggestions ----
  async listSuggestions() {
    const rows = await this.prisma.productSuggestion.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((x) => ({ ...x, createdAt: iso(x.createdAt) }));
  }
  async createSuggestion(data) {
    const row = await this.prisma.productSuggestion.create({ data });
    return { ...row, createdAt: iso(row.createdAt) };
  }

  // ---- Banners / Settings ----
  async listBanners() {
    const rows = await this.prisma.banner.findMany();
    return rows.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, active: b.active }));
  }
  async getSettings() {
    const rows = await this.prisma.setting.findMany();
    const out = { ...DEFAULT_SETTINGS };
    for (const r of rows) {
      out[r.key] = ['deliveryFee', 'expressDeliveryFee', 'scheduledDeliveryFee', 'freeDeliveryAbove', 'areaLatitude', 'areaLongitude'].includes(r.key) ? Number(r.value) : r.value;
    }
    return out;
  }
  async updateSettings(data) {
    for (const [key, value] of Object.entries(data || {})) {
      await this.prisma.setting.upsert({
        where: { key }, update: { value: String(value) }, create: { key, value: String(value) },
      });
    }
    return this.getSettings();
  }

  // ---- OTP challenges (sirf real SMS mode mein use hota hai) ----
  async saveOtpChallenge(phone, role, codeHash, expiresAt) {
    await this.prisma.otpChallenge.upsert({
      where: { phone_role: { phone, role } },
      update: { codeHash, expiresAt, attempts: 0 },
      create: { phone, role, codeHash, expiresAt },
    });
  }
  async getOtpChallenge(phone, role) {
    const c = await this.prisma.otpChallenge.findUnique({ where: { phone_role: { phone, role } } });
    return c && { phone: c.phone, role: c.role, codeHash: c.codeHash, expiresAt: c.expiresAt, attempts: c.attempts };
  }
  async incrementOtpAttempts(phone, role) {
    try {
      const c = await this.prisma.otpChallenge.update({
        where: { phone_role: { phone, role } }, data: { attempts: { increment: 1 } },
      });
      return { phone: c.phone, role: c.role, codeHash: c.codeHash, expiresAt: c.expiresAt, attempts: c.attempts };
    } catch (e) {
      if (e.code === 'P2025') return null;
      throw e;
    }
  }
  async deleteOtpChallenge(phone, role) {
    await this.prisma.otpChallenge.deleteMany({ where: { phone, role } });
  }
}

module.exports = { PrismaStore };
