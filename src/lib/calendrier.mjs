/** Calendrier fédéral FFN (natation course) : championnats et grands meetings à venir, avec les qualifiés du CAO quand on les connaît. */
import { db } from "./db.mjs";
const UA = "CAO-Natation-2027/1.0 (+https://cao.getyourunicorn.com)";
const ENT = { "&amp;": "&", "&#039;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">" };
let cache = { t: 0, liste: [] };

const norm = (s) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/^nc - /, "").replace(/\bcf\b/g, "championnats de france").replace(/\bcpe\b/g, "coupe").replace(/ - .*$/, "").replace(/[.]/g, "").replace(/\s+/g, " ").trim();

export async function aVenir(mois = 6) {
  if (Date.now() - cache.t < 12 * 3600_000 && cache.liste.length) return cache.liste;
  const evts = new Map();
  const d = new Date();
  for (let i = 0; i < mois; i++) {
    const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
    try {
      const r = await fetch(`https://ffn.extranat.fr/webffn/calendrier.php?idact=nat&month=${m.getMonth() + 1}&year=${m.getFullYear()}&idcal=&idtrt=`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
      const h = await r.text();
      for (const a of h.matchAll(/data-title="([^"]*)"\s*data-date="(\d{4}-\d{2}-\d{2})"/g)) {
        const titre = a[1].replace(/&(amp|#039|quot|lt|gt);/g, (x) => ENT[x]);
        const e = evts.get(titre) ?? { titre, debut: a[2], fin: a[2] };
        if (a[2] < e.debut) e.debut = a[2];
        if (a[2] > e.fin) e.fin = a[2];
        evts.set(titre, e);
      }
    } catch {}
  }
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const qualifs = db.prepare("SELECT q.competition, q.iuf, q.epreuves, n.nom FROM qualifs q JOIN nageurs n ON n.iuf = q.iuf WHERE n.masque = 0 AND q.saison = ?").all(new Date().getMonth() >= 8 ? new Date().getFullYear() + 1 : new Date().getFullYear());
  const liste = [...evts.values()].filter((e) => e.fin >= aujourdhui).sort((a, b) => a.debut.localeCompare(b.debut)).map((e) => {
    const [, ...rest] = e.titre.replace(/^NC - /, "").split(" - ");
    const nom = e.titre.replace(/^NC - /, "").split(" - ")[0].replace(/^CF /, "Championnats de France ").replace(/ (\d+m)\.$/, " $1").replace(/\.$/, "");
    const qualifies = qualifs.filter((q) => norm(q.competition) === norm(e.titre)).map((q) => ({ iuf: q.iuf, nom: q.nom, epreuves: JSON.parse(q.epreuves) }));
    return { ...e, nom, lieu: rest.join(" - ") || null, qualifies };
  });
  cache = { t: Date.now(), liste };
  return liste;
}
