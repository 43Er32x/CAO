/** Annonce d'une actu « Vie du club » (application et e-mail) : une seule fois par actu. */
import { db } from "./db.mjs";
import { envoyer } from "./notifs.mjs";
const lire = (id) => db.prepare("SELECT * FROM actus_club WHERE id = ?").get(Number(id));
// La date de création fait partie de la clé : une actu ne peut pas être confondue avec une ancienne, supprimée, qui avait le même numéro
const cle = (a) => `actu-club-${a.id}-${a.cree_le.replace(/\D/g, "")}`;
/** Date d'envoi de l'annonce, ou null si l'actu n'a pas encore été annoncée */
export const actuAnnoncee = (id) => { const a = lire(id); return a ? db.prepare("SELECT envoyee_le FROM notifications WHERE cle = ? OR (cle = ? AND envoyee_le >= ?)").get(cle(a), `actu-club-${a.id}`, a.cree_le)?.envoyee_le ?? null : null; };
export async function annoncerActu(id) {
  const a = lire(id);
  if (!a || !a.publie || actuAnnoncee(id)) return null;
  return envoyer({ cle: cle(a), theme: "club", titre: a.titre.slice(0, 90), texte: a.texte.replace(/\s+/g, " ").slice(0, 200), lien: `/actualites/club/${a.id}` });
}
