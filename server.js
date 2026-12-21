'use strict';

require('dotenv').config();

const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { Pool } = require('pg');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 10000);
const NODE_ENV = process.env.NODE_ENV || 'development';
const ADMIN_USERNAME = String(process.env.ADMIN_USERNAME || 'admin').trim();
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || '');
const SESSION_SECRET_BASE = String(process.env.SESSION_SECRET || '');
const VISITOR_BOOK_ENABLED = String(process.env.VISITOR_BOOK_ENABLED || 'true').toLowerCase() === 'true';
const VISITOR_RETENTION_DAYS = 30;
const MAX_STORED_IMAGE_BYTES = 650 * 1024 * 1024; // Keep headroom within Neon Free's 1 GB database allowance.
const CONSENT_VERSION = '2026-11-23-v5';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing. Add your Neon PostgreSQL connection string in Render Environment.');
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) throw new Error('Set ADMIN_PASSWORD in Render Environment (at least 12 characters).');
if (NODE_ENV === 'production' && SESSION_SECRET_BASE.length < 32) throw new Error('Set a long random SESSION_SECRET in Render Environment.');

const rawIpKey = String(process.env.VISITOR_IP_ENCRYPTION_KEY || 'local-development-only-key-change-before-deploy');
if (NODE_ENV === 'production' && VISITOR_BOOK_ENABLED && rawIpKey.length < 32) {
  throw new Error('Set VISITOR_IP_ENCRYPTION_KEY in Render Environment to a generated secret of at least 32 characters.');
}
// Render's generated environment secret is treated as opaque text and derived into a 256-bit AES key.
const VISITOR_IP_KEY = crypto.createHash('sha256').update(rawIpKey).digest();

// A credential change rotates the session signing key, invalidating old admin sessions.
const SESSION_SECRET = crypto.createHmac('sha256', SESSION_SECRET_BASE || 'local-development-session-secret-change-before-deploy')
  .update(`${ADMIN_USERNAME.toLowerCase()}\0${ADMIN_PASSWORD}`)
  .digest('hex');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000
});
pool.on('error', error => console.error('Unexpected PostgreSQL pool error:', error.message));

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render's public proxy; req.ip is the client address supplied by Render.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '40kb' }));
app.use(session({
  name: 'ktours.admin.sid',
  store: new PgSession({ pool, tableName: 'admin_sessions', createTableIfMissing: true, pruneSessionInterval: 15 * 60 }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 1000 * 60 * 60 * 12
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes and try again.' }
});
const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many review submissions. Please try again later.' }
});
const bookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Too many tour requests. Please try again later.' }
});
const visitorLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Visitor logging limit reached. Please try again later.' }
});

function timingSafeStringEqual(value, expected) {
  const a = crypto.createHash('sha256').update(String(value ?? '')).digest();
  const b = crypto.createHash('sha256').update(String(expected ?? '')).digest();
  return crypto.timingSafeEqual(a, b);
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin === true) return next();
  return res.status(401).json({ error: 'Please sign in to the K-tours admin dashboard.' });
}
function checkSameOrigin(req, res, next) {
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next();
  try {
    if (new URL(origin).host !== req.get('host')) return res.status(403).json({ error: 'Request origin is not allowed.' });
  } catch {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  next();
}
app.use('/api', checkSameOrigin);

// Images are stored as BYTEA in PostgreSQL so the free Render web-service filesystem
// can remain ephemeral. Keep uploads small to fit a small review/gallery database.
const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 2, fields: 8, fieldSize: 10_000 },
  fileFilter: (req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) return cb(new Error('Only JPG, PNG and WebP images are accepted.'));
    cb(null, true);
  }
});

function validateImageBuffer(file) {
  const b = file?.buffer;
  if (!Buffer.isBuffer(b) || !b.length) throw Object.assign(new Error('The uploaded image is empty.'), { status: 400 });
  const isJpeg = b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng = b.length > 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp = b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  const valid = (file.mimetype === 'image/jpeg' && isJpeg) || (file.mimetype === 'image/png' && isPng) || (file.mimetype === 'image/webp' && isWebp);
  if (!valid) throw Object.assign(new Error('The uploaded file does not match a supported image format.'), { status: 400 });
}

async function ensureImageCapacity(db, files, replacingGalleryId = null) {
  const incomingBytes = (files || []).reduce((sum, file) => sum + (file?.buffer?.length || 0), 0);
  if (!incomingBytes) return;
  // Serialize upload capacity checks to avoid concurrent uploads exceeding the free-tier image budget.
  await db.query('SELECT pg_advisory_xact_lock(72619021)');
  const replacingAdjustment = replacingGalleryId
    ? ' - COALESCE((SELECT octet_length(image_data) FROM gallery_assets WHERE gallery_id = $1), 0)'
    : '';
  const { rows } = await db.query(`
    SELECT
      COALESCE((SELECT SUM(octet_length(image_data)) FROM review_photos), 0) +
      COALESCE((SELECT SUM(octet_length(image_data)) FROM gallery_assets), 0)${replacingAdjustment} AS used_bytes
  `, replacingGalleryId ? [replacingGalleryId] : []);
  if (Number(rows[0].used_bytes || 0) + incomingBytes > MAX_STORED_IMAGE_BYTES) {
    throw Object.assign(new Error('The free photo-storage allowance is almost full. Please remove older photos or reduce image sizes before uploading.'), { status: 507 });
  }
}

function publicReview(row) {
  return {
    id: row.id,
    name: row.name,
    country: row.country,
    rating: row.rating,
    message: row.message,
    created_at: row.created_at,
    photo_urls: (row.photo_ids || []).map(id => `/media/review-photo/${encodeURIComponent(id)}`)
  };
}
function publicGallery(row) {
  return {
    id: row.id,
    title: row.title,
    title_ar: row.title_ar || '',
    category: row.category,
    visible: row.visible !== false,
    sort_order: Number(row.sort_order || 0),
    created_at: row.created_at,
    image_url: row.source_url || `/media/gallery/${encodeURIComponent(row.id)}`
  };
}
function encryptIp(ip) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VISITOR_IP_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(ip, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map(part => part.toString('base64url')).join('.');
}
function decryptIp(value) {
  try {
    const [ivText, tagText, dataText] = String(value).split('.');
    const decipher = crypto.createDecipheriv('aes-256-gcm', VISITOR_IP_KEY, Buffer.from(ivText, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(dataText, 'base64url')), decipher.final()]).toString('utf8');
  } catch { return 'Unavailable'; }
}
function normalizeIp(value) {
  let ip = String(value || '').trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip.startsWith('[') && ip.includes(']')) ip = ip.slice(1, ip.indexOf(']'));
  return net.isIP(ip) ? ip : '';
}
function isPublicIp(ip) {
  if (!ip) return false;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224);
  }
  const lower = ip.toLowerCase();
  return lower !== '::1' && !lower.startsWith('fc') && !lower.startsWith('fd') && !lower.startsWith('fe80:');
}
function parseDevice(uaValue) {
  const ua = String(uaValue || '');
  const device_type = /ipad|tablet|kindle|silk/i.test(ua) ? 'Tablet' : /mobile|iphone|ipod|android/i.test(ua) ? 'Mobile' : 'Desktop';
  const os = /windows nt/i.test(ua) ? 'Windows' : /android/i.test(ua) ? 'Android' : /(iphone|ipad|ipod)/i.test(ua) ? 'iOS' : /mac os x|macintosh/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Unknown';
  const browser = /edg\//i.test(ua) ? 'Edge' : /opr\//i.test(ua) ? 'Opera' : /firefox\//i.test(ua) ? 'Firefox' : /chrome\//i.test(ua) ? 'Chrome' : /safari\//i.test(ua) ? 'Safari' : 'Unknown';
  return { device_type, os, browser };
}
function getVisitorIp(req) {
  // Render documents that the original client IP is forwarded in X-Forwarded-For.
  // When available, Cloudflare's CF-Connecting-IP is an even clearer single-IP value.
  const cfIp = normalizeIp(req.get('cf-connecting-ip'));
  if (cfIp && isPublicIp(cfIp)) return cfIp;
  const forwarded = String(req.get('x-forwarded-for') || '').split(',')[0].trim();
  const forwardedIp = normalizeIp(forwarded);
  if (forwardedIp && isPublicIp(forwardedIp)) return forwardedIp;
  const fallback = normalizeIp(req.ip);
  return isPublicIp(fallback) ? fallback : '';
}

function countryNameFromCode(code) {
  const value = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(value)) return value;
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(value) || value;
  } catch { return value; }
}

const geoCache = new Map();
async function lookupIpLocation(ip) {
  if (!isPublicIp(ip)) return {};
  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const providers = [
    async () => {
      // Country.is is a no-key HTTPS country lookup with optional city/subdivision fields.
      const response = await fetch(`https://api.country.is/${encodeURIComponent(ip)}?fields=city,subdivision`, {
        headers: { accept: 'application/json' }, signal: AbortSignal.timeout(2200)
      });
      if (!response.ok) throw new Error(`country.is HTTP ${response.status}`);
      const data = await response.json();
      if (!data.country) throw new Error('country.is did not return a country');
      return { city: data.city, region: data.subdivision, country: countryNameFromCode(data.country), country_code: data.country };
    },
    async () => {
      const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
        headers: { accept: 'application/json' }, signal: AbortSignal.timeout(2500)
      });
      if (!response.ok) throw new Error(`ipwho.is HTTP ${response.status}`);
      const data = await response.json();
      if (data.success !== true) throw new Error(String(data.message || 'ipwho.is lookup unsuccessful'));
      return { city: data.city, region: data.region, country: data.country, country_code: data.country_code };
    },
    async () => {
      const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
        headers: { accept: 'application/json', 'user-agent': 'K-tours-VisitorBook/1.0' }, signal: AbortSignal.timeout(2500)
      });
      if (!response.ok) throw new Error(`ipapi.co HTTP ${response.status}`);
      const data = await response.json();
      if (data.error || data.reserved) throw new Error(String(data.reason || 'ipapi.co lookup unsuccessful'));
      return { city: data.city, region: data.region, country: data.country_name || countryNameFromCode(data.country_code), country_code: data.country_code };
    }
  ];
  const value = { city: '', region: '', country: '', country_code: '' };
  for (const provider of providers) {
    try {
      const data = await provider();
      for (const key of ['city', 'region', 'country', 'country_code']) {
        if (!value[key] && typeof data[key] === 'string' && data[key].trim()) {
          value[key] = data[key].trim().slice(0, key === 'country_code' ? 4 : 100);
        }
      }
      // Keep trying if the first provider returned a country but not a city.
      if (value.country && value.city) break;
    } catch (providerError) {
      console.warn('Visitor geolocation provider failed:', providerError.message);
    }
  }
  geoCache.set(ip, { value, expiresAt: Date.now() + (value.country || value.country_code ? 24 : 1) * 60 * 60 * 1000 });
  if (geoCache.size > 2000) geoCache.delete(geoCache.keys().next().value);
  return value;
}
function safePagePath(value) {
  try {
    const url = new URL(String(value || '/'), 'https://ktours.invalid');
    return url.pathname.slice(0, 160) || '/';
  } catch { return '/'; }
}
function safeReferrerHost(value) {
  try { return new URL(String(value)).hostname.slice(0, 160); } catch { return ''; }
}

