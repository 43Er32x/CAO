/**
 * Classement National des Clubs (natation course) publié par la FFN : rang du CA Orsay en Essonne, en Île-de-France et en France.
 * Une ligne par saison et par niveau. Trois pages par saison ; la FFN les marque « provisoires » puis « définitives ».
 */
import { db } from "./db.mjs";
import { FFN, CLUB_FFN, lire } from "./ffn.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS classements_club (
  saison INTEGER NOT NULL, niveau TEXT NOT NULL, rang INTEGER NOT NULL, clubs INTEGER NOT NULL, points INTEGER NOT NULL,
  competiteurs INTEGER, pts_nageurs INTEGER, pts_club INTEGER, pts_equipe INTEGER, definitif INTEGER NOT NULL DEFAULT 0,
  lu_le TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (saison, niveau)
)`);

/** Filtres de l'extranat : « dep|région » liste une région, « clb|département » un département */
export const NIVEAUX = [
  { id: "departement", zone: "clb|1631" },
  { id: "region", zone: "dep|1592" },
  { id: "national", zone: "" },
];
export const PREMIERE_SAISON = 2011;
export const urlClassement = (saison, zone = "") => `${FFN}/nat_classements.php?idact=nat&go=cnc&idsai=${saison}&idclt=&idzon=${encodeURIComponent(zone)}`;

const nombre = (s) => Number((s ?? "").replace(/\D/g, "")) || 0;

/** Page d'un classement → ligne du club (null s'il n'y figure pas ou si la saison n'est pas encore publiée) */
export function lireClassement(html, saison, club = CLUB_FFN) {
  if (!new RegExp(`Saison\\s*:\\s*${saison}\\b`).test(html.replace(/<[^>]+>/g, " "))) throw new Error(`classement ${saison} : page inattendue`);
  let clubs = 0, ligne = null;
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim());
    const rang = /^(\d+)\.$/.exec(tds[0] ?? "")?.[1];
    if (!rang || tds.length < 7) continue;
    clubs++;
    if (new RegExp(`idclb=${club.id}\\b`).test(tr)) ligne = { rang: Number(rang), points: nombre(tds[2]), competiteurs: nombre(tds[3]), pts_nageurs: nombre(tds[4]), pts_club: nombre(tds[5]), pts_equipe: nombre(tds[6]), filtre: /\[\d+e\]/.test(tds[1]) };
  }
  return ligne && { ...ligne, clubs, definitif: /RÉSULTATS DÉFINITIFS/.test(html) };
}

/** Lit les trois niveaux d'une saison et les enregistre ensemble ; false si le club n'y est pas (encore) classé */
export async function actualiserClassements(saison, appel = (f) => f()) {
  const lignes = [];
  for (const n of NIVEAUX) {
    const l = lireClassement(await appel(() => lire(urlClassement(saison, n.zone))), saison);
    if (!l) return false;
    // Une page filtrée rappelle le rang national entre crochets : sans lui, le filtre n'a pas été appliqué
    if (l.filtre !== Boolean(n.zone)) throw new Error(`classement ${saison} ${n.id} : filtre non appliqué`);
    lignes.push({ ...l, niveau: n.id });
  }
  const ins = db.prepare("INSERT OR REPLACE INTO classements_club (saison, niveau, rang, clubs, points, competiteurs, pts_nageurs, pts_club, pts_equipe, definitif) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const l of lignes) ins.run(saison, l.niveau, l.rang, l.clubs, l.points, l.competiteurs, l.pts_nageurs, l.pts_club, l.pts_equipe, l.definitif ? 1 : 0);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  return true;
}

export const saisonDefinitive = (saison) => db.prepare("SELECT COUNT(*) n FROM classements_club WHERE saison = ? AND definitif = 1").get(saison).n === NIVEAUX.length;

/**
 * Année de référence des nageurs « en compétition », alignée sur la FFN (janvier à décembre) : celle du dernier classement publié.
 * En janvier, l'année précédente reste donc affichée jusqu'à ce que la FFN publie un classement où figure le club.
 */
export function anneeNageurs() {
  const civile = new Date().getFullYear();
  return db.prepare("SELECT MAX(saison) s FROM classements_club WHERE saison BETWEEN 2021 AND ?").get(civile)?.s ?? civile;
}

/**
 * Compétiteurs du CAO par année civile, comptés comme la FFN dans le Classement National des Clubs : engagés pour le club à au moins
 * une compétition de natation course, forfaits et disqualifiés compris, même partis depuis ; hors nageurs vus seulement chez les Maîtres.
 * Vérifié nom par nom sur les listes FFN de 2022 à 2026. Renvoie Map année → { course: Set d'IUF, maitres: Set d'IUF }.
 */
export function competiteursParAnnee(annee = null) {
  const res = new Map();
  for (const r of db.prepare(`SELECT p.iuf, p.a, MIN(COALESCE(c.titre, '') LIKE '%ma_tres%' OR COALESCE(c.titre, '') LIKE '%masters%') maitres FROM (
      SELECT iuf, idcpt, CAST(substr(date, 1, 4) AS INTEGER) a FROM chronos WHERE club = 'CA ORSAY'
      UNION SELECT x.iuf, x.idcpt, CAST(substr(k.date, 1, 4) AS INTEGER) FROM courses x JOIN competitions k ON k.idcpt = x.idcpt WHERE k.date IS NOT NULL
      UNION SELECT x.iuf, x.idcpt, CAST(substr(k.date, 1, 4) AS INTEGER) FROM incidents x JOIN competitions k ON k.idcpt = x.idcpt WHERE k.date IS NOT NULL
    ) p JOIN nageurs n ON n.iuf = p.iuf LEFT JOIN competitions c ON c.idcpt = p.idcpt
    WHERE n.etoile IS NULL AND n.actif = 1 AND n.masque = 0 AND n.maj_le IS NOT NULL AND n.nom GLOB '*[A-Za-z]*' AND (?1 IS NULL OR p.a = ?1)
    GROUP BY p.iuf, p.a`).all(annee)) {
    const x = res.get(r.a) ?? res.set(r.a, { course: new Set(), maitres: new Set() }).get(r.a);
    (r.maitres ? x.maitres : x.course).add(r.iuf);
  }
  return res;
}
export const competiteurs = (annee) => competiteursParAnnee(annee).get(annee) ?? { course: new Set(), maitres: new Set() };

/** Saisons classées, de la plus récente à la plus ancienne : [{ saison, definitif, points, competiteurs, …, departement, region, national }] */
export function classementsClub() {
  const saisons = new Map();
  for (const r of db.prepare("SELECT * FROM classements_club ORDER BY saison DESC").all()) {
    const s = saisons.get(r.saison) ?? saisons.set(r.saison, { saison: r.saison, definitif: r.definitif === 1, points: r.points, competiteurs: r.competiteurs, pts_nageurs: r.pts_nageurs, pts_club: r.pts_club, pts_equipe: r.pts_equipe }).get(r.saison);
    s[r.niveau] = { rang: r.rang, clubs: r.clubs };
  }
  return [...saisons.values()].filter((s) => NIVEAUX.every((n) => s[n.id]));
}
