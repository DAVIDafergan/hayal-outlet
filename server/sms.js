// SMS through the owner's Global SMS account (globalsms.co.il). The key is typed in the admin and stored encrypted. Until it is confirmed with a real code, the store runs in test mode and shows login codes on screen.
import { secret } from './secrets.js';
const URL_ = process.env.SMS_URL || 'https://api.globalsms.co.il/v1/send-sms';
export const smsReady = () => secret('sms_on') === '1' && !!secret('sms_key');
export async function smsWith(key, sender, phone, text) {
  const r = await fetch(URL_, { method: 'POST', signal: AbortSignal.timeout(12000), headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ apiKey: key, sender, recipients: phone, message: text }) });
  const raw = (await r.text()).slice(0, 400).split(key).join('***'); let j = {}; try { j = JSON.parse(raw) } catch { }
  // Their public page does not list the error format, so anything that says it failed counts as a failure.
  if (!r.ok || !j || j.success === false || j.ok === false || j.error || j.errors?.length || /^(error|fail)/i.test(String(j.status || ''))) throw Error(`sms ${r.status} ${raw}`);
  return raw;
}
export async function sms(phone, text) { if (!smsReady()) return false; await smsWith(secret('sms_key'), secret('sms_from'), phone, text); return true }
