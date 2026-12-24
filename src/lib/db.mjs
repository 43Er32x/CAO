import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const CHEMIN = process.env.CAO_DB ?? "./data/cao.db";
mkdirSync(dirname(CHEMIN), { recursive: true });

export const db = new DatabaseSync(CHEMIN);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 8000;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS comptes (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, prenom TEXT NOT NULL,
  hash TEXT NOT NULL, cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  jeton TEXT PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, expire_le TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS nageurs (
  iuf TEXT PRIMARY KEY, nom TEXT NOT NULL, annee INTEGER, sexe TEXT, club TEXT, actif INTEGER NOT NULL DEFAULT 1,
  nb_perfs INTEGER, maj_le TEXT, source TEXT NOT NULL DEFAULT 'suivi', masque INTEGER NOT NULL DEFAULT 0, vu_le TEXT
);
CREATE TABLE IF NOT EXISTS perfs (
  iuf TEXT NOT NULL REFERENCES nageurs(iuf) ON DELETE CASCADE, epreuve TEXT NOT NULL, bassin INTEGER NOT NULL,
  temps TEXT NOT NULL, centiemes INTEGER NOT NULL, age INTEGER, points INTEGER, lieu TEXT, date TEXT, niveau TEXT,
  PRIMARY KEY (iuf, epreuve, bassin)
);
CREATE TABLE IF NOT EXISTS progres (
  id INTEGER PRIMARY KEY, iuf TEXT NOT NULL REFERENCES nageurs(iuf) ON DELETE CASCADE, epreuve TEXT NOT NULL, bassin INTEGER NOT NULL,
  ancien TEXT, nouveau TEXT NOT NULL, gain INTEGER, date TEXT, vu_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS suivis (
  compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, iuf TEXT NOT NULL REFERENCES nageurs(iuf) ON DELETE CASCADE,
  PRIMARY KEY (compte_id, iuf)
);
CREATE TABLE IF NOT EXISTS qualifs (
  saison INTEGER NOT NULL, competition TEXT NOT NULL, iuf TEXT NOT NULL, epreuves TEXT NOT NULL,
  PRIMARY KEY (saison, competition, iuf)
);
CREATE TABLE IF NOT EXISTS competitions (
  idcpt TEXT PRIMARY KEY, titre TEXT, lieu TEXT, date TEXT, quand TEXT, lu_le TEXT
);
CREATE TABLE IF NOT EXISTS courses (
  iuf TEXT NOT NULL, idcpt TEXT NOT NULL, epreuve TEXT NOT NULL, phase TEXT NOT NULL, place INTEGER, temps TEXT NOT NULL,
  centiemes INTEGER, points INTEGER, PRIMARY KEY (iuf, idcpt, epreuve, phase)
);
CREATE INDEX IF NOT EXISTS courses_cpt ON courses (idcpt);
CREATE TABLE IF NOT EXISTS chronos (
  iuf TEXT NOT NULL, epreuve TEXT NOT NULL, bassin INTEGER NOT NULL, temps TEXT NOT NULL, centiemes INTEGER NOT NULL,
  age INTEGER, points INTEGER, lieu TEXT, date TEXT NOT NULL, niveau TEXT, idcpt TEXT, club TEXT
);
CREATE INDEX IF NOT EXISTS chronos_iuf ON chronos (iuf, epreuve, bassin, date);
CREATE INDEX IF NOT EXISTS chronos_cpt ON chronos (idcpt, club);
CREATE TABLE IF NOT EXISTS entraineurs (
  id INTEGER PRIMARY KEY, nom TEXT NOT NULL UNIQUE COLLATE NOCASE, visible INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS encadrements (
  id INTEGER PRIMARY KEY, entraineur_id INTEGER NOT NULL REFERENCES entraineurs(id) ON DELETE CASCADE, iuf TEXT NOT NULL,
  debut INTEGER NOT NULL, fin INTEGER, groupe TEXT NOT NULL DEFAULT '', UNIQUE (entraineur_id, iuf, debut, groupe)
);
CREATE INDEX IF NOT EXISTS encadrements_iuf ON encadrements (iuf);
CREATE TABLE IF NOT EXISTS synchros (id INTEGER PRIMARY KEY, debut TEXT NOT NULL, fin TEXT, nageurs INTEGER, erreurs INTEGER, note TEXT);
`);

// Colonnes ajoutées après la première mise en ligne
for (const sql of ["ALTER TABLE nageurs ADD COLUMN masque INTEGER NOT NULL DEFAULT 0", "ALTER TABLE nageurs ADD COLUMN vu_le TEXT", "ALTER TABLE courses ADD COLUMN evolution TEXT", "ALTER TABLE courses ADD COLUMN ancien TEXT", "ALTER TABLE competitions ADD COLUMN bassin INTEGER",
  "ALTER TABLE nageurs ADD COLUMN histo_le TEXT", "ALTER TABLE nageurs ADD COLUMN etoile TEXT", "ALTER TABLE nageurs ADD COLUMN cao_debut TEXT",
  "ALTER TABLE nageurs ADD COLUMN cao_fin TEXT", "ALTER TABLE nageurs ADD COLUMN derniere TEXT", "ALTER TABLE nageurs ADD COLUMN top INTEGER"]) { try { db.exec(sql); } catch {} }

/** Enregistre la fiche d'un nageur ; renvoie le nombre de records personnels battus depuis la dernière lecture. */
export function enregistrerFiche(iuf, f, source = "suivi") {
  // La FFN renvoie une fiche vide (« [] ») pour un engagé qui n'a jamais nagé : on garde alors le nom et l'année déjà connus
  const clubActuel = f.perfs.slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0]?.club ?? null;
  db.prepare(`INSERT INTO nageurs (iuf, nom, annee, sexe, club, nb_perfs, maj_le, source) VALUES (?, ?, ?, ?, ?, ?, datetime('now'), ?)
    ON CONFLICT(iuf) DO UPDATE SET nom = CASE WHEN excluded.nom GLOB '*[A-Za-z]*' THEN excluded.nom ELSE nom END, annee = COALESCE(excluded.annee, annee), sexe = COALESCE(excluded.sexe, sexe), club = COALESCE(excluded.club, club), nb_perfs = excluded.nb_perfs, maj_le = excluded.maj_le`)
    .run(iuf, f.nom, f.annee, f.sexe, clubActuel, f.nbPerfs, source);
  const avant = db.prepare("SELECT centiemes, temps FROM perfs WHERE iuf = ? AND epreuve = ? AND bassin = ?");
  const maj = db.prepare(`INSERT INTO perfs (iuf, epreuve, bassin, temps, centiemes, age, points, lieu, date, niveau) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(iuf, epreuve, bassin) DO UPDATE SET temps = excluded.temps, centiemes = excluded.centiemes, age = excluded.age, points = excluded.points, lieu = excluded.lieu, date = excluded.date, niveau = excluded.niveau`);
  const progres = db.prepare("INSERT INTO progres (iuf, epreuve, bassin, ancien, nouveau, gain, date) VALUES (?, ?, ?, ?, ?, ?, ?)");
  let battus = 0;
  for (const p of f.perfs) {
    const a = avant.get(iuf, p.epreuve, p.bassin);
    if (a && p.centiemes < a.centiemes) { progres.run(iuf, p.epreuve, p.bassin, a.temps, p.temps, a.centiemes - p.centiemes, p.date); battus++; }
    maj.run(iuf, p.epreuve, p.bassin, p.temps, p.centiemes, p.age, p.points, p.lieu, p.date, p.niveau);
  }
  return battus;
}

/**
 * Historique complet d'un nageur (toutes ses courses FFN, tous clubs) : remplace ses chronos, recalcule ses records
 * personnels (et note ceux qui viennent d'être battus) et ses repères (période au CAO, dernière course, meilleurs points).
 * etoile : texte de présentation pour les nageurs de référence (comparateur), qui n'ont ni records suivis ni fiche club.
 */
export function enregistrerHistorique(iuf, h, { source = "club", etoile = null } = {}) {
  db.exec("BEGIN");
  try {
    const parDate = h.chronos.slice().sort((a, b) => b.date.localeCompare(a.date));
    db.prepare(`INSERT INTO nageurs (iuf, nom, annee, sexe, club, nb_perfs, source, etoile) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(iuf) DO UPDATE SET nom = CASE WHEN excluded.nom GLOB '*[A-Za-z]*' THEN excluded.nom ELSE nom END, annee = COALESCE(excluded.annee, annee), sexe = COALESCE(excluded.sexe, sexe), club = COALESCE(excluded.club, club), nb_perfs = excluded.nb_perfs, etoile = COALESCE(excluded.etoile, etoile)`)
      .run(iuf, h.nom, h.annee, h.sexe, parDate[0]?.club || null, h.nbPerfs, source, etoile);
    db.prepare("DELETE FROM chronos WHERE iuf = ?").run(iuf);
    const ins = db.prepare("INSERT INTO chronos (iuf, epreuve, bassin, temps, centiemes, age, points, lieu, date, niveau, idcpt, club) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    for (const c of h.chronos) ins.run(iuf, c.epreuve, c.bassin, c.temps, c.centiemes, c.age, c.points, c.lieu, c.date, c.niveau, c.idcpt, c.club);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  let battus = 0;
  if (!etoile) {
    // Records personnels = meilleur chrono par épreuve et bassin (le plus ancien à égalité)
    const meilleurs = new Map();
    for (const c of h.chronos.slice().sort((a, b) => a.date.localeCompare(b.date))) {
      const k = `${c.epreuve}|${c.bassin}`;
      if (!meilleurs.has(k) || c.centiemes < meilleurs.get(k).centiemes) meilleurs.set(k, c);
    }
    battus = enregistrerFiche(iuf, { nom: h.nom, annee: h.annee, sexe: h.sexe, nbPerfs: h.nbPerfs, perfs: [...meilleurs.values()] }, source);
  }
  db.prepare(`UPDATE nageurs SET histo_le = datetime('now'), maj_le = datetime('now'),
    cao_debut = (SELECT MIN(date) FROM chronos WHERE iuf = ?1 AND club = 'CA ORSAY'),
    cao_fin = MAX(COALESCE((SELECT MAX(date) FROM chronos WHERE iuf = ?1 AND club = 'CA ORSAY'), ''), COALESCE((SELECT MAX(c.date) FROM courses r JOIN competitions c ON c.idcpt = r.idcpt WHERE r.iuf = ?1), '')),
    derniere = (SELECT MAX(date) FROM chronos WHERE iuf = ?1), top = (SELECT MAX(points) FROM chronos WHERE iuf = ?1) WHERE iuf = ?1`).run(iuf);
  db.prepare("UPDATE nageurs SET cao_fin = NULL WHERE iuf = ? AND cao_fin = ''").run(iuf);
  return battus;
}

db.exec(`CREATE TABLE IF NOT EXISTS incidents (
  iuf TEXT NOT NULL, idcpt TEXT NOT NULL, epreuve TEXT NOT NULL, phase TEXT NOT NULL DEFAULT '', code TEXT NOT NULL, relayeur INTEGER,
  PRIMARY KEY (iuf, idcpt, epreuve, phase)
);
CREATE TABLE IF NOT EXISTS incidents_lus (idcpt TEXT PRIMARY KEY, lu_le TEXT NOT NULL DEFAULT (datetime('now')));`);
/** Disqualifications, forfaits et abandons d'une compétition (page des résultats du club) */
export function enregistrerIncidents(idcpt, r) {
  db.prepare("DELETE FROM incidents WHERE idcpt = ?").run(idcpt);
  const ins = db.prepare("INSERT OR REPLACE INTO incidents (iuf, idcpt, epreuve, phase, code, relayeur) VALUES (?, ?, ?, ?, ?, ?)");
  for (const n of r.nageurs) for (const x of n.incidents ?? []) ins.run(n.iuf, idcpt, x.epreuve, x.phase, x.code, x.relayeur);
  db.prepare("INSERT OR REPLACE INTO incidents_lus (idcpt) VALUES (?)").run(idcpt);
}
export const LIBELLES_INCIDENT = { DSQ: "Disqualifié", DQ: "Disqualifié", "DNS dec": "Forfait déclaré", "DNS nd": "Forfait non déclaré", DNS: "Forfait", DNF: "Abandon", ABD: "Abandon", NC: "Non courue" };
export const LIBELLES_INCIDENT_EN = { DSQ: "Disqualified", DQ: "Disqualified", "DNS dec": "Declared withdrawal", "DNS nd": "Undeclared withdrawal (no-show)", DNS: "Did not start", DNF: "Did not finish", ABD: "Did not finish", NC: "Not swum" };
/** Libellé d'un code d'incident FFN ; langue = "en" pour l'anglais */
export const libelleIncident = (c, langue = "fr") => { const L = langue === "en" ? LIBELLES_INCIDENT_EN : LIBELLES_INCIDENT; return L[c] ?? L[c.split(" ")[0]] ?? c; };

/** Résultats d'une compétition pour le club : compétition, nageurs (créés au besoin) et courses. Renvoie les IUF vus. */
export function enregistrerCompetition(idcpt, r) {
  db.prepare(`INSERT INTO competitions (idcpt, titre, lieu, date, quand, bassin, lu_le) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(idcpt) DO UPDATE SET titre = excluded.titre, lieu = excluded.lieu, date = excluded.date, quand = excluded.quand, bassin = excluded.bassin, lu_le = excluded.lu_le`)
    .run(idcpt, r.titre, r.lieu, r.date, r.quand, r.bassin ?? null);
  const nag = db.prepare(`INSERT INTO nageurs (iuf, nom, annee, club, source, vu_le) VALUES (?, ?, ?, 'CA ORSAY', 'club', ?)
    ON CONFLICT(iuf) DO UPDATE SET vu_le = MAX(COALESCE(vu_le, ''), excluded.vu_le), annee = COALESCE(annee, excluded.annee),
      nom = CASE WHEN nom GLOB '*[A-Za-z]*' THEN nom ELSE excluded.nom END`);
  const crs = db.prepare(`INSERT OR REPLACE INTO courses (iuf, idcpt, epreuve, phase, place, temps, centiemes, points, evolution, ancien) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const n of r.nageurs) {
    nag.run(n.iuf, n.nom, n.annee, r.date ?? "");
    for (const c of n.courses) crs.run(n.iuf, idcpt, c.epreuve, c.phase, c.place, c.temps, c.centiemes, c.points, c.evolution ?? null, c.ancien ?? null);
  }
  enregistrerIncidents(idcpt, r);
  return r.nageurs.map((n) => n.iuf);
}
