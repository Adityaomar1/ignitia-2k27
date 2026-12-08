# Ignitia 2k27

Node/Express site with a real **Razorpay** checkout (UPI, cards, net banking, wallets).

## 1. Get Razorpay keys
1. Sign up at razorpay.com, open Dashboard in **Test Mode**.
2. Account & Settings -> API Keys -> Generate. You get a Key ID and Key Secret.
3. Copy `.env.example` to `.env` and fill the values.

## 2. Run
```
npm install
export $(grep -v '^#' .env | xargs)   # or set the vars however you prefer
npm start                              # http://localhost:3000
```
Docker: put `.env` next to `docker-compose.yml`, then `docker compose up -d --build`.

## 3. Webhook (recommended)
Dashboard -> Settings -> Webhooks -> Add:
- URL: `https://YOUR-DOMAIN/api/webhook/razorpay` (must be public HTTPS)
- Secret: same value as `RAZORPAY_WEBHOOK_SECRET`
- Event: `order.paid`

This marks the ticket PAID even if a student closes the tab right after paying.

## 4. Going live
Complete KYC in the dashboard, switch to Live Mode, generate `rzp_live_` keys, replace them in `.env`. Serve the site over HTTPS. Keep payments on **auto-capture** (Settings -> Payment Capture), otherwise payments stay "authorized" and are auto-refunded after 5 days.

## How it works
`POST /api/orders` (amount read from `events.js`, creates a Razorpay order) -> browser opens Razorpay Checkout -> `POST /api/pay/verify` (HMAC-SHA256 signature check, then ticket issued). Webhook is the backup confirmation.

Test cards/UPI: razorpay.com/docs/payments/payments/test-card-details/

## Admin
`curl -H "Authorization: Bearer $ADMIN_TOKEN" https://YOUR-DOMAIN/api/admin/orders` (disabled unless `ADMIN_TOKEN` is set).
Orders live in `data/orders.json` (Docker volume `ignitia-data`). Back it up.

## Pages
- `public/index.html` + `home.css` + `home.js`: 3D hero landing page (its own stylesheet, so it doesn't clash with the inner pages)
- `events.html`, `schedule.html`, `register.html`: use `style.css` + `app.js`
- Edit `events.js` for real events, fees and timings.
