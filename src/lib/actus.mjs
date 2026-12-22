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
// Version anglaise (paramètre langue = "en"). Les épreuves sont traduites ici comme traduireEpreuve de i18n.ts :
// ce module est aussi chargé par node seul (scripts/sync-ffn.mjs → notifs.mjs), qui ne sait pas importer un fichier .ts.
const EPREUVES_EN = [[/\bNage Libre\b/gi, "Freestyle"], [/\bNL\b/g, "Free"], [/\b4 Nages\b/gi, "IM"], [/\b4 N\./g, "IM"], [/\bBrasse\b/gi, "Breaststroke"], [/\bBra\./g, "Breast"], [/\bPapillon\b/gi, "Butterfly"], [/\bPap\./g, "Fly"], [/\bDos\b/g, "Back"], [/\bMessieurs\b/g, "Men"], [/\bDames\b/g, "Women"], [/\bMixte\b/g, "Mixed"]];
const epreuveEn = (e) => EPREUVES_EN.reduce((s, [re, en]) => s.replace(re, en), e ?? "");
const plurielEn = (n, s, p = s + "s") => `${n} ${n === 1 ? s : p}`;
const ordinalEn = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

const jours = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 864e5);
const rempla = (t) => /rempla/i.test(t ?? "");
/**
 * Un même événement peut être publié par la FFN sous plusieurs identifiants : une fiche par division
 * (Interclubs Ligues : même titre, même lieu, même week-end) et la « Course des remplaçants » à part.
 * Renvoie tous les idcpt de l'événement, le principal (hors remplaçants, le plus de courses) en premier.
 */
