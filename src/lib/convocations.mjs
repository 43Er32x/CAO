/**
 * Compétitions du club et convocations : l'entraîneur crée la compétition, convoque des nageurs (avec leurs épreuves),
 * les familles confirment ou déclinent depuis Mon espace. Agenda perso (avec abonnement iCal) et rappel la veille.
 */
import { db } from "./db.mjs";
import { randomBytes } from "node:crypto";
import { comptesDuNageur, nomNageur, nageursJoignables, auteurPour, texteAuteur, estSoi } from "./messagerie.mjs";
import { estAdmin } from "./auth.mjs";
import { iufsConfirmes } from "./identite.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS compets_club (
  id INTEGER PRIMARY KEY, titre TEXT NOT NULL, lieu TEXT, adresse TEXT, debut TEXT NOT NULL, fin TEXT NOT NULL, bassin INTEGER,
  rdv TEXT, infos TEXT, limite TEXT, cree_par INTEGER, cree_le TEXT NOT NULL DEFAULT (datetime('now')), annulee INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS convocations (
  compet_id INTEGER NOT NULL REFERENCES compets_club(id) ON DELETE CASCADE, iuf TEXT NOT NULL, epreuves TEXT,
  statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'oui', 'non')), commentaire TEXT,
  envoyee_le TEXT, repondu_le TEXT, repondu_par INTEGER, rappel_le TEXT, PRIMARY KEY (compet_id, iuf)
);
`);
try { db.exec("ALTER TABLE comptes ADD COLUMN agenda_jeton TEXT"); } catch {}

const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const dateOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ""));
export const STATUTS = { attente: "En attente de réponse", oui: "Présent", non: "Absent" };

export function enregistrerCompet(compte, c) {
  const titre = String(c.titre ?? "").trim().slice(0, 120);
  if (!titre) throw new Error("Donne un nom à la compétition.");
  if (!dateOk(c.debut)) throw new Error("Date de début manquante.");
  const fin = dateOk(c.fin) && c.fin >= c.debut ? c.fin : c.debut;
  const v = [titre, String(c.lieu ?? "").trim().slice(0, 120) || null, String(c.adresse ?? "").trim().slice(0, 200) || null, c.debut, fin,
    [25, 50].includes(Number(c.bassin)) ? Number(c.bassin) : null, String(c.rdv ?? "").trim().slice(0, 200) || null, String(c.infos ?? "").trim().slice(0, 2000) || null, dateOk(c.limite) ? c.limite : null];
  const id = Number(c.id) || 0;
  if (id) { peutModifier(compte, id); db.prepare("UPDATE compets_club SET titre = ?, lieu = ?, adresse = ?, debut = ?, fin = ?, bassin = ?, rdv = ?, infos = ?, limite = ? WHERE id = ?").run(...v, id); return id; }
  return Number(db.prepare("INSERT INTO compets_club (titre, lieu, adresse, debut, fin, bassin, rdv, infos, limite, cree_par) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(...v, compte.id).lastInsertRowid);
}
export function peutModifier(compte, id) {
  const c = db.prepare("SELECT * FROM compets_club WHERE id = ?").get(Number(id));
  if (!c) throw new Error("Compétition introuvable.");
  if (!estAdmin(compte) && c.cree_par !== compte.id) throw new Error("Seul l'entraîneur qui l'a créée (ou un responsable) peut la modifier.");
  return c;
}
export const compet = (id) => db.prepare("SELECT * FROM compets_club WHERE id = ?").get(Number(id)) ?? null;
export const competsAVenir = () => db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM convocations v WHERE v.compet_id = c.id) nb,
  (SELECT COUNT(*) FROM convocations v WHERE v.compet_id = c.id AND statut = 'oui') oui, (SELECT COUNT(*) FROM convocations v WHERE v.compet_id = c.id AND statut = 'non') non,
  (SELECT COUNT(*) FROM convocations v WHERE v.compet_id = c.id AND statut = 'attente' AND envoyee_le IS NOT NULL) attente
  FROM compets_club c WHERE c.fin >= ? ORDER BY c.debut`).all(aujourdhui());
