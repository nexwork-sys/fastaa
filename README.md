# Fastaa — Pre-Order & Pickup App (React Native + Node + MongoDB + Cloudinary)

Customer ghar baithe order + payment karta hai → dukan wala pack karke **Ready for Pickup** karta hai → customer dukan se ready saaman utha leta hai.
Delivery nahi hai. Line me wait nahi, "khatam ho gaya" sunke khaali haath wapas nahi.

```
fastaa-rn/
├─ backend/          Node.js + Express + MongoDB (Mongoose) + Cloudinary   → Render
├─ apps/merchant/    React Native (Expo)  → Merchant APK
├─ apps/customer/    React Native (Expo)  → Customer APK
├─ apps/admin/       React Native (Expo)  → Admin APK
├─ shared/           teeno apps ka common code (api, ui, config)
├─ set-api-url.js    backend URL teeno apps me set karta hai
└─ render.yaml       Render blueprint
```

---------------------------------------------------------------------
## STEP 1 — MongoDB Atlas (database)
1. https://cloud.mongodb.com → free account → **Create a free cluster (M0)**.
2. **Database Access** → Add user (username + password yaad rakhein).
3. **Network Access** → Add IP → **Allow access from anywhere (0.0.0.0/0)** (Render ka IP badalta rehta hai).
4. **Connect → Drivers** → connection string copy karein, aisi hogi:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/fastaa?retryWrites=true&w=majority`
   (`/fastaa` database ka naam hai, password me special character ho to URL-encode karein.)

## STEP 2 — Cloudinary (images)
1. https://cloudinary.com → free account.
2. Dashboard par **Cloud name**, **API Key**, **API Secret** milenge. Teeno copy karein.
(Images `fastaa/merchants`, `fastaa/products`, `fastaa/payments`, `fastaa/admin` folders me apne aap jaati hain.)

## STEP 3 — Backend ko Render par deploy
1. `backend/` folder (ya poora project) GitHub par push karein.
2. https://render.com → **New → Web Service** → apna repo chunein.
   - Root Directory: `backend`   - Build: `npm install`   - Start: `npm start`
   (ya **New → Blueprint** se `render.yaml` use karein.)
3. **Environment** me ye variables daalein:

| Key | Value |
|---|---|
| `MONGODB_URI` | Step 1 wali string |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Step 2 se |
| `JWT_SECRET` | koi lambi random string |
| `DEFAULT_ADMIN_PIN` | `1234` (pehli baar ke liye) |

4. Deploy hone ke baad URL milega, jaise `https://fastaa-backend.onrender.com`.
   Browser me `https://.../health` kholein → `{"ok":true,"db":true}` aana chahiye.

> Render free plan 15 min idle rehne par so jata hai; pehli request me 30-50 sec lagte hain (app 70 sec tak wait karta hai).
> Isse bachne ke liye https://uptimerobot.com par `/health` ko har 5 min ping karwa dein (free).

## STEP 4 — Apps me backend URL daalein
Computer me Node.js (18+) install ho, phir project ke root me:
```
node set-api-url.js https://fastaa-backend.onrender.com
```
Ye `shared/config.js` update karke teeno apps me copy kar deta hai.

## STEP 5 — Local testing (optional, APK banane se pehle)
```
cd apps/customer
npm install
npx expo start
```
Phone me **Expo Go** app se QR scan karein. (Merchant/Admin ke liye bhi aise hi.)

## STEP 6 — 3 APK banana (EAS Build)
https://expo.dev par free account banayein, phir:
```
npm install -g eas-cli
eas login

cd apps/merchant
npm install
eas init          # project link karega (ek baar)
eas build -p android --profile preview     # APK ka download link milega

cd ../customer   # yahi 3 command dobara
cd ../admin      # yahi 3 command dobara
```
Build cloud par hota hai (10-20 min). Link se APK download karke phone me install karein ("Install unknown apps" allow karna padega).

---------------------------------------------------------------------
## Pehli baar chalane ka flow
1. **Admin app** → PIN `1234` → Settings: QR upload, UPI ID, bank details, commission/GST/TDS. **Admin PIN badal lein.**
2. **Merchant app** → Register (GPS + photos + bank) → Products add → Home par **Active** karein.
3. **Customer app** → Register (GPS) → nearby shop → ADD → Checkout → QR/UPI se pay → 12-digit UTR + screenshot → Place Order.
4. **Admin app** → Payments → screenshot/UTR dekh ke **Approve**.
5. **Merchant app** → Orders → **Accept** (minutes daalein) → **Ready for Pickup**.
6. **Customer app** → "Order Accepted! Ready in X mins" → phir "Your order is ready!" + **4-digit Pickup Code**.
7. Customer dukan par code dikhata hai → merchant **Handover Done** me code daalta hai → Completed.
8. **Admin app** → Payouts → merchant ko bank/UPI se paisa bhejein → Txn Ref daal ke **Mark Paid / Settle**.

## "Khaali haath wapas" problem ke liye kya kiya
- Customer ko har product ka **live stock** dikhta hai ("Sirf 2 bacha hai!", "KHATAM"), shop screen har 10 sec me refresh hoti hai.
- Order karte hi stock **reserve** ho jata hai (do log aakhri piece nahi le sakte).
- Merchant ek tap me **"Khatam"** kar sakta hai.
- Merchant order reject kare ya payment reject ho to stock wapas aa jata hai.
- **Pickup Code**: sahi customer ko hi saaman milta hai; code sirf "Ready" hone par customer ko dikhta hai.

## Paise ka hisaab (Admin → Settings me badal sakte hain)
- Commission = item total × commission %  |  GST = commission × GST %  |  TDS = item total × TDS %
- Merchant net = item total − commission − GST − TDS
- Customer ka total = item total + (optional) tax % + (optional) convenience fee. Dono default **0** hain (pickup app hai, delivery fee nahi).

## Security
bcrypt hashed PIN/password · JWT login (90 din) · login par rate-limit · sirf image upload (max 6 MB) ·
atomic stock/status updates · merchant ko customer ke payment screenshot nahi dikhte · `.env` kabhi GitHub par na daalein.

## Limitations (seedha bata raha hoon)
- Payment **manual** verify hota hai (UTR + screenshot, admin approve). Auto UPI verification ke liye Razorpay/Cashfree jaise gateway alag se integrate karna hoga.
- Notifications abhi **polling** (har 5 sec) se hain: app khula ho tab merchant ka phone vibrate karta hai. Band app par notification ke liye Firebase (FCM) push alag se add karna padega.
- Merchant/Customer reject hone par refund admin ko manually karna hota hai.
