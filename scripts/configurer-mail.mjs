#!/usr/bin/env node
/**
 * Branche l'envoi d'e-mails du site : demande la boîte et son mot de passe (jamais affiché), envoie un e-mail d'essai,
 * et seulement s'il part, enregistre dans /etc/cao/sso.env puis relance le site.
 * Usage : sudo /opt/node-24/bin/node scripts/configurer-mail.mjs
 */
import { createInterface } from "node:readline/promises";
import { readFileSync, writeFileSync, renameSync, chmodSync, accessSync, constants } from "node:fs";
import { execFileSync } from "node:child_process";
import { Writable } from "node:stream";
import { envoyerMail } from "../src/lib/mail.mjs";

const FICHIER = process.env.CAO_ENV_FICHIER || "/etc/cao/sso.env", essai = !!process.env.CAO_ENV_FICHIER;
try { accessSync(FICHIER, constants.R_OK | constants.W_OK); } catch { console.error(`Accès refusé à ${FICHIER} : relance la commande avec sudo.`); process.exit(1); }

let muet = false;
const sortie = new Writable({ write(m, _e, fin) { if (!muet) process.stdout.write(m); fin(); } });
const rl = createInterface({ input: process.stdin, output: sortie, terminal: !!process.stdin.isTTY });
const lignes = process.stdin.isTTY ? null : rl[Symbol.asyncIterator]();
const demander = async (q, defaut = "", cache = false) => {
  const texte = q + (defaut ? ` [${defaut}]` : "") + " : ";
  if (cache || lignes) process.stdout.write(texte);
  muet = cache;
  const r = lignes ? (await lignes.next()).value ?? "" : await rl.question(cache ? "" : texte);
  muet = false; if (cache) process.stdout.write("\n");
  return (cache ? r : r.trim()) || defaut;
};
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const coder = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

const boite = await demander("Adresse de la boîte", "cao-noreply@getyourunicorn.com");
const mdp = await demander("Mot de passe de la boîte (rien ne s'affiche, c'est normal)", "", true);
const serveur = await demander("Serveur SMTP", "ssl0.ovh.net:465");
const dest = await demander("Où envoyer l'e-mail d'essai ? (ton adresse)");
rl.close();
if (!EMAIL.test(boite) || !EMAIL.test(dest) || !mdp || !/^[a-z0-9.-]+:\d+$/i.test(serveur)) { console.error("Il manque une réponse, ou une adresse n'est pas valide. Rien n'a été modifié."); process.exit(1); }

const reglages = { CAO_SMTP_URL: `${serveur.endsWith(":465") || essai ? "smtps" : "smtp"}://${coder(boite)}:${coder(mdp)}@${serveur}`, CAO_MAIL_FROM: `CAO Natation <${boite}>` };
Object.assign(process.env, reglages); delete process.env.CAO_MAIL_FICHIER;
console.log("Essai d'envoi…");
if (!(await envoyerMail({ a: dest, sujet: "Essai d'envoi · CAO Natation", texte: "Bonjour,\n\nSi tu lis ce message, l'envoi d'e-mails du site CAO Natation fonctionne." }))) {
  console.error("✗ L'e-mail n'est pas parti (détail ci-dessus ; 535 = adresse ou mot de passe refusé). Rien n'a été modifié."); process.exit(1);
}
const garde = readFileSync(FICHIER, "utf8").split("\n").filter((l) => l.trim() && !/^\s*CAO_(SMTP_URL|MAIL_FROM)=/.test(l));
writeFileSync(FICHIER + ".tmp", [...garde, `CAO_SMTP_URL=${reglages.CAO_SMTP_URL}`, `CAO_MAIL_FROM="${reglages.CAO_MAIL_FROM}"`, ""].join("\n"), { mode: 0o600 });
chmodSync(FICHIER + ".tmp", 0o600); renameSync(FICHIER + ".tmp", FICHIER);
if (!essai) execFileSync("systemctl", ["restart", "cao-site"], { stdio: "inherit" });
console.log(`✓ E-mail d'essai envoyé à ${dest}, réglages enregistrés${essai ? "" : ", site relancé"}.`);
