import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const CHEMIN = process.env.CAO_DB ?? "./data/cao.db";
mkdirSync(dirname(CHEMIN), { recursive: true });

export const db = new DatabaseSync(CHEMIN);
db.exec(`
PRAGMA journal_mode = WAL;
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
  nb_perfs INTEGER, maj_le TEXT, source TEXT NOT NULL DEFAULT 'suivi'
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
CREATE TABLE IF NOT EXISTS synchros (id INTEGER PRIMARY KEY, debut TEXT NOT NULL, fin TEXT, nageurs INTEGER, erreurs INTEGER, note TEXT);
`);

/** Enregistre la fiche d'un nageur ; renvoie le nombre de records personnels battus depuis la dernière lecture. */
export function enregistrerFiche(iuf, f, source = "suivi") {
  const clubActuel = f.perfs.slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0]?.club ?? null;
  db.prepare(`INSERT INTO nageurs (iuf, nom, annee, sexe, club, nb_perfs, maj_le, source) VALUES (?, ?, ?, ?, ?, ?, datetime('now'), ?)
    ON CONFLICT(iuf) DO UPDATE SET nom = excluded.nom, annee = excluded.annee, sexe = COALESCE(excluded.sexe, sexe), club = COALESCE(excluded.club, club), nb_perfs = excluded.nb_perfs, maj_le = excluded.maj_le`)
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
