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
// Lien avec les inscriptions : groupe d'inscription d'origine, membre de la famille inscrit, origine de la ligne
for (const sql of ["ALTER TABLE groupes_saison ADD COLUMN groupe_insc INTEGER", "ALTER TABLE groupes_saison_membres ADD COLUMN membre_id INTEGER",
  "ALTER TABLE groupes_saison_membres ADD COLUMN source TEXT NOT NULL DEFAULT 'manuel'"]) { try { db.exec(sql); } catch {} }

const sansAccents = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z]+/g, " ").trim();
/** Fiche FFN d'un membre inscrit : même nom, même prénom, même année de naissance (et même sexe si connu) */
export function iufDuMembre(m) {
  if (m.licence && db.prepare("SELECT 1 FROM nageurs WHERE iuf = ?").get(m.licence)) return m.licence;
  const annee = Number(String(m.naissance).slice(0, 4)), cible = sansAccents(`${m.nom} ${m.prenom}`);
  const c = db.prepare("SELECT iuf, nom, sexe FROM nageurs WHERE annee = ?").all(annee).filter((n) => sansAccents(n.nom) === cible && (!n.sexe || n.sexe === m.sexe));
  return c.length === 1 ? c[0].iuf : null;
}

/**
 * Groupes de la saison construits à partir des inscriptions (payées, à payer ou en test) :
 * un groupe d'entraînement par groupe d'inscription (créé s'il manque, entraîneur repris de la saison précédente),
 * chaque inscrit y est placé (avec sa fiche FFN si on la retrouve) sauf s'il a déjà été placé à la main ailleurs ;
 * les inscrits dont l'inscription a été annulée en sont retirés. Sans effet si rien n'a changé.
 */
