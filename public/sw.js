// Service worker du CAO : notifications (v3 : le clic ouvre toujours le lien, y compris quand l'appli revient au premier plan sur iPhone)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titre: "CAO Natation", texte: e.data ? e.data.text() : "" }; }
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fen) => fen.forEach((f) => f.postMessage({ type: "notif" })));
  e.waitUntil(self.registration.showNotification(d.titre || "CAO Natation", {
    body: d.texte || "", icon: "/logo-cao.png", badge: "/favicon.png", tag: d.tag, data: { lien: d.lien || "/actualites" }, lang: "fr",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.lien || "/actualites", self.location.origin).href;
  e.waitUntil((async () => {
    // Lien mis de côté : la page le lit en revenant au premier plan (iPhone, appli déjà ouverte, message perdu…)
    try { const c = await caches.open("cao-notif"); await c.put("/__lien-notif", new Response(JSON.stringify({ url, t: Date.now() }), { headers: { "content-type": "application/json" } })); } catch {}
    const fen = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const deja = fen.find((f) => f.url === url);
    // Page déjà ouverte (ex. la conversation) : on la recharge pour afficher la nouveauté
    if (deja) { try { await deja.focus(); } catch {} try { if ("navigate" in deja) { const n = await deja.navigate(url); if (n) return; } } catch {} deja.postMessage({ type: "cao-ouvrir", url }); return; }
    // Appli déjà ouverte (iPhone : elle revient au premier plan sur sa page) : on l'emmène sur le lien
    const f = fen[0];
    if (f) {
      try { await f.focus(); } catch {}
      try { if ("navigate" in f) { const n = await f.navigate(url); if (n) return; } } catch {}
      f.postMessage({ type: "cao-ouvrir", url });
      return;
    }
    return self.clients.openWindow(url);
  })());
});
