// Service worker du CAO : notifications des actualités
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titre: "CAO Natation", texte: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titre || "CAO Natation", {
    body: d.texte || "", icon: "/logo-cao.png", badge: "/favicon.png", tag: d.tag, data: { lien: d.lien || "/actualites" }, lang: "fr",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.lien || "/actualites", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fen) => {
    for (const f of fen) if (f.url === url && "focus" in f) return f.focus();
    return self.clients.openWindow(url);
  }));
});
