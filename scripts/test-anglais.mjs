/**
 * Contrôle de la version anglaise : ouvre chaque page publique et privée sous /en (visiteur, membre et parent fictifs, base jetable)
 * et relève les textes restés en français. Un contenu écrit par le club ou la FFN, volontairement en français, porte lang="fr".
 * Usage : pnpm build && node scripts/test-anglais.mjs [début d'adresse]. Dernière ligne : JSON, lue par test-acces.mjs.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const racine = join(dirname(fileURLToPath(import.meta.url)), ".."), dossier = mkdtempSync(join(tmpdir(), "cao-en-")), base = join(dossier, "t.db"), port = 4871, B = "http://127.0.0.1:" + port;
const h = (s) => createHash("sha256").update(s).digest("hex"), pause = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const srv = spawn(process.execPath, ["dist/server/entry.mjs"], { cwd: racine, stdio: "ignore", env: { PATH: process.env.PATH, HOST: "127.0.0.1", PORT: String(port), CAO_URL: B, CAO_DB: base, CAO_CLE_MFA: "ab".repeat(32), CAO_GOOGLE_ID: "x", CAO_GOOGLE_SECRET: "x" } });
const ouvrir = (chemin, session, corps) => fetch(B + chemin, { redirect: "manual", method: corps ? "POST" : "GET", body: corps ? new URLSearchParams(corps) : undefined, headers: { "user-agent": UA, origin: B, ...(session ? { cookie: session } : {}) } });

// Mots français qui n'existent pas en anglais ; un mot accentué en minuscules compte aussi
const MOTS = new Set("le la les des une est sont pour avec ton ta tes votre vos notre nos dans du et ou aux au par pas qui que ce cette ces mon ma mes sa ses tu te toi vous nous il elle ils aucun aucune jour jours mois semaine nageur nageurs nageuse fiche compte commande commandes groupe groupes piscine retour suivant voir envoyer annuler ajouter enregistrer modifier supprimer fermer ouvrir choisir choisis confirme confirmer payer paye saison compétition entraîneur entraînement inscrire inscris mot passe adresse taille couleur prix panier sécurité appareil sans sous vers chez tout tous toute toutes autre autres être nouveau nouvelle demande réponse aujourd hui demain hier lundi mardi mercredi jeudi vendredi samedi dimanche janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" "));
for (const m of ["mars", "sans", "passe", "prix", "pour", "sent", "ton", "sa", "ma", "te", "ou", "au"]) MOTS.delete(m); // ambigus ou noms propres
const ADMIS = /(CA ORSAY|Avenue du Maréchal|avenue du Maréchal|Le Coq Sportif|Le Chat\b|Savoir-Nager en Sécurité|de Lattre de Tassigny|Pass['’]sports de l['’]eau|Pass['’]compétition|Open d['’]été|Challenge national|Club Athlétique d['’]Orsay|Noé|Léa|Île-de-France|Fédération Française de Natation|Ministère|Français|Trésor Public|passe-sport|Pass['’ ]Sport|café|©)/gi;
const mot = (s) => { const x = s.replace(ADMIS, " ").replace(/https?:\S+|\S+@\S+/g, " "); return (x.match(/\p{L}+/gu) ?? []).find((m) => (MOTS.has(m.toLowerCase()) && !(m.length > 1 && m === m.toUpperCase())) || (/[éèêàùçœôîûâë]/.test(m) && m === m.toLowerCase())); };

const VIDES = new Set("area base br col embed hr img input link meta source track wbr".split(" ")), IGNORER = new Set(["script", "style", "svg"]);
/** Textes visibles et attributs lus par l'utilisateur, hors éléments lang="fr" */
function textes(html) {
  const pile = [], vus = [];
  let muet = 0, i = 0;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const ajouter = (t) => { const s = t.replace(/&#39;|&#x27;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); const m = s && !muet && mot(s); if (m) vus.push(s.slice(0, 160) + (s.length > 60 ? "  [" + m + "]" : "")); };
  for (let m; (m = re.exec(html)); ) {
    ajouter(html.slice(i, m.index)); i = re.lastIndex;
    if (!m[2]) continue;
    const nom = m[2].toLowerCase(), attr = m[3];
    if (m[1]) { while (pile.length) { const x = pile.pop(); if (x.muet) muet--; if (x.nom === nom) break; } continue; }
    if (IGNORER.has(nom)) { const fin = html.toLowerCase().indexOf("</" + nom, i); if (fin > 0) { re.lastIndex = html.indexOf(">", fin) + 1; i = re.lastIndex; } continue; }
    const fr = nom !== "html" && /\slang="fr"/.test(attr);
    if (!fr) for (const a of attr.matchAll(/\s(title|aria-label|placeholder|alt|data-confirmer|data-oui|data-label|data-valide|data-[a-z-]*(?:texte|message|titre))="([^"]*)"/g)) ajouter(a[2]);
    if (nom === "meta" && /(name|property)="(description|og:title|og:description)"/.test(attr)) ajouter(/content="([^"]*)"/.exec(attr)?.[1] ?? "");
    if (!VIDES.has(nom) && !/\/$/.test(attr)) { pile.push({ nom, muet: fr }); if (fr) muet++; }
  }
  return [...new Set(vus)];
}

const resultats = [];
try {
  for (let k = 0; k < 60; k++) { await pause(150); if (await ouvrir("/404").catch(() => null)) break; }
  for (const p of ["/boutique", "/compte", "/contact", "/nageurs", "/notifications", "/inscription", "/compte/nageurs", "/nageurs/990001", "/nageurs/comparer", "/console/messagerie", "/console/competitions", "/console", "/api/panier"]) await ouvrir(p).then((r) => r.text());
  await ouvrir("/mcp", null, {});
  const d = new DatabaseSync(base); d.exec("PRAGMA busy_timeout = 4000");
  const ins = (t, tout) => { const cols = new Set(d.prepare("PRAGMA table_info(" + t + ")").all().map((c) => c.name)), o = Object.fromEntries(Object.entries(tout).filter(([k]) => cols.has(k))); return Number(d.prepare("INSERT INTO " + t + " (" + Object.keys(o).join(",") + ") VALUES (" + Object.keys(o).map(() => "?").join(",") + ")").run(...Object.values(o)).lastInsertRowid); };
  const compte = (cle, prenom, plus = {}) => { const id = ins("comptes", { email: cle + "@example.com", prenom, hash: "x", email_verifie: 1, ...plus }); d.prepare("INSERT INTO sessions (jeton, compte_id, expire_le, eleve_le, vu_le, appareil) VALUES (?, ?, datetime('now', '+30 day'), datetime('now'), datetime('now'), 'Safari · iPhone')").run(h(cle), id); return id; };
  const lea = compte("s-lea", "Lea"), noe = compte("s-noe", "Noe", { email_verifie: 0 }), parent = compte("s-parent", "Pat"), coach = compte("s-coach", "Cam");
  compte("s-neuf", "");
  ins("acces_console", { compte_id: coach, role: "entraineur" }); const ent = ins("entraineurs", { nom: "Cam Dupont", compte_id: coach });
  const an = new Date().getFullYear(), saison = new Date().getMonth() >= 8 ? an + 1 : an, hier = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  for (const [iuf, nom, sexe] of [["990001", "MARTIN Lea", "F"], ["990002", "PETIT Noe", "M"], ["990003", "MARTIN Tom", "M"]]) {
    ins("nageurs", { iuf, nom, annee: 2012, sexe, club: "CA ORSAY", source: "club", nb_perfs: 2, cao_debut: "2020-10-01", cao_fin: hier, derniere: hier, histo_le: "2099-01-01 00:00:00" });
    for (const [ep, t, c] of [["50 NL", "29.85", 2985], ["100 Bra.", "1:25.40", 8540]]) {
      ins("perfs", { iuf, epreuve: ep, bassin: 25, temps: t, centiemes: c, age: 14, points: 880, lieu: "MASSY", date: hier, niveau: "DEP" });
      for (const a of [2024, 2025, 2026]) ins("chronos", { iuf, epreuve: ep, bassin: 25, temps: t, centiemes: c + (2026 - a) * 90, age: a - 2012, points: 800, lieu: "MASSY", date: a + "-11-15", niveau: "DEP", idcpt: "x" + a, club: "CA ORSAY" });
    }
  }
  ins("progres", { iuf: "990001", epreuve: "50 NL", bassin: 25, ancien: "30.75", nouveau: "29.85", gain: 90, date: hier });
  ins("liaisons", { compte_id: lea, iuf: "990001", role: "nageur", statut: "valide" }); ins("liaisons", { compte_id: noe, iuf: "990002", role: "nageur", statut: "attente", jeton: "exemple-en-0123456789" });
  for (const c of [lea, parent]) ins("suivis", { compte_id: c, iuf: "990001" });
  ins("objectifs", { iuf: "990001", compte_id: lea, epreuve: "50 NL", bassin: 25, cible: 2900, depart: 3075, public: 1 });
  const gr = [["natation-course", 1, 10], ["natation-loisir", 0, 10], ["aquaform", 0, 0]].map(([activite, test_requis, places], i) => ins("groupes", { activite, nom: "Group " + (i + 1), creneau: "", places, tarif: 30000, test_requis }));
  ins("creneaux", { groupe_id: gr[0], jour: 1, debut: "18:00", fin: "19:00", entraineur_id: ent });
  const membre = (compte_id, prenom, nom, licence = null) => ins("membres", { compte_id, prenom, nom, naissance: "2012", sexe: "F", licence });
  const m1 = membre(lea, "Lea", "MARTIN", "990001"), m2 = membre(parent, "Tom", "MARTIN", "990003"), m3 = membre(parent, "Zoe", "MARTIN");
  const dossiers = ["test", "attente", "a_payer", "payee", "annulee"].map((statut, i) => { const reference = "CAO-26-EN000" + i; ins("inscriptions", { reference, compte_id: lea, membre_id: m1, groupe_id: gr[i % 3], saison: saison - i, statut, montant: 30000, certificat_requis: i % 2, contact_urgence: "X 0600000000", echeance: statut === "a_payer" ? "2099-01-01 10:00:00" : null }); return reference; });
  for (const [m, g] of [[m2, gr[0]], [m3, gr[1]]]) ins("inscriptions", { reference: "CAO-26-P" + m, compte_id: parent, membre_id: m, groupe_id: g, saison, statut: "payee", montant: 30000, contact_urgence: "X 0600000000" });
  ins("payeurs", { compte_id: parent, iuf: "990001" });
  const gs = ins("groupes_saison", { saison, nom: "Group A", entraineur_id: ent }); ins("groupes_saison_membres", { groupe_id: gs, iuf: "990001" });
  for (const [titre, statut, annulee] of [["Meeting A", "attente", 0], ["Meeting B", "oui", 0], ["Meeting C", "non", 0], ["Meeting D", "attente", 1]]) { const c = ins("compets_club", { titre, lieu: "Massy", debut: "2099-01-18", fin: "2099-01-19", bassin: 25, rdv: "8:15", limite: "2099-01-10", cree_par: coach, annulee }); ins("convocations", { compet_id: c, iuf: "990001", epreuves: "50 NL, 100 Bra.", envoyee_le: "2026-01-01 00:00:00", statut }); }
  const fil = ins("coach_fils", { coach_id: coach, iuf: "990001" }); ins("coach_msgs", { fil_id: fil, auteur: "coach", compte_id: coach, signature: "Cam Dupont", texte: "Hello" }); ins("coach_msgs", { fil_id: fil, auteur: "famille", compte_id: lea, signature: "Lea", texte: "Hi" });
  const msg = ins("messages_contact", { nom: "Lea", email: "l@example.com", sujet: "Inscriptions", message: "Hello", compte_id: lea }); ins("reponses_contact", { message_id: msg, auteur: "club", texte: "Hello", signature: "Cam" });
  const pr = ins("produits", { nom: "Cap", categorie: "equipement", prix: 1200, actif: 1, tailles: '["Noir","Bleu"]', suivi_stock: 1, precommande: 1 }); ins("stocks", { produit_id: pr, taille: "Noir", quantite: 3 });
  const cmds = ["a_payer", "payee", "prete", "retiree", "annulee"].map((statut, i) => { const reference = "CMD-26-EN" + i, id = ins("commandes", { reference, compte_id: lea, statut, total: 1200, paiement: "CB", jeton: "jeton-en-" + i, code_retrait: "12345" + i, echeance: "2099-01-01 10:00:00" }); ins("lignes_commande", { commande_id: id, produit_id: pr, nom: "Cap", taille: "Noir", quantite: 1, prix: 1200, precommande: i % 2 }); return reference; });
  ins("mcp_jetons", { compte_id: lea, hash: h("cao_en"), nom: "Test", portee: "perso" });
  d.exec("DELETE FROM essais"); d.close();

  const filtre = process.argv[2] ?? "";
  const S = (s) => (s ? "cao_session=" + s : null);
  const voir = async (chemin, session = null, corps = null, nom = "") => {
    if (!chemin.startsWith(filtre)) return;
    const r = await ouvrir("/en" + (chemin === "/" ? "" : chemin), S(session), corps), html = await r.text();
    resultats.push({ page: chemin + (session ? " (" + session + ")" : "") + (nom ? " " + nom : ""), statut: r.status, restes: r.status === 200 || r.status >= 400 ? textes(html) : [], vers: r.headers.get("location") ?? undefined, langue: !html || !html.includes("<html") || html.includes('<html lang="en"') });
  };
  const accueil = await (await ouvrir("/activites")).text(), activites = [...new Set([...accueil.matchAll(/href="(\/activites\/[\w-]+)"/g)].map((m) => m[1]))];
  for (const p of ["/", "/club", "/calendrier", "/nages", "/nages/papillon", "/nages/dos", "/nages/brasse", "/nages/crawl", "/nages/coulees", "/nages/virages", "/nages/regles", "/preparation", "/preparation/renforcement", "/preparation/souffle", "/preparation/apnee", "/preparation/rappels", "/competition", "/competition/records", "/partenaires", "/contact", "/conditions", "/confidentialite", "/mentions-legales", "/activites", ...activites, "/actualites", "/boutique", "/inscriptions", "/nageurs", "/nageurs/badges", "/nageurs/comparer", "/nageurs/comparer?a=990001&b=990002", "/nageurs/990001", "/notifications", "/desabonnement", "/page-inconnue", "/inscription", "/compte", "/compte?mode=creer", "/compte?supprime=1", "/compte?sso=expire", "/compte?sso=annule", "/compte?sso=indisponible", "/compte?sso=sansemail", "/compte?sso=email&f=google"]) await voir(p);
  await voir("/compte", null, { mode: "connexion", email: "x@example.com", mdp: "faux" }, "échec");
  await voir("/compte", null, { mode: "creer", email: "x", mdp: "court", accord: "on" }, "création refusée");
  await voir("/contact", null, { nom: "", email: "x", message: "" }, "formulaire refusé");
  for (const s of ["s-lea", "s-noe", "s-parent", "s-neuf"]) for (const p of ["/", "/compte/nageurs", "/compte/securite", "/inscription", "/notifications", "/nageurs/990001", "/boutique"]) await voir(p, s);
  for (const p of ["/compte/nageurs?coach=" + fil, "/compte/nageurs?msg=" + msg, "/compte/nageurs?q=PETIT", "/compte/nageurs?fiche=PETIT", "/compte/securite?console=1", "/compte/securite?verrou=1", "/compte/securite?jetons=1", "/compte/securite?sso=lie&f=google", "/compte/securite?sso=deja&f=google", "/inscription?membre=" + m1]) await voir(p, "s-lea");
  for (const x of dossiers) await voir("/inscription/" + x, "s-lea");
  for (const m of ["cb", "cb3"]) await voir("/inscription/" + dossiers[2] + "/paiement?mode=" + m, "s-lea");
  await voir("/inscription/" + dossiers[2] + "/paiement", "s-lea", { carte: "1", exp: "", cvc: "" }, "carte refusée");
  for (const x of cmds) await voir("/boutique/commande/" + x, "s-lea");
  await voir("/boutique/commande/" + cmds[0] + "/paiement", "s-lea"); await voir("/boutique/commande/" + cmds[0] + "/paiement", "s-lea", { carte: "1" }, "carte refusée");
  await voir("/inscription", "s-lea", { action: "membre", prenom: "", nom: "" }, "nageur refusé"); await voir("/inscription", "s-lea", { action: "inscrire", membre: m1, groupe: gr[1] }, "dossier refusé");
  await voir("/compte/nageurs", "s-lea", { action: "mcp-creer", nom: "Test" }, "clé créée"); await voir("/compte/securite", "s-lea", { action: "mdp", nouveau: "court", confirme: "x" }, "mot de passe refusé");
  // Étapes de connexion : second facteur, configuration, confirmation par e-mail
  { const e = new DatabaseSync(base), cols = e.prepare("PRAGMA table_info(etapes)").all().map((c) => c.name); e.exec("PRAGMA busy_timeout = 4000");
    for (const [nature, p] of [["mfa", "/compte/verification"], ["config", "/compte/securite"], ["mail", "/compte/confirmation"]]) {
      const o = { jeton: h("e-" + nature), compte_id: lea, nature, expire_le: "2099-01-01 00:00:00", retour: "/compte/nageurs" }; for (const k of Object.keys(o)) if (!cols.includes(k)) delete o[k];
      e.prepare("INSERT INTO etapes (" + Object.keys(o).join(",") + ") VALUES (" + Object.keys(o).map(() => "?").join(",") + ")").run(...Object.values(o));
      if (!p.startsWith(filtre)) continue;
      const r = await fetch(B + "/en" + p, { redirect: "manual", headers: { "user-agent": UA, cookie: "cao_etape=e-" + nature } }), html = await r.text();
      resultats.push({ page: p + " (étape " + nature + ")", statut: r.status, restes: textes(html), vers: r.headers.get("location") ?? undefined, langue: html.includes('<html lang="en"') });
    } e.close(); }
} finally { srv.kill(); await pause(300); rmSync(dossier, { recursive: true, force: true }); }

const deja = new Set();
for (const r of resultats) { const neufs = r.restes.filter((x) => !deja.has(x)); neufs.forEach((x) => deja.add(x)); if (neufs.length || r.statut >= 500 || !r.langue || r.vers) console.log("\n" + r.page + "  [" + r.statut + (r.vers ? " → " + r.vers : "") + (r.langue ? "" : ", PAS EN ANGLAIS") + "]\n" + neufs.map((x) => "  · " + x).join("\n")); }
const fautives = resultats.filter((r) => r.restes.length || !r.langue || r.statut >= 500);
console.log(resultats.length + " pages, " + deja.size + " texte(s) en français");
console.log(JSON.stringify({ pages: resultats.length, fautives: fautives.map((r) => r.page + (r.restes[0] ? " : " + r.restes[0].slice(0, 80) : "")) }));
process.exit(0);
