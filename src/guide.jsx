import React from 'react'; import { useApp, A, Ic } from './core.jsx'; import { GUIDES, guideBlocks, inline } from '../server/guides.js';
const T = ({ t }) => inline(t).map((i, n) => i.to ? <A key={n} to={i.to} className="inl">{i.t}</A> : <React.Fragment key={n}>{i.t}</React.Fragment>);
export function Guide({ slug }) {
  const { L, lang } = useApp(), k = lang === 'en' ? 'en' : 'he', g = GUIDES.find(x => x.slug === slug), rest = GUIDES.filter(x => x !== g), List = ({ l }) => <ul className="gdl">{l.map(x => <li key={x.slug}><A to={'/guide/' + x.slug}><b>{x[k].t}</b><span>{x[k].d}</span></A></li>)}</ul>;
  if (slug && !g) return <main className="wrap guide"><h1>{L('המדריך לא נמצא', 'Guide not found')}</h1><List l={GUIDES} /></main>;
  if (!g) return <main className="wrap guide"><h1>{L('מדריכים לחיילים', 'Guides for soldiers')}</h1><List l={GUIDES} /></main>;
  return <main className="wrap guide"><A to="/guide" className="link backl">{L('כל המדריכים', 'All guides')}</A><article><h1>{g[k].t}</h1>{guideBlocks(g[k].x).map(([a, v], i) => a === 'h' ? <h2 key={i}>{v}</h2> : a === 'l' ? <ul key={i}>{v.map((x, n) => <li key={n}><T t={x} /></li>)}</ul> : <p key={i}><T t={v} /></p>)}</article><section aria-label={L('מדריכים נוספים', 'More guides')}><h2>{L('מדריכים נוספים', 'More guides')}</h2><List l={rest} /></section></main>;
}