const SITE_CONTENT_EDITABLE_KEYS = new Set(["announcement","navAbout","navExperiences","navPlaces","navGallery","navReviews","navContact","navCta","heroEyebrow","heroTitle","heroText","heroPrimary","heroSecondary","trustYears","trustLanguages","trustPrivate","heroSide","scroll","stripLabel","stripText","aboutEyebrow","aboutTitle","aboutLead","aboutBody","aboutCaption","credentialEducation","credentialEducationSub","credentialExperience","credentialExperienceSub","credentialLanguages","credentialLanguagesSub","aboutLink","experienceEyebrow","experienceTitle","experienceIntro","expAncient","expAncientText","expIslamic","expIslamicText","expCoptic","expCopticText","expMuseums","expMuseumsText","expCulture","expCultureText","expNature","expNatureText","placesEyebrow","placesTitle","placesIntro","tagAncient","tagPharaohs","tagIslamic","tagCoptic","tagMuseums","tagCulture","tagNature","tagOasis","placeGiza","placeGizaText","placeLuxor","placeLuxorText","placeIslamic","placeIslamicText","placeCoptic","placeCopticText","placeMuseums","placeMuseumsText","placeCulture","placeCultureText","placeNature","placeNatureText","placeOasis","placeOasisText","officialLabel","placesFootnote","quote","galleryEyebrow","galleryTitle","galleryIntro","contactEyebrow","contactTitle","contactIntro","contactName","contactEmail","contactPhone","contactTravelers","contactDate","contactInterests","contactLanguage","contactMessage","contactSubmit","contactLocation","footerText","footerMade","backTop"]);
function readDefaultSiteTranslations() {
  const fallback = { en: {}, ar: {} };
  try {
    const source = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');
    for (const language of ['en', 'ar']) {
      const marker = language + ': {';
      const markerIndex = source.indexOf(marker);
      if (markerIndex < 0) continue;
      const blockStart = markerIndex + marker.length;
      const endMarker = language === 'en' ? '\n    },\n    ar: {' : '\n    }\n  };';
      const blockEnd = source.indexOf(endMarker, blockStart);
      if (blockEnd < 0) continue;
      const block = source.slice(blockStart, blockEnd);
      const expression = /(?:^|,)\s*([A-Za-z][A-Za-z0-9_]*):"((?:\\.|[^"\\])*)"/g;
      let match;
      while ((match = expression.exec(block)) !== null) {
        if (!SITE_CONTENT_EDITABLE_KEYS.has(match[1])) continue;
        try { fallback[language][match[1]] = JSON.parse('"' + match[2] + '"'); } catch { /* skip malformed defaults */ }
      }
    }
  } catch (error) {
    console.error('Could not read default website copy:', error.message);
  }
  return fallback;
}
function sanitizeSiteCopy(value) {
  return String(value ?? '').replace(/<[^>]*>/g, tag => /^<\/?(?:br|em|strong)\s*\/?\s*>$/i.test(tag) ? tag : '').slice(0, 1500).trim();
}
async function getSiteContentPayload() {
  const defaults = readDefaultSiteTranslations();
  const { rows } = await pool.query("SELECT setting_value, updated_at FROM app_settings WHERE setting_key='site_content'");
  let overrides = {};
  if (rows[0]?.setting_value) {
    try { overrides = JSON.parse(rows[0].setting_value) || {}; } catch { overrides = {}; }
  }
  const content = { en: { ...defaults.en }, ar: { ...defaults.ar } };
  for (const language of ['en', 'ar']) {
    const values = overrides && typeof overrides[language] === 'object' && !Array.isArray(overrides[language]) ? overrides[language] : {};
    for (const [key, value] of Object.entries(values)) {
      if (SITE_CONTENT_EDITABLE_KEYS.has(key) && typeof value === 'string') content[language][key] = sanitizeSiteCopy(value);
    }
  }
  return { content, defaults, updatedAt: rows[0]?.updated_at || null };
}

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key VARCHAR(100) PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      country VARCHAR(80) NOT NULL DEFAULT '',
      rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      message VARCHAR(1200) NOT NULL,
      photo_files TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      approved BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS reviews_public_created_idx ON reviews (approved, created_at DESC);

    CREATE TABLE IF NOT EXISTS gallery (
      id BIGSERIAL PRIMARY KEY,
      title VARCHAR(100) NOT NULL,
      title_ar VARCHAR(100) NOT NULL DEFAULT '',
      category VARCHAR(80) NOT NULL DEFAULT 'Guest moments',
      filename TEXT NOT NULL UNIQUE,
      visible BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      source_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE gallery ADD COLUMN IF NOT EXISTS source_url TEXT;
    ALTER TABLE gallery ADD COLUMN IF NOT EXISTS title_ar VARCHAR(100) NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS gallery_public_order_idx ON gallery (visible, sort_order, created_at DESC);

    CREATE TABLE IF NOT EXISTS review_photos (
      id BIGSERIAL PRIMARY KEY,
      review_id BIGINT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      mime_type VARCHAR(40) NOT NULL,
      image_data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS review_photos_review_idx ON review_photos (review_id);

    CREATE TABLE IF NOT EXISTS gallery_assets (
      id BIGSERIAL PRIMARY KEY,
      gallery_id BIGINT NOT NULL UNIQUE REFERENCES gallery(id) ON DELETE CASCADE,
      mime_type VARCHAR(40) NOT NULL,
      image_data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );


    CREATE TABLE IF NOT EXISTS customers (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(180) NOT NULL DEFAULT '',
      phone VARCHAR(40) NOT NULL DEFAULT '',
      preferred_language VARCHAR(40) NOT NULL DEFAULT '',
      source VARCHAR(50) NOT NULL DEFAULT 'website',
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE customers ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS customers_email_idx ON customers (LOWER(email)) WHERE email <> '';
    CREATE INDEX IF NOT EXISTS customers_phone_idx ON customers (phone) WHERE phone <> '';

    CREATE TABLE IF NOT EXISTS tour_enquiries (
      id BIGSERIAL PRIMARY KEY,
      customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      travel_period VARCHAR(100) NOT NULL DEFAULT '',
      travelers SMALLINT NOT NULL DEFAULT 1 CHECK (travelers BETWEEN 1 AND 30),
      interests VARCHAR(180) NOT NULL DEFAULT '',
      preferred_language VARCHAR(40) NOT NULL DEFAULT '',
      message VARCHAR(1500) NOT NULL DEFAULT '',
      status VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','quotation_sent','confirmed','cancelled')),
      source VARCHAR(50) NOT NULL DEFAULT 'website',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS tour_enquiries_created_idx ON tour_enquiries (created_at DESC);
    CREATE INDEX IF NOT EXISTS tour_enquiries_status_idx ON tour_enquiries (status, created_at DESC);

    CREATE TABLE IF NOT EXISTS tours (
      id BIGSERIAL PRIMARY KEY,
      slug VARCHAR(100) NOT NULL UNIQUE,
      title VARCHAR(140) NOT NULL,
      title_ar VARCHAR(140) NOT NULL DEFAULT '',
      region VARCHAR(100) NOT NULL DEFAULT '',
      short_description VARCHAR(300) NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      duration VARCHAR(100) NOT NULL DEFAULT 'Custom itinerary',
      meta_title VARCHAR(180) NOT NULL DEFAULT '',
      meta_description VARCHAR(300) NOT NULL DEFAULT '',
      published BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS tours_published_idx ON tours (published, sort_order, title);

    CREATE TABLE IF NOT EXISTS visitor_logs (
      id BIGSERIAL PRIMARY KEY,
      ip_encrypted TEXT NOT NULL,
      city VARCHAR(100) NOT NULL DEFAULT '',
      region VARCHAR(100) NOT NULL DEFAULT '',
      country VARCHAR(100) NOT NULL DEFAULT '',
      country_code VARCHAR(4) NOT NULL DEFAULT '',
      device_type VARCHAR(20) NOT NULL DEFAULT 'Unknown',
      device_os VARCHAR(40) NOT NULL DEFAULT 'Unknown',
      browser VARCHAR(40) NOT NULL DEFAULT 'Unknown',
      page_path VARCHAR(160) NOT NULL DEFAULT '/',
      referrer_host VARCHAR(160) NOT NULL DEFAULT '',
      consent_version VARCHAR(40) NOT NULL,
      geo_checked_at TIMESTAMPTZ,
      visitor_token_hash VARCHAR(64) NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS visitor_logs_created_idx ON visitor_logs (created_at DESC);
    ALTER TABLE visitor_logs ADD COLUMN IF NOT EXISTS visitor_token_hash VARCHAR(64) NOT NULL DEFAULT '';
    ALTER TABLE visitor_logs ADD COLUMN IF NOT EXISTS geo_checked_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS visitor_logs_token_idx ON visitor_logs (visitor_token_hash);
  `);
  await pool.query(`DELETE FROM visitor_logs WHERE created_at < NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'`);

  // The legacy Wikimedia thumbnail host is no longer used for public gallery delivery.
  await pool.query("UPDATE gallery SET source_url=REPLACE(source_url,'https://upload.wikimedia.org/','https://upload.wikimedia.org/') WHERE source_url LIKE 'https://upload.wikimedia.org/%'");
  const tourSeeds = [
    ['giza-pyramids','Giza Pyramids & Saqqara','أهرامات الجيزة وسقارة','Giza','Discover the Great Pyramids, the Sphinx and the Step Pyramid at Saqqara with a private guide.','Explore the Giza Plateau and its monumental pyramids, learn about the people who built them, and continue to Saqqara to see the Step Pyramid of Djoser. The route and pace can be tailored to your interests.','Full day','Giza Pyramids Private Tour | Mohamed Kataif','Explore the Giza Pyramids and Saqqara with a private Egypt tour guide.',true,1],
    ['luxor-aswan','Luxor & Aswan Heritage','تراث الأقصر وأسوان','Upper Egypt','Explore monumental temples, royal tombs and Nubian culture along the Nile.','Build a journey through Upper Egypt with visits to the temples and sites that interest you. The itinerary can be planned across one or more days and coordinated around your travel schedule.','Custom multi-day itinerary','Luxor & Aswan Private Tours | K-tours','Plan a private guided journey through Luxor and Aswan.',true,2],
    ['historic-cairo','Islamic & Historic Cairo','القاهرة الإسلامية والتاريخية','Cairo','Walk through historic streets, mosques, markets and the architecture of old Cairo.','Discover the layers of Cairo through its historic streets, mosques, monuments and traditional markets, with context about the people and periods that shaped the city.','Half day or full day','Islamic Cairo Private Tour | Mohamed Kataif','Explore Historic Cairo and its Islamic monuments with a local private guide.',true,3],
    ['coptic-cairo','Coptic Cairo Heritage','القاهرة القبطية','Cairo','Discover churches, sacred landmarks and the long history of Coptic Cairo.','Explore the important sites of Coptic Cairo and understand the district within Egypt’s wider religious and cultural history. Visits are adapted to opening times and guest interests.','Half day','Coptic Cairo Tour | K-tours','Discover Coptic Cairo and its historic churches with a private Egypt guide.',true,4],
    ['egypt-museums','Egypt Museums & Collections','متاحف ومقتنيات مصر','Cairo','Explore Egypt’s museums through the objects, stories and collections that bring history to life.','Choose the museum experience that matches your interests, from ancient Egyptian collections to art and cultural exhibitions. The tour can focus on specific eras, objects or themes.','Flexible','Egypt Museum Private Tour | Mohamed Kataif','Plan a guided Egypt museum visit with historical context.',true,5],
    ['alexandria','Alexandria & Mediterranean Heritage','الإسكندرية وتراث البحر المتوسط','Alexandria','Discover Alexandria’s Mediterranean history, landmarks and cultural character.','Explore Alexandria through its ancient and modern heritage, coastal setting and cultural landmarks. The route can be adapted to your schedule and preferred points of interest.','Full day','Alexandria Private Tour | K-tours','Discover Alexandria and its Mediterranean history with a private guide.',true,6],
    ['red-sea-sinai','Red Sea & Sinai','البحر الأحمر وسيناء','Red Sea & Sinai','Explore the Red Sea coast, desert landscapes and Sinai’s mountain scenery.','Plan a tailor-made experience around Egypt’s Red Sea and Sinai region, combining coastal landscapes, desert scenery and local culture according to the location and activities you prefer.','Custom itinerary','Red Sea & Sinai Tours | K-tours','Explore Egypt’s Red Sea and Sinai region with a custom travel plan.',true,7],
    ['siwa-western-desert','Siwa & Western Desert','سيوة والصحراء الغربية','Western Desert','Discover oasis landscapes, salt lakes, palm groves and desert traditions.','Explore Siwa and the Western Desert through oasis landscapes, local culture and desert scenery. A multi-day plan can be tailored to your dates and travel style.','Custom multi-day itinerary','Siwa Oasis Tour | Mohamed Kataif','Discover Siwa Oasis and Egypt’s Western Desert with a tailor-made itinerary.',true,8]
  ];
  for (const tour of tourSeeds) {
    await pool.query(`INSERT INTO tours (slug,title,title_ar,region,short_description,description,duration,meta_title,meta_description,published,sort_order)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (slug) DO NOTHING`, tour);
  }

  // Seed the original five website gallery photos only once. This prevents
  // intentionally deleted starter photos from reappearing after a restart.
  const seedCheck = await pool.query(`SELECT setting_value FROM app_settings WHERE setting_key='starter_gallery_seeded'`);
  if (seedCheck.rows[0]?.setting_value !== 'true') {
    const starterGallery = [
      ['Historic Cairo', 'القاهرة التاريخية', 'Islamic Cairo', 'default:historic-cairo', 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Muizz_Street_-_Egypt.jpg/1280px-Muizz_Street_-_Egypt.jpg', 0],
      ['Coptic Heritage', 'التراث القبطي', 'Coptic Cairo', 'default:coptic-heritage', 'https://upload.wikimedia.org/wikipedia/commons/9/95/Hanging_Church_Cairo.jpg', 1],
      ['Philae Temple · Aswan', 'معبد فيلة · أسوان', 'Ancient Egypt', 'default:philae-aswan', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/27/Philae_Temple_Aswan.jpg/1280px-Philae_Temple_Aswan.jpg', 2],
      ['Saqqara · Ancient Egypt', 'سقارة · مصر القديمة', 'Ancient Egypt', 'default:saqqara', 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Step_Pyramid_of_Saqqarah.jpg/1280px-Step_Pyramid_of_Saqqarah.jpg', 3],
      ['Guests & Memories · Giza', 'ضيوف وذكريات · الجيزة', 'Guest moments', 'default:guest-moments-giza', '/assets/gallery/group-tour-giza.jpg', 4]
    ];
    for (const [title, titleAr, category, filename, sourceUrl, sortOrder] of starterGallery) {
      await pool.query(
        `INSERT INTO gallery (title, title_ar, category, filename, visible, sort_order, source_url)
         VALUES ($1,$2,$3,$4,TRUE,$5,$6) ON CONFLICT (filename) DO NOTHING`,
        [title, titleAr, category, filename, sortOrder, sourceUrl]
      );
    }
    await pool.query(`INSERT INTO app_settings (setting_key,setting_value) VALUES ('starter_gallery_seeded','true') ON CONFLICT (setting_key) DO UPDATE SET setting_value='true', updated_at=NOW()`);
  }

  // Add the guide's supplied real tour photographs once. The image URLs are
  // direct ImgBB image links supplied for this website revision.
  const userGalleryCheck = await pool.query(`SELECT setting_value FROM app_settings WHERE setting_key='user_live_tours_gallery_seeded_2026'`);
  if (userGalleryCheck.rows[0]?.setting_value !== 'true') {
    const userGallery = [
      ['Egypt Journey · 01', 'رحلات مصر · 01', 'Guest moments in Egypt', 'user-live-tours-01', 'https://i.ibb.co/4RzSjFjd/Live-Tours-1.jpg', -99],
      ['Egypt Journey · 02', 'رحلات مصر · 02', 'Guest moments in Egypt', 'user-live-tours-02', 'https://i.ibb.co/sdfq2Tqn/Live-Tours-2.jpg', -98],
      ['Egypt Journey · 03', 'رحلات مصر · 03', 'Guest moments in Egypt', 'user-live-tours-03', 'https://i.ibb.co/XrSx5xvJ/Live-Tours-3.jpg', -97],
      ['Egypt Journey · 04', 'رحلات مصر · 04', 'Guest moments in Egypt', 'user-live-tours-04', 'https://i.ibb.co/gMq9byHN/Live-Tours-4.jpg', -96],
      ['Egypt Journey · 05', 'رحلات مصر · 05', 'Guest moments in Egypt', 'user-live-tours-05', 'https://i.ibb.co/4ZG14G1W/Live-Tours-5.jpg', -95],
      ['Egypt Journey · 06', 'رحلات مصر · 06', 'Guest moments in Egypt', 'user-live-tours-06', 'https://i.ibb.co/cc8JDMVn/Live-Tours-6.jpg', -94],
      ['Egypt Journey · 07', 'رحلات مصر · 07', 'Guest moments in Egypt', 'user-live-tours-07', 'https://i.ibb.co/RT4THknn/Live-Tours-8.jpg', -93],
      ['Egypt Journey · 08', 'رحلات مصر · 08', 'Guest moments in Egypt', 'user-live-tours-08', 'https://i.ibb.co/v4CLHjwD/Live-Tours-9.jpg', -92],
      ['Egypt Journey · 09', 'رحلات مصر · 09', 'Guest moments in Egypt', 'user-live-tours-09', 'https://i.ibb.co/mrqXQzBv/Live-Tours-11.jpg', -91],
      ['Egypt Journey · 10', 'رحلات مصر · 10', 'Guest moments in Egypt', 'user-live-tours-10', 'https://i.ibb.co/LDvV2xZs/Live-Tours-12.jpg', -90],
      ['Egypt Journey · 11', 'رحلات مصر · 11', 'Guest moments in Egypt', 'user-live-tours-11', 'https://i.ibb.co/G3vBFKVr/Live-Tours-13.jpg', -89],
      ['Egypt Journey · 12', 'رحلات مصر · 12', 'Guest moments in Egypt', 'user-live-tours-12', 'https://i.ibb.co/pByygZRn/Live-Tours-14.jpg', -88],
      ['Egypt Journey · 13', 'رحلات مصر · 13', 'Guest moments in Egypt', 'user-live-tours-13', 'https://i.ibb.co/k6cKq4SV/Live-Tours-15.jpg', -87],
      ['Egypt Journey · 14', 'رحلات مصر · 14', 'Guest moments in Egypt', 'user-live-tours-14', 'https://i.ibb.co/gLQbLpDN/Live-Tours-16.jpg', -86],
      ['Egypt Journey · 15', 'رحلات مصر · 15', 'Guest moments in Egypt', 'user-live-tours-15', 'https://i.ibb.co/S41bzMKf/Live-Tours-17.jpg', -85],
      ['Egypt Journey · 16', 'رحلات مصر · 16', 'Guest moments in Egypt', 'user-live-tours-16', 'https://i.ibb.co/jvTBLth9/Live-Tours-18.jpg', -84],
      ['Egypt Journey · 17', 'رحلات مصر · 17', 'Guest moments in Egypt', 'user-live-tours-17', 'https://i.ibb.co/N2hJfJSk/Live-Tours-20.jpg', -83],
      ['Egypt Journey · 18', 'رحلات مصر · 18', 'Guest moments in Egypt', 'user-live-tours-18', 'https://i.ibb.co/b4mLxfH/Live-Tours-21.jpg', -82],
      ['Egypt Journey · 19', 'رحلات مصر · 19', 'Guest moments in Egypt', 'user-live-tours-19', 'https://i.ibb.co/LDZgyR43/Live-Tours-22.jpg', -81],
      ['Egypt Journey · 20', 'رحلات مصر · 20', 'Guest moments in Egypt', 'user-live-tours-20', 'https://i.ibb.co/23gqC0S8/Live-Tours-23.jpg', -80],
      ['Egypt Journey · 21', 'رحلات مصر · 21', 'Guest moments in Egypt', 'user-live-tours-21', 'https://i.ibb.co/bgpy0zwP/Live-Tours-24.jpg', -79],
      ['Egypt Journey · 22', 'رحلات مصر · 22', 'Guest moments in Egypt', 'user-live-tours-22', 'https://i.ibb.co/wNjw2rmy/Live-Tours-25.jpg', -78],
      ['Egypt Journey · 23', 'رحلات مصر · 23', 'Guest moments in Egypt', 'user-live-tours-23', 'https://i.ibb.co/1G37xMhP/Live-Tours-28.jpg', -77],
      ['Egypt Journey · 24', 'رحلات مصر · 24', 'Guest moments in Egypt', 'user-live-tours-24', 'https://i.ibb.co/3YcLkTR1/Live-Tours-29.jpg', -76],
      ['Egypt Journey · 25', 'رحلات مصر · 25', 'Guest moments in Egypt', 'user-live-tours-25', 'https://i.ibb.co/mVXMKyf1/Live-Tours-30.jpg', -75],
      ['Egypt Journey · 26', 'رحلات مصر · 26', 'Guest moments in Egypt', 'user-live-tours-26', 'https://i.ibb.co/pBgb5VGS/Live-Tours-31.jpg', -74],
      ['Egypt Journey · 27', 'رحلات مصر · 27', 'Guest moments in Egypt', 'user-live-tours-27', 'https://i.ibb.co/5W1cfR66/Live-Tours-32.jpg', -73],
      ['Egypt Journey · 28', 'رحلات مصر · 28', 'Guest moments in Egypt', 'user-live-tours-28', 'https://i.ibb.co/Qvn1JVQy/Live-Tours-33.jpg', -72],
      ['Egypt Journey · 29', 'رحلات مصر · 29', 'Guest moments in Egypt', 'user-live-tours-29', 'https://i.ibb.co/Cp4j7rXw/Live-Tours-34.jpg', -71],
      ['Egypt Journey · 30', 'رحلات مصر · 30', 'Guest moments in Egypt', 'user-live-tours-30', 'https://i.ibb.co/pj3j3s08/Live-Tours-35.jpg', -70],
      ['Egypt Journey · 31', 'رحلات مصر · 31', 'Guest moments in Egypt', 'user-live-tours-31', 'https://i.ibb.co/Fqbp0pTW/Live-Tours-36.jpg', -69],
      ['Egypt Journey · 32', 'رحلات مصر · 32', 'Guest moments in Egypt', 'user-live-tours-32', 'https://i.ibb.co/QBtQX25/Live-Tours-37.jpg', -68],
      ['Egypt Journey · 33', 'رحلات مصر · 33', 'Guest moments in Egypt', 'user-live-tours-33', 'https://i.ibb.co/KjY39hCy/Live-Tours-38.jpg', -67],
      ['Egypt Journey · 34', 'رحلات مصر · 34', 'Guest moments in Egypt', 'user-live-tours-34', 'https://i.ibb.co/9kFY52s0/Live-Tours-39.jpg', -66],
      ['Egypt Journey · 35', 'رحلات مصر · 35', 'Guest moments in Egypt', 'user-live-tours-35', 'https://i.ibb.co/9H89J1Kx/Live-Tours-40.jpg', -65],
      ['Egypt Journey · 36', 'رحلات مصر · 36', 'Guest moments in Egypt', 'user-live-tours-36', 'https://i.ibb.co/99mNV6Kv/Live-Tours-41.jpg', -64],
      ['Egypt Journey · 37', 'رحلات مصر · 37', 'Guest moments in Egypt', 'user-live-tours-37', 'https://i.ibb.co/Pvjm9GBJ/Live-Tours-43.jpg', -63],
      ['Egypt Journey · 38', 'رحلات مصر · 38', 'Guest moments in Egypt', 'user-live-tours-38', 'https://i.ibb.co/q3hSbTsY/Live-Tours-44.jpg', -62],
      ['Egypt Journey · 39', 'رحلات مصر · 39', 'Guest moments in Egypt', 'user-live-tours-39', 'https://i.ibb.co/ZpGjjbKm/Live-Tours-45.jpg', -61],
      ['Egypt Journey · 40', 'رحلات مصر · 40', 'Guest moments in Egypt', 'user-live-tours-40', 'https://i.ibb.co/k29XphRn/Live-Tours-46.jpg', -60],
      ['Egypt Journey · 41', 'رحلات مصر · 41', 'Guest moments in Egypt', 'user-live-tours-41', 'https://i.ibb.co/V04NBnrP/Live-Tours-47.jpg', -59],
      ['Egypt Journey · 42', 'رحلات مصر · 42', 'Guest moments in Egypt', 'user-live-tours-42', 'https://i.ibb.co/Qvc3Q12Y/Live-Tours-48.jpg', -58],
      ['Egypt Journey · 43', 'رحلات مصر · 43', 'Guest moments in Egypt', 'user-live-tours-43', 'https://i.ibb.co/jPvN69Qf/Live-Tours-49.jpg', -57],
      ['Egypt Journey · 44', 'رحلات مصر · 44', 'Guest moments in Egypt', 'user-live-tours-44', 'https://i.ibb.co/ccsRbr1L/Live-Tours-50.jpg', -56],
      ['Egypt Journey · 45', 'رحلات مصر · 45', 'Guest moments in Egypt', 'user-live-tours-45', 'https://i.ibb.co/q315c81g/Live-Tours-51.jpg', -55],
      ['Egypt Journey · 46', 'رحلات مصر · 46', 'Guest moments in Egypt', 'user-live-tours-46', 'https://i.ibb.co/LhQ3pR2d/Live-Tours-52.jpg', -54],
      ['Egypt Journey · 47', 'رحلات مصر · 47', 'Guest moments in Egypt', 'user-live-tours-47', 'https://i.ibb.co/FbJLcj80/Live-Tours-53.jpg', -53]
    ];
    for (const [title, titleAr, category, filename, sourceUrl, sortOrder] of userGallery) {
      await pool.query(
        `INSERT INTO gallery (title, title_ar, category, filename, visible, sort_order, source_url)
         VALUES ($1,$2,$3,$4,TRUE,$5,$6) ON CONFLICT (filename) DO NOTHING`,
        [title, titleAr, category, filename, sortOrder, sourceUrl]
      );
    }
    await pool.query(`INSERT INTO app_settings (setting_key,setting_value) VALUES ('user_live_tours_gallery_seeded_2026','true') ON CONFLICT (setting_key) DO UPDATE SET setting_value='true', updated_at=NOW()`);
  }
}

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected', visitorBook: VISITOR_BOOK_ENABLED, imageStorage: 'postgresql' });
  } catch (error) {
    console.error('Health check failed:', error.message);
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

app.get('/api/public/reviews', async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 24));
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const [reviews, count] = await Promise.all([
      pool.query(`SELECT r.id, r.name, r.country, r.rating, r.message, r.created_at,
        ARRAY(SELECT rp.id FROM review_photos rp WHERE rp.review_id = r.id ORDER BY rp.id) AS photo_ids
        FROM reviews r WHERE r.approved = TRUE ORDER BY r.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
      pool.query('SELECT COUNT(*)::int AS total FROM reviews WHERE approved=TRUE')
    ]);
    res.json({ reviews: reviews.rows.map(publicReview), total: count.rows[0].total, limit, offset, hasMore: offset + reviews.rows.length < count.rows[0].total });
  } catch (error) { next(error); }
});

app.get('/api/public/gallery', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT g.id, g.title, g.title_ar, g.category, g.visible, g.sort_order, g.source_url, g.created_at
      FROM gallery g LEFT JOIN gallery_assets ga ON ga.gallery_id = g.id
      WHERE g.visible = TRUE AND (g.source_url IS NOT NULL OR ga.gallery_id IS NOT NULL)
      ORDER BY g.sort_order ASC, g.created_at DESC LIMIT 100
    `);
    res.json({ gallery: rows.map(publicGallery) });
  } catch (error) { next(error); }
});


app.get('/api/public/site-content', async (req, res, next) => {
  try {
    const payload = await getSiteContentPayload();
    res.set('Cache-Control', 'no-store');
    res.json({ content: payload.content, updatedAt: payload.updatedAt });
  } catch (error) { next(error); }
});

app.post('/api/public/reviews', reviewLimiter, uploader.array('photos', 2), async (req, res, next) => {
  let client;
  try {
    client = await pool.connect();
    const name = String(req.body.name || '').trim();
    const country = String(req.body.country || '').trim();
    const rating = Number(req.body.rating);
    const message = String(req.body.message || '').trim();
    if (!name || name.length > 80) throw Object.assign(new Error('Please enter a name up to 80 characters.'), { status: 400 });
    if (country.length > 80) throw Object.assign(new Error('Country must be 80 characters or fewer.'), { status: 400 });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw Object.assign(new Error('Please choose a rating from 1 to 5.'), { status: 400 });
    if (!message || message.length > 1200) throw Object.assign(new Error('Please enter a review up to 1200 characters.'), { status: 400 });
    for (const file of req.files || []) validateImageBuffer(file);

    await client.query('BEGIN');
    await ensureImageCapacity(client, req.files || []);
    const { rows } = await client.query(
      'INSERT INTO reviews (name, country, rating, message, photo_files, approved) VALUES ($1, $2, $3, $4, ARRAY[]::TEXT[], FALSE) RETURNING id',
      [name, country, rating, message]
    );
    for (const file of req.files || []) {
      await client.query('INSERT INTO review_photos (review_id, mime_type, image_data) VALUES ($1, $2, $3)', [rows[0].id, file.mimetype, file.buffer]);
    }
    await client.query('COMMIT');
    res.status(201).json({ ok: true, id: rows[0].id, message: 'Your review has been submitted for approval.' });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally { client?.release(); }
});


 // Website tour requests are stored before the visitor is sent to WhatsApp.
app.post('/api/public/bookings', bookingLimiter, async (req, res, next) => {
  let client;
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const travelPeriod = String(req.body?.travel_period || '').trim();
    const travelers = Number(req.body?.travelers || 1);
    const interests = String(req.body?.interests || '').trim();
    const language = String(req.body?.preferred_language || 'English').trim();
    const message = String(req.body?.message || '').trim();
    if (!name || name.length > 100) throw Object.assign(new Error('Please enter your name (maximum 100 characters).'), { status: 400 });
    if (!email && !phone) throw Object.assign(new Error('Please provide an email address or phone number.'), { status: 400 });
    if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180)) throw Object.assign(new Error('Please enter a valid email address.'), { status: 400 });
    if (phone.length > 40 || (phone && !/^[+0-9()\s.-]{6,40}$/.test(phone))) throw Object.assign(new Error('Please enter a valid phone number.'), { status: 400 });
    if (!Number.isInteger(travelers) || travelers < 1 || travelers > 30) throw Object.assign(new Error('Travellers must be between 1 and 30.'), { status: 400 });
    if (travelPeriod.length > 100 || interests.length > 180 || language.length > 40 || message.length > 1500) throw Object.assign(new Error('One of the request fields is too long.'), { status: 400 });
    client = await pool.connect(); await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${email}|${phone}`]);
    const existing = await client.query(`SELECT id FROM customers WHERE ($1 <> '' AND LOWER(email)=LOWER($1)) OR ($2 <> '' AND phone=$2) ORDER BY updated_at DESC LIMIT 1 FOR UPDATE`, [email, phone]);
    let customerId;
    if (existing.rowCount) {
      customerId = existing.rows[0].id;
      await client.query(`UPDATE customers SET name=$1,email=CASE WHEN $2<>'' THEN $2 ELSE email END,
        phone=CASE WHEN $3<>'' THEN $3 ELSE phone END, preferred_language=$4, updated_at=NOW() WHERE id=$5`, [name,email,phone,language,customerId]);
    } else {
      const customer = await client.query('INSERT INTO customers (name,email,phone,preferred_language) VALUES ($1,$2,$3,$4) RETURNING id', [name,email,phone,language]);
      customerId = customer.rows[0].id;
    }
    const booking = await client.query(`INSERT INTO tour_enquiries (customer_id,travel_period,travelers,interests,preferred_language,message)
      VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [customerId,travelPeriod,travelers,interests,language,message]);
    await client.query('COMMIT');
    res.status(201).json({ ok:true, booking_id:booking.rows[0].id, customer_id:customerId, status:'new' });
  } catch (error) { if (client) await client.query('ROLLBACK').catch(()=>{}); next(error); }
  finally { client?.release(); }
});

// Visitor logging is opt-in. If the visitor declines, no row is written to this guestbook.
app.post('/api/public/visit', visitorLimiter, async (req, res, next) => {
  if (!VISITOR_BOOK_ENABLED) return res.status(404).json({ error: 'Visitor book is disabled.' });
  if (req.body?.consent !== true || req.body?.consentVersion !== CONSENT_VERSION) {
    return res.status(400).json({ error: 'Visitor consent is required.' });
  }
  try {
    const visitorId = String(req.body.visitorId || '');
    if (!/^[a-f0-9-]{36}$/i.test(visitorId)) return res.status(400).json({ error: 'Invalid visitor consent reference.' });
    const ip = getVisitorIp(req);
    if (!ip) return res.status(202).json({ ok: true, logged: false });
    const geo = await lookupIpLocation(ip);
    const device = parseDevice(req.get('user-agent'));
    await pool.query(`
      INSERT INTO visitor_logs
        (ip_encrypted, city, region, country, country_code, device_type, device_os, browser, page_path, referrer_host, consent_version, geo_checked_at, visitor_token_hash)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),$12)
    `, [
      encryptIp(ip), geo.city || '', geo.region || '', geo.country || '', geo.country_code || '',
      device.device_type, device.os, device.browser, safePagePath(req.body.page),
      safeReferrerHost(req.get('referer') || req.body.referrer), CONSENT_VERSION,
      crypto.createHash('sha256').update(String(req.body.visitorId || '')).digest('hex')
    ]);
    // Enforce the 30-day retention period periodically without requiring a paid cron service.
    if (Math.random() < 0.05) pool.query(`DELETE FROM visitor_logs WHERE created_at < NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'`).catch(() => {});
    res.status(202).json({ ok: true, logged: true });
  } catch (error) { next(error); }
});

app.delete('/api/public/visit', visitorLimiter, async (req, res, next) => {
  try {
    const visitorId = String(req.body?.visitorId || '');
    if (!/^[a-f0-9-]{36}$/i.test(visitorId)) return res.status(400).json({ error: 'Invalid visitor consent reference.' });
    const tokenHash = crypto.createHash('sha256').update(visitorId).digest('hex');
    const result = await pool.query('DELETE FROM visitor_logs WHERE visitor_token_hash = $1', [tokenHash]);
    res.json({ ok: true, deleted: result.rowCount });
  } catch (error) { next(error); }
});

app.get('/media/gallery/:id', async (req, res, next) => {
  try {
    if (!/^\d{1,12}$/.test(req.params.id)) return res.sendStatus(404);
    const { rows } = await pool.query(`
      SELECT ga.image_data, ga.mime_type FROM gallery_assets ga
      INNER JOIN gallery g ON g.id = ga.gallery_id
      WHERE g.id = $1 AND g.visible = TRUE
    `, [req.params.id]);
    if (!rows.length) return res.sendStatus(404);
    res.set({ 'Content-Type': rows[0].mime_type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    res.send(rows[0].image_data);
  } catch (error) { next(error); }
});

app.get('/media/review-photo/:id', async (req, res, next) => {
  try {
    if (!/^\d{1,12}$/.test(req.params.id)) return res.sendStatus(404);
    const { rows } = await pool.query(`
      SELECT rp.image_data, rp.mime_type FROM review_photos rp
      INNER JOIN reviews r ON r.id = rp.review_id
      WHERE rp.id = $1 AND r.approved = TRUE
    `, [req.params.id]);
    if (!rows.length) return res.sendStatus(404);
    res.set({ 'Content-Type': rows[0].mime_type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    res.send(rows[0].image_data);
  } catch (error) { next(error); }
});

app.post('/api/admin/login', loginLimiter, async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    if (!timingSafeStringEqual(username.toLowerCase(), ADMIN_USERNAME.toLowerCase()) || !timingSafeStringEqual(password, ADMIN_PASSWORD)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    req.session.regenerate(error => {
      if (error) return next(error);
      req.session.isAdmin = true;
      req.session.adminUsername = ADMIN_USERNAME;
      req.session.save(saveError => {
        if (saveError) return next(saveError);
        res.json({ ok: true, username: ADMIN_USERNAME });
      });
    });
  } catch (error) { next(error); }
});

app.get('/api/admin/session', (req, res) => {
  if (req.session?.isAdmin === true) return res.json({ authenticated: true, username: req.session.adminUsername });
  res.status(401).json({ authenticated: false });
});

app.post('/api/admin/logout', requireAdmin, (req, res, next) => {
  req.session.destroy(error => {
    if (error) return next(error);
    res.clearCookie('ktours.admin.sid', { httpOnly: true, secure: NODE_ENV === 'production', sameSite: 'strict' });
    res.json({ ok: true });
  });
});



app.get('/api/admin/site-content', requireAdmin, async (req, res, next) => {
  try { res.json(await getSiteContentPayload()); }
  catch (error) { next(error); }
});
app.put('/api/admin/site-content', requireAdmin, async (req, res, next) => {
  try {
    const incoming = req.body && req.body.content;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      return res.status(400).json({ error: 'Website text content is invalid.' });
    }
    const defaults = readDefaultSiteTranslations();
    const overrides = { en: {}, ar: {} };
    for (const language of ['en', 'ar']) {
      const values = incoming[language] && typeof incoming[language] === 'object' && !Array.isArray(incoming[language]) ? incoming[language] : {};
      for (const [key, value] of Object.entries(values)) {
        if (!SITE_CONTENT_EDITABLE_KEYS.has(key) || typeof value !== 'string') continue;
        const clean = sanitizeSiteCopy(value);
        if (clean !== String(defaults[language][key] ?? '')) overrides[language][key] = clean;
      }
    }
    await pool.query(
      "INSERT INTO app_settings (setting_key, setting_value, updated_at) VALUES ('site_content', $1, NOW()) ON CONFLICT (setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value, updated_at=NOW()",
      [JSON.stringify(overrides)]
    );
    res.json({ ok: true, ...(await getSiteContentPayload()) });
  } catch (error) { next(error); }
});

app.get('/api/admin/bookings', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT e.id,e.travel_period,e.travelers,e.interests,e.preferred_language,e.message,e.status,e.created_at,e.updated_at,
      c.id AS customer_id,c.name,c.email,c.phone FROM tour_enquiries e INNER JOIN customers c ON c.id=e.customer_id ORDER BY e.created_at DESC LIMIT 300`);
    res.json({ bookings: rows });
  } catch (error) { next(error); }
});
app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res, next) => {
  try {
    const id=String(req.params.id), status=String(req.body?.status||'');
    if (!/^\d{1,12}$/.test(id) || !['new','contacted','quotation_sent','confirmed','cancelled'].includes(status)) return res.status(400).json({error:'Invalid booking or status.'});
    const result=await pool.query('UPDATE tour_enquiries SET status=$1,updated_at=NOW() WHERE id=$2',[status,id]);
    if (!result.rowCount) return res.status(404).json({error:'Booking not found.'});
    res.json({ok:true});
  } catch(error){next(error);}
});
app.get('/api/admin/customers', requireAdmin, async (req,res,next)=>{
  try {
    const {rows}=await pool.query(`SELECT c.id,c.name,c.email,c.phone,c.preferred_language,c.notes,c.created_at,c.updated_at,
      COUNT(e.id)::int AS enquiry_count, MAX(e.created_at) AS last_enquiry,
      STRING_AGG(DISTINCT e.interests, ', ') FILTER (WHERE e.interests<>'') AS interests
      FROM customers c LEFT JOIN tour_enquiries e ON e.customer_id=c.id
      GROUP BY c.id ORDER BY MAX(e.created_at) DESC NULLS LAST,c.updated_at DESC LIMIT 500`);
    res.json({customers:rows});
  }catch(error){next(error);}
});
app.patch('/api/admin/customers/:id', requireAdmin, async(req,res,next)=>{
  try {
    const id=String(req.params.id), name=String(req.body?.name||'').trim(), email=String(req.body?.email||'').trim().toLowerCase(), phone=String(req.body?.phone||'').trim(), language=String(req.body?.preferred_language||'').trim(), notes=String(req.body?.notes||'').trim();
    if(!/^\d{1,12}$/.test(id)) return res.status(404).json({error:'Customer not found.'});
    if(!name||name.length>100||email.length>180||phone.length>40||language.length>40||notes.length>2000) throw Object.assign(new Error('Please check customer details and maximum field lengths.'),{status:400});
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Object.assign(new Error('Please enter a valid email address.'),{status:400});
    if(phone&&!/^[+0-9()\s.-]{6,40}$/.test(phone)) throw Object.assign(new Error('Please enter a valid phone number.'),{status:400});
    const result=await pool.query('UPDATE customers SET name=$1,email=$2,phone=$3,preferred_language=$4,notes=$5,updated_at=NOW() WHERE id=$6',[name,email,phone,language,notes,id]);
    if(!result.rowCount) return res.status(404).json({error:'Customer not found.'}); res.json({ok:true});
  }catch(error){next(error);}
});
app.get('/api/admin/tours', requireAdmin, async (req,res,next)=>{
  try { const {rows}=await pool.query('SELECT * FROM tours ORDER BY sort_order,title'); res.json({tours:rows}); }
  catch(error){next(error);}
});
function validateTourInput(body) {
  const tour={slug:String(body.slug||'').trim().toLowerCase(),title:String(body.title||'').trim(),title_ar:String(body.title_ar||'').trim(),region:String(body.region||'').trim(),
    short_description:String(body.short_description||'').trim(),description:String(body.description||'').trim(),duration:String(body.duration||'Custom itinerary').trim(),
    meta_title:String(body.meta_title||'').trim(),meta_description:String(body.meta_description||'').trim(),published:body.published===true||body.published==='true',sort_order:Number(body.sort_order||0)};
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tour.slug)||tour.slug.length>100) throw Object.assign(new Error('Use a URL slug with lowercase letters, numbers and hyphens.'),{status:400});
  if(!tour.title||tour.title.length>140||tour.title_ar.length>140||tour.region.length>100||tour.short_description.length>300||tour.description.length>6000||tour.duration.length>100||tour.meta_title.length>180||tour.meta_description.length>300||!Number.isInteger(tour.sort_order)||tour.sort_order<0||tour.sort_order>10000) throw Object.assign(new Error('Please check tour fields and their maximum lengths.'),{status:400});
  if(!tour.meta_title) tour.meta_title=`${tour.title} | K-tours with Mohamed Kataif`;
  if(!tour.meta_description) tour.meta_description=tour.short_description.slice(0,300);
  return tour;
}
app.post('/api/admin/tours', requireAdmin, async(req,res,next)=>{
  try { const t=validateTourInput(req.body||{}); const {rows}=await pool.query(`INSERT INTO tours (slug,title,title_ar,region,short_description,description,duration,meta_title,meta_description,published,sort_order)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,[t.slug,t.title,t.title_ar,t.region,t.short_description,t.description,t.duration,t.meta_title,t.meta_description,t.published,t.sort_order]); res.status(201).json({ok:true,id:rows[0].id}); }
  catch(error){if(error.code==='23505') error=Object.assign(new Error('That tour URL already exists.'),{status:409}); next(error);}
});
app.patch('/api/admin/tours/:id', requireAdmin, async(req,res,next)=>{
  try { const id=String(req.params.id); if(!/^\d{1,12}$/.test(id)) return res.status(404).json({error:'Tour not found.'}); const t=validateTourInput(req.body||{});
    const result=await pool.query(`UPDATE tours SET slug=$1,title=$2,title_ar=$3,region=$4,short_description=$5,description=$6,duration=$7,meta_title=$8,meta_description=$9,published=$10,sort_order=$11,updated_at=NOW() WHERE id=$12`,[t.slug,t.title,t.title_ar,t.region,t.short_description,t.description,t.duration,t.meta_title,t.meta_description,t.published,t.sort_order,id]);
    if(!result.rowCount) return res.status(404).json({error:'Tour not found.'}); res.json({ok:true});
  }catch(error){if(error.code==='23505') error=Object.assign(new Error('That tour URL already exists.'),{status:409}); next(error);}
});

app.get('/api/admin/reviews', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT r.id, r.name, r.country, r.rating, r.message, r.approved, r.created_at,
        ARRAY(SELECT rp.id FROM review_photos rp WHERE rp.review_id = r.id ORDER BY rp.id) AS photo_ids
      FROM reviews r WHERE r.approved = FALSE ORDER BY r.created_at DESC
    `);
    res.json({ reviews: rows.map(row => ({ ...publicReview(row), photo_urls: (row.photo_ids || []).map(id => `/api/admin/review-photo/${encodeURIComponent(id)}`) })) });
  } catch (error) { next(error); }
});

app.get('/api/admin/review-photo/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!/^\d{1,12}$/.test(req.params.id)) return res.sendStatus(404);
    const { rows } = await pool.query('SELECT image_data, mime_type FROM review_photos WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.sendStatus(404);
    res.set({ 'Content-Type': rows[0].mime_type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    res.send(rows[0].image_data);
  } catch (error) { next(error); }
});

app.post('/api/admin/reviews/:id/approve', requireAdmin, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('UPDATE reviews SET approved = TRUE WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Review not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM reviews WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Review not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/api/admin/gallery', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT g.id, g.title, g.title_ar, g.category, g.visible, g.sort_order, g.source_url, g.created_at
      FROM gallery g LEFT JOIN gallery_assets ga ON ga.gallery_id = g.id
      WHERE g.source_url IS NOT NULL OR ga.gallery_id IS NOT NULL
      ORDER BY g.sort_order ASC, g.created_at DESC
    `);
    res.json({ gallery: rows.map(publicGallery) });
  } catch (error) { next(error); }
});

