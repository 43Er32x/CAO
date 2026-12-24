/**
 * Envoi d'e-mails sans dépendance : client SMTP minimal (TLS direct sur 465, ou STARTTLS sur 587), AUTH PLAIN.
 * Configuration : CAO_SMTP_URL = smtps://utilisateur:motdepasse@smtp.exemple.fr:465 (ou smtp://…:587), CAO_MAIL_FROM = "CAO Natation <no-reply@…>".
 * Développement : CAO_MAIL_FICHIER = chemin d'un fichier où les e-mails sont ajoutés au lieu d'être envoyés.
 */
import net from "node:net";
import tls from "node:tls";
import { appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

export const mailDisponible = () => !!(process.env.CAO_SMTP_URL || process.env.CAO_MAIL_FICHIER);

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
/** Objet non ASCII : morceaux encodés de 75 caractères au plus (RFC 2047), sans couper un caractère */
const enTete = (s) => {
  if (/^[\x20-\x7e]*$/.test(s) && s.length < 180) return s;
  const bouts = [""];
  for (const c of String(s).replace(/[\r\n]+/g, " ")) { if (Buffer.byteLength(bouts.at(-1) + c) > 42) bouts.push(""); bouts[bouts.length - 1] += c; }
  return bouts.map((b) => `=?UTF-8?B?${b64(b)}?=`).join("\r\n ");
};
const partie = (type, contenu) => [`Content-Type: ${type}; charset=utf-8`, "Content-Transfer-Encoding: base64", "", b64(contenu).replace(/.{76}/g, "$&\r\n")].join("\r\n");

function message({ de, a, sujet, texte, html, desabo }) {
  const sep = "cao-" + randomBytes(12).toString("hex");
  const corps = html ? [`Content-Type: multipart/alternative; boundary="${sep}"`, "", `--${sep}`, partie("text/plain", texte), `--${sep}`, partie("text/html", html), `--${sep}--`].join("\r\n") : partie("text/plain", texte);
  return [
    `From: ${de}`, `To: ${a}`, `Subject: ${enTete(sujet)}`,
    `Date: ${new Date().toUTCString()}`, `Message-ID: <${randomBytes(12).toString("hex")}@getyourunicorn.com>`,
    // Bouton « Se désabonner » des messageries (un seul clic)
    ...(desabo ? [`List-Unsubscribe: <${desabo}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click"] : []),
    "Auto-Submitted: auto-generated", "MIME-Version: 1.0", corps,
  ].join("\r\n");
}

function lecteur(sock) {
  let tampon = "", attente = null;
  const essayer = () => {
    if (!attente) return;
    const lignes = tampon.split("\r\n");
    for (let i = 0; i < lignes.length - 1; i++) {
      if (/^\d{3} /.test(lignes[i])) { const rep = lignes.slice(0, i + 1).join("\n"); tampon = lignes.slice(i + 1).join("\r\n"); const a = attente; attente = null; a.ok(rep); return; }
    }
  };
  const surDonnees = (d) => { tampon += d.toString("utf8"); essayer(); };
  sock.on("data", surDonnees);
  return {
    lire: () => new Promise((ok, ko) => { attente = { ok, ko }; essayer(); }),
    detacher: () => sock.off("data", surDonnees),
  };
}

async function dialogue(sock, l, cmd, attendu) {
  if (cmd !== null) sock.write(cmd + "\r\n");
  const rep = await l.lire();
  if (!rep.startsWith(String(attendu))) throw new Error(`SMTP : réponse inattendue (${rep.slice(0, 80)})`);
  return rep;
}

export async function envoyerMail({ a, sujet, texte, html = null, desabo = null }) {
  const de = process.env.CAO_MAIL_FROM || "CAO Natation <no-reply@cao.getyourunicorn.com>";
  const brut = message({ de, a, sujet, texte, html, desabo });
  if (process.env.CAO_MAIL_FICHIER) { appendFileSync(process.env.CAO_MAIL_FICHIER, brut + "\r\n.\r\n"); return true; }
  if (!process.env.CAO_SMTP_URL) return false;
  const u = new URL(process.env.CAO_SMTP_URL);
  const hote = u.hostname, port = Number(u.port) || (u.protocol === "smtps:" ? 465 : 587);
  const utilisateur = decodeURIComponent(u.username), mdp = decodeURIComponent(u.password);
  const adresse = (s) => (/<([^>]+)>/.exec(s)?.[1] ?? s).trim();
  let sock = u.protocol === "smtps:" ? tls.connect({ host: hote, port, servername: hote }) : net.connect({ host: hote, port });
  sock.setTimeout(15000, () => sock.destroy(new Error("SMTP : délai dépassé")));
  const erreur = new Promise((_, ko) => sock.once("error", ko));
  const travail = (async () => {
    let l = lecteur(sock);
    await dialogue(sock, l, null, 220);
    await dialogue(sock, l, "EHLO cao-natation", 250);
    if (u.protocol !== "smtps:") {
      await dialogue(sock, l, "STARTTLS", 220);
      l.detacher();
      sock = tls.connect({ socket: sock, servername: hote });
      await new Promise((ok, ko) => { sock.once("secureConnect", ok); sock.once("error", ko); });
      l = lecteur(sock);
      await dialogue(sock, l, "EHLO cao-natation", 250);
    }
    if (utilisateur) await dialogue(sock, l, "AUTH PLAIN " + b64(`\0${utilisateur}\0${mdp}`), 235);
    await dialogue(sock, l, `MAIL FROM:<${adresse(de)}>`, 250);
    await dialogue(sock, l, `RCPT TO:<${adresse(a)}>`, 250);
    await dialogue(sock, l, "DATA", 354);
    await dialogue(sock, l, brut.replace(/\r\n\./g, "\r\n..") + "\r\n.", 250);
    sock.write("QUIT\r\n"); sock.end();
    return true;
  })();
  try { return await Promise.race([travail, erreur]); }
  catch (e) { console.error("[mail]", e?.message); try { sock.destroy(); } catch {} return false; }
}
