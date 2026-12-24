/**
 * Horaires d'entraînement d'un compte (Mon espace → Agenda) : groupes de la saison en cours où ses nageurs sont inscrits
 * (inscription payée ou à payer) ou placés par le club, avec les créneaux tenus dans Console → Groupes & créneaux.
 */
import { db } from "./db.mjs";
import "./creneaux.mjs";
import "./groupes-saison.mjs";
import { cleDuMembre, iufsConfirmes } from "./identite.mjs";
import { nomNageur } from "./messagerie.mjs";

/** Saison sportive en cours (1er septembre → 31 août), désignée par son année de fin */
export function saisonDuJour(jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })) {
  const [a, m] = jour.split("-").map(Number);
  return m >= 9 ? a + 1 : a;
}

const creneaux = (groupeId) => db.prepare(`SELECT c.jour, c.debut, c.fin, c.bassin, c.note, CASE WHEN e.visible = 1 THEN e.nom END entraineur
  FROM creneaux c LEFT JOIN entraineurs e ON e.id = c.entraineur_id WHERE c.groupe_id = ? ORDER BY (c.jour + 6) % 7, c.debut`).all(groupeId);

export function entrainementsDuCompte(compteId, saison = saisonDuJour()) {
  const res = new Map();
  const ajouter = (cle, nom, groupeInsc, groupe, texte) => {
    const k = cle + "|" + (groupeInsc ?? groupe);
    if (!res.has(k)) res.set(k, { cle, nom, groupe, creneaux: groupeInsc ? creneaux(groupeInsc) : [], texte: texte || "" });
  };
  const confirmes = new Set(iufsConfirmes(compteId));
  const membres = db.prepare("SELECT * FROM membres WHERE compte_id = ?").all(compteId), vus = new Set();
  // Groupes de la saison : par l'ID FFN (compte du nageur, parent ou payeur confirmé) ou par les profils inscrits depuis ce compte
  const lignes = db.prepare(`SELECT m.iuf, m.membre_id, m.source, g.nom, g.creneau, COALESCE(g.groupe_insc, (SELECT id FROM groupes WHERE nom = g.nom AND actif = 1 LIMIT 1)) insc,
    (SELECT i.statut FROM inscriptions i WHERE i.membre_id = m.membre_id AND i.groupe_id = g.groupe_insc AND i.saison = g.saison) statut
    FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id WHERE g.saison = ? AND (m.iuf = ? OR m.membre_id = ?) ORDER BY g.nom`);
  const lire = (iuf, membre) => {
    for (const r of lignes.all(saison, iuf, membre?.id ?? null)) {
      if (membre) vus.add(membre.id);
      if (r.source === "inscription" && !["payee", "a_payer"].includes(r.statut)) continue; // test de niveau à passer
      ajouter(r.iuf, nomNageur(r.iuf), r.insc, r.nom, r.creneau);
    }
  };
  for (const iuf of confirmes) lire(iuf, null);
  for (const m of membres) { const cle = cleDuMembre(m); lire(cle.startsWith("m") || confirmes.has(cle) ? cle : `m${m.id}`, m); }
  // Pas (encore) dans un groupe de la saison : créneaux du groupe d'inscription
  for (const m of membres) if (!vus.has(m.id)) for (const g of db.prepare(`SELECT g.id, g.nom, g.creneau FROM inscriptions i JOIN groupes g ON g.id = i.groupe_id
    WHERE i.membre_id = ? AND i.saison = ? AND i.statut IN ('payee', 'a_payer') ORDER BY i.id`).all(m.id, saison)) ajouter(`m${m.id}`, `${m.prenom} ${m.nom}`, g.id, g.nom, g.creneau);
  return [...res.values()];
}
