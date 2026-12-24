'use strict';
// Demo seed data - memory mode aur Prisma seed dono yahi use karte hain.
const now = () => new Date().toISOString();

function seed() {
  const categories = [
    { id: 'cat-cement', name: 'Cement', slug: 'cement', icon: '🏗️', sortOrder: 1 },
    { id: 'cat-bricks', name: 'Bricks', slug: 'bricks', icon: '🧱', sortOrder: 2 },
    { id: 'cat-steel', name: 'Steel', slug: 'steel', icon: '🔩', sortOrder: 3 },
    { id: 'cat-sand', name: 'Sand & Aggregate', slug: 'sand', icon: '⏳', sortOrder: 4 },
    { id: 'cat-paint', name: 'Paint', slug: 'paint', icon: '🎨', sortOrder: 5 },
    { id: 'cat-electrical', name: 'Electrical', slug: 'electrical', icon: '💡', sortOrder: 6 },
    { id: 'cat-plumbing', name: 'Plumbing', slug: 'plumbing', icon: '🔧', sortOrder: 7 },
    { id: 'cat-tiles', name: 'Tiles', slug: 'tiles', icon: '⬜', sortOrder: 8 },
  ];

  const suppliers = [
    { id: 'sup-sharma', name: 'Sharma Traders', ownerName: 'Rajesh Sharma', phone: '9811111111', area: 'Lal Bazar', address: 'Shop 12, Lal Bazar Main Road', distanceKm: 0.8, rating: 4.8, ratingCount: 324, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '2-4 hrs', categories: ['cement', 'bricks', 'sand'] },
    { id: 'sup-gupta', name: 'Gupta Hardware', ownerName: 'Amit Gupta', phone: '9822222222', area: 'Lal Bazar', address: 'Shop 45, Hardware Market, Lal Bazar', distanceKm: 1.2, rating: 4.6, ratingCount: 218, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '3-5 hrs', categories: ['steel', 'electrical', 'plumbing'] },
    { id: 'sup-khan', name: 'Khan Building Material', ownerName: 'Imran Khan', phone: '9833333333', area: 'Station Road', address: 'Station Road, near Railway Crossing', distanceKm: 2.1, rating: 4.5, ratingCount: 156, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '4-6 hrs', categories: ['cement', 'steel', 'sand'] },
    { id: 'sup-singh', name: 'Singh Paints & Tiles', ownerName: 'Harpreet Singh', phone: '9844444444', area: 'MG Road', address: 'MG Road, City Centre', distanceKm: 2.8, rating: 4.7, ratingCount: 189, openNow: false, verified: true, status: 'APPROVED', deliveryTime: 'Next day', categories: ['paint', 'tiles'] },
    { id: 'sup-verma', name: 'Verma Building Store', ownerName: 'Sanjay Verma', phone: '9855555555', area: 'New Market', address: 'New Market, Block B', distanceKm: 3.4, rating: 0, ratingCount: 0, openNow: true, verified: false, status: 'PENDING', deliveryTime: '—', categories: ['cement', 'bricks'] },
  ];

  const users = [
    { id: 'usr-admin', name: 'Splyzo Admin', phone: '9999999999', role: 'admin', supplierId: null, address: 'Splyzo Office', createdAt: now() },
    { id: 'usr-customer', name: 'Demo Customer', phone: '9876543210', role: 'customer', supplierId: null, address: 'House 21, Lal Bazar', createdAt: now() },
    { id: 'usr-sharma', name: 'Rajesh Sharma', phone: '9811111111', role: 'supplier', supplierId: 'sup-sharma', address: 'Shop 12, Lal Bazar', createdAt: now() },
    { id: 'usr-gupta', name: 'Amit Gupta', phone: '9822222222', role: 'supplier', supplierId: 'sup-gupta', address: 'Shop 45, Lal Bazar', createdAt: now() },
    { id: 'usr-customer2', name: 'Priya Singh', phone: '9866666666', role: 'customer', supplierId: null, address: 'MG Road', createdAt: now() },
  ];

  const P = (id, name, brand, categoryId, supplierId, price, mrp, unit, stock, rating) => ({
    id, name, brand, categoryId, supplierId, price, mrp, unit, stock,
    inStock: stock > 0, rating, imageUrl: null,
    description: `${name} by ${brand}. Site delivery available. Bulk rate ke liye quote maango.`,
    createdAt: now(),
  });

  const products = [
    P('prod-cement-ultratech', 'UltraTech PPC Cement 50kg', 'UltraTech', 'cat-cement', 'sup-sharma', 385, 420, 'bag', 500, 4.8),
    P('prod-cement-ambuja', 'Ambuja Cement 50kg', 'Ambuja', 'cat-cement', 'sup-khan', 375, 410, 'bag', 350, 4.6),
    P('prod-bricks-red', 'Red Clay Bricks (Class A)', 'Local Kiln', 'cat-bricks', 'sup-sharma', 9, 11, 'piece', 20000, 4.5),
    P('prod-bricks-flyash', 'Fly Ash Bricks', 'EcoBuild', 'cat-bricks', 'sup-sharma', 7, 8, 'piece', 15000, 4.4),
    P('prod-steel-tmt12', 'TMT Steel Bar 12mm Fe-550', 'Tata Tiscon', 'cat-steel', 'sup-gupta', 68, 74, 'kg', 5000, 4.9),
    P('prod-steel-tmt8', 'TMT Steel Bar 8mm Fe-550', 'JSW Steel', 'cat-steel', 'sup-khan', 66, 72, 'kg', 3000, 4.7),
    P('prod-sand-river', 'River Sand (Washed)', 'Local', 'cat-sand', 'sup-sharma', 1450, 1600, 'ton', 200, 4.3),
    P('prod-aggregate-20', 'Stone Aggregate 20mm', 'Local', 'cat-sand', 'sup-khan', 1250, 1400, 'ton', 180, 4.4),
    P('prod-paint-asian', 'Asian Paints Apex Ultima 10L', 'Asian Paints', 'cat-paint', 'sup-singh', 3250, 3600, 'bucket', 80, 4.8),
    P('prod-paint-primer', 'Wall Primer 10L', 'Berger', 'cat-paint', 'sup-singh', 1450, 1650, 'bucket', 120, 4.5),
    P('prod-wire-copper', 'Copper Wire 1.5 sq mm (90m)', 'Polycab', 'cat-electrical', 'sup-gupta', 1899, 2200, 'roll', 200, 4.7),
    P('prod-switch-modular', 'Modular Switch Plate 6 Module', 'Anchor Roma', 'cat-electrical', 'sup-gupta', 349, 450, 'piece', 400, 4.6),
    P('prod-pipe-pvc', 'PVC Pipe 4 inch (3m)', 'Supreme', 'cat-plumbing', 'sup-gupta', 520, 620, 'piece', 300, 4.6),
    P('prod-tap-brass', 'Brass Basin Tap', 'Jaquar', 'cat-plumbing', 'sup-gupta', 1150, 1400, 'piece', 90, 4.8),
    P('prod-tiles-floor', 'Vitrified Floor Tiles 2x2 ft', 'Kajaria', 'cat-tiles', 'sup-singh', 58, 72, 'sq ft', 4000, 4.7),
    P('prod-tiles-wall', 'Ceramic Wall Tiles 12x18 inch', 'Somany', 'cat-tiles', 'sup-singh', 42, 55, 'sq ft', 2500, 4.5),
  ];

  const orders = [
    {
      id: 'ord-1001', customerId: 'usr-customer', supplierId: 'sup-sharma',
      items: [{ productId: 'prod-cement-ultratech', name: 'UltraTech PPC Cement 50kg', price: 385, quantity: 20, unit: 'bag' }],
      subtotal: 7700, deliveryFee: 0, total: 7700, status: 'OUT_FOR_DELIVERY',
      address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210',
      paymentMethod: 'COD', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'CONFIRMED', at: now() }, { status: 'PACKED', at: now() }, { status: 'OUT_FOR_DELIVERY', at: now() }],
    },
    {
      id: 'ord-1002', customerId: 'usr-customer2', supplierId: 'sup-gupta',
      items: [{ productId: 'prod-steel-tmt12', name: 'TMT Steel Bar 12mm Fe-550', price: 68, quantity: 500, unit: 'kg' }],
      subtotal: 34000, deliveryFee: 0, total: 34000, status: 'CONFIRMED',
      address: 'MG Road site', contactName: 'Priya Singh', contactPhone: '9866666666',
      paymentMethod: 'ONLINE', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'CONFIRMED', at: now() }],
    },
    {
      id: 'ord-1003', customerId: 'usr-customer', supplierId: 'sup-sharma',
      items: [{ productId: 'prod-bricks-red', name: 'Red Clay Bricks (Class A)', price: 9, quantity: 2000, unit: 'piece' }],
      subtotal: 18000, deliveryFee: 0, total: 18000, status: 'DELIVERED',
      address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210',
      paymentMethod: 'COD', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'DELIVERED', at: now() }],
    },
  ];

  const quotes = [
    { id: 'quo-501', customerId: 'usr-customer', supplierId: 'sup-sharma', material: 'Cement', quantity: 200, unit: 'bag', note: 'Ghar ban raha hai, best bulk rate do', deliveryAddress: 'Lal Bazar site', status: 'PENDING', supplierPrice: null, supplierMessage: null, createdAt: now() },
    { id: 'quo-502', customerId: 'usr-customer2', supplierId: 'sup-gupta', material: 'TMT Steel 12mm', quantity: 2, unit: 'ton', note: '2 ton chahiye, delivery included rate', deliveryAddress: 'MG Road', status: 'RESPONDED', supplierPrice: 64000, supplierMessage: 'Delivery free, 2 din mein site par', createdAt: now() },
  ];

  const payments = orders.map((o, i) => ({
    id: `pay-${1001 + i}`, orderId: o.id, customerId: o.customerId, amount: o.total,
    method: o.paymentMethod, status: o.status === 'DELIVERED' ? 'PAID' : (o.paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING'),
    provider: o.paymentMethod === 'ONLINE' ? 'demo-gateway' : 'cod', createdAt: o.createdAt,
  }));

  const banners = [
    { id: 'ban-1', title: 'Cement par bulk discount', subtitle: '100+ bag par special rate', active: true },
    { id: 'ban-2', title: 'Free delivery ₹5,000+ orders par', subtitle: 'Lal Bazar area mein', active: true },
  ];

  const settings = { appName: 'Splyzo', deliveryFee: 199, freeDeliveryAbove: 5000, supportPhone: '1800-000-0000', supportEmail: 'support@splyzo.example' };

  return { categories, suppliers, users, products, orders, quotes, payments, banners, settings };
}

module.exports = { seed };
