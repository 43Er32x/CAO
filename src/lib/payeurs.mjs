/** Confirmation des payeurs : le nageur s'il a un compte, sinon l'entraîneur de son groupe ; un responsable dans tous les cas. */
import { db } from "./db.mjs";
import { estAdmin } from "./auth.mjs";
import { estEntraineur } from "./liaisons.mjs";
import { nageursJoignables, nomNageur } from "./messagerie.mjs";
import { synchroniserInscriptions } from "./groupes-saison.mjs";
import "./identite.mjs";

const LISTE = `SELECT p.*, c.email, c.prenom, (SELECT compte_id FROM liaisons l WHERE l.iuf = p.iuf AND l.statut = 'valide') nageur_compte
  FROM payeurs p JOIN comptes c ON c.id = p.compte_id`;
const joli = (p) => ({ ...p, nom: nomNageur(p.iuf) });
/** « te•••@gmail.com » : assez pour reconnaître un proche */
export const emailMasque = (e) => String(e).replace(/^(.{1,2})[^@]*/, "$1•••");
/** Comptes qui ont inscrit ce nageur, vus depuis son propre espace */
export const payeursDuNageur = (iuf) => db.prepare(LISTE + " WHERE p.iuf = ? AND p.statut <> 'refuse' ORDER BY p.statut, p.id").all(iuf).map(joli);

function peutTraiter(compte, p, joignables) {
  if (!p || p.compte_id === compte.id) return false; // jamais sa propre demande
  if (p.nageur_compte === compte.id || estAdmin(compte)) return true;
  return !p.nageur_compte && estEntraineur(compte) && (joignables ?? new Set(nageursJoignables(compte).map((n) => n.iuf))).has(p.iuf);
}
/** Console : payeurs en attente que ce compte peut confirmer */
export function payeursAConfirmer(compte) {
  const ok = new Set(nageursJoignables(compte).map((n) => n.iuf));
  return db.prepare(LISTE + " WHERE p.statut = 'attente' ORDER BY p.cree_le").all().filter((p) => peutTraiter(compte, p, ok)).map(joli);
}
export async function traiterPayeur(compte, id, oui) {
  const p = db.prepare(LISTE + " WHERE p.id = ?").get(Number(id));
  if (!peutTraiter(compte, p)) throw new Error("Cette demande n'est pas à toi de confirmer.");
  db.prepare("UPDATE payeurs SET statut = ?, traite_le = datetime('now'), traite_par = ? WHERE id = ?").run(oui ? "valide" : "refuse", compte.email, p.id);
  for (const { saison } of db.prepare("SELECT DISTINCT saison FROM inscriptions WHERE compte_id = ?").all(p.compte_id)) synchroniserInscriptions(saison);
  if (!oui) return;
  try {
    const { envoyer } = await import("./notifs.mjs");
    await envoyer({ cle: `payeur-ok-${p.id}-${Date.now()}`, theme: "agenda", titre: `✅ ${nomNageur(p.iuf)} : accès confirmé`, texte: "Tu reçois maintenant ses convocations et les messages de ses entraîneurs.", lien: "/compte/nageurs#agenda", abonnes: db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(p.compte_id), compte_id: p.compte_id });
  } catch (e) { console.error("notification payeur", e); }
}