export const competsPassees = () => db.prepare("SELECT c.*, (SELECT COUNT(*) FROM convocations v WHERE v.compet_id = c.id) nb FROM compets_club c WHERE c.fin < ? ORDER BY c.debut DESC LIMIT 20").all(aujourdhui());
export const convocationsDe = (competId) => db.prepare("SELECT * FROM convocations WHERE compet_id = ?").all(Number(competId)).map((v) => ({ ...v, nom: nomNageur(v.iuf), comptes: comptesDuNageur(v.iuf).length, par: v.repondu_le ? auteurPour(v.repondu_par, v.iuf) : null })).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
/** Convocations vues par un compte de la console : les commentaires des familles restent entre elles, le créateur de la compétition et les responsables */
export function convocationsPour(compte, competId) {
  const c = compet(competId), complet = !!c && (estAdmin(compte) || c.cree_par === compte.id);
  return convocationsDe(competId).map((v) => (complet ? v : { ...v, commentaire: v.commentaire ? "(réservé à l'entraîneur organisateur)" : v.commentaire, par: v.par && { ...v.par, nom: "" } }));
}
export function annulerCompet(compte, id, annulee = true) { peutModifier(compte, id); db.prepare("UPDATE compets_club SET annulee = ? WHERE id = ?").run(annulee ? 1 : 0, Number(id)); }
export function supprimerCompet(compte, id) { peutModifier(compte, id); db.prepare("DELETE FROM compets_club WHERE id = ?").run(Number(id)); }

/** Sélection : remplace la liste des convoqués (garde les réponses des nageurs déjà convoqués) */
export function majConvoques(compte, competId, selection) {
  peutModifier(compte, competId);
  const ok = new Set(nageursJoignables(compte).map((n) => n.iuf));
  const deja = new Set(db.prepare("SELECT iuf FROM convocations WHERE compet_id = ?").all(competId).map((r) => r.iuf));
  const garde = new Set();
  for (const { iuf, epreuves } of selection) {
    if (!ok.has(iuf) && !deja.has(iuf)) continue;
    garde.add(iuf);
    const ep = String(epreuves ?? "").trim().slice(0, 200) || null;
    if (deja.has(iuf)) db.prepare("UPDATE convocations SET epreuves = ? WHERE compet_id = ? AND iuf = ?").run(ep, competId, iuf);
    else db.prepare("INSERT INTO convocations (compet_id, iuf, epreuves) VALUES (?, ?, ?)").run(competId, iuf, ep);
  }
  for (const iuf of deja) if (!garde.has(iuf)) db.prepare("DELETE FROM convocations WHERE compet_id = ? AND iuf = ?").run(competId, iuf);
  return garde.size;
}

