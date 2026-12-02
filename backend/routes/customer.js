const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { Customer, Merchant, Product, Order } = require('../models');
const U = require('../utils');

const r = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });
const pub = (c) => { const o = c.toObject(); delete o.password; return o; };

r.post('/register', U.wrap(async (req, res) => {
  const b = req.body, name = (b.name || '').trim(), email = (b.email || '').trim();
  const lat = U.num(b.lat), lng = U.num(b.lng);
  if (!name) return U.bad(res, 'Please enter your full name');
  if (!U.validMobile(b.mobile)) return U.bad(res, 'Enter a valid 10-digit mobile number');
  if (!/^\S+@\S+\.\S+$/.test(email)) return U.bad(res, 'Enter a valid email address');
  if (String(b.password || '').length < 4) return U.bad(res, 'Password / PIN must be at least 4 characters');
  if (isNaN(lat) || isNaN(lng)) return U.bad(res, 'Please fetch your live location to see nearby shops');
  if (await Customer.exists({ mobile: b.mobile })) return U.bad(res, 'This mobile is already registered. Please login.');
  const c = await Customer.create({ name, mobile: b.mobile, email, password: await bcrypt.hash(String(b.password), 10), lat, lng, address: (b.address || '').trim() });
  res.json({ token: U.sign('customer', c._id), customer: pub(c) });
}));

r.post('/login', loginLimiter, U.wrap(async (req, res) => {
  const c = await Customer.findOne({ mobile: String(req.body.mobile || '') });
  if (!c || !(await bcrypt.compare(String(req.body.password || ''), c.password))) return U.bad(res, 'Invalid mobile number or password', 401);
  res.json({ token: U.sign('customer', c._id), customer: pub(c) });
}));

r.use(U.auth('customer'));

r.get('/me', U.wrap(async (req, res) => {
  const c = await Customer.findById(req.uid);
  if (!c) return U.bad(res, 'Please login again', 401);
  res.json(pub(c));
}));

r.post('/location', U.wrap(async (req, res) => {
  const lat = U.num(req.body.lat), lng = U.num(req.body.lng);
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return U.bad(res, 'Invalid location');
  const upd = { lat, lng }; if ((req.body.address || '').trim()) upd.address = req.body.address.trim();
  res.json(pub(await Customer.findByIdAndUpdate(req.uid, upd, { new: true })));
}));

const SHOP_FIELDS = 'shopName category area lat lng logoUrl shopPhotoUrl isActive';

r.get('/shops', U.wrap(async (req, res) => {
  const c = await Customer.findById(req.uid);
  const q = {}; if (req.query.category && U.CATEGORIES.includes(req.query.category)) q.category = req.query.category;
  const list = await Merchant.find(q).select(SHOP_FIELDS).lean();
  const hasLoc = c && c.lat != null && c.lng != null;
  for (const m of list) m.distanceKm = hasLoc && m.lat != null ? U.r2(U.haversine(c.lat, c.lng, m.lat, m.lng)) : null;
  list.sort((a, b) => (b.isActive - a.isActive) || ((a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)));
  res.json(list);
}));

r.get('/shops/:id', U.wrap(async (req, res) => {
  if (!U.isId(req.params.id)) return U.bad(res, 'Invalid shop');
  const [c, m] = await Promise.all([Customer.findById(req.uid), Merchant.findById(req.params.id).select(SHOP_FIELDS).lean()]);
  if (!m) return U.bad(res, 'Shop not found', 404);
  m.distanceKm = c && c.lat != null && m.lat != null ? U.r2(U.haversine(c.lat, c.lng, m.lat, m.lng)) : null;
  const products = await Product.find({ merchant: m._id }).sort({ createdAt: -1 }).lean();
  res.json({ shop: m, products });
}));

r.get('/payment-info', U.wrap(async (req, res) => {
  const s = await U.getSettings();
  res.json({ upiId: s.upiId, qrUrl: s.qrUrl, bankName: s.bankName, accountNo: s.accountNo, ifsc: s.ifsc, convenienceFee: s.convenienceFee, customerTaxPercent: s.customerTaxPercent });
}));

