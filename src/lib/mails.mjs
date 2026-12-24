/**
 * Notifications et newsletter par e-mail, pour les comptes dont l'adresse est vérifiée.
 * - Newsletter (résultats, records, nageurs suivis, vie du club, boutique) : seulement si le compte l'a demandée,
 *   en résumé le lundi à 18 h ou dès que ça arrive ;
 * - Suivi personnel (inscriptions, commandes, convocations, messages) : actif au départ, désactivable ;
 * - Sécurité du compte : toujours envoyé.
 * Tout passe par une file (table mails), vidée par le site : la synchro de nuit y dépose ses e-mails sans connaître le SMTP.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./db.mjs";
import { envoyerMail, mailDisponible } from "./mail.mjs";
import { gabarit, SITE_MAIL } from "./mail-modele.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mails (
  id INTEGER PRIMARY KEY, cle TEXT NOT NULL UNIQUE, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, theme TEXT NOT NULL,
  sujet TEXT NOT NULL, html TEXT, texte TEXT, statut TEXT NOT NULL DEFAULT 'attente', tentatives INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), apres_le TEXT NOT NULL DEFAULT (datetime('now')), envoye_le TEXT
);
CREATE INDEX IF NOT EXISTS mails_file ON mails (statut, apres_le);`);
for (const c of ["mail_themes TEXT", "mail_rythme TEXT NOT NULL DEFAULT 'hebdo'", "mail_choix_le TEXT", "mail_digest_le TEXT"]) try { db.exec(`ALTER TABLE comptes ADD COLUMN ${c}`); } catch {}

export const MAIL_NEWSLETTER = { resultats: "Résultats du CAO", records: "Records du CAO", suivis: "Mes nageurs suivis", club: "Vie du club", boutique: "Boutique du club" };
export const MAIL_PERSO = { agenda: "Compétitions et convocations", messages: "Mes messages", admin: "Mes inscriptions", commandes: "Mes commandes", objectifs: "Mes objectifs" };
const SURTITRES = { ...MAIL_NEWSLETTER, ...MAIL_PERSO, securite: "Sécurité du compte", bienvenue: "Bienvenue" };
const BOUTONS = { resultats: "Voir les résultats", records: "Voir la fiche", suivis: "Voir la fiche", club: "Lire la suite", boutique: "Voir la boutique", agenda: "Ouvrir mon agenda", messages: "Lire et répondre", admin: "Voir mon inscription", commandes: "Voir ma commande", objectifs: "Voir l'objectif", securite: "Vérifier mon compte", bienvenue: "Ouvrir mon espace" };
const DEFAUT = ["agenda", "messages", "admin", "commandes"];
/** Sous la limite d'OVH (200 par heure et par boîte), en gardant de la marge pour les codes de connexion */
const MAX_HEURE = 150;

const valides = (t) => [...new Set((Array.isArray(t) ? t : []).map(String).filter((k) => Object.hasOwn(MAIL_NEWSLETTER, k) || Object.hasOwn(MAIL_PERSO, k)))];
const themesDe = (c) => (c?.mail_themes == null ? DEFAUT : c.mail_themes.split(",").filter(Boolean));
export function preferencesMail(compteId) {
  const c = db.prepare("SELECT mail_themes, mail_rythme, mail_choix_le, email_verifie FROM comptes WHERE id = ?").get(compteId);
  return { themes: themesDe(c), rythme: c?.mail_rythme === "direct" ? "direct" : "hebdo", choisi: !!c?.mail_choix_le, verifie: !!c?.email_verifie };
}
export function reglerMails(compteId, themes, rythme) {
  db.prepare("UPDATE comptes SET mail_themes = ?, mail_rythme = ?, mail_choix_le = datetime('now'), mail_digest_le = COALESCE(mail_digest_le, datetime('now')) WHERE id = ?").run(valides(themes).join(","), rythme === "direct" ? "direct" : "hebdo", compteId);
  return preferencesMail(compteId);
}

