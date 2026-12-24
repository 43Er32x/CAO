/**
 * Notifications « Mes inscriptions » : chaque étape du dossier d'inscription, envoyée au compte qui a inscrit
 * (push sur ses appareils abonnés au thème, et toujours visible dans son centre de notifications).
 */
import { db } from "./db.mjs";
import "./inscriptions.mjs"; // crée les tables avant les requêtes ci-dessous (base neuve)
import { envoyer } from "./notifs.mjs";
import { synchroniserInscriptions } from "./groupes-saison.mjs";
import { prevenirNageurs } from "./identite.mjs";

// Place réservée 7 jours quand l'inscription passe « à payer » ; sans paiement, annulation automatique
export const DELAI_PAIEMENT_JOURS = 7;
try { db.exec("ALTER TABLE inscriptions ADD COLUMN echeance TEXT"); } catch {}
db.prepare(`UPDATE inscriptions SET echeance = datetime('now', '+${DELAI_PAIEMENT_JOURS} days') WHERE statut = 'a_payer' AND echeance IS NULL`).run();
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** « lundi 30 décembre à 7 h » (heure de Paris) */
export const echeanceFr = (e) => {
  if (!e) return "";
  const d = new Date(e.replace(" ", "T") + "Z");
  const p = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "numeric", hour: "numeric" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${MOIS[Number(p.month) - 1]} à ${Number(p.hour)} h`;
};
const poserEcheance = (id) => db.prepare(`UPDATE inscriptions SET echeance = datetime('now', '+${DELAI_PAIEMENT_JOURS} days') WHERE id = ? AND statut = 'a_payer'`).run(id);
const euros = (c) => `${(Number(c ?? 0) / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;

/** Textes de chaque étape. i : inscription + prenom, groupe, creneau ; x : détails (motif, ancien groupe) */
function contenu(evt, i, x = {}) {
  const p = i.prenom, g = i.groupe, m = euros(i.montant);
  const reserve = ` Ta place est réservée jusqu'au ${echeanceFr(i.echeance)} : sans paiement, la candidature sera annulée automatiquement.`;
  switch (evt) {
    case "test": return [`📝 ${p} · candidature reçue`, `${g} : en attente de validation du niveau par l'entraîneur du groupe. Il te proposera un test.`];
    case "attente": return [`⏳ ${p} · liste d'attente`, `Le groupe ${g} est complet : ${p} est sur liste d'attente. Tu seras prévenu dès qu'une place se libère.`];
    case "a_payer": return [`💳 ${p} · inscription en attente de paiement`, `${g} : ${m} à régler en ligne (CB, en 1 ou 3 fois) ou à la permanence.${reserve}`];
    case "valide": return [`✅ ${p} · niveau validé !`, `L'entraîneur a validé le niveau pour ${g}. Dernière étape : le paiement (${m}).${reserve}`];
    case "refuse": return [`❌ ${p} · niveau insuffisant pour ${g}`, `La candidature n'a pas été retenue${x.motif ? `. Motif : ${x.motif.replace(/[.!]?$/, ".")}` : "."} Contacte le club pour trouver le groupe adapté.`];
    case "oriente": return [`🔀 ${p} · réorienté vers ${g}`, i.statut === "test"
      ? `Candidature transférée${x.ancien ? ` depuis ${x.ancien}` : ""} : en attente de validation par l'entraîneur de ${g}.`
      : `Candidature transférée${x.ancien ? ` depuis ${x.ancien}` : ""}. Nouveau tarif : ${m}, il reste à régler.${reserve}`];
    case "place": return [`🎉 ${p} · une place s'est libérée !`, `${p} peut rejoindre ${g} : règle ${m} pour confirmer la place.${reserve}`];
    case "payee": return [`🏊 Bienvenue au CAO, ${p} !`, `Inscription finalisée pour ${g}${i.creneau ? ` (${i.creneau})` : ""}. À bientôt sur le bord des bassins du CAO !`];
    case "annulee": return [`🚫 ${p} · inscription annulée`, `${g} : l'inscription a été annulée. Une question ? Contacte le club.`];
    case "rappel": return [`⏰ ${p} · plus que 2 jours pour payer`, `${g} : ${m} restent à régler avant le ${echeanceFr(i.echeance)}, sinon la candidature sera annulée automatiquement et la place proposée à la liste d'attente.`];
    case "expiree": return [`⌛ ${p} · candidature annulée faute de paiement`, `${g} : le paiement n'a pas été reçu dans les ${DELAI_PAIEMENT_JOURS} jours, la place a été libérée. Tu peux refaire une demande si des places restent disponibles.`];
    default: return null;
  }
}

/** À chaque étape, le nageur entre dans son groupe d'entraînement (ou en sort) tout de suite */
export async function placerInscrits(saison) {
  try { synchroniserInscriptions(saison); await prevenirNageurs(); } catch (e) { console.error("placement des inscrits", e); }
}

/** Envoie la notification d'une étape (ne lève jamais : une notification ratée ne doit pas bloquer l'inscription) */
export async function notifierDossier(id, evt, x = {}, { push = true } = {}) {
  const saison = db.prepare("SELECT saison FROM inscriptions WHERE id = ?").get(Number(id))?.saison;
  if (saison) await placerInscrits(saison);
  try {
    // Passage « à payer » : la place est réservée 7 jours à partir de maintenant
    if (["a_payer", "valide", "place", "oriente"].includes(evt)) poserEcheance(Number(id));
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

/**
 * Échéances de paiement (toutes les 10 minutes dans le serveur, et après la synchro de nuit) :
 * - 2 jours avant : une relance ;
 * - échéance passée : annulation automatique, et la place va au premier de la liste d'attente du groupe.
 */
export async function relancerPaiements() {
  const base = "FROM inscriptions WHERE statut = 'a_payer' AND echeance IS NOT NULL";
  const relances = db.prepare(`SELECT id ${base} AND echeance > datetime('now') AND echeance <= datetime('now', '+2 days')
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.cle LIKE 'insc-' || inscriptions.id || '-rappel-%' AND n.envoyee_le >= datetime(inscriptions.echeance, '-${DELAI_PAIEMENT_JOURS} days'))`).all();
  for (const { id } of relances) await notifierDossier(id, "rappel");
  const expirees = db.prepare(`SELECT id, groupe_id, saison ${base} AND echeance <= datetime('now')`).all();
  let promus = 0;
  for (const e of expirees) {
    db.prepare("UPDATE inscriptions SET statut = 'annulee', note_club = trim(COALESCE(note_club, '') || char(10) || ?) WHERE id = ? AND statut = 'a_payer'").run(`Annulée automatiquement le ${new Date().toLocaleDateString("fr-FR")} : paiement non reçu dans les ${DELAI_PAIEMENT_JOURS} jours.`, e.id);
    await notifierDossier(e.id, "expiree");
    const suivant = db.prepare("SELECT id FROM inscriptions WHERE groupe_id = ? AND saison = ? AND statut = 'attente' ORDER BY id LIMIT 1").get(e.groupe_id, e.saison);
    if (suivant) { db.prepare("UPDATE inscriptions SET statut = 'a_payer', paiement = NULL WHERE id = ?").run(suivant.id); await notifierDossier(suivant.id, "place"); promus++; }
  }
  // Rattrapage : entraîneur affecté ou fiche FFN apparue depuis l'inscription
  for (const { saison } of db.prepare("SELECT DISTINCT saison FROM inscriptions WHERE saison >= CAST(strftime('%Y', 'now') AS INTEGER)").all()) await placerInscrits(saison);
  return `dossiers : ${relances.length} relance(s), ${expirees.length} annulation(s) faute de paiement, ${promus} place(s) proposée(s) à la liste d'attente`;
}

// Dans le serveur du site : vérification toutes les 10 minutes (sans retenir un script qui se termine)
if (!globalThis.__caoEcheances) {
  globalThis.__caoEcheances = setInterval(() => relancerPaiements().catch((e) => console.error("échéances", e)), 10 * 60 * 1000);
  globalThis.__caoEcheances.unref?.();
}
