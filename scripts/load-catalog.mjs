// Loads scripts/catalog.json through the admin area. Usage: ADMIN_PASSWORD=… node scripts/load-catalog.mjs <site> <images folder>
import fs from 'fs'; const [, , B, DIR] = process.argv; let ck = '';
const call = async (u, body, m = 'POST') => { const f = body instanceof FormData, r = await fetch(B + '/api' + u, { method: body ? m : 'GET', headers: { cookie: ck, ...(f || !body ? {} : { 'Content-Type': 'application/json' }) }, body: body && (f ? body : JSON.stringify(body)) }); if (!r.ok) throw Error(u + ' ' + r.status + ' ' + await r.text()); const c = r.headers.getSetCookie()[0]; if (c) ck = c.split(';')[0]; return r.json() };
await call('/admin/login', { password: process.env.ADMIN_PASSWORD }); const have = (await call('/admin/products')).products;
for (const p of [...JSON.parse(fs.readFileSync(new URL('catalog.json', import.meta.url)))].reverse()) {
  if (have.some(h => h.sku === p.sku)) { console.log('exists', p.sku); continue }
  const images = []; for (const i of p.img) { const [n, color] = i.split(':'), fd = new FormData(); fd.append('files', new Blob([fs.readFileSync(`${DIR}/${n}.jpg`)], { type: 'image/jpeg' }), n + '.jpg'); images.push({ url: (await call('/admin/upload', fd)).urls[0], color }) }
  const { img, ...d } = p; await call('/admin/products', { ...d, images, price: 0, list: null, stock: {}, active: true }); console.log('ok', p.sku);
}