// ——— Désabonnement sans connexion : lien signé ———
function secret() {
  const lire = () => db.prepare("SELECT valeur FROM reglages WHERE cle = 'secret_desabo'").get()?.valeur;
  if (!lire()) db.prepare("INSERT OR IGNORE INTO reglages (cle, valeur) VALUES ('secret_desabo', ?)").run(randomBytes(32).toString("base64url"));
  return lire();
}
const signer = (compteId, quoi) => createHmac("sha256", secret()).update(`${compteId}|${quoi}`).digest("base64url");
export const lienDesabo = (compteId, quoi) => `${SITE_MAIL}/desabonnement?${new URLSearchParams({ c: String(compteId), t: quoi, s: signer(compteId, quoi) })}`;
/** Lit un lien de désabonnement : null s'il n'est pas authentique ou si le compte n'existe plus */
export function lireDesabo(params) {
  const c = String(params.get("c") ?? ""), quoi = String(params.get("t") ?? ""), s = Buffer.from(String(params.get("s") ?? ""));
  if (!/^\d{1,12}$/.test(c) || !(quoi === "newsletter" || Object.hasOwn(MAIL_NEWSLETTER, quoi) || Object.hasOwn(MAIL_PERSO, quoi))) return null;
  const bon = Buffer.from(signer(Number(c), quoi));
  if (s.length !== bon.length || !timingSafeEqual(s, bon) || !db.prepare("SELECT 1 FROM comptes WHERE id = ?").get(Number(c))) return null;
  return { compteId: Number(c), quoi, libelle: quoi === "newsletter" ? "La newsletter du CAO" : SURTITRES[quoi] };
}
export function desabonnerMail({ compteId, quoi }) {
  const p = preferencesMail(compteId), retire = quoi === "newsletter" ? Object.keys(MAIL_NEWSLETTER) : [quoi];
  reglerMails(compteId, p.themes.filter((t) => !retire.includes(t)), p.rythme);
  db.prepare(`DELETE FROM mails WHERE compte_id = ? AND statut = 'attente' AND theme IN (${[...retire, ...(quoi === "newsletter" ? ["newsletter"] : [])].map(() => "?").join(",")})`).run(compteId, ...retire, ...(quoi === "newsletter" ? ["newsletter"] : []));
}

// ——— Mise en file ———
const deposer = (cle, compteId, theme, sujet, { html, texte }) => db.prepare("INSERT OR IGNORE INTO mails (cle, compte_id, theme, sujet, html, texte) VALUES (?, ?, ?, ?, ?, ?)").run(cle, compteId, theme, sujet, html, texte).changes;
const SUIVEURS = "SELECT compte_id, iuf FROM suivis UNION SELECT compte_id, iuf FROM liaisons WHERE statut = 'valide'";
/** Nageurs suivis par un compte qui a demandé leurs nouvelles par e-mail (même sans aucun appareil abonné) */
export const nageursSuivisParMail = () => db.prepare(`SELECT DISTINCT x.iuf FROM (${SUIVEURS}) x JOIN comptes c ON c.id = x.compte_id WHERE c.email_verifie = 1 AND (',' || COALESCE(c.mail_themes, '') || ',') LIKE '%,suivis,%'`).all().map((r) => r.iuf);

/** Photo de couverture de l'article annoncé (lien /boutique#p-12), en JPEG ; null s'il n'en a pas */
function photoArticle(lien) {
  const id = /^\/boutique#p-(\d+)$/.exec(lien ?? "")?.[1];
  if (!id) return null;
  try { const u = JSON.parse(db.prepare("SELECT photos FROM produits WHERE id = ?").get(Number(id))?.photos || "[]").find((v) => /^\/boutique\/image\/[0-9a-f]{24}\.webp$/.test(v)); return u ? u.replace(/\.webp$/, ".jpg?v=2") : null; } catch { return null; }
}

/** Image de couverture d'une actu du club (lien /actualites/club/12) */
function photoActu(lien) {
  const id = /^\/actualites\/club\/(\d+)$/.exec(lien ?? "")?.[1];
  if (!id) return null;
  try { const n = JSON.parse(db.prepare("SELECT images FROM actus_club WHERE id = ?").get(Number(id))?.images || "[]")[0]; return /^\d+-[0-9a-f]{12}\.webp$/.test(n) ? `/actualites/image/${n.replace(/\.webp$/, ".jpg")}` : null; } catch { return null; }
}
const photoDe = (theme, lien) => (theme === "boutique" ? photoArticle(lien) : theme === "club" ? photoActu(lien) : null);