export function groupeCompetition(idcpt) {
  const c = db.prepare("SELECT * FROM competitions WHERE idcpt = ?").get(idcpt);
  if (!c?.date) return c ? [c.idcpt] : [];
  const voisins = db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM courses r WHERE r.idcpt = c.idcpt) AS n FROM competitions c
    WHERE c.lieu = ? AND c.date BETWEEN date(?, '-1 day') AND date(?, '+1 day')`).all(c.lieu, c.date, c.date);
  // Une course des remplaçants se rattache à la compétition principale du même lieu et du même week-end
  if (rempla(c.titre)) {
    const principale = voisins.filter((v) => !rempla(v.titre)).sort((a, b) => b.n - a.n)[0];
    if (principale) return groupeCompetition(principale.idcpt);
  }
  const retenus = voisins.filter((v) => v.idcpt === c.idcpt || (!rempla(c.titre) && (v.titre === c.titre || rempla(v.titre))));
  return retenus.sort((a, b) => rempla(a.titre) - rempla(b.titre) || b.n - a.n).map((v) => v.idcpt);
}

/** Une compétition (toutes ses fiches FFN regroupées) : résumé, podiums, meilleures perfs, nageurs. */
export function resultatCompetition(idcptDemande, langue = "fr") {
  const ids = groupeCompetition(idcptDemande);
  if (!ids.length) return null;
  const idcpt = ids[0];
  const c = db.prepare("SELECT * FROM competitions WHERE idcpt = ?").get(idcpt);
  if (!c) return null;
  const courses = db.prepare(`SELECT r.*, n.nom, n.sexe FROM courses r JOIN nageurs n ON n.iuf = r.iuf
    WHERE r.idcpt IN (${ids.map(() => "?").join(",")}) AND n.masque = 0 AND n.actif = 1 ORDER BY r.place, r.points DESC`).all(...ids);
  if (!courses.length) return null;
  // Une seule ligne par nageur et par épreuve : la finale si elle existe (le classement qui compte), sinon la meilleure place
  const parEpreuve = new Map();
  for (const r of courses) { const k = r.iuf + "|" + r.idcpt + "|" + r.epreuve; (parEpreuve.get(k) ?? parEpreuve.set(k, []).get(k)).push(r); }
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
  let titre, texte;
  if (langue === "en") {
    const ou = lieu || c.titre, ep = (e) => epreuveEn(epreuveCourte(e));
    if (podiums.length) titre = `${plurielEn(podiums.length, "podium")}${records.length ? ` and ${plurielEn(records.length, "PB")}` : ""} at ${ou}`;
    else if (records.length) titre = `${plurielEn(records.length, "PB")} set at ${ou}`;
    else titre = `${plurielEn(nageurs.length, "CAO swimmer")} at ${ou}`;
    texte = [
      `${c.titre}${lieu ? ` (${lieu})` : ""}: ${plurielEn(nageurs.length, "club swimmer")}, ${plurielEn(courses.length, "race")}.`,
      records.length ? `Personal bests: ${records.slice(0, 3).map((r) => `${court(r.nom)} (${ep(r.epreuve)}: ${tempsCourt(r.ancien)} → ${tempsCourt(r.temps)})`).join(", ")}${records.length > 3 ? ` and ${records.length - 3} more` : ""}.` : "",
      podiums.length ? `On the podium: ${podiums.slice(0, 4).map((r) => `${court(r.nom)} (${ordinalEn(r.place)} in the ${ep(r.epreuve)})`).join(", ")}${podiums.length > 4 ? ` and ${podiums.length - 4} more` : ""}.` : `Best performance: ${court(meilleures[0].nom)} in ${tempsCourt(meilleures[0].temps)} in the ${ep(meilleures[0].epreuve)} (${meilleures[0].points} pts).`,
    ].filter(Boolean).join(" ");
    return { idcpt, ids, date: c.date, bassin: c.bassin, records, titre, texte, competition: c.titre, lieu, medailles: { o, a, b }, podiums, meilleures, nageurs, courses, court, lien: `/actualites/resultats/${idcpt}` };
  }
  if (podiums.length) titre = `${pluriel(podiums.length, "podium")}${rpTxt} à ${lieu || c.titre}`;
  else if (records.length) titre = `${pluriel(records.length, "record perso battu", "records persos battus")} à ${lieu || c.titre}`;
  else titre = `${pluriel(nageurs.length, "nageur")} du CAO à ${lieu || c.titre}`;
  texte = [
    `${c.titre}${lieu ? ` (${lieu})` : ""} : ${pluriel(nageurs.length, "nageur")} du club, ${pluriel(courses.length, "course")}.`,
    records.length ? `Records personnels : ${records.slice(0, 3).map((r) => `${court(r.nom)} (${epreuveCourte(r.epreuve)} : ${tempsCourt(r.ancien)} → ${tempsCourt(r.temps)})`).join(", ")}${records.length > 3 ? ` et ${records.length - 3} autre(s)` : ""}.` : "",
    podiums.length ? `Sur le podium : ${podiums.slice(0, 4).map((r) => `${court(r.nom)} (${r.place === 1 ? "1re" : r.place + "e"} au ${epreuveCourte(r.epreuve)})`).join(", ")}${podiums.length > 4 ? ` et ${podiums.length - 4} autre(s)` : ""}.` : `Meilleure performance : ${court(meilleures[0].nom)} en ${tempsCourt(meilleures[0].temps)} au ${epreuveCourte(meilleures[0].epreuve)} (${meilleures[0].points} pts).`,
  ].filter(Boolean).join(" ");
  return { idcpt, ids, date: c.date, bassin: c.bassin, records, titre, texte, competition: c.titre, lieu, medailles: { o, a, b }, podiums, meilleures, nageurs, courses, court, lien: `/actualites/resultats/${idcpt}` };
}

/** La dernière compétition d'un nageur : une ligne par épreuve (la finale si elle existe), records perso et podiums. */
export function derniereCompetitionNageur(iuf, langue = "fr") {
  const der = db.prepare(`SELECT c.idcpt FROM courses r JOIN competitions c ON c.idcpt = r.idcpt JOIN nageurs n ON n.iuf = r.iuf
    WHERE r.iuf = ? AND n.masque = 0 AND n.actif = 1 AND c.date IS NOT NULL ORDER BY c.date DESC, c.idcpt DESC LIMIT 1`).get(iuf);
  if (!der) return null;
  const ids = groupeCompetition(der.idcpt);
  const c = db.prepare("SELECT * FROM competitions WHERE idcpt = ?").get(ids[0]);
  const n = db.prepare("SELECT nom, sexe FROM nageurs WHERE iuf = ?").get(iuf);
  const courses = db.prepare(`SELECT * FROM courses WHERE iuf = ? AND idcpt IN (${ids.map(() => "?").join(",")})`).all(iuf, ...ids);
  const parEpreuve = new Map();
  for (const r of courses) (parEpreuve.get(r.epreuve) ?? parEpreuve.set(r.epreuve, []).get(r.epreuve)).push(r);
  const lignes = [...parEpreuve.values()].map((rs) => {
    const f = rs.filter((r) => /final/i.test(r.phase));
    const retenue = (f.length ? f : rs).slice().sort((a, b) => a.place - b.place)[0];
    // Record perso : le meilleur temps « amélioration » de l'épreuve, toutes phases confondues
    const rp = rs.filter((r) => r.evolution === "amelioration" && r.ancien && !/^\d+x/i.test(r.epreuve)).sort((a, b) => a.centiemes - b.centiemes)[0];
    return { ...retenue, relais: /^\d+x/i.test(retenue.epreuve), rp: rp ? { temps: rp.temps, ancien: rp.ancien, gain: centiemesDe(rp.ancien) - rp.centiemes } : null };
  }).sort((a, b) => (a.place <= 3 ? a.place : 9) - (b.place <= 3 ? b.place : 9) || (b.rp ? 1 : 0) - (a.rp ? 1 : 0) || (b.points ?? 0) - (a.points ?? 0));
  const individuelles = lignes.filter((l) => !l.relais);
  const records = individuelles.filter((l) => l.rp).length;
  const podiums = individuelles.filter((l) => l.place <= 3);
  const medailles = { o: podiums.filter((l) => l.place === 1).length, a: podiums.filter((l) => l.place === 2).length, b: podiums.filter((l) => l.place === 3).length };
  const lieu = titreCase(c.lieu);
  const qui = court(n.nom);
  const bilan = [podiums.length ? pluriel(podiums.length, "podium") : "", records ? pluriel(records, "record perso", "records persos") : ""].filter(Boolean).join(" et ");
  const bilanEn = [podiums.length ? plurielEn(podiums.length, "podium") : "", records ? plurielEn(records, "PB") : ""].filter(Boolean).join(" and ");
  const titre = langue === "en"
    ? (bilanEn ? `${prenom(n.nom)}: ${bilanEn} at ${lieu || c.titre}` : `${prenom(n.nom)} racing at ${lieu || c.titre}`)
    : bilan ? `${prenom(n.nom)} : ${bilan} à ${lieu || c.titre}` : `${prenom(n.nom)} en course à ${lieu || c.titre}`;
  return { iuf, idcpt: c.idcpt, date: c.date, competition: c.titre, lieu, bassin: c.bassin, nom: n.nom, qui, prenom: prenom(n.nom), sexe: n.sexe, lignes, records, medailles, titre };
}

/** Les dernières compétitions passées, en actus. */
export function actusAuto(limite = 12, langue = "fr") {
  const ids = db.prepare(`SELECT c.idcpt FROM competitions c WHERE c.date IS NOT NULL AND c.date <= date('now')
    AND EXISTS (SELECT 1 FROM courses r WHERE r.idcpt = c.idcpt) ORDER BY c.date DESC LIMIT ?`).all(limite * 2).map((r) => r.idcpt);
  // Une seule actu par événement, même si la FFN l'a publié en plusieurs fiches
  const vus = new Set(), actus = [];
  for (const id of ids) {
    if (vus.has(id) || actus.length >= limite) continue;
    const a = resultatCompetition(id, langue);
    if (!a) { vus.add(id); continue; }
    a.ids.forEach((i) => vus.add(i)); vus.add(id);
    if (!actus.some((x) => x.idcpt === a.idcpt)) actus.push(a);
  }
  return actus;
}
