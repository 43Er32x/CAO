/**
 * Relais de l'actualité fédérale : articles de ffnatation.fr (natation, eau libre, fédération)
 * et calendrier des compétitions diffusées en direct sur liveffn.com (tous niveaux, toute la France).
 * Lecture de pages publiques : en cas d'échec on garde la dernière version connue, sinon la section se masque.
 */
import COMMUNES from "../data/communes-idf.json" with { type: "json" };

const UA = "CAO-Natation-2027/1.0 (+https://cao.getyourunicorn.com)";
const FFN = "https://www.ffnatation.fr";
const LIVE = "https://www.liveffn.com/cgi-bin";
const DISCIPLINES = new Set(["Natation", "Eau libre", "Eau Libre", "Fédération", "Maîtres", "Natation estivale"]);
const ENT = { amp: "&", quot: '"', lt: "<", gt: ">", nbsp: " ", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", ccedil: "ç", ocirc: "ô", icirc: "î", ucirc: "û", rsquo: "’" };
const texte = (s) => (s ?? "").replace(/<[^>]+>/g, "").replace(/&#0*39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&([a-z]+);/g, (m, e) => ENT[e] ?? m).replace(/\s+/g, " ").trim();
const normVille = (s) => s.toUpperCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[-'’]/g, " ").replace(/\bST\b/g, "SAINT").replace(/\bSTE\b/g, "SAINTE").replace(/\s+/g, " ").trim();
const ESSONNE = new Set(COMMUNES.essonne), IDF = new Set(COMMUNES.idf);

async function lire(url) {
  const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${url} : ${r.status}`);
  return r.text();
}

/** Petit cache mémoire : frais pendant `ttl`, rafraîchi en arrière-plan ensuite, ancienne version gardée si la source tombe. */
function enCache(ttl, charger) {
  let etat = { t: 0, val: null, enCours: null };
  const rafraichir = () => (etat.enCours ??= charger().then((val) => { if (val?.length) etat = { t: Date.now(), val, enCours: null }; else etat.enCours = null; return etat.val; })
    .catch(() => { etat.enCours = null; return etat.val; }));
  return async () => {
    if (etat.val && Date.now() - etat.t < ttl) return etat.val;
    if (etat.val) { rafraichir(); return etat.val; }
    return (await rafraichir()) ?? [];
  };
}

// ── Actualités ffnatation.fr ────────────────────────────────────────────────
function articlesGrandPublic(h) {
  return h.split("<article").slice(1).map((a) => ({
    url: (a.match(/href="(\/actualites\/[^"#?]+)"/) ?? [])[1],
    titre: texte((a.match(/field--name-title[^>]*>([^<]+)</) ?? [])[1]),
    date: (a.match(/datetime="([^"]+)"/) ?? [])[1],
    image: (a.match(/<img[^>]+src="([^"]+)"/) ?? [])[1],
    discipline: texte((a.match(/news-discipline[^>]*>([^<]+)</) ?? [])[1]),
    rubrique: "À la une",
  }));
}
function articlesReseau(h) {
  return h.split('class="views-row"').slice(1).map((a) => ({
    url: (a.match(/href="(\/actualites\/actu-reseau\/[^"#?]+)"/) ?? [])[1],
    titre: texte((a.match(/news-title[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/) ?? [])[1]),
    date: (a.match(/datetime="([^"]+)"/) ?? [])[1],
    image: null,
    discipline: texte((a.match(/news-discipline[^>]*><span[^>]*>([^<]+)</) ?? [])[1]),
    rubrique: "Réseau",
  }));
}

export const actusFFN = enCache(2 * 3600_000, async () => {
  const pages = await Promise.allSettled([
    lire(`${FFN}/actualites/actu-grand-public`).then(articlesGrandPublic),
    lire(`${FFN}/actualites/actu-grand-public?page=1`).then(articlesGrandPublic),
    lire(`${FFN}/actualites/actu-reseau`).then(articlesReseau),
  ]);
  const vus = new Set();
  return pages.flatMap((p) => (p.status === "fulfilled" ? p.value : []))
    .filter((a) => a.url && a.titre && a.date && DISCIPLINES.has(a.discipline) && !vus.has(a.url) && vus.add(a.url))
    .map((a) => ({ ...a, url: FFN + a.url, image: a.image ? FFN + a.image : null, date: a.date.slice(0, 10) }))
    .sort((a, b) => b.date.localeCompare(a.date));
});

// ── Calendrier liveffn ──────────────────────────────────────────────────────
export const NIVEAUX = { I: "International", N: "National", Z: "Interrégional", R: "Régional", D: "Départemental" };

function competitionsDuMois(h, annee, mois) {
  const liste = [];
  let jour = null;
  for (const m of h.matchAll(/libelle_jour">[^<\d]*(\d+)<|competition=(\d+)[\s\S]*?calendrier_live(\w)"><span class="libelle_live">([^<]*)</g)) {
    if (m[1]) { jour = Number(m[1]); continue; }
    if (!jour) continue;
    const brut = texte(m[4]);
    const i = brut.lastIndexOf(" - ");
    const ville = i > 0 ? brut.slice(i + 3) : "";
    liste.push({ id: m[2], niveau: m[3], titre: i > 0 ? brut.slice(0, i) : brut, ville, date: `${annee}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}` });
  }
  return liste;
}

const zone = (ville) => {
  const v = normVille(ville);
  if (ESSONNE.has(v)) return "essonne";
  if (IDF.has(v) || /^PARIS\b/.test(v)) return "idf";
  return "france";
};

export const competitionsAVenir = enCache(6 * 3600_000, async () => {
  const d = new Date();
  const mois = [0, 1, 2, 3].map((k) => new Date(d.getFullYear(), d.getMonth() + k, 1));
  const pages = await Promise.allSettled(mois.map((m) => lire(`${LIVE}/calendrier_live_ajax.php?action=select_mois&calendrier_mois=${String(m.getMonth() + 1).padStart(2, "0")}&calendrier_annee=${m.getFullYear()}`)
    .then((h) => competitionsDuMois(h, m.getFullYear(), m.getMonth() + 1))));
  // Une compétition sur plusieurs jours apparaît chaque jour : on garde début et fin
  const parId = new Map();
  for (const c of pages.flatMap((p) => (p.status === "fulfilled" ? p.value : []))) {
    const e = parId.get(c.id);
    if (!e) parId.set(c.id, { ...c, debut: c.date, fin: c.date });
    else { if (c.date < e.debut) e.debut = c.date; if (c.date > e.fin) e.fin = c.date; }
  }
  return [...parId.values()].map(({ date, ...c }) => ({ ...c, zone: zone(c.ville), live: `${LIVE}/index.php?competition=${c.id}` }))
    .sort((a, b) => a.debut.localeCompare(b.debut) || a.niveau.localeCompare(b.niveau));
});

/** Compétitions à venir (ou en cours) filtrées : "essonne", "idf" (Essonne comprise) ou "france" (niveaux national et au-delà, partout). */
export async function calendrierZone(z) {
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const toutes = (await competitionsAVenir()).filter((c) => c.fin >= aujourdhui);
  if (z === "essonne") return toutes.filter((c) => c.zone === "essonne");
  if (z === "idf") return toutes.filter((c) => c.zone !== "france");
  return toutes.filter((c) => "INZ".includes(c.niveau) || c.zone !== "france");
}
