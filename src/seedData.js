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
    { id: 'cat-building-materials', name: 'Building Materials', slug: 'building-materials', icon: '🏠', sortOrder: 9 },
    { id: 'cat-plywood', name: 'Plywood & Laminates', slug: 'plywood-laminates', icon: '🪵', sortOrder: 10 },
    { id: 'cat-false-ceiling', name: 'False Ceiling & Drywall', slug: 'false-ceiling-drywall', icon: '🧱', sortOrder: 11 },
    { id: 'cat-adhesive', name: 'Adhesive & Sealants', slug: 'adhesive-sealants', icon: '🧴', sortOrder: 12 },
    { id: 'cat-lights', name: 'Lights', slug: 'lights', icon: '🔦', sortOrder: 13 },
    { id: 'cat-hardware', name: 'Hardware & Fittings', slug: 'hardware-fittings', icon: '🔩', sortOrder: 14 },
    { id: 'cat-sanitary', name: 'Sanitary & Bath Fittings', slug: 'sanitary-bath-fittings', icon: '🚿', sortOrder: 15 },
    { id: 'cat-waterproofing', name: 'Water Proofing', slug: 'water-proofing', icon: '💧', sortOrder: 16 },
    { id: 'cat-tools', name: 'Tools', slug: 'tools', icon: '🛠️', sortOrder: 17 },
    { id: 'cat-tile-chemical', name: 'Tile Chemical & Accessories', slug: 'tile-chemical-accessories', icon: '🧪', sortOrder: 18 },
    { id: 'cat-appliances', name: 'Home Appliances', slug: 'home-appliances', icon: '🔌', sortOrder: 19 },
  ];

  const suppliers = [
    { id: 'sup-sharma', name: 'Sharma Traders', ownerName: 'Rajesh Sharma', phone: '9811111111', area: 'Lal Bazar', address: 'Shop 12, Lal Bazar Main Road', distanceKm: 0.8, rating: 4.8, ratingCount: 324, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '2-4 hrs', categories: ['cement', 'bricks', 'sand', 'building-materials'] },
    { id: 'sup-gupta', name: 'Gupta Hardware', ownerName: 'Amit Gupta', phone: '9822222222', area: 'Lal Bazar', address: 'Shop 45, Hardware Market, Lal Bazar', distanceKm: 1.2, rating: 4.6, ratingCount: 218, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '3-5 hrs', categories: ['steel', 'electrical', 'plumbing', 'lights', 'hardware-fittings', 'tools', 'sanitary-bath-fittings', 'home-appliances'] },
    { id: 'sup-khan', name: 'Khan Building Material', ownerName: 'Imran Khan', phone: '9833333333', area: 'Station Road', address: 'Station Road, near Railway Crossing', distanceKm: 2.1, rating: 4.5, ratingCount: 156, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '4-6 hrs', categories: ['cement', 'steel', 'sand'] },
    { id: 'sup-singh', name: 'Singh Paints & Tiles', ownerName: 'Harpreet Singh', phone: '9844444444', area: 'MG Road', address: 'MG Road, City Centre', distanceKm: 2.8, rating: 4.7, ratingCount: 189, openNow: false, verified: true, status: 'APPROVED', deliveryTime: 'Next day', categories: ['paint', 'tiles', 'plywood-laminates', 'false-ceiling-drywall', 'adhesive-sealants', 'water-proofing', 'tile-chemical-accessories'] },
    { id: 'sup-verma', name: 'Verma Building Store', ownerName: 'Sanjay Verma', phone: '9855555555', area: 'New Market', address: 'New Market, Block B', distanceKm: 3.4, rating: 0, ratingCount: 0, openNow: true, verified: false, status: 'PENDING', deliveryTime: '—', categories: ['cement', 'bricks'] },
  ];

  const users = [
    { id: 'usr-admin', name: 'Splyzo Admin', phone: '9999999999', role: 'admin', supplierId: null, address: 'Splyzo Office', createdAt: now() },
    { id: 'usr-customer', name: 'Demo Customer', phone: '9876543210', role: 'customer', supplierId: null, address: 'House 21, Lal Bazar', createdAt: now() },
    { id: 'usr-sharma', name: 'Rajesh Sharma', phone: '9811111111', role: 'supplier', supplierId: 'sup-sharma', address: 'Shop 12, Lal Bazar', createdAt: now() },
    { id: 'usr-gupta', name: 'Amit Gupta', phone: '9822222222', role: 'supplier', supplierId: 'sup-gupta', address: 'Shop 45, Lal Bazar', createdAt: now() },
    { id: 'usr-customer2', name: 'Priya Singh', phone: '9866666666', role: 'customer', supplierId: null, address: 'MG Road', createdAt: now() },
  ];

  // price = normal rate, discountPrice (agar hai) = sale rate jo order mein lagega.
  // deliveryMinutes = delivery time badge ke liye (30 = express area mein).
  const P = (id, name, brand, categoryId, supplierId, price, mrp, unit, stock, rating, opts = {}) => ({
    id, name, brand, categoryId, supplierId, price, mrp, unit, stock,
    discountPrice: opts.discountPrice ?? null,
    deliveryMinutes: opts.deliveryMinutes ?? 240,
    isBestSeller: !!opts.isBestSeller,
    isTrending: !!opts.isTrending,
    inStock: stock > 0, rating, imageUrl: null,
    description: `${name} by ${brand}. Site delivery available. No minimum quantity. Bulk rate ke liye quote maango.`,
    createdAt: now(),
  });

  const products = [
    P('prod-cement-ultratech', 'UltraTech PPC Cement 50kg', 'UltraTech', 'cat-cement', 'sup-sharma', 385, 420, 'bag', 500, 4.8, { deliveryMinutes: 30, isBestSeller: true, isTrending: true }),
    P('prod-cement-ambuja', 'Ambuja Cement 50kg', 'Ambuja', 'cat-cement', 'sup-khan', 375, 410, 'bag', 350, 4.6),
    P('prod-bricks-red', 'Red Clay Bricks (Class A)', 'Local Kiln', 'cat-bricks', 'sup-sharma', 9, 11, 'piece', 20000, 4.5, { deliveryMinutes: 60, isBestSeller: true }),
    P('prod-bricks-flyash', 'Fly Ash Bricks', 'EcoBuild', 'cat-bricks', 'sup-sharma', 7, 8, 'piece', 15000, 4.4),
    P('prod-steel-tmt12', 'TMT Steel Bar 12mm Fe-550', 'Tata Tiscon', 'cat-steel', 'sup-gupta', 68, 74, 'kg', 5000, 4.9, { deliveryMinutes: 120, isBestSeller: true, isTrending: true }),
    P('prod-steel-tmt8', 'TMT Steel Bar 8mm Fe-550', 'JSW Steel', 'cat-steel', 'sup-khan', 66, 72, 'kg', 3000, 4.7),
    P('prod-sand-river', 'River Sand (Washed)', 'Local', 'cat-sand', 'sup-sharma', 1450, 1600, 'ton', 200, 4.3),
    P('prod-aggregate-20', 'Stone Aggregate 20mm', 'Local', 'cat-sand', 'sup-khan', 1250, 1400, 'ton', 180, 4.4),
    P('prod-paint-asian', 'Asian Paints Apex Ultima 10L', 'Asian Paints', 'cat-paint', 'sup-singh', 3250, 3600, 'bucket', 80, 4.8, { discountPrice: 2999, deliveryMinutes: 180, isTrending: true }),
    P('prod-paint-primer', 'Wall Primer 10L', 'Berger', 'cat-paint', 'sup-singh', 1450, 1650, 'bucket', 120, 4.5),
    P('prod-wire-copper', 'Copper Wire 1.5 sq mm (90m)', 'Polycab', 'cat-electrical', 'sup-gupta', 1899, 2200, 'roll', 200, 4.7, { discountPrice: 1749, deliveryMinutes: 30, isBestSeller: true }),
    P('prod-switch-modular', 'Modular Switch Plate 6 Module', 'Anchor Roma', 'cat-electrical', 'sup-gupta', 349, 450, 'piece', 400, 4.6),
    P('prod-pipe-pvc', 'PVC Pipe 4 inch (3m)', 'Supreme', 'cat-plumbing', 'sup-gupta', 520, 620, 'piece', 300, 4.6),
    P('prod-tap-brass', 'Brass Basin Tap', 'Jaquar', 'cat-plumbing', 'sup-gupta', 1150, 1400, 'piece', 90, 4.8),
    P('prod-tiles-floor', 'Vitrified Floor Tiles 2x2 ft', 'Kajaria', 'cat-tiles', 'sup-singh', 58, 72, 'sq ft', 4000, 4.7, { discountPrice: 52, deliveryMinutes: 1440, isTrending: true }),
    P('prod-tiles-wall', 'Ceramic Wall Tiles 12x18 inch', 'Somany', 'cat-tiles', 'sup-singh', 42, 55, 'sq ft', 2500, 4.5),
    // --- Nayi categories ke demo products ---
    P('prod-concrete-mix', 'Ready Mix Concrete M20', 'Local RMC', 'cat-building-materials', 'sup-sharma', 6200, 6800, 'cubic m', 60, 4.6, { deliveryMinutes: 240, isTrending: true }),
    P('prod-aac-block', 'AAC Blocks 600x200x100mm', 'Aerocon', 'cat-building-materials', 'sup-khan', 55, 65, 'piece', 8000, 4.5, { discountPrice: 49, deliveryMinutes: 180 }),
    P('prod-plywood-bwp', 'BWP Plywood 18mm (8x4 ft)', 'Greenply', 'cat-plywood', 'sup-singh', 2850, 3200, 'sheet', 150, 4.7, { deliveryMinutes: 1440, isBestSeller: true }),
    P('prod-laminate-sheet', 'Laminate Sheet 1mm Gloss', 'Merino', 'cat-plywood', 'sup-singh', 1450, 1750, 'sheet', 220, 4.4, { discountPrice: 1299, deliveryMinutes: 1440 }),
    P('prod-gypsum-board', 'Gypsum Board 12.5mm (6x4 ft)', 'Gyproc', 'cat-false-ceiling', 'sup-singh', 520, 600, 'sheet', 400, 4.5, { deliveryMinutes: 1440 }),
    P('prod-pop-powder', 'POP Powder 25kg', 'Local', 'cat-false-ceiling', 'sup-singh', 380, 450, 'bag', 300, 4.3, { deliveryMinutes: 120 }),
    P('prod-silicone-sealant', 'Silicone Sealant 280ml', 'Fevicol', 'cat-adhesive', 'sup-singh', 240, 300, 'piece', 600, 4.6, { deliveryMinutes: 30, isTrending: true }),
    P('prod-wood-adhesive', 'Wood Adhesive 5kg', 'Fevicol SH', 'cat-adhesive', 'sup-singh', 1150, 1350, 'bucket', 140, 4.8, { discountPrice: 1049, deliveryMinutes: 60, isBestSeller: true }),
    P('prod-led-bulb', 'LED Bulb 12W (Pack of 4)', 'Philips', 'cat-lights', 'sup-gupta', 449, 699, 'pack', 500, 4.6, { discountPrice: 399, deliveryMinutes: 30, isBestSeller: true, isTrending: true }),
    P('prod-ceiling-light', 'LED Ceiling Light 24W', 'Havells', 'cat-lights', 'sup-gupta', 1299, 1799, 'piece', 0, 4.5, { deliveryMinutes: 30 }),
    P('prod-door-hinge', 'SS Door Hinges (Pack of 6)', 'Godrej', 'cat-hardware', 'sup-gupta', 549, 720, 'pack', 350, 4.5, { deliveryMinutes: 30 }),
    P('prod-door-lock', 'Main Door Lock Set', 'Yale', 'cat-hardware', 'sup-gupta', 1899, 2400, 'piece', 90, 4.7, { discountPrice: 1699, deliveryMinutes: 60, isTrending: true }),
    P('prod-wash-basin', 'Ceramic Wash Basin', 'Hindware', 'cat-sanitary', 'sup-gupta', 2450, 3100, 'piece', 70, 4.6, { deliveryMinutes: 1440 }),
    P('prod-shower-set', 'Rain Shower Set', 'Jaquar', 'cat-sanitary', 'sup-gupta', 4250, 5200, 'set', 45, 4.8, { discountPrice: 3899, deliveryMinutes: 1440, isTrending: true }),
    P('prod-waterproof-coat', 'Waterproofing Coating 20L', 'Dr. Fixit', 'cat-waterproofing', 'sup-singh', 3650, 4200, 'bucket', 85, 4.7, { deliveryMinutes: 180, isBestSeller: true }),
    P('prod-crack-filler', 'Crack Filler Paste 1kg', 'Dr. Fixit', 'cat-waterproofing', 'sup-singh', 320, 399, 'piece', 400, 4.4, { deliveryMinutes: 30 }),
    P('prod-drill-machine', 'Cordless Drill Machine 12V', 'Bosch', 'cat-tools', 'sup-gupta', 3499, 4999, 'piece', 60, 4.8, { discountPrice: 3199, deliveryMinutes: 60, isBestSeller: true, isTrending: true }),
    P('prod-tape-measure', 'Measuring Tape 5m', 'Stanley', 'cat-tools', 'sup-gupta', 249, 349, 'piece', 800, 4.5, { deliveryMinutes: 30 }),
    P('prod-tile-adhesive', 'Tile Adhesive 20kg', 'MYK Laticrete', 'cat-tile-chemical', 'sup-singh', 620, 750, 'bag', 500, 4.6, { deliveryMinutes: 120, isBestSeller: true }),
    P('prod-tile-grout', 'Tile Grout 1kg', 'MYK Laticrete', 'cat-tile-chemical', 'sup-singh', 180, 240, 'pack', 700, 4.4, { discountPrice: 159, deliveryMinutes: 60 }),
    P('prod-exhaust-fan', 'Exhaust Fan 8 inch', 'Crompton', 'cat-appliances', 'sup-gupta', 1349, 1699, 'piece', 110, 4.5, { deliveryMinutes: 60 }),
    P('prod-geyser', 'Storage Geyser 15L', 'AO Smith', 'cat-appliances', 'sup-gupta', 8499, 10999, 'piece', 35, 4.7, { discountPrice: 7899, deliveryMinutes: 1440, isTrending: true }),
  ];

  const orders = [
    {
      id: 'ord-1001', customerId: 'usr-customer', supplierId: 'sup-sharma',
      items: [{ productId: 'prod-cement-ultratech', name: 'UltraTech PPC Cement 50kg', price: 385, quantity: 20, unit: 'bag' }],
      subtotal: 7700, discount: 0, couponCode: null, deliveryType: 'STANDARD', scheduledDate: null, deliveryFee: 0, total: 7700, status: 'OUT_FOR_DELIVERY',
      address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210',
      paymentMethod: 'COD', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'CONFIRMED', at: now() }, { status: 'PACKED', at: now() }, { status: 'OUT_FOR_DELIVERY', at: now() }],
    },
    {
      id: 'ord-1002', customerId: 'usr-customer2', supplierId: 'sup-gupta',
      items: [{ productId: 'prod-steel-tmt12', name: 'TMT Steel Bar 12mm Fe-550', price: 68, quantity: 500, unit: 'kg' }],
      subtotal: 34000, discount: 0, couponCode: null, deliveryType: 'STANDARD', scheduledDate: null, deliveryFee: 0, total: 34000, status: 'CONFIRMED',
      address: 'MG Road site', contactName: 'Priya Singh', contactPhone: '9866666666',
      paymentMethod: 'ONLINE', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'CONFIRMED', at: now() }],
    },
    {
      id: 'ord-1003', customerId: 'usr-customer', supplierId: 'sup-sharma',
      items: [{ productId: 'prod-bricks-red', name: 'Red Clay Bricks (Class A)', price: 9, quantity: 2000, unit: 'piece' }],
      subtotal: 18000, discount: 0, couponCode: null, deliveryType: 'STANDARD', scheduledDate: null, deliveryFee: 0, total: 18000, status: 'DELIVERED',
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


  // ---- Expert services (professional booking) ----
  const services = [
    { id: 'svc-plumber', name: 'Plumber', slug: 'plumber', icon: '🔧', description: 'Leakage, tap, pipe fitting aur bathroom plumbing ka kaam', baseCharge: 399, visitCharge: 199, unit: 'visit', durationMinutes: 60, rating: 4.7 },
    { id: 'svc-electrician', name: 'Electrician', slug: 'electrician', icon: '⚡', description: 'Wiring, switch, fan, light fitting aur MCB ka kaam', baseCharge: 349, visitCharge: 199, unit: 'visit', durationMinutes: 60, rating: 4.6 },
    { id: 'svc-painter', name: 'Painter', slug: 'painter', icon: '🎨', description: 'Ghar/room painting, putty aur primer ke saath estimate', baseCharge: 499, visitCharge: 299, unit: 'visit', durationMinutes: 120, rating: 4.5 },
    { id: 'svc-mason', name: 'Mason (Raj Mistri)', slug: 'mason', icon: '🧱', description: 'Diwaar, plaster, flooring aur construction ka kaam', baseCharge: 799, visitCharge: 299, unit: 'day', durationMinutes: 480, rating: 4.6 },
    { id: 'svc-carpenter', name: 'Carpenter', slug: 'carpenter', icon: '🪚', description: 'Darwaza, furniture repair aur plywood ka kaam', baseCharge: 599, visitCharge: 249, unit: 'visit', durationMinutes: 120, rating: 4.7 },
    { id: 'svc-tile-mistri', name: 'Tile Mistri', slug: 'tile-mistri', icon: '⬜', description: 'Floor/wall tiles lagana, grouting aur finishing', baseCharge: 699, visitCharge: 299, unit: 'day', durationMinutes: 480, rating: 4.8 },
  ];

  const serviceBookings = [
    { id: 'svb-701', customerId: 'usr-customer', serviceId: 'svc-plumber', serviceName: 'Plumber', charge: 399, address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', preferredDate: null, preferredTime: '10:00 AM', note: 'Bathroom tap leakage hai', status: 'CONFIRMED', createdAt: now() },
  ];

  // ---- Offers + demo coupons ----
  const coupons = [
    { code: 'SPL10', title: '10% off', type: 'PERCENT', value: 10, maxDiscount: 500, minSubtotal: 999, freeDelivery: false, active: true },
    { code: 'FIRST100', title: 'Flat Rs 100 off', type: 'FLAT', value: 100, maxDiscount: 100, minSubtotal: 499, freeDelivery: false, active: true },
    { code: 'BULK5', title: 'Bulk order par 5% off', type: 'PERCENT', value: 5, maxDiscount: 2000, minSubtotal: 10000, freeDelivery: false, active: true },
    { code: 'FREEDEL', title: 'Free delivery', type: 'FREE_DELIVERY', value: 0, maxDiscount: 0, minSubtotal: 299, freeDelivery: true, active: true },
  ];

  const offers = [
    { id: 'off-1', title: 'Limited Sale - 10% off', subtitle: 'Rs 999+ order par SPL10 code use karo', couponCode: 'SPL10', discountPercent: 10, active: true },
    { id: 'off-2', title: 'Pehle order par Rs 100 off', subtitle: 'Rs 499+ order par FIRST100 code use karo', couponCode: 'FIRST100', discountPercent: null, active: true },
    { id: 'off-3', title: 'Free Delivery', subtitle: 'Rs 299+ order par FREEDEL code use karo', couponCode: 'FREEDEL', discountPercent: null, active: true },
    { id: 'off-4', title: '30 Minute Express Delivery', subtitle: 'Chune hue products par, koi minimum quantity nahi', couponCode: null, discountPercent: null, active: true },
  ];

  const settings = { appName: 'Splyzo', deliveryFee: 199, expressDeliveryFee: 299, scheduledDeliveryFee: 99, freeDeliveryAbove: 5000, supportPhone: '1800-000-0000', supportEmail: 'support@splyzo.example' };

  return { categories, suppliers, users, products, orders, quotes, payments, banners, settings, services, serviceBookings, coupons, offers };
}

module.exports = { seed };
