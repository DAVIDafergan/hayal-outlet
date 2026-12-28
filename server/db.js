import { DatabaseSync } from 'node:sqlite'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
export const DATA = process.env.DATA_DIR || path.resolve('data');
export const UPLOADS = path.join(DATA, 'uploads'); fs.mkdirSync(UPLOADS, { recursive: true });
export const db = new DatabaseSync(path.join(DATA, 'store.db'));
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;');
db.exec(`
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE NOT NULL, name TEXT DEFAULT '', pn_hash TEXT UNIQUE, pn_last3 TEXT, service TEXT, declared_at INTEGER, status TEXT NOT NULL DEFAULT 'new', sizes TEXT DEFAULT '{}', base_id INTEGER, address TEXT DEFAULT '{}', cart TEXT DEFAULT '[]', lang TEXT DEFAULT 'he', created_at INTEGER);
CREATE TABLE IF NOT EXISTS otps(phone TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER, sent_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, admin INTEGER DEFAULT 0, exp INTEGER);
CREATE TABLE IF NOT EXISTS categories(slug TEXT PRIMARY KEY, he TEXT, en TEXT, color TEXT, garment TEXT, gcolor TEXT, sizing TEXT, sort INTEGER);
CREATE TABLE IF NOT EXISTS sellers(id INTEGER PRIMARY KEY, business TEXT, contact TEXT, phone TEXT, about TEXT, status TEXT DEFAULT 'pending', commission REAL DEFAULT 10, created_at INTEGER);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, sku TEXT UNIQUE NOT NULL, he TEXT NOT NULL, en TEXT DEFAULT '', desc_he TEXT DEFAULT '', desc_en TEXT DEFAULT '', fabric_he TEXT DEFAULT '', fabric_en TEXT DEFAULT '', category TEXT REFERENCES categories(slug), garment TEXT, price INTEGER NOT NULL, list_price INTEGER, colors TEXT DEFAULT '[]', sizes TEXT DEFAULT '[]', images TEXT DEFAULT '[]', pack INTEGER DEFAULT 1, refresh_days INTEGER, seller_id INTEGER REFERENCES sellers(id), active INTEGER DEFAULT 1, featured INTEGER DEFAULT 0, demo INTEGER DEFAULT 0, sold INTEGER DEFAULT 0, created_at INTEGER);
CREATE TABLE IF NOT EXISTS stock(product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, color TEXT, size TEXT, qty INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(product_id,color,size));
CREATE TABLE IF NOT EXISTS kits(id INTEGER PRIMARY KEY, he TEXT, en TEXT, desc_he TEXT, desc_en TEXT, items TEXT, pct INTEGER, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS couriers(id INTEGER PRIMARY KEY, name TEXT, phone TEXT, token TEXT UNIQUE, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS areas(id INTEGER PRIMARY KEY, he TEXT, en TEXT, days TEXT, courier_id INTEGER REFERENCES couriers(id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS bases(id INTEGER PRIMARY KEY, area_id INTEGER REFERENCES areas(id), he TEXT, en TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, num TEXT UNIQUE, user_id INTEGER, name TEXT, phone TEXT, status TEXT DEFAULT 'new', method TEXT, base_id INTEGER, area_id INTEGER, address TEXT, notes TEXT, subtotal INTEGER, discount INTEGER, shipping INTEGER, total INTEGER, saved INTEGER, coupon TEXT, pay TEXT, paid INTEGER DEFAULT 0, courier_id INTEGER, eta INTEGER, created_at INTEGER, delivered_at INTEGER);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE, product_id INTEGER, sku TEXT, he TEXT, en TEXT, color TEXT, size TEXT, qty INTEGER, price INTEGER, list_price INTEGER, img TEXT, seller_id INTEGER, commission REAL);
CREATE TABLE IF NOT EXISTS order_events(id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE, status TEXT, note TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS favs(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, PRIMARY KEY(user_id,product_id));
CREATE TABLE IF NOT EXISTS waits(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, color TEXT, size TEXT, PRIMARY KEY(user_id,product_id,color,size));
CREATE TABLE IF NOT EXISTS notifs(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, he TEXT, en TEXT, link TEXT, read INTEGER DEFAULT 0, at INTEGER);
CREATE TABLE IF NOT EXISTS coupons(code TEXT PRIMARY KEY, type TEXT, value INTEGER, min INTEGER DEFAULT 0, exp INTEGER, max_uses INTEGER, uses INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS reviews(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, rating INTEGER, text TEXT, at INTEGER, PRIMARY KEY(user_id,product_id));
CREATE TABLE IF NOT EXISTS alerts(id INTEGER PRIMARY KEY, kind TEXT, text TEXT, link TEXT, read INTEGER DEFAULT 0, at INTEGER);
CREATE INDEX IF NOT EXISTS ix_o_user ON orders(user_id); CREATE INDEX IF NOT EXISTS ix_o_status ON orders(status); CREATE INDEX IF NOT EXISTS ix_oi ON order_items(order_id);
`);
for (const [c, d] of [['scope', "TEXT DEFAULT 'all'"], ['targets', "TEXT DEFAULT '[]'"], ['per_user', 'INTEGER DEFAULT 0'], ['first_only', 'INTEGER DEFAULT 0'], ['cap', 'INTEGER'], ['start', 'INTEGER']]) if (!db.prepare('PRAGMA table_info(coupons)').all().some(x => x.name === c)) db.exec(`ALTER TABLE coupons ADD COLUMN ${c} ${d}`);
db.exec(`CREATE TABLE IF NOT EXISTS units(id INTEGER PRIMARY KEY, name TEXT, contact TEXT DEFAULT '', phone TEXT DEFAULT '', code TEXT UNIQUE, goal INTEGER DEFAULT 0, gift TEXT DEFAULT '', gifts INTEGER DEFAULT 0, token TEXT UNIQUE, active INTEGER DEFAULT 1, created_at INTEGER);
CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, data TEXT);
CREATE TABLE IF NOT EXISTS casts(id INTEGER PRIMARY KEY, he TEXT, en TEXT, link TEXT, kind TEXT, sent INTEGER, texts INTEGER DEFAULT 0, at INTEGER);`);
for (const [t, c, d] of [['users', 'addresses', "TEXT DEFAULT '[]'"], ['users', 'terms_at', 'INTEGER'], ['coupons', 'unit_id', 'INTEGER'], ['users', 'unit_id', 'INTEGER'], ['users', 'news_ok', 'INTEGER DEFAULT 0'], ['users', 'news_at', 'INTEGER'], ['orders', 'unit_id', 'INTEGER'], ['products', 'cost', 'INTEGER'], ['products', 'low_at', 'INTEGER'], ['alerts', 'en', 'TEXT'], ['products', 'announced', 'INTEGER DEFAULT 0'], ['products', 'care', "TEXT DEFAULT '[]'"], ['orders', 'pay_ref', "TEXT DEFAULT ''"], ['orders', 'pay_state', "TEXT DEFAULT ''"]]) if (!db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);
db.exec('CREATE TABLE IF NOT EXISTS moves(id INTEGER PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, color TEXT, size TEXT, delta INTEGER, after INTEGER, why TEXT, ref TEXT, at INTEGER); CREATE INDEX IF NOT EXISTS ix_moves ON moves(product_id,id)');
db.exec('CREATE INDEX IF NOT EXISTS ix_o_unit ON orders(unit_id)');
const cache = new Map();
const st = s => { if (!cache.has(s)) cache.set(s, db.prepare(s)); return cache.get(s) };
export const all = (s, ...a) => st(s).all(...a), one = (s, ...a) => st(s).get(...a), run = (s, ...a) => st(s).run(...a);
let depth = 0;
export function tx(fn) { if (depth) return fn(); depth++; db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } finally { depth-- } }
export const J = (s, d) => { try { return JSON.parse(s) ?? d } catch { return d } };
const DEF = { free_from: 0, ship_base: 3500, ship_home: 3500, ship_days: 5, pickup_on: false, pickup_he: '', pickup_en: '', pickup_hours: '', pickup_sellers: false, pay_methods: ['courier'], phone: '', sellers_open: true, default_commission: 10, story_he: '', story_en: '', story_photos: [], auto_news: true, news_sms: false, biz_name: '', biz_id: '', biz_addr: '', email: '', a11y_name: '' };
export const settings = () => ({ ...DEF, ...Object.fromEntries(all('SELECT k,v FROM settings').filter(r => r.k in DEF).map(r => [r.k, J(r.v)])) });
if (!one("SELECT 1 x FROM settings WHERE k='pick1'")) { if (!J(one("SELECT v FROM settings WHERE k='pickup_he'")?.v, '')) for (const [k, v] of [['pickup_on', true], ['pickup_he', 'המלאכה 25, ראש העין'], ['pickup_en', '25 HaMelacha St, Rosh HaAyin']]) run('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)); run("INSERT INTO settings VALUES('pick1','1')") } // the main warehouse, address given by the owner
if (!one("SELECT 1 x FROM settings WHERE k='ship35'")) { for (const [k, v] of [['ship_base', 3500], ['ship_home', 3500], ['free_from', 0]]) run('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, String(v)); run("INSERT INTO settings VALUES('ship35','1')") } // one delivery price for everyone, set by the owner
export const setSetting = (k, v) => { if (k in DEF) run('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)) };
// Secret for hashing personal numbers and codes. Kept outside the database rows it protects when APP_SECRET is set.
export const SECRET = process.env.APP_SECRET || (() => { const f = path.join(DATA, '.secret'); if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 }); return fs.readFileSync(f, 'utf8') })();
export const mac = s => crypto.createHmac('sha256', SECRET).update(String(s)).digest('hex');
export const COLORS = { black: ['שחור', 'Black', '#2a2d31'], white: ['לבן', 'White', '#f1f1ec'], olive: ['זית', 'Olive', '#626a45'], grey: ['אפור', 'Grey', '#a3a8a9'], navy: ['כחול כהה', 'Navy', '#2c3d5b'], sand: ['חול', 'Sand', '#cdbb97'], maroon: ['בורדו', 'Maroon', '#86283f'], charcoal: ['אפור כהה', 'Charcoal', '#4a4c51'] };
export const GARMENTS = ['boxer', 'tank', 'tee', 'thermal', 'hoodie', 'pants', 'pajama', 'shorts', 'socks', 'towel', 'boxer3', 'boxer6', 'boxersport', 'tank3', 'tanksport', 'tee3', 'teepocket', 'thermalpants', 'socks5', 'sockswarm'];
// A pack is drawn as a pack.
export const packed = (g, n) => n >= 5 && g === 'boxer' ? 'boxer6' : n >= 2 && ['boxer', 'tank', 'tee'].includes(g) ? g + '3' : n >= 2 && g === 'socks' ? 'socks5' : g;
export const garmentImages = (g, colors) => { const cs = colors.map(c => c === 'charcoal' ? 'grey' : c).filter(c => COLORS[c]); return (cs.length ? cs : ['olive']).map(c => ({ url: `/garments/${g}-${c}.webp`, color: c })) };

if (!one('SELECT 1 x FROM categories')) tx(() => {
  const now = Date.now();
  [['boxers', 'בוקסרים', 'Boxers', '#86283f', 'boxer', 'white', 'cloth'], ['undershirts', 'גופיות', 'Undershirts', '#5d7a2c', 'tank', 'white', 'cloth'], ['pajamas', 'פיג׳מות', 'Pajamas', '#57407a', 'pajama', 'grey', 'cloth'], ['shirts', 'חולצות ותרמי', 'Shirts and thermals', '#6d4c33', 'thermal', 'sand', 'cloth'], ['socks', 'גרביים', 'Socks', '#2c3d5b', 'socks', 'grey', 'socks'], ['home', 'לבית ולחדר', 'Off duty', '#39431f', 'hoodie', 'sand', 'cloth']]
    .forEach((c, i) => run('INSERT INTO categories VALUES(?,?,?,?,?,?,?,?)', ...c, i));
  const S = ['S', 'M', 'L', 'XL', 'XXL'], K = ['39-42', '43-46'];
  const P = [
    ['BOX-3', 'שלישיית בוקסרים מכותנה', 'Cotton boxer 3-pack', 'boxers', 'boxer', 3900, 8900, ['black', 'olive', 'navy', 'grey'], S, 3, 150, 1, 'גומי רך שלא חורץ מתחת לחגורה, תפרים שטוחים, מחזיק כביסות חמות.', 'Soft waistband that stays put under a belt, flat seams, survives hot washes.', '95% כותנה, 5% אלסטן', '95% cotton, 5% elastane'],
    ['BOX-SPT', 'בוקסר מנדף זיעה', 'Quick-dry boxer', 'boxers', 'boxer', 1900, 4500, ['black', 'maroon', 'olive'], S, 1, 150, 1, 'בד קל שמתייבש מהר. למסעות, לשטח ולימים בלי מקלחת.', 'Light fabric that dries fast. For marches, field weeks and days without a shower.', '88% פוליאמיד, 12% אלסטן', '88% polyamide, 12% elastane'],
    ['BOX-6', 'שישיית בוקסרים לסבב', 'Boxer 6-pack', 'boxers', 'boxer', 6900, 15900, ['black', 'grey', 'navy'], S, 6, 180, 0, 'שישה זוגות. מספיק לסבב שלם בלי לחפש מכונת כביסה.', 'Six pairs. Enough for a full rotation without hunting for a washing machine.', '95% כותנה, 5% אלסטן', '95% cotton, 5% elastane'],
    ['TNK-3', 'שלישיית גופיות ריב', 'Ribbed tank 3-pack', 'undershirts', 'tank', 3500, 7900, ['white', 'olive', 'black'], S, 3, 180, 1, 'גופיית ריב צמודה שנעלמת מתחת למדים.', 'Close-fitting ribbed tank that disappears under a uniform.', '100% כותנה סרוקה', '100% combed cotton'],
    ['TNK-DRY', 'גופייה מנדפת', 'Quick-dry tank', 'undershirts', 'tank', 1700, 3900, ['olive', 'black', 'sand'], S, 1, 180, 0, 'מתחת לאפוד או לריצת בוקר. יבשה עד המסדר.', 'Under a vest or on a morning run. Dry by roll call.', '100% פוליאסטר ממוחזר', '100% recycled polyester'],
    ['TEE-3', 'שלישיית טי שירט למדים', 'Under-uniform tee 3-pack', 'undershirts', 'tee', 4900, 9900, ['olive', 'white', 'black'], S, 3, 180, 1, 'צווארון עגול גבוה וגזרה ארוכה שלא יוצאת מהמכנסיים.', 'High crew neck and a long cut that stays tucked in.', '100% כותנה', '100% cotton'],
    ['PJ-SET', 'סט פיג׳מה משובץ', 'Checked pajama set', 'pajamas', 'pajama', 6900, 14900, ['navy', 'maroon', 'olive', 'grey'], S, 1, null, 1, 'חולצה חלקה ומכנס פלנל משובץ. הדבר הראשון שלובשים כשחוזרים הביתה.', 'Plain tee and checked flannel pants. The first thing you put on back home.', 'פלנל כותנה', 'Cotton flannel'],
    ['PJ-PNT', 'מכנס פיג׳מה ארוך', 'Lounge pants', 'pajamas', 'pants', 3900, 8500, ['grey', 'navy', 'black'], S, 1, null, 0, 'מכנס רך עם כיסים ושרוך. נראה בסדר גם במטבח של המחלקה.', 'Soft pants with pockets and a drawstring. Presentable in the platoon kitchen too.', '60% כותנה, 40% פוליאסטר', '60% cotton, 40% polyester'],
    ['PJ-SHR', 'מכנס קצר לשינה', 'Sleep shorts', 'pajamas', 'shorts', 2500, 5500, ['olive', 'grey', 'navy'], S, 1, null, 0, 'קצר, קל ונוח לקיץ בחדר בלי מזגן.', 'Short, light and easy for summer in a room without AC.', '100% כותנה', '100% cotton'],
    ['THM-TOP', 'חולצה תרמית', 'Thermal top', 'shirts', 'thermal', 4500, 11900, ['olive', 'black', 'sand'], S, 1, null, 1, 'שכבה ראשונה לשמירות לילה. חמה, דקה ולא מגרדת.', 'First layer for night guard duty. Warm, thin and itch-free.', 'פוליאסטר מוברש, 8% אלסטן', 'Brushed polyester, 8% elastane'],
    ['THM-PNT', 'מכנס תרמי', 'Thermal pants', 'shirts', 'pants', 4500, 10900, ['olive', 'black'], S, 1, null, 0, 'נכנס בקלות מתחת למכנסי ב׳.', 'Fits easily under field trousers.', 'פוליאסטר מוברש, 8% אלסטן', 'Brushed polyester, 8% elastane'],
    ['TEE-1', 'טי שירט חלקה לחופש', 'Everyday tee', 'shirts', 'tee', 1900, 4900, ['white', 'navy', 'maroon', 'sand', 'black'], S, 1, null, 0, 'כותנה עבה וגזרה ישרה. לצאת איתה ביום שישי.', 'Heavy cotton, straight cut. Your Friday shirt.', '100% כותנה, 190 גרם', '100% cotton, 190 gsm'],
    ['SOK-5', 'חמישיית גרבי צבא', 'Boot sock 5-pack', 'socks', 'socks', 3900, 8900, ['black', 'olive', 'grey'], K, 5, 90, 1, 'סוליה מרופדת וקשת אוחזת. גרב גבוה שנשאר למעלה בתוך הנעל.', 'Cushioned sole and arch grip. A tall sock that stays up inside the boot.', '75% כותנה, 22% פוליאמיד, 3% אלסטן', '75% cotton, 22% polyamide, 3% elastane'],
    ['SOK-WRM', 'זוג גרביים לחורף', 'Winter socks', 'socks', 'socks', 1900, 4500, ['olive', 'navy', 'sand'], K, 1, 120, 0, 'צמר מעורב לשמירות בקור. אפשר גם מעל גרב רגיל.', 'Wool blend for cold guard shifts. Layer over a regular sock if you like.', '40% צמר, 40% אקריל, 20% פוליאמיד', '40% wool, 40% acrylic, 20% polyamide'],
    ['HOD-1', 'קפוצ׳ון חלק', 'Plain hoodie', 'home', 'hoodie', 7900, 17900, ['olive', 'grey', 'black', 'sand', 'maroon'], S, 1, null, 1, 'פוטר מוברש מבפנים, כיס קדמי. לאוטובוס הביתה ולכל מה שאחריו.', 'Brushed fleece inside, front pocket. For the bus home and everything after.', '80% כותנה, 20% פוליאסטר', '80% cotton, 20% polyester'],
    ['TWL-1', 'מגבת לתיק', 'Duffel towel', 'home', 'towel', 2900, 6500, ['olive', 'navy', 'sand', 'grey'], ['70x140'], 1, null, 0, 'סופגת, מתייבשת מהר ולא תופסת חצי תיק.', 'Absorbent, dries fast and leaves room in the bag.', '100% כותנה, 420 גרם', '100% cotton, 420 gsm']
  ];
  P.forEach((p, i) => {
    const [sku, he, en, cat, g, price, list, cs, sz, pack, ref, feat, dh, de, fh, fe] = p;
    const { lastInsertRowid: id } = run('INSERT INTO products(sku,he,en,category,garment,price,list_price,colors,sizes,images,pack,refresh_days,featured,desc_he,desc_en,fabric_he,fabric_en,demo,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)', sku, he, en, cat, g, price, list, JSON.stringify(cs), JSON.stringify(sz), JSON.stringify(garmentImages(g, cs)), pack, ref, feat, dh, de, fh, fe, now - i * 36e5);
    cs.forEach((c, a) => sz.forEach((s, b) => run('INSERT INTO stock VALUES(?,?,?,?)', id, c, s, (a * 7 + b * 5 + i * 3) % 11 === 0 ? 0 : 6 + (a * 13 + b * 9 + i * 5) % 34)));
  });
  run('INSERT INTO kits(he,en,desc_he,desc_en,items,pct) VALUES(?,?,?,?,?,?)', 'ערכת טירון', 'Recruit kit', 'כל מה שצריך מתחת למדים לשבועות הראשונים', 'Everything under the uniform for the first weeks', JSON.stringify([['BOX-6', 1], ['TEE-3', 1], ['SOK-5', 1], ['TWL-1', 1]]), 15);
  run('INSERT INTO kits(he,en,desc_he,desc_en,items,pct) VALUES(?,?,?,?,?,?)', 'ערכת שמירות חורף', 'Winter guard kit', 'שלוש שכבות נגד הקור של ארבע לפנות בוקר', 'Three layers against the 4 a.m. cold', JSON.stringify([['THM-TOP', 1], ['THM-PNT', 1], ['SOK-WRM', 2]]), 12);
  run('INSERT INTO kits(he,en,desc_he,desc_en,items,pct) VALUES(?,?,?,?,?,?)', 'ערכת סופ״ש', 'Weekend kit', 'להחליף מדים ולהרגיש בבית', 'Out of uniform, properly home', JSON.stringify([['PJ-SET', 1], ['HOD-1', 1]]), 10);
  run("INSERT INTO coupons(code,type,value,min) VALUES('TIRON10','pct',10,5000)");
  // Areas hold only broad regions and widely known hubs; the owner adds more from the admin area.
  [['צפון', 'North', [0, 3], ['חיפה – נקודת איסוף', 'Haifa pickup point', 'מחנה טירה', 'Tira camp', 'צפת – נקודת איסוף', 'Safed pickup point']], ['מרכז', 'Center', [0, 2, 4], ['הקריה, תל אביב', 'HaKirya, Tel Aviv', 'תל השומר (בקו״ם)', 'Tel HaShomer (Bakum)', 'צריפין', 'Tzrifin']], ['ירושלים והשפלה', 'Jerusalem and Shfela', [1, 4], ['ירושלים – נקודת איסוף', 'Jerusalem pickup point', 'חולדה', 'Hulda']], ['דרום', 'South', [1, 3], ['קריית ההדרכה (עיר הבה״דים)', 'Training City', 'צאלים', 'Tze’elim', 'באר שבע – נקודת איסוף', 'Beersheba pickup point']], ['ערבה ואילת', 'Arava and Eilat', [2], ['אילת – נקודת איסוף', 'Eilat pickup point', 'מצפה רמון – נקודת איסוף', 'Mitzpe Ramon pickup point']]]
    .forEach(([he, en, d, b]) => { const { lastInsertRowid: a } = run('INSERT INTO areas(he,en,days) VALUES(?,?,?)', he, en, JSON.stringify(d)); for (let i = 0; i < b.length; i += 2) run('INSERT INTO bases(area_id,he,en) VALUES(?,?,?)', a, b[i], b[i + 1]) });
});
// Demo items get their own drawing. Runs on stores that were seeded before the variants existed; real products are untouched.
const LOOK = { 'BOX-3': 'boxer3', 'BOX-SPT': 'boxersport', 'BOX-6': 'boxer6', 'TNK-3': 'tank3', 'TNK-DRY': 'tanksport', 'TEE-3': 'tee3', 'THM-PNT': 'thermalpants', 'TEE-1': 'teepocket', 'SOK-5': 'socks5', 'SOK-WRM': 'sockswarm' };
for (const p of all('SELECT id,sku,garment,colors,images FROM products WHERE demo=1')) if (LOOK[p.sku] && p.garment !== LOOK[p.sku] && !p.images.includes('/uploads/')) run('UPDATE products SET garment=?,images=? WHERE id=?', LOOK[p.sku], JSON.stringify(garmentImages(LOOK[p.sku], J(p.colors, []))), p.id);

run("UPDATE categories SET he='חולצות',en='T-shirts',garment='tee',gcolor='sand' WHERE slug='shirts' AND he='חולצות ותרמי'");

// Every change of stock goes through here, so the history is complete.
export const logMove = (pid, c, s, delta, after, why, ref = '') => run('INSERT INTO moves(product_id,color,size,delta,after,why,ref,at) VALUES(?,?,?,?,?,?,?,?)', pid, c, s, delta, after, why, ref || '', Date.now());
export const setStock = (pid, c, s, qty, why, ref) => { const o = one('SELECT qty FROM stock WHERE product_id=? AND color=? AND size=?', pid, c, s); if (!o) run('INSERT INTO stock VALUES(?,?,?,?)', pid, c, s, qty); else if (o.qty !== qty) run('UPDATE stock SET qty=? WHERE product_id=? AND color=? AND size=?', qty, pid, c, s); if ((o?.qty || 0) !== qty) logMove(pid, c, s, qty - (o?.qty || 0), qty, why, ref) };
// Whole product: want is {'color|size': qty}; colors and sizes that are no longer sold are dropped.
export const syncStock = (pid, want, why) => { for (const o of all('SELECT * FROM stock WHERE product_id=?', pid)) if (!((o.color + '|' + o.size) in want)) { if (o.qty) logMove(pid, o.color, o.size, -o.qty, 0, why); run('DELETE FROM stock WHERE product_id=? AND color=? AND size=?', pid, o.color, o.size) } for (const [k, q] of Object.entries(want)) { const i = k.lastIndexOf('|'); setStock(pid, k.slice(0, i), k.slice(i + 1), q, why) } };
