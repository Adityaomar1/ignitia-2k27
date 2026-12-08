const express = require("express"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const events = require("./events");

// ---- load .env automatically ----
try {
  for (const line of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const v = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
} catch {}

// ---- config (all secrets come from environment variables) ----
const PORT = process.env.PORT || 3000;
const KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const RZP_BASE = process.env.RAZORPAY_API_BASE || "https://api.razorpay.com/v1"; // override only for tests
const DIR = process.env.DATA_DIR || path.join(__dirname, "data"), FILE = path.join(DIR, "orders.json");

if (!KEY_ID || !KEY_SECRET) console.warn("WARNING: RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set - payments are disabled.");
if (!ADMIN_TOKEN) console.warn("WARNING: ADMIN_TOKEN not set - /api/admin/orders is disabled.");


// ---- tiny JSON-file store (fine for one fest on one server; swap for a DB if you scale) ----
fs.mkdirSync(DIR, { recursive: true });
const load = () => { try { return JSON.parse(fs.readFileSync(FILE)); } catch { return {}; } };
const save = o => { const tmp = FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(o, null, 2)); fs.renameSync(tmp, FILE); };
const uid = (prefix, bytes = 4) => prefix + "-" + crypto.randomBytes(bytes).toString("hex").toUpperCase();

const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const hmac = (secret, data) => crypto.createHmac("sha256", secret).update(data).digest("hex");

// what the public is allowed to see about an order
const pub = o => ({ orderId: o.orderId, eventName: o.eventName, name: o.name, amount: o.amount,
  status: o.status, method: o.method, ticketId: o.ticketId, paymentId: o.paymentId, paidAt: o.paidAt });

// ---- Razorpay REST helper (no SDK needed) ----
async function rzp(method, url, body) {
  const r = await fetch(RZP_BASE + url, {
    method,
    headers: { Authorization: "Basic " + Buffer.from(KEY_ID + ":" + KEY_SECRET).toString("base64"), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d.error && d.error.description) || "Razorpay error " + r.status);
  return d;
}

function markPaid(o, paymentId, method) {
  if (o.status === "PAID") return o;
  Object.assign(o, { status: "PAID", paymentId, method: method || o.method || "online",
    paidAt: new Date().toISOString(), ticketId: o.ticketId || uid("IGN27") });
  return o;
}

const app = express();
// keep the raw body: Razorpay webhook signatures are computed over the exact bytes
app.use(express.json({ limit: "50kb", verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/events", (q, r) => r.json(events));

// 1. Create order. Amount is ALWAYS taken from the server-side event list, never from the client.
app.post("/api/orders", async (q, r) => {
  if (!KEY_ID || !KEY_SECRET) return r.status(503).json({ error: "Payments are not configured yet. Please try again later." });
  const { eventId, name, email, phone, college, participants } = q.body || {};
  const ev = events.find(e => e.id === eventId);
  if (!ev) return r.status(400).json({ error: "Unknown event" });
  if (!name || !/^\S+@\S+\.\S+$/.test(email || "") || !/^\d{10}$/.test(phone || "") || !college)
    return r.status(400).json({ error: "Please fill all fields correctly (10-digit phone, valid email)" });

  const orderId = uid("ORD", 8), amountPaise = Math.round(ev.fee * 100);
  try {
    const ro = await rzp("POST", "/orders", { amount: amountPaise, currency: "INR", receipt: orderId,
      notes: { orderId, eventId, name: String(name).slice(0, 60) } });
    const o = { orderId, rzpOrderId: ro.id, eventId, eventName: ev.name, name: String(name).trim(), email, phone,
      college: String(college).trim(), participants: String(participants || "").slice(0, 300),
      amount: ev.fee, status: "CREATED", createdAt: new Date().toISOString() };
    const orders = load(); orders[orderId] = o; save(orders);
    r.json({ ...pub(o), email, phone, rzpOrderId: ro.id, keyId: KEY_ID, amountPaise });
  } catch (e) {
    console.error("create order failed:", e.message);
    r.status(502).json({ error: "Could not start payment. Please try again." });
  }
});

// 2. Verify the payment signature that Razorpay Checkout returns to the browser.
app.post("/api/pay/verify", async (q, r) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = q.body || {};
  const o = load()[orderId];
  if (!o) return r.status(404).json({ error: "Order not found" });
  if (o.status === "PAID") return r.json(pub(o));
  if (!razorpay_payment_id || !razorpay_signature || razorpay_order_id !== o.rzpOrderId)
    return r.status(400).json({ error: "Invalid payment details" });
  if (!safeEq(hmac(KEY_SECRET, o.rzpOrderId + "|" + razorpay_payment_id), razorpay_signature))
    return r.status(400).json({ error: "Payment signature mismatch" });

  let method; // best-effort, only used to show "UPI / Card" on the ticket
  try { method = (await rzp("GET", "/payments/" + encodeURIComponent(razorpay_payment_id))).method; } catch {}
  const orders = load(), fresh = orders[orderId];
  markPaid(fresh, razorpay_payment_id, method); save(orders);
  r.json(pub(fresh));
});

// 3. Webhook: confirms payments even if the user closes the tab right after paying.
//    Dashboard -> Settings -> Webhooks -> URL https://YOUR-DOMAIN/api/webhook/razorpay, event "order.paid".
app.post("/api/webhook/razorpay", (q, r) => {
  if (!WEBHOOK_SECRET) return r.status(503).end();
  const sig = q.get("x-razorpay-signature") || "";
  if (!q.rawBody || !safeEq(hmac(WEBHOOK_SECRET, q.rawBody), sig)) return r.status(400).end();
  const ev = q.body || {};
  if (ev.event === "order.paid" || ev.event === "payment.captured") {
    const pay = ev.payload && ev.payload.payment && ev.payload.payment.entity;
    if (pay) {
      const orders = load(), o = Object.values(orders).find(x => x.rzpOrderId === pay.order_id);
      if (o && pay.amount === Math.round(o.amount * 100) && pay.currency === "INR") { markPaid(o, pay.id, pay.method); save(orders); }
    }
  }
  r.json({ ok: true });
});

app.get("/api/orders/:orderId", (q, r) => { const o = load()[q.params.orderId]; o ? r.json(pub(o)) : r.status(404).json({ error: "Not found" }); });

app.get("/api/admin/orders", (q, r) => {
  const t = (q.get("authorization") || "").replace(/^Bearer\s+/i, "") || q.get("x-admin-token") || "";
  if (!ADMIN_TOKEN || !safeEq(t, ADMIN_TOKEN)) return r.status(403).json({ error: "Forbidden" });
  r.json(Object.values(load()));
});

app.listen(PORT, () => console.log("Ignitia 2k27 running on :" + PORT));
