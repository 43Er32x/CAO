/** Historique complet des chronos (table chronos) : tri des épreuves, records successifs, comparaisons. */
import { db, enregistrerHistorique } from "./db.mjs";
import { historique } from "./ffn.mjs";
import { detenteursRecordsRelais } from "./relais.mjs";

const NAGES_ORDRE = ["NL", "Dos", "Bra.", "Pap.", "4 N."];
export const NAGES = { NL: "Nage libre", Dos: "Dos", "Bra.": "Brasse", "Pap.": "Papillon", "4 N.": "4 nages" };
/** Variante anglaise de NAGES */
export const NAGES_EN = { NL: "Freestyle", Dos: "Backstroke", "Bra.": "Breaststroke", "Pap.": "Butterfly", "4 N.": "Individual medley" };
/** « 100 Bra. » → [rang de la nage, distance] pour trier les épreuves comme la FFN */
export const rangEpreuve = (e) => { const [d, ...r] = e.split(" "); return [NAGES_ORDRE.indexOf(r.join(" ")), Number(d)]; };
export const trierEpreuves = (a, b) => { const [na, da] = rangEpreuve(a), [nb, db2] = rangEpreuve(b); return na - nb || da - db2; };
export const epreuveLongue = (e, langue = "fr") => { const [d, ...r] = e.split(" "); return `${d} m ${((langue === "en" ? NAGES_EN : NAGES)[r.join(" ")] ?? r.join(" ")).toLowerCase()}`; };
/** Saison FFN (année de fin) d'une date ISO */
export const saisonDe = (d) => (Number(d.slice(5, 7)) >= 9 ? Number(d.slice(0, 4)) + 1 : Number(d.slice(0, 4)));

/** Tous les chronos d'un nageur, du plus ancien au plus récent, avec rp (record personnel battu ce jour-là) et mpp (meilleur actuel). */
/** Seuils des badges de chrono : grosse progression (gain relatif sur le record perso) et série minimale */
export const SEUIL_GROS = 0.1, SERIE_MIN = 4;
/** Badge « Jackpot » : chrono fait d'un seul chiffre répété (33.33, 1:11.11…), au moins 4 chiffres */
export const estJackpot = (t) => { const s = String(t ?? "").replace(/[^0-9]/g, "").replace(/^0+/, ""); return s.length >= 4 && /^(\d)\1+$/.test(s); };
/** Badge « Pile poil » : chrono pile à la minute (1:00.00, 3:00.00…) */
export const estPilePoil = (t) => { const m = /^(?:(\d+):)?(\d+):00\.00$/.exec(String(t ?? "")); return !!m && (Number(m[1] ?? 0) * 60 + Number(m[2])) > 0; };
/** Badge « Le retour » : revenu en compétition après plus de 10 ans sans nager. Renvoie le plus long écart { de, a, ans } ou null */
export const ANS_RETOUR = 10;
export function retourDe(dates) {
  const ds = [...dates].sort();
  let best = null;
  for (let i = 1; i < ds.length; i++) {
    const ans = (new Date(ds[i]) - new Date(ds[i - 1])) / (365.25 * 864e5);
    if (ans >= ANS_RETOUR && (!best || ans > best.ans)) best = { de: ds[i - 1], a: ds[i], ans };
  }
  return best;
}
export function chronosNageur(iuf) {
  return marquer(db.prepare("SELECT * FROM chronos WHERE iuf = ? ORDER BY date, centiemes DESC").all(iuf));
}
/** Marque les chronos d'un nageur (triés par date) : rp, premier, mpp, gain/gros, serie */
function marquer(lignes) {
  const meilleur = new Map();
  for (const l of lignes) {
    const k = `${l.epreuve}|${l.bassin}`;
    const m = meilleur.get(k);
    l.rp = !m || l.centiemes < m.centiemes;
    l.premier = !m;
    // Grosse progression : record perso amélioré d'au moins 5 % d'un coup
    if (l.rp && m) { l.gain = (m.centiemes - l.centiemes) / m.centiemes; l.gros = l.gain >= SEUIL_GROS; }
    if (l.rp) meilleur.set(k, l);
  }
  for (const l of meilleur.values()) l.mpp = true;
  // En série : record perso battu sur au moins 3 compétitions d'affilée dans la même épreuve (badge sur le meilleur temps de chaque compétition)
  const parEpreuve = new Map();
  for (const l of lignes) {
    const k = `${l.epreuve}|${l.bassin}`, c = l.idcpt ?? l.date;
    const e = parEpreuve.get(k) ?? parEpreuve.set(k, { compet: null, serie: 0, lignes: [] }).get(k);
    if (e.compet !== c) {
      if (e.compet !== null) clore(e);
      e.compet = c; e.lignes = [];
    }
    e.lignes.push(l);
  }
  for (const e of parEpreuve.values()) if (e.compet !== null) clore(e);
  function clore(e) {
    const rps = e.lignes.filter((l) => l.rp && !l.premier);
    if (rps.length) { e.serie++; e.meilleure = rps.reduce((a, b) => (b.centiemes < a.centiemes ? b : a)); return; }
    finir(e); e.serie = 0;
  }
  // Le badge n'est posé qu'une fois, sur la dernière compétition de la série
  function finir(e) { if (e.serie >= SERIE_MIN && e.meilleure) e.meilleure.serie = e.serie; e.meilleure = null; }
  for (const e of parEpreuve.values()) finir(e);
  return lignes;
}

