/**
 * Génère docs/reference-technique.md depuis le code : fichiers, pages, tables, variables, outils MCP, dépendances.
 * S'arrête en erreur si une brique n'est pas décrite ou si un lien de la documentation est cassé (lancé par deployer.sh).
 * Description d'un fichier : son commentaire d'en-tête, sinon la liste DESC ci-dessous.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const R = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (f) => readFileSync(join(R, f), "utf8");
const fichiers = (d) => readdirSync(join(R, d), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(R, join(e.parentPath, e.name))).sort();
const manques = [];

const DESC = {
  "scripts/mise-a-jour.html": "Page d'attente servie par nginx quand le site est arrêté, le temps d'une mise en ligne. Elle se recharge seule.",
  "scripts/deployer.sh": "Construit, teste et met en ligne. Au moindre échec, rien n'est publié.",
  "src/middleware.ts": "Contrôles appliqués à chaque requête : adresses bloquées, limite des fiches nageurs, accès à la console, langue, cache.",
  "src/components/CarteActivite.astro": "Carte d'une activité du club.",
  "src/components/Tete.astro": "En-tête de page : surtitre, titre et introduction.",
  "src/data/communes-idf.json": "Communes d'Île-de-France, pour situer les compétitions.",
  "src/data/vacances.ts": "Vacances scolaires et date du jour à Paris.",
  "src/layouts/Base.astro": "Gabarit commun du site : en-tête, menus, pied de page, thème, métadonnées.",
  "src/layouts/Legal.astro": "Gabarit des pages légales.",
  "src/lib/auth.mjs": "Comptes, mots de passe, sessions, second facteur, codes de secours, droits, limites d'essais, contrôle de l'origine.",
  "src/lib/console.mjs": "Rôle dans la console, liste des accès et compteurs « à traiter ».",
  "src/lib/db.mjs": "Ouverture de la base SQLite, tables FFN et comptes, enregistrement des fiches et des compétitions.",
  "src/pages/404.astro": "Page introuvable.",
  "src/pages/index.astro": "Accueil.",
  "src/pages/club.astro": "Présentation du club.",
  "src/pages/calendrier.astro": "Calendrier des compétitions.",
  "src/pages/competition.astro": "Natation course : chiffres, classements et résultats du club.",
  "src/pages/partenaires.astro": "Partenaires du club.",
  "src/pages/contact.astro": "Questions fréquentes et formulaire de contact.",
  "src/pages/conditions.astro": "Conditions d'utilisation et de vente.",
  "src/pages/confidentialite.astro": "Politique de confidentialité.",
  "src/pages/mentions-legales.astro": "Mentions légales.",
  "src/pages/activites/index.astro": "Liste des activités.",
  "src/pages/activites/[slug].astro": "Détail d'une activité.",
  "src/pages/actualites.astro": "Actualités : vie du club et résultats.",
  "src/pages/actualites/resultats/[idcpt].astro": "Résultats du club à une compétition.",
  "src/pages/actualites/resultats/[idcpt]/visuel.png.ts": "Image à partager d'une compétition.",
  "src/pages/boutique/index.astro": "Boutique : articles et panier.",
  "src/pages/boutique/commander.ts": "Transforme le panier en commande.",
  "src/pages/boutique/commande/[ref].astro": "Suivi d'une commande et QR code de retrait.",
  "src/pages/inscriptions.astro": "Informations pratiques sur les inscriptions.",
  "src/pages/inscription.astro": "Inscription en ligne : nageur, groupe, dossier.",
  "src/pages/inscription/[ref].astro": "Suivi d'un dossier d'inscription.",
  "src/pages/compte/index.astro": "Connexion et création de compte.",
  "src/pages/compte/nageurs.astro": "Mon espace : fiche, nageurs, agenda, messages, notifications, compte.",
  "src/pages/compte/nageur/[iuf].astro": "Détail d'un nageur dans Mon espace.",
  "src/pages/compte/inscriptions.astro": "Inscriptions du compte.",
  "src/pages/compte/commandes.astro": "Commandes du compte.",
  "src/pages/compte/deconnexion.ts": "Ferme la session.",
  "src/pages/console/boutique.astro": "Console boutique · commandes : paiement, annulation, retrait par code.",
  "src/pages/console/inscriptions.astro": "Console : inscriptions, groupes, places, tarifs et liste d'attente.",
  "src/pages/console/export.csv.ts": "Export CSV des inscriptions d'une saison.",
  "src/pages/nageurs/index.astro": "Liste et recherche des nageurs.",
  "src/pages/nageurs/[iuf].astro": "Fiche publique d'un nageur.",
  "src/pages/nageurs/[iuf]/visuel.png.ts": "Image à partager d'un nageur.",
  "src/pages/nageurs/badges.astro": "Explication des badges.",
  "src/pages/nageurs/comparer.astro": "Comparateur de nageurs.",
};
const TABLES = {
  abonnements: "Appareils abonnés aux notifications et thèmes choisis", acces_console: "Rôles donnés dans la console", actus_club: "Actualités « Vie du club »",
  badges_notifies: "Badges déjà annoncés", chronos: "Historique complet des temps FFN", classements_club: "Rang du club par saison et par niveau",
  coach_fils: "Conversations entraîneur et compte", coach_fils_v2: "Table de passage, utilisée une fois pour séparer les anciennes conversations", coach_msgs: "Messages de ces conversations",
  codes_secours: "Empreintes des codes de secours", commandes: "Commandes de la boutique", competitions: "Compétitions FFN connues", compets_club: "Compétitions créées par les entraîneurs",
  comptes: "Comptes du site et préférences", convocations: "Nageurs convoqués et réponses", courses: "Courses du club à chaque compétition", creneaux: "Horaires des groupes d'inscription",
  demandes_retrait: "Demandes de masquage d'une fiche", encadrements: "Ancien lien entre entraîneurs et groupes", entraineurs: "Fiches des entraîneurs", essais: "Compteurs qui limitent les essais",
  etapes: "Connexions en attente du second facteur", groupes: "Groupes proposés à l'inscription", groupes_saison: "Groupes d'entraînement d'une saison", groupes_saison_membres: "Nageurs de ces groupes",
  identites: "Comptes Google, Apple, Microsoft ou Facebook reliés", incidents: "Disqualifications, forfaits et abandons", incidents_lus: "Compétitions dont les incidents ont été lus",
  inscriptions: "Dossiers d'inscription", ip_bloquees: "Adresses IP bloquées", journal_auth: "Journal de sécurité", liaisons: "Lien vérifié entre un compte et une fiche",
  liaisons_preapprouvees: "Liens importés par CSV, en attente du compte", lignes_commande: "Articles d'une commande", listes_diffusion: "Listes personnelles d'un entraîneur", listes_diffusion_membres: "Nageurs de ces listes",
  mails: "File d'envoi et trace des e-mails", mcp_jetons: "Empreintes des clés d'assistant IA", mcp_journal: "Appels d'IA aux outils de la console", membres: "Personnes inscrites par un compte",
  messages_contact: "Messages du formulaire de contact", mouvements_stock: "Historique du stock", nageurs: "Fiches FFN", notifications: "Notifications envoyées ou affichées", objectifs: "Temps visés",
  paniers: "Panier enregistré d'un compte", passkeys: "Clés publiques des passkeys", payeurs: "Comptes qui ont inscrit un nageur, à confirmer", perfs: "Meilleures performances FFN", produits: "Articles de la boutique",
  profils: "Compléments publics d'une fiche : photo, bio, liens", progres: "Records personnels battus", qualifs: "Qualifications publiées par la FFN", records_notifies: "Records du club déjà annoncés", rappels: "Rappels d'exercices choisis par un appareil : adresse de notification, jours et heures",
  reglages: "Réglages du site et marqueurs internes", relais: "Relais du club", relais_lus: "Compétitions dont les relais ont été lus", relais_membres: "Nageurs et temps d'un relais",
  reponses_contact: "Réponses aux messages de contact", sessions: "Appareils connectés (empreinte du jeton)", stocks: "Stock physique par taille ou couleur", suivis: "Nageurs suivis par un compte", synchros: "Journal des synchronisations FFN",
};
const ENV = {
  CAO_ADMINS: "Adresses des responsables fixés sur le serveur", CAO_DB: "Chemin de la base", CAO_URL: "Adresse publique du site", CAO_CLE_MFA: "Secret : chiffre les applications de codes et les codes de secours",
  CAO_GOOGLE_ID: "Connexion Google", CAO_GOOGLE_SECRET: "Secret : connexion Google", CAO_APPLE_ID: "Connexion Apple (Services ID)", CAO_APPLE_EQUIPE: "Connexion Apple (Team ID)", CAO_APPLE_CLE_ID: "Connexion Apple (Key ID)", CAO_APPLE_CLE: "Secret : clé Apple .p8",
  CAO_MICROSOFT_ID: "Connexion Microsoft", CAO_MICROSOFT_SECRET: "Secret : connexion Microsoft", CAO_FACEBOOK_ID: "Connexion Facebook", CAO_FACEBOOK_SECRET: "Secret : connexion Facebook",
  CAO_SMTP_URL: "Secret : boîte d'envoi des e-mails", CAO_MAIL_FROM: "Expéditeur des e-mails", CAO_MAIL_FICHIER: "Développement et tests : écrit les e-mails dans un fichier", CAO_ENV_FICHIER: "Fichier modifié par configurer-mail.mjs",
  CAO_INSCRIPTIONS: "Paiement : demo (par défaut) ou reel", CAO_INSTAGRAM_FLUX: "Flux Instagram de l'accueil", CAO_INSTAGRAM_WIDGET: "Widget Instagram de l'accueil",
  CAO_MAX_REQUETES: "Requêtes FFN par nuit (600)", CAO_MAX_COMPETS: "Compétitions lues par passage", CAO_PAUSE_MS: "Pause entre deux requêtes FFN",
};

const cellule = (s) => s.replace(/\s+/g, " ").trim().replace(/\|/g, "\\|").replace(/</g, "&lt;");
/** Commentaire placé avant le code (les imports et prerender peuvent le précéder) */
function description(f) {
  if (DESC[f]) return DESC[f];
  const m = /^(?:#!.*\n|---\n|import [^\n]*\n|export const prerender[^\n]*\n|\s*\n)*\/\*\*([\s\S]*?)\*\//.exec(lire(f));
  if (!m) { manques.push("fichier sans description : " + f); return ""; }
  const t = m[1].replace(/^\s*\* ?/gm, "").replace(/\s+/g, " ").trim();
  return t.length > 420 ? t.slice(0, 420).replace(/\s\S*$/, "") + "…" : t;
}
const table = (tetes, lignes) => ["| " + tetes.join(" | ") + " |", "|" + tetes.map(() => "---").join("|") + "|", ...lignes.map((l) => "| " + l.join(" | ") + " |")].join("\n");
const liste = (d, garder = () => true) => table(["Fichier", "Rôle"], fichiers(d).filter(garder).map((f) => ["`" + f + "`", cellule(description(f))]));
const adresse = (f) => "/" + f.replace(/^src\/pages\//, "").replace(/\.(astro|ts)$/, "").replace(/(^|\/)index$/, "").replace(/\[\.\.\.(\w+)\]/g, "<$1…>").replace(/\[(\w+)\]/g, "<$1>");

const source = [...fichiers("src"), ...fichiers("scripts")].filter((f) => /\.(astro|m?js|cjs|ts)$/.test(f));
const tables = new Map(), variables = new Map();
for (const f of source) {
  const s = lire(f);
  if (f.startsWith("src/")) for (const [, t] of s.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/g)) if (!tables.has(t)) tables.set(t, f);
  if (f !== "scripts/generer-doc.mjs") for (const [v] of s.matchAll(/\bCAO_[A-Z]+(?:_[A-Z]+)*\b/g)) variables.set(v, (variables.get(v) ?? new Set()).add(f));
}
for (const t of tables.keys()) if (!TABLES[t]) manques.push("table sans description : " + t);
for (const v of variables.keys()) if (!ENV[v]) manques.push("variable sans description : " + v + " (" + [...variables.get(v)].join(", ") + ")");
const outils = (f, role) => [...lire(f).matchAll(/\bname: "([a-z_]+)"(?:, externe: true)?(?:, role: "(\w+)")?,\s*description: "((?:[^"\\]|\\.)*)"/g)].map((m) => ["`" + m[1] + "`", m[2] === "admin" ? "Responsable" : m[2] ? "Console" : role, cellule(JSON.parse('"' + m[3] + '"'))]);
const mcp = [...outils("src/lib/mcp.mjs", "Tous"), ...outils("src/lib/mcp-console.mjs", "Console")];
const pkg = JSON.parse(lire("package.json"));
const code = (s) => "`" + s + "`";

