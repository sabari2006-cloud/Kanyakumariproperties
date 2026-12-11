const express = require('express'), cors = require('cors'), fs = require('fs'), crypto = require('crypto');
const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' })); // photos arrive as base64


// ---- Sample photos for the starter listings (free Unsplash images). Replace with your own anytime.
const U = id => `https://images.unsplash.com/photo-${id}?w=900&q=70&auto=format&fit=crop`;
const SEED_PHOTOS = {
  1: [U('1545324418-cc1a3fa10c00'), U('1502672260266-1c1ef2d93688'), U('1560448204-e02f11c3d0e2')],
  2: [U('1500382017468-9049fed747ef'), U('1464226184884-fa280b87c399')],
  3: [U('1507525428034-b723cf961d3e'), U('1464226184884-fa280b87c399'), U('1500382017468-9049fed747ef')],
  4: [U('1522708323590-d24dbb6b0267'), U('1560448204-e02f11c3d0e2'), U('1502672260266-1c1ef2d93688')],
  5: [U('1570129477492-45c003edd2be'), U('1564013799919-ab600027ffc6'), U('1600607687939-ce8a6c25118c')],
  6: [U('1486406146926-c627a92ad1ab'), U('1497366216548-37526070297c')],
};

// ---- JSON file database (survives restarts). Swap for MySQL/TiDB later.
const FILE = __dirname + '/db.json';
const mk = (id, title, purpose, type, city, locality, price, area, unit, bedrooms, furnishing, postedBy, amenities, description) =>
  ({ id, title, purpose, type, city, locality, price, area, unit, bedrooms, furnishing, postedBy, amenities, description,
     images: SEED_PHOTOS[id] || [], verified: id % 2 === 1, views: 0, contact: 'Owner', phone: '98765000' + String(id).padStart(2, '0'), ownerId: null, createdAt: Date.now() - id * 864e5 });
const seed = {
  users: [], sessions: {}, enquiries: [], nextId: 7,
  properties: [
    mk(1, '2 BHK apartment near bus stand', 'sale', 'apartment', 'Nagercoil', 'Vadasery', 4500000, 1050, 'sq ft', 2, 'semi', 'owner', ['Parking', 'Lift', 'Power backup'], 'Ready to move, 24h water.'),
    mk(2, 'DTCP approved residential plot', 'sale', 'plot', 'Nagercoil', 'Parvathipuram', 1800000, 5, 'cents', 0, 'na', 'dealer', ['Gated', 'Corner plot'], 'Clear title, 30 ft road.'),
    mk(3, 'Agricultural land with coconut trees', 'sale', 'land', 'Marthandam', 'Kuzhithurai', 9500000, 2, 'acres', 0, 'na', 'owner', ['Borewell', 'EB connection'], 'Road access on two sides.'),
    mk(4, '3 BHK flat, semi-furnished', 'rent', 'apartment', 'Chennai', 'Velachery', 28000, 1400, 'sq ft', 3, 'semi', 'dealer', ['Lift', 'Security', 'Gym'], 'Near MRTS station.'),
    mk(5, 'Independent house with garden', 'rent', 'house', 'Coimbatore', 'Saravanampatti', 18000, 1200, 'sq ft', 2, 'unfurnished', 'owner', ['Parking', 'Garden'], 'Family preferred.'),
    mk(6, 'Commercial plot on main road', 'sale', 'plot', 'Madurai', 'Bypass Road', 32000000, 4800, 'sq ft', 0, 'na', 'builder', ['Main road', 'Corner plot'], 'Suits showroom or office.'),
  ],
};
let db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : seed;
db.properties.forEach(p => { if (!p.ownerId && !(p.images || []).length && SEED_PHOTOS[p.id]) p.images = SEED_PHOTOS[p.id]; });
const save = () => fs.writeFileSync(FILE, JSON.stringify(db));
const hash = p => crypto.createHash('sha256').update('propnest:' + p).digest('hex'); // use bcrypt in production
const pub = u => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role });
const auth = (req, res, next) => {
  const uid = db.sessions[(req.headers.authorization || '').replace('Bearer ', '')];
  req.user = db.users.find(u => u.id === uid && !u.blocked);
  req.user ? next() : res.status(401).json({ error: 'Please log in first' });
};

