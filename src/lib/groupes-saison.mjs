/**
 * Groupes d'entraînement par saison : un groupe = une saison, un nom, un entraîneur (un seul), un créneau facultatif, des nageurs.
 * Un nageur est dans un seul groupe par saison (l'ajouter ailleurs le déplace). Saison = année de fin (2027 pour 2026-2027).
 */
import { db } from "./db.mjs";
import "./creneaux.mjs";
import { cleDuMembre, declarerPayeur, accesConfirme, suivreConversations } from "./identite.mjs";
export { iufDuMembre } from "./identite.mjs";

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
// Lien avec les inscriptions : groupe d'inscription d'origine, membre de la famille inscrit, origine de la ligne
for (const sql of ["ALTER TABLE groupes_saison ADD COLUMN groupe_insc INTEGER", "ALTER TABLE groupes_saison_membres ADD COLUMN membre_id INTEGER",
  "ALTER TABLE groupes_saison_membres ADD COLUMN source TEXT NOT NULL DEFAULT 'manuel'"]) { try { db.exec(sql); } catch {} }

/** Entraîneur du groupe d'inscription : celui qui a le plus de créneaux */
const entraineurDesCreneaux = (groupeId) => db.prepare("SELECT entraineur_id FROM creneaux WHERE groupe_id = ? AND entraineur_id IS NOT NULL GROUP BY entraineur_id ORDER BY COUNT(*) DESC, MIN(id) LIMIT 1").get(groupeId)?.entraineur_id ?? null;

/**
 * Groupes de la saison construits à partir des inscriptions (payées, à payer ou en test), à chaque étape d'un dossier :
 * un groupe d'entraînement par groupe d'inscription (créé s'il manque), relié à l'entraîneur de ses créneaux ;
 * chaque inscrit y est placé sous son ID FFN, quel que soit le compte qui paie (voir identite.mjs), sauf si le club l'a déplacé depuis ;
 * une inscription annulée ou réorientée le retire de l'ancien groupe. Sans effet si rien n'a changé.
 */
