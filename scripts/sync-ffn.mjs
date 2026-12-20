#!/usr/bin/env node
/**
 * Mise à jour quotidienne depuis l'extranat FFN (timer systemd cao-ffn), pour le CA Orsay (structure 514) :
 * 1. annuaire qualificatif du club (saison en cours et précédente) : premiers nageurs connus ;
 * 2. de proche en proche : fiche de chaque nageur (records, compétitions disputées) puis résultats du club à chacune
 *    de ces compétitions (ce qui fait découvrir les autres nageurs du club) ;
 * une requête toutes les 2,5 s, 600 au plus par nuit ; une compétition lue n'est relue que dans les 10 jours qui suivent.
 */
import { db, enregistrerFiche, enregistrerCompetition } from "../src/lib/db.mjs";
import { qualifs, fiche, resultatsClub, CLUB_FFN } from "../src/lib/ffn.mjs";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX = Number(process.env.CAO_MAX_REQUETES ?? 600);
let requetes = 0;
const appel = async (f) => { if (requetes >= MAX) throw new Error("plafond de requêtes atteint"); requetes++; try { return await f(); } finally { await pause(2500); } };

const now = new Date();
const saison = now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
const depuis = `${saison - 2}-09-01`; // saison en cours et précédente
const synchro = db.prepare("INSERT INTO synchros (debut) VALUES (datetime('now'))").run().lastInsertRowid;
let fiches = 0, compets = 0, erreurs = 0;
const notes = [];

for (const s of [saison, saison - 1]) {
  try {
    const liste = await appel(() => qualifs(s));
    db.prepare("DELETE FROM qualifs WHERE saison = ?").run(s);
    const ins = db.prepare("INSERT OR REPLACE INTO qualifs (saison, competition, iuf, epreuves) VALUES (?, ?, ?, ?)");
    const nag = db.prepare("INSERT OR IGNORE INTO nageurs (iuf, nom, annee, club, source) VALUES (?, ?, ?, 'CA ORSAY', 'club')");
    for (const q of liste) { ins.run(s, q.competition, q.iuf, JSON.stringify(q.epreuves)); nag.run(q.iuf, q.nom, q.annee); }
    notes.push(`qualifs ${s}: ${liste.length}`);
  } catch (e) { erreurs++; notes.push(`qualifs ${s}: ${e.message}`); }
}

const aLire = new Set(db.prepare("SELECT iuf FROM nageurs WHERE actif = 1 AND (maj_le IS NULL OR maj_le < datetime('now', '-20 hours'))").all().map((r) => r.iuf));
const faites = new Set();
const competLue = db.prepare("SELECT 1 FROM competitions WHERE idcpt = ? AND (date IS NULL OR date < date('now', '-10 days') OR lu_le > datetime('now', '-20 hours'))");
try {
  while (aLire.size) {
    const iuf = aLire.values().next().value;
    aLire.delete(iuf); faites.add(iuf);
    let f;
    try { f = await appel(() => fiche(iuf)); } catch (e) { if (/plafond/.test(e.message)) throw e; erreurs++; continue; }
    const dernier = f.perfs.slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];
    if (dernier && dernier.club && dernier.club !== CLUB_FFN.nom && (dernier.date ?? "") >= depuis) {
      db.prepare("UPDATE nageurs SET club = ?, actif = 0, maj_le = datetime('now') WHERE iuf = ?").run(dernier.club, iuf);
      continue;
    }
    const battus = enregistrerFiche(iuf, f, "club");
    fiches++;
    if (battus) notes.push(`${iuf}: ${battus} record(s)`);
    // Compétitions récentes de ce nageur, d'après les dates de ses records
    const recentes = new Set(f.perfs.filter((p) => (p.date ?? "") >= depuis).map((p) => p.idcpt).filter(Boolean));
    for (const idcpt of recentes) {
      if (competLue.get(idcpt)) continue;
      try {
        const r = await appel(() => resultatsClub(idcpt));
        compets++;
        for (const autre of enregistrerCompetition(idcpt, r)) if (!faites.has(autre)) aLire.add(autre);
      } catch (e) { if (/plafond/.test(e.message)) throw e; erreurs++; }
    }
  }
} catch (e) { notes.push(e.message); }

// Nageurs partis du club depuis plus de 18 mois sans être suivis : effacés
db.prepare("DELETE FROM nageurs WHERE iuf NOT IN (SELECT iuf FROM suivis) AND ((actif = 0) OR (COALESCE(vu_le, '') < date('now', '-18 months') AND source = 'club' AND maj_le IS NOT NULL AND iuf NOT IN (SELECT iuf FROM perfs WHERE date >= date('now', '-18 months'))))").run();
db.prepare("DELETE FROM courses WHERE iuf NOT IN (SELECT iuf FROM nageurs)").run();
db.prepare("DELETE FROM sessions WHERE expire_le < datetime('now')").run();
db.prepare("UPDATE synchros SET fin = datetime('now'), nageurs = ?, erreurs = ?, note = ? WHERE id = ?").run(fiches, erreurs, `${compets} compétitions, ${requetes} requêtes | ${notes.join(" | ")}`.slice(0, 4000), synchro);
console.log(`FFN : ${fiches} fiche(s), ${compets} compétition(s), ${requetes} requête(s), ${erreurs} erreur(s). ${notes.join(" | ")}`);
