const CACHE='mrsb-inventory-v10';
const ASSETS=['./','./index.html','./style.css','./config.js','./cloudinary.js','./db.js','./app.js','./manifest.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
