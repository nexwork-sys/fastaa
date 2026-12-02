const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const ObjectId = Schema.Types.ObjectId;

const Merchant = model('Merchant', new Schema({
  shopName: { type: String, required: true, trim: true },
  category: String, area: String, lat: Number, lng: Number,
  logoUrl: String, shopPhotoUrl: String,
  mobile: { type: String, required: true, unique: true },
  pin: { type: String, required: true },
  bankAccountName: String, bankAccountNo: String, ifsc: String, upiId: String,
  isActive: { type: Boolean, default: false },
}, { timestamps: true }));

const Product = model('Product', new Schema({
  merchant: { type: ObjectId, ref: 'Merchant', required: true, index: true },
  name: { type: String, required: true, trim: true },
  mrp: Number, sellingRate: Number, discountPercent: { type: Number, default: 0 },
  quantity: { type: Number, default: 0, min: 0 },
  image1: String, image2: String,
}, { timestamps: true }));

const Customer = model('Customer', new Schema({
  name: { type: String, required: true, trim: true },
  mobile: { type: String, required: true, unique: true },
  email: String, password: { type: String, required: true },
  lat: Number, lng: Number, address: String,
}, { timestamps: true }));

const Settings = model('Settings', new Schema({
  key: { type: String, default: 'main', unique: true },
  adminPin: String, upiId: { type: String, default: '' }, qrUrl: { type: String, default: '' },
  bankName: { type: String, default: '' }, accountNo: { type: String, default: '' }, ifsc: { type: String, default: '' },
  commissionPercent: { type: Number, default: 10 },
  gstOnCommissionPercent: { type: Number, default: 18 },
  tdsPercent: { type: Number, default: 1 },
  convenienceFee: { type: Number, default: 0 },      // flat fee per order (0 = free)
  customerTaxPercent: { type: Number, default: 0 },  // tax % on item total charged to customer
}));

const Order = model('Order', new Schema({
  orderNo: { type: Number, unique: true },
  customer: { type: ObjectId, ref: 'Customer', required: true, index: true },
  merchant: { type: ObjectId, ref: 'Merchant', required: true, index: true },
  items: [{ _id: false, product: ObjectId, name: String, price: Number, qty: Number }],
  itemTotal: Number, convenienceFee: Number, taxAmount: Number, grandTotal: Number,
  paymentStatus: { type: String, enum: ['Pending Verification', 'Verified', 'Rejected'], default: 'Pending Verification', index: true },
  utr: String, paymentScreenshotUrl: String,
  commission: { type: Number, default: 0 }, gst: { type: Number, default: 0 }, tds: { type: Number, default: 0 },
  merchantNet: { type: Number, default: 0 },
  payoutStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
  status: { type: String, enum: ['Pending', 'Accepted', 'Ready for Pickup', 'Completed', 'Rejected'], default: 'Pending' },
  prepTimeMins: Number, acceptedAt: Date,
  pickupCode: String,
}, { timestamps: true }));

const Payout = model('Payout', new Schema({
  merchant: { type: ObjectId, ref: 'Merchant', required: true, index: true },
  payoutDate: String, totalOrders: Number, grossSales: Number, totalDeductions: Number,
  netPaid: Number, transactionRef: String,
}, { timestamps: true }));

const Counter = model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));

module.exports = { Merchant, Product, Customer, Settings, Order, Payout, Counter };
