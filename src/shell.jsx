// One light frame for the store's admin and for sellers: a slim bar on top, and on phones the main sections at the bottom, under the thumb.
import React from 'react'; import { useApp, T, A, Ic, Logo } from './core.jsx';
export function Shell({ home, items, on, sub, bell, out, name, end, children }) {
  const { setLang, lang, load } = useApp(), nav = c => <nav className={c} aria-label={T('תפריט ראשי', 'Main menu')}>{items.map(([k, i, n, to, dot]) => <A key={k} to={to} className={on === k ? 'on' : ''} aria-current={on === k ? 'page' : undefined}><span className="nic"><Ic n={i} s={22} />{dot > 0 && <i>{dot}</i>}</span>{n}</A>)}</nav>;
  return <div className="adm desk"><header className="dtop noprint"><A to={home} className="dlogo" aria-label={T('לדף הראשי', 'Home')}><Logo s={34} word={false} /><b>{name}</b></A>{nav('dnav')}<div className="dend">{end || <>{bell}<button onClick={() => setLang(T('en', 'he'))}>{T('English', 'עברית')}</button><A to="/" onClick={() => load()}>{T('לאתר', 'View site')}</A><button onClick={out}>{T('יציאה', 'Log out')}</button></>}</div></header>
    <main key={lang}>{sub?.length > 1 && <nav className="dsub noprint" aria-label={T('בתוך המדור', 'In this section')}>{sub.map(([to, n, x]) => <A key={to} to={to} className={x ? 'on' : ''} aria-current={x ? 'page' : undefined}>{n}</A>)}</nav>}{children}</main>{nav('dbot noprint')}</div>;
}
