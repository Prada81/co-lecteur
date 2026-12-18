// Copie hors ligne de l'appli CO Espoirs (version 2026-12-18T18:48:29.904Z).
const CACHE = "co-espoirs-2026-12-18T18:48:29.904Z", RAPPORTS = "co-espoirs-rapports-60b3bfda";
const FICHIERS = ["./", "manifest.webmanifest", "icone-192.png", "icone-512.png", "icone-512-masque.png", "apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE && x !== RAPPORTS).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) { return; }
  if (url.pathname.endsWith("/version.json")) { return; }
  // Rapports PDF (r-….bin, nom tiré du contenu) : gardés d'une version à l'autre, jusqu'au prochain changement de clé.
  if (//r-[0-9a-f]+.bin$/.test(url.pathname)) {
    e.respondWith(caches.open(RAPPORTS).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((x) => { if (x.ok) { c.put(e.request, x.clone()); } return x; }))));
    return;
  }
  // Morceaux du coffre (Cloudflare) : nom unique par version → la copie du téléphone d'abord, sinon le réseau (et on la garde).
  if (url.pathname.endsWith(".bin")) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((x) => { if (x.ok) { c.put(e.request, x.clone()); } return x; }))));
    return;
  }
  // Sur Cloudflare : les vidéos (lues par morceaux) et le dépôt passent directement ; la reconnexion
  // à Cloudflare Access (?connexion=…) aussi, pour suivre sa page de connexion.
  if (url.pathname.includes("/videos/") || url.pathname.includes("/depot")) { return; }
  if (e.request.mode === "navigate" && url.searchParams.has("connexion")) { return; }
  if (e.request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
    // Toujours demander au serveur s'il y a plus récent (cache: "no-cache" : GitHub laisse sinon 10 min de copie).
    // Réseau lent (plus de 2 s) : la copie du téléphone tout de suite, la nouvelle version se range pour la prochaine fois.
    const reseau = fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" }).then((r) => {
      if (r.ok) { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put("./", copie))); }
      return r;
    });
    e.respondWith(caches.match("./").then((copie) => {
      if (!copie) { return reseau; }
      const delai = new Promise((ok) => setTimeout(() => ok(copie), 2000));
      return Promise.race([reseau.catch(() => copie), delai]);
    }));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
