// Keys typed in the admin (payments, email). Stored encrypted, never sent back to the browser. A Railway variable wins over a stored key.
import crypto from 'crypto'; import { db, one, run, SECRET } from './db.js';
db.exec('CREATE TABLE IF NOT EXISTS secrets(k TEXT PRIMARY KEY, v TEXT NOT NULL)');
const key = crypto.createHash('sha256').update('secrets:' + SECRET).digest();
export const setSecret = (k, v) => { if (!v) return void run('DELETE FROM secrets WHERE k=?', k); const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), d = Buffer.concat([c.update(String(v), 'utf8'), c.final()]); run('INSERT INTO secrets VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, Buffer.concat([iv, c.getAuthTag(), d]).toString('base64')) };
export const secret = k => { const r = one('SELECT v FROM secrets WHERE k=?', k); if (!r) return ''; try { const b = Buffer.from(r.v, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8') } catch { return '' } };
