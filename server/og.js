// Share pictures: link previews (1200x630) and status images (1080x1920). Text is drawn as outlines, so no fonts are needed on the server.
import opentype from 'opentype.js'; import sharp from 'sharp'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { DATA, UPLOADS } from './db.js';
const DIR = path.join(DATA, 'og'); fs.mkdirSync(DIR, { recursive: true });
const F = (n, w) => ['hebrew', 'latin'].map(s => { const b = fs.readFileSync(path.resolve(`node_modules/@fontsource/${n}/files/${n}-${s}-${w}-normal.woff`)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) });
const DISP = F('karantina', 700), TXT = F('ibm-plex-sans-hebrew', 600);
const glyph = (fs2, ch) => { for (const f of fs2) if (f.charToGlyphIndex(ch) > 0) return [f, f.charToGlyph(ch)]; return [fs2[1], fs2[1].charToGlyph(ch)] };
const adv = (fs2, ch, s) => { const [f, g] = glyph(fs2, ch); return (g.advanceWidth || 0) * s / f.unitsPerEm }, width = (fs2, t, s) => [...t.replace(/\u00a0/g, ' ')].reduce((a, c) => a + adv(fs2, c, s), 0);
const HE = /[\u0590-\u05ff]/, MIR = { '(': ')', ')': '(' };
// Visual order for one line with a right-to-left base: Hebrew words reversed, runs of Latin words kept as they are.
const visual = line => { line = line.replace(/\u00a0/g, ' '); const runs = []; for (const w of line.split(' ')) { const he = HE.test(w); const l = runs.at(-1); if (l && !he && !l.he) l.t += ' ' + w; else runs.push({ he, t: w }) } return runs.reverse().map(r => { if (!r.he) return r.t.replace(/^(.*?)([.,:!]+)$/, '$2$1'); return [...r.t].reverse().map(c => MIR[c] || c).join('').replace(/[A-Za-z0-9₪]+/g, m => [...m].reverse().join('')) }).join(' ') };
const draw = (fs2, text, right, y, s, fill) => { const t = visual(text); let x = right - width(fs2, t, s), d = ''; for (const c of t) { const [f, g] = glyph(fs2, c); d += g.getPath(x, y, s).toPathData(1); x += adv(fs2, c, s) } return `<path d="${d}" fill="${fill}"/>` };
const wrap = (fs2, text, s, max, lines) => { const out = []; let l = ''; for (const w of text.replace(/([A-Za-z]+) (?=[A-Za-z]+)/g, (m, a, i, t) => a.length < 4 ? a + '\u00a0' : m).split(/ +/)) { const n = l ? l + ' ' + w : w; if (width(fs2, n, s) > max && l) { out.push(l); l = w } else l = n } out.push(l); if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/\s?\S*$/, '…') } return out };
const fit = (fs2, text, max, lines, from, to) => { let s = from; for (; s > to; s -= 4) { const w = wrap(fs2, text, s, max, 9); if (w.length <= lines && w.every(l => width(fs2, l, s) <= max)) break } return [s, wrap(fs2, text, s, max, lines)] };
const LOGO = s => fs.readFileSync(path.resolve('public/icon.svg'), 'utf8').replace('<svg ', `<svg width="${s}" height="${s}" `);
const local = u => u?.startsWith('/uploads/') ? path.join(UPLOADS, path.basename(u)) : u ? path.resolve('public' + path.posix.normalize(u)) : null;
const shekel = a => '₪' + (a % 100 ? (a / 100).toFixed(2) : a / 100);
export const version = p => crypto.createHash('sha1').update(['v2', p.he, p.price, p.list_price, p.images, p.sizes].join('|')).digest('hex').slice(0, 10);
async function cached(key, make) { const f = path.join(DIR, key + '.jpg'); if (!fs.existsSync(f)) { const b = await make(); fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f) } return f }
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
const facts = p => { const z = JSON.parse(p.sizes || '[]').filter(s => s !== '-'); return z.length && p.opt ? `${p.opt}: ${z.slice(0, 4).join(', ')}` : z.length ? (z.length > 1 ? 'מידות ' : 'מידה ') + (z.length > 3 ? `${z[0]}-${z.at(-1)}` : z.join(' ')) : '' };
const photo = async (p, w, h) => { const im = JSON.parse(p.images || '[]')[0], f = local(im?.url); return f && fs.existsSync(f) ? sharp(f).resize(w, h, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } }).png().toBuffer() : null };
export const card = p => cached(`p${p.id}-${version(p)}`, async () => {
  const W = 1200, H = 630, R = 1140, max = 560, [s, lines] = fit(DISP, p.he, max, 3, 108, 64), lh = s * .92; let y = 92 + s * .72, b = `<rect width="${W}" height="${H}" fill="#b3224a"/><rect width="520" height="${H}" fill="#fff"/>`;
  for (const l of lines) { b += draw(DISP, l, R, y, s, '#fff'); y += lh } const z = facts(p); if (z) b += draw(TXT, z, R, y + 4, 32, '#ffd9e3');
  const pr = p.price ? shekel(p.price) : 'המחיר בקרוב', ps = p.price ? 76 : 40, pw = width(TXT, pr, ps) + 56, off = p.price && p.list_price > p.price ? Math.round((1 - p.price / p.list_price) * 100) : 0;
  b += `<rect x="${R - pw}" y="446" width="${pw}" height="116" rx="16" fill="#fff"/>` + draw(TXT, pr, R - 28, 446 + 58 + ps * .35, ps, '#8f1839');
  if (off) { const old = shekel(p.list_price), ow = width(TXT, old, 38), ox = R - pw - 26; b += draw(TXT, old, ox, 494, 38, '#ffd9e3') + `<rect x="${ox - ow - 4}" y="480" width="${ow + 8}" height="4" fill="#ffd9e3"/>` + draw(TXT, `${off}% הנחה`, ox, 548, 36, '#fff') }
  const layers = [{ input: Buffer.from(LOGO(96)), left: 546, top: 508 }], ph = await photo(p, 440, 540); if (ph) layers.unshift({ input: ph, left: 40, top: 45 });
  return sharp(svg(W, H, b)).composite(layers).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
});
export const story = p => cached(`s${p.id}-${version(p)}`, async () => {
  const W = 1080, H = 1920, R = 1000, [s, lines] = fit(DISP, p.he, 920, 3, 156, 96); let y = 1290 + s * .3, b = `<rect width="${W}" height="${H}" fill="#b3224a"/><rect x="60" y="230" width="960" height="940" rx="28" fill="#fff"/>` + draw(DISP, 'חייל אאוטלט', 890, 158, 92, '#fff');
  for (const l of lines) { b += draw(DISP, l, R, y, s, '#fff'); y += s * .92 } const z = facts(p); if (z) b += draw(TXT, z, R, y + 14, 46, '#ffd9e3');
  const pr = p.price ? shekel(p.price) : 'המחיר בקרוב', ps = p.price ? 116 : 62, pw = width(TXT, pr, ps) + 88; b += `<rect x="${R - pw}" y="1690" width="${pw}" height="166" rx="24" fill="#fff"/>` + draw(TXT, pr, R - 44, 1773 + ps * .35, ps, '#8f1839');
  if (p.price && p.list_price > p.price) { const old = shekel(p.list_price), ow = width(TXT, old, 58), ox = R - pw - 36; b += draw(TXT, old, ox, 1794, 58, '#ffd9e3') + `<rect x="${ox - ow - 6}" y="1771" width="${ow + 12}" height="6" fill="#ffd9e3"/>` }
  const layers = [{ input: Buffer.from(LOGO(108)), left: 910, top: 70 }], ph = await photo(p, 880, 860); if (ph) layers.unshift({ input: ph, left: 100, top: 270 });
  return sharp(svg(W, H, b)).composite(layers).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
});
export const banner = (key, title, sub) => cached('b-' + crypto.createHash('sha1').update('2' + key + title + sub).digest('hex').slice(0, 12), async () => {
  const [s, lines] = fit(DISP, title, 600, 3, 132, 72); let y = 110 + s * .72, b = `<rect width="1200" height="630" fill="#b3224a"/>`; for (const l of lines) { b += draw(DISP, l, 1140, y, s, '#fff'); y += s * .92 } for (const l of wrap(TXT, sub, 32, 580, 3)) { b += draw(TXT, l, 1140, y + 6, 32, '#ffe3ea'); y += 44 }
  const bag = await sharp(path.resolve('public/img/hero-bag.webp')).resize(520, 630, { fit: 'cover', position: 'centre' }).toBuffer(); return sharp(svg(1200, 630, b)).composite([{ input: bag, left: 0, top: 0 }, { input: Buffer.from(LOGO(104)), left: 546, top: 496 }]).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
});
// The text tools, for the shipping label.
export { draw, width, wrap, visual, TXT, DISP, LOGO };