app.post('/api/admin/gallery', requireAdmin, uploader.single('photo'), async (req, res, next) => {
  let client;
  try {
    client = await pool.connect();
    const title = String(req.body.title || '').trim();
    const titleAr = String(req.body.title_ar || title).trim();
    const category = String(req.body.category || 'Guest moments').trim();
    if (!req.file) throw Object.assign(new Error('Choose a photo to upload.'), { status: 400 });
    validateImageBuffer(req.file);
    if (!title || title.length > 100 || titleAr.length > 100) throw Object.assign(new Error('Photo titles must be between 1 and 100 characters.'), { status: 400 });
    if (category.length > 80) throw Object.assign(new Error('Category must be 80 characters or fewer.'), { status: 400 });
    await client.query('BEGIN');
    await ensureImageCapacity(client, [req.file]);
    const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS total FROM gallery');
    const placeholderFilename = `db-image-${crypto.randomUUID()}`;
    const { rows } = await client.query(
      'INSERT INTO gallery (title, title_ar, category, filename, visible, sort_order) VALUES ($1, $2, $3, $4, TRUE, $5) RETURNING id',
      [title, titleAr, category, placeholderFilename, countRows[0].total]
    );
    await client.query('INSERT INTO gallery_assets (gallery_id, mime_type, image_data) VALUES ($1, $2, $3)', [rows[0].id, req.file.mimetype, req.file.buffer]);
    await client.query('COMMIT');
    res.status(201).json({ ok: true, id: rows[0].id, image_url: `/media/gallery/${encodeURIComponent(rows[0].id)}` });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally { client?.release(); }
});

app.patch('/api/admin/gallery/:id', requireAdmin, uploader.single('photo'), async (req, res, next) => {
  let client;
  try {
    const id = String(req.params.id);
    if (!/^\d{1,12}$/.test(id)) return res.status(404).json({ error: 'Photo not found.' });
    const title = String(req.body.title || '').trim();
    const titleAr = String(req.body.title_ar || title).trim();
    const category = String(req.body.category || 'Guest moments').trim();
    const visible = String(req.body.visible ?? 'true') === 'true';
    const sortOrder = Number(req.body.sort_order);
    if (!title || title.length > 100 || titleAr.length > 100) throw Object.assign(new Error('Photo titles must be between 1 and 100 characters.'), { status: 400 });
    if (category.length > 80) throw Object.assign(new Error('Category must be 80 characters or fewer.'), { status: 400 });
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) throw Object.assign(new Error('Invalid gallery order.'), { status: 400 });
    client = await pool.connect();
    await client.query('BEGIN');
    const currentItem = await client.query('SELECT id FROM gallery WHERE id=$1 FOR UPDATE', [id]);
    if (!currentItem.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Photo not found.' }); }
    if (req.file) {
      validateImageBuffer(req.file);
      await ensureImageCapacity(client, [req.file], id);
      await client.query('UPDATE gallery SET title=$1, title_ar=$2, category=$3, visible=$4, sort_order=$5, source_url=NULL WHERE id=$6', [title, titleAr, category, visible, sortOrder, id]);
      await client.query(`INSERT INTO gallery_assets (gallery_id, mime_type, image_data) VALUES ($1,$2,$3)
        ON CONFLICT (gallery_id) DO UPDATE SET mime_type=EXCLUDED.mime_type, image_data=EXCLUDED.image_data, created_at=NOW()`, [id, req.file.mimetype, req.file.buffer]);
    } else {
      const result = await client.query('UPDATE gallery SET title=$1, title_ar=$2, category=$3, visible=$4, sort_order=$5 WHERE id=$6', [title, titleAr, category, visible, sortOrder, id]);
      if (!result.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Photo not found.' }); }
    }
    const exists = await client.query('SELECT 1 FROM gallery WHERE id=$1', [id]);
    if (!exists.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Photo not found.' }); }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally { client?.release(); }
});

app.post('/api/admin/gallery/:id/move', requireAdmin, async (req, res, next) => {
  const direction = req.body?.direction;
  if (!['up', 'down'].includes(direction)) return res.status(400).json({ error: 'Direction must be up or down.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT id, sort_order FROM gallery WHERE source_url IS NOT NULL OR id IN (SELECT gallery_id FROM gallery_assets) ORDER BY sort_order ASC, created_at DESC');
    const index = rows.findIndex(row => String(row.id) === String(req.params.id));
    const otherIndex = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || otherIndex < 0 || otherIndex >= rows.length) { await client.query('ROLLBACK'); return res.json({ ok: true, moved: false }); }
    const current = rows[index], other = rows[otherIndex];
    await client.query('UPDATE gallery SET sort_order=$1 WHERE id=$2', [other.sort_order, current.id]);
    await client.query('UPDATE gallery SET sort_order=$1 WHERE id=$2', [current.sort_order, other.id]);
    await client.query('COMMIT');
    res.json({ ok: true, moved: true });
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); next(error); }
  finally { client.release(); }
});

app.delete('/api/admin/gallery/:id', requireAdmin, async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM gallery WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Photo not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/api/admin/stats', requireAdmin, async (req, res, next) => {
  try {
    const [reviews, gallery, visitors, countries, devices, dailyVisits, popularPages, referrers, browsers, enquiries, customers, tours] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE approved=TRUE)::int AS approved,
        COUNT(*) FILTER (WHERE approved=FALSE)::int AS pending,
        COALESCE(ROUND(AVG(rating) FILTER (WHERE approved=TRUE)::numeric,2),0)::float AS average_rating
        FROM reviews`),
      pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE visible=TRUE)::int AS visible
        FROM gallery WHERE source_url IS NOT NULL OR id IN (SELECT gallery_id FROM gallery_assets)`),
      pool.query(`SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE created_at >= ((NOW() AT TIME ZONE 'Africa/Cairo')::date::timestamp AT TIME ZONE 'Africa/Cairo'))::int AS today,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS last7,
        COUNT(*) FILTER (WHERE COALESCE(country,'')<>'' OR COALESCE(country_code,'')<>'')::int AS located,
        COUNT(DISTINCT NULLIF(visitor_token_hash,''))::int AS unique_browsers
        FROM visitor_logs WHERE created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'`),
      pool.query(`SELECT COALESCE(NULLIF(country,''), NULLIF(country_code,''), 'Country unavailable') AS label, COUNT(*)::int AS total
        FROM visitor_logs WHERE created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'
        GROUP BY 1 ORDER BY total DESC LIMIT 6`),
      pool.query(`SELECT COALESCE(NULLIF(device_type,''),'Unknown') AS label, COUNT(*)::int AS total
        FROM visitor_logs WHERE created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'
        GROUP BY 1 ORDER BY total DESC`),
      pool.query(`SELECT TO_CHAR(days.day, 'Dy DD Mon') AS label, COUNT(v.id)::int AS total
        FROM generate_series((NOW() AT TIME ZONE 'Africa/Cairo')::date - INTERVAL '6 days',
          (NOW() AT TIME ZONE 'Africa/Cairo')::date, INTERVAL '1 day') AS days(day)
        LEFT JOIN visitor_logs v ON (v.created_at AT TIME ZONE 'Africa/Cairo')::date = days.day::date
        GROUP BY days.day ORDER BY days.day`),
      pool.query(`SELECT COALESCE(NULLIF(page_path,''),'/') AS label, COUNT(*)::int AS total
        FROM visitor_logs WHERE created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'
        GROUP BY 1 ORDER BY total DESC LIMIT 6`),
      pool.query(`SELECT COALESCE(NULLIF(referrer_host,''),'Direct / no referrer') AS label, COUNT(*)::int AS total
        FROM visitor_logs WHERE created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'
        GROUP BY 1 ORDER BY total DESC LIMIT 6`),
      pool.query(`SELECT COALESCE(NULLIF(browser,''),'Unknown') AS label, COUNT(*)::int AS total
        FROM visitor_logs WHERE created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'
        GROUP BY 1 ORDER BY total DESC LIMIT 6`)
      ,pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='new')::int AS new FROM tour_enquiries`)
      ,pool.query('SELECT COUNT(*)::int AS total FROM customers')
      ,pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE published=TRUE)::int AS published FROM tours')
    ]);
    res.json({
      reviews: reviews.rows[0], gallery: gallery.rows[0], visitors: visitors.rows[0],
      topCountries: countries.rows, devices: devices.rows, dailyVisits: dailyVisits.rows,
      popularPages: popularPages.rows, referrers: referrers.rows, browsers: browsers.rows,
      enquiries: enquiries.rows[0], customers: customers.rows[0], tours: tours.rows[0]
    });
  } catch (error) { next(error); }
});

app.get('/api/admin/visitors', requireAdmin, async (req, res, next) => {
  if (!VISITOR_BOOK_ENABLED) return res.json({ enabled: false, visitors: [], total: 0, today: 0 });
  try {
    await pool.query(`DELETE FROM visitor_logs WHERE created_at < NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'`);
    // Retry missing country names in small batches (max 6 attempts per admin page load).
    const missing = await pool.query(`SELECT id, ip_encrypted FROM visitor_logs
      WHERE COALESCE(country,'')='' AND (geo_checked_at IS NULL OR geo_checked_at < NOW() - INTERVAL '15 minutes')
      ORDER BY created_at DESC LIMIT 6`);
    for (let offset = 0; offset < missing.rows.length; offset += 3) {
      const batch = missing.rows.slice(offset, offset + 3);
      await Promise.all(batch.map(async row => {
        const ip = decryptIp(row.ip_encrypted);
        const geo = await lookupIpLocation(ip);
        await pool.query(`UPDATE visitor_logs SET city=$1, region=$2, country=$3, country_code=$4, geo_checked_at=NOW() WHERE id=$5`,
          [geo.city || '', geo.region || '', geo.country || '', geo.country_code || '', row.id]);
      }));
    }
    const [{ rows }, counts] = await Promise.all([
      pool.query(`SELECT id, ip_encrypted, city, region, country, country_code, device_type, device_os, browser, page_path, referrer_host, created_at FROM visitor_logs ORDER BY created_at DESC LIMIT 150`),
      pool.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE created_at >= ((NOW() AT TIME ZONE 'Africa/Cairo')::date::timestamp AT TIME ZONE 'Africa/Cairo'))::int AS today FROM visitor_logs`)
    ]);
    res.json({ enabled: true, visitors: rows.map(row => ({ ...row, ip: decryptIp(row.ip_encrypted), ip_encrypted: undefined })), total: counts.rows[0].total, today: counts.rows[0].today, retention_days: VISITOR_RETENTION_DAYS });
  } catch (error) { next(error); }
});

app.post('/api/admin/visitors/retry-location', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query(`UPDATE visitor_logs SET geo_checked_at = NOW() - INTERVAL '16 minutes'
      WHERE COALESCE(country,'')='' AND created_at >= NOW() - INTERVAL '${VISITOR_RETENTION_DAYS} days'`);
    res.json({ ok: true, queued: result.rowCount });
  } catch (error) { next(error); }
});

app.delete('/api/admin/visitors', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM visitor_logs');
    res.json({ ok: true, deleted: result.rowCount });
  } catch (error) { next(error); }
});


const PUBLIC_SITE_URL = String(process.env.PUBLIC_SITE_URL || 'https://k-tours.onrender.com').replace(/\/$/,'');
function htmlEscape(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function seoPageShell({title,description,url,body,schema,image}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#17231e"><meta name="robots" content="index,follow,max-image-preview:large"><title>${htmlEscape(title)}</title><meta name="description" content="${htmlEscape(description)}"><link rel="canonical" href="${htmlEscape(PUBLIC_SITE_URL+url)}"><meta property="og:type" content="website"><meta property="og:title" content="${htmlEscape(title)}"><meta property="og:description" content="${htmlEscape(description)}"><meta property="og:url" content="${htmlEscape(PUBLIC_SITE_URL+url)}"><meta property="og:image" content="${htmlEscape(image || PUBLIC_SITE_URL + '/assets/gallery/group-tour-giza.jpg')}"><link rel="icon" href="/favicon.png" type="image/png"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/seo-pages.css">${schema?`<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>`:''}</head><body><div class="announcement"><span class="announcement-dot"></span><span>Private guided experiences across Egypt · K-tours with Mohamed Kataif</span></div><header class="site-header"><a class="brand" href="/"><span class="brand-mark"><img src="/assets/mohamed-kataif-logo.webp" alt="Mohamed Kataif — K-tours Egyptian heritage logo"></span><span class="brand-copy"><strong>K-TOURS</strong><small>WITH MOHAMED KATAIF</small></span></a><nav class="main-nav"><a href="/#about">About</a><a href="/tours">Tours</a><a href="/moments">Moments &amp; Memories</a><a href="/reviews">Reviews</a><a href="/#contact">Contact</a></nav><div class="header-actions"><a class="button button-gold button-small" href="/#contact">Plan your trip ↗</a></div></header><main>${body}</main><footer class="site-footer"><div class="page-wrap footer-main"><a class="brand footer-brand" href="/"><span class="brand-mark"><img src="/assets/mohamed-kataif-logo.webp" alt="K-tours"></span><span class="brand-copy"><strong>K-TOURS</strong><small>WITH MOHAMED KATAIF</small></span></a><p>Discover Egypt with curiosity. Leave with stories.</p><div class="footer-links"><a href="/">Home</a><a href="/tours">Tours</a><a href="/moments">Moments &amp; Memories</a><a href="/reviews">Guest reviews</a><a href="/privacy.html">Privacy</a></div></div><div class="page-wrap footer-bottom"><span>© ${new Date().getFullYear()} K-tours · Mohamed Kataif</span><a href="/#contact">Request a private tour ↗</a></div></footer></body></html>`;
}
app.get('/robots.txt',(req,res)=>res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin.html
Disallow: /api/
Sitemap: ${PUBLIC_SITE_URL}/sitemap.xml
`));
app.get('/sitemap.xml',async(req,res,next)=>{try{
  const [tours,moments]=await Promise.all([
    pool.query('SELECT slug,updated_at FROM tours WHERE published=TRUE ORDER BY sort_order'),
    pool.query('SELECT id,created_at FROM gallery WHERE visible=TRUE AND (source_url IS NOT NULL OR id IN (SELECT gallery_id FROM gallery_assets)) ORDER BY sort_order,created_at DESC')
  ]);
  const now=new Date().toISOString(), urls=[['/',now],['/reviews',now],['/tours',now],['/moments',now],
    ...tours.rows.map(r=>['/tours/'+r.slug,new Date(r.updated_at).toISOString()]),
    ...moments.rows.map(r=>['/moments/'+r.id,new Date(r.created_at).toISOString()])];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(([loc,last])=>`<url><loc>${htmlEscape(PUBLIC_SITE_URL+loc)}</loc><lastmod>${last.slice(0,10)}</lastmod></url>`).join('')}</urlset>`);
}catch(error){next(error);}});
app.get('/moments',async(req,res,next)=>{try{
  const {rows}=await pool.query(`SELECT id,title,title_ar,category,source_url,created_at FROM gallery
    WHERE visible=TRUE AND (source_url IS NOT NULL OR id IN (SELECT gallery_id FROM gallery_assets))
    ORDER BY sort_order ASC,created_at DESC LIMIT 100`);
  const cards=rows.map((item,index)=>{
    const imageUrl=item.source_url || `/media/gallery/${encodeURIComponent(item.id)}`;
    const title=item.title || 'K-tours moment';
    return `<a class="moment-tile moment-tile-${index%8}" href="/moments/${encodeURIComponent(item.id)}" aria-label="Open ${htmlEscape(title)} photo page">
      <img src="${htmlEscape(imageUrl)}" alt="${htmlEscape(title)} in Egypt" loading="lazy" decoding="async">
      <span class="moment-tile-shade"></span><span class="moment-tile-caption"><strong>${htmlEscape(title)}</strong><small>${htmlEscape(item.category||'K-tours memories')}</small></span>
    </a>`;
  }).join('');
  const body=`<section class="section seo-hero moments-hero"><div class="page-wrap">
    <nav class="seo-breadcrumb"><a href="/">Home</a> / Moments &amp; Memories</nav>
    <div class="eyebrow eyebrow-dark"><span class="eyebrow-line"></span>THE K-TOURS PHOTO JOURNAL</div>
    <h1>Moments &amp; Memories<br><em>from Egypt.</em></h1>
    <p class="moments-lead">A visual journal of places, people and the little details that make a journey unforgettable. Open any photograph to give that moment its own page.</p>
    <div class="moments-grid" aria-label="Moments and memories photo gallery">${cards||'<div class="moments-empty"><span>✳</span><h2>The photo journal is growing.</h2><p>New moments from Egypt and K-tours journeys will appear here soon.</p></div>'}</div>
    <a class="button button-gold moments-bottom-cta" href="/#contact">Plan your own Egypt story ↗</a>
  </div></section>`;
  const schema={'@context':'https://schema.org','@type':'CollectionPage',name:'Moments & Memories | K-tours',description:'A photo journal of Egypt and K-tours guest journeys.',url:PUBLIC_SITE_URL+'/moments',mainEntity:{'@type':'ImageGallery',name:'K-tours Moments & Memories',numberOfItems:rows.length}};
  const firstImage=rows[0] ? (rows[0].source_url||`/media/gallery/${encodeURIComponent(rows[0].id)}`) : null;
  res.send(seoPageShell({title:'Moments & Memories | K-tours with Mohamed Kataif',description:'Explore photographs of Egypt, its heritage, landscapes and memorable K-tours journeys with Mohamed Kataif.',url:'/moments',body,schema,image:firstImage?(new URL(firstImage,PUBLIC_SITE_URL)).href:undefined}));
}catch(error){next(error);}});
app.get('/moments/:id',async(req,res,next)=>{try{
  const id=String(req.params.id);
  if(!/^\d{1,12}$/.test(id)) return res.status(404).send('Photo not found.');
  const {rows}=await pool.query(`SELECT id,title,title_ar,category,source_url,created_at FROM gallery
    WHERE id=$1 AND visible=TRUE AND (source_url IS NOT NULL OR id IN (SELECT gallery_id FROM gallery_assets)) LIMIT 1`,[id]);
  if(!rows.length) return res.status(404).send('Photo not found.');
  const item=rows[0], imageUrl=item.source_url||`/media/gallery/${encodeURIComponent(item.id)}`;
  const title=item.title||'K-tours moment', description=`A moment from ${title}, part of the K-tours photo journal in Egypt.`;
  const body=`<section class="section seo-hero moment-detail-section"><div class="page-wrap">
    <nav class="seo-breadcrumb"><a href="/">Home</a> / <a href="/moments">Moments &amp; Memories</a> / ${htmlEscape(title)}</nav>
    <div class="moment-detail-layout"><figure class="moment-detail-photo"><img src="${htmlEscape(imageUrl)}" alt="${htmlEscape(title)} in Egypt" fetchpriority="high"></figure>
      <div class="moment-detail-copy"><div class="eyebrow eyebrow-dark"><span class="eyebrow-line"></span>ONE MOMENT · ONE STORY</div>
        <h1>${htmlEscape(title)}</h1>${item.title_ar?`<p class="moment-detail-ar" lang="ar" dir="rtl">${htmlEscape(item.title_ar)}</p>`:''}
        <p class="moment-detail-category">${htmlEscape(item.category||'K-tours journey')}</p>
        <p>${htmlEscape(description)}</p>
        <p class="moment-detail-date">${new Date(item.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}</p>
        <a class="button button-gold" href="/moments">← Back to Moments &amp; Memories</a>
      </div>
    </div></div></section>`;
  const absoluteImage=new URL(imageUrl,PUBLIC_SITE_URL).href;
  const schema={'@context':'https://schema.org','@type':'ImageObject',name:title,caption:description,contentUrl:absoluteImage,uploadDate:new Date(item.created_at).toISOString(),creator:{'@type':'Person',name:'Mohamed Kataif'}};
  res.send(seoPageShell({title:`${title} | Moments & Memories · K-tours`,description,url:`/moments/${item.id}`,body,schema,image:absoluteImage}));
}catch(error){next(error);}});