/** Appelé pour chaque notification du site : prépare les e-mails de ceux qui les ont demandés. Ne lève jamais. */
export function planifierMails({ cle, id, theme, titre, texte, lien, iuf, compte_id }) {
  try {
    if (!Object.hasOwn(SURTITRES, theme) || theme === "bienvenue" || /^test-|-mfa_rappel-/.test(cle ?? "")) return 0;
    const newsletter = Object.hasOwn(MAIL_NEWSLETTER, theme);
    let comptes;
    if (compte_id) comptes = db.prepare("SELECT * FROM comptes WHERE id = ? AND email_verifie = 1").all(compte_id);
    else if (!newsletter) return 0; // une notification personnelle sans destinataire ne part à personne
    else if (theme === "suivis") comptes = db.prepare(`SELECT DISTINCT c.* FROM comptes c JOIN (${SUIVEURS}) x ON x.compte_id = c.id WHERE c.email_verifie = 1 AND x.iuf = ?`).all(iuf ?? "");
    else comptes = db.prepare("SELECT * FROM comptes WHERE email_verifie = 1 AND mail_themes IS NOT NULL").all();
    let n = 0;
    for (const c of comptes) {
      if (theme !== "securite" && !themesDe(c).includes(theme)) continue;
      if (newsletter && c.mail_rythme !== "direct") continue; // viendra dans le résumé du lundi
      const desabo = theme === "securite" ? null : lienDesabo(c.id, theme), res = theme === "resultats" && /^\/actualites\/resultats\/(\d+)$/.exec(lien ?? "");
      const photo = photoDe(theme, lien);
      const m = gabarit({ surtitre: SURTITRES[theme], titre,
        // Contenu d'un message privé : jamais recopié dans l'e-mail, il se lit sur le site
        paragraphes: theme === "messages" ? ["Un nouveau message t'attend dans ton espace. Son contenu n'est pas affiché ici, pour rester privé."] : texte ? [texte] : [],
        image: res ? { src: `/actualites/resultats/${res[1]}/visuel.png?v=5&mail=1`, alt: titre, lien } : photo ? { src: photo, alt: titre, lien } : null,
        bouton: { texte: lien?.startsWith("/console") ? "Ouvrir la console" : lien === "/calendrier" ? "Voir le calendrier" : BOUTONS[theme], lien: lien || "/notifications" }, desabo, reglages: true,
        pourquoi: theme === "securite" ? "E-mail de sécurité : il est toujours envoyé, pour protéger ton compte." : `Tu reçois cet e-mail car « ${SURTITRES[theme]} » est activé dans tes réglages.` });
      n += deposer(`n${id}-${c.id}`, c.id, theme, theme === "messages" ? titre.slice(0, 120) : titre, m);
    }
    return n;
  } catch (e) { console.error("e-mails", e); return 0; }
}

/** Bienvenue : une seule fois, dès que l'adresse est vérifiée */
export function mailBienvenue(compteId) {
  try {
    const c = db.prepare("SELECT id, prenom FROM comptes WHERE id = ? AND email_verifie = 1").get(compteId);
    if (!c) return 0;
    return deposer(`bienvenue-${c.id}`, c.id, "bienvenue", "Bienvenue au CAO, merci de nous faire confiance !", gabarit({ surtitre: "Bienvenue", titre: `Bienvenue${c.prenom ? ` ${c.prenom}` : ""} !`,
      paragraphes: ["Merci de nous faire confiance. Ton adresse est vérifiée et ton compte CAO Natation est prêt.", "Lie ta fiche nageur, suis tes enfants ou tes amis, retrouve tes inscriptions, ton agenda et tes messages au même endroit.", "Envie de recevoir les résultats et la vie du club par e-mail ? Active la newsletter dans Mon espace → Notifications."],
      bouton: { texte: "Ouvrir mon espace", lien: "/compte/nageurs" }, reglages: true }));
  } catch (e) { console.error("e-mail de bienvenue", e); return 0; }
}

