const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { Merchant, Product, Order, Payout } = require('../models');
const U = require('../utils');

const r = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });

const publicMerchant = (m) => { const o = m.toObject(); delete o.pin; return o; };

r.post('/register', U.upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'shopPhoto', maxCount: 1 }]), U.wrap(async (req, res) => {
  const b = req.body;
  const shopName = (b.shopName || '').trim(), area = (b.area || '').trim();
  const lat = U.num(b.lat), lng = U.num(b.lng);
  const ifsc = (b.ifsc || '').toUpperCase().trim();
  if (!shopName || !area) return U.bad(res, 'Shop name and area are required');
  if (!U.CATEGORIES.includes(b.category)) return U.bad(res, 'Please select a category');
  if (isNaN(lat) || isNaN(lng)) return U.bad(res, 'Please fetch your shop GPS location');
  if (!U.validMobile(b.mobile)) return U.bad(res, 'Enter a valid 10-digit mobile number');
  if (!/^\d{4}$/.test(b.pin || '')) return U.bad(res, 'PIN must be exactly 4 digits');
  if (!(b.bankAccountName || '').trim() || !(b.bankAccountNo || '').trim()) return U.bad(res, 'Bank account name and number are required');
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return U.bad(res, 'Enter a valid IFSC code (e.g. SBIN0001234)');
  if (await Merchant.exists({ mobile: b.mobile })) return U.bad(res, 'This mobile is already registered. Please login.');
  const [logoUrl, shopPhotoUrl] = await Promise.all([U.uploadFile(req.files?.logo?.[0], 'merchants'), U.uploadFile(req.files?.shopPhoto?.[0], 'merchants')]);
  const m = await Merchant.create({
    shopName, category: b.category, area, lat, lng, logoUrl, shopPhotoUrl, mobile: b.mobile, pin: await bcrypt.hash(b.pin, 10),
    bankAccountName: b.bankAccountName.trim(), bankAccountNo: b.bankAccountNo.trim(), ifsc, upiId: (b.upiId || '').trim(), isActive: false,
  });
  res.json({ token: U.sign('merchant', m._id), merchant: publicMerchant(m) });
}));

r.post('/login', loginLimiter, U.wrap(async (req, res) => {
  const m = await Merchant.findOne({ mobile: String(req.body.mobile || '') });
  if (!m || !(await bcrypt.compare(String(req.body.pin || ''), m.pin))) return U.bad(res, 'Invalid mobile number or PIN', 401);
  res.json({ token: U.sign('merchant', m._id), merchant: publicMerchant(m) });
}));

r.use(U.auth('merchant'));

r.get('/dashboard', U.wrap(async (req, res) => {
  const m = await Merchant.findById(req.uid);
  if (!m) return U.bad(res, 'Please login again', 401);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const [pending, today, products, unpaid] = await Promise.all([
    Order.countDocuments({ merchant: m._id, paymentStatus: 'Verified', status: 'Pending' }),
    Order.countDocuments({ merchant: m._id, paymentStatus: 'Verified', createdAt: { $gte: start } }),
    Product.countDocuments({ merchant: m._id }),
    Order.aggregate([{ $match: { merchant: m._id, paymentStatus: 'Verified', status: 'Completed', payoutStatus: 'Unpaid' } }, { $group: { _id: null, net: { $sum: '$merchantNet' } } }]),
  ]);
  res.json({ merchant: publicMerchant(m), pending, today, products, unpaidNet: unpaid[0]?.net || 0 });
}));

r.post('/toggle', U.wrap(async (req, res) => {
  const active = req.body.active === true || req.body.active === 'true' || req.body.active === 1 || req.body.active === '1';
  const m = await Merchant.findByIdAndUpdate(req.uid, { isActive: active }, { new: true });
  res.json({ isActive: m.isActive });
}));

/* ---------- Products ---------- */
r.get('/products', U.wrap(async (req, res) => res.json(await Product.find({ merchant: req.uid }).sort({ createdAt: -1 }))));

r.post('/products', U.upload.fields([{ name: 'image1', maxCount: 1 }, { name: 'image2', maxCount: 1 }]), U.wrap(async (req, res) => {
  const b = req.body, name = (b.name || '').trim();
  const mrp = U.num(b.mrp), rate = U.num(b.sellingRate), qty = parseInt(b.quantity, 10);
  if (!name) return U.bad(res, 'Product name is required');
  if (!(mrp > 0) || !(rate > 0)) return U.bad(res, 'MRP and selling rate must be greater than 0');
  if (rate > mrp) return U.bad(res, 'Selling rate cannot be more than MRP');
  if (!(qty >= 0)) return U.bad(res, 'Enter a valid quantity');
  if (!req.files?.image1?.[0]) return U.bad(res, 'Please add Product Image 1');
  let disc = U.num(b.discountPercent);
  if (!(disc > 0)) disc = U.r2((mrp - rate) / mrp * 100);
  disc = Math.max(0, Math.min(100, disc));
  const [image1, image2] = await Promise.all([U.uploadFile(req.files.image1[0], 'products'), U.uploadFile(req.files?.image2?.[0], 'products')]);
  res.json(await Product.create({ merchant: req.uid, name, mrp, sellingRate: rate, discountPercent: disc, quantity: qty, image1, image2 }));
}));

