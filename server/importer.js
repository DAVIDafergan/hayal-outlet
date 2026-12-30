import { catNow } from './cats.js';
import ExcelJS from 'exceljs'; import sharp from 'sharp'; import crypto from 'crypto'; import fs from 'fs'; import path from 'path'; import dns from 'dns/promises'; import net from 'net'; import { unzipSync } from 'fflate';
import { all, one, run, tx, J, COLORS, GARMENTS, garmentImages, packed, UPLOADS } from './db.js';
import { syncStock } from './db.js'; import { T } from './lang.js';
export async function saveImage(buf) {
  const out = await sharp(buf, { limitInputPixels: 6e7 }).rotate().resize(1400, 1750, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  const n = crypto.createHash('sha256').update(out).digest('hex').slice(0, 24) + '.webp'; fs.writeFileSync(path.join(UPLOADS, n), out); return '/uploads/' + n;
}
const priv = ip => { if (net.isIPv6(ip)) { const l = ip.toLowerCase(); if (l.startsWith('::ffff:')) return priv(l.slice(7)); return !/^[23]/.test(l) } const [a, b] = ip.split('.').map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b > 15 && b < 32) || (a === 192 && b === 168) || (a === 100 && b > 63 && b < 128) };
export async function fetchImage(url, hop = 0) {
  const u = new URL(url); if (!/^https?:$/.test(u.protocol) || hop > 3) throw Error(T('כתובת תמונה לא תקינה', 'Invalid photo address'));
  const ips = await dns.lookup(u.hostname, { all: true }); if (!ips.length || ips.some(i => priv(i.address))) throw Error(T('כתובת תמונה חסומה', 'Blocked photo address'));
  const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
  if (r.status >= 300 && r.status < 400) return fetchImage(new URL(r.headers.get('location'), u).href, hop + 1);
  if (!r.ok) throw Error(T('התמונה לא נטענה (', 'The photo did not load (') + r.status + ')'); if (+r.headers.get('content-length') > 12e6) throw Error(T('התמונה גדולה מדי', 'The photo is too large'));
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > 12e6) throw Error(T('התמונה גדולה מדי', 'The photo is too large')); return b;
}
export const COLS = [['sku', 'מק״ט', 14, 1], ['he', 'שם מוצר', 30, 1], ['en', 'שם באנגלית', 26], ['category', 'קטגוריה', 16, 1], ['price', 'מחיר לחייל', 12, 1], ['list', 'מחיר מקורי', 12], ['colors', 'צבעים', 22], ['sizes', 'מידות', 22], ['stock', 'מלאי', 20, 1], ['pack', 'יחידות במארז', 12], ['desc_he', 'תיאור', 44], ['desc_en', 'תיאור באנגלית', 44], ['fabric_he', 'הרכב בד', 24], ['images', 'תמונות', 44], ['type', 'סוג פריט', 14]];
const GH = { boxer: 'בוקסר', tank: 'גופייה', tee: 'טי שירט', thermal: 'שרוול ארוך', hoodie: 'קפוצ׳ון', pants: 'מכנס ארוך', pajama: 'סט פיג׳מה', shorts: 'מכנס קצר', socks: 'גרביים', towel: 'מגבת', boxer3: 'שלישיית בוקסרים', boxer6: 'שישיית בוקסרים', boxersport: 'בוקסר ספורט', tank3: 'שלישיית גופיות', tanksport: 'גופיית ספורט', tee3: 'שלישיית טי שירט', teepocket: 'טי שירט עם כיס', thermalpants: 'מכנס תרמי', socks5: 'מארז גרביים', sockswarm: 'גרבי חורף' };
const EN = { sku: 'SKU', he: 'Name (Hebrew)', en: 'Name (English)', category: 'Category', price: 'Soldier price', list: 'Original price', colors: 'Colors', sizes: 'Sizes', stock: 'Stock', pack: 'Items per pack', desc_he: 'Description (Hebrew)', desc_en: 'Description (English)', fabric_he: 'Fabric (Hebrew)', images: 'Photos', type: 'Item type' };
export const GE = { boxer: 'Boxer', tank: 'Undershirt', tee: 'T-shirt', thermal: 'Long sleeve', hoodie: 'Hoodie', pants: 'Long pants', pajama: 'Pajama set', shorts: 'Shorts', socks: 'Socks', towel: 'Towel', boxer3: 'Boxer 3-pack', boxer6: 'Boxer 6-pack', boxersport: 'Sport boxer', tank3: 'Undershirt 3-pack', tanksport: 'Sport undershirt', tee3: 'T-shirt 3-pack', teepocket: 'Pocket T-shirt', thermalpants: 'Thermal pants', socks5: 'Sock pack', sockswarm: 'Winter socks' };
// Headers, categories, colors and item types are accepted in Hebrew too, so older files keep working.
export async function template() {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(T('מוצרים', 'Products'), { views: [{ rightToLeft: T(true, false), state: 'frozen', ySplit: 1 }] });
  ws.columns = COLS.map(c => ({ key: c[0], header: T(c[1], EN[c[0]]) + (c[3] ? ' *' : ''), width: Math.max(c[2], EN[c[0]].length + 4) }));
  ws.getRow(1).height = 26; ws.getRow(1).eachCell((c, i) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLS[i - 1][3] ? 'FFB3224A' : 'FF39431F' } }; c.alignment = { horizontal: 'center', vertical: 'middle' } });
  const cats = all('SELECT he,en FROM categories ORDER BY sort').map(c => T(c.he, c.en)), types = Object.values(T(GH, GE));
  ws.addRow({ sku: 'EX-100', he: 'שלישיית בוקסרים (דוגמה, למחוק)', en: 'Boxer 3-pack (sample, delete)', category: cats[0], price: 39, list: 89, colors: T('שחור, זית', 'Black, Olive'), sizes: 'S, M, L, XL', stock: 20, pack: 3, desc_he: 'תיאור קצר של המוצר', desc_en: 'Short product description', fabric_he: '95% כותנה, 5% אלסטן', images: 'EX-100-1.jpg, EX-100-2.jpg', type: types[0] });
  ws.addRow({ sku: 'EX-200', he: 'גרבי צבא (דוגמה, למחוק)', en: 'Boot socks (sample, delete)', category: cats[4], price: 15, list: 30, colors: T('שחור', 'Black'), sizes: '39-42, 43-46', stock: '39-42:30, 43-46:12', pack: 1, images: '', type: types[8] });
  const o = wb.addWorksheet('Lists', { state: 'hidden' }); cats.forEach((c, i) => o.getCell(i + 1, 1).value = c); types.forEach((c, i) => o.getCell(i + 1, 2).value = c);
  for (let r = 2; r <= 500; r++) { ws.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: [`Lists!$A$1:$A$${cats.length}`] }; ws.getCell(r, 15).dataValidation = { type: 'list', allowBlank: true, formulae: [`Lists!$B$1:$B$${types.length}`] } }
  const h = wb.addWorksheet(T('הסבר', 'How to'), { views: [{ rightToLeft: T(true, false) }] }); h.columns = [{ width: 24 }, { width: 100 }];
  T([['עמודה', 'איך ממלאים'], ['כללי', 'כל שורה היא מוצר אחד. עמודות באדום חובה. שורות הדוגמה (EX) לא ייובאו.'], ['מק״ט', 'קוד ייחודי. אם המק״ט כבר קיים באתר, המוצר מתעדכן ולא נוצר כפול.'], ['קטגוריה', 'לבחור מהרשימה: ' + cats.join(', ')], ['מחיר לחייל / מקורי', 'מספר בשקלים. המחיר המקורי מוצג מחוק לצד המחיר לחייל, ולכן הוא חייב להיות מחיר אמיתי.'], ['צבעים', 'מופרדים בפסיק: ' + Object.values(COLORS).map(c => c[0]).join(', ') + '. אפשר גם צבע אחר.'], ['מידות', 'מופרדות בפסיק: S, M, L, XL. מוצר בלי מידות: להשאיר ריק.'], ['מלאי', 'מספר אחד = הכמות לכל צבע ומידה. כמות שונה לכל מידה: S:10, M:25, L:30'], ['תמונות', 'שלוש דרכים: להדביק תמונה בתוך האקסל על שורת המוצר; לכתוב שמות קבצים ולהעלות את הקבצים (או ZIP) יחד עם האקסל; או לכתוב קישורים. קובץ ששמו מתחיל במק״ט משויך לבד.'], ['סוג פריט', 'אם אין תמונה, האתר מציג ציור של הפריט בצבעים שבחרת.']],
    [['Column', 'How to fill it in'], ['General', 'Each row is one product. Red columns are required. The sample rows (EX) are not imported.'], ['SKU', 'A unique code. If it already exists on the site, the product is updated, not duplicated.'], ['Name (Hebrew)', 'Soldiers see the Hebrew name. The English name shows in the admin and in the English version of the site.'], ['Category', 'Choose from the list: ' + cats.join(', ')], ['Soldier / original price', 'A number in shekels. The original price is shown crossed out next to the soldier price, so it must be a real price.'], ['Colors', 'Separated by commas: ' + Object.values(COLORS).map(c => c[1]).join(', ') + '. Other colors work too.'], ['Sizes', 'Separated by commas: S, M, L, XL. No sizes: leave empty.'], ['Stock', 'One number = the quantity for every color and size. Different per size: S:10, M:25, L:30'], ['Photos', 'Three ways: paste a photo into the product row; write file names and upload the files (or a ZIP) together with the Excel; or write links. A file whose name starts with the SKU is matched automatically.'], ['Item type', 'With no photo, the site shows a drawing of the item in the colors you chose.']]).forEach((r, i) => { const x = h.addRow(r); x.alignment = { wrapText: true, vertical: 'top' }; x.getCell(1).font = { bold: true }; if (!i) x.font = { bold: true } });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