/**
 * Rareté des badges : part des nageurs du CAO (hors stars et masqués) qui détiennent chaque badge. Mis en cache 1 heure.
 * Renvoie { total, records, star, gros, serie, fidele: [nb ≥ 1 saison, ≥ 2, …], doyen, benjamin }.
 */
let cacheStats = null;
export function statsBadges() {
  if (cacheStats && cacheStats.t > Date.now() - 3_600_000) return cacheStats.v;
  // Tous les nageurs passés par le CAO, anciens compris
  const base = "n.etoile IS NULL AND n.masque = 0 AND n.actif = 1 AND n.cao_fin IS NOT NULL";
  const total = db.prepare(`SELECT COUNT(*) n FROM nageurs n WHERE ${base}`).get().n;
  const records = db.prepare(`WITH r AS (SELECT n.sexe, h.epreuve, h.bassin, MIN(h.centiemes) cs FROM chronos h JOIN nageurs n ON n.iuf = h.iuf
      WHERE h.club = 'CA ORSAY' AND n.etoile IS NULL AND n.masque = 0 GROUP BY 1, 2, 3)
    SELECT DISTINCT h.iuf FROM chronos h JOIN nageurs n ON n.iuf = h.iuf JOIN r ON r.sexe = n.sexe AND r.epreuve = h.epreuve AND r.bassin = h.bassin AND r.cs = h.centiemes
    WHERE h.club = 'CA ORSAY' AND ${base}`).all().map((r) => r.iuf);
  // Relayeurs d'un relais record du club : même badge
  const dansLaBase = db.prepare(`SELECT 1 FROM nageurs n WHERE n.iuf = ? AND ${base}`);
  for (const iuf of detenteursRecordsRelais()) if (!records.includes(iuf) && dansLaBase.get(iuf)) records.push(iuf);
  const star = db.prepare(`WITH s AS (SELECT e.sexe, h.epreuve, h.bassin, h.age, MIN(h.centiemes) cs FROM chronos h JOIN nageurs e ON e.iuf = h.iuf WHERE e.etoile IS NOT NULL GROUP BY 1, 2, 3, 4)
    SELECT COUNT(DISTINCT n.iuf) n FROM chronos h JOIN nageurs n ON n.iuf = h.iuf JOIN s ON s.sexe = n.sexe AND s.epreuve = h.epreuve AND s.bassin = h.bassin AND s.age = h.age
    WHERE ${base} AND h.centiemes < s.cs`).get().n;
  // Saisons au CAO
  const saisons = new Map();
  for (const r of db.prepare(`SELECT DISTINCT h.iuf, substr(h.date, 1, 7) m FROM chronos h JOIN nageurs n ON n.iuf = h.iuf WHERE h.club = 'CA ORSAY' AND ${base}`).iterate()) {
    (saisons.get(r.iuf) ?? saisons.set(r.iuf, new Set()).get(r.iuf)).add(saisonDe(`${r.m}-01`));
  }
  const fidele = [];
  for (const s of saisons.values()) for (let k = 1; k <= s.size; k++) fidele[k - 1] = (fidele[k - 1] ?? 0) + 1;
  // Grosse progression et série : même calcul que sur la fiche, nageur par nageur
  let gros = 0, serie = 0, cur = null, paquet = [];
  const jackpot = [], retour = [], pilepoil = [];
  const finir = () => { if (!paquet.length) return; const i = paquet[0].iuf; if (paquet.some((l) => estJackpot(l.temps))) jackpot.push(i); if (paquet.some((l) => estPilePoil(l.temps))) pilepoil.push(i); if (retourDe(paquet.map((l) => l.date))) retour.push(i); const m = marquer(paquet); if (m.some((l) => l.gros)) gros++; if (m.some((l) => l.serie)) serie++; paquet = []; };
  for (const l of db.prepare(`SELECT h.* FROM chronos h JOIN nageurs n ON n.iuf = h.iuf WHERE ${base} ORDER BY h.iuf, h.date, h.centiemes DESC`).iterate()) {
    if (l.iuf !== cur) { finir(); cur = l.iuf; }
    paquet.push(l);
  }
  finir();
  const qualifies = Object.fromEntries(db.prepare(`SELECT q.saison, COUNT(DISTINCT q.iuf) n FROM qualifs q JOIN nageurs n ON n.iuf = q.iuf WHERE ${base} GROUP BY q.saison`).all().map((r) => [r.saison, r.n]));
  // Nombres pour la rareté, listes (qui) pour la page des badges
  const qui = { records, jackpot, retour, pilepoil };
  const v = { total, records: records.length, star, gros, serie, fidele, qualifies, jackpot: jackpot.length, retour: retour.length, pilepoil: pilepoil.length, qui };
  cacheStats = { t: Date.now(), v };
  return v;
}
/** « 12 % des nageurs du CAO (98 sur 816) » */
export function rarete(nb, total, langue = "fr") {
  if (!total) return "";
  const p = (nb / total) * 100;
  if (langue === "en") return `Badge held by ${p < 1 ? p.toFixed(1) : Math.round(p)}% of swimmers who have swum for CAO, former members included (${nb} of ${total})`;
  return `Badge détenu par ${p < 1 ? p.toFixed(1).replace(".", ",") : Math.round(p)} % des nageurs passés par le CAO, anciens compris (${nb} sur ${total})`;
}

