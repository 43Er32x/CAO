import { randomBytes, scryptSync, timingSafeEqual, createHash, createHmac, createCipheriv, createDecipheriv } from "node:crypto";
import { db } from "./db.mjs";
import { noter } from "./journal-auth.mjs";

/** Adresse publique du site : origine attendue des passkeys et des retours SSO (CAO_URL en local, ex. http://localhost:4321). */
export const SITE = (process.env.CAO_URL ?? "https://cao.getyourunicorn.com").replace(/\/$/, "");
export const RP_ID = new URL(SITE).hostname;

/*
 * Connexion en deux temps pour les comptes à mot de passe : le mot de passe ouvre une « étape » (cookie cao_etape,
 * 10 min) et non une session. Étape « mfa » : passkey, code d'appli ou code de secours exigé. Étape « config » :
 * le compte n'a encore aucun second facteur, il doit en configurer un avant d'entrer. Les connexions par passkey
 * seule ou par SSO (Google, Apple, Microsoft, Facebook) ouvrent directement la session.
 */
db.exec(`
CREATE TABLE IF NOT EXISTS identites (
  fournisseur TEXT NOT NULL, sujet TEXT NOT NULL, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
  email TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (fournisseur, sujet)
);
CREATE INDEX IF NOT EXISTS identites_compte ON identites (compte_id);
CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, cle BLOB NOT NULL,
  compteur INTEGER NOT NULL DEFAULT 0, transports TEXT, nom TEXT, synchro INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), utilise_le TEXT
);
CREATE INDEX IF NOT EXISTS passkeys_compte ON passkeys (compte_id);
CREATE TABLE IF NOT EXISTS codes_secours (
  compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, empreinte TEXT NOT NULL, utilise_le TEXT,
  PRIMARY KEY (compte_id, empreinte)
);
CREATE TABLE IF NOT EXISTS etapes (
  jeton TEXT PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, nature TEXT NOT NULL,
  retour TEXT, expire_le TEXT NOT NULL
);
`);
for (const sql of ["ALTER TABLE comptes ADD COLUMN totp TEXT", "ALTER TABLE comptes ADD COLUMN totp_pas INTEGER", "ALTER TABLE comptes ADD COLUMN webauthn_id TEXT"]) { try { db.exec(sql); } catch {} }

for (const sql of ["ALTER TABLE sessions ADD COLUMN vu_le TEXT", "ALTER TABLE sessions ADD COLUMN appareil TEXT"]) { try { db.exec(sql); } catch {} }
// Dernière visite connectée : les comptes existants partent d'aujourd'hui, pour ne rien supprimer d'un coup
try { db.exec("ALTER TABLE comptes ADD COLUMN vu_le TEXT"); db.exec("UPDATE comptes SET vu_le = datetime('now')"); } catch {}

const COOKIE = "cao_session";
/** Indice lisible par le navigateur (prénom uniquement, aucun secret) pour adapter l'en-tête des pages statiques. */
const INDICE = "cao_connecte";
const poserIndice = (cookies, prenom) => cookies.set(INDICE, "1", { path: "/", httpOnly: false, secure: true, sameSite: "lax", maxAge: DUREE_J * 86400 });
const DUREE_J = 30;
const hacher = (jeton) => createHash("sha256").update(jeton).digest("hex");

