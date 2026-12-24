// Card payment through PayMe (the online clearing of Isracard 360 / "Isracard powered by PayMe").
// The seller key (starts with MPL) lives only in the PAYME_SELLER_KEY variable on Railway; PAYME_SANDBOX=true uses PayMe's test system.
// The customer pays on PayMe's own page. An order counts as paid only after we ask PayMe (get-sales) with our key:
// the callback and the return address are only reasons to ask, never proof.
const KEY = () => String(process.env.PAYME_SELLER_KEY || '').trim();
const BASE = () => (String(process.env.PAYME_SANDBOX || '') === 'true' ? 'https://sandbox.payme.io/api' : 'https://live.payme.io/api');
export const paymeReady = () => /^MPL[\w-]{6,}$/.test(KEY());

async function call(path, body) {
  const r = await fetch(BASE() + path, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ seller_payme_id: KEY(), ...body }), signal: AbortSignal.timeout(20000) });
  let j = null; try { j = await r.json() } catch { }
  return j || {};
}

// A PayMe page for one order. transaction_id carries our order number, so a sale can be matched only to its own order.
export async function startSale({ order, site, lang, buyer }) {
  const j = await call('/generate-sale', {
    sale_price: order.total, currency: 'ILS', product_name: `חייל אאוטלט – הזמנה ${order.num}`, transaction_id: order.num, installments: '1',
    sale_callback_url: `${site}/pay/payme/callback`, sale_return_url: `${site}/pay/return/${order.num}`,
    sale_name: buyer.name || undefined, sale_mobile: buyer.phone || undefined, language: lang === 'en' ? 'en' : 'he'
  });
  if (+j.status_code !== 0 || !j.sale_url) throw new Error(j.status_error_details || 'PayMe did not open a payment page');
  return { url: j.sale_url, id: String(j.payme_sale_id || '') };
}

// What PayMe says about this order's sale: 'paid' only when the sale is completed, for this order number and the full amount.
export async function checkSale({ order }) {
  if (!order.pay_ref) return { state: 'pending' };
  const j = await call('/get-sales', { sale_payme_id: order.pay_ref });
  const x = (j.items || [])[0]; if (!x) return { state: 'pending' };
  if (String(x.transaction_id || '') !== order.num) return { state: 'pending', note: 'transaction id does not match' };
  const st = String(x.sale_status || '').toLowerCase();
  if (['completed', 'captured'].includes(st)) return +x.sale_price === order.total ? { state: 'paid' } : { state: 'pending', note: `amount ${x.sale_price} != ${order.total}` };
  if (['failed', 'declined', 'cancelled', 'canceled', 'refunded'].includes(st)) return { state: 'failed', note: st };
  return { state: 'pending', note: st };
}
