/**
 * Notifications personnelles (thème « suivis ») : pour chaque nageur suivi (★) ou lié au compte d'un abonné,
 * - ses nouveaux records perso (chrono récent plus rapide que tous ses chronos précédents sur l'épreuve et le bassin) ;
 * - les badges nouvellement débloqués sur sa fiche (saisons au CAO, record du CAO, qualifié, comme une star, jackpot, pile poil, le retour).
 * Lancé après la synchro FFN de la nuit. Un nageur vu pour la première fois : badges mémorisés sans envoi.
 */
import { db } from "./db.mjs";
import { envoyer, tempsLisible, epreuveRecord, recordsActuels } from "./notifs.mjs";
import { nageursSuivisParMail } from "./mails.mjs";
import { saisonDe, estJackpot, estPilePoil, retourDe } from "./chronos.mjs";

db.exec("CREATE TABLE IF NOT EXISTS badges_notifies (iuf TEXT NOT NULL, cle TEXT NOT NULL, vu_le TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (iuf, cle))");

/** Abonnés « suivis » intéressés par chaque nageur : Map iuf -> [abonnements] */
function abonnesParNageur() {
  const lignes = db.prepare(`SELECT a.*, x.iuf FROM abonnements a JOIN (
      SELECT compte_id, iuf FROM suivis UNION SELECT compte_id, iuf FROM liaisons WHERE statut = 'valide') x ON x.compte_id = a.compte_id
    WHERE (',' || a.themes || ',') LIKE '%,suivis,%'`).all();
  const m = new Map();
  for (const l of lignes) { const { iuf, ...a } = l; (m.get(iuf) ?? m.set(iuf, []).get(iuf)).push(a); }
  for (const iuf of nageursSuivisParMail()) if (!m.has(iuf)) m.set(iuf, []); // suivis par e-mail seulement
  return m;
}

const secondes = (c) => (c / 100).toFixed(2).replace(".", ",");
const feminin = (n) => n.sexe === "F";

/** Records perso récents d'un nageur (date ≥ limite) : un par épreuve et bassin, le meilleur */
export function recordsPersoRecents(iuf, limite) {
  return db.prepare(`SELECT h.epreuve, h.bassin, h.temps, h.centiemes, h.date, h.lieu,
      (SELECT MIN(p.centiemes) FROM chronos p WHERE p.iuf = h.iuf AND p.epreuve = h.epreuve AND p.bassin = h.bassin AND p.date < h.date) avant_cs,
      (SELECT p.temps FROM chronos p WHERE p.iuf = h.iuf AND p.epreuve = h.epreuve AND p.bassin = h.bassin AND p.date < h.date ORDER BY p.centiemes LIMIT 1) avant
    FROM chronos h WHERE h.iuf = ? AND h.date >= ?
      AND h.centiemes = (SELECT MIN(q.centiemes) FROM chronos q WHERE q.iuf = h.iuf AND q.epreuve = h.epreuve AND q.bassin = h.bassin)
    GROUP BY h.epreuve, h.bassin`).all(iuf, limite).filter((r) => r.avant_cs && r.centiemes < r.avant_cs);
}

/** Badges actuels de la fiche d'un nageur : Map clé -> libellé (mêmes règles que la page /nageurs/[iuf]) */
export function badgesDe(n, records = recordsActuels()) {
  const b = new Map(), iuf = n.iuf, f = feminin(n);
  const mois = db.prepare("SELECT DISTINCT substr(date, 1, 7) m FROM chronos WHERE iuf = ? AND club = 'CA ORSAY'").all(iuf);
  const saisons = new Set(mois.map((r) => saisonDe(`${r.m}-01`))).size;
  if (saisons) b.set(`fidele:${saisons}`, `💙 ${saisons} saison${saisons > 1 ? "s" : ""} au CAO`);
  if (n.sexe && !n.etoile && !n.masque) {
    for (const r of records.filter((r) => r.iuf === iuf && r.sexe === n.sexe))
      b.set(`record:${r.epreuve}|${r.bassin}`, `🏅 Record du CAO ${f ? "dames" : "messieurs"} · ${epreuveRecord(r.epreuve)} (${r.bassin}m)`);
    const star = db.prepare(`WITH s AS (SELECT h.iuf, h.epreuve, h.bassin, h.age, MIN(h.centiemes) cs FROM chronos h JOIN nageurs e ON e.iuf = h.iuf WHERE e.etoile IS NOT NULL AND e.sexe = ? GROUP BY 1, 2, 3, 4),
      m AS (SELECT epreuve, bassin, age, MIN(centiemes) cs FROM chronos WHERE iuf = ? AND age IS NOT NULL GROUP BY 1, 2, 3)
      SELECT e.iuf, e.nom, m.epreuve, m.age FROM m JOIN s ON s.epreuve = m.epreuve AND s.bassin = m.bassin AND s.age = m.age JOIN nageurs e ON e.iuf = s.iuf
      WHERE m.cs < s.cs ORDER BY (s.cs - m.cs) * 1.0 / s.cs DESC LIMIT 1`).get(n.sexe, iuf);
    if (star) b.set("star", `⭐ Comme une star : plus rapide que ${star.nom} au même âge (${epreuveRecord(star.epreuve)} à ${star.age} ans)`);
  }
  for (const q of db.prepare("SELECT DISTINCT saison FROM qualifs WHERE iuf = ?").all(iuf))
    b.set(`qualif:${q.saison}`, `🏆 ${f ? "Qualifiée" : "Qualifié"} ${q.saison - 1}-${String(q.saison).slice(2)}`);
  const temps = db.prepare("SELECT temps, date FROM chronos WHERE iuf = ? ORDER BY date").all(iuf);
  const jp = temps.filter((l) => estJackpot(l.temps)).length, pp = temps.filter((l) => estPilePoil(l.temps)).length;
  if (jp) b.set(`jackpot:${jp}`, `🎰 Jackpot${jp > 1 ? ` ×${jp}` : ""} (chrono d'un seul chiffre répété)`);
  if (pp) b.set(`pilepoil:${pp}`, `🎯 Pile poil${pp > 1 ? ` ×${pp}` : ""} (chrono pile à la minute)`);
  const retour = retourDe(temps.map((l) => l.date));
  if (retour) b.set(`retour:${retour.a}`, `🔁 Le retour · ${Math.floor(retour.ans)} ans sans compétition`);
  return b;
}

