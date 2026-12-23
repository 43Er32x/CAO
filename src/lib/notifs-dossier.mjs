/**
 * Notifications « Mes inscriptions » : chaque étape du dossier d'inscription, envoyée au compte qui a inscrit
 * (push sur ses appareils abonnés au thème, et toujours visible dans son centre de notifications).
 */
import { db } from "./db.mjs";
import { envoyer } from "./notifs.mjs";

const euros = (c) => `${(Number(c ?? 0) / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;

/** Textes de chaque étape. i : inscription + prenom, groupe, creneau ; x : détails (motif, ancien groupe) */
function contenu(evt, i, x = {}) {
  const p = i.prenom, g = i.groupe, m = euros(i.montant);
  switch (evt) {
    case "test": return [`📝 ${p} · candidature reçue`, `${g} : en attente de validation du niveau par l'entraîneur du groupe. Il te proposera un test.`];
    case "attente": return [`⏳ ${p} · liste d'attente`, `Le groupe ${g} est complet : ${p} est sur liste d'attente. Tu seras prévenu dès qu'une place se libère.`];
    case "a_payer": return [`💳 ${p} · inscription en attente de paiement`, `${g} : ${m} à régler en ligne (CB, en 1 ou 3 fois) ou à la permanence sous 7 jours.`];
    case "valide": return [`✅ ${p} · niveau validé !`, `L'entraîneur a validé le niveau pour ${g}. Dernière étape : le paiement (${m}).`];
    case "refuse": return [`❌ ${p} · niveau insuffisant pour ${g}`, `La candidature n'a pas été retenue${x.motif ? `. Motif : ${x.motif.replace(/[.!]?$/, ".")}` : "."} Contacte le club pour trouver le groupe adapté.`];
    case "oriente": return [`🔀 ${p} · réorienté vers ${g}`, i.statut === "test"
      ? `Candidature transférée${x.ancien ? ` depuis ${x.ancien}` : ""} : en attente de validation par l'entraîneur de ${g}.`
      : `Candidature transférée${x.ancien ? ` depuis ${x.ancien}` : ""}. Nouveau tarif : ${m}, il reste à régler.`];
    case "place": return [`🎉 ${p} · une place s'est libérée !`, `${p} peut rejoindre ${g} : règle ${m} pour confirmer la place.`];
    case "payee": return [`🏊 Bienvenue au CAO, ${p} !`, `Inscription finalisée pour ${g}${i.creneau ? ` (${i.creneau})` : ""}. À bientôt sur le bord des bassins du CAO !`];
    case "annulee": return [`🚫 ${p} · inscription annulée`, `${g} : l'inscription a été annulée. Une question ? Contacte le club.`];
    case "rappel": return [`⏰ ${p} · paiement en attente`, `${g} : ${m} restent à régler pour confirmer la place.`];
    default: return null;
  }
}

/** Envoie la notification d'une étape (ne lève jamais : une notification ratée ne doit pas bloquer l'inscription) */
export async function notifierDossier(id, evt, x = {}, { push = true } = {}) {
  try {
    const i = db.prepare(`SELECT i.*, m.prenom, g.nom groupe, g.creneau FROM inscriptions i JOIN membres m ON m.id = i.membre_id JOIN groupes g ON g.id = i.groupe_id WHERE i.id = ?`).get(Number(id));
    const c = i && contenu(evt, i, x);
    if (!c) return null;
    const abonnes = push ? db.prepare("SELECT * FROM abonnements WHERE compte_id = ? AND (',' || themes || ',') LIKE '%,admin,%'").all(i.compte_id) : [];
    return await envoyer({ cle: `insc-${i.id}-${evt}-${Date.now()}`, theme: "admin", titre: c[0], texte: c[1], lien: `/inscription/${i.reference}`, abonnes, compte_id: i.compte_id });
  } catch (e) { console.error("notification dossier", e); return null; }
}

/** Statut changé depuis la console : la notification qui correspond */
export function evenementStatut(ancien, nouveau) {
  if (ancien === nouveau) return null;
  if (nouveau === "a_payer") return ancien === "attente" ? "place" : ancien === "test" ? "valide" : "a_payer";
  return { payee: "payee", annulee: "annulee", attente: "attente", test: "test" }[nouveau] ?? null;
}

/** Relance (après la synchro de nuit) : paiement en attente depuis 7 jours, une seule relance par inscription */
export async function relancerPaiements() {
  const r = db.prepare(`SELECT i.id FROM inscriptions i WHERE i.statut = 'a_payer' AND COALESCE(i.paiement, '') <> 'permanence'
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.cle LIKE 'insc-' || i.id || '-rappel-%')
    AND (SELECT MAX(n.envoyee_le) FROM notifications n WHERE n.cle LIKE 'insc-' || i.id || '-%') < datetime('now', '-7 days')`).all();
  for (const { id } of r) await notifierDossier(id, "rappel");
  return `dossiers : ${r.length} relance(s) de paiement`;
}