r.post('/orders', U.upload.single('screenshot'), U.wrap(async (req, res) => {
  const { merchantId, utr } = req.body;
  let items; try { items = JSON.parse(req.body.items); } catch (e) { return U.bad(res, 'Invalid cart'); }
  if (!U.isId(merchantId) || !Array.isArray(items) || !items.length) return U.bad(res, 'Cart is empty');
  if (!/^\d{12}$/.test(utr || '')) return U.bad(res, 'UTR must be exactly 12 digits');
  if (!req.file) return U.bad(res, 'Payment screenshot is required');
  const m = await Merchant.findById(merchantId);
  if (!m || !m.isActive) return U.bad(res, 'Yeh shop abhi closed hai');
  if (await Order.exists({ utr, paymentStatus: { $ne: 'Rejected' } })) return U.bad(res, 'This UTR number has already been used');

  const want = new Map();
  for (const it of items) {
    const q = parseInt(it.qty, 10);
    if (!U.isId(it.productId) || !(q > 0)) return U.bad(res, 'Invalid cart item');
    want.set(String(it.productId), (want.get(String(it.productId)) || 0) + q);
  }
  const products = await Product.find({ _id: { $in: [...want.keys()] }, merchant: m._id });
  if (products.length !== want.size) return U.bad(res, 'Some products are no longer available');
  const lines = products.map((p) => ({ product: p._id, name: p.name, price: p.sellingRate, qty: want.get(String(p._id)) }));
  for (const l of lines) {
    const p = products.find((x) => String(x._id) === String(l.product));
    if (l.qty > p.quantity) return U.bad(res, `"${l.name}" ka sirf ${p.quantity} stock bacha hai`);
  }
  const s = await U.getSettings();
  const itemTotal = U.r2(lines.reduce((t, l) => t + l.price * l.qty, 0));
  const taxAmount = U.r2(itemTotal * s.customerTaxPercent / 100);
  const convenienceFee = U.r2(s.convenienceFee);
  const grandTotal = U.r2(itemTotal + taxAmount + convenienceFee);
  const d = U.deductions(itemTotal, s);

  const screenshotUrl = await U.uploadBuffer(req.file.buffer, 'payments');

  // Reserve stock atomically, so two customers can't buy the last piece
  const reserved = [];
  const rollback = () => Product.bulkWrite(reserved.map((l) => ({ updateOne: { filter: { _id: l.product }, update: { $inc: { quantity: l.qty } } } }))).catch(() => {});
  for (const l of lines) {
    const u = await Product.updateOne({ _id: l.product, merchant: m._id, quantity: { $gte: l.qty } }, { $inc: { quantity: -l.qty } });
    if (u.modifiedCount !== 1) { if (reserved.length) await rollback(); return U.bad(res, `"${l.name}" abhi stock mein nahi hai. Cart update karein.`); }
    reserved.push(l);
  }
  try {
    const order = await Order.create({
      orderNo: await U.nextOrderNo(), customer: req.uid, merchant: m._id, items: lines, itemTotal, convenienceFee, taxAmount, grandTotal,
      utr, paymentScreenshotUrl: screenshotUrl, commission: d.commission, gst: d.gst, tds: d.tds, merchantNet: d.net,
      pickupCode: String(crypto.randomInt(1000, 10000)),
    });
    res.json({ ok: true, orderId: order._id, orderNo: order.orderNo });
  } catch (e) { await rollback(); throw e; }
}));

r.get('/orders', U.wrap(async (req, res) => {
  const list = await Order.find({ customer: req.uid }).populate('merchant', 'shopName area mobile lat lng').sort({ createdAt: -1 }).limit(30).lean();
  // pickup code is only revealed once the order is ready, so that the customer shows it at the counter
  for (const o of list) { if (!(o.paymentStatus === 'Verified' && o.status === 'Ready for Pickup')) delete o.pickupCode; delete o.paymentScreenshotUrl; }
  res.json(list);
}));

module.exports = r;