r.patch('/products/:id/stock', U.wrap(async (req, res) => {
  const qty = parseInt(req.body.quantity, 10);
  if (!U.isId(req.params.id) || !(qty >= 0)) return U.bad(res, 'Invalid quantity');
  const p = await Product.findOneAndUpdate({ _id: req.params.id, merchant: req.uid }, { quantity: qty }, { new: true });
  if (!p) return U.bad(res, 'Product not found', 404);
  res.json(p);
}));

r.delete('/products/:id', U.wrap(async (req, res) => {
  if (!U.isId(req.params.id)) return U.bad(res, 'Invalid product');
  await Product.deleteOne({ _id: req.params.id, merchant: req.uid });
  res.json({ ok: true });
}));

/* ---------- Orders (pickup flow) ---------- */
r.get('/orders', U.wrap(async (req, res) => {
  const base = { merchant: req.uid, paymentStatus: 'Verified' };
  const [live, recent] = await Promise.all([
    Order.find({ ...base, status: { $in: ['Pending', 'Accepted', 'Ready for Pickup'] } }).populate('customer', 'name mobile').sort({ createdAt: -1 }),
    Order.find({ ...base, status: { $in: ['Completed', 'Rejected'] } }).populate('customer', 'name mobile').sort({ updatedAt: -1 }).limit(5),
  ]);
  const order = { Pending: 0, Accepted: 1, 'Ready for Pickup': 2 };
  live.sort((a, b) => order[a.status] - order[b.status] || b.createdAt - a.createdAt);
  // pickupCode is only needed to verify handover: the merchant must ask the customer for it, so never send it here
  const strip = (o) => { const x = o.toObject(); delete x.pickupCode; return x; };
  const me = await Merchant.findById(req.uid).select('isActive');
  res.json({ isActive: !!(me && me.isActive), live: live.map(strip), recent: recent.map(strip) });
}));

const transition = (from, patch) => U.wrap(async (req, res) => {
  if (!U.isId(req.params.id)) return U.bad(res, 'Invalid order');
  const upd = typeof patch === 'function' ? patch(req) : patch;
  if (upd.error) return U.bad(res, upd.error);
  const o = await Order.findOneAndUpdate({ _id: req.params.id, merchant: req.uid, paymentStatus: 'Verified', status: from }, upd, { new: true });
  if (!o) return U.bad(res, `Order is no longer "${from}". Refresh the list.`);
  if (upd.status === 'Rejected') await U.restock(o);
  res.json({ ok: true, status: o.status });
});

r.post('/orders/:id/accept', transition('Pending', (req) => {
  const prep = parseInt(req.body.prepTimeMins, 10);
  if (!(prep >= 1 && prep <= 240)) return { error: 'Enter prep time between 1 and 240 minutes' };
  return { status: 'Accepted', prepTimeMins: prep, acceptedAt: new Date() };
}));
r.post('/orders/:id/reject', transition('Pending', { status: 'Rejected' }));
r.post('/orders/:id/ready', transition('Accepted', { status: 'Ready for Pickup' }));

r.post('/orders/:id/complete', U.wrap(async (req, res) => {
  if (!U.isId(req.params.id)) return U.bad(res, 'Invalid order');
  const o = await Order.findOne({ _id: req.params.id, merchant: req.uid, paymentStatus: 'Verified', status: 'Ready for Pickup' });
  if (!o) return U.bad(res, 'Order is not ready for pickup');
  if (String(req.body.code || '').trim() !== o.pickupCode) return U.bad(res, 'Pickup code galat hai. Customer se sahi code poochhein.');
  o.status = 'Completed'; await o.save();
  res.json({ ok: true });
}));

/* ---------- Earnings ---------- */
r.get('/earnings', U.wrap(async (req, res) => {
  const completed = await Order.find({ merchant: req.uid, paymentStatus: 'Verified', status: 'Completed' }).select('itemTotal commission gst tds merchantNet payoutStatus updatedAt');
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const sum = (arr, k) => U.r2(arr.reduce((t, o) => t + (o[k] || 0), 0));
  const today = completed.filter((o) => o.updatedAt >= start);
  const unpaid = completed.filter((o) => o.payoutStatus === 'Unpaid');
  const payouts = await Payout.find({ merchant: req.uid }).sort({ createdAt: -1 }).limit(50);
  res.json({
    today: { orders: today.length, gross: sum(today, 'itemTotal'), deductions: U.r2(sum(today, 'commission') + sum(today, 'gst') + sum(today, 'tds')), net: sum(today, 'merchantNet') },
    unpaid: { orders: unpaid.length, gross: sum(unpaid, 'itemTotal'), commission: sum(unpaid, 'commission'), gst: sum(unpaid, 'gst'), tds: sum(unpaid, 'tds'), net: sum(unpaid, 'merchantNet') },
    lifetimeGross: sum(completed, 'itemTotal'),
    payouts,
  });
}));

module.exports = r;
