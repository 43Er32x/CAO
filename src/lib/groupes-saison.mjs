/**
 * Groupes d'entraînement par saison : un groupe = une saison, un nom, un entraîneur (un seul), un créneau facultatif, des nageurs.
 * Un nageur est dans un seul groupe par saison (l'ajouter ailleurs le déplace). Saison = année de fin (2027 pour 2026-2027).
 */
import { db } from "./db.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS groupes_saison (
  id INTEGER PRIMARY KEY, saison INTEGER NOT NULL, nom TEXT NOT NULL COLLATE NOCASE,
  entraineur_id INTEGER REFERENCES entraineurs(id) ON DELETE SET NULL, creneau TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (saison, nom)
);
CREATE TABLE IF NOT EXISTS groupes_saison_membres (
  groupe_id INTEGER NOT NULL REFERENCES groupes_saison(id) ON DELETE CASCADE, iuf TEXT NOT NULL, ajoute_le TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (groupe_id, iuf)
);
CREATE INDEX IF NOT EXISTS groupes_saison_membres_iuf ON groupes_saison_membres (iuf);
`);

export const libelleSaison = (s) => `${s - 1}-${s}`;
/** Bornes d'une saison sportive : 1er septembre → 31 août */
export const bornesSaison = (s) => [`${s - 1}-09-01`, `${s}-08-31`];

export function groupesDeLaSaison(saison) {
  const groupes = db.prepare(`SELECT g.*, e.nom entraineur, e.visible FROM groupes_saison g LEFT JOIN entraineurs e ON e.id = g.entraineur_id
    WHERE g.saison = ? ORDER BY g.nom`).all(saison);
  const membres = db.prepare(`SELECT m.groupe_id, m.iuf, n.nom, n.annee, n.sexe FROM groupes_saison_membres m
    JOIN groupes_saison g ON g.id = m.groupe_id LEFT JOIN nageurs n ON n.iuf = m.iuf WHERE g.saison = ? ORDER BY n.nom`).all(saison);
  return groupes.map((g) => ({ ...g, membres: membres.filter((m) => m.groupe_id === g.id) }));
}

export function creerGroupe(saison, nom, entraineurId, creneau) {
  return db.prepare("INSERT INTO groupes_saison (saison, nom, entraineur_id, creneau) VALUES (?, ?, ?, ?)").run(saison, nom, entraineurId || null, creneau || null).lastInsertRowid;
}
export const modifierGroupe = (id, nom, entraineurId, creneau) =>
  db.prepare("UPDATE groupes_saison SET nom = ?, entraineur_id = ?, creneau = ? WHERE id = ?").run(nom, entraineurId || null, creneau || null, id);
export function supprimerGroupe(id) {
  db.prepare("DELETE FROM groupes_saison_membres WHERE groupe_id = ?").run(id);
  db.prepare("DELETE FROM groupes_saison WHERE id = ?").run(id);
}

/** Place des nageurs dans un groupe ; ceux qui étaient dans un autre groupe de la même saison y sont déplacés. Renvoie [ajoutés, déplacés]. */
export function placerNageurs(groupeId, iufs) {
  const g = db.prepare("SELECT saison FROM groupes_saison WHERE id = ?").get(groupeId);
  if (!g) throw new Error("Groupe introuvable.");
  let ajoutes = 0, deplaces = 0;
  const ailleurs = db.prepare("SELECT m.groupe_id FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id WHERE g.saison = ? AND m.iuf = ? AND m.groupe_id <> ?");
  const sortir = db.prepare("DELETE FROM groupes_saison_membres WHERE groupe_id = ? AND iuf = ?");
  const entrer = db.prepare("INSERT OR IGNORE INTO groupes_saison_membres (groupe_id, iuf) VALUES (?, ?)");
  for (const iuf of iufs) {
    for (const a of ailleurs.all(g.saison, iuf, groupeId)) { sortir.run(a.groupe_id, iuf); deplaces++; }
    ajoutes += entrer.run(groupeId, iuf).changes;
  }
  return [ajoutes, deplaces];
}
export const retirerNageur = (groupeId, iuf) => db.prepare("DELETE FROM groupes_saison_membres WHERE groupe_id = ? AND iuf = ?").run(groupeId, iuf);

/** Reprend les groupes d'une saison dans une autre (noms, entraîneurs, créneaux), avec ou sans les nageurs encore au club */
export function reprendreSaison(depuis, vers, avecNageurs) {
  const [debut] = bornesSaison(vers);
  let n = 0;
  for (const g of groupesDeLaSaison(depuis)) {
    if (db.prepare("SELECT 1 FROM groupes_saison WHERE saison = ? AND nom = ?").get(vers, g.nom)) continue;
    const id = creerGroupe(vers, g.nom, g.entraineur_id, g.creneau); n++;
    if (avecNageurs) {
      const encore = g.membres.filter((m) => db.prepare("SELECT 1 FROM nageurs WHERE iuf = ? AND (club IS NULL OR club = 'CA ORSAY') AND COALESCE(cao_fin, derniere, '') >= ?").get(m.iuf, `${Number(debut.slice(0, 4)) - 1}-09-01`)).map((m) => m.iuf);
      placerNageurs(id, encore);
    }
  }
  return n;
}

/** Entraîneurs (visibles) d'un nageur, saison par saison, pour sa fiche publique */
export const entraineursDuNageur = (iuf) => db.prepare(`SELECT e.nom, g.saison - 1 debut, g.saison fin, g.nom groupe FROM groupes_saison_membres m
  JOIN groupes_saison g ON g.id = m.groupe_id JOIN entraineurs e ON e.id = g.entraineur_id WHERE m.iuf = ? AND e.visible = 1 ORDER BY g.saison DESC`).all(iuf);