export function hashMotDePasse(mdp) {
  const sel = randomBytes(16);
  return `scrypt$${sel.toString("hex")}$${scryptSync(mdp, sel, 64, { N: 16384, r: 8, p: 1 }).toString("hex")}`;
}
/** Compte créé par SSO : hash vide, aucun mot de passe ne correspond. */
export function verifierMotDePasse(mdp, stocke) {
  if (!stocke?.startsWith("scrypt$")) { scryptSync(mdp, "sel-factice", 64, { N: 16384, r: 8, p: 1 }); return false; }
  const [, sel, h] = stocke.split("$");
  const calc = scryptSync(mdp, Buffer.from(sel, "hex"), 64, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(calc, Buffer.from(h, "hex"));
}

export function ouvrirSession(cookies, compteId, ip) {
  const jeton = randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO sessions (jeton, compte_id, expire_le) VALUES (?, ?, datetime('now', ?))").run(hacher(jeton), compteId, `+${DUREE_J} days`);
  cookies.set(COOKIE, jeton, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: DUREE_J * 86400 });
  poserIndice(cookies, db.prepare("SELECT prenom FROM comptes WHERE id = ?").get(compteId)?.prenom);
  db.prepare("UPDATE comptes SET vu_le = datetime('now') WHERE id = ?").run(compteId);
  noter("connexion", { compteId: Number(compteId), ip });
}
export function fermerSession(cookies) {
  const j = cookies.get(COOKIE)?.value;
  if (j) db.prepare("DELETE FROM sessions WHERE jeton = ?").run(hacher(j));
  cookies.delete(COOKIE, { path: "/" });
  cookies.delete(INDICE, { path: "/" });
}
/** Responsables du club : emails listés dans CAO_ADMINS (séparés par des virgules). */
export const adminServeur = (email) => !!email && (process.env.CAO_ADMINS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean).includes(String(email).toLowerCase());
/** Accès à la console donnés depuis la console (« Accès ») : responsable (admin) ou entraîneur. Les CAO_ADMINS restent admins, non modifiables. */
db.exec(`CREATE TABLE IF NOT EXISTS acces_console (
  compte_id INTEGER PRIMARY KEY REFERENCES comptes(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK (role IN ('admin', 'entraineur')),
  ajoute_par TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now'))
)`);
export const roleEnBase = (compteId) => db.prepare("SELECT role FROM acces_console WHERE compte_id = ?").get(compteId)?.role ?? null;
/** E-mail prouvé (Google/Apple, code envoyé par e-mail, ou accès console accordé avant la vérification) : condition pour tout rôle console */
export const emailVerifie = (compte) => !!compte && (compte.email_verifie !== undefined ? !!compte.email_verifie : !!db.prepare("SELECT email_verifie FROM comptes WHERE id = ?").get(compte.id)?.email_verifie);
export const estAdmin = (compte) => !!compte && emailVerifie(compte) && (adminServeur(compte.email) || roleEnBase(compte.id) === "admin");
export function compteCourant(cookies) {
  const j = cookies.get(COOKIE)?.value;
  if (!j) { if (cookies.get(INDICE)) try { cookies.delete(INDICE, { path: "/" }); } catch {} return null; }
  const c = db.prepare("SELECT c.id, c.email, c.prenom, c.email_verifie FROM sessions s JOIN comptes c ON c.id = s.compte_id WHERE s.jeton = ? AND s.expire_le > datetime('now')").get(hacher(j)) ?? null;
  try {
    if (c && !cookies.get(INDICE)) poserIndice(cookies, c.prenom); // sessions ouvertes avant l'indice
    if (!c && cookies.get(INDICE)) cookies.delete(INDICE, { path: "/" });
  } catch {}
  return c;
}

/* ───────────── Jetons d'accès : appareils connectés et clés d'assistant ───────────── */