const periode = (c) => { const f = (d) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); return c.debut === c.fin ? f(c.debut) : `du ${f(c.debut)} au ${f(c.fin)}`; };
/** titrePour(nom) : titre envoyé aux comptes qui ne sont pas celui du nageur (parent, compte qui gère l'inscription) */
async function notifier(iuf, { cle, titre, titrePour, texte, lien }) {
  const { envoyer } = await import("./notifs.mjs");
  let n = 0;
  for (const c of comptesDuNageur(iuf)) {
    try { await envoyer({ cle: `${cle}-${c}`, theme: "agenda", titre: estSoi(c, iuf) ? titre : titrePour(nomNageur(iuf)), texte, lien, abonnes: db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(c), compte_id: c, iuf }); n++; } catch (e) { console.error("notification convocation", e); }
  }
  return n;
}
/** Envoie les convocations pas encore envoyées (ou relance celles sans réponse) */
export async function envoyerConvocations(compte, competId, { relance = false } = {}) {
  const c = peutModifier(compte, competId);
  const vs = db.prepare(`SELECT * FROM convocations WHERE compet_id = ? AND ${relance ? "statut = 'attente' AND envoyee_le IS NOT NULL" : "envoyee_le IS NULL"}`).all(competId);
  let joints = 0; const sansCompte = [];
  for (const v of vs) {
    const n = await notifier(v.iuf, { cle: `convoc-${competId}-${v.iuf}-${relance ? Date.now() : "1"}`, titre: `${relance ? "⏰ Réponds à ta convocation" : "📋 Convocation"} : ${c.titre}`,
      titrePour: (nom) => (relance ? `⏰ Convocation de ${nom} à confirmer : ${c.titre}` : `📋 Convocation de ${nom} : ${c.titre}`),
      texte: `${nomNageur(v.iuf)}, ${periode(c)}${c.lieu ? ` à ${c.lieu}` : ""}${v.epreuves ? ` · ${v.epreuves}` : ""}. Confirme ta présence${c.limite ? ` avant le ${new Date(c.limite + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : ""}.`,
      lien: `/compte/nageurs?convoc=${competId}#agenda` });
    db.prepare("UPDATE convocations SET envoyee_le = COALESCE(envoyee_le, datetime('now')) WHERE compet_id = ? AND iuf = ?").run(competId, v.iuf);
    if (n) joints++; else sansCompte.push(nomNageur(v.iuf));
  }
  return { total: vs.length, joints, sansCompte };
}

// ——— Côté famille ———
const iufsGeres = (compteId) => [...new Set([
  ...iufsConfirmes(compteId),
  ...db.prepare("SELECT 'm' || id iuf FROM membres WHERE compte_id = ?").all(compteId).map((r) => r.iuf),
])];
/** Convocations envoyées aux nageurs du compte (à venir), avec la compétition */
export function agendaDuCompte(compteId, { passees = false } = {}) {
  const iufs = iufsGeres(compteId);
  if (!iufs.length) return [];
  return db.prepare(`SELECT v.*, c.titre, c.lieu, c.adresse, c.debut, c.fin, c.bassin, c.rdv, c.infos, c.limite, c.annulee FROM convocations v JOIN compets_club c ON c.id = v.compet_id
    WHERE v.envoyee_le IS NOT NULL AND v.iuf IN (${iufs.map(() => "?").join(",")}) AND c.fin ${passees ? "<" : ">="} ? ORDER BY c.debut${passees ? " DESC LIMIT 10" : ""}`).all(...iufs, aujourdhui())
    // Le mot laissé à l'entraîneur ne se lit que par le compte qui l'a écrit
    .map((v) => ({ ...v, nom: nomNageur(v.iuf), commentaire: v.repondu_par === compteId ? v.commentaire : null }));
}
export const aRepondre = (compteId) => agendaDuCompte(compteId).filter((v) => v.statut === "attente" && !v.annulee).length;
export async function repondre(compteId, competId, iuf, statut, commentaire) {
  if (!["oui", "non"].includes(statut)) throw new Error("Réponse invalide.");
  const v = agendaDuCompte(compteId).find((x) => x.compet_id === Number(competId) && x.iuf === iuf);
  if (!v) throw new Error("Convocation introuvable.");
  if (v.annulee) throw new Error("Cette compétition est annulée.");
  db.prepare("UPDATE convocations SET statut = ?, commentaire = ?, repondu_le = datetime('now'), repondu_par = ? WHERE compet_id = ? AND iuf = ?").run(statut, String(commentaire ?? "").trim().slice(0, 300) || null, compteId, Number(competId), iuf);
  // L'entraîneur qui a créé la compétition est prévenu
  try {
    const c = compet(competId);
    if (c?.cree_par) {
      const { envoyer } = await import("./notifs.mjs");
      await envoyer({ cle: `convoc-rep-${competId}-${iuf}-${Date.now()}`, theme: "agenda", titre: `${statut === "oui" ? "✅" : "❌"} ${v.nom} : ${statut === "oui" ? "présent" : "absent"}`, texte: `${c.titre} · ${texteAuteur(auteurPour(compteId, iuf))}${commentaire ? ` · « ${String(commentaire).slice(0, 120)} »` : ""}`, lien: `/console/competitions?id=${competId}`, abonnes: db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(c.cree_par), compte_id: c.cree_par });
    }
  } catch (e) { console.error("notification réponse convocation", e); }
}

/** Abonnement iCal : jeton secret par compte */
/** Lien existant, ou null : il n'est jamais créé sans demande de la personne */
export const jetonAgenda = (compteId) => db.prepare("SELECT agenda_jeton FROM comptes WHERE id = ?").get(compteId)?.agenda_jeton ?? null;
/** Création ou remplacement, uniquement sur un clic dans Mon espace */
export const creerJetonAgenda = (compteId) => db.prepare("UPDATE comptes SET agenda_jeton = ? WHERE id = ?").run(randomBytes(18).toString("base64url"), compteId);
export const supprimerJetonAgenda = (compteId) => db.prepare("UPDATE comptes SET agenda_jeton = NULL WHERE id = ?").run(compteId);
export const compteDuJeton = (j) => (j && j.length >= 20 ? db.prepare("SELECT id FROM comptes WHERE agenda_jeton = ?").get(String(j))?.id ?? null : null);

/** Compétitions FFN où un nageur du compte est qualifié (listes publiées par la FFN) */
export async function qualifsDuCompte(compteId) {
  const iufs = new Set(iufsGeres(compteId));
  if (!iufs.size) return [];
  try {
    const { aVenir } = await import("./calendrier.mjs");
    return (await aVenir()).flatMap((e) => e.qualifies.filter((q) => iufs.has(q.iuf)).map((q) => ({ titre: e.nom, lieu: e.lieu, debut: e.debut, fin: e.fin, iuf: q.iuf, nom: nomNageur(q.iuf), epreuves: q.epreuves.join(", ") })));
  } catch { return []; }
}

/** Rappel la veille (à partir de 17 h) aux nageurs présents ou sans réponse */
export async function rappelsVeille() {
  const h = Number(new Date().toLocaleString("fr-FR", { hour: "2-digit", hour12: false, timeZone: "Europe/Paris" }));
  if (h < 17) return 0;
  const demain = new Date(Date.now() + 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const vs = db.prepare(`SELECT v.*, c.titre, c.lieu, c.rdv FROM convocations v JOIN compets_club c ON c.id = v.compet_id
    WHERE c.debut = ? AND c.annulee = 0 AND v.envoyee_le IS NOT NULL AND v.statut <> 'non' AND v.rappel_le IS NULL`).all(demain);
  for (const v of vs) {
    await notifier(v.iuf, { cle: `convoc-veille-${v.compet_id}-${v.iuf}`, titre: `🏊 Demain : ${v.titre}`, titrePour: (nom) => `🏊 Demain pour ${nom} : ${v.titre}`, texte: `${v.rdv ? `RDV ${v.rdv}` : v.lieu ?? ""}${v.epreuves ? ` · ${v.epreuves}` : ""}. Bonnet, lunettes, maillot… et bonne compét' !`, lien: `/compte/nageurs?convoc=${v.compet_id}#agenda` });
    db.prepare("UPDATE convocations SET rappel_le = datetime('now') WHERE compet_id = ? AND iuf = ?").run(v.compet_id, v.iuf);
  }
  return vs.length;
}
if (!globalThis.__caoRappelsCompets) {
  globalThis.__caoRappelsCompets = setInterval(() => { rappelsVeille().catch((e) => console.error("rappels compétitions", e)); }, 15 * 60 * 1000);
}