const sortie = [
  "---\nordre: 18\ntitre: \"Référence technique\"\nresume: \"Liste générée depuis le code : fichiers, pages, tables, variables, outils MCP.\"\n---\n\n# Référence technique",
  "Page générée par `scripts/generer-doc.mjs` : ne pas la modifier à la main. Pour changer une description, modifier le commentaire en tête du fichier concerné, ou les listes du script.",
  "## Pages et routes", table(["Adresse", "Fichier", "Rôle"], fichiers("src/pages").map((f) => [code(adresse(f)), code(f), cellule(description(f))])),
  "Les pages publiques existent aussi en anglais sous `/en`.",
  "## Règles métier", liste("src/lib"),
  "## Composants", liste("src/components"),
  "## Gabarits", liste("src/layouts"),
  "## Contenus", liste("src/data"),
  "## Scripts du navigateur", liste("src/scripts"),
  "## Middleware", table(["Fichier", "Rôle"], [[code("src/middleware.ts"), cellule(description("src/middleware.ts"))]]),
  "## Scripts du serveur", liste("scripts"),
  "## Tables de la base", table(["Table", "Contenu", "Créée dans"], [...tables].sort(([a], [b]) => a.localeCompare(b)).map(([t, f]) => [code(t), TABLES[t] ?? "", code(f)])),
  "## Variables d'environnement", "Les valeurs ne figurent jamais ici.", table(["Variable", "Rôle"], [...variables.keys()].sort().map((v) => [code(v), ENV[v] ?? ""])),
  "## Outils MCP", table(["Outil", "Accès", "Rôle"], mcp),
  "## Dépendances", table(["Paquet", "Version"], Object.entries(pkg.dependencies).map(([n, v]) => [code(n), v])),
].join("\n\n") + "\n";
if (mcp.length < 15) manques.push("outils MCP mal lus : " + mcp.length);
writeFileSync(join(R, "docs/reference-technique.md"), sortie);