export function synchroniserInscriptions(saison) {
  const lignes = db.prepare(`SELECT i.id, i.membre_id, i.groupe_id, g.nom groupe, g.creneau, m.prenom, m.nom, m.naissance, m.sexe, m.licence
    FROM inscriptions i JOIN groupes g ON g.id = i.groupe_id JOIN membres m ON m.id = i.membre_id
    WHERE i.saison = ? AND i.statut IN ('payee', 'a_payer', 'test')`).all(saison);
  let crees = 0, places = 0, retires = 0;
  const groupeDe = new Map();
  for (const l of lignes) {
    if (groupeDe.has(l.groupe_id)) continue;
    let g = db.prepare("SELECT id FROM groupes_saison WHERE saison = ? AND groupe_insc = ?").get(saison, l.groupe_id)
      ?? db.prepare("SELECT id FROM groupes_saison WHERE saison = ? AND nom = ?").get(saison, l.groupe);
    if (!g) {
      const avant = db.prepare("SELECT entraineur_id FROM groupes_saison WHERE groupe_insc = ? AND saison < ? AND entraineur_id IS NOT NULL ORDER BY saison DESC LIMIT 1").get(l.groupe_id, saison);
      g = { id: creerGroupe(saison, l.groupe, avant?.entraineur_id ?? null, l.creneau) }; crees++;
    }
    db.prepare("UPDATE groupes_saison SET groupe_insc = ? WHERE id = ? AND groupe_insc IS NULL").run(l.groupe_id, g.id);
    groupeDe.set(l.groupe_id, g.id);
  }
  // Déjà dans ce groupe, ou déplacé à la main ailleurs (respecté s'il n'a qu'une inscription : sinon il peut être dans plusieurs groupes, un par activité)
  const dansGroupe = db.prepare("SELECT 1 FROM groupes_saison_membres WHERE groupe_id = ? AND (iuf = ? OR membre_id = ?)");
  const deplaceMain = db.prepare("SELECT 1 FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id WHERE g.saison = ? AND (m.iuf = ? OR m.membre_id = ?) AND m.source = 'manuel'");
  const nbInsc = new Map(); for (const l of lignes) nbInsc.set(l.membre_id, (nbInsc.get(l.membre_id) ?? 0) + 1);
  const ajouter = db.prepare("INSERT OR IGNORE INTO groupes_saison_membres (groupe_id, iuf, membre_id, source) VALUES (?, ?, ?, 'inscription')");
  // Fiche FFN reprise seulement si le compte qui inscrit y est lié (liaison validée par le club) : une licence saisie ou un
  // homonyme ne suffit pas, sinon n'importe qui recevrait les convocations et messages d'un autre nageur. Sinon : clé m<id>.
  const lieAuCompte = db.prepare("SELECT 1 FROM liaisons l JOIN membres m ON m.compte_id = l.compte_id WHERE m.id = ? AND l.iuf = ? AND l.statut = 'valide'");
  const cleDe = (l) => { const iuf = iufDuMembre(l); return iuf && lieAuCompte.get(l.membre_id, iuf) ? iuf : `m${l.membre_id}`; };
  // Lignes déjà créées avec une fiche non liée au compte : ramenées à la clé du membre
  for (const r of db.prepare(`SELECT m.groupe_id, m.iuf, m.membre_id FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id
    WHERE g.saison = ? AND m.source = 'inscription' AND m.membre_id IS NOT NULL AND m.iuf NOT LIKE 'm%'`).all(saison))
    if (!lieAuCompte.get(r.membre_id, r.iuf)) {
      // Sans écraser une ligne m<id> déjà présente (placement manuel) : dans ce cas l'ancienne ligne est simplement retirée
      const n = db.prepare("UPDATE OR IGNORE groupes_saison_membres SET iuf = ? WHERE groupe_id = ? AND iuf = ?").run(`m${r.membre_id}`, r.groupe_id, r.iuf).changes;
      if (!n) db.prepare("DELETE FROM groupes_saison_membres WHERE groupe_id = ? AND iuf = ?").run(r.groupe_id, r.iuf);
    }
  for (const l of lignes) {
    const cle = cleDe(l);
    if (dansGroupe.get(groupeDe.get(l.groupe_id), cle, l.membre_id)) continue;
    if (nbInsc.get(l.membre_id) === 1 && deplaceMain.get(saison, cle, l.membre_id)) continue;
    places += ajouter.run(groupeDe.get(l.groupe_id), cle, l.membre_id).changes;
  }
  // Inscriptions annulées (ou membre supprimé) : on retire ceux qui venaient des inscriptions
  const actifs = new Set(lignes.map((l) => l.membre_id));
  for (const r of db.prepare("SELECT m.groupe_id, m.iuf, m.membre_id FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id WHERE g.saison = ? AND m.source = 'inscription'").all(saison))
    if (!actifs.has(r.membre_id)) retires += db.prepare("DELETE FROM groupes_saison_membres WHERE groupe_id = ? AND iuf = ?").run(r.groupe_id, r.iuf).changes;
  return { crees, places, retires, inscrits: lignes.length };
}

export const libelleSaison = (s) => `${s - 1}-${s}`;
/** Bornes d'une saison sportive : 1er septembre → 31 août */
export const bornesSaison = (s) => [`${s - 1}-09-01`, `${s}-08-31`];

export function groupesDeLaSaison(saison) {
  const groupes = db.prepare(`SELECT g.*, e.nom entraineur, e.visible FROM groupes_saison g LEFT JOIN entraineurs e ON e.id = g.entraineur_id
    WHERE g.saison = ? ORDER BY g.nom`).all(saison);
  const membres = db.prepare(`SELECT m.groupe_id, m.iuf, m.source, m.membre_id, COALESCE(n.nom, mb.nom || ' ' || mb.prenom) nom,
    COALESCE(n.annee, CAST(substr(mb.naissance, 1, 4) AS INTEGER)) annee, COALESCE(n.sexe, mb.sexe) sexe, n.iuf IS NOT NULL fiche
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