/** Sans visite connectée pendant ce délai, tous les jetons du compte sont supprimés : il faut se reconnecter */
export const INACTIVITE_J = 30;
/** « Chrome sur Android » : assez pour reconnaître son appareil, sans garder l'identifiant complet du navigateur */
export function nomAppareil(ua) {
  ua = String(ua ?? "");
  const nav = /Edg/.test(ua) ? "Edge" : /OPR|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Navigateur";
  const sys = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux|CrOS/.test(ua) ? "Linux" : "";
  return sys ? `${nav} sur ${sys}` : nav;
}
/** Visite connectée : date et type d'appareil, une écriture par heure au plus */
export function suivreSession(cookies, ua) {
  const j = cookies.get(COOKIE)?.value;
  if (!j) return;
  const s = db.prepare("UPDATE sessions SET vu_le = datetime('now'), appareil = ? WHERE jeton = ? AND expire_le > datetime('now') AND (vu_le IS NULL OR vu_le < datetime('now', '-1 hour')) RETURNING compte_id").get(nomAppareil(ua), hacher(j));
  if (s) db.prepare("UPDATE comptes SET vu_le = datetime('now') WHERE id = ?").run(s.compte_id);
}
export function sessionsDuCompte(cookies, compteId) {
  const j = cookies.get(COOKIE)?.value, moi = j ? hacher(j) : "";
  return db.prepare("SELECT rowid id, appareil, vu_le, expire_le, datetime(expire_le, ?) ouverte_le, jeton = ? courante FROM sessions WHERE compte_id = ? AND expire_le > datetime('now') ORDER BY courante DESC, coalesce(vu_le, '') DESC").all(`-${DUREE_J} days`, moi, compteId);
}
/** Déconnecte un autre appareil du compte (jamais celui en cours : c'est le rôle de « Se déconnecter ») */
export const supprimerSession = (cookies, compteId, id) => db.prepare("DELETE FROM sessions WHERE compte_id = ? AND rowid = ? AND jeton <> ?").run(compteId, Number(id), hacher(cookies.get(COOKIE)?.value ?? "")).changes > 0;
/** Authentification exigée pour supprimer un jeton : second facteur présenté de nouveau, ou connexion de moins de 10 minutes si le compte n'en a pas */
export function authentificationRequise(cookies, compteId) {
  if (facteurs(compteId).mfa) return !estDeverrouille(cookies);
  return !db.prepare("SELECT 1 FROM sessions WHERE jeton = ? AND expire_le > datetime('now', ?, '-10 minutes')").get(hacher(cookies.get(COOKIE)?.value ?? ""), `+${DUREE_J} days`);
}

/** Formulaires : la requête doit venir de ce site (en-tête Origin), contre les envois depuis un autre site. */
export function origineValide(request) {
  const o = request.headers.get("origin");
  if (!o) return false;
  try { return new URL(o).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); } catch { return false; }
}

/** Limite : n essais par clé et par quart d'heure, gardée en base (survit aux redémarrages), purgée au fil de l'eau. */
db.exec("CREATE TABLE IF NOT EXISTS essais (cle TEXT PRIMARY KEY, t INTEGER NOT NULL, n INTEGER NOT NULL)");
let dernierePurge = 0;
export function tropDEssais(cle, max = 8) {
  const now = Date.now(), k = String(cle).slice(0, 200);
  if (now - dernierePurge > 60_000) { dernierePurge = now; db.prepare("DELETE FROM essais WHERE t < ?").run(now - 15 * 60_000); }
  const e = db.prepare("SELECT t, n FROM essais WHERE cle = ?").get(k);
  if (!e || now - e.t > 15 * 60_000) { db.prepare("INSERT OR REPLACE INTO essais (cle, t, n) VALUES (?, ?, 1)").run(k, now); return false; }
  db.prepare("UPDATE essais SET n = n + 1 WHERE cle = ?").run(k);
  return e.n + 1 > max;
}

export const ipDe = (request, clientAddress) => request.headers.get("cf-connecting-ip") ?? clientAddress ?? "?";

/* ───────────── Seconds facteurs ───────────── */

export function facteurs(compteId) {
  const c = db.prepare("SELECT hash, totp FROM comptes WHERE id = ?").get(compteId);
  const passkeys = db.prepare("SELECT COUNT(*) n FROM passkeys WHERE compte_id = ?").get(compteId).n;
  const codes = db.prepare("SELECT COUNT(*) n FROM codes_secours WHERE compte_id = ? AND utilise_le IS NULL").get(compteId).n;
  const identites = db.prepare("SELECT COUNT(*) n FROM identites WHERE compte_id = ?").get(compteId).n;
  return { motDePasse: !!c?.hash?.startsWith("scrypt$"), totp: !!c?.totp, passkeys, codes, identites, mfa: !!c?.totp || passkeys > 0 };
}

