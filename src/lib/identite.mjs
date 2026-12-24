/**
 * Identité du nageur : son ID FFN (IUF), quel que soit le compte qui l'inscrit et paie.
 * - membre = le profil saisi par le payeur ; il désigne une fiche FFN si la licence et l'état civil concordent ;
 * - payeur = compte qui inscrit un nageur sans être lié à sa fiche. Le nageur est placé tout de suite dans son groupe, mais le payeur
 *   ne reçoit ses messages et convocations qu'une fois confirmé (par le nageur, ou par le club s'il n'a pas de compte) :
 *   licences, noms et années de naissance sont publics à la FFN, les connaître ne prouve rien.
 */
import { db } from "./db.mjs";
import "./inscriptions.mjs";
import "./liaisons.mjs";
import { tropDEssais } from "./auth.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS payeurs (
  id INTEGER PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, iuf TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'valide', 'refuse')),
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), prevenu_le TEXT, traite_le TEXT, traite_par TEXT, UNIQUE (compte_id, iuf)
);
CREATE INDEX IF NOT EXISTS payeurs_iuf ON payeurs (iuf, statut);`);
// « Ce n'est pas lui » : ne plus proposer de fiche FFN pour ce membre
try { db.exec("ALTER TABLE membres ADD COLUMN sans_fiche INTEGER NOT NULL DEFAULT 0"); } catch {}

const sansAccents = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z]+/g, " ").trim();
const mots = (s) => sansAccents(s).split(" ").filter((x) => x.length > 1);

/** La fiche FFN est-elle bien celle de cette personne ? (un mot du nom, un mot du prénom, année et sexe) */
export function ficheConcorde(m, nageur) {
  if (!nageur) return false;
  const t = new Set(mots(nageur.nom));
  return mots(m.nom).some((x) => t.has(x)) && mots(m.prenom).some((x) => t.has(x))
    && (!nageur.annee || nageur.annee === Number(String(m.naissance).slice(0, 4))) && (!nageur.sexe || nageur.sexe === m.sexe);
}
/** Fiche FFN trouvée d'après l'état civil : même nom complet, même année (et même sexe si connu), un seul résultat */
export function iufParNom(m) {
  // Mots triés : nom et prénom inversés à la saisie, c'est la même personne
  const tri = (s) => sansAccents(s).split(" ").sort().join(" "), cible = tri(`${m.nom} ${m.prenom}`);
  const c = db.prepare("SELECT iuf, nom, sexe FROM nageurs WHERE annee = ?").all(Number(String(m.naissance).slice(0, 4))).filter((n) => tri(n.nom) === cible && (!n.sexe || n.sexe === m.sexe));
  return c.length === 1 ? c[0].iuf : null;
}
export const iufDuMembre = (m) => (m.licence && db.prepare("SELECT 1 FROM nageurs WHERE iuf = ?").get(m.licence) ? m.licence : iufParNom(m));

const lie = (compteId, iuf) => !!db.prepare("SELECT 1 FROM liaisons WHERE compte_id = ? AND iuf = ? AND statut = 'valide'").get(compteId, iuf);
export const payeurDe = (compteId, iuf) => db.prepare("SELECT * FROM payeurs WHERE compte_id = ? AND iuf = ?").get(compteId, iuf) ?? null;
/** Compte de confiance pour ce nageur : fiche liée, ou payeur confirmé */
export const accesConfirme = (compteId, iuf) => lie(compteId, iuf) || payeurDe(compteId, iuf)?.statut === "valide";
/** Fiches FFN dont le compte reçoit messages et convocations */
export const iufsConfirmes = (compteId) => db.prepare(`SELECT iuf FROM liaisons WHERE compte_id = ?1 AND statut = 'valide'
  UNION SELECT iuf FROM payeurs WHERE compte_id = ?1 AND statut = 'valide'`).all(compteId).map((r) => r.iuf);
export const comptesConfirmes = (iuf) => db.prepare(`SELECT compte_id FROM liaisons WHERE iuf = ?1 AND statut = 'valide'
  UNION SELECT compte_id FROM payeurs WHERE iuf = ?1 AND statut = 'valide'`).all(iuf).map((r) => r.compte_id);

/** Clé du nageur dans les groupes : son ID FFN dès qu'il est sûr, sinon m<id> (nouveau nageur, licence qui ne concorde pas, payeur refusé) */
export function cleDuMembre(m) {
  let iuf = null;
  if (m.licence && ficheConcorde(m, db.prepare("SELECT nom, annee, sexe FROM nageurs WHERE iuf = ?").get(m.licence))) iuf = m.licence;
  // Sans licence reconnue, une simple ressemblance ne compte que si le compte est déjà rattaché à cette fiche
  else if (!m.sans_fiche) { const x = iufParNom(m); if (x && accesConfirme(m.compte_id, x)) iuf = x; }
  return iuf && payeurDe(m.compte_id, iuf)?.statut !== "refuse" ? iuf : `m${m.id}`;
}
/** Profil sans fiche reconnue (pas de licence, ou numéro erroné) : fiche FFN du même nom, à faire confirmer (jamais une fiche masquée) */
export function propositionFiche(m) {
  if (m.sans_fiche || !cleDuMembre(m).startsWith("m")) return null;
  const iuf = iufParNom(m);
  if (!iuf || payeurDe(m.compte_id, iuf)?.statut === "refuse") return null;
  return db.prepare("SELECT iuf, nom, annee, sexe FROM nageurs WHERE iuf = ? AND masque = 0 AND etoile IS NULL").get(iuf) ?? null;
}
/** « Oui, c'est sa fiche » : licence, nom et prénom repris de la FFN ; « Non » : ne plus proposer */
export function repondreProposition(m, oui) {
  const f = propositionFiche(m);
  if (!f) return;
  if (!oui) { db.prepare("UPDATE membres SET sans_fiche = 1 WHERE id = ?").run(m.id); return; }
  const w = String(f.nom).split(" "), nom = w.filter((x) => x === x.toUpperCase()).join(" "), prenom = w.filter((x) => x !== x.toUpperCase()).join(" ");
  db.prepare("UPDATE membres SET licence = ?, nom = ?, prenom = ? WHERE id = ?").run(f.iuf, nom && prenom ? nom : m.nom, nom && prenom ? prenom : m.prenom, m.id);
}
/** Problème éventuel d'une licence saisie pour ce nageur (sans dire à qui elle appartient) */
export function licenceRefusee(licence, m) {
  if (licence.length < 5 || licence.length > 10) return "Le numéro de licence FFN (IUF) est un nombre de 5 à 10 chiffres. Laisse vide si tu ne l'as pas.";
  const fiche = db.prepare("SELECT nom, annee, sexe FROM nageurs WHERE iuf = ?").get(licence);
  return fiche && !ficheConcorde(m, fiche) ? "Cette licence ne correspond pas à ce nageur : vérifie le numéro, le nom, le prénom, le sexe et l'année de naissance." : "";
}
/** Réponse au formulaire FicheFFN.astro ; renvoie le message d'erreur, ou "" */
export function relierFiche(compteId, membreId, f) {
  const m = db.prepare("SELECT * FROM membres WHERE id = ? AND compte_id = ?").get(membreId, compteId);
  if (!m || !cleDuMembre(m).startsWith("m")) return "Profil introuvable, ou déjà relié à sa fiche.";
  if (f.get("action") === "fiche") { repondreProposition(m, !f.get("non")); return ""; }
  if (tropDEssais(`licence:${compteId}`, 10)) return "Trop d'essais : réessaie dans un quart d'heure.";
  const licence = String(f.get("licence") ?? "").replace(/\D/g, ""), ko = licenceRefusee(licence, m);
  if (!ko) db.prepare("UPDATE membres SET licence = ?, sans_fiche = 0 WHERE id = ?").run(licence, m.id);
  return ko;
}
/** Le payeur n'est pas lié à la fiche : rattachement à confirmer */
export function declarerPayeur(compteId, iuf) {
  if (!lie(compteId, iuf)) db.prepare("INSERT OR IGNORE INTO payeurs (compte_id, iuf) VALUES (?, ?)").run(compteId, iuf);
}
/** Prévient le nageur qui a son propre compte qu'un autre compte l'a inscrit (une seule fois) */
export async function prevenirNageurs() {
  for (const p of db.prepare(`SELECT p.id, p.iuf, l.compte_id FROM payeurs p JOIN liaisons l ON l.iuf = p.iuf AND l.statut = 'valide' WHERE p.statut = 'attente' AND p.prevenu_le IS NULL`).all()) {
    db.prepare("UPDATE payeurs SET prevenu_le = datetime('now') WHERE id = ?").run(p.id);
    const { envoyer } = await import("./notifs.mjs");
    await envoyer({ cle: `payeur-${p.id}-${p.compte_id}`, theme: "agenda", titre: "👋 Quelqu'un t'a inscrit au CAO", texte: "Un autre compte a rempli ton inscription. Est-ce bien un proche ? Confirme-le dans Mon espace → Ma fiche.", lien: "/compte/nageurs#ma-fiche",
      abonnes: db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(p.compte_id), compte_id: p.compte_id, iuf: p.iuf });
  }
}
