// Service worker: o app abre sem internet.
// "Rede primeiro": com internet busca a versão mais nova (e guarda uma cópia); sem internet usa a cópia.
// A cada atualização, aumente o número do CACHE para o celular trocar a cópia antiga.
const CACHE = "independencia-v3";
const ARQUIVOS = ["./", "index.html", "style.css", "js/drive.js", "js/app.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(n => Promise.all(n.filter(x => x !== CACHE).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;   // Google (login e Drive) vai direto
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
