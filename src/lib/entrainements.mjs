/**
 * Horaires d'entraînement d'un compte (Mon espace → Agenda) : groupes de la saison en cours où ses nageurs sont inscrits
 * (inscription payée ou à payer) ou placés par le club, avec les créneaux tenus dans Console → Groupes & créneaux.
 */
import { db } from "./db.mjs";
import "./creneaux.mjs";
import "./liaisons.mjs";
import { iufDuMembre } from "./groupes-saison.mjs";
import { nomNageur } from "./messagerie.mjs";

/** Saison sportive en cours (1er septembre → 31 août), désignée par son année de fin */
export function saisonDuJour(jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })) {
  const [a, m] = jour.split("-").map(Number);
  return m >= 9 ? a + 1 : a;
}

const creneaux = (groupeId) => db.prepare(`SELECT c.jour, c.debut, c.fin, c.bassin, c.note, CASE WHEN e.visible = 1 THEN e.nom END entraineur
  FROM creneaux c LEFT JOIN entraineurs e ON e.id = c.entraineur_id WHERE c.groupe_id = ? ORDER BY (c.jour + 6) % 7, c.debut`).all(groupeId);

export function entrainementsDuCompte(compteId, saison = saisonDuJour()) {
  const lies = db.prepare("SELECT iuf FROM liaisons WHERE compte_id = ? AND statut = 'valide'").all(compteId).map((r) => r.iuf);
  const membres = db.prepare("SELECT * FROM membres WHERE compte_id = ?").all(compteId);
  // Une personne = sa fiche FFN si elle est liée au compte, sinon son inscription (clé m<id>)
  const cleDe = new Map(membres.map((m) => { const iuf = iufDuMembre(m); return [m.id, iuf && lies.includes(iuf) ? iuf : `m${m.id}`]; }));
  const res = new Map();
  const ajouter = (cle, nom, groupeInsc, groupe, texte) => {
    const k = cle + "|" + (groupeInsc ?? groupe);
    if (!res.has(k)) res.set(k, { cle, nom, groupe, creneaux: groupeInsc ? creneaux(groupeInsc) : [], texte: texte || "" });
  };
  // Placements faits à la main par le club
  const places = new Set();
  const manuel = db.prepare(`SELECT g.nom, g.creneau, COALESCE(g.groupe_insc, (SELECT id FROM groupes WHERE nom = g.nom AND actif = 1 LIMIT 1)) insc
    FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id WHERE g.saison = ? AND m.source = 'manuel' AND m.iuf = ? ORDER BY g.nom`);
  for (const iuf of new Set([...lies, ...membres.map((m) => `m${m.id}`)])) {
    const cle = iuf.startsWith("m") ? cleDe.get(Number(iuf.slice(1))) ?? iuf : iuf;
    for (const g of manuel.all(saison, iuf)) { places.add(cle); ajouter(cle, nomNageur(cle), g.insc, g.nom, g.creneau); }
  }
  // Inscriptions de la saison ; un nageur déplacé à la main garde son nouveau groupe s'il n'a qu'une inscription
  for (const m of membres) {
    const cle = cleDe.get(m.id);
    const insc = db.prepare(`SELECT g.id, g.nom, g.creneau FROM inscriptions i JOIN groupes g ON g.id = i.groupe_id
      WHERE i.membre_id = ? AND i.compte_id = ? AND i.saison = ? AND i.statut IN ('payee', 'a_payer') ORDER BY i.id`).all(m.id, compteId, saison);
    if (insc.length === 1 && places.has(cle)) continue;
    for (const g of insc) ajouter(cle, m.prenom, g.id, g.nom, g.creneau);
  }
  return [...res.values()];
}
