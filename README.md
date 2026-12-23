# חייל אאוטלט
חנות לחיילים: אתר, אזור אישי, אזור ניהול (/admin) וקישור לשליח.
Node 22 + SQLite (on the /data volume) + React. `npm i && npx vite build && npm start`.
Env: ADMIN_PASSWORD, APP_SECRET, DATA_DIR, TWILIO_SID / TWILIO_TOKEN / TWILIO_FROM (without them the store runs in test mode and shows login codes on screen).
Garment images: `node scripts/garments.mjs` (needs Playwright).
