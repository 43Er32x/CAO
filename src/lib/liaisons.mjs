/**
 * Liaison d'une fiche nageur à un compte (le nageur lui-même ou un parent), avec vérification :
 *  - par le club : la demande (date de naissance complète, lien de parenté) est validée à la main dans la console ;
 *  - par code : le club remet en main propre un code à usage unique, lié à un nageur, qui valide aussitôt.
 */
import { randomBytes, createHash } from "node:crypto";
import { db } from "./db.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS liaisons (
  id INTEGER PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, iuf TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('nageur', 'parent')), statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'valide', 'refuse')),
  naissance TEXT, parente TEXT, message TEXT, preuve TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')), traite_le TEXT, traite_par TEXT,
  UNIQUE (compte_id, iuf)
);
CREATE INDEX IF NOT EXISTS liaisons_iuf ON liaisons (iuf, statut);
CREATE TABLE IF NOT EXISTS codes_liaison (
  id INTEGER PRIMARY KEY, iuf TEXT NOT NULL, hash TEXT NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'parent',
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), expire_le TEXT NOT NULL, utilise_le TEXT, utilise_par INTEGER, cree_par TEXT
);
CREATE TABLE IF NOT EXISTS demandes_retrait (
  id INTEGER PRIMARY KEY, iuf TEXT NOT NULL, compte_id INTEGER, contact TEXT, message TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')), traite_le TEXT
);`);

// Jeton du QR code présenté au club (lisible seulement par un responsable connecté)
for (const sql of ["ALTER TABLE liaisons ADD COLUMN jeton TEXT"]) { try { db.exec(sql); } catch {} }
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS liaisons_jeton ON liaisons (jeton)");
export const liaisonParJeton = (jeton) => /^[\w-]{20,60}$/.test(jeton ?? "") ? db.prepare(`SELECT l.*, n.nom, n.annee, n.sexe, n.club, n.cao_fin, c.prenom cprenom, c.email, c.cree_le compte_le,
    (SELECT COUNT(*) FROM liaisons x WHERE x.iuf = l.iuf AND x.statut = 'valide' AND x.id <> l.id) deja
  FROM liaisons l JOIN nageurs n ON n.iuf = l.iuf JOIN comptes c ON c.id = l.compte_id WHERE l.jeton = ?`).get(jeton) : null;
const hacher = (c) => createHash("sha256").update(c.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");
// Alphabet sans caractères ambigus (0/O, 1/I/L)
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const lienValide = (compteId, iuf) => !!compteId && !!db.prepare("SELECT 1 FROM liaisons WHERE compte_id = ? AND iuf = ? AND statut = 'valide'").get(compteId, iuf);
export const liaisonDe = (compteId, iuf) => compteId ? db.prepare("SELECT * FROM liaisons WHERE compte_id = ? AND iuf = ?").get(compteId, iuf) : null;
export const ficheVerifiee = (iuf) => !!db.prepare("SELECT 1 FROM liaisons WHERE iuf = ? AND statut = 'valide'").get(iuf);
// Profil public facultatif d'une fiche liée : photo (majeurs), Strava, Instagram
db.exec(`CREATE TABLE IF NOT EXISTS profils (iuf TEXT PRIMARY KEY, photo INTEGER, strava TEXT, instagram TEXT, maj_le TEXT NOT NULL DEFAULT (datetime('now')))`);
for (const sql of ["ALTER TABLE entraineurs ADD COLUMN email TEXT"]) { try { db.exec(sql); } catch {} }
export const profilDe = (iuf) => db.prepare("SELECT * FROM profils WHERE iuf = ?").get(iuf) ?? null;
export function majProfil(iuf, champs) {
  db.prepare("INSERT INTO profils (iuf) VALUES (?) ON CONFLICT(iuf) DO NOTHING").run(iuf);
  for (const [k, v] of Object.entries(champs)) if (["photo", "strava", "instagram"].includes(k)) db.prepare(`UPDATE profils SET ${k} = ?, maj_le = datetime('now') WHERE iuf = ?`).run(v, iuf);
}
/** Lien Strava : URL de profil athlète (ou simple numéro) → URL propre, sinon null */
export function urlStrava(v) {
  const s = String(v ?? "").trim(); if (!s) return null;
  const m = /^(?:https?:\/\/)?(?:www\.)?strava\.com\/athletes\/([\w-]{1,40})\/?$/i.exec(s) ?? /^(\d{3,15})$/.exec(s);
  if (!m) throw new Error("Lien Strava invalide : colle l'adresse de ton profil (strava.com/athletes/…).");
  return `https://www.strava.com/athletes/${m[1]}`;
}
/** Compte Instagram : @pseudo ou URL → pseudo, sinon null */
export function pseudoInstagram(v) {
  const s = String(v ?? "").trim(); if (!s) return null;
  const m = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:\?.*)?$/i.exec(s) ?? /^@?([A-Za-z0-9._]{1,30})$/.exec(s);
  if (!m) throw new Error("Compte Instagram invalide : indique ton @pseudo.");
  return m[1];
}
/** Qui peut scanner et valider : les responsables (CAO_ADMINS) et les entraîneurs dont l'adresse est renseignée dans la console */
export const estEntraineur = (compte) => !!compte && !!db.prepare("SELECT 1 FROM entraineurs WHERE email = ? COLLATE NOCASE").get(compte.email);
/** Demande simple depuis « Mon espace » : « c'est ma fiche » ; un compte = une fiche */
export function demanderMaFiche(compte, nageur) {
  const autre = db.prepare("SELECT 1 FROM liaisons WHERE iuf = ? AND statut = 'valide' AND compte_id <> ?").get(nageur.iuf, compte.id);
  if (autre) throw new Error("Cette fiche est déjà liée à un autre compte : parles-en à ton entraîneur.");
  const deja = db.prepare("SELECT iuf FROM liaisons WHERE compte_id = ? AND statut IN ('attente', 'valide') AND iuf <> ?").get(compte.id, nageur.iuf);
  if (deja) throw new Error("Ton compte est déjà lié (ou en cours de liaison) à une autre fiche.");
  db.prepare(`INSERT INTO liaisons (compte_id, iuf, role, jeton) VALUES (?, ?, 'nageur', ?)
    ON CONFLICT(compte_id, iuf) DO UPDATE SET statut = 'attente', jeton = excluded.jeton, cree_le = datetime('now'), traite_le = NULL, traite_par = NULL`)
    .run(compte.id, nageur.iuf, randomBytes(24).toString("base64url"));
}
export const liaisonsDuCompte = (compteId) => db.prepare(`SELECT l.*, n.nom, n.annee, n.sexe FROM liaisons l JOIN nageurs n ON n.iuf = l.iuf WHERE l.compte_id = ? ORDER BY l.statut = 'valide' DESC, l.cree_le DESC`).all(compteId);
export const ageDe = (annee) => (annee ? new Date().getFullYear() - annee : null);

