const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { Merchant, Customer, Order, Payout, Settings } = require('../models');
const U = require('../utils');

const r = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });

r.post('/login', loginLimiter, U.wrap(async (req, res) => {
  const s = await U.getSettings();
  if (!(await bcrypt.compare(String(req.body.pin || ''), s.adminPin))) return U.bad(res, 'Wrong admin PIN', 401);
  res.json({ token: U.sign('admin', 'admin') });
}));

r.use(U.auth('admin'));

r.get('/stats', U.wrap(async (req, res) => {
  const [merchants, active, customers, orders, pendingPayments, gmv, rev, due, paid] = await Promise.all([
    Merchant.countDocuments(), Merchant.countDocuments({ isActive: true }), Customer.countDocuments(),
    Order.countDocuments({ paymentStatus: 'Verified' }), Order.countDocuments({ paymentStatus: 'Pending Verification' }),
    Order.aggregate([{ $match: { paymentStatus: 'Verified' } }, { $group: { _id: null, t: { $sum: '$grandTotal' } } }]),
    Order.aggregate([{ $match: { paymentStatus: 'Verified' } }, { $group: { _id: null, com: { $sum: '$commission' }, gst: { $sum: '$gst' }, tds: { $sum: '$tds' }, fee: { $sum: '$convenienceFee' }, tax: { $sum: '$taxAmount' } } }]),
    Order.aggregate([{ $match: { paymentStatus: 'Verified', status: 'Completed', payoutStatus: 'Unpaid' } }, { $group: { _id: null, n: { $sum: 1 }, net: { $sum: '$merchantNet' } } }]),
    Payout.aggregate([{ $group: { _id: null, t: { $sum: '$netPaid' } } }]),
  ]);
  const ms = await Merchant.find().select('shopName category mobile area isActive').sort({ createdAt: -1 }).limit(50);
  res.json({
    merchants, active, customers, orders, pendingPayments, gmv: gmv[0]?.t || 0,
    commission: rev[0]?.com || 0, gst: rev[0]?.gst || 0, tds: rev[0]?.tds || 0, fees: rev[0]?.fee || 0, tax: rev[0]?.tax || 0,
    dueOrders: due[0]?.n || 0, dueNet: due[0]?.net || 0, paidOut: paid[0]?.t || 0, merchantList: ms,
  });
}));

/* ---------- Payment verification ---------- */
r.get('/payments', U.wrap(async (req, res) => {
  const [pending, recent] = await Promise.all([
    Order.find({ paymentStatus: 'Pending Verification' }).populate('customer', 'name mobile').populate('merchant', 'shopName').sort({ createdAt: 1 }),
    Order.find({ paymentStatus: { $in: ['Verified', 'Rejected'] } }).populate('customer', 'name').populate('merchant', 'shopName').select('-pickupCode').sort({ updatedAt: -1 }).limit(15),
  ]);
  res.json({ pending: pending.map((o) => { const x = o.toObject(); delete x.pickupCode; return x; }), recent });
}));

r.post('/payments/:id/approve', U.wrap(async (req, res) => {
  if (!U.isId(req.params.id)) return U.bad(res, 'Invalid order');
  const o0 = await Order.findOne({ _id: req.params.id, paymentStatus: 'Pending Verification' });
  if (!o0) return U.bad(res, 'Order not found or already processed');
  const d = U.deductions(o0.itemTotal, await U.getSettings());
  const o = await Order.findOneAndUpdate({ _id: o0._id, paymentStatus: 'Pending Verification' },
    { paymentStatus: 'Verified', commission: d.commission, gst: d.gst, tds: d.tds, merchantNet: d.net }, { new: true });
  if (!o) return U.bad(res, 'Order already processed');
  res.json({ ok: true });
}));

r.post('/payments/:id/reject', U.wrap(async (req, res) => {
  if (!U.isId(req.params.id)) return U.bad(res, 'Invalid order');
  const o = await Order.findOneAndUpdate({ _id: req.params.id, paymentStatus: 'Pending Verification' }, { paymentStatus: 'Rejected', status: 'Rejected' }, { new: true });
  if (!o) return U.bad(res, 'Order not found or already processed');
  await U.restock(o);
  res.json({ ok: true });
}));

