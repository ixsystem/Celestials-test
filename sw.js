// CELESTIALS — cache da casca do app (os dados do Supabase continuam online).
const CACHE = 'celestials-shell-v4-supabase';
const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './manifest.json?v=3',
  './css/base.css?v=1.18',
  './css/skin-aero.css?v=1.18',
  './css/skin-darksynth.css?v=1.18',
  './css/skin-bitwave.css?v=1.18',
  './js/skins.js?v=1.18',
  './js/audio.js',
  './js/cloud.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  './js/app.js',
  './js/chat.js',
  './js/pwa.js',
  './js/mural.js',
  './js/quiz-fundo.js',
  './js/games/arcade.js',
  './js/limpeza.js',
  './js/contadores.js',
  './js/diagnostico.js',
  './js/links-foto.js',
  './js/perfil-quiz.js',
  './js/rankings.js'
];
const NETWORK_HOSTS = [self.location.hostname, 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(APP_FILES.map((file) => cache.add(new Request(new URL(file, self.registration.scope), { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('celestials-') && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!NETWORK_HOSTS.includes(url.hostname)) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') {
        const cache = await caches.open(CACHE);
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (_) {
      return (await caches.match(request)) || (request.mode === 'navigate' ? (await caches.match(new URL('./index.html', self.registration.scope))) : Response.error());
    }
  })());
});
