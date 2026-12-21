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
export function chronosNageur(iuf) {
  const lignes = db.prepare("SELECT * FROM chronos WHERE iuf = ? ORDER BY date, centiemes DESC").all(iuf);
  const meilleur = new Map();
  for (const l of lignes) {
    const k = `${l.epreuve}|${l.bassin}`;
    const m = meilleur.get(k);
    l.rp = !m || l.centiemes < m.centiemes;
    l.premier = !m;
    if (l.rp) meilleur.set(k, l);
  }
  for (const l of meilleur.values()) l.mpp = true;
  return lignes;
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
