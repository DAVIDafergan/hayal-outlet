import ExcelJS from 'exceljs'; import sharp from 'sharp'; import crypto from 'crypto'; import fs from 'fs'; import path from 'path'; import dns from 'dns/promises'; import net from 'net'; import { unzipSync } from 'fflate';
import { all, one, run, tx, J, COLORS, GARMENTS, garmentImages, packed, UPLOADS } from './db.js';
export async function saveImage(buf) {
  const out = await sharp(buf, { limitInputPixels: 6e7 }).rotate().resize(1400, 1750, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  const n = crypto.createHash('sha256').update(out).digest('hex').slice(0, 24) + '.webp'; fs.writeFileSync(path.join(UPLOADS, n), out); return '/uploads/' + n;
}
const priv = ip => { if (net.isIPv6(ip)) { const l = ip.toLowerCase(); if (l.startsWith('::ffff:')) return priv(l.slice(7)); return !/^[23]/.test(l) } const [a, b] = ip.split('.').map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b > 15 && b < 32) || (a === 192 && b === 168) || (a === 100 && b > 63 && b < 128) };
async function fetchImage(url, hop = 0) {
  const u = new URL(url); if (!/^https?:$/.test(u.protocol) || hop > 3) throw Error('כתובת תמונה לא תקינה');
  const ips = await dns.lookup(u.hostname, { all: true }); if (!ips.length || ips.some(i => priv(i.address))) throw Error('כתובת תמונה חסומה');
  const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
  if (r.status >= 300 && r.status < 400) return fetchImage(new URL(r.headers.get('location'), u).href, hop + 1);
  if (!r.ok) throw Error('התמונה לא נטענה (' + r.status + ')'); if (+r.headers.get('content-length') > 12e6) throw Error('התמונה גדולה מדי');
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > 12e6) throw Error('התמונה גדולה מדי'); return b;
}
export const COLS = [['sku', 'מק״ט', 14, 1], ['he', 'שם מוצר', 30, 1], ['en', 'שם באנגלית', 26], ['category', 'קטגוריה', 16, 1], ['price', 'מחיר לחייל', 12, 1], ['list', 'מחיר רגיל', 12], ['colors', 'צבעים', 22], ['sizes', 'מידות', 22], ['stock', 'מלאי', 20, 1], ['pack', 'יחידות במארז', 12], ['desc_he', 'תיאור', 44], ['desc_en', 'תיאור באנגלית', 44], ['fabric_he', 'הרכב בד', 24], ['images', 'תמונות', 44], ['type', 'סוג פריט', 14]];
const GH = { boxer: 'בוקסר', tank: 'גופייה', tee: 'טי שירט', thermal: 'שרוול ארוך', hoodie: 'קפוצ׳ון', pants: 'מכנס ארוך', pajama: 'סט פיג׳מה', shorts: 'מכנס קצר', socks: 'גרביים', towel: 'מגבת', boxer3: 'שלישיית בוקסרים', boxer6: 'שישיית בוקסרים', boxersport: 'בוקסר ספורט', tank3: 'שלישיית גופיות', tanksport: 'גופיית ספורט', tee3: 'שלישיית טי שירט', teepocket: 'טי שירט עם כיס', thermalpants: 'מכנס תרמי', socks5: 'מארז גרביים', sockswarm: 'גרבי חורף' };
export async function template() {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('מוצרים', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] });
  ws.columns = COLS.map(c => ({ key: c[0], header: c[1] + (c[3] ? ' *' : ''), width: c[2] }));
  ws.getRow(1).height = 26; ws.getRow(1).eachCell((c, i) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLS[i - 1][3] ? 'FFB3224A' : 'FF39431F' } }; c.alignment = { horizontal: 'center', vertical: 'middle' } });
  const cats = all('SELECT he FROM categories ORDER BY sort').map(c => c.he);
  ws.addRow({ sku: 'EX-100', he: 'שלישיית בוקסרים (דוגמה, למחוק)', en: 'Boxer 3-pack (sample)', category: cats[0], price: 39, list: 89, colors: 'שחור, זית', sizes: 'S, M, L, XL', stock: 20, pack: 3, desc_he: 'תיאור קצר של המוצר', fabric_he: '95% כותנה, 5% אלסטן', images: 'EX-100-1.jpg, EX-100-2.jpg', type: 'בוקסר' });
  ws.addRow({ sku: 'EX-200', he: 'גרבי צבא (דוגמה, למחוק)', en: 'Boot socks (sample)', category: cats[4], price: 15, list: 30, colors: 'שחור', sizes: '39-42, 43-46', stock: '39-42:30, 43-46:12', pack: 1, images: '', type: 'גרביים' });
  for (let r = 2; r <= 500; r++) { ws.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + cats.join(',') + '"'] }; ws.getCell(r, 15).dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + Object.values(GH).join(',') + '"'] } }
  const h = wb.addWorksheet('הסבר', { views: [{ rightToLeft: true }] }); h.columns = [{ width: 20 }, { width: 100 }];
  [['עמודה', 'איך ממלאים'], ['כללי', 'כל שורה היא מוצר אחד. עמודות באדום חובה. שורות הדוגמה (EX) לא ייובאו.'], ['מק״ט', 'קוד ייחודי. אם המק״ט כבר קיים באתר, המוצר מתעדכן ולא נוצר כפול.'], ['קטגוריה', 'לבחור מהרשימה: ' + cats.join(', ')], ['מחיר לחייל / רגיל', 'מספר בשקלים. המחיר הרגיל מוצג מחוק לצד המחיר לחייל, ולכן הוא חייב להיות מחיר אמיתי.'], ['צבעים', 'מופרדים בפסיק: ' + Object.values(COLORS).map(c => c[0]).join(', ') + '. אפשר גם צבע אחר.'], ['מידות', 'מופרדות בפסיק: S, M, L, XL. מוצר בלי מידות: להשאיר ריק.'], ['מלאי', 'מספר אחד = הכמות לכל צבע ומידה. כמות שונה לכל מידה: S:10, M:25, L:30'], ['תמונות', 'שלוש דרכים: להדביק תמונה בתוך האקסל על שורת המוצר; לכתוב שמות קבצים ולהעלות את הקבצים (או ZIP) יחד עם האקסל; או לכתוב קישורים. קובץ ששמו מתחיל במק״ט משויך לבד.'], ['סוג פריט', 'אם אין תמונה, האתר מציג ציור של הפריט בצבעים שבחרת.']].forEach((r, i) => { const x = h.addRow(r); x.alignment = { wrapText: true, vertical: 'top' }; x.getCell(1).font = { bold: true }; if (!i) x.font = { bold: true } });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const val = c => { let v = c?.value; if (v && typeof v === 'object') v = v.result ?? v.text ?? (v.richText ? v.richText.map(t => t.text).join('') : v instanceof Date ? '' : v.hyperlink ?? ''); return typeof v === 'object' && v ? String(v.text || '') : v == null ? '' : String(v).trim() };
