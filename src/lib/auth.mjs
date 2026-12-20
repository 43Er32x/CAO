import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { db } from "./db.mjs";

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
export function verifierMotDePasse(mdp, stocke) {
  const [, sel, h] = stocke.split("$");
  const calc = scryptSync(mdp, Buffer.from(sel, "hex"), 64, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(calc, Buffer.from(h, "hex"));
}

export function ouvrirSession(cookies, compteId) {
  const jeton = randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO sessions (jeton, compte_id, expire_le) VALUES (?, ?, datetime('now', ?))").run(hacher(jeton), compteId, `+${DUREE_J} days`);
  cookies.set(COOKIE, jeton, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: DUREE_J * 86400 });
  poserIndice(cookies, db.prepare("SELECT prenom FROM comptes WHERE id = ?").get(compteId)?.prenom);
}
export function fermerSession(cookies) {
  const j = cookies.get(COOKIE)?.value;
  if (j) db.prepare("DELETE FROM sessions WHERE jeton = ?").run(hacher(j));
  cookies.delete(COOKIE, { path: "/" });
  cookies.delete(INDICE, { path: "/" });
}
/** Responsables du club : emails listés dans CAO_ADMINS (séparés par des virgules). */
export const estAdmin = (compte) => !!compte && (process.env.CAO_ADMINS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean).includes(compte.email.toLowerCase());
export function compteCourant(cookies) {
  const j = cookies.get(COOKIE)?.value;
  if (!j) { if (cookies.get(INDICE)) try { cookies.delete(INDICE, { path: "/" }); } catch {} return null; }
  const c = db.prepare("SELECT c.id, c.email, c.prenom FROM sessions s JOIN comptes c ON c.id = s.compte_id WHERE s.jeton = ? AND s.expire_le > datetime('now')").get(hacher(j)) ?? null;
  try {
    if (c && !cookies.get(INDICE)) poserIndice(cookies, c.prenom); // sessions ouvertes avant l'indice
    if (!c && cookies.get(INDICE)) cookies.delete(INDICE, { path: "/" });
  } catch {}
  return c;
}

/** Formulaires : la requête doit venir de ce site (en-tête Origin), contre les envois depuis un autre site. */
export function origineValide(request) {
  const o = request.headers.get("origin");
  if (!o) return false;
  try { return new URL(o).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); } catch { return false; }
}

/** Limite simple en mémoire : n essais par clé et par quart d'heure. */
const essais = new Map();
export function tropDEssais(cle, max = 8) {
  const now = Date.now(), e = essais.get(cle);
  if (!e || now - e.t > 15 * 60_000) { essais.set(cle, { t: now, n: 1 }); return false; }
  e.n++;
  return e.n > max;
}
export const ipDe = (request, clientAddress) => request.headers.get("cf-connecting-ip") ?? clientAddress ?? "?";