/** Demande de liaison : contrôles immédiats (année de naissance, mineur = parent seulement), puis attente de validation par le club */
export function demander(compte, nageur, { role, naissance, parente, message }) {
  if (!["nageur", "parent"].includes(role)) throw new Error("Choisis : c'est moi, ou c'est mon enfant.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(naissance ?? "")) throw new Error("Indique la date de naissance complète du nageur.");
  if (nageur.annee && Number(naissance.slice(0, 4)) !== nageur.annee) throw new Error("Cette date de naissance ne correspond pas à la licence FFN de ce nageur.");
  const age = ageDe(nageur.annee);
  if (role === "nageur" && age !== null && age < 18) throw new Error("Pour un nageur mineur, la fiche se lie au compte d'un parent.");
  if (role === "parent" && !String(parente ?? "").trim()) throw new Error("Précise ton lien avec le nageur (mère, père, tuteur…).");
  const existe = liaisonDe(compte.id, nageur.iuf);
  if (existe?.statut === "valide") throw new Error("Cette fiche est déjà liée à ton compte.");
  if (existe?.statut === "refuse" && existe.traite_le > new Date(Date.now() - 30 * 86400_000).toISOString().replace("T", " ").slice(0, 19)) throw new Error("Ta précédente demande a été refusée par le club : contacte-le directement.");
  // Indice pour le club : une inscription faite sur le site par ce compte, au même nom et à la même date de naissance
  let insc = null;
  try { insc = db.prepare(`SELECT 1 FROM membres WHERE compte_id = ? AND naissance = ? AND lower(nom || ' ' || prenom) = lower(?)`).get(compte.id, naissance, nageur.nom); } catch {}
  db.prepare(`INSERT INTO liaisons (compte_id, iuf, role, naissance, parente, message, preuve) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(compte_id, iuf) DO UPDATE SET role = excluded.role, statut = 'attente', naissance = excluded.naissance, parente = excluded.parente,
      message = excluded.message, preuve = excluded.preuve, cree_le = datetime('now'), traite_le = NULL, traite_par = NULL`)
    .run(compte.id, nageur.iuf, role, naissance, String(parente ?? "").slice(0, 60), String(message ?? "").slice(0, 400), insc ? "inscription" : null);
  db.prepare("UPDATE liaisons SET jeton = ? WHERE compte_id = ? AND iuf = ?").run(randomBytes(24).toString("base64url"), compte.id, nageur.iuf);
}

/** QR code (SVG) de la demande : il ouvre la page de vérification de la console */
export async function qrDemande(jeton, site) {
  const QR = (await import("qrcode")).default;
  return QR.toString(`${site}/console/verifier/${jeton}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#06080c", light: "#ffffff" } });
}

/** Code à usage unique pour un nageur, valable 30 jours ; seule l'empreinte est gardée, le code n'est affiché qu'une fois */
export function creerCode(iuf, role, admin) {
  const brut = Array.from(randomBytes(10), (b) => ALPHA[b % ALPHA.length]).join("");
  const code = `CAO-${brut.slice(0, 5)}-${brut.slice(5)}`;
  db.prepare("INSERT INTO codes_liaison (iuf, hash, role, expire_le, cree_par) VALUES (?, ?, ?, datetime('now', '+30 days'), ?)").run(iuf, hacher(code), role === "nageur" ? "nageur" : "parent", admin);
  return code;
}

/** Utilise un code : lie aussitôt le nageur du code au compte ; renvoie l'IUF */
export function utiliserCode(compte, code) {
  const c = db.prepare("SELECT * FROM codes_liaison WHERE hash = ? AND utilise_le IS NULL AND expire_le > datetime('now')").get(hacher(String(code ?? "")));
  if (!c) throw new Error("Code inconnu, expiré ou déjà utilisé.");
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE codes_liaison SET utilise_le = datetime('now'), utilise_par = ? WHERE id = ?").run(compte.id, c.id);
    db.prepare(`INSERT INTO liaisons (compte_id, iuf, role, statut, preuve, traite_le, traite_par) VALUES (?, ?, ?, 'valide', 'code', datetime('now'), 'code')
      ON CONFLICT(compte_id, iuf) DO UPDATE SET statut = 'valide', preuve = 'code', traite_le = datetime('now'), traite_par = 'code'`).run(compte.id, c.iuf, c.role);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  return c.iuf;
}

export function traiter(id, statut, admin) {
  return db.prepare("UPDATE liaisons SET statut = ?, traite_le = datetime('now'), traite_par = ? WHERE id = ?").run(statut, admin, id).changes;
}
