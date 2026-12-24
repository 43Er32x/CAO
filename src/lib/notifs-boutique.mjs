/**
 * Notifications de la boutique :
 * - « Mes commandes » (personnel) : chaque statut d'une commande, envoyé au compte qui a commandé ;
 * - « Boutique du club » (au choix) : nouvel article, article de retour en stock.
 */
import { db } from "./db.mjs";
import { aPrecommande, arriveesNonReglees } from "./boutique.mjs"; // crée aussi les tables (base neuve)
import { envoyer } from "./notifs.mjs";
// Chargé aussi par le script de nuit (node seul, sans .ts) : infos de permanence recopiées de src/data/club.ts
const CLUB = { permanence: "lundi et vendredi, 18 h – 20 h (hors vacances scolaires)", permanenceLieu: "local du CAO, 1er étage de la piscine d'Orsay" };

const euros = (c) => `${(Number(c ?? 0) / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;

/** Réservation des articles d'une commande non réglée : 7 jours, puis annulation automatique */
export const RESERVATION_JOURS = 7;
export const echeanceCommande = (c) => new Date(new Date(c.cree_le.replace(" ", "T") + "Z").getTime() + RESERVATION_JOURS * 864e5);
export const echeanceFr = (c) => echeanceCommande(c).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });

function contenu(evt, c) {
  const r = c.reference, t = euros(c.total), quoi = c.resume ? ` (${c.resume})` : "";
  // Précommande : payée d'avance, remise quand le stock arrive au club
  if (c.pre && evt === "a_payer") return [`🕒 Précommande ${r} enregistrée`, `${t}${quoi}. À régler avant le ${echeanceFr(c)}, par carte ou à la permanence. Tu recevras une notification dès qu'elle sera disponible au retrait.`];
  if (c.pre && evt === "permanence") return [`🕒 Précommande ${r} : règlement à la permanence`, `Tu régleras ${t} à la permanence (${CLUB.permanence}) avant le ${echeanceFr(c)}. Ta précommande sera alors confirmée.`];
  if (c.pre && evt === "payee") return [`✅ Paiement reçu · précommande ${r} confirmée`, `${t} réglés. Tu recevras une notification dès que ta commande${quoi} sera disponible au retrait.`];
  switch (evt) {
    case "arrivee": return [`📦 Ta précommande ${r} est arrivée !`, `${c.resume} : disponible au retrait. Il reste ${t} à régler avant le ${echeanceFr(c)}, par carte ou sur place à la permanence (${CLUB.permanence}).`];
    case "a_payer": return [`🛍 Commande ${r} enregistrée`, `${t}${quoi} : articles réservés jusqu'au ${echeanceFr(c)}. À régler par carte, ou au retrait à la permanence avant cette date.`];
    case "permanence": return [`🛍 Commande ${r} : règlement au retrait`, `Noté : tu régleras ${t} à la permanence (${CLUB.permanence}), avant le ${echeanceFr(c)} : sinon la réservation est annulée.`];
    case "payee": return [`✅ Paiement reçu · commande ${r}`, `${t} réglés. Un article${quoi} est en cours de réassort : tu seras prévenu dès que ta commande sera prête.`];
    case "payee_prete": return [`✅ Paiement reçu · commande ${r} prête !`, `${t} réglés. À retirer à la permanence (${CLUB.permanence}) : montre le QR code de ta commande, il valide la remise.`];
    case "prete": return [`📦 Ta commande ${r} est prête !`, `À retirer à la permanence : ${CLUB.permanence}, ${CLUB.permanenceLieu}. Montre le QR code de ta commande : il valide la remise.`];
    case "retiree": return [`🙌 Commande ${r} retirée`, "Merci pour ton soutien au club ! À bientôt au bord des bassins."];
    case "annulee": return [`🚫 Commande ${r} annulée`, `La commande de ${t} est annulée. Une question ? Contacte le club.`];
    case "rappel": return [`⏰ Commande ${r} : plus que 2 jours pour régler`, `${t} restent à régler. Les articles te sont réservés jusqu'au ${echeanceFr(c)} : sans paiement, la commande sera annulée automatiquement.`];
    case "expiree": return [`⌛ Commande ${r} annulée faute de paiement`, `Les articles étaient réservés une semaine : ils sont remis en vente. Tu peux repasser commande sur la boutique.`];
    default: return null;
  }
}

/** Notification d'un statut de commande (ne lève jamais) */
export async function notifierCommande(id, evt) {
  try {
    const c = db.prepare(`SELECT c.*, (SELECT GROUP_CONCAT(quantite || ' × ' || nom, ', ') FROM lignes_commande WHERE commande_id = c.id) resume FROM commandes c WHERE c.id = ?`).get(Number(id));
    if (c) c.pre = aPrecommande(c.id);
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
    return await envoyer({ cle: `boutique-${evt}-${p.id}-${Date.now()}`, theme: "boutique", titre, texte, lien: `/boutique#p-${p.id}` });
  } catch (e) { console.error("annonce boutique", e); return null; }
}

/** Stock arrivé pour des précommandes pas encore réglées : leurs clients sont prévenus (une fois). Renvoie le nombre de commandes. */
export async function annoncerArrivees() {
  const ids = arriveesNonReglees();
  for (const id of ids) await notifierCommande(id, "arrivee");
  return ids.length;
}

/** Commandes non réglées : rappel à J-2, annulation automatique au bout de 7 jours (articles remis en vente) */
export async function relancerCommandes() {
  const { annulerCommande, allouer } = await import("./boutique.mjs");
  const expirees = db.prepare(`SELECT id FROM commandes WHERE statut = 'a_payer' AND cree_le < datetime('now', ?)`).all(`-${RESERVATION_JOURS} days`);
  for (const { id } of expirees) {
    if (!annulerCommande(id)) continue;
    db.prepare("UPDATE commandes SET note = TRIM(COALESCE(note, '') || ' Annulée automatiquement : non réglée sous 7 jours.') WHERE id = ?").run(id);
    await notifierCommande(id, "expiree");
  }
  if (expirees.length) for (const x of allouer()) await notifierCommande(x, "prete");
  await annoncerArrivees();
  const rappels = db.prepare(`SELECT id FROM commandes WHERE statut = 'a_payer' AND cree_le < datetime('now', ?)
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.cle LIKE 'cmd-' || commandes.id || '-rappel-%')`).all(`-${RESERVATION_JOURS - 2} days`);
  for (const { id } of rappels) await notifierCommande(id, "rappel");
  return `boutique : ${expirees.length} commande(s) expirée(s), ${rappels.length} rappel(s)`;
}

// Vérification toutes les 10 minutes dans le serveur (en plus de la synchro de nuit)
if (!globalThis.__caoCommandesTimer) {
  globalThis.__caoCommandesTimer = setInterval(() => { relancerCommandes().catch((e) => console.error("relance commandes", e)); }, 10 * 60 * 1000);
  globalThis.__caoCommandesTimer.unref?.();
  // Et peu après un redémarrage
  setTimeout(() => { relancerCommandes().catch((e) => console.error("relance commandes", e)); }, 30 * 1000).unref?.();
}
