/**
 * Traduction anglaise des textes venus du code commun (src/lib) : messages d'erreur, statuts, jours, échéances, montants, articles d'exemple.
 * Les modules de src/lib restent en français (console, notifications) ; les pages passent leurs messages par traduireMessage().
 * Utilisable côté serveur et dans le navigateur (aucune dépendance).
 */
import { localeDe, type Langue } from "./i18n";

const MESSAGES: Record<string, string> = {
  // Fiche, liaison, objectifs
  "Lien Strava invalide : colle le lien de ton profil (strava.app.link/… ou strava.com/athletes/…).": "Invalid Strava link: paste your profile link (strava.app.link/… or strava.com/athletes/…).",
  "Ta bio dépasse 140 caractères.": "Your bio is longer than 140 characters.",
  "Pas de lien, d'adresse e-mail ni de numéro de téléphone dans la bio.": "No links, e-mail addresses or phone numbers in the bio.",
  "Compte Instagram invalide : indique ton @pseudo.": "Invalid Instagram account: enter your @username.",
  "Cette fiche est déjà liée à un autre compte : parles-en à ton entraîneur.": "This profile is already linked to another account: talk to your coach.",
  "Ton compte est déjà lié (ou en cours de liaison) à une autre fiche.": "Your account is already linked (or being linked) to another profile.",
  "Cette demande n'est pas à toi de confirmer.": "This request is not yours to confirm.",
  "Profil introuvable, ou déjà relié à sa fiche.": "Profile not found, or already linked to its FFN record.",
  "Trop d'essais : réessaie dans un quart d'heure.": "Too many attempts: try again in 15 minutes.",
  "Le numéro de licence FFN (IUF) est un nombre de 5 à 10 chiffres.": "The FFN licence number (IUF) is a 5 to 10 digit number.",
  "Choisis un temps entre 15 secondes et 1 heure.": "Choose a time between 15 seconds and 1 hour.",
  "Objectif introuvable.": "Goal not found.",
  "Seuls le nageur et ses parents (fiche liée) peuvent fixer ses objectifs.": "Only the swimmer and their parents (linked profile) can set goals.",
  "Épreuve inconnue.": "Unknown event.",
  "Un seul objectif à la fois : bats-le ou retire-le pour en fixer un autre.": "One goal at a time: beat it or remove it before setting another.",
  "Il y a déjà un objectif en cours sur cette épreuve : retire-le d'abord.": "There is already a goal for this event: remove it first.",
  // Messages, convocations
  "Écris ton message.": "Write your message.", "Écris ta réponse.": "Write your reply.", "Réponse vide.": "Empty reply.",
  "Conversation introuvable.": "Conversation not found.", "Échange introuvable.": "Conversation not found.",
  "Ton lien avec ce nageur doit d'abord être confirmé (par lui, ou par le club).": "Your link with this swimmer must be confirmed first (by them, or by the club).",
  "Choisis un entraîneur.": "Choose a coach.", "Réponse invalide.": "Invalid answer.", "Convocation introuvable.": "Call-up not found.", "Cette compétition est annulée.": "This competition has been cancelled.",
  // Boutique
  "Ton panier est vide.": "Your basket is empty.", "Commande introuvable.": "Order not found.",
  // Connexion
  "Passkey refusée.": "Passkey refused.", "Passkey inconnue pour ce site.": "This passkey is not known on this site.",
  "La connexion a expiré ou a été interrompue. Réessaie.": "Sign-in expired or was interrupted. Try again.",
  "Réponse invalide du serveur.": "Invalid response from the server.", "Erreur.": "Error.",
  "Requête refusée. Recharge la page.": "Request refused. Reload the page.", "Trop d'essais. Réessaie dans un quart d'heure.": "Too many attempts. Try again in 15 minutes.", "Requête invalide.": "Invalid request.",
  "La demande a expiré. Réessaie.": "The request has expired. Try again.", "Connecte-toi d'abord.": "Sign in first.", "Ce compte a déjà un second facteur : reconnecte-toi.": "This account already has a second factor: sign in again.",
  "Confirme d'abord ton identité (en haut de la page Sécurité).": "Confirm your identity first (at the top of the Security page).", "Action inconnue.": "Unknown action.", "Cette passkey est déjà enregistrée.": "This passkey is already registered.", "Passkey refusée. Réessaie.": "Passkey refused. Try again.",
  // Fêtes, calendrier
  "Joyeux Noël à tous les nageurs et à leurs familles !": "Merry Christmas to all our swimmers and their families!", "Bonne année ! Que la saison soit pleine de records.": "Happy New Year! May the season be full of records.", "Joyeuse Saint-Valentin !": "Happy Valentine's Day!",
  "Joyeuses Pâques !": "Happy Easter!", "Bel été ! Rendez-vous à la rentrée.": "Have a great summer! See you in September.", "Joyeux Halloween ! Attention aux requins-zombies dans le grand bain…": "Happy Halloween! Beware of the zombie sharks in the deep end…",
  "lieu à déterminer": "venue to be confirmed",
  // Statuts
  "Test de niveau à passer": "Level test to take", "Liste d'attente": "Waiting list", "En attente de paiement": "Awaiting payment", "Inscription validée": "Registration confirmed", "Annulée": "Cancelled",
  "À régler": "Payment due", "Payée · en attente de stock": "Paid · waiting for stock", "Prête : à retirer à la permanence": "Ready: collect at the club office", "Retirée": "Collected",
  "En attente de réponse": "Awaiting reply", "Présent": "Attending", "Absent": "Absent",
  "Compte supprimé": "Deleted account", "Compte du nageur": "Swimmer's account", "Compte d'un parent": "A parent's account", "Compte qui gère l'inscription": "Account managing the registration", "Compte qui n'a plus accès": "Account that no longer has access",
  // Articles d'exemple de la boutique
  "Bonnet silicone CAO": "CAO silicone cap", "Bonnet en silicone noir, logo du club. Obligatoire en compétition.": "Black silicone cap with the club logo. Required at competitions.",
  "Maillot d'entraînement CAO": "CAO training swimsuit", "Maillot résistant au chlore, aux couleurs du club.": "Chlorine-resistant swimsuit in club colours.",
  "Sweat à capuche CAO": "CAO hoodie", "Sweat noir brodé CAO Natation, pour le bord du bassin et les déplacements.": "Black hoodie embroidered with CAO Natation, for the poolside and away trips.",
  "Tee-shirt du club": "Club T-shirt", "Tee-shirt technique, porté par les nageurs et les officiels en compétition.": "Technical T-shirt, worn by swimmers and officials at competitions.",
  "Sac filet": "Mesh bag", "Sac filet pour palmes, plaquettes et pull-buoy.": "Mesh bag for fins, paddles and pull buoy.",
  "Serviette microfibre CAO": "CAO microfibre towel", "Grande serviette microfibre, séchage rapide.": "Large, quick-drying microfibre towel.",
};
const MOTIFS: [RegExp, string][] = [
  [/^Déjà fait : le record perso est (.+)\. Vise plus vite !$/, "Already done: the personal best is $1. Aim faster!"],
  [/^Tu as déjà (\d+) commandes en attente de paiement : .*$/, "You already have $1 unpaid orders: pay or cancel them before placing a new one."],
  [/^Choisis une taille pour « (.+) »\.$/, "Choose a size for “$1”."], [/^Choisis une couleur pour « (.+) »\.$/, "Choose a colour for “$1”."],
  [/^(\w+) a refusé la connexion\.$/, "$1 refused the sign-in."], [/^(\w+) n'a pas renvoyé d'identifiant\.$/, "$1 did not return an identifier."],
  [/^(.+) · entraîneur$/, "$1 · coach"],
];
/** Texte connu du dictionnaire (sinon, écrit par le club : à marquer lang="fr" sur une page anglaise) */
export const estTraduit = (texte: string | null | undefined) => Object.hasOwn(MESSAGES, String(texte ?? ""));
/** Message, statut ou nom d'article dans la langue de la page ; renvoyé tel quel s'il n'est pas connu */
export function traduireMessage(l: Langue, texte: string | null | undefined): string {
  const s = String(texte ?? "");
  if (l !== "en" || !s) return s;
  if (Object.hasOwn(MESSAGES, s)) return MESSAGES[s];
  for (const [re, en] of MOTIFS) if (re.test(s)) return s.replace(re, en);
  return s;
}
/** Montant en centimes : « 300 € » / « €300.00 » (francais : la fonction euros() déjà utilisée par la page) */
export const montantEn = (l: Langue, centimes: number, francais: (c: number) => string) => (l === "en" ? (centimes / 100).toLocaleString("en-GB", { style: "currency", currency: "EUR" }) : francais(centimes));
const JOURS_EN: Record<string, string> = { lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday", vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday" };
/** Jours et heures dans un texte de créneau : « Lundi 18h – 19h30, mercredi » → « Monday 18:00 – 19:30, Wednesday » */
export const traduireCreneau = (l: Langue, texte: string | null | undefined) => {
  const s = String(texte ?? "");
  return l !== "en" ? s : s.replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?\b/gi, (j) => JOURS_EN[j.toLowerCase().replace(/s$/, "")])
    .replace(/\b(\d{1,2}) ?h ?(\d{2})?\b/g, (_, h, m) => h + ":" + (m ?? "00")).replace(/ et /g, " and ").replace(/ à /g, " to ");
};
/** Échéance enregistrée en UTC (AAAA-MM-JJ HH:MM:SS) : « Thursday 1 January at 11:00 » ; en français, utiliser echeanceFr() */
export const echeanceEn = (e: string | null | undefined) => {
  if (!e) return "";
  const d = new Date(e.replace(" ", "T") + "Z"), o = { timeZone: "Europe/Paris" } as const;
  return d.toLocaleDateString(localeDe("en"), { ...o, weekday: "long", day: "numeric", month: "long" }).replace(",", "") + " at " + d.toLocaleTimeString("en-GB", { ...o, hour: "2-digit", minute: "2-digit" });
};
