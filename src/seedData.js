'use strict';
// Demo seed data - memory mode aur Prisma seed dono yahi use karte hain.
const now = () => new Date().toISOString();
// Real stock photos (Pexels direct URLs, customer app mein verify ki gayi).
const px = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;
const IMG = {
  cement: px(29817952), bricks: px(33973793), steel: px(5623179), sand: px(4888564),
  paint: px(7218683), electrical: px(3615711), plumbing: px(9658236), tiles: px(6444240),
  building: px(6473974), plywood: px(7479035), ceiling: px(12403990), adhesive: px(6444240),
  lights: px(7425363), hardware: px(965878), sanitary: px(6781116), waterproof: px(7218011),
  tools: px(5974382), tileChem: px(6207818), appliances: px(7601158), shop: px(6473974),
};
const CAT_IMG = {
  'cat-cement': IMG.cement, 'cat-bricks': IMG.bricks, 'cat-steel': IMG.steel, 'cat-sand': IMG.sand,
  'cat-paint': IMG.paint, 'cat-electrical': IMG.electrical, 'cat-plumbing': IMG.plumbing, 'cat-tiles': IMG.tiles,
  'cat-building-materials': IMG.building, 'cat-plywood': IMG.plywood, 'cat-false-ceiling': IMG.ceiling,
  'cat-adhesive': IMG.adhesive, 'cat-lights': IMG.lights, 'cat-hardware': IMG.hardware,
  'cat-sanitary': IMG.sanitary, 'cat-waterproofing': IMG.waterproof, 'cat-tools': IMG.tools,
  'cat-tile-chemical': IMG.tileChem, 'cat-appliances': IMG.appliances,
};
// Demo area ka centre (Lal Bazar). Supplier lat/lng iske aas-paas hain taaki
// /suppliers/nearby ka distance hisaab asal lage.
const AREA = { latitude: 28.6139, longitude: 77.2090 };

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

  categories.forEach((c) => { c.imageUrl = CAT_IMG[c.id] || IMG.building; });

  const suppliers = [
    { id: 'sup-sharma', name: 'Sharma Traders', ownerName: 'Rajesh Sharma', phone: '9811111111', area: 'Lal Bazar', address: 'Shop 12, Lal Bazar Main Road', distanceKm: 0.8, rating: 4.8, ratingCount: 324, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '2-4 hrs', imageUrl: IMG.cement, latitude: 28.6201, longitude: 77.2135, deliveryCharge: 99, openTime: '08:00', closeTime: '22:00', categories: ['cement', 'bricks', 'sand', 'building-materials'] },
    { id: 'sup-gupta', name: 'Gupta Hardware', ownerName: 'Amit Gupta', phone: '9822222222', area: 'Lal Bazar', address: 'Shop 45, Hardware Market, Lal Bazar', distanceKm: 1.2, rating: 4.6, ratingCount: 218, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '3-5 hrs', imageUrl: IMG.hardware, latitude: 28.6048, longitude: 77.2180, deliveryCharge: 149, openTime: '08:00', closeTime: '21:30', categories: ['steel', 'electrical', 'plumbing', 'lights', 'hardware-fittings', 'tools', 'sanitary-bath-fittings', 'home-appliances'] },
    { id: 'sup-khan', name: 'Khan Building Material', ownerName: 'Imran Khan', phone: '9833333333', area: 'Station Road', address: 'Station Road, near Railway Crossing', distanceKm: 2.1, rating: 4.5, ratingCount: 156, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '4-6 hrs', imageUrl: IMG.steel, latitude: 28.6305, longitude: 77.1960, deliveryCharge: 199, openTime: '07:30', closeTime: '22:00', categories: ['cement', 'steel', 'sand'] },
    { id: 'sup-singh', name: 'Singh Paints & Tiles', ownerName: 'Harpreet Singh', phone: '9844444444', area: 'MG Road', address: 'MG Road, City Centre', distanceKm: 2.8, rating: 4.7, ratingCount: 189, openNow: false, verified: true, status: 'APPROVED', deliveryTime: 'Next day', imageUrl: IMG.paint, latitude: 28.5960, longitude: 77.1850, deliveryCharge: 149, openTime: '09:00', closeTime: '21:00', categories: ['paint', 'tiles', 'plywood-laminates', 'false-ceiling-drywall', 'adhesive-sealants', 'water-proofing', 'tile-chemical-accessories'] },
    { id: 'sup-verma', name: 'Verma Building Store', ownerName: 'Sanjay Verma', phone: '9855555555', area: 'New Market', address: 'New Market, Block B', distanceKm: 3.4, rating: 0, ratingCount: 0, openNow: true, verified: false, status: 'PENDING', deliveryTime: '—', imageUrl: IMG.bricks, latitude: 28.6400, longitude: 77.2300, deliveryCharge: 199, openTime: '08:00', closeTime: '20:00', categories: ['cement', 'bricks'] },
    { id: 'sup-city', name: 'City Build Mart', ownerName: 'Rohit Malhotra', phone: '9877777777', area: 'Civil Lines', address: 'Civil Lines Chowk, Shop 3', distanceKm: 2.3, rating: 4.4, ratingCount: 142, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '1-2 hrs', imageUrl: IMG.building, latitude: 28.6280, longitude: 77.2250, deliveryCharge: 79, openTime: '08:00', closeTime: '22:30', categories: ['cement', 'bricks', 'sand', 'tiles', 'plywood-laminates', 'paint', 'building-materials'] },
    { id: 'sup-national', name: 'National Traders', ownerName: 'Vikram Sethi', phone: '9888888888', area: 'Industrial Area', address: 'Plot 18, Industrial Area Phase 1', distanceKm: 3.0, rating: 4.3, ratingCount: 98, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '2-3 hrs', imageUrl: IMG.steel, latitude: 28.5900, longitude: 77.2350, deliveryCharge: 249, openTime: '08:30', closeTime: '20:30', categories: ['cement', 'steel', 'tools', 'building-materials'] },
    { id: 'sup-patel', name: 'Patel Electricals', ownerName: 'Nilesh Patel', phone: '9899999999', area: 'Lal Bazar', address: 'Shop 7, Electric Market, Lal Bazar', distanceKm: 1.0, rating: 4.7, ratingCount: 264, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '30-45 min', imageUrl: IMG.electrical, latitude: 28.6175, longitude: 77.2010, deliveryCharge: 49, openTime: '08:00', closeTime: '22:00', categories: ['electrical', 'lights', 'home-appliances'] },
    { id: 'sup-royal', name: 'Royal Sanitary & Tiles', ownerName: 'Farhan Sheikh', phone: '9812345678', area: 'MG Road', address: 'MG Road, near City Mall', distanceKm: 2.6, rating: 4.6, ratingCount: 173, openNow: true, verified: true, status: 'APPROVED', deliveryTime: '2-4 hrs', imageUrl: IMG.sanitary, latitude: 28.6000, longitude: 77.1900, deliveryCharge: 129, openTime: '09:00', closeTime: '21:30', categories: ['plumbing', 'sanitary-bath-fittings', 'tiles', 'tile-chemical-accessories'] },
  ];

  const users = [
    { id: 'usr-admin', name: 'Splyzo Admin', phone: '9999999999', role: 'admin', supplierId: null, address: 'Splyzo Office', createdAt: now() },
    { id: 'usr-customer', name: 'Demo Customer', phone: '9876543210', role: 'customer', supplierId: null, address: 'House 21, Lal Bazar', createdAt: now() },
    { id: 'usr-sharma', name: 'Rajesh Sharma', phone: '9811111111', role: 'supplier', supplierId: 'sup-sharma', address: 'Shop 12, Lal Bazar', createdAt: now() },
    { id: 'usr-gupta', name: 'Amit Gupta', phone: '9822222222', role: 'supplier', supplierId: 'sup-gupta', address: 'Shop 45, Lal Bazar', createdAt: now() },
    { id: 'usr-city', name: 'Rohit Malhotra', phone: '9877777777', role: 'supplier', supplierId: 'sup-city', address: 'Civil Lines Chowk', createdAt: now() },
    { id: 'usr-national', name: 'Vikram Sethi', phone: '9888888888', role: 'supplier', supplierId: 'sup-national', address: 'Industrial Area', createdAt: now() },
    { id: 'usr-patel', name: 'Nilesh Patel', phone: '9899999999', role: 'supplier', supplierId: 'sup-patel', address: 'Electric Market, Lal Bazar', createdAt: now() },
    { id: 'usr-royal', name: 'Farhan Sheikh', phone: '9812345678', role: 'supplier', supplierId: 'sup-royal', address: 'MG Road', createdAt: now() },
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
    inStock: stock > 0, rating, imageUrl: opts.imageUrl || CAT_IMG[categoryId] || IMG.building,
    variants: opts.variants || [],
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


  // ---- Variants (pack size options) - ADD button par "2 options" wala feature ----
  const VARIANTS = {
    'prod-cement-ultratech': [{ id: 'v-25kg', label: '25 Kg', price: 210, mrp: 240, unit: 'bag' }, { id: 'v-50kg', label: '50 Kg', price: 385, mrp: 420, unit: 'bag' }],
    'prod-cement-ambuja': [{ id: 'v-25kg', label: '25 Kg', price: 205, mrp: 235, unit: 'bag' }, { id: 'v-50kg', label: '50 Kg', price: 375, mrp: 410, unit: 'bag' }],
    'prod-bricks-red': [{ id: 'v-100pcs', label: '100 pcs', price: 900, mrp: 1100, unit: 'pack' }, { id: 'v-500pcs', label: '500 pcs', price: 4250, mrp: 5500, unit: 'pack' }, { id: 'v-1000pcs', label: '1000 pcs', price: 8000, mrp: 11000, unit: 'pack' }],
    'prod-steel-tmt12': [{ id: 'v-100kg', label: '100 Kg', price: 6800, mrp: 7400, unit: 'bundle' }, { id: 'v-500kg', label: '500 Kg', price: 33500, mrp: 37000, unit: 'bundle' }, { id: 'v-1ton', label: '1 Ton', price: 66000, mrp: 74000, unit: 'ton' }],
    'prod-sand-river': [{ id: 'v-1ton', label: '1 Ton', price: 1450, mrp: 1600, unit: 'ton' }, { id: 'v-5ton', label: '5 Ton Truck', price: 6900, mrp: 8000, unit: 'truck' }],
    'prod-paint-asian': [{ id: 'v-1l', label: '1 L', price: 420, mrp: 480, unit: 'tin' }, { id: 'v-4l', label: '4 L', price: 1450, mrp: 1650, unit: 'bucket' }, { id: 'v-10l', label: '10 L', price: 2999, mrp: 3600, unit: 'bucket' }, { id: 'v-20l', label: '20 L', price: 5650, mrp: 6800, unit: 'bucket' }],
    'prod-paint-primer': [{ id: 'v-4l', label: '4 L', price: 650, mrp: 760, unit: 'bucket' }, { id: 'v-10l', label: '10 L', price: 1450, mrp: 1650, unit: 'bucket' }, { id: 'v-20l', label: '20 L', price: 2699, mrp: 3200, unit: 'bucket' }],
    'prod-wire-copper': [{ id: 'v-45m', label: '45 m Roll', price: 949, mrp: 1150, unit: 'roll' }, { id: 'v-90m', label: '90 m Roll', price: 1749, mrp: 2200, unit: 'roll' }],
    'prod-pipe-pvc': [{ id: 'v-2inch', label: '2 inch', price: 310, mrp: 380, unit: 'piece' }, { id: 'v-4inch', label: '4 inch', price: 520, mrp: 620, unit: 'piece' }, { id: 'v-6inch', label: '6 inch', price: 840, mrp: 990, unit: 'piece' }],
    'prod-tiles-floor': [{ id: 'v-2x2', label: '2x2 ft', price: 52, mrp: 72, unit: 'sq ft' }, { id: 'v-2x4', label: '2x4 ft', price: 68, mrp: 90, unit: 'sq ft' }],
    'prod-plywood-bwp': [{ id: 'v-12mm', label: '12 mm', price: 2150, mrp: 2500, unit: 'sheet' }, { id: 'v-18mm', label: '18 mm', price: 2850, mrp: 3200, unit: 'sheet' }],
    'prod-pop-powder': [{ id: 'v-10kg', label: '10 Kg', price: 180, mrp: 220, unit: 'bag' }, { id: 'v-25kg', label: '25 Kg', price: 380, mrp: 450, unit: 'bag' }, { id: 'v-40kg', label: '40 Kg', price: 560, mrp: 680, unit: 'bag' }],
    'prod-wood-adhesive': [{ id: 'v-1kg', label: '1 Kg', price: 260, mrp: 310, unit: 'pack' }, { id: 'v-5kg', label: '5 Kg', price: 1049, mrp: 1350, unit: 'bucket' }, { id: 'v-10kg', label: '10 Kg', price: 1950, mrp: 2400, unit: 'bucket' }],
    'prod-waterproof-coat': [{ id: 'v-5l', label: '5 L', price: 1050, mrp: 1250, unit: 'bucket' }, { id: 'v-20l', label: '20 L', price: 3650, mrp: 4200, unit: 'bucket' }],
    'prod-tile-adhesive': [{ id: 'v-5kg', label: '5 Kg', price: 190, mrp: 240, unit: 'bag' }, { id: 'v-20kg', label: '20 Kg', price: 620, mrp: 750, unit: 'bag' }],
    'prod-geyser': [{ id: 'v-10l', label: '10 L', price: 6499, mrp: 8499, unit: 'piece' }, { id: 'v-15l', label: '15 L', price: 7899, mrp: 10999, unit: 'piece' }, { id: 'v-25l', label: '25 L', price: 10499, mrp: 13999, unit: 'piece' }],
    'prod-led-bulb': [{ id: 'v-2pack', label: 'Pack of 2', price: 229, mrp: 399, unit: 'pack' }, { id: 'v-4pack', label: 'Pack of 4', price: 399, mrp: 699, unit: 'pack' }],
  };
  products.forEach((p) => { if (VARIANTS[p.id]) p.variants = VARIANTS[p.id]; });

  // ---- Aur products: wahi material alag suppliers par (price compare ke liye) ----
  products.push(
    P('prod-cement-ultratech-city', 'UltraTech PPC Cement 50kg', 'UltraTech', 'cat-cement', 'sup-city', 372, 420, 'bag', 800, 4.8, { deliveryMinutes: 60, isBestSeller: true, variants: [{ id: 'v-25kg', label: '25 Kg', price: 200, mrp: 240, unit: 'bag' }, { id: 'v-50kg', label: '50 Kg', price: 372, mrp: 420, unit: 'bag' }] }),
    P('prod-cement-ultratech-national', 'UltraTech PPC Cement 50kg', 'UltraTech', 'cat-cement', 'sup-national', 368, 420, 'bag', 1200, 4.8, { deliveryMinutes: 120, variants: [{ id: 'v-50kg', label: '50 Kg', price: 368, mrp: 420, unit: 'bag' }] }),
    P('prod-cement-acc', 'ACC Gold Cement 50kg', 'ACC', 'cat-cement', 'sup-city', 398, 440, 'bag', 450, 4.7, { deliveryMinutes: 60, isTrending: true }),
    P('prod-cement-white', 'White Cement 5kg', 'Birla White', 'cat-cement', 'sup-sharma', 340, 399, 'bag', 260, 4.6, { deliveryMinutes: 30 }),
    P('prod-bricks-red-city', 'Red Clay Bricks (Class A)', 'Local Kiln', 'cat-bricks', 'sup-city', 8.5, 11, 'piece', 30000, 4.5, { deliveryMinutes: 90 }),
    P('prod-blocks-concrete', 'Concrete Blocks 400x200x150mm', 'Local', 'cat-bricks', 'sup-national', 42, 50, 'piece', 9000, 4.4, { deliveryMinutes: 180 }),
    P('prod-steel-tmt16', 'TMT Steel Bar 16mm Fe-550', 'Tata Tiscon', 'cat-steel', 'sup-national', 67, 73, 'kg', 8000, 4.9, { deliveryMinutes: 180 }),
    P('prod-steel-binding-wire', 'Binding Wire 25kg Roll', 'Local', 'cat-steel', 'sup-gupta', 1650, 1900, 'roll', 220, 4.5, { deliveryMinutes: 60 }),
    P('prod-sand-msand', 'M-Sand (Manufactured Sand)', 'Local', 'cat-sand', 'sup-city', 1350, 1500, 'ton', 260, 4.4, { deliveryMinutes: 120, isTrending: true }),
    P('prod-aggregate-10', 'Stone Aggregate 10mm', 'Local', 'cat-sand', 'sup-sharma', 1180, 1320, 'ton', 190, 4.3),
    P('prod-paint-putty', 'Wall Putty 40kg', 'Birla White', 'cat-paint', 'sup-city', 980, 1150, 'bag', 340, 4.6, { discountPrice: 899, deliveryMinutes: 60, isBestSeller: true, variants: [{ id: 'v-20kg', label: '20 Kg', price: 520, mrp: 620, unit: 'bag' }, { id: 'v-40kg', label: '40 Kg', price: 899, mrp: 1150, unit: 'bag' }] }),
    P('prod-paint-enamel', 'Enamel Paint 4L (White)', 'Asian Paints', 'cat-paint', 'sup-singh', 1180, 1350, 'tin', 95, 4.5, { deliveryMinutes: 120 }),
    P('prod-wire-copper-patel', 'Copper Wire 1.5 sq mm (90m)', 'Polycab', 'cat-electrical', 'sup-patel', 1850, 2200, 'roll', 320, 4.7, { discountPrice: 1699, deliveryMinutes: 30, isBestSeller: true, variants: [{ id: 'v-45m', label: '45 m Roll', price: 899, mrp: 1150, unit: 'roll' }, { id: 'v-90m', label: '90 m Roll', price: 1699, mrp: 2200, unit: 'roll' }] }),
    P('prod-mcb-32a', 'MCB 32A Double Pole', 'Havells', 'cat-electrical', 'sup-patel', 420, 560, 'piece', 480, 4.6, { deliveryMinutes: 30 }),
    P('prod-fan-ceiling', 'Ceiling Fan 1200mm BLDC', 'Crompton', 'cat-electrical', 'sup-patel', 2899, 3799, 'piece', 75, 4.7, { discountPrice: 2649, deliveryMinutes: 60, isTrending: true }),
    P('prod-pipe-cpvc', 'CPVC Pipe 1 inch (3m)', 'Supreme', 'cat-plumbing', 'sup-royal', 460, 560, 'piece', 410, 4.6, { deliveryMinutes: 60 }),
    P('prod-tap-brass-royal', 'Brass Basin Tap', 'Jaquar', 'cat-plumbing', 'sup-royal', 1099, 1400, 'piece', 130, 4.8, { deliveryMinutes: 60 }),
    P('prod-wc-commode', 'Western Commode (Floor Mounted)', 'Hindware', 'cat-sanitary', 'sup-royal', 6850, 8500, 'piece', 40, 4.6, { deliveryMinutes: 1440 }),
    P('prod-tiles-floor-city', 'Vitrified Floor Tiles 2x2 ft', 'Kajaria', 'cat-tiles', 'sup-city', 55, 72, 'sq ft', 6000, 4.7, { discountPrice: 49, deliveryMinutes: 1440 }),
    P('prod-plywood-commercial', 'Commercial Plywood 18mm (8x4 ft)', 'Greenply', 'cat-plywood', 'sup-city', 1980, 2400, 'sheet', 180, 4.5, { deliveryMinutes: 1440 }),
    P('prod-gypsum-channel', 'GI Channel Set (False Ceiling)', 'Gyproc', 'cat-false-ceiling', 'sup-singh', 145, 190, 'piece', 900, 4.4, { deliveryMinutes: 120 }),
    P('prod-led-strip', 'LED Strip Light 5m', 'Philips', 'cat-lights', 'sup-patel', 799, 1199, 'roll', 260, 4.5, { discountPrice: 699, deliveryMinutes: 30, isTrending: true }),
    P('prod-door-handle', 'SS Door Handle Pair', 'Godrej', 'cat-hardware', 'sup-gupta', 649, 850, 'pair', 300, 4.6, { deliveryMinutes: 30 }),
    P('prod-grinder', 'Angle Grinder 4 inch', 'Bosch', 'cat-tools', 'sup-national', 2299, 3199, 'piece', 55, 4.7, { deliveryMinutes: 120 }),
    P('prod-hammer-set', 'Hammer + Tool Kit Set (32 pcs)', 'Stanley', 'cat-tools', 'sup-gupta', 1299, 1899, 'set', 140, 4.6, { discountPrice: 1149, deliveryMinutes: 30 }),
    P('prod-water-tank', 'Water Tank 1000L (3 Layer)', 'Sintex', 'cat-building-materials', 'sup-national', 6850, 7999, 'piece', 30, 4.7, { deliveryMinutes: 1440, isTrending: true, variants: [{ id: 'v-500l', label: '500 L', price: 3850, mrp: 4600, unit: 'piece' }, { id: 'v-1000l', label: '1000 L', price: 6850, mrp: 7999, unit: 'piece' }, { id: 'v-2000l', label: '2000 L', price: 12499, mrp: 14999, unit: 'piece' }] }),
    P('prod-tile-spacer', 'Tile Spacers 3mm (Pack of 100)', 'MYK Laticrete', 'cat-tile-chemical', 'sup-royal', 149, 199, 'pack', 900, 4.4, { deliveryMinutes: 60 }),
  );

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


  // Tracking demo data: delivery partner + map position (supplier -> customer).
  const TRACKING = {
    'ord-1001': { deliveryPartnerName: 'Ramesh Kumar', deliveryPartnerPhone: '9812345001', currentLat: 28.6175, currentLng: 77.2115, destinationLat: AREA.latitude, destinationLng: AREA.longitude, etaMinutes: 15 },
    'ord-1002': { deliveryPartnerName: null, deliveryPartnerPhone: null, currentLat: 28.6048, currentLng: 77.2180, destinationLat: 28.6000, destinationLng: 77.2000, etaMinutes: 90 },
    'ord-1003': { deliveryPartnerName: 'Ramesh Kumar', deliveryPartnerPhone: '9812345001', currentLat: AREA.latitude, currentLng: AREA.longitude, destinationLat: AREA.latitude, destinationLng: AREA.longitude, etaMinutes: 0 },
  };
  orders.push(
    {
      id: 'ord-1004', customerId: 'usr-customer', supplierId: 'sup-patel',
      items: [{ productId: 'prod-led-bulb', name: 'LED Bulb 12W (Pack of 4)', price: 399, quantity: 2, unit: 'pack' }],
      subtotal: 798, discount: 0, couponCode: null, deliveryType: 'EXPRESS', scheduledDate: null, deliveryFee: 299, total: 1097, status: 'PLACED',
      address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210',
      paymentMethod: 'ONLINE', createdAt: now(), timeline: [{ status: 'PLACED', at: now() }],
    },
    {
      id: 'ord-1005', customerId: 'usr-customer2', supplierId: 'sup-city',
      items: [{ productId: 'prod-cement-ultratech-city', name: 'UltraTech PPC Cement 50kg', price: 372, quantity: 50, unit: 'bag' }],
      subtotal: 18600, discount: 930, couponCode: 'BULK5', deliveryType: 'SCHEDULED', scheduledDate: '2026-12-27', deliveryFee: 0, total: 17670, status: 'PACKED',
      address: 'MG Road site', contactName: 'Priya Singh', contactPhone: '9866666666',
      paymentMethod: 'COD', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'CONFIRMED', at: now() }, { status: 'PACKED', at: now() }],
    },
    {
      id: 'ord-1006', customerId: 'usr-customer', supplierId: 'sup-gupta',
      items: [{ productId: 'prod-switch-modular', name: 'Modular Switch Plate 6 Module', price: 349, quantity: 4, unit: 'piece' }],
      subtotal: 1396, discount: 0, couponCode: null, deliveryType: 'STANDARD', scheduledDate: null, deliveryFee: 199, total: 1595, status: 'CANCELLED',
      address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210',
      paymentMethod: 'COD', createdAt: now(),
      timeline: [{ status: 'PLACED', at: now() }, { status: 'CANCELLED', at: now() }],
    },
  );
  orders.forEach((o) => Object.assign(o, TRACKING[o.id] || {
    deliveryPartnerName: null, deliveryPartnerPhone: null,
    currentLat: null, currentLng: null,
    destinationLat: AREA.latitude, destinationLng: AREA.longitude, etaMinutes: null,
  }));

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

  quotes.push(
    { id: 'quo-503', customerId: 'usr-customer', supplierId: 'sup-city', material: 'Vitrified Tiles 2x2', quantity: 1200, unit: 'sq ft', note: 'Poore ghar ki flooring hai', deliveryAddress: 'Lal Bazar site', status: 'PENDING', supplierPrice: null, supplierMessage: null, createdAt: now() },
    { id: 'quo-504', customerId: 'usr-customer2', supplierId: null, material: 'River Sand', quantity: 10, unit: 'ton', note: 'Jo supplier sabse sasta de', deliveryAddress: 'MG Road', status: 'PENDING', supplierPrice: null, supplierMessage: null, createdAt: now() },
  );
  serviceBookings.push(
    { id: 'svb-702', customerId: 'usr-customer2', serviceId: 'svc-painter', serviceName: 'Painter', charge: 499, address: 'MG Road', contactName: 'Priya Singh', contactPhone: '9866666666', preferredDate: null, preferredTime: '9:00 AM', note: '2 room paint karwana hai', status: 'PENDING', createdAt: now() },
    { id: 'svb-703', customerId: 'usr-customer', serviceId: 'svc-tile-mistri', serviceName: 'Tile Mistri', charge: 699, address: 'House 21, Lal Bazar', contactName: 'Demo Customer', contactPhone: '9876543210', preferredDate: null, preferredTime: '8:00 AM', note: 'Bathroom tiles', status: 'COMPLETED', createdAt: now() },
  );

  // ---- Product suggestions (Suggest a product) ----
  const suggestions = [
    { id: 'sug-801', customerId: 'usr-customer', productName: 'AAC Block Adhesive 40kg', category: 'Adhesive & Sealants', brand: 'MYK Laticrete', quantity: '20 bag', note: 'Site par chahiye, catalog mein nahi mila', status: 'PENDING', createdAt: now() },
    { id: 'sug-802', customerId: 'usr-customer2', productName: 'Solar Water Heater 200L', category: 'Home Appliances', brand: '', quantity: '1', note: '', status: 'PENDING', createdAt: now() },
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

  const settings = { appName: 'Splyzo', deliveryFee: 199, expressDeliveryFee: 299, scheduledDeliveryFee: 99, freeDeliveryAbove: 5000, supportPhone: '1800-000-0000', supportEmail: 'support@splyzo.example', storeOpenTime: '08:00', storeCloseTime: '22:00', areaName: 'Lal Bazar', areaLatitude: AREA.latitude, areaLongitude: AREA.longitude };

  return { categories, suppliers, users, products, orders, quotes, payments, banners, settings, services, serviceBookings, coupons, offers, suggestions };
}

module.exports = { seed };
