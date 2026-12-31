import React, { lazy, Suspense, useEffect, useRef } from 'react'; import { createRoot } from 'react-dom/client';
import '@fontsource/karantina/hebrew-700.css'; import '@fontsource/karantina/latin-700.css';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-400.css'; import '@fontsource/ibm-plex-sans-hebrew/latin-400.css'; import '@fontsource/ibm-plex-sans-hebrew/hebrew-600.css'; import '@fontsource/ibm-plex-sans-hebrew/latin-600.css';
import './app.css'; import { Provider, useLoc, useApp } from './core.jsx'; import { Header, Footer, Home, Shop, Kits, Product, CartDrawer, Story } from './shop.jsx'; import { Join, Checkout, Mine, Tracking, Sell, Info } from './account.jsx';
import { Guide } from './guide.jsx'; import { metaOf, brandOf } from '../server/meta.js'; import { Unit, Stop } from './unit.jsx'; import './a11y.jsx';
const Seller = lazy(() => import('./seller.jsx')); const Admin = lazy(() => import('./admin.jsx')), Courier = lazy(() => import('./admin.jsx').then(m => ({ default: m.Courier })));
const find = S => ({ product: id => S.by[id], cat: s => S.allCats.find(c => c.slug === (S.moved?.[s] || s)), full: c => S.categories.includes(c), brand: b => S.products.filter(p => brandOf(p) === b).length > 1, kits: () => S.kits.length > 0 });
function App() {
  const { path } = useLoc(), p = path.split('/').filter(Boolean).map(decodeURIComponent), { L } = useApp(); const { S, lang } = useApp(), { q } = useLoc();
  // Every page says its own name in the browser tab, and after moving to another page the keyboard and screen reader start from its content.
  const first = useRef(true); useEffect(() => { const t = setTimeout(() => { if (p[0] !== 'admin' && p[0] !== 'seller') document.title = metaOf(path, new URLSearchParams(location.search), lang, find(S)).t; if (!first.current && document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true }); first.current = false }, 60); return () => clearTimeout(t) }, [path, '' + q, lang, S]);
  if (p[0] === 'admin') return <Suspense fallback={null}><Admin p={p.slice(1)} /></Suspense>; if (p[0] === 'seller') return <Suspense fallback={null}><Seller p={p.slice(1)} /></Suspense>; if (p[0] === 'unit') return <Unit token={p[1]} />; if (p[0] === 'courier') return <Suspense fallback={null}><Courier token={p[1]} /></Suspense>;
  const V = !p[0] ? <Home /> : p[0] === 'shop' ? <Shop /> : p[0] === 'brand' ? <Shop brand={p[1]} /> : p[0] === 'guide' ? <Guide slug={p[1]} /> : p[0] === 'kits' ? <Kits /> : p[0] === 'p' ? <Product id={p[1]} /> : p[0] === 't' ? <Tracking num={p[1]} /> : ['me', 'order'].includes(p[0]) ? <Mine p={p} /> : p[0] === 'join' ? <Join /> : p[0] === 'checkout' ? <Checkout /> : p[0] === 'story' ? <Story /> : p[0] === 'stop' ? <Stop k={p[1]} /> : p[0] === 'sell' ? <Sell /> : <Info k={p[0] === 'info' ? p[1] : p[0]} />;
  return <><a className="skip" href="#main">{L('דילוג לתוכן', 'Skip to content')}</a><Header /><div id="main" tabIndex={-1}>{V}</div><Footer /><CartDrawer /></>;
}
createRoot(document.getElementById('root')).render(<Provider><App /></Provider>);