const DUREE_ETAPE_MIN = 10;
const COOKIE_ETAPE = "cao_etape";
/** Mot de passe correct : étape « mfa » si le compte a un second facteur, sinon « config ». Renvoie l'adresse où aller. */
export function apresMotDePasse(cookies, compteId, retour) {
  const nature = facteurs(compteId).mfa ? "mfa" : "config";
  const jeton = randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM etapes WHERE expire_le < datetime('now')").run();
  db.prepare("INSERT INTO etapes (jeton, compte_id, nature, retour, expire_le) VALUES (?, ?, ?, ?, datetime('now', ?))").run(hacher(jeton), compteId, nature, retour ?? null, `+${DUREE_ETAPE_MIN} minutes`);
  cookies.set(COOKIE_ETAPE, jeton, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: DUREE_ETAPE_MIN * 60 });
  return nature === "mfa" ? "/compte/verification" : "/compte/securite";
}
export function etapeCourante(cookies) {
  const j = cookies.get(COOKIE_ETAPE)?.value;
  if (!j) return null;
  return db.prepare(`SELECT e.compte_id, e.nature, e.retour, c.email, c.prenom FROM etapes e JOIN comptes c ON c.id = e.compte_id
    WHERE e.jeton = ? AND e.expire_le > datetime('now')`).get(hacher(j)) ?? null;
}
export function fermerEtape(cookies) {
  const j = cookies.get(COOKIE_ETAPE)?.value;
  if (j) db.prepare("DELETE FROM etapes WHERE jeton = ?").run(hacher(j));
  cookies.delete(COOKIE_ETAPE, { path: "/" });
}
/** Étape franchie : la vraie session s'ouvre. */
export function terminerEtape(cookies, compteId, ip) {
  fermerEtape(cookies);
  ouvrirSession(cookies, compteId, ip);
}
export const retourSur = (r, defaut = "/compte/nageurs") => (typeof r === "string" && /^\/[a-z]/.test(r) && !r.startsWith("//") ? r : defaut);

