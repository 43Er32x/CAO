/**
 * Notifications de la boutique :
 * - « Mes commandes » (personnel) : chaque statut d'une commande, envoyé au compte qui a commandé ;
 * - « Boutique du club » (au choix) : nouvel article, article de retour en stock.
 */
import { db } from "./db.mjs";
import { envoyer } from "./notifs.mjs";
// Chargé aussi par le script de nuit (node seul, sans .ts) : infos de permanence recopiées de src/data/club.ts
const CLUB = { permanence: "lundi et vendredi, 18 h – 20 h (hors vacances scolaires)", permanenceLieu: "local du CAO, 1er étage de la piscine d'Orsay" };

const euros = (c) => `${(Number(c ?? 0) / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;

function contenu(evt, c) {
  const r = c.reference, t = euros(c.total), quoi = c.resume ? ` (${c.resume})` : "";
  switch (evt) {
    case "a_payer": return [`🛍 Commande ${r} enregistrée`, `${t}${quoi} : à régler par carte, ou au retrait à la permanence.`];
    case "permanence": return [`🛍 Commande ${r} : règlement au retrait`, `Noté : tu régleras ${t} à la permanence (${CLUB.permanence}).`];
    case "payee": return [`✅ Paiement reçu · commande ${r}`, `${t} réglés. Un article${quoi} est en cours de réassort : tu seras prévenu dès que ta commande sera prête.`];
    case "payee_prete": return [`✅ Paiement reçu · commande ${r} prête !`, `${t} réglés. À retirer à la permanence (${CLUB.permanence}) : montre le QR code de ta commande, il valide la remise.`];
    case "prete": return [`📦 Ta commande ${r} est prête !`, `À retirer à la permanence : ${CLUB.permanence}, ${CLUB.permanenceLieu}. Montre le QR code de ta commande : il valide la remise.`];
    case "retiree": return [`🙌 Commande ${r} retirée`, "Merci pour ton soutien au club ! À bientôt au bord des bassins."];
    case "annulee": return [`🚫 Commande ${r} annulée`, `La commande de ${t} est annulée. Une question ? Contacte le club.`];
    case "rappel": return [`⏰ Commande ${r} en attente de paiement`, `${t} restent à régler (par carte, ou au retrait à la permanence). Sans nouvelle, le club pourra l'annuler.`];
    default: return null;
  }
}

/** Notification d'un statut de commande (ne lève jamais) */
export async function notifierCommande(id, evt) {
  try {
    const c = db.prepare(`SELECT c.*, (SELECT GROUP_CONCAT(quantite || ' × ' || nom, ', ') FROM lignes_commande WHERE commande_id = c.id) resume FROM commandes c WHERE c.id = ?`).get(Number(id));
    const t = c && contenu(evt, c);
    if (!t) return null;
    const abonnes = db.prepare("SELECT * FROM abonnements WHERE compte_id = ? AND (',' || themes || ',') LIKE '%,commandes,%'").all(c.compte_id);
    return await envoyer({ cle: `cmd-${c.id}-${evt}-${Date.now()}`, theme: "commandes", titre: t[0], texte: t[1].slice(0, 240), lien: `/boutique/commande/${r(c)}`, abonnes, compte_id: c.compte_id });
  } catch (e) { console.error("notification commande", e); return null; }
}
const r = (c) => c.reference;

/** Nouvel article (ou de retour) dans la boutique : thème « Boutique du club », une fois par article et par événement */
export async function annoncerArticle(produitId, evt = "nouveau") {
  try {
    const p = db.prepare("SELECT * FROM produits WHERE id = ? AND actif = 1").get(Number(produitId));
    if (!p) return null;
    const titre = evt === "stock" ? `🛍 De retour en stock : ${p.nom}` : `🛍 Nouveau dans la boutique : ${p.nom}`;
    const texte = `${euros(p.prix)}${p.description ? ` · ${p.description}` : ""}`.slice(0, 200);
    return await envoyer({ cle: `boutique-${evt}-${p.id}-${evt === "stock" ? Date.now() : "1"}`, theme: "boutique", titre, texte, lien: `/boutique#p-${p.id}` });
  } catch (e) { console.error("annonce boutique", e); return null; }
}

/** Relance (après la synchro de nuit) : commande non réglée depuis 5 jours (hors règlement au retrait), une seule fois */
export async function relancerCommandes() {
  const cs = db.prepare(`SELECT id FROM commandes WHERE statut = 'a_payer' AND COALESCE(paiement, '') <> 'permanence' AND cree_le < datetime('now', '-5 days')
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.cle LIKE 'cmd-' || commandes.id || '-rappel-%')`).all();
  for (const { id } of cs) await notifierCommande(id, "rappel");
  return `boutique : ${cs.length} relance(s) de commande`;
}