export function synchroniserInscriptions(saison) {
  const lignes = db.prepare(`SELECT i.membre_id, i.groupe_id, i.statut, i.cree_le, g.nom groupe, g.creneau, m.id, m.compte_id, m.prenom, m.nom, m.naissance, m.sexe, m.licence, m.sans_fiche
    FROM inscriptions i JOIN groupes g ON g.id = i.groupe_id JOIN membres m ON m.id = i.membre_id
    WHERE i.saison = ? AND i.statut IN ('payee', 'a_payer', 'test') ORDER BY i.id`).all(saison);
  let crees = 0, places = 0, retires = 0;
  const groupeDe = new Map();
  for (const l of lignes) {
    if (groupeDe.has(l.groupe_id)) continue;
    let g = db.prepare("SELECT id FROM groupes_saison WHERE saison = ? AND groupe_insc = ?").get(saison, l.groupe_id)
      ?? db.prepare("SELECT id FROM groupes_saison WHERE saison = ? AND nom = ?").get(saison, l.groupe);
    if (!g) {
      const avant = db.prepare("SELECT entraineur_id FROM groupes_saison WHERE groupe_insc = ? AND saison < ? AND entraineur_id IS NOT NULL ORDER BY saison DESC LIMIT 1").get(l.groupe_id, saison);
      g = { id: creerGroupe(saison, l.groupe, entraineurDesCreneaux(l.groupe_id) ?? avant?.entraineur_id ?? null, l.creneau) }; crees++;
    }
    db.prepare("UPDATE groupes_saison SET groupe_insc = ? WHERE id = ? AND groupe_insc IS NULL").run(l.groupe_id, g.id);
    groupeDe.set(l.groupe_id, g.id);
  }
  for (const g of db.prepare("SELECT id, groupe_insc FROM groupes_saison WHERE saison = ? AND groupe_insc IS NOT NULL AND entraineur_id IS NULL").all(saison)) {
    const e = entraineurDesCreneaux(g.groupe_insc);
    if (e) db.prepare("UPDATE groupes_saison SET entraineur_id = ? WHERE id = ?").run(e, g.id);
  }
  const nbInsc = new Map(); for (const l of lignes) nbInsc.set(l.membre_id, (nbInsc.get(l.membre_id) ?? 0) + 1);
  const retirer = db.prepare("DELETE FROM groupes_saison_membres WHERE groupe_id = ? AND iuf = ?");
  for (const l of lignes) {
    const gid = groupeDe.get(l.groupe_id), cle = cleDuMembre(l), ffn = !cle.startsWith("m");
    if (ffn) declarerPayeur(l.compte_id, cle);
    suivreConversations(l, cle);
    // La clé a changé (fiche FFN reconnue depuis, ou payeur refusé) : la ligne suit
    for (const r of db.prepare("SELECT iuf FROM groupes_saison_membres WHERE groupe_id = ? AND membre_id = ? AND source = 'inscription' AND iuf <> ?").all(gid, l.membre_id, cle))
      if (!db.prepare("UPDATE OR IGNORE groupes_saison_membres SET iuf = ? WHERE groupe_id = ? AND iuf = ?").run(cle, gid, r.iuf).changes) retirer.run(gid, r.iuf);
    // Placé à la main dans un autre groupe : après l'inscription, c'est le club qui décide ; avant, l'inscription l'emporte
    // (hors test à passer, et seulement si le compte est confirmé : un inconnu ne sort personne de son groupe)
    const main = nbInsc.get(l.membre_id) !== 1 ? [] : db.prepare(`SELECT m.groupe_id, m.iuf, m.ajoute_le FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id
      WHERE g.saison = ? AND m.source = 'manuel' AND m.groupe_id <> ? AND (m.iuf = ? OR m.membre_id = ?)`).all(saison, gid, cle, l.membre_id);
    if (main.some((r) => r.ajoute_le >= l.cree_le)) continue;
    if (l.statut !== "test" && (!ffn || accesConfirme(l.compte_id, cle))) for (const r of main) retirer.run(r.groupe_id, r.iuf);
    if (db.prepare("SELECT 1 FROM groupes_saison_membres WHERE groupe_id = ? AND (iuf = ? OR membre_id = ?)").get(gid, cle, l.membre_id)) continue;
    places += db.prepare("INSERT OR IGNORE INTO groupes_saison_membres (groupe_id, iuf, membre_id, source) VALUES (?, ?, ?, 'inscription')").run(gid, cle, l.membre_id).changes;
  }
  // Inscriptions annulées ou passées dans un autre groupe
  const actifs = new Set(lignes.map((l) => l.membre_id + "|" + groupeDe.get(l.groupe_id)));
  for (const r of db.prepare("SELECT m.groupe_id, m.iuf, m.membre_id FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id WHERE g.saison = ? AND m.source = 'inscription'").all(saison))
    if (!actifs.has(r.membre_id + "|" + r.groupe_id)) retires += retirer.run(r.groupe_id, r.iuf).changes;
  return { crees, places, retires, inscrits: lignes.length };
}

export const libelleSaison = (s) => `${s - 1}-${s}`;
/** Bornes d'une saison sportive : 1er septembre → 31 août */
export const bornesSaison = (s) => [`${s - 1}-09-01`, `${s}-08-31`];

export function groupesDeLaSaison(saison) {
  const groupes = db.prepare(`SELECT g.*, e.nom entraineur, e.visible FROM groupes_saison g LEFT JOIN entraineurs e ON e.id = g.entraineur_id
    WHERE g.saison = ? ORDER BY g.nom`).all(saison);
  const membres = db.prepare(`SELECT m.groupe_id, m.iuf, m.source, m.membre_id, COALESCE(n.nom, mb.nom || ' ' || mb.prenom) nom,
    COALESCE(n.annee, CAST(substr(mb.naissance, 1, 4) AS INTEGER)) annee, COALESCE(n.sexe, mb.sexe) sexe, n.iuf IS NOT NULL fiche,
    (SELECT i.statut FROM inscriptions i WHERE i.membre_id = m.membre_id AND i.groupe_id = g.groupe_insc AND i.saison = g.saison) insc
    FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id LEFT JOIN nageurs n ON n.iuf = m.iuf LEFT JOIN membres mb ON mb.id = m.membre_id
    WHERE g.saison = ? ORDER BY 5`).all(saison);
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
