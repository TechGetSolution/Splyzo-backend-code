'use strict';
// PostgreSQL seed: pehle `docker compose up -d db`, phir `npx prisma db push`, phir `npm run seed`
// Memory demo mode wala hi seed data DB mein jata hai (categories, suppliers,
// users, products, orders, quotes, payments, banners, settings).
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { seed } = require('../src/seedData');
const prisma = new PrismaClient();

async function main() {
  const d = seed();
  for (const c of d.categories) await prisma.category.upsert({ where: { id: c.id }, update: c, create: c });
  for (const s of d.suppliers) {
    // SEED_CATEGORIES_AS_JSON=1 sirf SQLite test schema ke liye hai
    // (wahan String[] nahi hota). PostgreSQL mein array hi jata hai.
    const data = process.env.SEED_CATEGORIES_AS_JSON === '1'
      ? { ...s, categories: JSON.stringify(s.categories) }
      : s;
    await prisma.supplier.upsert({ where: { id: s.id }, update: data, create: data });
  }
  for (const u of d.users) {
    const { createdAt, ...data } = u;
    await prisma.user.upsert({ where: { id: u.id }, update: data, create: data });
  }
  for (const p of d.products) {
    const { inStock, createdAt, ...rest } = p;
    const data = { ...rest, variants: JSON.stringify(rest.variants || []) };
    await prisma.product.upsert({ where: { id: p.id }, update: data, create: data });
  }
  for (const o of d.orders) {
    const { items, createdAt, ...rest } = o;
    // SQLite test schema mein timeline String hai (PostgreSQL mein Json).
    const data = process.env.PRISMA_TIMELINE_AS_JSON_STRING === '1'
      ? { ...rest, timeline: JSON.stringify(rest.timeline || []) }
      : rest;
    await prisma.order.upsert({
      where: { id: o.id },
      update: data,
      create: { ...data, items: { create: items } },
    });
  }
  for (const q of d.quotes) {
    const { createdAt, ...data } = q;
    await prisma.quote.upsert({ where: { id: q.id }, update: data, create: data });
  }
  for (const pay of d.payments) {
    const { createdAt, ...data } = pay;
    await prisma.payment.upsert({ where: { id: pay.id }, update: data, create: data });
  }
  for (const b of d.banners) await prisma.banner.upsert({ where: { id: b.id }, update: b, create: b });
  for (const sb of d.serviceBookings || []) {
    const { createdAt, ...data } = sb;
    await prisma.serviceBooking.upsert({ where: { id: sb.id }, update: data, create: data });
  }
  for (const sug of d.suggestions || []) {
    const { createdAt, ...data } = sug;
    await prisma.productSuggestion.upsert({ where: { id: sug.id }, update: data, create: data });
  }
  for (const [key, value] of Object.entries(d.settings)) {
    await prisma.setting.upsert({
      where: { key }, update: { value: String(value) }, create: { key, value: String(value) },
    });
  }
  console.log(`Seed done: ${d.categories.length} categories, ${d.suppliers.length} suppliers, ${d.products.length} products, ${d.users.length} users, ${d.orders.length} orders, ${d.quotes.length} quotes, ${d.payments.length} payments, ${(d.suggestions || []).length} suggestions`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
