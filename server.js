// R Bagel site: serves the page and sends each order to the manager by email.
// Email goes through Resend when RESEND_API_KEY is set, otherwise through FormSubmit (no key; the
// first order sends ORDER_EMAIL a one-time confirmation link). Orders are also kept in DATA_DIR/orders.jsonl.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const PORT = process.env.PORT || 3000, TO = process.env.ORDER_EMAIL || '', DATA = process.env.DATA_DIR || '';
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const files = { '/og.jpg': 'image/jpeg', '/favicon.png': 'image/png', '/apple-touch-icon.png': 'image/png', '/icon.png': 'image/png' };
const cache = Object.fromEntries(Object.keys(files).map(f => [f, fs.readFileSync(path.join(__dirname, f.slice(1)))]));
const hits = new Map();
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function mail(o, site) {
  const rows = [['מספר הזמנה', o.id], ['מארזים', `${o.boxes} (${o.boxes * 10} בייגל + ${o.boxes} גבינה)`], ['סה"כ', `₪${o.boxes * 100}`], ['טעמים', o.mix],
    ['שם', o.name], ['טלפון', o.phone], ['כתובת', [o.addr, o.city].filter(Boolean).join(', ')], ['יום משלוח', o.day || '-'], ['הערות', o.notes || '-']];
  const subject = `הזמנה חדשה ${o.id}: ${o.boxes} ${o.boxes === 1 ? 'מארז' : 'מארזים'} · ${o.name}`;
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

http.createServer(async (req, res) => {
  const send = (code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'x-content-type-options': 'nosniff' }); res.end(body) };
  if (req.method === 'POST' && req.url === '/api/order') {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), now = Date.now();
    const h = (hits.get(ip) || []).filter(t => now - t < 3600e3); if (h.length >= 8) return send(429, '{"ok":false,"error":"too many"}'); h.push(now); hits.set(ip, h);
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 8000) return send(413, '{"ok":false}') }
    let b; try { b = JSON.parse(raw) } catch { return send(400, '{"ok":false}') }
    const o = { id: 'R' + crypto.randomInt(1000, 9999) + String(now).slice(-2), at: new Date().toISOString(), name: clean(b.name, 80), phone: clean(b.phone, 30), city: clean(b.city, 40), addr: clean(b.addr, 120),
      boxes: Math.max(1, Math.min(20, parseInt(b.boxes) || 1)), day: /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : '', mix: clean(b.mix, 60), notes: clean(b.notes, 500) };
    if (o.name.length < 2 || o.phone.replace(/\D/g, '').length < 9) return send(400, '{"ok":false,"error":"name/phone"}');
    if (DATA) try { fs.appendFileSync(path.join(DATA, 'orders.jsonl'), JSON.stringify(o) + '\n') } catch (e) { console.error('save', e.message) }
    if (!TO) { console.error('ORDER_EMAIL not set', o.id); return send(503, '{"ok":false,"error":"not set"}') }
    try { await mail(o, `https://${req.headers.host}`); console.log('order', o.id, 'sent'); send(200, JSON.stringify({ ok: true, id: o.id })) }
    catch (e) { console.error('mail', o.id, e.message); send(502, '{"ok":false,"error":"mail"}') }
    return;
  }
  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
    // link previews (WhatsApp etc.) need absolute addresses: use the address the site was reached at
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').replace(/[^a-z0-9.:-]/gi, '');
    return send(200, page.replaceAll('__ORIGIN__', 'https://' + host), 'text/html; charset=utf-8');
  }
  const u = req.url.split('?')[0];
  if (req.method === 'GET' && cache[u]) { res.writeHead(200, { 'content-type': files[u], 'cache-control': 'public, max-age=86400' }); return res.end(cache[u]) }
  if (req.method === 'GET' && req.url === '/health') return send(200, '{"ok":true}');
  send(404, 'Not found', 'text/plain');
}).listen(PORT, () => console.log('R Bagel on', PORT));
