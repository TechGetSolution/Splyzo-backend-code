# Splyzo Backend API

Node 20 + Express. Do mode hain, API dono mein ek jaisi chalti hai:

- **`DB_MODE=memory`** (default): bina DB ke in-memory demo mode.
- **`DB_MODE=prisma`**: PostgreSQL + Prisma, saare routes asal DB par chalte hain.

Andar ek store layer hai (`src/store/memoryStore.js` / `prismaStore.js`) — routes
ko farak nahi padta data RAM se aa raha hai ya PostgreSQL se. SMS OTP aur payment
ke provider adapter hain (`src/providers/sms.js`, `payment.js`): keys hon to real,
na hon to demo.

## Ek command setup (sabse aasan)
- **Windows:** `setup.bat` double-click karo
- **Mac/Linux:** `bash setup.sh`

Docker hai to PostgreSQL + seed + server, Docker nahi hai to demo mode + server.
Subah ki testing checklist: [SUBAH_CHECK_KARO.md](SUBAH_CHECK_KARO.md)

## Turant chalao (demo mode, DB nahi chahiye)
```bash
cd backend
npm install
cp .env.example .env   # DB_MODE=memory rakho
npm start              # http://localhost:4000
curl http://localhost:4000/health
npm test               # smoke test: health/auth/products/order/supplier/admin/services/coupon
```
Demo mode mein data RAM mein rehta hai — server restart par seed data wapas aa jata hai. Testing/demo ke liye perfect hai.

## PostgreSQL mode (real DB)
```bash
docker compose up -d db        # Postgres 16, localhost:5432 (splyzo/splyzo)
cp .env.example .env           # DATABASE_URL check karo, DB_MODE=prisma karo
npx prisma generate
npx prisma db push             # tables banao (ya: npx prisma migrate dev)
npm run seed                   # Sharma Traders, Gupta Hardware, cement/bricks/steel,
                               # orders/quotes/payments/settings sab seed hoga
npm start
```
Prisma mode mein order + stock + payment ek hi DB transaction mein bante hain.
Schema mein naye fields: `Order.timeline` (Json), `Payment.providerOrderId`,
`OtpChallenge` table (real OTP ka hash), `Product.stock` ab Float hai
(ton/kg mein fractional stock ke liye). Purani DB hai to `prisma db push` /
migration dobara chalana hoga.

## Demo login (OTP)
- **Demo OTP hamesha `123456` hai.** Koi real SMS nahi jata.
- Customer: phone `9876543210`, role `customer`
- Supplier (Sharma Traders): phone `9811111111`, role `supplier`
- Supplier (Gupta Hardware): phone `9822222222`, role `supplier`
- Admin: phone `9999999999`, role `admin`

```bash
curl -X POST localhost:4000/api/v1/auth/request-otp -H 'Content-Type: application/json' -d '{"phone":"9876543210","role":"customer"}'
curl -X POST localhost:4000/api/v1/auth/verify-otp  -H 'Content-Type: application/json' -d '{"phone":"9876543210","otp":"123456","role":"customer"}'
# response ka token:  Authorization: Bearer <token>
```

## Real SMS OTP (MSG91 / Twilio)
`.env` mein `OTP_DEMO_MODE=false` karo aur ek provider ki keys do:
- **MSG91**: `SMS_PROVIDER=msg91`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`
  (template DLT approved hona chahiye), chaaho to `MSG91_SENDER_ID`.
- **Twilio**: `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
  `TWILIO_FROM_NUMBER`.

Real mode mein OTP random 6-digit banta hai, sirf uska **hash** save hota hai
(5 minute expiry, 5 galat try ke baad naya OTP), aur SMS provider se jata hai.
Keys adhoori hain aur `OTP_DEMO_MODE=false` hai to `request-otp` saaf **503**
dega — jhootha "SMS bheja gaya" nahi bolega.

## Real payment (Razorpay)
Keys ke bina `ONLINE` order demo-gateway par PAID mark hota hai (real paisa nahi katega).
Real ke liye `.env` mein `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` do
(`PAYMENT_PROVIDER=razorpay` optional hai, keys dekh kar auto-detect hota hai):
- `POST /orders` (ONLINE) par Razorpay order banta hai, response mein
  `checkout: { provider, keyId, razorpayOrderId, amount (paise), currency }`
  aata hai aur payment **PENDING** rehta hai.
- App checkout ke baad `POST /payments/razorpay/verify`
  `{ orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }`
  call kare — signature verify hone par payment PAID hota hai.
- Webhook: Razorpay dashboard mein URL
  `https://<server>/api/v1/payments/razorpay/webhook`, events
  `payment.captured`, `payment.failed`, `order.paid`, aur wahan ka secret
  `.env` mein `RAZORPAY_WEBHOOK_SECRET`. Signature verify karke PAID/FAILED hota hai.
- `GET /payments/config` app ko batata hai provider demo hai ya razorpay (+ public keyId).

COD pehle jaisa hi hai: payment PENDING, order DELIVERED hone par PAID.

