/**
 * Messagerie entraîneurs ↔ nageurs, toujours à deux : l'entraîneur et UN compte.
 * - coach_fils.compte_id NULL : conversation avec le nageur (compte lié à sa fiche), illisible par le compte qui a payé ;
 * - coach_fils.compte_id = X : conversation avec le compte X qui gère son inscription, illisible par le nageur.
 * Les envois de groupe (groupe de la saison ou liste perso) arrivent dans les deux ; les réponses restent privées.
 */
import { db } from "./db.mjs";
import { estAdmin } from "./auth.mjs";
import { comptesConfirmes, comptesFiche, comptesGestion, accesConfirme } from "./identite.mjs";
import { estEntraineur } from "./liaisons.mjs";
// Saison = année de fin (2027 pour 2026-2027) ; défini ici pour rester utilisable hors d'Astro (script de synchro)
const saisonCourante = () => { const n = new Date(); return n.getMonth() >= 8 ? n.getFullYear() + 1 : n.getFullYear(); };

db.exec(`
CREATE TABLE IF NOT EXISTS coach_fils (
  id INTEGER PRIMARY KEY, coach_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, iuf TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), dernier_le TEXT NOT NULL DEFAULT (datetime('now')), compte_id INTEGER REFERENCES comptes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS coach_msgs (
  id INTEGER PRIMARY KEY, fil_id INTEGER NOT NULL REFERENCES coach_fils(id) ON DELETE CASCADE,
  auteur TEXT NOT NULL CHECK (auteur IN ('coach', 'famille')), compte_id INTEGER, signature TEXT, texte TEXT NOT NULL,
  diffusion TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')), lu_le TEXT
);
CREATE INDEX IF NOT EXISTS coach_msgs_fil ON coach_msgs (fil_id);
CREATE TABLE IF NOT EXISTS listes_diffusion (
  id INTEGER PRIMARY KEY, coach_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, nom TEXT NOT NULL, cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS listes_diffusion_membres (
  liste_id INTEGER NOT NULL REFERENCES listes_diffusion(id) ON DELETE CASCADE, iuf TEXT NOT NULL, PRIMARY KEY (liste_id, iuf)
);
`);
// Anciennes conversations partagées : on sépare celle du nageur et celle du compte qui gère l'inscription
if (!db.prepare("SELECT 1 FROM pragma_table_info('coach_fils') WHERE name = 'compte_id'").get()) {
  db.exec("PRAGMA foreign_keys = OFF"); // la table est reconstruite : sans ça, sa suppression effacerait les messages
  try {
    db.exec("BEGIN IMMEDIATE");
    if (!db.prepare("SELECT 1 FROM pragma_table_info('coach_fils') WHERE name = 'compte_id'").get()) {
      db.exec(`CREATE TABLE coach_fils_v2 (
          id INTEGER PRIMARY KEY, coach_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, iuf TEXT NOT NULL,
          cree_le TEXT NOT NULL DEFAULT (datetime('now')), dernier_le TEXT NOT NULL DEFAULT (datetime('now')), compte_id INTEGER REFERENCES comptes(id) ON DELETE CASCADE
        );
        INSERT INTO coach_fils_v2 (id, coach_id, iuf, cree_le, dernier_le) SELECT id, coach_id, iuf, cree_le, dernier_le FROM coach_fils;
        DROP TABLE coach_fils; ALTER TABLE coach_fils_v2 RENAME TO coach_fils;`);
      for (const m of db.prepare(`SELECT m.id, m.compte_id, m.cree_le, f.id fil, f.coach_id, f.iuf FROM coach_msgs m JOIN coach_fils f ON f.id = m.fil_id JOIN comptes c ON c.id = m.compte_id
        WHERE m.auteur = 'famille' AND f.compte_id IS NULL AND f.iuf NOT LIKE 'm%' ORDER BY m.id`).all()) {
        if (comptesFiche(m.iuf).includes(m.compte_id)) continue;
        const trouver = () => db.prepare("SELECT id FROM coach_fils WHERE coach_id = ? AND iuf = ? AND compte_id = ?").get(m.coach_id, m.iuf, m.compte_id);
        if (!trouver()) db.prepare("INSERT INTO coach_fils (coach_id, iuf, compte_id, cree_le) VALUES (?, ?, ?, ?)").run(m.coach_id, m.iuf, m.compte_id, m.cree_le);
        db.prepare("UPDATE coach_msgs SET fil_id = ? WHERE id = ?").run(trouver().id, m.id);
        db.prepare("UPDATE coach_fils SET dernier_le = ? WHERE id = ?").run(m.cree_le, trouver().id);
      }
    }
    db.exec("COMMIT");
  } catch (e) { try { db.exec("ROLLBACK"); } catch {} throw e; } finally { db.exec("PRAGMA foreign_keys = ON"); }
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS coach_fils_unique ON coach_fils (coach_id, iuf, COALESCE(compte_id, 0))");

const fiche = (compte) => (compte?.email ? db.prepare("SELECT * FROM entraineurs WHERE email = ? COLLATE NOCASE").get(compte.email) : null);
/** Signature nominative : fiche d'entraîneur, sinon la fiche nageur du titulaire du compte (jamais celle d'un enfant), sinon le club */
export function signatureCoach(compte) {
  const f = fiche(compte);
  if (f?.nom) return `${f.nom} · entraîneur`;
  const l = compte?.id ? db.prepare("SELECT iuf FROM liaisons WHERE compte_id = ? AND statut = 'valide' AND role = 'nageur' ORDER BY rowid LIMIT 1").get(compte.id) : null;
  const nom = compte?.prenom || (l ? nomNageur(l.iuf) : "");
  return nom && nom !== "Nageur" ? `${nom} · CAO Natation` : "CAO Natation";
}
/** Anciens messages signés « Ton entraîneur » : signature nominative à l'affichage */
const signer = (signature, compteId) => (String(signature ?? "").startsWith("Ton entraîneur") ? signatureCoach(db.prepare("SELECT * FROM comptes WHERE id = ?").get(compteId)) : signature);

/** Groupes de la saison que le compte peut joindre : tous pour un responsable, les siens pour un entraîneur */
export function groupesJoignables(compte) {
  const saison = saisonCourante();
  const tous = db.prepare(`SELECT g.id, g.nom, g.creneau, g.entraineur_id, g.groupe_insc, e.nom entraineur, (SELECT COUNT(*) FROM groupes_saison_membres m WHERE m.groupe_id = g.id) nb
    FROM groupes_saison g LEFT JOIN entraineurs e ON e.id = g.entraineur_id WHERE g.saison = ? ORDER BY g.nom`).all(saison);
  if (estAdmin(compte)) return tous;
  const f = fiche(compte);
  if (!f) return [];
  const viaCreneaux = new Set(db.prepare("SELECT DISTINCT groupe_id FROM creneaux WHERE entraineur_id = ?").all(f.id).map((r) => r.groupe_id));
  return tous.filter((g) => g.entraineur_id === f.id || (g.groupe_insc && viaCreneaux.has(g.groupe_insc)));
}

/** Nom affichable d'un nageur (fiche FFN, ou membre inscrit sans fiche : « m12 ») */
export function nomNageur(iuf) {
  const m = /^m(\d+)$/.exec(iuf);
  if (m) { const x = db.prepare("SELECT prenom, nom FROM membres WHERE id = ?").get(Number(m[1])); return x ? `${x.prenom} ${x.nom}` : "Nageur"; }
  const n = db.prepare("SELECT nom FROM nageurs WHERE iuf = ?").get(iuf);
  if (!n) return "Nageur";
  // « DUPONT Jean » → « Jean Dupont »
  const mots = n.nom.split(" "), prenom = mots.filter((w) => w !== w.toUpperCase()).join(" "), fam = mots.filter((w) => w === w.toUpperCase()).join(" ");
  return prenom ? `${prenom} ${fam.charAt(0)}${fam.slice(1).toLowerCase()}` : n.nom;
}

/** « te•••@gmail.com » : assez pour reconnaître un proche */
export const emailMasque = (e) => String(e).replace(/^(.{1,2})[^@]*/, "$1•••");
/**
 * Qui se cache derrière un compte, pour un nageur donné : « nageur » (sa fiche est liée à ce compte), « parent » (fiche liée en tant que parent),
 * « gestion » (compte qui a fait l'inscription) ou « ancien » (compte supprimé, ou accès retiré depuis).
 */
export function auteurPour(compteId, iuf) {
  const c = compteId ? db.prepare("SELECT id, email, prenom FROM comptes WHERE id = ?").get(compteId) : null;
  if (!c) return { type: "ancien", ico: "❔", libelle: "Compte supprimé", nom: "" };
  const l = db.prepare("SELECT role FROM liaisons WHERE compte_id = ? AND iuf = ? AND statut = 'valide'").get(c.id, iuf);
  if (l?.role === "nageur") return { type: "nageur", ico: "🏊", libelle: "Compte du nageur", nom: "" };
  // Nom de la personne : prénom du compte, sinon sa propre fiche nageur, sinon e-mail masqué
  const sienne = db.prepare("SELECT iuf FROM liaisons WHERE compte_id = ? AND statut = 'valide' AND role = 'nageur' LIMIT 1").get(c.id);
  const nom = c.prenom || (sienne ? nomNageur(sienne.iuf) : emailMasque(c.email));
  if (l) return { type: "parent", ico: "👪", libelle: "Compte d'un parent", nom };
  const m = /^m(\d+)$/.exec(iuf);
  const gere = m ? db.prepare("SELECT 1 FROM membres WHERE id = ? AND compte_id = ?").get(Number(m[1]), c.id)
    : comptesConfirmes(iuf).includes(c.id) || db.prepare("SELECT 1 FROM membres WHERE compte_id = ? AND licence = ?").get(c.id, iuf);
  return gere ? { type: "gestion", ico: "💳", libelle: "Compte qui gère l'inscription", nom } : { type: "ancien", ico: "❔", libelle: "Compte qui n'a plus accès", nom };
}
/** Ce nageur est-il le titulaire du compte ? Sinon, toujours préciser de qui on parle */
export const estSoi = (compteId, iuf) => auteurPour(compteId, iuf).type === "nageur";
export const texteAuteur = (a) => (a ? `${a.ico} ${a.libelle}${a.nom ? ` (${a.nom})` : ""}` : "");

/** Comptes prévenus pour un nageur (convocations, objectifs) : le sien et ceux qui gèrent son inscription, une fois confirmés */
export function comptesDuNageur(iuf) {
  const m = /^m(\d+)$/.exec(iuf);
  // Fiche FFN : une licence saisie ou une inscription ne suffit pas, il faut une liaison validée ou un payeur confirmé (identite.mjs)
  return m ? db.prepare("SELECT compte_id FROM membres WHERE id = ?").all(Number(m[1])).map((r) => r.compte_id) : comptesConfirmes(iuf);
}

/** Nageurs joignables par le compte (membres de ses groupes de la saison), avec leurs groupes et s'ils ont un compte */
export function nageursJoignables(compte) {
  const gs = groupesJoignables(compte);
  const par = new Map();
  for (const g of gs) for (const r of db.prepare("SELECT iuf FROM groupes_saison_membres WHERE groupe_id = ?").all(g.id)) {
    const x = par.get(r.iuf) ?? { iuf: r.iuf, nom: nomNageur(r.iuf), groupes: [], comptes: comptesDuNageur(r.iuf).length, gestion: comptesGestion(r.iuf).map((c) => ({ id: c, nom: auteurPour(c, r.iuf).nom })) };
    x.groupes.push(g.nom); par.set(r.iuf, x);
  }
  return [...par.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}
const peutJoindre = (compte, iuf) => nageursJoignables(compte).some((n) => n.iuf === iuf);

/** Listes perso de l'entraîneur */
export const listesDuCoach = (coachId) => db.prepare("SELECT l.*, (SELECT COUNT(*) FROM listes_diffusion_membres m WHERE m.liste_id = l.id) nb FROM listes_diffusion l WHERE coach_id = ? ORDER BY nom").all(coachId);
export const membresListe = (listeId) => db.prepare("SELECT iuf FROM listes_diffusion_membres WHERE liste_id = ?").all(listeId).map((r) => r.iuf);
export function enregistrerListe(compte, id, nom, iufs) {
  const n = String(nom ?? "").trim().slice(0, 60);
  if (!n) throw new Error("Donne un nom à la liste.");
  const ok = new Set(nageursJoignables(compte).map((x) => x.iuf));
  const choisis = [...new Set(iufs.map(String))].filter((i) => ok.has(i));
  if (!choisis.length) throw new Error("Choisis au moins un nageur.");
  let lid = Number(id) || 0;
  if (lid) { if (!db.prepare("SELECT 1 FROM listes_diffusion WHERE id = ? AND coach_id = ?").get(lid, compte.id)) throw new Error("Liste introuvable."); db.prepare("UPDATE listes_diffusion SET nom = ? WHERE id = ?").run(n, lid); db.prepare("DELETE FROM listes_diffusion_membres WHERE liste_id = ?").run(lid); }
  else lid = Number(db.prepare("INSERT INTO listes_diffusion (coach_id, nom) VALUES (?, ?)").run(compte.id, n).lastInsertRowid);
  const ins = db.prepare("INSERT OR IGNORE INTO listes_diffusion_membres (liste_id, iuf) VALUES (?, ?)");
  for (const i of choisis) ins.run(lid, i);
  return lid;
}
export const supprimerListe = (compte, id) => db.prepare("DELETE FROM listes_diffusion WHERE id = ? AND coach_id = ?").run(Number(id), compte.id).changes;

/** Destinataires d'un envoi : "n:IUF" (un nageur), "p:IUF:COMPTE" (compte qui gère son inscription), "f:ID" (réponse dans une conversation), "g:ID" (groupe), "l:ID" (liste perso) */
export function resoudreCible(compte, cible) {
  const [type, v] = String(cible ?? "").split(/:(.*)/s);
  if (type === "n") { if (!peutJoindre(compte, v)) throw new Error("Nageur hors de tes groupes."); const g = comptesGestion(v); return { envois: comptesFiche(v).length || !g.length ? [{ iuf: v, avec: null }] : g.map((c) => ({ iuf: v, avec: c })), diffusion: null, nom: nomNageur(v) }; }
  if (type === "p") { const [iuf, c] = v.split(":"); if (!peutJoindre(compte, iuf) || !comptesGestion(iuf).includes(Number(c))) throw new Error("Compte hors de tes groupes."); return { envois: [{ iuf, avec: Number(c) }], diffusion: null, nom: nomNageur(iuf) }; }
  if (type === "f") { const f = filCoach(compte.id, v); if (!f || !peutJoindre(compte, f.iuf)) throw new Error("Nageur hors de tes groupes."); return { envois: [{ iuf: f.iuf, avec: f.compte_id }], diffusion: null, nom: nomNageur(f.iuf) }; }
  if (type === "g") { const g = groupesJoignables(compte).find((x) => x.id === Number(v)); if (!g) throw new Error("Groupe introuvable."); return { envois: aTous(db.prepare("SELECT iuf FROM groupes_saison_membres WHERE groupe_id = ?").all(g.id).map((r) => r.iuf)), diffusion: `Groupe ${g.nom}`, nom: `Groupe ${g.nom}` }; }
  if (type === "l") { const l = db.prepare("SELECT * FROM listes_diffusion WHERE id = ? AND coach_id = ?").get(Number(v), compte.id); if (!l) throw new Error("Liste introuvable."); const ok = new Set(nageursJoignables(compte).map((x) => x.iuf)); return { envois: aTous(membresListe(l.id).filter((i) => ok.has(i))), diffusion: l.nom, nom: l.nom }; }
  throw new Error("Choisis un destinataire.");
}

/** Envoi de groupe : le nageur, et chaque compte qui gère son inscription, chacun dans sa propre conversation */
const aTous = (iufs) => iufs.flatMap((iuf) => [{ iuf, avec: null }, ...comptesGestion(iuf).map((c) => ({ iuf, avec: c }))]);
/** Ouvre (ou retrouve) la conversation à deux */
function ouvrirFil(coachId, iuf, avec) {
  db.prepare("INSERT OR IGNORE INTO coach_fils (coach_id, iuf, compte_id) VALUES (?, ?, ?)").run(coachId, iuf, avec);
  return db.prepare("SELECT * FROM coach_fils WHERE coach_id = ? AND iuf = ? AND COALESCE(compte_id, 0) = ?").get(coachId, iuf, avec ?? 0);
}
/** Le ou les comptes qui lisent une conversation */
export const comptesDuFil = (f) => (f.compte_id ? (accesConfirme(f.compte_id, f.iuf) ? [f.compte_id] : []) : comptesFiche(f.iuf));

/** Double clic : le même texte du même auteur, dernier message du fil depuis moins d'une minute, n'est pas renvoyé */
const dejaEnvoye = (filId, auteur, compteId, texte) => { const d = db.prepare("SELECT auteur, compte_id, texte, cree_le > datetime('now', '-1 minute') recent FROM coach_msgs WHERE fil_id = ? ORDER BY id DESC LIMIT 1").get(filId); return !!d?.recent && d.auteur === auteur && d.compte_id === compteId && d.texte === texte; };

async function notifier(comptes, { cle, titre, texte, lien }) {
  try {
    const { envoyer } = await import("./notifs.mjs");
    for (const c of comptes) await envoyer({ cle: `${cle}-${c}`, theme: "messages", titre, texte: texte.replace(/\s+/g, " ").slice(0, 160), lien, abonnes: db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(c), compte_id: c });
  } catch (e) { console.error("notification messagerie", e); }
}

/** Envoi de l'entraîneur : un message dans la conversation de chaque nageur ciblé (réponses privées) */
export async function envoyerCoach(compte, cible, texte) {
  const t = String(texte ?? "").trim().slice(0, 5000);
  if (!t) throw new Error("Écris ton message.");
  const { envois, diffusion, nom } = resoudreCible(compte, cible);
  if (!envois.length) throw new Error("Personne dans ce groupe pour l'instant.");
  const signature = signatureCoach(compte), tous = new Set(), joints = new Set();
  for (const { iuf, avec } of envois) {
    tous.add(iuf);
    const fil = ouvrirFil(compte.id, iuf, avec), comptes = comptesDuFil(fil);
    if (comptes.length) joints.add(iuf);
    if (dejaEnvoye(fil.id, "coach", compte.id, t)) continue;
    const mid = db.prepare("INSERT INTO coach_msgs (fil_id, auteur, compte_id, signature, texte, diffusion) VALUES (?, 'coach', ?, ?, ?, ?)").run(fil.id, compte.id, signature, t, diffusion).lastInsertRowid;
    db.prepare("UPDATE coach_fils SET dernier_le = datetime('now') WHERE id = ?").run(fil.id);
    await notifier(comptes, { cle: `coach-${mid}`, titre: `🏊 ${signature}${diffusion ? " · " + diffusion : ""}`, texte: t, lien: `/compte/nageurs?coach=${fil.id}#messages` });
  }
  return { total: tous.size, joints: joints.size, sansCompte: [...tous].filter((i) => !joints.has(i)).map(nomNageur), nom };
}

/** Conversations de l'entraîneur (les plus récentes d'abord), avec les réponses non lues ; celles d'un compte gestionnaire n'apparaissent qu'après un vrai échange (pas à chaque envoi de groupe) */
export const filsDuCoach = (coachId) => db.prepare(`SELECT f.*, (SELECT texte FROM coach_msgs m WHERE m.fil_id = f.id ORDER BY id DESC LIMIT 1) dernier,
  (SELECT CASE WHEN auteur = 'famille' THEN COALESCE(compte_id, 0) END FROM coach_msgs m WHERE m.fil_id = f.id ORDER BY id DESC LIMIT 1) dernier_par,
  (SELECT COUNT(*) FROM coach_msgs m WHERE m.fil_id = f.id AND m.auteur = 'famille' AND m.lu_le IS NULL) non_lus FROM coach_fils f WHERE coach_id = ?
  AND (f.compte_id IS NULL OR EXISTS (SELECT 1 FROM coach_msgs m WHERE m.fil_id = f.id AND m.diffusion IS NULL)) ORDER BY dernier_le DESC LIMIT 300`).all(coachId).map((f) => ({ ...f, nom: nomNageur(f.iuf), avec: f.compte_id ? auteurPour(f.compte_id, f.iuf) : null, par: f.dernier_par == null ? null : auteurPour(f.dernier_par, f.iuf) }));
export const nonLusCoach = (coachId) => db.prepare("SELECT COUNT(*) n FROM coach_msgs m JOIN coach_fils f ON f.id = m.fil_id WHERE f.coach_id = ? AND m.auteur = 'famille' AND m.lu_le IS NULL").get(coachId).n;
export const msgsDuFil = (filId) => db.prepare("SELECT m.*, f.iuf FROM coach_msgs m JOIN coach_fils f ON f.id = m.fil_id WHERE fil_id = ? ORDER BY m.id").all(Number(filId)).map((m) => (m.auteur === "coach" ? { ...m, signature: signer(m.signature, m.compte_id) } : { ...m, par: auteurPour(m.compte_id, m.iuf) }));
export const filCoach = (coachId, filId) => db.prepare("SELECT * FROM coach_fils WHERE id = ? AND coach_id = ?").get(Number(filId), coachId) ?? null;
export const marquerLuCoach = (filId) => db.prepare("UPDATE coach_msgs SET lu_le = datetime('now') WHERE fil_id = ? AND auteur = 'famille' AND lu_le IS NULL").run(Number(filId));

// ——— Côté famille (Mon espace) ———
/** Ses propres conversations : celles du nageur lié à ce compte (ou inscrit sans fiche), et les siennes en tant que gestionnaire */
export function filsDeFamille(compteId) {
  return db.prepare(`SELECT f.*, (SELECT signature FROM coach_msgs m WHERE m.fil_id = f.id AND auteur = 'coach' ORDER BY id DESC LIMIT 1) signature,
    (SELECT texte FROM coach_msgs m WHERE m.fil_id = f.id ORDER BY id DESC LIMIT 1) dernier,
    (SELECT COUNT(*) FROM coach_msgs m WHERE m.fil_id = f.id AND m.auteur = 'coach' AND m.lu_le IS NULL) non_lus
    FROM coach_fils f WHERE f.compte_id = ?1 OR (f.compte_id IS NULL AND f.iuf IN
      (SELECT iuf FROM liaisons WHERE compte_id = ?1 AND statut = 'valide' UNION SELECT 'm' || id FROM membres WHERE compte_id = ?1)) ORDER BY dernier_le DESC`).all(compteId).map((f) => ({ ...f, signature: signer(f.signature, f.coach_id), nom: nomNageur(f.iuf) }));
}
export const filDeFamille = (compteId, filId) => filsDeFamille(compteId).find((f) => f.id === Number(filId)) ?? null;
export const nonLusFamille = (compteId) => filsDeFamille(compteId).reduce((s, f) => s + f.non_lus, 0);
export const marquerLuFamille = (filId) => db.prepare("UPDATE coach_msgs SET lu_le = datetime('now') WHERE fil_id = ? AND auteur = 'coach' AND lu_le IS NULL").run(Number(filId));
export async function repondreFamille(compteId, filId, texte, prenom) {
  const f = filDeFamille(compteId, filId);
  if (!f) throw new Error("Conversation introuvable.");
  if (f.compte_id && !accesConfirme(compteId, f.iuf)) throw new Error("Ton lien avec ce nageur doit d'abord être confirmé (par lui, ou par le club).");
  const t = String(texte ?? "").trim().slice(0, 5000);
  if (!t) throw new Error("Écris ta réponse.");
  if (dejaEnvoye(f.id, "famille", compteId, t)) return;
  const mid = db.prepare("INSERT INTO coach_msgs (fil_id, auteur, compte_id, signature, texte) VALUES (?, 'famille', ?, ?, ?)").run(f.id, compteId, prenom || null, t).lastInsertRowid;
  db.prepare("UPDATE coach_fils SET dernier_le = datetime('now') WHERE id = ?").run(f.id);
  await notifier([f.coach_id], { cle: `coachrep-${mid}`, titre: `💬 ${f.nom} · nouvelle réponse`, texte: `${texteAuteur(auteurPour(compteId, f.iuf))} : ${t}`, lien: `/console/messagerie?fil=${f.id}` });
}

/** Entraîneurs que le compte peut contacter, pour chaque nageur (le sien, ou ceux dont il gère l'inscription) */
export function entraineursAContacter(compteId) {
  const saison = saisonCourante(), res = new Map(); let sansCompte = false;
  const iufs = db.prepare(`SELECT iuf FROM liaisons WHERE compte_id = ?1 AND statut = 'valide' UNION SELECT iuf FROM payeurs WHERE compte_id = ?1 AND statut = 'valide'
    UNION SELECT 'm' || id FROM membres WHERE compte_id = ?1`).all(compteId).map((r) => r.iuf);
  for (const iuf of iufs) for (const e of db.prepare(`SELECT DISTINCT e.nom, e.email, g.nom groupe FROM groupes_saison_membres m JOIN groupes_saison g ON g.id = m.groupe_id
      JOIN entraineurs e ON e.id = g.entraineur_id OR e.id IN (SELECT entraineur_id FROM creneaux c WHERE c.groupe_id = g.groupe_insc) WHERE g.saison = ? AND m.iuf = ? ORDER BY e.nom`).all(saison, iuf)) {
    const c = e.email ? db.prepare("SELECT * FROM comptes WHERE email = ? COLLATE NOCASE").get(e.email) : null;
    if (!c || !estEntraineur(c)) { sansCompte = true; continue; }
    if (c.id !== compteId) res.set(`${iuf}|${c.id}`, { cle: `${iuf}|${c.id}`, iuf, coach_id: c.id, entraineur: e.nom, groupe: e.groupe, nageur: nomNageur(iuf) });
  }
  return { contacts: [...res.values()], sansCompte };
}
/** Premier message d'une famille à un entraîneur ; renvoie la conversation (toujours à deux) */
export async function contacterCoach(compteId, cle, texte, prenom) {
  const c = entraineursAContacter(compteId).contacts.find((x) => x.cle === cle);
  if (!c) throw new Error("Choisis un entraîneur.");
  if (!String(texte ?? "").trim()) throw new Error("Écris ton message.");
  const f = ouvrirFil(c.coach_id, c.iuf, comptesFiche(c.iuf).includes(compteId) ? null : compteId);
  await repondreFamille(compteId, f.id, texte, prenom);
  return f.id;
}
