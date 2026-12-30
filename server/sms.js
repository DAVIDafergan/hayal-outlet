// SMS through the owner's meserGO account (XML API 6.1). User name and API token are typed in the admin and stored encrypted. Until they are confirmed with a real code, the store runs in test mode and shows login codes on screen.
import { secret } from './secrets.js'; import { T } from './lang.js';
const URL_ = process.env.SMS_URL || 'https://api.mesergo.co.il/SendMessageXml.ashx', x = s => String(s).replace(/[<>&'"]/g, c => `&#${c.charCodeAt(0)};`);
export const smsReady = () => secret('sms_on') === '1' && !!secret('sms_key') && !!secret('sms_user');
// Why meserGO refused, in words the owner can act on.
export const smsWhy = c => ({ '-2': T('שם המשתמש או הטוקן לא נכונים', 'Wrong user name or token'), '-26': T('שם המשתמש או הטוקן לא נכונים', 'Wrong user name or token'), '-13': T('נגמרה היתרה בחשבון', 'The account is out of credit'), '-14': T('נגמרה היתרה בחשבון', 'The account is out of credit'), '-15': T('נגמרה היתרה בחשבון', 'The account is out of credit'), '-21': T('שם השולח לא תקין', 'The sender name is not valid'), '-90': T('שם השולח לא מאושר אצלם', 'The sender name is not approved there'), '-94': T('שם השולח לא מאושר אצלם', 'The sender name is not approved there'), '-22': T('המשתמש חסום אצלם', 'The user is blocked there') })[c] || (c ? T(`הם החזירו שגיאה מספר ${c}`, `They returned error ${c}`) : T('אין תשובה תקינה מהם. כדאי לנסות שוב בעוד דקה', 'No valid answer from them. Try again in a minute'));
export async function smsWith({ user, key, from }, phone, text) {
  // Their guide says MesergoXML and <Mesergo>, but the live service refuses that as illegal XML and accepts only these names (checked 2026-12-30).
  const xml = `<Inforu><User><Username>${x(user)}</Username><ApiToken>${x(key)}</ApiToken></User><Content Type="sms"><Message>${x(text)}</Message></Content><Recipients><PhoneNumber>${x(phone)}</PhoneNumber></Recipients><Settings><Sender>${x(from)}</Sender></Settings></Inforu>`;
  const r = await fetch(URL_, { method: 'POST', signal: AbortSignal.timeout(12000), body: new URLSearchParams({ InforuXML: xml }) }), raw = await r.text(), code = raw.match(/<Status>\s*(-?\d+)\s*<\/Status>/i)?.[1];
  if (!r.ok || code !== '1') throw Object.assign(Error(`sms http ${r.status} status ${code || 'none'}`), { code });
}
export async function sms(phone, text) { if (!smsReady()) return false; await smsWith({ user: secret('sms_user'), key: secret('sms_key'), from: secret('sms_from') }, phone, text); return true }