## API (base `/api/v1`)
| Method | Route | Kaun |
|---|---|---|
| GET | `/health` (aur root `/health`) — `dbMode`, `smsProvider`, `paymentProvider` bhi | public |
| POST | `/auth/request-otp` `{phone, role}` | public |
| POST | `/auth/verify-otp` `{phone, otp, role, name?}` → `{token, user}` | public |
| GET/PATCH | `/me` | login |
| GET | `/categories` | public |
| GET | `/suppliers?search=&openNow=&topRated=&category=` | public |
| GET | `/suppliers/nearby?lat=&lng=&radiusKm=&openNow=&category=&sort=distance/rating/fastest` — distance hisaab karke sorted, open/closed time se, ETA ke saath | public |
| GET | `/suppliers/:id` (products ke saath) | public |
| GET | `/store/status` — store open/closed, khulne ka time, delivery available, kitni dukaanen khuli | public |
| GET | `/products/:id/compare?lat=&lng=&quantity=` ya `/compare?categoryId=/search=` — alag suppliers ke price/delivery/total, `isCheapest`/`isNearest`/`isFastest` mark | public |
| POST | `/suggestions` `{productName, category?, brand?, quantity?, note?}` — suggest a product | public/login |
| GET | `/suggestions` (aur `/admin/suggestions`) | admin |
| GET | `/orders/:id/tracking` — status, delivery partner, current location, route points, ETA | owner/supplier/admin |
| PATCH | `/orders/:id/location` `{latitude, longitude, etaMinutes?, deliveryPartnerName?}` | supplier/admin |
| GET | `/products?search=&categoryId=&supplierId=&inStock=&bestSeller=&trending=&onSale=` — har product mein `discountPrice`, `effectivePrice`, `discountPercent`, `deliveryMinutes`, `isBestSeller`, `isTrending`, `inStock` | public |
| GET | `/products/:id` | public |
| POST | `/orders` `{items:[{productId,quantity}], address, contactName, contactPhone, paymentMethod, couponCode?, deliveryType?: EXPRESS/STANDARD/SCHEDULED, scheduledDate?}` → order (`discount`, `couponCode`, `deliveryType` ke saath) + `payment` (+ ONLINE real mode mein `checkout`) | customer |
| GET | `/orders`, `/orders/:id` (detail mein `payment` bhi) | customer=apne, supplier=shop ke, admin=sab |
| PATCH | `/orders/:id/status` `{status}` | supplier/admin |
| GET | `/payments/config` | public |
| POST | `/payments/razorpay/verify` | login (order owner) |
| POST | `/payments/razorpay/webhook` | Razorpay (signature se verify) |
| GET | `/services` — expert services (plumber, electrician, painter, mason, carpenter, tile mistri) charges ke saath | public |
| POST | `/services/bookings` `{serviceId, address, contactName, contactPhone, preferredDate?, preferredTime?, note?}` | customer |
| GET | `/services/bookings` — customer ko apni, admin ko saari | customer/admin |
| PATCH | `/services/bookings/:id/status` `{status: PENDING/CONFIRMED/COMPLETED/CANCELLED}` | admin |
| GET | `/offers` — offers + active demo coupons | public |
| POST | `/coupons/validate` `{code, subtotal}` → `{valid, discount, freeDelivery, finalSubtotal}` | public |
| POST/GET | `/quotes` | login |
| PATCH | `/quotes/:id/respond` `{price, message}` | supplier/admin |
| GET | `/supplier/dashboard` | supplier |
| POST/PATCH/DELETE | `/supplier/products[/:id]` | supplier |
| GET | `/admin/stats`, `/admin/users?role=`, `/admin/suppliers`, `/admin/orders`, `/admin/payments`, `/admin/quotes`, `/admin/products`, `/admin/banners`, `/admin/settings` | admin |
| PATCH | `/admin/suppliers/:id/approve` `{approved:true/false}` (+ `/reject`) | admin |
| POST/PATCH/DELETE | `/admin/categories[/:id]` | admin |
| PATCH | `/admin/settings` | admin |

Order status flow: `PLACED → CONFIRMED → PACKED → OUT_FOR_DELIVERY → DELIVERED`, ya `CANCELLED`.
Delivery: STANDARD ₹199 (₹5,000+ par free), EXPRESS (30 min) ₹299, SCHEDULED ₹99 (₹5,000+ par free).
No minimum quantity — chhota order bhi chalega. Demo coupons: `SPL10` (10% off, max ₹500, ₹999+),
`FIRST100` (flat ₹100 off, ₹499+), `BULK5` (5% off, max ₹2,000, ₹10,000+), `FREEDEL` (free delivery, ₹299+).
Catalog mein 19 categories, 9 suppliers (8 approved) aur 65 demo products hain (real photo, brand, pack-size `variants` ke saath — order mein `variantId` bhejne par variant ka price lagta hai); kuch par `discountPrice` (sale rate) hai,
order mein wahi rate lagta hai. Har response: `{success:true, data:...}` ya `{success:false, error:"..."}`.

## Test
```bash
npm test    # apna memory-mode server utha kar 58 checks chalata hai
# Prisma mode par wahi test:
DB_MODE=prisma DATABASE_URL=postgresql://... npm test
# Pehle se chalte server par:
BASE=http://localhost:4000 npm test
```

## Real keys ke bina kya nahi chalega
- **SMS OTP**: demo OTP `123456` chalega, real SMS ke liye MSG91/Twilio account + keys (upar dekho).
- **Online payment**: demo-gateway PAID hoga, real paisa nahi katega. Razorpay keys + webhook lagega (upar dekho).
- **Maps / push notification**: backend mein abhi nahi hai; Google Maps + Firebase keys baad mein.

## Docker
```bash
docker compose up --build   # API :4000 + Postgres :5432
```