app.get('/reviews',(req,res)=>res.sendFile(path.join(PUBLIC_DIR,'reviews.html')));
app.get('/tours',async(req,res,next)=>{try{const {rows}=await pool.query('SELECT slug,title,region,short_description,duration FROM tours WHERE published=TRUE ORDER BY sort_order,title');const cards=rows.map(t=>`<article class="seo-tour-card"><span>${htmlEscape(t.region)}</span><h2><a href="/tours/${encodeURIComponent(t.slug)}">${htmlEscape(t.title)}</a></h2><p>${htmlEscape(t.short_description)}</p><small>${htmlEscape(t.duration)}</small><a class="button button-gold" href="/tours/${encodeURIComponent(t.slug)}">Explore this tour ↗</a></article>`).join('');const body=`<section class="section seo-hero"><div class="page-wrap"><div class="eyebrow eyebrow-dark"><span class="eyebrow-line"></span>PRIVATE EGYPT TOURS</div><h1>Explore Egypt with<br><em>your own local guide.</em></h1><p>Choose a starting point for your journey. Every private itinerary can be adapted to your dates, interests and pace.</p><div class="seo-tour-grid">${cards||'<p>Tour programmes will be published soon.</p>'}</div><a class="button button-gold" href="/#contact">Request a tailor-made tour ↗</a></div></section>`;res.send(seoPageShell({title:'Private Egypt Tours | K-tours with Mohamed Kataif',description:'Explore private guided tours across Egypt: Giza, Cairo, Luxor, Aswan, Alexandria, the Red Sea, Sinai and Siwa.',url:'/tours',body,schema:{'@context':'https://schema.org','@type':'ItemList',name:'Private Egypt Tours',itemListElement:rows.map((r,i)=>({'@type':'ListItem',position:i+1,name:r.title,url:PUBLIC_SITE_URL+'/tours/'+r.slug}))}}));}catch(error){next(error);}});
app.get('/tours/:slug',async(req,res,next)=>{try{const {rows}=await pool.query('SELECT * FROM tours WHERE slug=$1 AND published=TRUE LIMIT 1',[String(req.params.slug).slice(0,100)]);if(!rows.length)return res.status(404).send('Tour not found.');const t=rows[0];const body=`<section class="section seo-hero"><div class="page-wrap"><nav class="seo-breadcrumb"><a href="/">Home</a> / <a href="/tours">Tours</a> / ${htmlEscape(t.title)}</nav><div class="eyebrow eyebrow-dark"><span class="eyebrow-line"></span>${htmlEscape(t.region)}</div><h1>${htmlEscape(t.title)}</h1><p class="seo-lead">${htmlEscape(t.short_description)}</p><div class="seo-tour-content"><p>${htmlEscape(t.description).replace(/\n/g,'<br>')}</p><p><strong>Suggested duration:</strong> ${htmlEscape(t.duration)}</p></div><div class="seo-actions"><a class="button button-gold" href="/?tour=${encodeURIComponent(t.slug)}#contact">Request this tour ↗</a><a class="text-link" href="/tours">Explore other tours</a></div><p class="seo-personal">All itineraries are discussed personally and confirmed after availability, route and service details are agreed.</p></div></section>`;const schema={'@context':'https://schema.org','@type':'TouristTrip',name:t.title,description:t.short_description,touristType:'Private guided tour',provider:{'@type':'Person',name:'Mohamed Kataif',url:PUBLIC_SITE_URL}};res.send(seoPageShell({title:t.meta_title||t.title,description:t.meta_description||t.short_description,url:'/tours/'+t.slug,body,schema}));}catch(error){next(error);}});

