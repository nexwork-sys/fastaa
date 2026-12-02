require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const U = require('./utils');

for (const k of ['MONGODB_URI', 'JWT_SECRET', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
  if (!process.env[k]) { console.error(`Missing environment variable: ${k}`); process.exit(1); }
}

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => res.send('Fastaa API is running'));
app.get('/health', (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
app.get('/api/categories', (req, res) => res.json(U.CATEGORIES));
app.use('/api/merchant', require('./routes/merchant'));
app.use('/api/customer', require('./routes/customer'));
app.use('/api/admin', require('./routes/admin'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  if (err.name === 'MulterError' || err.message === 'Only image files are allowed') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 6 MB' : err.message });
  if (err.code === 11000) return res.status(400).json({ error: 'This mobile number is already registered' });
  console.error(err);
  res.status(500).json({ error: 'Server error. Please try again.' });
});

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    await U.getSettings(); // creates default admin settings on first run
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`Fastaa API on :${port}`));
  })
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
