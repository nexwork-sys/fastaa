// shared/ folder ko teeno apps me copy karta hai (apps/*/src/shared). shared/ me kuch badlein to: node sync-shared.js
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, 'shared');
for (const app of ['merchant', 'customer', 'admin']) {
  const dest = path.join(__dirname, 'apps', app, 'src', 'shared');
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dest, f));
}
console.log('shared/ synced to merchant, customer, admin');
