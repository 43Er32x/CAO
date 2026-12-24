/**
 * Objectifs personnels : un temps cible sur une épreuve et un bassin, suivi avec les chronos FFN.
 * Fixés par le nageur ou un parent (fiche liée) ; notification quand une compétition fait tomber l'objectif.
 */
import { db } from "./db.mjs";
import { comptesDuNageur } from "./messagerie.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS objectifs (
  id INTEGER PRIMARY KEY, iuf TEXT NOT NULL, compte_id INTEGER, epreuve TEXT NOT NULL, bassin INTEGER NOT NULL,
  cible INTEGER NOT NULL, depart INTEGER, cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  atteint_le TEXT, atteint_temps TEXT, atteint_lieu TEXT
)`);
// Objectifs publics sur la fiche. Ceux fixés avant ce changement l'ont été avec la promesse « visible seulement par le nageur et ses parents » : ils restent privés (0) tant que la famille ne les publie pas.
if (!db.prepare("PRAGMA table_info(objectifs)").all().some((c) => c.name === "public")) db.exec("ALTER TABLE objectifs ADD COLUMN public INTEGER NOT NULL DEFAULT 0");
db.exec("CREATE INDEX IF NOT EXISTS objectifs_iuf ON objectifs (iuf)");

export const MAX_OBJECTIFS = 1;
export const EPREUVES = ["50 NL", "100 NL", "200 NL", "400 NL", "800 NL", "1500 NL", "50 Dos", "100 Dos", "200 Dos", "50 Bra.", "100 Bra.", "200 Bra.", "50 Pap.", "100 Pap.", "200 Pap.", "100 4 N.", "200 4 N.", "400 4 N."];

/** « 1'05"30 », « 1:05.30 », « 1.05.30 », « 65,3 », « 32.45 » → centièmes */
export function lireTemps(s) {
  const t = String(s ?? "").trim().replace(/[''′]/g, ":").replace(/["″]/g, ".").replace(/,/g, ".").replace(/\s+/g, "");
  let m = /^(\d{1,2})[:.](\d{2})[.:](\d{1,2})$/.exec(t);
  if (m) return (Number(m[1]) * 60 + Number(m[2])) * 100 + Number(m[3].padEnd(2, "0"));
  m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (m) return (Number(m[1]) * 60 + Number(m[2])) * 100;
  m = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(t);
  if (m) return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
  return null;
}
export const ecrireTemps = (c) => { if (c == null) return "–"; const mn = Math.floor(c / 6000), s = Math.floor((c % 6000) / 100), cc = c % 100; return (mn ? `${mn}:${String(s).padStart(2, "0")}` : String(s)) + "." + String(cc).padStart(2, "0"); };
export const ecart = (c) => { const s = Math.floor(c / 100), cc = c % 100; return s >= 60 ? ecrireTemps(c) : `${s}"${String(cc).padStart(2, "0")}`; };

/** Meilleur temps connu (chronos FFN + meilleures perfs) */
export function meilleur(iuf, epreuve, bassin) {
  const a = db.prepare("SELECT centiemes, temps, date, lieu FROM chronos WHERE iuf = ? AND epreuve = ? AND bassin = ? ORDER BY centiemes LIMIT 1").get(iuf, epreuve, bassin);
  const b = db.prepare("SELECT centiemes, temps, date, lieu FROM perfs WHERE iuf = ? AND epreuve = ? AND bassin = ?").get(iuf, epreuve, bassin);
  return [a, b].filter(Boolean).sort((x, y) => x.centiemes - y.centiemes)[0] ?? null;
}

/** Le compte peut-il gérer les objectifs de ce nageur ? (fiche liée : nageur ou parent) */
export const peutGerer = (compteId, iuf) => !!compteId && !!db.prepare("SELECT 1 FROM liaisons WHERE compte_id = ? AND iuf = ? AND statut = 'valide'").get(compteId, iuf);

export function objectifsDe(iuf) {
  return db.prepare("SELECT * FROM objectifs WHERE iuf = ? ORDER BY atteint_le IS NOT NULL, atteint_le DESC, cree_le").all(iuf).map((o) => {
    const b = meilleur(iuf, o.epreuve, o.bassin);
    const actuel = b?.centiemes ?? null;
    const reste = actuel != null && !o.atteint_le ? Math.max(0, actuel - o.cible) : 0;
    const pct = o.atteint_le ? 100 : actuel == null || o.depart == null || o.depart <= o.cible ? 0 : Math.max(0, Math.min(99, Math.round(((o.depart - actuel) / (o.depart - o.cible)) * 100)));
    return { ...o, actuel, actuelTxt: b?.temps ?? null, reste, pct };
  });
}

