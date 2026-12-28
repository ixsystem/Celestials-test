/**
 * CELESTIALS — Registro do Service Worker (PWA)
 * Registra depois do carregamento e informa falhas sem interromper o app.
 */
(function () {
  'use strict';

  if (!('serviceWorker' in navigator)) return;

  function registrar() {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              console.info('[CELESTIALS] Atualização do app disponível.');
            }
          });
        });
      })
      .catch((err) => console.warn('[CELESTIALS] Falha ao registrar o Service Worker:', err));
  }

  if (document.readyState === 'complete') registrar();
  else window.addEventListener('load', registrar, { once: true });
})();
