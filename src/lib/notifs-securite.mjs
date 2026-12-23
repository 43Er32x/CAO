/**
 * Alertes de sécurité du compte : envoyées à tous les appareils abonnés du compte (sans réglage possible)
 * et toujours visibles dans son centre de notifications.
 */
import { db } from "./db.mjs";
import { envoyer } from "./notifs.mjs";

const SINON = " Si ce n'est pas toi, change ton mot de passe et contacte le CAO.";
const NOMS = { google: "Google", apple: "Apple", microsoft: "Microsoft", facebook: "Facebook" };
const TEXTES = {
  echecs: (x) => ["🚨 Échecs de connexion inhabituels", `${x.n} tentatives refusées sur le site en une heure. ${x.bloquees ? `${x.bloquees} adresse${x.bloquees > 1 ? "s" : ""} IP bloquée${x.bloquees > 1 ? "s" : ""} pour 90 jours.` : "Aucune adresse bloquée pour l'instant."} Touche pour voir le journal.`],
  jetons_rappel: () => ["⏳ Ta clé d'assistant IA va être supprimée", "Tu ne t'es pas connecté au site depuis 25 jours. Connecte-toi dans les 5 jours pour garder tes clés, sinon elles seront supprimées par sécurité."],
  jetons_purge: () => ["🔒 Accès supprimés après 30 jours d'inactivité", "Tes appareils ont été déconnectés et tes clés d'assistant IA supprimées. Reconnecte-toi pour en créer de nouvelles."],
  mfa_rappel: () => ["🛡 Sécurise ton compte", "Ajoute une passkey ou une appli d'authentification : même si ton mot de passe ou ton compte Google fuite, personne ne pourra se connecter à ta place."],
  codes: () => ["🔑 Nouveaux codes de secours générés", "Les anciens codes ne fonctionnent plus." + SINON],
  code_utilise: (x) => ["🔑 Code de secours utilisé", `Un code de secours vient de servir à te connecter. Il t'en reste ${x.restants ?? "?"}.` + SINON],
  totp_on: () => ["🛡 Appli d'authentification activée", "Elle te sera demandée à chaque connexion avec ton mot de passe." + SINON],
  totp_off: () => ["⚠️ Appli d'authentification retirée", "Ton compte ne la demande plus à la connexion." + SINON],
  passkey_on: (x) => ["🔐 Nouvelle passkey configurée", `Passkey « ${x.nom || "sans nom"} » ajoutée à ton compte.` + SINON],
  passkey_off: (x) => ["⚠️ Passkey retirée", `Passkey « ${x.nom || "sans nom"} » retirée de ton compte.` + SINON],
  sso_lie: (x) => [`🔗 Compte ${NOMS[x.fournisseur] ?? x.fournisseur} relié`, `Un compte ${NOMS[x.fournisseur] ?? x.fournisseur}${x.email ? ` (${x.email})` : ""} peut maintenant se connecter à ton compte CAO.` + SINON],
  sso_delie: (x) => [`🔗 Compte ${NOMS[x.fournisseur] ?? x.fournisseur} retiré`, "Il ne permet plus de te connecter." + SINON],
  mdp: () => ["🔒 Mot de passe modifié", "Ton mot de passe vient d'être changé, et les autres appareils ont été déconnectés." + SINON],
  mdp_ajout: () => ["🔒 Mot de passe défini", "Ton compte peut maintenant se connecter avec ton e-mail et ce mot de passe." + SINON],
};

/** Envoie une alerte (ne lève jamais) */
export async function alerteSecurite(compteId, evt, x = {}) {
  try {
    const t = TEXTES[evt]?.(x);
    if (!t || !compteId) return null;
    const abonnes = db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(compteId);
    return await envoyer({ cle: `secu-${compteId}-${evt}-${Date.now()}`, theme: "securite", titre: t[0], texte: t[1], lien: x.lien ?? "/compte/securite", abonnes, compte_id: compteId });
  } catch (e) { console.error("alerte sécurité", e); return null; }
}

/** Chaque nuit : comptes sans visite connectée depuis 30 jours, sessions et clés d'assistant supprimées ; rappel à 25 jours si le compte a une clé */
export async function purgerJetonsInactifs() {
  const vu = "coalesce(c.vu_le, c.cree_le)", cles = "EXISTS (SELECT 1 FROM mcp_jetons m WHERE m.compte_id = c.id)";
  const morts = db.prepare(`SELECT c.id FROM comptes c WHERE ${vu} <= datetime('now', '-30 days') AND (${cles} OR EXISTS (SELECT 1 FROM sessions s WHERE s.compte_id = c.id))`).all();
  for (const { id } of morts) {
    db.prepare("DELETE FROM sessions WHERE compte_id = ?").run(id);
    db.prepare("DELETE FROM mcp_jetons WHERE compte_id = ?").run(id);
    await alerteSecurite(id, "jetons_purge");
  }
  const bientot = db.prepare(`SELECT c.id FROM comptes c WHERE ${vu} <= datetime('now', '-25 days') AND ${vu} > datetime('now', '-30 days') AND ${cles}
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.compte_id = c.id AND n.cle LIKE 'secu-%-jetons_rappel-%' AND n.envoyee_le > datetime('now', '-10 days'))`).all();
  for (const { id } of bientot) await alerteSecurite(id, "jetons_rappel", { lien: "/compte/securite#jetons" });
  return `jetons : ${morts.length} compte(s) inactif(s) purgé(s), ${bientot.length} rappel(s)`;
}

/** Vague d'échecs de connexion : tous les responsables sont prévenus (une fois par heure au plus) */
export async function alerterResponsables(n, bloquees = 0) {
  const { adminServeur } = await import("./auth.mjs");
  const ids = db.prepare("SELECT c.id, c.email, a.role FROM comptes c LEFT JOIN acces_console a ON a.compte_id = c.id WHERE c.email_verifie = 1").all().filter((c) => c.role === "admin" || adminServeur(c.email)).map((c) => c.id);
  for (const id of ids) await alerteSecurite(id, "echecs", { n, bloquees, lien: "/console/securite" });
}

/** Rappel « second facteur » : comptes sans passkey ni appli, 3 rappels au plus, un par semaine (après la synchro de nuit) */
export async function rappelsMfa() {
  const comptes = db.prepare(`SELECT c.id FROM comptes c WHERE c.totp IS NULL AND NOT EXISTS (SELECT 1 FROM passkeys p WHERE p.compte_id = c.id)
    AND c.cree_le < datetime('now', '-1 day')
    AND (SELECT COUNT(*) FROM notifications n WHERE n.compte_id = c.id AND n.cle LIKE 'secu-%-mfa_rappel-%') < 3
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.compte_id = c.id AND n.cle LIKE 'secu-%-mfa_rappel-%' AND n.envoyee_le > datetime('now', '-7 days'))`).all();
  for (const { id } of comptes) await alerteSecurite(id, "mfa_rappel");
  return `sécurité : ${comptes.length} rappel(s) de second facteur`;
}