export const val = c => { let v = c?.value; if (v && typeof v === 'object') v = v.result ?? v.text ?? (v.richText ? v.richText.map(t => t.text).join('') : v instanceof Date ? '' : v.hyperlink ?? ''); return typeof v === 'object' && v ? String(v.text || '') : v == null ? '' : String(v).trim() };
const norm = s => s.replace(/[*״"'׳’\s]/g, ''); const split = s => [...new Set(s.split(/[,;|،\n]/).map(x => x.trim()).filter(Boolean))];
const num = s => { const n = parseFloat(String(s).replace(/[₪,\s]/g, '')); return Number.isFinite(n) ? n : NaN };
const colorKey = s => Object.entries(COLORS).find(([k, v]) => k === s.toLowerCase() || v[0] === s || v[1].toLowerCase() === s.toLowerCase())?.[0] || s;
export async function importProducts(xlsx, files, commit, sellerId = null) {
  const wb = new ExcelJS.Workbook(); try { await wb.xlsx.load(xlsx) } catch { throw Error(T('לא הצלחתי לפתוח את הקובץ. צריך קובץ Excel מסוג xlsx.', 'The file could not be opened. It must be an Excel xlsx file.')) }
  const ws = wb.worksheets[0]; if (!ws) throw Error(T('הקובץ ריק', 'The file is empty'));
  const map = {}; ws.getRow(1).eachCell((c, i) => { const h = norm(val(c)); const f = COLS.find(x => norm(x[1]) === h || (x[0] === 'list' && ['מחיררגיל', 'regularprice'].includes(h.toLowerCase())) || norm(EN[x[0]]).toLowerCase() === h.toLowerCase() || x[0] === h.toLowerCase()); if (f) map[f[0]] = i });
  const miss = COLS.filter(c => c[3] && !map[c[0]]).map(c => T(c[1], EN[c[0]])); if (miss.length) throw Error(T('חסרות עמודות: ', 'Missing columns: ') + miss.join(', '));
  if (ws.rowCount > 5001) throw Error(T('אפשר עד 5,000 מוצרים בקובץ אחד', 'Up to 5,000 products in one file'));
  const pool = new Map(); let total = 0;
  for (const f of files) if (/\.zip$/i.test(f.name)) { let z; try { z = unzipSync(f.buf, { filter: e => /\.(jpe?g|png|webp)$/i.test(e.name) && !e.name.includes('__MACOSX') && e.originalSize < 2e7 && (total += e.originalSize) < 4e8 }) } catch { throw Error(T('קובץ ה־ZIP לא נפתח', 'The ZIP file could not be opened')) } for (const [n, b] of Object.entries(z)) pool.set(path.posix.basename(n).toLowerCase(), Buffer.from(b)) } else pool.set(f.name.toLowerCase(), f.buf);
  const embedded = {}; for (const im of ws.getImages()) { const m = wb.getImage(+im.imageId); if (m?.buffer) (embedded[Math.floor(im.range.tl.nativeRow) + 1] ||= []).push(Buffer.from(m.buffer)) }
  const cats = all('SELECT * FROM categories'), rows = [], seen = new Set();
  for (let r = 2; r <= ws.rowCount; r++) {
    const g = k => map[k] ? val(ws.getRow(r).getCell(map[k])) : ''; const sku = g('sku'), he = g('he'); if (!sku && !he) continue; if (/^EX-\d+$/.test(sku)) continue;
    const e = [], w = []; if (!sku) e.push(T('חסר מק״ט', 'Missing SKU')); if (!he) e.push(T('חסר שם', 'Missing Hebrew name')); if (seen.has(sku)) e.push(T('מק״ט כפול בקובץ', 'SKU appears twice in the file')); seen.add(sku);
    const cat = cats.find(c => norm(c.he) === norm(g('category')) || norm(c.en).toLowerCase() === norm(g('category')).toLowerCase() || c.slug === catNow(g('category').toLowerCase())); if (!cat) e.push(T('קטגוריה לא מוכרת: ', 'Unknown category: ') + (g('category') || T('ריק', 'empty')));
    const price = num(g('price')); if (!(price > 0)) e.push(T('מחיר לא תקין', 'Invalid price')); let list = g('list') ? num(g('list')) : null; if (Number.isNaN(list)) e.push(T('מחיר מקורי לא תקין', 'Invalid original price')); else if (list && list <= price) { list = null; w.push(T('המחיר המקורי לא גבוה מהמחיר לחייל, ולכן לא תוצג הנחה', 'The original price is not higher than the soldier price, so no discount is shown')) }
    let colors = split(g('colors')).map(colorKey), sizes = split(g('sizes')); if (!colors.length) colors = ['-']; if (!sizes.length) sizes = ['-'];
    const sv = g('stock'), stock = {}; if (sv.includes(':')) { for (const p of split(sv)) { const i = p.lastIndexOf(':'), s = p.slice(0, i).trim(), n = num(p.slice(i + 1)); if (!sizes.includes(s)) e.push(T('מלאי למידה שלא קיימת: ', 'Stock for a size that does not exist: ') + s); else if (!(n >= 0)) e.push(T('מלאי לא תקין', 'Invalid stock')); else stock[s] = Math.floor(n) } } else { const n = num(sv); if (!(n >= 0)) e.push(T('מלאי לא תקין', 'Invalid stock')); else sizes.forEach(s => stock[s] = Math.floor(n)) }
    const refs = split(g('images')), bufs = [...(embedded[r] || [])], urls = [];
    for (const x of refs) if (/^https?:/i.test(x)) urls.push(x); else if (pool.has(x.toLowerCase())) bufs.push(pool.get(x.toLowerCase())); else w.push(T('לא נמצא קובץ תמונה: ', 'Photo file not found: ') + x);
    if (!refs.length && !bufs.length && sku) for (const [n, b] of pool) if (n.startsWith(sku.toLowerCase()) && /^[-_ .(]/.test(n.slice(sku.length))) bufs.push(b);
    const garment = Object.entries(GH).find(([k, v]) => norm(v) === norm(g('type')) || norm(GE[k]).toLowerCase() === norm(g('type')).toLowerCase() || k === g('type'))?.[0] || cat?.garment || 'tee'; if (!bufs.length && !urls.length) w.push(T('אין תמונה, יוצג ציור של הפריט', 'No photo, a drawing of the item is shown'));
    const ex = one('SELECT id FROM products WHERE sku=?', sku);
    rows.push({ row: r, sku, he, en: g('en'), price, list, category: cat?.he, colors: colors.map(c => COLORS[c]?.[T(0, 1)] || c).filter(c => c !== '-'), sizes: sizes.filter(s => s !== '-'), imgs: bufs.length + urls.length, update: !!ex, errors: e, warnings: w, _: { cat, colors, sizes, stock, bufs, urls, garment: packed(garment, Math.floor(num(g('pack'))) || 1), ex, en: g('en'), dh: g('desc_he'), de: g('desc_en'), fh: g('fabric_he'), pack: Math.max(1, Math.floor(num(g('pack'))) || 1) } });
  }
  if (!rows.length) throw Error(T('לא נמצאו מוצרים בקובץ. שורות הדוגמה לא נספרות.', 'No products found in the file. The sample rows are not counted.'));
  let done = 0;
  if (commit) for (const x of rows) {
    if (x.errors.length) continue; const d = x._, imgs = [];
    for (const u of d.urls) try { d.bufs.push(await fetchImage(u)) } catch (e) { x.warnings.push(e.message) }
    for (const b of d.bufs.slice(0, 8)) try { imgs.push({ url: await saveImage(b) }) } catch { x.warnings.push(T('תמונה פגומה', 'Damaged photo')) }
    tx(() => {
      let id = d.ex?.id; const images = imgs.length ? imgs : null, p = Math.round(x.price * 100), l = x.list ? Math.round(x.list * 100) : null;
      if (id) { const old = one('SELECT images,garment FROM products WHERE id=?', id), keep = J(old.images, []).filter(i => i.url.startsWith('/uploads/')); run(`UPDATE products SET he=?,en=?,desc_he=?,desc_en=?,fabric_he=?,category=?,garment=?,price=?,list_price=?,colors=?,sizes=?,images=?,pack=?,demo=0,active=1,state='' WHERE id=?`, x.he, d.en, d.dh, d.de, d.fh, d.cat.slug, d.garment, p, l, JSON.stringify(d.colors), JSON.stringify(d.sizes), JSON.stringify(images || (keep.length ? keep : garmentImages(d.garment, d.colors))), d.pack, id) }
      else id = run('INSERT INTO products(sku,he,en,desc_he,desc_en,fabric_he,category,garment,price,list_price,colors,sizes,images,pack,seller_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', x.sku, x.he, d.en, d.dh, d.de, d.fh, d.cat.slug, d.garment, p, l, JSON.stringify(d.colors), JSON.stringify(d.sizes), JSON.stringify(images || garmentImages(d.garment, d.colors)), d.pack, sellerId, Date.now()).lastInsertRowid;
      syncStock(id, Object.fromEntries(d.colors.flatMap(c => d.sizes.map(s => [c + '|' + s, d.stock[s] || 0]))), 'excel');
    }); done++;
  }
  return { done, total: rows.length, bad: rows.filter(r => r.errors.length).length, rows: rows.map(({ _, ...r }) => r) };
}
export { GH };
