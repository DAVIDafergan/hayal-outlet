// The accessibility menu on every store page: larger text, high contrast, highlighted links, a readable font and no motion.
// Choices live on <html> as classes and are remembered in this browser.
import React, { useEffect, useRef, useState } from 'react'; import { useApp, A } from './core.jsx';
const KEY = 'a11y', OPTS = ['contrast', 'links', 'font', 'still'];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } };
export const still = () => document.documentElement.classList.contains('a11y-still');
const apply = v => { const h = document.documentElement; h.style.zoom = v.size ? String(1 + v.size * .125) : ''; for (const k of OPTS) h.classList.toggle('a11y-' + k, !!v[k]) };
apply(read());
const Man = () => <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.3" r="2" fill="currentColor" /><path d="M4.5 8.2c2.6.8 5 1.1 7.5 1.1s4.9-.3 7.5-1.1M12 9.4v4.4m0 0-2.6 7.2M12 13.8l2.6 7.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export function A11y() {
  const { L } = useApp(), [v, setV] = useState(read), [open, setOpen] = useState(false), box = useRef(), btn = useRef();
  const put = n => { setV(n); apply(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { } };
  useEffect(() => { if (!open) return; box.current?.querySelector('button')?.focus(); const k = e => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }, c = e => { if (!box.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false) }; addEventListener('keydown', k); addEventListener('pointerdown', c); return () => { removeEventListener('keydown', k); removeEventListener('pointerdown', c) } }, [open]);
  const tog = (k, n) => <button type="button" aria-pressed={!!v[k]} className={v[k] ? 'on' : ''} onClick={() => put({ ...v, [k]: !v[k] })}>{n}</button>, any = v.size || OPTS.some(k => v[k]);
  return <div className="a11y noprint"><button ref={btn} className="a11yb" aria-expanded={open} aria-controls="a11yp" aria-label={L('תפריט נגישות', 'Accessibility menu')} onClick={() => setOpen(!open)}><Man /></button>
    {open && <div ref={box} id="a11yp" className="a11yp" role="dialog" aria-label={L('תפריט נגישות', 'Accessibility menu')}><h2>{L('נגישות', 'Accessibility')}</h2>
      <div className="a11ysz" role="group" aria-label={L('גודל טקסט', 'Text size')}><span>{L('גודל טקסט', 'Text size')}</span><button type="button" onClick={() => put({ ...v, size: Math.max(0, (v.size || 0) - 1) })} disabled={!v.size} aria-label={L('א- הקטנה', 'A- Smaller')}>{L('א-', 'A-')}</button><b aria-live="polite">{Math.round(100 + (v.size || 0) * 12.5)}%</b><button type="button" onClick={() => put({ ...v, size: Math.min(4, (v.size || 0) + 1) })} disabled={v.size >= 4} aria-label={L('א+ הגדלה', 'A+ Larger')}>{L('א+', 'A+')}</button></div>
      <div className="a11yg">{tog('contrast', L('ניגודיות גבוהה', 'High contrast'))}{tog('links', L('הדגשת קישורים', 'Highlight links'))}{tog('font', L('גופן קריא', 'Readable font'))}{tog('still', L('עצירת אנימציות', 'Stop animations'))}</div>
      <div className="a11yf">{any ? <button type="button" className="link" onClick={() => put({})}>{L('איפוס', 'Reset')}</button> : <span />}<A to="/info/accessibility" className="link" onClick={() => setOpen(false)}>{L('הצהרת נגישות', 'Accessibility statement')}</A></div></div>}</div>;
}