// ---- SMS + WhatsApp senders. Without keys they run in test mode and print to this terminal.
const cleanPhone = p => String(p || '').replace(/\D/g, '').slice(-10);
async function sendOtpSms(phone, code) {
  if (!process.env.FAST2SMS_KEY) { console.log(`\n🔐 TEST MODE OTP for ${phone}: ${code}\n`); return { test: true }; }
  const url = `https://www.fast2sms.com/dev/bulkV2?authorization=${process.env.FAST2SMS_KEY}&route=otp&variables_values=${code}&numbers=${phone}`;
  const r = await fetch(url); const d = await r.json().catch(() => ({}));
  if (!d.return) throw new Error('SMS could not be sent. Check FAST2SMS_KEY.');
  return { test: false };
}
async function sendWhatsApp(phone, text, params = []) {
  const { WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE } = process.env;
  if (!WA_TOKEN || !WA_PHONE_ID) { console.log(`\n💬 TEST MODE WhatsApp to ${phone}:\n${text}\n`); return 'test'; }
  const body = WA_TEMPLATE
    ? { messaging_product: 'whatsapp', to: '91' + phone, type: 'template', template: { name: WA_TEMPLATE, language: { code: 'en' }, components: [{ type: 'body', parameters: params.map(t => ({ type: 'text', text: String(t) })) }] } }
    : { messaging_product: 'whatsapp', to: '91' + phone, type: 'text', text: { body: text } };
  const r = await fetch(`https://graph.facebook.com/v20.0/${WA_PHONE_ID}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { console.log('WhatsApp error:', await r.text()); return 'failed'; }
  return 'sent';
}

// ---- OTP login (phone number)
const otps = {}; // phone -> { code, expires, tries, sentAt }
app.post('/api/otp/send', async (req, res) => {
  const phone = cleanPhone(req.body.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
  if (otps[phone] && Date.now() - otps[phone].sentAt < 30000) return res.status(429).json({ error: 'Please wait 30 seconds before asking for a new OTP' });
  const code = String(crypto.randomInt(100000, 1000000));
  otps[phone] = { code, expires: Date.now() + 5 * 60000, tries: 0, sentAt: Date.now() };
  try {
    const { test } = await sendOtpSms(phone, code);
    res.json({ ok: true, isNew: !db.users.some(u => cleanPhone(u.phone) === phone), ...(test && { devOtp: code }) });
  } catch (e) { res.status(502).json({ error: e.message }); }
});
app.post('/api/otp/verify', (req, res) => {
  const phone = cleanPhone(req.body.phone), o = otps[phone];
  if (!o || Date.now() > o.expires) return res.status(400).json({ error: 'OTP expired. Ask for a new one.' });
  if (++o.tries > 5) { delete otps[phone]; return res.status(429).json({ error: 'Too many wrong tries. Ask for a new OTP.' }); }
  if (String(req.body.code).trim() !== o.code) return res.status(400).json({ error: 'Wrong OTP. Please check and try again.' });
  let user = db.users.find(u => cleanPhone(u.phone) === phone);
  if (user?.blocked) return res.status(403).json({ error: 'This account has been blocked by the admin' });
  if (!user) {
    if (!req.body.name) return res.status(400).json({ error: 'Please enter your name' });
    user = { id: crypto.randomUUID(), name: req.body.name, phone, email: '', role: req.body.role || 'owner', password: '' };
    db.users.push(user);
  }
  delete otps[phone];
  const token = crypto.randomUUID(); db.sessions[token] = user.id; save();
  res.json({ token, user: pub(user) });
});

// ---- Accounts
app.post('/api/register', (req, res) => {
  const { name, email, phone, password, role = 'owner' } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (db.users.some(u => u.email === email)) return res.status(409).json({ error: 'That email is already registered' });
  const user = { id: crypto.randomUUID(), name, email, phone, role, password: hash(password) };
  db.users.push(user);
  const token = crypto.randomUUID(); db.sessions[token] = user.id; save();
  res.status(201).json({ token, user: pub(user) });
});
app.post('/api/login', (req, res) => {
  const user = db.users.find(u => u.email === req.body.email && u.password === hash(req.body.password || ''));
  if (!user) return res.status(401).json({ error: 'Wrong email or password' });
  if (user.blocked) return res.status(403).json({ error: 'This account has been blocked by the admin' });
  const token = crypto.randomUUID(); db.sessions[token] = user.id; save();
  res.json({ token, user: pub(user) });
});

// ---- Search with filters and sorting
app.get('/api/properties', (req, res) => {
  const { purpose, type, q, minPrice, maxPrice, bhk, furnishing, postedBy, verified, sort } = req.query;
  const s = (q || '').toLowerCase();
  let r = db.properties.filter(p =>
    (!purpose || p.purpose === purpose) && (!type || p.type === type) &&
    (!minPrice || p.price >= +minPrice) && (!maxPrice || p.price <= +maxPrice) &&
    (!bhk || p.bedrooms >= +bhk) && (!furnishing || p.furnishing === furnishing) &&
    !p.hidden && (!postedBy || p.postedBy === postedBy) && (!verified || p.verified) &&
    (!s || `${p.title} ${p.city} ${p.locality}`.toLowerCase().includes(s)));
  const sorts = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, new: (a, b) => b.createdAt - a.createdAt, popular: (a, b) => b.views - a.views };
  res.json(r.sort(sorts[sort] || sorts.new));
});
app.get('/api/properties/:id', (req, res) => {
  const p = db.properties.find(x => x.id === +req.params.id);
  if (!p) return res.status(404).json({ error: 'Property not found' });
  p.views++; save(); res.json(p);
});
app.post('/api/properties', auth, (req, res) => {
  const b = req.body;
  const missing = ['title', 'purpose', 'type', 'city', 'price'].filter(k => !b[k]);
  if (missing.length) return res.status(400).json({ error: `Missing: ${missing.join(', ')}` });
  const p = { ...b, id: db.nextId++, price: +b.price, area: +b.area || 0, bedrooms: +b.bedrooms || 0, images: (b.images || []).slice(0, 5),
    amenities: b.amenities || [], postedBy: req.user.role, contact: req.user.name, phone: req.user.phone, ownerId: req.user.id, verified: false, views: 0, createdAt: Date.now() };
  db.properties.unshift(p); save(); res.status(201).json(p);
});
app.delete('/api/properties/:id', auth, (req, res) => {
  const p = db.properties.find(x => x.id === +req.params.id);
  if (!p || p.ownerId !== req.user.id) return res.status(403).json({ error: 'You can only delete your own listings' });
  db.properties = db.properties.filter(x => x !== p); save(); res.json({ ok: true });
});

// ---- Enquiries (leads) and owner dashboard
app.post('/api/enquiries', auth, (req, res) => {
  const { propertyId, name, phone, message } = req.body;
  if (!propertyId || !name || !phone) return res.status(400).json({ error: 'Name and phone are required' });
  const enq = { id: Date.now(), propertyId: +propertyId, name, phone, message, userId: req.user.id, createdAt: Date.now(), alert: 'pending' };
  db.enquiries.unshift(enq); save();
  res.status(201).json({ ok: true });
  // WhatsApp alert to the owner (runs after replying, so the buyer never waits)
  const p = db.properties.find(x => x.id === +propertyId);
  const owner = p && (db.users.find(u => u.id === p.ownerId) || { phone: p.phone });
  const to = cleanPhone(owner?.phone);
  if (!to) return;
  const text = `🏠 New enquiry on Kanyakumari Properties
Property: ${p.title}, ${p.locality}, ${p.city}
From: ${name} (${phone})
Message: ${message || '-'}
Call or WhatsApp them soon!`;
  sendWhatsApp(to, text, [p.title, name, phone, message || '-']).then(st => { enq.alert = st; save(); }).catch(() => {});
});
app.get('/api/my/dashboard', auth, (req, res) => {
  const mine = db.properties.filter(p => p.ownerId === req.user.id);
  const ids = mine.map(p => p.id);
  res.json({ properties: mine, enquiries: db.enquiries.filter(e => ids.includes(e.propertyId)) });
});

// ---- Admin panel API
const ADMIN = { email: process.env.ADMIN_EMAIL || 'admin@propnest.com', password: process.env.ADMIN_PASSWORD || 'admim@123' };
const adminTokens = new Set();
const admin = (req, res, next) =>
  adminTokens.has((req.headers.authorization || '').replace('Bearer ', '')) ? next() : res.status(401).json({ error: 'Admin login required' });

app.post('/api/admin/login', (req, res) => {
  if (req.body.email !== ADMIN.email || req.body.password !== ADMIN.password) return res.status(401).json({ error: 'Wrong admin email or password' });
  const token = crypto.randomUUID(); adminTokens.add(token); res.json({ token });
});
app.get('/api/admin/overview', admin, (req, res) => {
  const title = id => (db.properties.find(p => p.id === id) || {}).title || 'Deleted property';
  res.json({
    stats: {
      properties: db.properties.length, forSale: db.properties.filter(p => p.purpose === 'sale').length,
      forRent: db.properties.filter(p => p.purpose === 'rent').length, pending: db.properties.filter(p => !p.verified).length,
      users: db.users.length, enquiries: db.enquiries.length, views: db.properties.reduce((s, p) => s + p.views, 0),
    },
    properties: db.properties,
    users: db.users.map(u => ({ ...pub(u), blocked: !!u.blocked, listings: db.properties.filter(p => p.ownerId === u.id).length })),
    enquiries: db.enquiries.map(e => ({ ...e, property: title(e.propertyId) })),
  });
});
app.patch('/api/admin/properties/:id', admin, (req, res) => {
  const p = db.properties.find(x => x.id === +req.params.id);
  if (!p) return res.status(404).json({ error: 'Property not found' });
  ['verified', 'hidden'].forEach(k => k in req.body && (p[k] = !!req.body[k]));
  save(); res.json(p);
});
app.delete('/api/admin/properties/:id', admin, (req, res) => {
  db.properties = db.properties.filter(x => x.id !== +req.params.id); save(); res.json({ ok: true });
});
app.patch('/api/admin/users/:id', admin, (req, res) => {
  const u = db.users.find(x => x.id === req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  u.blocked = !!req.body.blocked;
  if (u.blocked) for (const t in db.sessions) if (db.sessions[t] === u.id) delete db.sessions[t];
  save(); res.json({ ok: true });
});
app.delete('/api/admin/enquiries/:id', admin, (req, res) => {
  db.enquiries = db.enquiries.filter(e => e.id !== +req.params.id); save(); res.json({ ok: true });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