export const PAUSE_JOURS = 182;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const dateFr = (d) => `${Number(d.slice(8, 10))} ${MOIS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const titreLieu = (s) => String(s ?? "").toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());
/** « PIRES Léo : ça fait longtemps ! » / « 6 mois sans compétition · dernière course le 14 juin 2026 à Taverny (100m NL). Les prochaines : calendrier du club » */
export function contenuPause(n, der) {
  return {
    titre: `${n.nom} : ça fait longtemps !`,
    texte: `6 mois sans compétition · dernière course le ${dateFr(der.date)}${der.lieu ? ` à ${titreLieu(der.lieu)}` : ""} (${epreuveRecord(der.epreuve)}). Les prochaines sont dans le calendrier du club.`,
    lien: "/calendrier",
  };
}
export async function notifierSuivis({ joursMax = 14, envoyer: envoi = true } = {}) {
  const parNageur = abonnesParNageur();
  const limite = new Date(Date.now() - joursMax * 86400000).toISOString().slice(0, 10);
  const vu = db.prepare("INSERT OR IGNORE INTO badges_notifies (iuf, cle) VALUES (?, ?)");
  let nbPR = 0, nbBadges = 0, envois = 0;
  const records = parNageur.size ? recordsActuels() : [];
  for (const [iuf, abonnes] of parNageur) {
    const n = db.prepare("SELECT * FROM nageurs WHERE iuf = ?").get(iuf);
    if (!n) continue;
    // 1. Records perso
    const prs = recordsPersoRecents(iuf, limite);
    if (prs.length) {
      const cle = `perso-pr-${iuf}-${prs.map((r) => `${r.epreuve}|${r.bassin}|${r.centiemes}`).join("-")}`;
      if (!db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle)) {
        const titre = `${n.nom} : ${prs.length > 1 ? `${prs.length} nouveaux records perso` : "nouveau record perso"}`;
        const texte = prs.map((r) => `${epreuveRecord(r.epreuve)} (${r.bassin}m) en ${tempsLisible(r.temps)} · ancien ${tempsLisible(r.avant)} (−${secondes(r.avant_cs - r.centiemes)} s)`).join("\n");
        nbPR += prs.length;
        if (envoi) { await envoyer({ cle, theme: "suivis", titre, texte, lien: `/nageurs/${iuf}`, abonnes, iuf }); envois++; }
      }
    }
    // 2. Badges débloqués
    const connu = db.prepare("SELECT cle FROM badges_notifies WHERE iuf = ?").all(iuf).map((r) => r.cle);
    const badges = badgesDe(n, records);
    const nouveaux = [...badges].filter(([k]) => !connu.includes(k));
    for (const [k] of nouveaux) vu.run(iuf, k);
    if (!connu.length) { vu.run(iuf, "init"); continue; } // premier passage : mémorisation sans envoi
    if (!nouveaux.length) continue;
    nbBadges += nouveaux.length;
    const titre = `${n.nom} : ${nouveaux.length > 1 ? `${nouveaux.length} nouveaux badges débloqués` : "nouveau badge débloqué"}`;
    const cle = `perso-badge-${iuf}-${nouveaux.map(([k]) => k).join("-")}`;
    if (envoi) { await envoyer({ cle, theme: "suivis", titre, texte: nouveaux.map(([, l]) => l).join("\n"), lien: `/nageurs/${iuf}`, abonnes, iuf }); envois++; }
  }
  // 3. Ça fait longtemps : 6 mois sans compétition (une seule fois par pause, seulement pour un nageur encore au club)
  let pauses = 0;
  for (const [iuf, abonnes] of parNageur) {
    const n = db.prepare("SELECT * FROM nageurs WHERE iuf = ?").get(iuf);
    if (!n || (n.club && n.club !== "CA ORSAY")) continue;
    const der = db.prepare("SELECT date, lieu, epreuve FROM chronos WHERE iuf = ? ORDER BY date DESC LIMIT 1").get(iuf);
    if (!der) continue;
    const jours = (Date.now() - Date.parse(der.date)) / 86400000;
    if (jours < PAUSE_JOURS || jours > PAUSE_JOURS + 21) continue; // une pause plus ancienne (nageur arrêté) ne déclenche rien
    const cle = `perso-pause-${iuf}-${der.date}`;
    if (db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle)) continue;
    if (envoi) { await envoyer({ cle, theme: "suivis", abonnes, iuf, ...contenuPause(n, der) }); envois++; }
    pauses++;
  }
  return `suivis : ${parNageur.size} nageur(s) suivis par des abonnés, ${nbPR} record(s) perso, ${nbBadges} badge(s), ${pauses} pause(s), ${envois} notification(s)`;
}
