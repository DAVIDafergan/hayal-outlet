// R Bagel site: serves the page and media, and sends each order to the manager by email.
// Email goes through Resend when RESEND_API_KEY is set, otherwise through FormSubmit (no key; the
// first order sends ORDER_EMAIL a one-time confirmation link). Orders are also kept in DATA_DIR/orders.jsonl.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const PORT = process.env.PORT || 3000, TO = process.env.ORDER_EMAIL || '', DATA = process.env.DATA_DIR || '';
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const PUBLIC = ['og.jpg', 'favicon.png', 'apple-touch-icon.png', 'icon.png', ...fs.readdirSync(path.join(__dirname, 'media')).map(f => 'media/' + f)];
const FLAVORS = { plain: 'קלאסי', sesame: 'שומשום', every: 'הכול', poppy: 'פרג', grain: 'דגנים', onion: 'בצל' };
const DELIVERY = { raanana: { fee: 25, he: 'משלוח ברעננה' }, out: { fee: 35, he: 'משלוח מחוץ לרעננה' }, pickup: { fee: 0, he: 'איסוף עצמי (סמטת החשמונאים 5, רעננה)' } };
const BOX = 100, hits = new Map();
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function mail(o, site) {
  const rows = [['מספר הזמנה', o.id], ['מארזים', `${o.boxes} (${o.boxes * 10} בייגל + ${o.boxes} גבינה)`], ['טעמים', o.flavorsText],
    ['משלוח', DELIVERY[o.delivery].he + (o.fee ? ` · ₪${o.fee}` : '')], ['סה"כ לתשלום', `₪${o.total}`],
    ['שם', o.name], ['טלפון', o.phone], ['כתובת', o.delivery === 'pickup' ? 'איסוף עצמי' : [o.addr, o.city].filter(Boolean).join(', ')],
    ['יום מועדף', o.day ? o.day.split('-').reverse().join('.') : '-'], ['הערות', o.notes || '-']];
  const subject = `הזמנה חדשה ${o.id}: ${o.boxes} ${o.boxes === 1 ? 'מארז' : 'מארזים'} · ${o.name} · ₪${o.total}`;
  if (process.env.RESEND_API_KEY) {
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px"><h2>הזמנה חדשה מהאתר</h2><table cellpadding="6">${rows.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${esc(String(v))}</td></tr>`).join('')}</table></div>`;
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM || 'R Bagel <onboarding@resend.dev>', to: [TO], subject, html }) });
    if (!r.ok) throw new Error('resend ' + r.status);
    return;
  }
  const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(TO)}`, { method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', origin: site, referer: site + '/' },
    body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...Object.fromEntries(rows) }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || String(j.success) === 'false') throw new Error('formsubmit ' + r.status + ' ' + (j.message || ''));
}

function serveFile(req, res, rel) {
  const file = path.join(__dirname, rel), size = fs.statSync(file).size, type = TYPES[path.extname(file)] || 'application/octet-stream';
  const base = { 'content-type': type, 'cache-control': 'public, max-age=86400', 'accept-ranges': 'bytes' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m) { // iPhones only play video when it can be fetched in pieces
    let start = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]), end = m[1] !== '' && m[2] !== '' ? Number(m[2]) : size - 1;
    if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end() }
    end = Math.min(end, size - 1);
    res.writeHead(206, { ...base, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
    return req.method === 'HEAD' ? res.end() : fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...base, 'content-length': size });
  req.method === 'HEAD' ? res.end() : fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const send = (code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'x-content-type-options': 'nosniff' }); res.end(body) };
  const url = req.url.split('?')[0];
  if (req.method === 'POST' && url === '/api/order') {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), now = Date.now();
    const h = (hits.get(ip) || []).filter(t => now - t < 3600e3); if (h.length >= 8) return send(429, '{"ok":false,"error":"too many"}'); h.push(now); hits.set(ip, h);
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 8000) return send(413, '{"ok":false}') }
    let b; try { b = JSON.parse(raw) } catch { return send(400, '{"ok":false}') }
    const boxes = Math.max(1, Math.min(20, parseInt(b.boxes) || 1)), delivery = DELIVERY[b.delivery] ? b.delivery : '';
    const flavors = {}; let sum = 0;
    for (const k of Object.keys(FLAVORS)) { const n = Math.max(0, Math.min(200, parseInt(b.flavors?.[k]) || 0)); if (n) { flavors[k] = n; sum += n } }
    const o = { id: 'R' + crypto.randomInt(1000, 9999) + String(now).slice(-2), at: new Date().toISOString(), name: clean(b.name, 80), phone: clean(b.phone, 30),
      boxes, flavors, flavorsText: Object.entries(flavors).map(([k, n]) => `${FLAVORS[k]} ×${n}`).join(', '), delivery,
      city: delivery === 'out' ? clean(b.city, 40) : delivery === 'raanana' ? 'רעננה' : '', addr: delivery === 'pickup' ? '' : clean(b.addr, 120),
      day: /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : '', notes: clean(b.notes, 500) };
    if (o.name.length < 2 || o.phone.replace(/\D/g, '').length < 9) return send(400, '{"ok":false,"error":"name/phone"}');
    if (!delivery) return send(400, '{"ok":false,"error":"delivery"}');
    if (sum !== boxes * 10) return send(400, '{"ok":false,"error":"flavors"}');
    if (delivery !== 'pickup' && !o.addr) return send(400, '{"ok":false,"error":"address"}');
    if (delivery === 'out' && !o.city) return send(400, '{"ok":false,"error":"city"}');
    o.fee = DELIVERY[delivery].fee; o.total = boxes * BOX + o.fee;
    if (DATA) try { fs.appendFileSync(path.join(DATA, 'orders.jsonl'), JSON.stringify(o) + '\n') } catch (e) { console.error('save', e.message) }
    if (!TO) { console.error('ORDER_EMAIL not set', o.id); return send(503, '{"ok":false,"error":"not set"}') }
    try { await mail(o, `https://${req.headers.host}`); console.log('order', o.id, 'sent'); send(200, JSON.stringify({ ok: true, id: o.id, total: o.total })) }
    catch (e) { console.error('mail', o.id, e.message); send(502, '{"ok":false,"error":"mail"}') }
    return;
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && url === '/') {
    // link previews (WhatsApp etc.) need absolute addresses: use the address the site was reached at
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').replace(/[^a-z0-9.:-]/gi, '');
    return send(200, page.replaceAll('__ORIGIN__', 'https://' + host), 'text/html; charset=utf-8');
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && PUBLIC.includes(url.slice(1))) return serveFile(req, res, url.slice(1));
  if (url === '/health') return send(200, '{"ok":true}');
  send(404, 'Not found', 'text/plain');
}).listen(PORT, () => console.log('R Bagel on', PORT));
