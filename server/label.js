// The shipping label an outside seller sticks on the parcel: 10 x 15 cm, black on white, ready for a label printer or an office printer.
// Drawn as outlines (no fonts needed on the server), rasterised at 300 dpi and wrapped in a one-page PDF.
import sharp from 'sharp'; import zlib from 'zlib'; import QRCode from 'qrcode';
import { one, all, J, COLORS, settings } from './db.js'; import { draw, width, wrap, TXT, DISP } from './og.js';

const W = 1181, H = 1772, R = W - 56, L = 56, PW = 283.46, PH = 425.2;   // pixels at 300 dpi, and the page in PDF points
const day = t => new Date(t).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'numeric' });
const date = t => new Date(t).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', year: 'numeric' });
const fitLine = (f, t, max, from, to) => { let s = from; while (s > to && width(f, t, s) > max) s -= 2; return s };

// An order with items of ours and of another seller is gathered in the main warehouse and leaves as one parcel, so the seller brings their part there.
export const mixed = o => { if (!(o.id > 0)) return false; const v = all('SELECT DISTINCT COALESCE(seller_id,0) s FROM order_items WHERE order_id=?', o.id).map(x => x.s); return v.includes(0) && v.length > 1 };
// Everything the courier and the seller need about one order, limited to this seller's items.
export function shipFacts(o, sellerId) {
  const s = settings(), base = o.base_id && one('SELECT * FROM bases WHERE id=?', o.base_id), area = o.area_id && one('SELECT * FROM areas WHERE id=?', o.area_id), unit = o.unit_id && one('SELECT name FROM units WHERE id=?', o.unit_id), ad = J(o.address, {});
  const v = one('SELECT business,contact,phone FROM sellers WHERE id=?', sellerId) || { business: o.from || 'חייל אאוטלט' };
  const items = o.items || all('SELECT he,en,color,size,qty,price,sku,img FROM order_items WHERE order_id=? AND seller_id=?', o.id, sellerId);   // o.items: a sample order
  const how = base ? 'לבסיס' : o.method === 'home' ? 'משלוח לכתובת' : 'איסוף עצמי מהמחסן';
  const dest = base ? base.he : o.method === 'home' ? [ad.street, ad.more, ad.city].filter(Boolean).join(', ') : s.pickup_he || ad.pick_he || 'המחסן של חייל אאוטלט';
  const hub = !!o.hub || (sellerId ? mixed(o) : false);
  const opt = i => [i.color !== '-' && (COLORS[i.color]?.[0] || i.color), i.size !== '-' && i.size].filter(Boolean).join(', ');
  if (hub) return { hub: true, cust: o.name || '', num: o.num, at: o.created_at, name: 'חייל אאוטלט, המחסן הראשי', phone: s.pickup_phone || s.phone || '', how: 'להביא למחסן', dest: s.pickup_he || 'המחסן של חייל אאוטלט', area: '', unit: '', eta: null, notes: o.name ? 'שייך להזמנה של ' + o.name : '', seller: v, items: items.map(i => ({ ...i, opt: opt(i) })), n: items.reduce((a, i) => a + i.qty, 0), sales: items.reduce((a, i) => a + i.price * i.qty, 0) };
  return { num: o.num, at: o.created_at, name: o.name, phone: o.phone, how, dest, area: area?.he || '', unit: unit?.name || '', eta: o.eta && o.method !== 'pickup' ? o.eta : null, notes: o.notes || '', seller: v, items: items.map(i => ({ ...i, opt: opt(i) })), n: items.reduce((a, i) => a + i.qty, 0), sales: items.reduce((a, i) => a + i.price * i.qty, 0) };
}

