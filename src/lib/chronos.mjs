/** Historique complet des chronos (table chronos) : tri des épreuves, records successifs, comparaisons. */
import { db, enregistrerHistorique } from "./db.mjs";
import { historique } from "./ffn.mjs";

const NAGES_ORDRE = ["NL", "Dos", "Bra.", "Pap.", "4 N."];
export const NAGES = { NL: "Nage libre", Dos: "Dos", "Bra.": "Brasse", "Pap.": "Papillon", "4 N.": "4 nages" };
/** « 100 Bra. » → [rang de la nage, distance] pour trier les épreuves comme la FFN */
export const rangEpreuve = (e) => { const [d, ...r] = e.split(" "); return [NAGES_ORDRE.indexOf(r.join(" ")), Number(d)]; };
export const trierEpreuves = (a, b) => { const [na, da] = rangEpreuve(a), [nb, db2] = rangEpreuve(b); return na - nb || da - db2; };
export const epreuveLongue = (e) => { const [d, ...r] = e.split(" "); return `${d} m ${(NAGES[r.join(" ")] ?? r.join(" ")).toLowerCase()}`; };
/** Saison FFN (année de fin) d'une date ISO */
export const saisonDe = (d) => (Number(d.slice(5, 7)) >= 9 ? Number(d.slice(0, 4)) + 1 : Number(d.slice(0, 4)));

/** Tous les chronos d'un nageur, du plus ancien au plus récent, avec rp (record personnel battu ce jour-là) et mpp (meilleur actuel). */
/** Seuils des badges de chrono : grosse progression (gain relatif sur le record perso) et série minimale */
export const SEUIL_GROS = 0.1, SERIE_MIN = 4;
export function chronosNageur(iuf) {
  const lignes = db.prepare("SELECT * FROM chronos WHERE iuf = ? ORDER BY date, centiemes DESC").all(iuf);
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
