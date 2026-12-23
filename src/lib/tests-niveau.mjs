/**
 * Tests de niveau : seul l'entraîneur attitré d'un créneau du groupe valide le niveau d'un inscrit (les responsables peuvent le faire à sa place).
 * Validé → l'inscription passe « à payer » ; orienté → elle change de groupe (test du nouvel entraîneur si le groupe en demande un, sinon à payer) ; refusé → annulée, avec un mot.
 */
import { db } from "./db.mjs";
import { estAdmin } from "./auth.mjs";
import "./creneaux.mjs";
import { notifierDossier } from "./notifs-dossier.mjs";

/** Fiche entraîneur reliée au compte (même e-mail) */
export const entraineurDuCompte = (compte) => (compte?.email ? db.prepare("SELECT * FROM entraineurs WHERE email = ? COLLATE NOCASE").get(compte.email) : null);

/** Groupes dont le compte est l'entraîneur attitré d'au moins un créneau */
export const groupesDuCoach = (entraineurId) => db.prepare("SELECT DISTINCT groupe_id FROM creneaux WHERE entraineur_id = ?").all(entraineurId).map((r) => r.groupe_id);

/** Peut valider le test de cette inscription ? */
export function peutValider(compte, inscription) {
  if (estAdmin(compte)) return true;
  const e = entraineurDuCompte(compte);
  return !!e && groupesDuCoach(e.id).includes(inscription.groupe_id);
}

/** Tests à faire passer : tous pour un responsable, ceux de ses groupes pour un entraîneur */
export function testsAFaire(compte) {
  const base = `SELECT i.*, m.prenom, m.nom, m.naissance, m.sexe, m.licence, g.nom groupe, g.code, g.activite, c.email FROM inscriptions i
    JOIN membres m ON m.id = i.membre_id JOIN groupes g ON g.id = i.groupe_id JOIN comptes c ON c.id = i.compte_id WHERE i.statut = 'test'`;
  if (estAdmin(compte)) return db.prepare(base + " ORDER BY g.ordre, i.cree_le").all();
  const e = entraineurDuCompte(compte);
  if (!e) return [];
  const gs = groupesDuCoach(e.id);
  return gs.length ? db.prepare(base + ` AND i.groupe_id IN (${gs.map(() => "?").join(",")}) ORDER BY g.ordre, i.cree_le`).all(...gs) : [];
}

const trace = (id, texte) => db.prepare("UPDATE inscriptions SET note_club = trim(COALESCE(note_club, '') || char(10) || ?) WHERE id = ?").run(texte, id);
const qui = (compte) => entraineurDuCompte(compte)?.nom ?? compte.email;
const jour = () => new Date().toLocaleDateString("fr-FR");

export function validerTest(compte, id) {
  const i = db.prepare("SELECT * FROM inscriptions WHERE id = ? AND statut = 'test'").get(id);
  if (!i || !peutValider(compte, i)) throw new Error("Ce test n'est pas dans tes groupes.");
  db.prepare("UPDATE inscriptions SET statut = 'a_payer', paiement = NULL WHERE id = ?").run(id);
  trace(id, `Niveau validé par ${qui(compte)} le ${jour()}.`);
  return notifierDossier(id, "valide");
}
export function refuserTest(compte, id, motif) {
  const i = db.prepare("SELECT * FROM inscriptions WHERE id = ? AND statut = 'test'").get(id);
  if (!i || !peutValider(compte, i)) throw new Error("Ce test n'est pas dans tes groupes.");
  db.prepare("UPDATE inscriptions SET statut = 'annulee' WHERE id = ?").run(id);
  trace(id, `Niveau non validé par ${qui(compte)} le ${jour()}${motif ? ` : ${motif}` : "."}`);
  return notifierDossier(id, "refuse", { motif: String(motif ?? "").trim() });
}
/** Oriente vers un autre groupe : nouveau tarif (en gardant la réduction famille éventuelle), puis à payer */
export function orienterTest(compte, id, groupeId) {
  const i = db.prepare("SELECT i.*, g.tarif, g.nom groupe_nom FROM inscriptions i JOIN groupes g ON g.id = i.groupe_id WHERE i.id = ? AND i.statut = 'test'").get(id);
  const g = db.prepare("SELECT * FROM groupes WHERE id = ? AND actif = 1").get(groupeId);
  if (!i || !g || !peutValider(compte, i)) throw new Error("Orientation impossible.");
  if (db.prepare("SELECT 1 FROM inscriptions WHERE membre_id = ? AND groupe_id = ? AND saison = ? AND statut <> 'annulee'").get(i.membre_id, g.id, i.saison)) throw new Error("Déjà inscrit dans ce groupe.");
  db.prepare("DELETE FROM inscriptions WHERE membre_id = ? AND groupe_id = ? AND saison = ? AND statut = 'annulee'").run(i.membre_id, g.id, i.saison);
  const montant = Math.round(g.tarif * (i.tarif ? i.montant / i.tarif : 1));
  // Nouveau groupe avec test : la candidature attend la validation de son entraîneur ; sinon, place au paiement
  db.prepare("UPDATE inscriptions SET groupe_id = ?, montant = ?, statut = ?, paiement = NULL WHERE id = ?").run(g.id, montant, g.test_requis ? "test" : "a_payer", id);
  trace(id, `Orienté vers ${g.nom} par ${qui(compte)} le ${jour()}.`);
  return notifierDossier(id, "oriente", { ancien: i.groupe_nom });
}
