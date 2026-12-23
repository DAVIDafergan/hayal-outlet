// SMS sender. With no provider configured the store runs in test mode and shows the code on screen.
const E = process.env; export const smsReady = () => !!(E.TWILIO_SID && E.TWILIO_TOKEN && E.TWILIO_FROM);
export async function sms(phone, text) {
  if (!smsReady()) return false;
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${E.TWILIO_SID}/Messages.json`, { method: 'POST', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Basic ' + Buffer.from(E.TWILIO_SID + ':' + E.TWILIO_TOKEN).toString('base64') }, body: new URLSearchParams({ To: '+972' + phone.slice(1), From: E.TWILIO_FROM, Body: text }) });
  if (!r.ok) throw Error('sms ' + r.status); return true;
}
