# Subah Check Karo — Splyzo Backend

Mohd, backend pura ready hai. Subah bas ye steps follow karo.

## 1. Backend chalao (ek hi command)

Pehle backend folder mein jao:

- **Windows:** `setup.bat` par double-click karo
- **Mac / Linux:** terminal mein `bash setup.sh` chalao

Ye khud karega: packages install, `.env` banana, database ready, seed data
(9 suppliers, 65 products, orders, sab kuch), aur server start.

> Docker Desktop installed hai to asli **PostgreSQL database** chalega.
> Docker nahi hai to **demo mode** chalega — bina database ke, data RAM mein.
> Dono mein API ek jaisi chalti hai, testing ke liye demo mode kaafi hai.

Server chalne par ye dikhega: `Splyzo backend running on http://localhost:4000`

## 2. Health check

Browser mein kholo: **http://localhost:4000/health**

`status: ok` aana chahiye. `dbMode` mein `memory` ya `prisma` dikhega —
jo bhi ho, dono sahi hain.

## 3. Demo login (OTP hamesha 123456)

| Kaun | Mobile number | Role |
|---|---|---|
| Customer | `9876543210` | customer |
| Supplier (Sharma Traders) | `9811111111` | supplier |
| Supplier (Gupta Hardware) | `9822222222` | supplier |
| Supplier (City Build Mart) | `9877777777` | supplier |
| Admin | `9999999999` | admin |

Koi real SMS nahi jayega. App mein number daalo, OTP `123456` daalo, login ho jayega.

## 4. Kya-kya test karo (checklist)

**Customer app se:**
- [ ] Login (9876543210 / OTP 123456)
- [ ] Home par Nearby Suppliers dikhein (distance, rating, Open/Closed)
- [ ] Category kholo, product ADD karo, pack size (variant) chuno
- [ ] Cart → checkout → order place karo (coupon `SPL10` try karo)
- [ ] Order tracking map par dikhe, ETA aaye
- [ ] Price compare: cement alag dukaanon par kitne ka hai
- [ ] Suggest a product form bharo
- [ ] Expert service book karo (plumber)
- [ ] Bulk quote maango

**Supplier app se:**
- [ ] Login (9811111111 / OTP 123456)
- [ ] Dashboard par orders dikhein
- [ ] Naya order accept karo, status aage badhao (Packed → Out for Delivery)
- [ ] Product add/edit karo, stock badlo
- [ ] Bulk quote ka jawab do

**Admin dashboard se:**
- [ ] Login (9999999999 / OTP 123456)
- [ ] Stats dikhein (users, suppliers, orders, revenue)
- [ ] Pending supplier (Verma Building Store) approve karo
- [ ] Orders, payments, quotes dekho
- [ ] Category add karo

**Sabse important test:** Customer se order karo → Supplier app mein wo order
dikhe → Supplier use Delivered kare → Customer tracking mein Delivered dikhe →
Admin mein order + payment dikhe. Ye chal gaya to sab connected hai.

## 5. Khud test chalana ho to

```bash
npm test
```

58 checks chalte hain — auth, nearby, compare, order, variant, tracking,
supplier, admin, coupon, services, sab. `58 pass, 0 fail` aana chahiye.

## 6. Kuch gadbad ho to

- **Port 4000 busy hai:** `.env` mein `PORT=4001` kar do, phir app mein bhi wahi port.
- **App backend se connect nahi ho raha:** phone aur computer ek hi Wi-Fi par hon,
  app mein computer ka IP use karo (jaise `http://192.168.1.5:4000`), `localhost` nahi.
  Android emulator mein `http://10.0.2.2:4000` use hota hai.
- **Data reset karna hai:** demo mode mein server band karke dobara chalao,
  seed data wapas aa jayega. PostgreSQL mode mein `npm run seed` dobara chalao.
- **Error aaye:** error ka screenshot/text Muse ko bhej do, fix ho jayega.

## Database mein kya ready hai

- 19 categories (photo ke saath)
- 9 suppliers (8 approved + 1 pending approval ke liye), sabke location,
  rating, timing, delivery charge ke saath
- 65 products real photo, brand, discount, pack-size variants ke saath
- 6 demo orders alag-alag status mein (tracking wala order bhi)
- Bulk quotes, expert services + bookings, offers/coupons, product suggestions

Real launch ke liye baad mein lagega: server/hosting, MSG91 SMS account,
Razorpay account, Google Maps key. Wo sab accounts banne ke baad connect hoga —
keys kabhi chat ya Git mein mat bhejna, sirf server ki `.env` mein.
