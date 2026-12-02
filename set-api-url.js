// Usage: node set-api-url.js https://your-backend.onrender.com
const fs = require('fs'), path = require('path');
const url = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\/.+/.test(url)) { console.error('Usage: node set-api-url.js https://your-backend.onrender.com'); process.exit(1); }
const f = path.join(__dirname, 'shared', 'config.js');
fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/export const API_URL = '.*';/, `export const API_URL = '${url}';`));
require('./sync-shared.js');
console.log('API_URL set to', url);
