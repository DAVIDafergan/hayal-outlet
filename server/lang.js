// The admin works in Hebrew and English. T picks the text for whoever sent the current request.
import { AsyncLocalStorage } from 'node:async_hooks'; const als = new AsyncLocalStorage();
export const langOf = q => (q.get('x-lang') || q.query?.lang) === 'en' ? 'en' : 'he';
export const inLang = (l, f) => als.run(l, f);
export const T = (he, en) => als.getStore() === 'en' ? en : he;