/* TOTP (RFC 6238 : HMAC-SHA1, 6 chiffres, 30 s). Secret chiffré en AES-256-GCM si CAO_CLE_MFA est défini. */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base32 = (buf) => { let bits = "", out = ""; for (const b of buf) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; };
const deBase32 = (s) => { let bits = ""; for (const ch of s.replace(/[=\s]/g, "").toUpperCase()) { const v = B32.indexOf(ch); if (v < 0) throw new Error("base32"); bits += v.toString(2).padStart(5, "0"); } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
const cleMfa = () => (process.env.CAO_CLE_MFA ? createHash("sha256").update(process.env.CAO_CLE_MFA).digest() : null);
function sceller(secret) {
  const cle = cleMfa();
  if (!cle) return `clair:${secret}`;
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cle, iv);
  const ct = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return `v1:${iv.toString("base64url")}:${c.getAuthTag().toString("base64url")}:${ct.toString("base64url")}`;
}
function desceller(v) {
  if (v.startsWith("clair:")) return v.slice(6);
  const [, iv, tag, ct] = v.split(":");
  const d = createDecipheriv("aes-256-gcm", cleMfa(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}
export const nouveauSecretTotp = () => base32(randomBytes(20));
export const uriTotp = (secret, email) => `otpauth://totp/${encodeURIComponent(`CAO Natation:${email}`)}?secret=${secret}&issuer=${encodeURIComponent("CAO Natation")}&algorithm=SHA1&digits=6&period=30`;
function hotp(secret, pas) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(pas));
  const h = createHmac("sha1", deBase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Pas de temps accepté (±30 s) pour ce code, ou null. */
export function pasTotp(secret, code, maintenant = Date.now()) {
  const c = String(code ?? "").replace(/\D/g, "");
  if (c.length !== 6) return null;
  const pas = Math.floor(maintenant / 30_000);
  for (const p of [pas, pas - 1, pas + 1]) if (timingSafeEqual(Buffer.from(hotp(secret, p)), Buffer.from(c))) return p;
  return null;
}
/** Active l'appli d'authentification après vérification d'un premier code. */
export function activerTotp(compteId, secret, code) {
  const p = pasTotp(secret, code);
  if (p === null) return false;
  db.prepare("UPDATE comptes SET totp = ?, totp_pas = ? WHERE id = ?").run(sceller(secret), p, compteId);
  return true;
}
/** Code d'appli pour un compte : un même code ne sert qu'une fois. */
export function verifierTotp(compteId, code) {
  const c = db.prepare("SELECT totp, totp_pas FROM comptes WHERE id = ?").get(compteId);
  if (!c?.totp) return false;
  const p = pasTotp(desceller(c.totp), code);
  if (p === null || (c.totp_pas ?? -1) >= p) return false;
  db.prepare("UPDATE comptes SET totp_pas = ? WHERE id = ?").run(p, compteId);
  return true;
}
/** Clés MCP « console » (outils entraîneur / responsable) : révoquées quand le mot de passe change ou qu'un moyen de connexion est retiré */
export const revoquerClesConsole = (compteId) => { try { db.prepare("DELETE FROM mcp_jetons WHERE compte_id = ? AND portee = 'console'").run(compteId); } catch {} };
export const desactiverTotp = (compteId) => { revoquerClesConsole(compteId); return db.prepare("UPDATE comptes SET totp = NULL, totp_pas = NULL WHERE id = ?").run(compteId); };

/* Codes de secours : 10 codes à usage unique, montrés une seule fois, seule l'empreinte est gardée. */
const normCode = (s) => String(s ?? "").toLowerCase().replace(/[^a-z2-7]/g, "");
// Empreinte des codes de secours : HMAC avec une clé du serveur (une copie de la base seule ne permet pas de les retrouver)
const empreinteCode = (compteId, c) => { const k = cleMfa(); return k ? "h1$" + createHmac("sha256", k).update(`${compteId}:${normCode(c)}`).digest("hex") : hacher(normCode(c)); };
export function nouveauxCodesSecours(compteId) {
  const codes = Array.from({ length: 10 }, () => base32(randomBytes(5)).toLowerCase().replace(/(.{4})(.{4})/, "$1-$2"));
  db.prepare("DELETE FROM codes_secours WHERE compte_id = ?").run(compteId);
  const ins = db.prepare("INSERT INTO codes_secours (compte_id, empreinte) VALUES (?, ?)");
  for (const c of codes) ins.run(compteId, empreinteCode(compteId, c));
  return codes;
}
export function utiliserCodeSecours(compteId, code) {
  const maj = db.prepare("UPDATE codes_secours SET utilise_le = datetime('now') WHERE compte_id = ? AND empreinte = ? AND utilise_le IS NULL");
  // Nouvelle empreinte (HMAC), ou ancienne (SHA-256) pour les codes générés avant
  return maj.run(compteId, empreinteCode(compteId, code)).changes === 1 || maj.run(compteId, hacher(normCode(code))).changes === 1;
}

/* Défis à usage unique (passkeys), gardés en mémoire 5 minutes, reliés au navigateur par le cookie cao_defi. */
const defis = new Map();
export function poserDefi(cookies, valeur) {
  const id = randomBytes(18).toString("base64url");
  const now = Date.now();
  for (const [k, v] of defis) if (v.t < now - 5 * 60_000) defis.delete(k);
  defis.set(id, { t: now, valeur });
  cookies.set("cao_defi", id, { path: "/", httpOnly: true, secure: true, sameSite: "strict", maxAge: 300 });
}
export function prendreDefi(cookies) {
  const id = cookies.get("cao_defi")?.value;
  cookies.delete("cao_defi", { path: "/" });
  const d = id ? defis.get(id) : null;
  if (id) defis.delete(id);
  return d && d.t > Date.now() - 5 * 60_000 ? d.valeur : null;
}

/** Change (ou définit) le mot de passe et ferme les autres sessions du compte. */
export function changerMotDePasse(cookies, compteId, nouveau) {
  db.prepare("UPDATE comptes SET hash = ? WHERE id = ?").run(hashMotDePasse(nouveau), compteId);
  const j = cookies.get(COOKIE)?.value;
  db.prepare("DELETE FROM sessions WHERE compte_id = ? AND jeton <> ?").run(compteId, j ? hacher(j) : "");
  revoquerClesConsole(compteId);
}

// ——— Confirmation d'identité avant toute modification de la sécurité du compte ———
// Un compte qui a un second facteur doit le présenter de nouveau (passkey, code d'appli ou code de secours) :
// la session est « déverrouillée » quelques minutes, le temps de faire ses changements.
try { db.exec("ALTER TABLE sessions ADD COLUMN eleve_le TEXT"); } catch {}
export const DUREE_DEVERROUILLAGE_MIN = 5;
export function estDeverrouille(cookies) {
  const j = cookies.get(COOKIE)?.value;
  return !!j && !!db.prepare("SELECT 1 FROM sessions WHERE jeton = ? AND eleve_le > datetime('now', ?)").get(hacher(j), `-${DUREE_DEVERROUILLAGE_MIN} minutes`);
}
export function deverrouiller(cookies) {
  const j = cookies.get(COOKIE)?.value;
  if (j) db.prepare("UPDATE sessions SET eleve_le = datetime('now') WHERE jeton = ?").run(hacher(j));
}
export function reverrouiller(cookies) {
  const j = cookies.get(COOKIE)?.value;
  if (j) db.prepare("UPDATE sessions SET eleve_le = NULL WHERE jeton = ?").run(hacher(j));
}
/** Vrai s'il faut d'abord confirmer son identité (compte avec second facteur, session non déverrouillée) */
export const confirmationRequise = (cookies, compteId) => facteurs(compteId).mfa && !estDeverrouille(cookies);
/** Fin du déverrouillage (ISO) pour l'affichage */
export function finDeverrouillage(cookies) {
  const j = cookies.get(COOKIE)?.value;
  const r = j ? db.prepare("SELECT datetime(eleve_le, ?) f FROM sessions WHERE jeton = ? AND eleve_le > datetime('now', ?)").get(`+${DUREE_DEVERROUILLAGE_MIN} minutes`, hacher(j), `-${DUREE_DEVERROUILLAGE_MIN} minutes`) : null;
  return r?.f ? r.f.replace(" ", "T") + "Z" : null;
}

// ——— Confirmation par e-mail après un code de secours ———
// Le code de secours est consommé, puis un code à 6 chiffres est envoyé à l'adresse du compte (10 minutes, 5 essais).
try { db.exec("ALTER TABLE etapes ADD COLUMN code TEXT"); } catch {}
try { db.exec("ALTER TABLE etapes ADD COLUMN essais INTEGER NOT NULL DEFAULT 0"); } catch {}
export function etapeMail(cookies, compteId, retour) {
  const code = String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, "0");
  const jeton = randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM etapes WHERE expire_le < datetime('now') OR (compte_id = ? AND nature = 'mail')").run(compteId);
  db.prepare("INSERT INTO etapes (jeton, compte_id, nature, retour, expire_le, code) VALUES (?, ?, 'mail', ?, datetime('now', '+10 minutes'), ?)").run(hacher(jeton), compteId, retour ?? null, hacher(code));
  cookies.set(COOKIE_ETAPE, jeton, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 600 });
  return code;
}
/** Vrai si le code e-mail est bon ; après 5 erreurs, l'étape est annulée */
export function verifierCodeMail(cookies, code) {
  const j = cookies.get(COOKIE_ETAPE)?.value;
  if (!j) return false;
  const e = db.prepare("SELECT code, essais FROM etapes WHERE jeton = ? AND nature = 'mail' AND expire_le > datetime('now')").get(hacher(j));
  if (!e) return false;
  const ok = /^\d{6}$/.test(String(code ?? "").replace(/\s/g, "")) && timingSafeEqual(Buffer.from(hacher(String(code).replace(/\s/g, ""))), Buffer.from(e.code));
  if (!ok) { db.prepare("UPDATE etapes SET essais = essais + 1 WHERE jeton = ?").run(hacher(j)); if (e.essais + 1 >= 5) db.prepare("DELETE FROM etapes WHERE jeton = ?").run(hacher(j)); }
  return ok;
}