// Friendly admin URL: /admin and /admin/ resolve to the existing admin page.
app.get(['/admin', '/admin/'], (req, res) => {
  res.redirect(302, '/admin.html');
});

app.use(express.static(PUBLIC_DIR, {
  dotfiles: 'deny',
  index: 'index.html',
  setHeaders(res, filePath) {
    if (/\.(html|js|css)$/i.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
    else res.setHeader('Cache-Control', 'public, max-age=86400');
  }
}));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API endpoint not found.' });
  res.status(404).send('Page not found.');
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 3 MB or smaller.' : error.code === 'LIMIT_FILE_COUNT' ? 'Up to 2 review photos are allowed.' : 'Invalid upload.';
    return res.status(400).json({ error: message });
  }
  const status = Number(error.status) || 500;
  if (status >= 500) console.error('Request failed:', error.message);
  const safeMessage = status >= 500 && status !== 507 ? 'A server error occurred. Please try again later.' : error.message;
  res.status(status).json({ error: safeMessage });
});

(async () => {
  await ensureSchema();
  app.listen(PORT, '0.0.0.0', () => console.log(`K-tours server listening on ${PORT}; PostgreSQL connected; visitor book ${VISITOR_BOOK_ENABLED ? 'enabled' : 'disabled'}.`));
})().catch(error => {
  console.error('K-tours startup failed:', error.message);
  process.exit(1);
});

async function shutdown() {
  console.log('Shutting down K-tours…');
  await pool.end().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