function qr(text, x, y, size) {
  const m = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules, n = m.size, c = size / (n + 2); let d = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m.get(r, k)) d += `M${(x + (k + 1) * c).toFixed(1)} ${(y + (r + 1) * c).toFixed(1)}h${c.toFixed(1)}v${c.toFixed(1)}h-${c.toFixed(1)}z`;
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/>`;
}

async function png(f) {
  let b = `<rect width="${W}" height="${H}" fill="#fff"/><rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="#000" stroke-width="6"/>`;
  // top: who sends it and the order number
  b += `<rect x="14" y="14" width="${W - 28}" height="188" fill="#000"/>` + draw(DISP, 'חייל אאוטלט', R, 112, 96, '#fff') + draw(TXT, 'הזמנה ' + f.num, R, 178, 50, '#fff');
  b += draw(TXT, date(f.at), L + width(TXT, date(f.at), 40), 178, 40, '#fff');
  // to
  let y = 262; b += draw(TXT, 'אל:', R, y, 40, '#444'); y += 96;
  const ns = fitLine(TXT, f.name || '', R - L, 92, 56); b += draw(TXT, f.name || '', R, y, ns, '#000'); y += 84;
  b += draw(TXT, f.phone || '', R, y, 66, '#000'); y += 46;
  // where: the part the courier reads first
  const box = y + 20, dl = wrap(TXT, f.dest, 76, R - L - 40, 2), boxH = 70 + dl.length * 88 + (f.eta ? 58 : 0) + 24;
  b += `<rect x="${L - 10}" y="${box}" width="${R - L + 20}" height="${boxH}" fill="none" stroke="#000" stroke-width="8" rx="14"/>`;
  y = box + 62; b += draw(TXT, f.how, R - 20, y, 46, '#000'); for (const l of dl) { y += 88; b += draw(TXT, l, R - 20, y, 76, '#000') }
  if (f.eta) { y += 58; b += draw(TXT, 'להגיע עד: ' + day(f.eta), R - 20, y, 42, '#000') }
  y = box + boxH + 64;
  if (f.unit) { b += draw(TXT, 'יחידה: ' + f.unit, R, y, 42, '#000'); y += 58 }
  if (f.notes) { for (const l of wrap(TXT, 'הערה: ' + f.notes, 38, R - L, 2)) { b += draw(TXT, l, R, y, 38, '#000'); y += 50 } }
  // what is inside
  y += 14; b += `<rect x="${L}" y="${y - 40}" width="${R - L}" height="4" fill="#000"/>`; y += 30;
  b += draw(TXT, `בחבילה: ${f.n} ${f.n === 1 ? 'פריט' : 'פריטים'}`, R, y, 46, '#000'); y += 56;
  const shown = f.items.slice(0, 4); for (const i of shown) { const t = `${i.he}${i.opt ? ' · ' + i.opt : ''}`; b += draw(TXT, wrap(TXT, t, 34, R - L - 150, 1)[0], R, y, 34, '#222') + draw(TXT, '× ' + i.qty, L + width(TXT, '× ' + i.qty, 38), y, 38, '#000'); y += 48 } if (f.items.length > shown.length) b += draw(TXT, `ועוד ${f.items.length - shown.length} סוגים`, R, y, 34, '#222');
  // from, and the code to scan
  const fy = H - 300; b += `<rect x="${L}" y="${fy - 36}" width="${R - L}" height="4" fill="#000"/>`;
  b += draw(TXT, 'מאת:', R, fy + 20, 38, '#444') + draw(TXT, f.seller.business || '', R, fy + 82, 56, '#000');
  if (f.seller.phone) b += draw(TXT, f.seller.phone, R, fy + 146, 44, '#000');
  b += draw(TXT, 'נשלח דרך חייל אאוטלט', R, fy + 206, 34, '#444');
  b += qr(f.num, L, fy - 14, 250) + draw(TXT, f.num, L + 125 + width(TXT, f.num, 34) / 2, fy + 262, 34, '#000');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`)).flatten({ background: '#fff' }).greyscale();
}

// One page, the picture filling it.
function pdf(raw, w, h) {
  const img = zlib.deflateSync(raw, { level: 9 }), parts = [], off = []; let len = 0;
  const add = x => { const b = Buffer.isBuffer(x) ? x : Buffer.from(x, 'latin1'); parts.push(b); len += b.length };
  const obj = (n, body, stream) => { off[n] = len; add(`${n} 0 obj\n${body}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n') } add('endobj\n') };
  const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${img.length} >>`, img);
  obj(5, `<< /Length ${content.length} >>`, Buffer.from(content, 'latin1'));
  const x = len; add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(off[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return Buffer.concat(parts);
}

export async function labelPdf(o, sellerId) { const { data, info } = await (await png(shipFacts(o, sellerId))).raw().toBuffer({ resolveWithObject: true }); return pdf(data, info.width, info.height) }
export async function labelPng(o, sellerId) { return (await png(shipFacts(o, sellerId))).png().toBuffer() }
