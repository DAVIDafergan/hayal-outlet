import React, { lazy, Suspense, useEffect, useRef } from 'react'; import { createRoot } from 'react-dom/client';
import '@fontsource/karantina/hebrew-700.css'; import '@fontsource/karantina/latin-700.css';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-400.css'; import '@fontsource/ibm-plex-sans-hebrew/latin-400.css'; import '@fontsource/ibm-plex-sans-hebrew/hebrew-600.css'; import '@fontsource/ibm-plex-sans-hebrew/latin-600.css';
import './app.css'; import { Provider, useLoc, useApp } from './core.jsx'; import { Header, Footer, Home, Shop, Kits, Product, CartDrawer, Story } from './shop.jsx'; import { Join, Checkout, Mine, Tracking, Sell, Info } from './account.jsx';
import { Unit, Stop } from './unit.jsx'; import './a11y.jsx';
const Seller = lazy(() => import('./seller.jsx')); const Admin = lazy(() => import('./admin.jsx')), Courier = lazy(() => import('./admin.jsx').then(m => ({ default: m.Courier })));
function App() {
  const { path } = useLoc(), p = path.split('/').filter(Boolean).map(decodeURIComponent), { L } = useApp(); useEffect(() => { if (p[0] === 'story') document.title = L('הסיפור שלנו | חייל אאוטלט', 'Our story | Hayal Outlet'); else if (p[0] !== 'p') document.title = L('חייל אאוטלט: בגדים והלבשה תחתונה במחיר של חייל', 'Hayal Outlet: clothing and underwear at soldier prices') }, [path]);
  // Every page says its own name in the browser tab, and after moving to another page the keyboard and screen reader start from its content.
  const first = useRef(true); useEffect(() => { const t = setTimeout(() => { const h = document.querySelector('#main h1:not(.vh)'); if (p[0] && !['p', 'story', 't', 'me', 'order'].includes(p[0]) && h) document.title = h.textContent + ' | ' + L('חייל אאוטלט', 'Hayal Outlet'); if (!first.current && document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true }); first.current = false }, 60); return () => clearTimeout(t) }, [path, L]);
  if (p[0] === 'admin') return <Suspense fallback={null}><Admin p={p.slice(1)} /></Suspense>; if (p[0] === 'seller') return <Suspense fallback={null}><Seller p={p.slice(1)} /></Suspense>; if (p[0] === 'unit') return <Unit token={p[1]} />; if (p[0] === 'courier') return <Suspense fallback={null}><Courier token={p[1]} /></Suspense>;
  const V = !p[0] ? <Home /> : p[0] === 'shop' ? <Shop /> : p[0] === 'kits' ? <Kits /> : p[0] === 'p' ? <Product id={p[1]} /> : p[0] === 't' ? <Tracking num={p[1]} /> : ['me', 'order'].includes(p[0]) ? <Mine p={p} /> : p[0] === 'join' ? <Join /> : p[0] === 'checkout' ? <Checkout /> : p[0] === 'story' ? <Story /> : p[0] === 'stop' ? <Stop k={p[1]} /> : p[0] === 'sell' ? <Sell /> : <Info k={p[0] === 'info' ? p[1] : p[0]} />;
  return <><a className="skip" href="#main">{L('דילוג לתוכן', 'Skip to content')}</a><Header /><div id="main" tabIndex={-1}>{V}</div><Footer /><CartDrawer /></>;
}
createRoot(document.getElementById('root')).render(<Provider><App /></Provider>);