const norm = s => s.replace(/[*״"'׳’\s]/g, ''); const split = s => [...new Set(s.split(/[,;|،\n]/).map(x => x.trim()).filter(Boolean))];
const num = s => { const n = parseFloat(String(s).replace(/[₪,\s]/g, '')); return Number.isFinite(n) ? n : NaN };
const colorKey = s => Object.entries(COLORS).find(([k, v]) => k === s.toLowerCase() || v[0] === s || v[1].toLowerCase() === s.toLowerCase())?.[0] || s;
export async function importProducts(xlsx, files, commit, sellerId = null) {
  const wb = new ExcelJS.Workbook(); try { await wb.xlsx.load(xlsx) } catch { throw Error('לא הצלחתי לפתוח את הקובץ. צריך קובץ Excel מסוג xlsx.') }
  const ws = wb.worksheets[0]; if (!ws) throw Error('הקובץ ריק');
  const map = {}; ws.getRow(1).eachCell((c, i) => { const h = norm(val(c)); const f = COLS.find(x => norm(x[1]) === h || x[0] === h.toLowerCase()); if (f) map[f[0]] = i });
  const miss = COLS.filter(c => c[3] && !map[c[0]]).map(c => c[1]); if (miss.length) throw Error('חסרות עמודות: ' + miss.join(', '));
  if (ws.rowCount > 5001) throw Error('אפשר עד 5,000 מוצרים בקובץ אחד');
  const pool = new Map(); let total = 0;
  for (const f of files) if (/\.zip$/i.test(f.name)) { let z; try { z = unzipSync(f.buf, { filter: e => /\.(jpe?g|png|webp)$/i.test(e.name) && !e.name.includes('__MACOSX') && e.originalSize < 2e7 && (total += e.originalSize) < 4e8 }) } catch { throw Error('קובץ ה־ZIP לא נפתח') } for (const [n, b] of Object.entries(z)) pool.set(path.posix.basename(n).toLowerCase(), Buffer.from(b)) } else pool.set(f.name.toLowerCase(), f.buf);
  const embedded = {}; for (const im of ws.getImages()) { const m = wb.getImage(+im.imageId); if (m?.buffer) (embedded[Math.floor(im.range.tl.nativeRow) + 1] ||= []).push(Buffer.from(m.buffer)) }
  const cats = all('SELECT * FROM categories'), rows = [], seen = new Set();
  for (let r = 2; r <= ws.rowCount; r++) {
    const g = k => map[k] ? val(ws.getRow(r).getCell(map[k])) : ''; const sku = g('sku'), he = g('he'); if (!sku && !he) continue; if (/^EX-\d+$/.test(sku)) continue;
    const e = [], w = []; if (!sku) e.push('חסר מק״ט'); if (!he) e.push('חסר שם'); if (seen.has(sku)) e.push('מק״ט כפול בקובץ'); seen.add(sku);
    const cat = cats.find(c => norm(c.he) === norm(g('category')) || c.slug === g('category').toLowerCase()); if (!cat) e.push('קטגוריה לא מוכרת: ' + (g('category') || 'ריק'));
    const price = num(g('price')); if (!(price > 0)) e.push('מחיר לא תקין'); let list = g('list') ? num(g('list')) : null; if (Number.isNaN(list)) e.push('מחיר רגיל לא תקין'); else if (list && list <= price) { list = null; w.push('המחיר הרגיל לא גבוה מהמחיר לחייל, ולכן לא תוצג הנחה') }
    let colors = split(g('colors')).map(colorKey), sizes = split(g('sizes')); if (!colors.length) colors = ['-']; if (!sizes.length) sizes = ['-'];
    const sv = g('stock'), stock = {}; if (sv.includes(':')) { for (const p of split(sv)) { const i = p.lastIndexOf(':'), s = p.slice(0, i).trim(), n = num(p.slice(i + 1)); if (!sizes.includes(s)) e.push('מלאי למידה שלא קיימת: ' + s); else if (!(n >= 0)) e.push('מלאי לא תקין'); else stock[s] = Math.floor(n) } } else { const n = num(sv); if (!(n >= 0)) e.push('מלאי לא תקין'); else sizes.forEach(s => stock[s] = Math.floor(n)) }
    const refs = split(g('images')), bufs = [...(embedded[r] || [])], urls = [];
    for (const x of refs) if (/^https?:/i.test(x)) urls.push(x); else if (pool.has(x.toLowerCase())) bufs.push(pool.get(x.toLowerCase())); else w.push('לא נמצא קובץ תמונה: ' + x);
    if (!refs.length && !bufs.length && sku) for (const [n, b] of pool) if (n.startsWith(sku.toLowerCase()) && /^[-_ .(]/.test(n.slice(sku.length))) bufs.push(b);
    const garment = Object.entries(GH).find(([k, v]) => norm(v) === norm(g('type')) || k === g('type'))?.[0] || cat?.garment || 'tee'; if (!bufs.length && !urls.length) w.push('אין תמונה, יוצג ציור של הפריט');
    const ex = one('SELECT id FROM products WHERE sku=?', sku);
    rows.push({ row: r, sku, he, price, list, category: cat?.he, colors: colors.map(c => COLORS[c]?.[0] || c).filter(c => c !== '-'), sizes: sizes.filter(s => s !== '-'), imgs: bufs.length + urls.length, update: !!ex, errors: e, warnings: w, _: { cat, colors, sizes, stock, bufs, urls, garment: packed(garment, Math.floor(num(g('pack'))) || 1), ex, en: g('en'), dh: g('desc_he'), de: g('desc_en'), fh: g('fabric_he'), pack: Math.max(1, Math.floor(num(g('pack'))) || 1) } });
  }
  if (!rows.length) throw Error('לא נמצאו מוצרים בקובץ. שורות הדוגמה לא נספרות.');
  let done = 0;
  if (commit) for (const x of rows) {
    if (x.errors.length) continue; const d = x._, imgs = [];
    for (const u of d.urls) try { d.bufs.push(await fetchImage(u)) } catch (e) { x.warnings.push(e.message) }
    for (const b of d.bufs.slice(0, 8)) try { imgs.push({ url: await saveImage(b) }) } catch { x.warnings.push('תמונה פגומה') }
    tx(() => {
      let id = d.ex?.id; const images = imgs.length ? imgs : null, p = Math.round(x.price * 100), l = x.list ? Math.round(x.list * 100) : null;
      if (id) { const old = one('SELECT images,garment FROM products WHERE id=?', id), keep = J(old.images, []).filter(i => i.url.startsWith('/uploads/')); run('UPDATE products SET he=?,en=?,desc_he=?,desc_en=?,fabric_he=?,category=?,garment=?,price=?,list_price=?,colors=?,sizes=?,images=?,pack=?,demo=0,active=1 WHERE id=?', x.he, d.en, d.dh, d.de, d.fh, d.cat.slug, d.garment, p, l, JSON.stringify(d.colors), JSON.stringify(d.sizes), JSON.stringify(images || (keep.length ? keep : garmentImages(d.garment, d.colors))), d.pack, id); run('DELETE FROM stock WHERE product_id=?', id) }
      else id = run('INSERT INTO products(sku,he,en,desc_he,desc_en,fabric_he,category,garment,price,list_price,colors,sizes,images,pack,seller_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', x.sku, x.he, d.en, d.dh, d.de, d.fh, d.cat.slug, d.garment, p, l, JSON.stringify(d.colors), JSON.stringify(d.sizes), JSON.stringify(images || garmentImages(d.garment, d.colors)), d.pack, sellerId, Date.now()).lastInsertRowid;
      for (const c of d.colors) for (const s of d.sizes) run('INSERT INTO stock VALUES(?,?,?,?)', id, c, s, d.stock[s] || 0);
    }); done++;
  }
  return { done, total: rows.length, bad: rows.filter(r => r.errors.length).length, rows: rows.map(({ _, ...r }) => r) };
}
export { GH };
