// The shop's categories: the manager adds, renames, orders and merges them. English is filled in by itself.
import { all, one, run, tx, db, J, settings } from './db.js'; import { toEn, isEn } from './translate.js'; import { T } from './lang.js';
run('CREATE TABLE IF NOT EXISTS cat_moves(old TEXT PRIMARY KEY,slug TEXT NOT NULL)');
// A merged category keeps answering to its old name, so old links and files go on working.
export const catNow = s => { for (let i = 0; i < 9; i++) { const m = one('SELECT slug FROM cat_moves WHERE old=?', String(s)); if (!m) break; s = m.slug } return s };
const has = s => one('SELECT * FROM categories WHERE slug=?', String(s));
function merge(from, to) {
  run('UPDATE products SET category=? WHERE category=?', to, from);
  for (const k of all("SELECT code,targets FROM coupons WHERE scope='categories' AND targets LIKE ?", `%"${from}"%`)) run('UPDATE coupons SET targets=? WHERE code=?', JSON.stringify([...new Set(J(k.targets, []).map(x => x === from ? to : x))]), k.code);
  run('DELETE FROM categories WHERE slug=?', from); run('DELETE FROM cat_moves WHERE old=?', to); run('INSERT INTO cat_moves VALUES(?,?) ON CONFLICT(old) DO UPDATE SET slug=excluded.slug', from, to);
}
// Asked for by the owner: a few full categories instead of many with one or two items.
if (!one("SELECT 1 x FROM settings WHERE k='cats3'")) tx(() => {
  if (has('boxers')) {
    run("UPDATE categories SET he='הלבשה תחתונה ופיג׳מות',en='Underwear and pajamas',sort=0 WHERE slug='boxers'");
    if (has('undershirts')) { if (has('shirts')) run("UPDATE products SET category='shirts' WHERE category='undershirts' AND he LIKE '%חולצות%'"); merge('undershirts', 'boxers') }
    if (has('pajamas')) merge('pajamas', 'boxers');
    if (has('home') && has('shirts')) merge('home', 'shirts');
  }
  run("UPDATE categories SET he='חולצות',en='Shirts',sort=1 WHERE slug='shirts'");
  const army = one("SELECT slug FROM categories WHERE he='ביגוד צבאי'")?.slug, fleece = one("SELECT slug FROM categories WHERE he='חולצת מיקרופליז'")?.slug;
  if (army) { run("UPDATE categories SET he='ביגוד צבאי וחורף',en='Military and winter clothing',sort=2 WHERE slug=?", army); if (fleece) merge(fleece, army) }
  // English names for seller products that were saved with Hebrew in the English field.
  for (const [sku, en] of [['M1-12ADBE', 'Moisture-wicking boxer briefs, extra long, 2-pack'], ['M1-4B290B', 'Moisture-wicking boxer briefs, black and blue, 3-pack'], ['M1-9CBA26', 'STORM PRO 2 insulated softshell jacket, wind and rain protection, detachable hood'], ['M1-9417FB', 'Micro Fleece top, black or grey, 190 GSM'], ['M1-3B3217', 'THERMAL SET LEVEL 2, top and pants, black or olive'], ['M1-01853B', 'CRANE ARMY military softshell jacket, fur lining, detachable hood']]) run('UPDATE products SET en=? WHERE sku=? AND (en=he OR en=?)', en, sku, '');
  run("INSERT INTO settings VALUES('cats3','1')");
});
// Anything still without English gets it here: at start, and again every hour if the translation service was busy.
let busy = false;
export async function fillEnglish() { if (busy) return; busy = true; try { for (const c of all('SELECT slug,he,en FROM categories')) if (!isEn(c.en)) { const en = await toEn(c.he, settings().email); if (en) run('UPDATE categories SET en=? WHERE slug=? AND he=?', en, c.slug, c.he) } } finally { busy = false } }
setTimeout(fillEnglish, 4000).unref(); setInterval(fillEnglish, 36e5).unref();

const COLOR = ['#86283f', '#5d7a2c', '#2c3d5b', '#6d4c33', '#57407a', '#23505a', '#39431f'];
export function cats({ A, w, bad, str }) {
  const list = () => ({ list: all('SELECT c.slug,c.he,c.en,c.sizing,(SELECT COUNT(*) FROM products p WHERE p.category=c.slug) n FROM categories c ORDER BY c.sort,c.rowid').map(c => ({ ...c, en: isEn(c.en) ? c.en : '' })) });
  const read = async (b, not) => { const he = str(b.he, 60), en0 = str(b.en, 60); if (!he) bad(T('חסר שם לקטגוריה', 'The category needs a name')); if (all('SELECT slug,he FROM categories').some(c => c.slug !== not && c.he === he)) bad(T('כבר יש קטגוריה בשם הזה', 'There is already a category with this name')); if (en0 && !isEn(en0)) bad(T('בשם באנגלית יש אותיות בעברית', 'The English name has Hebrew letters')); return { he, en: en0 || await toEn(he, settings().email) } };
  A.get('/cats', w(list));
  A.post('/cats', w(async q => { const { he, en } = await read(q.body), n = one('SELECT COUNT(*) n,COALESCE(MAX(sort),0) m FROM categories'); run('INSERT INTO categories(slug,he,en,color,garment,gcolor,sizing,sort) VALUES(?,?,?,?,?,?,?,?)', 'c' + Math.random().toString(16).slice(2, 10), he, en, COLOR[n.n % COLOR.length], 'gear', 'sand', q.body.cloth ? 'cloth' : 'none', n.m + 1); return { ...list(), en } }));
  A.put('/cats/order', w(q => { const s = (q.body.slugs || []).map(String).filter(has); tx(() => s.forEach((x, i) => run('UPDATE categories SET sort=? WHERE slug=?', i, x))); return list() }));
  A.put('/cats/:slug', w(async q => { const c = has(q.params.slug); if (!c) bad(T('הקטגוריה לא נמצאה', 'Category not found')); const { he, en } = await read(q.body, c.slug); run('UPDATE categories SET he=?,en=?,sizing=? WHERE slug=?', he, en, c.sizing === 'socks' ? 'socks' : q.body.cloth ? 'cloth' : 'none', c.slug); return { ...list(), en } }));
  A.post('/cats/:slug/remove', w(q => { const c = has(q.params.slug); if (!c) bad(T('הקטגוריה לא נמצאה', 'Category not found')); const n = one('SELECT COUNT(*) n FROM products WHERE category=?', c.slug).n, to = String(q.body.to || ''); if (n && (to === c.slug || !has(to))) bad(T('צריך לבחור לאן להעביר את המוצרים', 'Choose where the products go')); tx(() => to && to !== c.slug && has(to) ? merge(c.slug, to) : run('DELETE FROM categories WHERE slug=?', c.slug)); return list() }));
}
