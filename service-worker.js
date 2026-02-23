// service-worker.js
// Versión del caché - cámbiala (v2 → v3, etc.) cuando modifiques HTML/CSS/JS
const CACHE_VERSION = 'flor-hermosa-cache-v1';
const CACHE_NAME    = 'flor-hermosa-static-' + CACHE_VERSION;

// Archivos que se guardarán en caché desde el principio (precaching)
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/script.js',
  
  // Fuentes de Google (se cachean para que funcionen offline después de la primera carga)
  'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600&family=Inter:wght@300;400;500&display=swap',
  
  // Si tienes imágenes o íconos en el futuro, agrégalos aquí, ej:
  // '/images/heart-icon.png',
  // '/favicon.ico',
  // '/manifest.json',   ← si decides agregar PWA completo
];

// ────────────────────────────────────────────────
// Instalación → Guardar archivos importantes
// ────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] Pre-cargando archivos estáticos');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        // Forzar que el nuevo service worker tome control inmediatamente
        return self.skipWaiting();
      })
  );
});

// ────────────────────────────────────────────────
// Activación → Limpiar cachés antiguos
// ────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(name => {
          if (name !== CACHE_NAME) {
            console.log('[Service Worker] Eliminando caché antigua:', name);
            return caches.delete(name);
          }
        })
      );
    })
    .then(() => {
      // Tomar control de todas las pestañas abiertas inmediatamente
      return self.clients.claim();
    })
  );
});

// ────────────────────────────────────────────────
// Interceptar peticiones (estrategia principal)
// ────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  // Ignoramos peticiones que no son GET o que no son del mismo origen + fuentes de Google
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);
  
  // Estrategia principal: **Cache First** para archivos estáticos + fuentes
  if (
    STATIC_ASSETS.includes(event.request.url) ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.match(event.request)
        .then(cachedResponse => {
          // Devolver del caché si existe
          if (cachedResponse) {
            return cachedResponse;
          }
          
          // Si no → ir a red y guardar en caché
          return fetch(event.request).then(networkResponse => {
            // Verificar que la respuesta sea válida
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }
            
            // Clonar la respuesta porque se puede usar solo una vez
            const responseToCache = networkResponse.clone();
            
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(event.request, responseToCache);
              });
              
            return networkResponse;
          })
          .catch(() => {
            // Si falla la red → devolver del caché (si existe)
            return caches.match(event.request);
          });
        })
    );
    return;
  }
  
  // Para el resto (p.ej. analytics, imágenes externas, etc.) → Network first, fallback a caché
  event.respondWith(
    fetch(event.request)
      .catch(() => caches.match(event.request))
  );
});