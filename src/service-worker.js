import { assets, immutable, prerendered } from '$app/manifest';
import { version } from '$app/env';
import { self } from '$app/service-worker';

// La app funciona sin conexión en el campo: guardamos el shell, los recursos y las páginas
// prerenderizadas. No hay datos privados en el servidor, así que todo se puede cachear.
const CACHE_NAME = `rs-topografia-${version}`;
/** @param {string} path */
const toPath = (path) => (path.startsWith('/') ? path : `/${path}`);
const PRECACHE = [...immutable, ...assets, ...prerendered].map((asset) => toPath(asset.path));

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key.startsWith('rs-topografia-') && key !== CACHE_NAME)
						.map((key) => caches.delete(key))
				)
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (request.mode === 'navigate') {
		// Red primero para recibir versiones nuevas; sin conexión, el shell guardado.
		event.respondWith(
			fetch(request).catch(
				async () =>
					(await caches.match(url.pathname)) ??
					(await caches.match('/')) ??
					new Response('Sin conexión', { status: 503 })
			)
		);
		return;
	}

	if (PRECACHE.includes(url.pathname)) {
		event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
	}
});
