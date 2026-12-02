const jwt = require('jsonwebtoken');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { Settings, Product, Counter } = require('./models');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const CATEGORIES = ['Momos & Street Food', 'General Store', 'Kirana', 'Sweets & Bakery', 'Fruits & Vegetables', 'Pharmacy', 'Dairy & Eggs', 'Other'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => (file.mimetype || '').startsWith('image/') ? cb(null, true) : cb(new Error('Only image files are allowed')),
});

function uploadBuffer(buffer, folder) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { folder: `fastaa/${folder}`, resource_type: 'image', transformation: [{ width: 1200, crop: 'limit', quality: 'auto' }] },
      (err, result) => (err ? reject(err) : resolve(result.secure_url))
    ).end(buffer);
  });
}
const uploadFile = (file, folder) => (file ? uploadBuffer(file.buffer, folder) : Promise.resolve(null));

const sign = (role, id) => jwt.sign({ role, id: String(id) }, process.env.JWT_SECRET, { expiresIn: '90d' });
const auth = (role) => (req, res, next) => {
  const h = req.headers.authorization || '';
  try {
    const p = jwt.verify(h.startsWith('Bearer ') ? h.slice(7) : '', process.env.JWT_SECRET);
    if (p.role !== role) throw new Error('role');
    req.uid = p.id; next();
  } catch (e) { res.status(401).json({ error: 'Please login again' }); }
};

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const isId = (v) => mongoose.Types.ObjectId.isValid(v);
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const validMobile = (m) => /^[6-9]\d{9}$/.test(m || '');
const num = (v) => (v === undefined || v === null || v === '' ? NaN : Number(v));

function haversine(lat1, lon1, lat2, lon2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function getSettings() {
  let s = await Settings.findOne({ key: 'main' });
  if (!s) s = await Settings.create({ key: 'main', adminPin: await bcrypt.hash(process.env.DEFAULT_ADMIN_PIN || '1234', 10) });
  return s;
}

/** Platform deductions. Commission on item total, GST on commission, TDS on gross item total. */
function deductions(itemTotal, s) {
  const commission = r2(itemTotal * s.commissionPercent / 100);
  const gst = r2(commission * s.gstOnCommissionPercent / 100);
  const tds = r2(itemTotal * s.tdsPercent / 100);
  return { commission, gst, tds, net: r2(itemTotal - commission - gst - tds) };
}

/** Put items of a cancelled order back in stock. */
async function restock(order) {
  if (!order.items || !order.items.length) return;
  await Product.bulkWrite(order.items.map((i) => ({ updateOne: { filter: { _id: i.product }, update: { $inc: { quantity: i.qty } } } })));
}

async function nextOrderNo() {
  const c = await Counter.findOneAndUpdate({ _id: 'order' }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return c.seq;
}

module.exports = { CATEGORIES, upload, uploadBuffer, uploadFile, sign, auth, wrap, bad, isId, r2, validMobile, num, haversine, getSettings, deductions, restock, nextOrderNo };