/**
 * Records du CAO (chronos nagés sous les couleurs du club), par sexe, épreuve et bassin : absolus et par âge.
 * Mis en cache 10 minutes. Renvoie { absolu: Map "épreuve|bassin" → centièmes, age: Map "épreuve|bassin|âge" → centièmes }.
 */
const cacheRecords = new Map();
export function recordsClub(sexe) {
  const c = cacheRecords.get(sexe);
  if (c && c.t > Date.now() - 600_000) return c.v;
  const lignes = db.prepare(`SELECT h.epreuve, h.bassin, h.age, MIN(h.centiemes) cs FROM chronos h JOIN nageurs n ON n.iuf = h.iuf
    WHERE h.club = 'CA ORSAY' AND n.sexe = ? AND n.masque = 0 AND n.etoile IS NULL GROUP BY h.epreuve, h.bassin, h.age`).all(sexe);
  const absolu = new Map(), age = new Map();
  for (const l of lignes) {
    const k = `${l.epreuve}|${l.bassin}`;
    if (!absolu.has(k) || l.cs < absolu.get(k)) absolu.set(k, l.cs);
    if (l.age) age.set(`${k}|${l.age}`, l.cs);
  }
  const v = { absolu, age };
  cacheRecords.set(sexe, { t: Date.now(), v });
  return v;
}
/** Badge record du club d'un chrono : "club" (record absolu), "age" (record du club à cet âge) ou null */
export function badgeClub(l, rec) {
  if (!rec || l.club !== "CA ORSAY") return null;
  const k = `${l.epreuve}|${l.bassin}`;
  if (rec.absolu.get(k) === l.centiemes) return "club";
  if (l.age && rec.age.get(`${k}|${l.age}`) === l.centiemes) return "age";
  return null;
}

/** Meilleur chrono par épreuve (pour un bassin), éventuellement jusqu'à un âge donné : Map épreuve → ligne */
export function meilleursParEpreuve(iuf, bassin, ageMax = null) {
  const lignes = db.prepare(`SELECT epreuve, MIN(centiemes) centiemes, temps, points, date, lieu, age FROM chronos
    WHERE iuf = ? AND bassin = ? AND (? IS NULL OR age <= ?) GROUP BY epreuve`).all(iuf, bassin, ageMax, ageMax);
  return new Map(lignes.map((l) => [l.epreuve, l]));
}

/** Nageurs proposés au comparateur : nageurs du CAO (toutes saisons) et nageurs de référence */
export function nageursComparables() {
  return db.prepare(`SELECT * FROM (SELECT iuf, nom, annee, sexe, club, etoile, histo_le,
      CASE WHEN histo_le IS NOT NULL THEN cao_fin ELSE COALESCE((SELECT MAX(c.date) FROM courses r JOIN competitions c ON c.idcpt = r.idcpt WHERE r.iuf = n.iuf), (SELECT MAX(date) FROM perfs p WHERE p.iuf = n.iuf)) END AS cao_fin
    FROM nageurs n WHERE masque = 0 AND nom GLOB '*[A-Za-z]*') WHERE etoile IS NOT NULL OR cao_fin IS NOT NULL ORDER BY etoile IS NULL, nom`).all();
}

/** Historique pas encore chargé (nageur découvert récemment) : lecture immédiate sur l'extranat, 2 requêtes. */
export async function assurerHistorique(x) {
  if (!x || x.histo_le) return;
  try { enregistrerHistorique(x.iuf, await historique(x.iuf)); x.histo_le = "maintenant"; } catch {}
}
