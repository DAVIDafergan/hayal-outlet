// Card payment through PayMe (the online clearing of Isracard 360 / "Isracard powered by PayMe").
// The seller key (starts with MPL) comes from the PAYME_SELLER_KEY variable on Railway, or is typed in the admin and stored encrypted. Test mode uses PayMe's sandbox.
// The customer pays on PayMe's own page. An order counts as paid only after we ask PayMe (get-sales) with our key:
// the callback and the return address are only reasons to ask, never proof.
import { secret } from './secrets.js';
const KEY = () => String(process.env.PAYME_SELLER_KEY || secret('payme_key')).trim();
export const paymeTest = () => (process.env.PAYME_SELLER_KEY ? String(process.env.PAYME_SANDBOX || '') : secret('payme_test')) === 'true';
const BASE = () => process.env.PAYME_URL || (paymeTest() ? 'https://sandbox.payme.io/api' : 'https://live.payme.io/api');
export const paymeReady = () => /^MPL[\w-]{6,}$/.test(KEY());

async function call(path, body) {
  const r = await fetch(BASE() + path, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ seller_payme_id: KEY(), ...body }), signal: AbortSignal.timeout(20000) });
  let j = null; try { j = await r.json() } catch { }
  return j || {};
}

// A PayMe page for one order. transaction_id carries our order number, so a sale can be matched only to its own order.
export async function startSale({ order, site, lang, buyer, how }) {
  // Card and Bit open a page of their own. A phone wallet may not work in the buyer's browser, so it opens on the page that also offers the rest.
  const type = { card: 'credit-card', bit: 'bit' }[how] || 'multi';
  const j = await call('/generate-sale', {
    sale_price: order.total, currency: 'ILS', product_name: `חייל אאוטלט – הזמנה ${order.num}`, transaction_id: order.num, installments: '1', sale_payment_method: type,
    sale_callback_url: `${site}/pay/payme/callback`, sale_return_url: `${site}/pay/return/${order.num}`,
    sale_name: buyer.name || undefined, sale_mobile: buyer.phone || undefined, sale_email: buyer.email || undefined, language: lang === 'en' ? 'en' : 'he'
  });
  if (+j.status_code !== 0 && type !== 'multi') return { ...await startSale({ order, site, lang, buyer }), off: +j.status_error_code === 720 ? how : '' };
  if (+j.status_code !== 0 || !j.sale_url) throw new Error(j.status_error_details || 'PayMe did not open a payment page');
  return { url: j.sale_url, id: String(j.payme_sale_id || '') };
}

// What PayMe says about this order's sale: 'paid' only when the sale is completed, for this order number and the full amount.
export async function checkSale({ order, ref = order.pay_ref }) {
  if (!ref) return { state: 'pending' };
  const j = await call('/get-sales', { sale_payme_id: ref });
  const x = (j.items || [])[0]; if (!x) return { state: 'pending' };
  if (String(x.transaction_id || '') !== order.num) return { state: 'pending', note: 'transaction id does not match' };
  const st = String(x.sale_status || '').toLowerCase();
  if (['completed', 'captured'].includes(st)) return +x.sale_price === order.total ? { state: 'paid' } : { state: 'pending', note: `amount ${x.sale_price} != ${order.total}` };
  if (['failed', 'declined', 'cancelled', 'canceled', 'refunded'].includes(st)) return { state: 'failed', note: st };
  return { state: 'pending', note: st };
}

// Which methods are switched on for this seller in Isracard 360? PayMe refuses a sale of a method that is off (error 720), so asking costs nothing until it is on.
// The sale opened by a positive answer is never shown to anyone and expires within a minute.
export const WAYS = { bit: 'bit', gpay: 'google-pay', apple: 'apple-pay' };
export async function wayOn(way, site) {
  const j = await call('/generate-sale', { sale_price: 500, currency: 'ILS', product_name: 'בדיקת אמצעי תשלום', transaction_id: 'WAYCHECK', installments: '1', sale_payment_method: WAYS[way], sale_expiry_seconds: 60, sale_callback_url: `${site}/pay/payme/callback` });
  return { on: +j.status_code === 0 && !!j.sale_url, code: j.status_error_code ?? null, why: j.status_error_details || '' };
}