// ——— E-mail vérifié ———
try { db.exec("ALTER TABLE comptes ADD COLUMN email_verifie INTEGER NOT NULL DEFAULT 0"); } catch {}
db.exec("CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
if (!db.prepare("SELECT 1 FROM reglages WHERE cle = 'email_verifie_init'").get()) {
  // Adresse prouvée par Google ou Apple ; accès console déjà accordés par un responsable : conservés
  db.exec(`UPDATE comptes SET email_verifie = 1 WHERE EXISTS (SELECT 1 FROM identites i WHERE i.compte_id = comptes.id AND i.fournisseur IN ('google', 'apple') AND lower(i.email) = lower(comptes.email))
    OR id IN (SELECT compte_id FROM acces_console)`);
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('email_verifie_init', datetime('now'))").run();
}
export const marquerEmailVerifie = (compteId) => db.prepare("UPDATE comptes SET email_verifie = 1 WHERE id = ?").run(compteId);
/** Code de vérification d'e-mail (compte connecté) : 6 chiffres, 30 minutes */
export function codeVerifEmail(compteId) {
  const code = String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, "0");
  db.prepare("DELETE FROM etapes WHERE compte_id = ? AND nature = 'verif'").run(compteId);
  db.prepare("INSERT INTO etapes (jeton, compte_id, nature, expire_le, code) VALUES (?, ?, 'verif', datetime('now', '+30 minutes'), ?)").run(hacher(randomBytes(32).toString("base64url")), compteId, hacher(code));
  return code;
}
export function confirmerEmail(compteId, code) {
  const c = String(code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  const e = db.prepare("SELECT jeton FROM etapes WHERE compte_id = ? AND nature = 'verif' AND code = ? AND expire_le > datetime('now')").get(compteId, hacher(c));
  if (!e) return false;
  db.prepare("DELETE FROM etapes WHERE jeton = ?").run(e.jeton);
  marquerEmailVerifie(compteId);
  return true;
}
/** Ferme toutes les autres sessions du compte (après retrait d'un moyen de connexion) */
export function fermerAutresSessions(cookies, compteId) {
  revoquerClesConsole(compteId);
  const j = cookies.get(COOKIE)?.value;
  return db.prepare("DELETE FROM sessions WHERE compte_id = ? AND jeton <> ?").run(compteId, j ? hacher(j) : "").changes;
}
/** Efface tous les moyens de connexion d'un compte non vérifié (rattachement par un fournisseur qui prouve l'adresse) */
export function reinitialiserAcces(compteId) {
  db.prepare("UPDATE comptes SET hash = '', totp = NULL, totp_pas = NULL WHERE id = ?").run(compteId);
  db.prepare("DELETE FROM passkeys WHERE compte_id = ?").run(compteId);
  db.prepare("DELETE FROM codes_secours WHERE compte_id = ?").run(compteId);
  db.prepare("DELETE FROM sessions WHERE compte_id = ?").run(compteId);
  try { db.prepare("DELETE FROM mcp_jetons WHERE compte_id = ?").run(compteId); } catch {}
}
