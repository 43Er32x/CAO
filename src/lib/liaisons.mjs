import { emailVerifie } from "./auth.mjs";
/**
 * Liaison d'une fiche nageur à un compte (le nageur lui-même ou un parent), avec vérification :
 *  depuis « Mon espace », le nageur demande sa fiche et présente un QR code que son entraîneur scanne pour valider.
 */
import { randomBytes } from "node:crypto";
import { db } from "./db.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS liaisons (
  id INTEGER PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, iuf TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('nageur', 'parent')), statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'valide', 'refuse')),
  naissance TEXT, parente TEXT, message TEXT, preuve TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')), traite_le TEXT, traite_par TEXT,
  UNIQUE (compte_id, iuf)
);
CREATE INDEX IF NOT EXISTS liaisons_iuf ON liaisons (iuf, statut);
CREATE TABLE IF NOT EXISTS demandes_retrait (
  id INTEGER PRIMARY KEY, iuf TEXT NOT NULL, compte_id INTEGER, contact TEXT, message TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')), traite_le TEXT
);`);

// Jeton du QR code présenté au club (lisible seulement par un responsable connecté)
for (const sql of ["ALTER TABLE liaisons ADD COLUMN jeton TEXT"]) { try { db.exec(sql); } catch {} }
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS liaisons_jeton ON liaisons (jeton)");
// Un compte = une fiche (et une fiche = un compte) : garanti par la base
try {
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS liaisons_un_par_compte ON liaisons (compte_id) WHERE statut = 'valide'");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS liaisons_un_par_fiche ON liaisons (iuf) WHERE statut = 'valide'");
} catch (e) { console.error("liaisons : index d'unicité non créé", e); }
export const liaisonParJeton = (jeton) => /^[\w-]{20,60}$/.test(jeton ?? "") ? db.prepare(`SELECT l.*, n.nom, n.annee, n.sexe, n.club, n.cao_fin, c.prenom cprenom, c.email, c.cree_le compte_le,
    (SELECT COUNT(*) FROM liaisons x WHERE x.iuf = l.iuf AND x.statut = 'valide' AND x.id <> l.id) deja
  FROM liaisons l JOIN nageurs n ON n.iuf = l.iuf JOIN comptes c ON c.id = l.compte_id WHERE l.jeton = ?`).get(jeton) : null;
// Alphabet sans caractères ambigus (0/O, 1/I/L)

export const lienValide = (compteId, iuf) => !!compteId && !!db.prepare("SELECT 1 FROM liaisons WHERE compte_id = ? AND iuf = ? AND statut = 'valide'").get(compteId, iuf);
export const liaisonDe = (compteId, iuf) => compteId ? db.prepare("SELECT * FROM liaisons WHERE compte_id = ? AND iuf = ?").get(compteId, iuf) : null;
export const ficheVerifiee = (iuf) => !!db.prepare("SELECT 1 FROM liaisons WHERE iuf = ? AND statut = 'valide'").get(iuf);
// Profil public facultatif d'une fiche liée : photo (majeurs), Strava, Instagram
db.exec(`CREATE TABLE IF NOT EXISTS profils (iuf TEXT PRIMARY KEY, photo INTEGER, strava TEXT, instagram TEXT, maj_le TEXT NOT NULL DEFAULT (datetime('now')))`);
for (const sql of ["ALTER TABLE entraineurs ADD COLUMN email TEXT", "ALTER TABLE profils ADD COLUMN bio TEXT"]) { try { db.exec(sql); } catch {} }
export const profilDe = (iuf) => db.prepare("SELECT * FROM profils WHERE iuf = ?").get(iuf) ?? null;
export function majProfil(iuf, champs) {
  db.prepare("INSERT INTO profils (iuf) VALUES (?) ON CONFLICT(iuf) DO NOTHING").run(iuf);
  for (const [k, v] of Object.entries(champs)) if (["photo", "strava", "instagram", "bio"].includes(k)) db.prepare(`UPDATE profils SET ${k} = ?, maj_le = datetime('now') WHERE iuf = ?`).run(v, iuf);
}
/** Lien Strava : profil athlète (strava.com/athletes/…), numéro seul, ou lien de partage de l'appli (strava.app.link/…) → URL propre */
export async function urlStrava(v) {
  const s = String(v ?? "").trim(); if (!s) return null;
  const m = /^(?:https?:\/\/)?(?:www\.)?strava\.com\/athletes\/([\w-]{1,40})\/?(?:\?.*)?$/i.exec(s) ?? /^(\d{3,15})$/.exec(s);
  if (m) return `https://www.strava.com/athletes/${m[1]}`;
  const lien = /^(?:https?:\/\/)?strava\.app\.link\/([A-Za-z0-9]{4,30})\/?(?:\?.*)?$/i.exec(s);
  if (!lien) throw new Error("Lien Strava invalide : colle le lien de ton profil (strava.app.link/… ou strava.com/athletes/…).");
  const court = `https://strava.app.link/${lien[1]}`;
  // Le lien de partage redirige vers le profil : on essaie de retrouver l'adresse du profil, sinon on garde le lien tel quel
  try {
    const r = await fetch(court, { redirect: "follow", signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0" } });
    const trouve = /strava\.com\/athletes\/(\d{1,15})/.exec(r.url) ?? /strava\.com(?:\/|%2F)athletes(?:\/|%2F)(\d{1,15})/i.exec((await r.text()).slice(0, 200_000));
    if (trouve) return `https://www.strava.com/athletes/${trouve[1]}`;
  } catch {}
  return court;
}
/** Bio courte (140 caractères) : texte simple, sans lien ni coordonnées */
export function bioPropre(v) {
  const s = String(v ?? "").replace(/[\x00-\x1f\x7f]+/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if ([...s].length > 140) throw new Error("Ta bio dépasse 140 caractères.");
  if (/https?:|www\.|\.(com|fr|net|org|io|me|ly)\b|@\w+\.\w|(?:\d[\s.-]?){9,}/i.test(s)) throw new Error("Pas de lien, d'adresse e-mail ni de numéro de téléphone dans la bio.");
  return s;
}
/** Compte Instagram : @pseudo ou URL → pseudo, sinon null */
export function pseudoInstagram(v) {
  const s = String(v ?? "").trim(); if (!s) return null;
  const m = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:\?.*)?$/i.exec(s) ?? /^@?([A-Za-z0-9._]{1,30})$/.exec(s);
  if (!m) throw new Error("Compte Instagram invalide : indique ton @pseudo.");
  return m[1];
}
/** Qui peut scanner et valider : les responsables (CAO_ADMINS) et les entraîneurs dont l'adresse est renseignée dans la console */
export const estEntraineur = (compte) => !!compte && emailVerifie(compte) && (!!db.prepare("SELECT 1 FROM entraineurs WHERE email = ? COLLATE NOCASE").get(compte.email) || !!db.prepare("SELECT 1 FROM acces_console WHERE compte_id = ? AND role = 'entraineur'").get(compte.id));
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

/** QR code (SVG) de la demande : il ouvre la page de vérification de la console */
export async function qrDemande(jeton, site) {
  const QR = (await import("qrcode")).default;
  return QR.toString(`${site}/console/verifier/${jeton}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#06080c", light: "#ffffff" } });
}

/** Code à usage unique pour un nageur, valable 30 jours ; seule l'empreinte est gardée, le code n'est affiché qu'une fois */
export function traiter(id, statut, admin, validateurId = null) {
  // Personne ne valide (ni ne refuse) sa propre demande
  if (validateurId && db.prepare("SELECT 1 FROM liaisons WHERE id = ? AND compte_id = ?").get(id, validateurId))
    throw new Error("Tu ne peux pas traiter ta propre demande : un autre responsable ou un entraîneur doit la vérifier.");
  if (statut === "valide") {
    // Un compte = une fiche, une fiche = un compte
    const l = db.prepare("SELECT compte_id, iuf FROM liaisons WHERE id = ?").get(id);
    if (l && db.prepare("SELECT 1 FROM liaisons WHERE statut = 'valide' AND id <> ? AND (compte_id = ? OR iuf = ?)").get(id, l.compte_id, l.iuf))
      throw new Error("Impossible de valider : ce compte est déjà lié à une autre fiche, ou cette fiche à un autre compte.");
  }
  // Seules les demandes en attente se traitent ici (révoquer une liaison validée reste réservé aux responsables)
  const n = db.prepare("UPDATE liaisons SET statut = ?, traite_le = datetime('now'), traite_par = ? WHERE id = ? AND statut = 'attente'").run(statut, admin, id).changes;
  if (!n) throw new Error("Cette demande a déjà été traitée.");
  return n;
}

/* ——— Pré-approbation par import CSV (e-mail, IUF) : liaison validée sans passer par un entraîneur ——— */
db.exec(`CREATE TABLE IF NOT EXISTS liaisons_preapprouvees (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE, iuf TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'nageur',
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), cree_par TEXT, applique_le TEXT, compte_id INTEGER,
  UNIQUE (email, iuf)
)`);
const RE_MAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
/** Lit un CSV « e-mail ; IUF [; parent] » (virgule, point-virgule ou tabulation ; en-tête facultatif ; colonnes dans n'importe quel ordre) */
export function lireCsvPreapprobation(texte) {
  const lignes = String(texte ?? "").replace(/^\u{FEFF}/u, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const sortie = [];
  lignes.forEach((l, k) => {
    const cases = l.split(/[;,\t]/).map((c) => c.trim().replace(/^"(.*)"$/, "$1").trim());
    const email = cases.find((c) => RE_MAIL.test(c));
    const iuf = cases.find((c) => /^\d{5,9}$/.test(c));
    const role = cases.some((c) => /^parent$/i.test(c)) ? "parent" : "nageur";
    if (!email && !iuf && k === 0) return; // en-tête
    sortie.push({ ligne: k + 1, brut: l.slice(0, 120), email: email?.toLowerCase() ?? null, iuf: iuf ?? null, role });
  });
  return sortie;
}
/** Lie tout de suite un compte à une fiche (un compte = une fiche, une fiche = un compte) ; renvoie le problème éventuel */
function lierDirect(compteId, iuf, role, par) {
  if (db.prepare("SELECT 1 FROM liaisons WHERE statut = 'valide' AND compte_id = ? AND iuf <> ?").get(compteId, iuf)) return "Ce compte est déjà lié à une autre fiche.";
  if (db.prepare("SELECT 1 FROM liaisons WHERE statut = 'valide' AND iuf = ? AND compte_id <> ?").get(iuf, compteId)) return "Cette fiche est déjà liée à un autre compte.";
  db.prepare(`INSERT INTO liaisons (compte_id, iuf, role, statut, traite_le, traite_par) VALUES (?, ?, ?, 'valide', datetime('now'), ?)
    ON CONFLICT(compte_id, iuf) DO UPDATE SET statut = 'valide', role = excluded.role, traite_le = datetime('now'), traite_par = excluded.traite_par, jeton = NULL`).run(compteId, iuf, role, par);
  db.prepare("DELETE FROM liaisons WHERE compte_id = ? AND iuf <> ? AND statut = 'attente'").run(compteId, iuf);
  return null;
}
export function importerPreapprobations(lignes, par) {
  const res = [];
  for (const r of lignes) {
    if (!r.email || !r.iuf) { res.push({ ...r, etat: "erreur", detail: !r.email ? "E-mail manquant ou invalide." : "IUF manquant (numéro FFN de 5 à 9 chiffres)." }); continue; }
    const n = db.prepare("SELECT nom FROM nageurs WHERE iuf = ?").get(r.iuf);
    if (!n) { res.push({ ...r, etat: "erreur", detail: "IUF inconnu : ce nageur n'est pas dans la base du club." }); continue; }
    db.prepare("INSERT INTO liaisons_preapprouvees (email, iuf, role, cree_par) VALUES (?, ?, ?, ?) ON CONFLICT(email, iuf) DO UPDATE SET role = excluded.role, cree_par = excluded.cree_par, applique_le = NULL, compte_id = NULL").run(r.email, r.iuf, r.role, par);
    const c = db.prepare("SELECT id, email, email_verifie FROM comptes WHERE email = ? COLLATE NOCASE").get(r.email);
    if (c && emailVerifie(c)) {
      const pb = lierDirect(c.id, r.iuf, r.role, `import CSV (${par})`);
      if (pb) res.push({ ...r, nom: n.nom, etat: "erreur", detail: pb });
      else { db.prepare("UPDATE liaisons_preapprouvees SET applique_le = datetime('now'), compte_id = ? WHERE email = ? AND iuf = ?").run(c.id, r.email, r.iuf); res.push({ ...r, nom: n.nom, etat: "lie", detail: "Compte existant : fiche liée." }); }
    } else res.push({ ...r, nom: n.nom, etat: "attente", detail: c ? "Compte existant mais e-mail pas encore vérifié : liée dès qu'il le sera." : "Pas encore de compte : liée automatiquement à sa création." });
  }
  return res;
}
/** À l'arrivée dans Mon espace : applique la pré-approbation de l'adresse du compte (e-mail vérifié uniquement) */
export function appliquerPreapprobations(compte) {
  if (!compte?.email || !emailVerifie(compte)) return 0;
  const p = db.prepare("SELECT * FROM liaisons_preapprouvees WHERE email = ? COLLATE NOCASE AND applique_le IS NULL ORDER BY id DESC").all(compte.email);
  for (const x of p) {
    if (lierDirect(compte.id, x.iuf, x.role, `import CSV (${x.cree_par ?? "club"})`)) continue;
    db.prepare("UPDATE liaisons_preapprouvees SET applique_le = datetime('now'), compte_id = ? WHERE id = ?").run(compte.id, x.id);
    return 1;
  }
  return 0;
}
export const preapprobationsEnAttente = () => db.prepare("SELECT p.*, n.nom FROM liaisons_preapprouvees p LEFT JOIN nageurs n ON n.iuf = p.iuf WHERE p.applique_le IS NULL ORDER BY p.cree_le DESC, p.id DESC").all();
export const supprimerPreapprobation = (id) => db.prepare("DELETE FROM liaisons_preapprouvees WHERE id = ?").run(Number(id)).changes;