// Liens entre les pages, ancres comprises
const ancre = (t) => t.toLowerCase().replace(/`/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
for (const f of ["README.md", ...fichiers("docs").filter((x) => x.endsWith(".md"))]) {
  const dossier = dirname(f);
  if (f !== "README.md" && !/^---\nordre: \d+\ntitre: "[^"]+"\nresume: "[^"]+"\n---\n/.test(lire(f))) manques.push("en-tête incomplet : " + f);
  for (const [, cible, a] of lire(f).matchAll(/\]\((?!https?:|\/)([^)#]*)(?:#([^)]+))?\)/g)) {
    const c = cible ? join(dossier, cible) : f;
    if (c === "docs" || c === "docs/") continue;
    if (!existsSync(join(R, c))) manques.push("lien cassé dans " + f + " : " + cible);
    else if (a && !lire(c).split("\n").some((l) => /^#+ /.test(l) && ancre(l.replace(/^#+ /, "")) === a)) manques.push("ancre inconnue dans " + f + " : " + cible + "#" + a);
  }
}
if (manques.length) { console.error("Documentation incomplète :\n- " + manques.join("\n- ")); process.exit(1); }
console.log("Documentation : " + fichiers("docs").length + " pages, " + source.length + " fichiers de code, " + tables.size + " tables, " + mcp.length + " outils MCP.");