const lireCible = (tempsTxt) => {
  const cible = lireTemps(tempsTxt);
  if (!cible || cible < 1500 || cible > 360000) throw new Error("Choisis un temps entre 15 secondes et 1 heure.");
  return cible;
};
/** Records de toutes les épreuves : { "100 NL|25": 6540, … }, et l'épreuve la plus forte (points FFN) pour préremplir le choix */
export function recordsPourObjectif(iuf) {
  const records = {};
  for (const e of EPREUVES) for (const b of [25, 50]) { const m = meilleur(iuf, e, b); if (m) records[`${e}|${b}`] = m.centiemes; }
  const fort = db.prepare("SELECT epreuve, bassin FROM perfs WHERE iuf = ? ORDER BY points DESC").all(iuf).find((p) => records[`${p.epreuve}|${p.bassin}`]);
  return { records, epreuve: fort?.epreuve ?? "50 NL", bassin: fort?.bassin ?? 25 };
}
/** Changer le temps visé d'un objectif en cours : la jauge garde son point de départ */
export function modifierObjectif(compteId, id, tempsTxt) {
  const o = db.prepare("SELECT * FROM objectifs WHERE id = ? AND atteint_le IS NULL").get(Number(id));
  if (!o || !peutGerer(compteId, o.iuf)) throw new Error("Objectif introuvable.");
  const cible = lireCible(tempsTxt), b = meilleur(o.iuf, o.epreuve, o.bassin);
  if (b && b.centiemes <= cible) throw new Error(`Déjà fait : le record perso est ${b.temps}. Vise plus vite !`);
  db.prepare("UPDATE objectifs SET cible = ? WHERE id = ?").run(cible, o.id);
}

export function ajouterObjectif(compteId, iuf, epreuve, bassin, tempsTxt) {
  if (!peutGerer(compteId, iuf)) throw new Error("Seuls le nageur et ses parents (fiche liée) peuvent fixer ses objectifs.");
  if (!EPREUVES.includes(epreuve)) throw new Error("Épreuve inconnue.");
  const bs = Number(bassin) === 50 ? 50 : 25;
  const cible = lireCible(tempsTxt);
  if (db.prepare("SELECT COUNT(*) n FROM objectifs WHERE iuf = ? AND atteint_le IS NULL").get(iuf).n >= MAX_OBJECTIFS) throw new Error("Un seul objectif à la fois : bats-le ou retire-le pour en fixer un autre.");
  if (db.prepare("SELECT 1 FROM objectifs WHERE iuf = ? AND epreuve = ? AND bassin = ? AND atteint_le IS NULL").get(iuf, epreuve, bs)) throw new Error("Il y a déjà un objectif en cours sur cette épreuve : retire-le d'abord.");
  const b = meilleur(iuf, epreuve, bs);
  if (b && b.centiemes <= cible) throw new Error(`Déjà fait : le record perso est ${b.temps}. Vise plus vite !`);
  return db.prepare("INSERT INTO objectifs (iuf, compte_id, epreuve, bassin, cible, depart, public) VALUES (?, ?, ?, ?, ?, ?, 1)").run(iuf, compteId, epreuve, bs, cible, b?.centiemes ?? null).lastInsertRowid;
}
export function retirerObjectif(compteId, id) {
  const o = db.prepare("SELECT iuf FROM objectifs WHERE id = ?").get(Number(id));
  if (!o || !peutGerer(compteId, o.iuf)) throw new Error("Objectif introuvable.");
  db.prepare("DELETE FROM objectifs WHERE id = ?").run(Number(id));
}

/** Rendre visible par tous un objectif fixé quand ils étaient privés */
export function publierObjectif(compteId, id) {
  const o = db.prepare("SELECT iuf FROM objectifs WHERE id = ?").get(Number(id));
  if (!o || !peutGerer(compteId, o.iuf)) throw new Error("Objectif introuvable.");
  db.prepare("UPDATE objectifs SET public = 1 WHERE id = ?").run(Number(id));
}

/** Après la synchro FFN : objectifs atteints → marqués et notifiés (nageur + parents) */
export async function verifierObjectifs({ notifier = true } = {}) {
  let n = 0;
  for (const o of db.prepare("SELECT * FROM objectifs WHERE atteint_le IS NULL").all()) {
    const b = meilleur(o.iuf, o.epreuve, o.bassin);
    if (!b || b.centiemes > o.cible) continue;
    db.prepare("UPDATE objectifs SET atteint_le = COALESCE(?, datetime('now')), atteint_temps = ?, atteint_lieu = ? WHERE id = ?").run(b.date ?? null, b.temps, b.lieu ?? null, o.id);
    n++;
    if (!notifier) continue;
    try {
      const { envoyer } = await import("./notifs.mjs");
      const nom = db.prepare("SELECT nom FROM nageurs WHERE iuf = ?").get(o.iuf)?.nom ?? "";
      const prenom = nom.split(" ").filter((w) => w !== w.toUpperCase()).join(" ") || nom;
      for (const c of comptesDuNageur(o.iuf)) {
        await envoyer({ cle: `objectif-${o.id}-${c}`, theme: "objectifs", titre: `🎯 Objectif atteint : ${o.epreuve} en ${b.temps} !`, texte: `${prenom} visait ${ecrireTemps(o.cible)} (bassin de ${o.bassin} m)${b.lieu ? ` : c'est fait à ${b.lieu}` : ""}. Bravo ! Prochain objectif ?`, lien: `/nageurs/${o.iuf}#objectifs`, abonnes: db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(c), compte_id: c, iuf: o.iuf });
      }
    } catch (e) { console.error("notification objectif", e); }
  }
  return `objectifs atteints : ${n}`;
}
