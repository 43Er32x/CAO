/** Actualités générées automatiquement à partir des résultats FFN du club (tables competitions / courses). */
import { db } from "./db.mjs";

const prenom = (nom) => nom.split(" ").filter((m) => m !== m.toUpperCase()).join(" ") || nom;
const court = (nom) => `${prenom(nom)} ${nom.charAt(0)}.`;
const titreCase = (s) => (s ?? "").toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
export const epreuveCourte = (e) => e.replace(/ (Dames|Messieurs|Mixte)$/, "");
export const tempsCourt = (t) => t.replace(/^00:/, "").replace(/^0(\d:)/, "$1");
const centiemesDe = (t) => { const m = /^(\d+):(\d+)\.(\d+)$/.exec(t ?? ""); return m ? (Number(m[1]) * 60 + Number(m[2])) * 100 + Number(m[3]) : 0; };
export const ecart = (c) => (c >= 6000 ? `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}` : `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`) + " s";
const pluriel = (n, s, p = s + "s") => `${n} ${n > 1 ? p : s}`;

/** Une compétition : résumé, podiums, meilleures perfs, nageurs. */
export function resultatCompetition(idcpt) {
  const c = db.prepare("SELECT * FROM competitions WHERE idcpt = ?").get(idcpt);
  if (!c) return null;
  const courses = db.prepare(`SELECT r.*, n.nom, n.sexe FROM courses r JOIN nageurs n ON n.iuf = r.iuf
    WHERE r.idcpt = ? AND n.masque = 0 AND n.actif = 1 ORDER BY r.place, r.points DESC`).all(idcpt);
  if (!courses.length) return null;
  // Une seule ligne par nageur et par épreuve : la finale si elle existe (le classement qui compte), sinon la meilleure place
  const parEpreuve = new Map();
  for (const r of courses) { const k = r.iuf + "|" + r.epreuve; (parEpreuve.get(k) ?? parEpreuve.set(k, []).get(k)).push(r); }
  const retenues = [...parEpreuve.values()].map((rs) => { const f = rs.filter((r) => /final/i.test(r.phase)); return (f.length ? f : rs).sort((a, b) => a.place - b.place)[0]; });
  const podiums = retenues.filter((r) => r.place <= 3).sort((a, b) => a.place - b.place || (b.points ?? 0) - (a.points ?? 0));
  // Records personnels battus (indicateur FFN « Amélioration » : temps meilleur que la MPP d'avant la compétition)
  const rpMap = new Map();
  for (const r of courses.filter((r) => r.evolution === "amelioration" && r.ancien)) {
    const k = r.iuf + "|" + r.epreuve, d = rpMap.get(k);
    if (!d || r.centiemes < d.centiemes) rpMap.set(k, r);
  }
  const records = [...rpMap.values()].map((r) => ({ ...r, gain: centiemesDe(r.ancien) - r.centiemes })).sort((a, b) => b.gain - a.gain);
  const nageurs = [...new Map(courses.map((r) => [r.iuf, { iuf: r.iuf, nom: r.nom, sexe: r.sexe }])).values()];
  const meilleures = courses.slice().sort((a, b) => (b.points ?? 0) - (a.points ?? 0)).slice(0, 5);
  const o = podiums.filter((r) => r.place === 1).length, a = podiums.filter((r) => r.place === 2).length, b = podiums.filter((r) => r.place === 3).length;
  const lieu = titreCase(c.lieu);
  const rpTxt = records.length ? ` et ${pluriel(records.length, "record perso", "records persos")}` : "";
  let titre;
  if (podiums.length) titre = `${pluriel(podiums.length, "podium")}${rpTxt} à ${lieu || c.titre}`;
  else if (records.length) titre = `${pluriel(records.length, "record perso", "records persos")} battus à ${lieu || c.titre}`;
  else titre = `${pluriel(nageurs.length, "nageur")} du CAO à ${lieu || c.titre}`;
  const texte = [
    `${c.titre}${lieu ? ` (${lieu})` : ""} : ${pluriel(nageurs.length, "nageur")} du club, ${pluriel(courses.length, "course")}.`,
    records.length ? `Records personnels : ${records.slice(0, 3).map((r) => `${court(r.nom)} (${epreuveCourte(r.epreuve)} : ${tempsCourt(r.ancien)} → ${tempsCourt(r.temps)})`).join(", ")}${records.length > 3 ? ` et ${records.length - 3} autre(s)` : ""}.` : "",
    podiums.length ? `Sur le podium : ${podiums.slice(0, 4).map((r) => `${court(r.nom)} (${r.place === 1 ? "1re" : r.place + "e"} au ${epreuveCourte(r.epreuve)})`).join(", ")}${podiums.length > 4 ? ` et ${podiums.length - 4} autre(s)` : ""}.` : `Meilleure performance : ${court(meilleures[0].nom)} en ${tempsCourt(meilleures[0].temps)} au ${epreuveCourte(meilleures[0].epreuve)} (${meilleures[0].points} pts).`,
  ].filter(Boolean).join(" ");
  return { idcpt, date: c.date, bassin: c.bassin, records, titre, texte, competition: c.titre, lieu, medailles: { o, a, b }, podiums, meilleures, nageurs, courses, court, lien: `/actualites/resultats/${idcpt}` };
}

/** Les dernières compétitions passées, en actus. */
export function actusAuto(limite = 12) {
  const ids = db.prepare(`SELECT c.idcpt FROM competitions c WHERE c.date IS NOT NULL AND c.date <= date('now')
    AND EXISTS (SELECT 1 FROM courses r WHERE r.idcpt = c.idcpt) ORDER BY c.date DESC LIMIT ?`).all(limite).map((r) => r.idcpt);
  return ids.map(resultatCompetition).filter(Boolean);
}
