// Products shipped with an update. Each file is added once; existing SKUs are never touched, and a product removed later does not come back.
import fs from 'fs'; import path from 'path'; import { db, one, run, tx, syncStock } from './db.js'; import { saveImage } from './importer.js';
const DIR = path.resolve('server/additions');
export async function addNew() {
  db.exec('CREATE TABLE IF NOT EXISTS additions(sku TEXT PRIMARY KEY, at INTEGER)');
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json')).sort()) for (const p of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).reverse()) try {
    if (one('SELECT 1 x FROM additions WHERE sku=?', p.sku) || one('SELECT 1 x FROM products WHERE sku=?', p.sku)) continue;
    const images = []; for (const n of p.img) images.push({ url: await saveImage(fs.readFileSync(path.join(DIR, n + '.jpg'))) });
    const cs = p.colors.length ? p.colors : ['-'], sz = p.sizes.length ? p.sizes : ['-'];
    tx(() => { const id = run('INSERT INTO products(sku,he,en,desc_he,desc_en,fabric_he,fabric_en,care,category,garment,price,list_price,colors,sizes,images,pack,featured,refresh_days,active,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,0,NULL,?,?,?,?,?,?,1,?)', p.sku, p.he, p.en, p.desc_he, p.desc_en, p.fabric_he, p.fabric_en, JSON.stringify(p.care), p.category, p.garment, JSON.stringify(cs), JSON.stringify(sz), JSON.stringify(images), p.pack, p.featured ? 1 : 0, p.refresh_days, Date.now()).lastInsertRowid; syncStock(id, Object.fromEntries(cs.flatMap(c => sz.map(s => [c + '|' + s, 0]))), 'edit'); run('INSERT INTO additions VALUES(?,?)', p.sku, Date.now()) }); console.log('added', p.sku);
  } catch (e) { console.error('addition', p.sku, e.message) }
}