/* ---------- Payouts ---------- */
const DUE = { paymentStatus: 'Verified', status: 'Completed', payoutStatus: 'Unpaid' };

r.get('/payouts', U.wrap(async (req, res) => {
  const groups = await Order.aggregate([
    { $match: DUE },
    { $group: { _id: '$merchant', orders: { $sum: 1 }, gross: { $sum: '$itemTotal' }, commission: { $sum: '$commission' }, gst: { $sum: '$gst' }, tds: { $sum: '$tds' }, net: { $sum: '$merchantNet' } } },
    { $sort: { net: -1 } },
  ]);
  const ms = await Merchant.find({ _id: { $in: groups.map((g) => g._id) } }).select('shopName category mobile bankAccountName bankAccountNo ifsc upiId').lean();
  const due = groups.map((g) => ({ ...g, merchant: ms.find((m) => String(m._id) === String(g._id)) })).filter((g) => g.merchant);
  const live = await Order.countDocuments({ paymentStatus: 'Verified', status: { $in: ['Pending', 'Accepted', 'Ready for Pickup'] } });
  const history = await Payout.find().populate('merchant', 'shopName').sort({ createdAt: -1 }).limit(30);
  res.json({ due, liveOrders: live, history });
}));

r.post('/payouts/settle', U.wrap(async (req, res) => {
  const ref = String(req.body.transactionRef || '').trim();
  if (!U.isId(req.body.merchantId)) return U.bad(res, 'Invalid merchant');
  if (ref.length < 4) return U.bad(res, 'Please enter the transaction reference / UTR');
  const orders = await Order.find({ merchant: req.body.merchantId, ...DUE }).select('itemTotal commission gst tds merchantNet');
  if (!orders.length) return U.bad(res, 'No unpaid orders for this merchant');
  const sum = (k) => U.r2(orders.reduce((t, o) => t + (o[k] || 0), 0));
  const upd = await Order.updateMany({ _id: { $in: orders.map((o) => o._id) }, payoutStatus: 'Unpaid' }, { payoutStatus: 'Paid' });
  if (upd.modifiedCount !== orders.length) return U.bad(res, 'Orders changed while settling. Refresh and try again.');
  const p = await Payout.create({
    merchant: req.body.merchantId, payoutDate: new Date().toISOString().slice(0, 10), totalOrders: orders.length,
    grossSales: sum('itemTotal'), totalDeductions: U.r2(sum('commission') + sum('gst') + sum('tds')), netPaid: sum('merchantNet'), transactionRef: ref,
  });
  res.json({ ok: true, netPaid: p.netPaid, orders: p.totalOrders });
}));

/* ---------- Settings ---------- */
const pubSettings = (s) => { const o = s.toObject(); delete o.adminPin; return o; };

r.get('/settings', U.wrap(async (req, res) => res.json(pubSettings(await U.getSettings()))));

r.put('/settings', U.upload.single('qr'), U.wrap(async (req, res) => {
  const b = req.body, s = await U.getSettings();
  const pct = ['commissionPercent', 'gstOnCommissionPercent', 'tdsPercent', 'customerTaxPercent'];
  for (const k of pct) { const v = U.num(b[k]); if (isNaN(v) || v < 0 || v > 100) return U.bad(res, 'Percentages must be between 0 and 100'); s[k] = v; }
  const fee = U.num(b.convenienceFee); if (isNaN(fee) || fee < 0) return U.bad(res, 'Fee cannot be negative'); s.convenienceFee = fee;
  for (const k of ['upiId', 'bankName', 'accountNo']) if (b[k] !== undefined) s[k] = String(b[k]).trim();
  if (b.ifsc !== undefined) s.ifsc = String(b.ifsc).trim().toUpperCase();
  if (b.newPin) { if (!/^\d{4,8}$/.test(b.newPin)) return U.bad(res, 'New PIN must be 4 to 8 digits'); s.adminPin = await bcrypt.hash(b.newPin, 10); }
  if (req.file) s.qrUrl = await U.uploadBuffer(req.file.buffer, 'admin');
  await s.save();
  res.json(pubSettings(s));
}));

module.exports = r;