const court = (s) => (String(s ?? "").length > 200 ? String(s).slice(0, 200).replace(/\s+\S*$/, "") + "…" : s);
const jourFr = (d) => new Date(d.replace(" ", "T") + "Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
/** Contenu de la newsletter d'un compte depuis une date (null s'il n'y a rien à raconter) */
export function newsletter(compte, depuis) {
  const themes = themesDe(compte).filter((t) => Object.hasOwn(MAIL_NEWSLETTER, t));
  const sections = [];
  let total = 0;
  for (const t of Object.keys(MAIL_NEWSLETTER)) {
    if (!themes.includes(t)) continue;
    const l = db.prepare(`SELECT titre, texte, lien, envoyee_le FROM notifications WHERE theme = ? AND compte_id IS NULL AND envoyee_le > ? AND envoyee_le > datetime('now', '-8 days') AND (cle IS NULL OR cle NOT LIKE 'test-%')
      ${t === "suivis" ? `AND iuf IN (SELECT iuf FROM (${SUIVEURS}) WHERE compte_id = ?)` : ""} ORDER BY id DESC LIMIT 12`).all(t, depuis, ...(t === "suivis" ? [compte.id] : []));
    // Une même actu annoncée deux fois n'est reprise qu'une fois (la plus récente)
    if (["resultats", "club"].includes(t)) { const vus = new Set(); for (let i = 0; i < l.length; i++) if (vus.has(l[i].lien)) l.splice(i--, 1); else vus.add(l[i].lien); }
    if (l.length) { total += l.length; sections.push({ titre: MAIL_NEWSLETTER[t], articles: l.map((n) => ({ titre: n.titre, texte: court(n.texte), image: photoDe(t, n.lien), lien: n.lien || "/actualites", quand: jourFr(n.envoyee_le) })) }); }
  }
  if (!total) return null;
  return { sujet: `🏊 La semaine du CAO : ${total} nouveauté${total > 1 ? "s" : ""}`, ...gabarit({ surtitre: "Newsletter", titre: "La semaine du CAO", sections,
    paragraphes: [`Bonjour${compte.prenom ? ` ${compte.prenom}` : ""}, voici ce qui s'est passé cette semaine.`], bouton: { texte: "Toutes les actus", lien: "/actualites" }, reglages: true,
    desabo: lienDesabo(compte.id, "newsletter"), pourquoi: "Tu reçois cette newsletter car tu l'as demandée dans tes réglages." }) };
}
/** Lundi à partir de 18 h (heure de Paris) : les résultats du week-end sont arrivés dans la nuit */
export function preparerNewsletters(maintenant = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(maintenant).map((q) => [q.type, q.value]));
  if (p.weekday !== "Mon" || Number(p.hour) < 18) return 0;
  const jour = `${p.year}-${p.month}-${p.day}`;
  if (db.prepare("SELECT valeur FROM reglages WHERE cle = 'newsletter_derniere'").get()?.valeur === jour) return 0;
  let n = 0;
  for (const c of db.prepare("SELECT * FROM comptes WHERE email_verifie = 1 AND mail_rythme <> 'direct' AND mail_themes IS NOT NULL").all()) {
    const m = newsletter(c, c.mail_digest_le ?? c.mail_choix_le ?? "9999");
    if (m) { n += deposer(`hebdo-${jour}-${c.id}`, c.id, "newsletter", m.sujet, m); db.prepare("UPDATE comptes SET mail_digest_le = datetime('now') WHERE id = ?").run(c.id); }
  }
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('newsletter_derniere', ?)").run(jour);
  return n;
}

// ——— Envoi ———
/** Vide la file, un e-mail à la fois. Le contenu est effacé dès l'envoi ; 5 essais au plus, de plus en plus espacés. */
export async function viderFile() {
  if (!mailDisponible()) return 0;
  // Envoi interrompu par un redémarrage : jamais renvoyé, pour ne pas risquer un doublon
  db.prepare("UPDATE mails SET statut = 'echec', html = NULL, texte = NULL WHERE statut = 'envoi' AND apres_le < datetime('now', '-10 minutes')").run();
  db.prepare("DELETE FROM mails WHERE cree_le < datetime('now', '-90 days') OR (statut = 'attente' AND cree_le < datetime('now', '-3 days'))").run();
  let n = 0;
  while (db.prepare("SELECT COUNT(*) n FROM mails WHERE envoye_le > datetime('now', '-1 hour')").get().n < MAX_HEURE) {
    const m = db.prepare(`SELECT m.*, c.email FROM mails m JOIN comptes c ON c.id = m.compte_id AND c.email_verifie = 1 WHERE m.statut = 'attente' AND m.apres_le <= datetime('now')
      ORDER BY m.theme <> 'securite', m.theme IN ('newsletter', 'resultats', 'records', 'suivis', 'club', 'boutique'), m.id LIMIT 1`).get();
    if (!m || !db.prepare("UPDATE mails SET statut = 'envoi', tentatives = tentatives + 1, apres_le = datetime('now') WHERE id = ? AND statut = 'attente'").run(m.id).changes) break;
    const desabo = ["securite", "bienvenue"].includes(m.theme) ? null : lienDesabo(m.compte_id, m.theme);
    if (await envoyerMail({ a: m.email, sujet: m.sujet, texte: m.texte, html: m.html, desabo })) { db.prepare("UPDATE mails SET statut = 'envoye', envoye_le = datetime('now'), html = NULL, texte = NULL WHERE id = ?").run(m.id); n++; }
    else if (m.tentatives >= 4) db.prepare("UPDATE mails SET statut = 'echec', html = NULL, texte = NULL WHERE id = ?").run(m.id);
    else { db.prepare("UPDATE mails SET statut = 'attente', apres_le = datetime('now', ?) WHERE id = ?").run(`+${5 * 3 ** m.tentatives} minutes`, m.id); break; } // OVH ne répond pas : inutile d'insister sur les suivants
  }
  return n;
}
/** Dans le serveur du site seulement : file relevée toutes les 20 secondes */
export function demarrerMails() {
  if (globalThis.__caoMails || !mailDisponible()) return;
  let occupe = false;
  globalThis.__caoMails = setInterval(async () => {
    if (occupe) return;
    occupe = true;
    try { preparerNewsletters(); await viderFile(); } catch (e) { console.error("file d'e-mails", e); } finally { occupe = false; }
  }, 20_000);
  globalThis.__caoMails.unref?.();
}
