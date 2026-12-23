#!/usr/bin/env node
/**
 * Mise à jour quotidienne depuis l'extranat FFN (timer systemd cao-ffn), pour le CA Orsay (structure 514) :
 * 1. annuaire qualificatif du club (saison en cours et précédente) : premiers nageurs connus ;
 * 2. de proche en proche : historique complet de chaque nageur (toutes ses courses, tous clubs) puis résultats du club
 *    à chaque compétition qu'il a disputée sous les couleurs du CAO, ce qui fait découvrir les autres nageurs du club,
 *    y compris ceux des saisons passées ;
 * 3. nageurs de référence (équipe de France) pour le comparateur, une fois par semaine.
 * Nageurs récents relus chaque jour, anciens une fois par mois. Une requête toutes les 2,5 s, CAO_MAX_REQUETES (600) au plus.
 */
import { db, enregistrerHistorique, enregistrerCompetition } from "../src/lib/db.mjs";
import { qualifs, historique, resultatsClub, relaisEpreuve } from "../src/lib/ffn.mjs";
import { enregistrerRelaisCompetition } from "../src/lib/relais.mjs";
import { ETOILES } from "../src/lib/etoiles.mjs";
import { actualiserClassements, saisonDefinitive } from "../src/lib/classements.mjs";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX = Number(process.env.CAO_MAX_REQUETES ?? 600);
let requetes = 0;
const appel = async (f) => { if (requetes >= MAX) throw new Error("plafond de requêtes atteint"); requetes++; try { return await f(); } finally { await pause(2500); } };

const now = new Date();
const saison = now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
const synchro = db.prepare("INSERT INTO synchros (debut) VALUES (datetime('now'))").run().lastInsertRowid;
let fiches = 0, compets = 0, erreurs = 0;
const notes = [];

// Saison en cours et précédente à chaque passage ; annuaires plus anciens (publiés depuis 2019) une seule fois s'ils manquent
const dejaLues = new Set(db.prepare("SELECT DISTINCT saison FROM qualifs").all().map((r) => r.saison));
const anciennes = [];
for (let s = saison - 2; s >= 2019; s--) if (!dejaLues.has(s)) anciennes.push(s);
for (const s of [saison, saison - 1, ...anciennes]) {
  try {
    const liste = await appel(() => qualifs(s));
    db.prepare("DELETE FROM qualifs WHERE saison = ?").run(s);
    const ins = db.prepare("INSERT OR REPLACE INTO qualifs (saison, competition, iuf, epreuves) VALUES (?, ?, ?, ?)");
    const nag = db.prepare("INSERT OR IGNORE INTO nageurs (iuf, nom, annee, club, source) VALUES (?, ?, ?, 'CA ORSAY', 'club')");
    for (const q of liste) { ins.run(s, q.competition, q.iuf, JSON.stringify(q.epreuves)); nag.run(q.iuf, q.nom, q.annee); }
    notes.push(`qualifs ${s}: ${liste.length}`);
  } catch (e) { erreurs++; notes.push(`qualifs ${s}: ${e.message}`); }
}

// Classement National des Clubs : saison en cours et précédente, jusqu'à ce que la FFN les déclare définitives
for (const s of [saison, saison - 1]) {
  if (saisonDefinitive(s)) continue;
  try { notes.push(`classement ${s}: ${(await actualiserClassements(s, appel)) ? "ok" : "pas encore publié"}`); }
  catch (e) { erreurs++; notes.push(`classement ${s}: ${e.message}`); }
}

// File d'attente : nouveaux nageurs, puis les plus récents d'abord (les résultats du week-end passent avant l'histoire)
const aLire = db.prepare(`SELECT iuf FROM nageurs WHERE masque = 0 AND etoile IS NULL AND (histo_le IS NULL
    OR ((COALESCE(cao_fin, '') >= date('now', '-18 months') OR iuf IN (SELECT iuf FROM suivis)) AND histo_le < datetime('now', '-20 hours'))
    OR histo_le < datetime('now', '-30 days'))
  ORDER BY histo_le IS NOT NULL, cao_fin DESC`).all().map((r) => r.iuf);
const connus = new Set(aLire);
const competLue = db.prepare("SELECT 1 FROM competitions WHERE idcpt = ? AND (date IS NULL OR date < date('now', '-10 days') OR lu_le > datetime('now', '-20 hours'))");
const competsCAO = db.prepare("SELECT DISTINCT idcpt FROM chronos WHERE iuf = ? AND club = 'CA ORSAY' AND idcpt IS NOT NULL ORDER BY date DESC");
const nouveau = db.prepare("SELECT 1 FROM nageurs WHERE iuf = ? AND histo_le IS NULL AND masque = 0");
try {
  // Nageurs de référence pour le comparateur
  const aJour = db.prepare("SELECT 1 FROM nageurs WHERE iuf = ? AND histo_le > datetime('now', '-7 days')");
  for (const e of ETOILES) {
    if (aJour.get(e.iuf)) continue;
    try { enregistrerHistorique(e.iuf, await appel(() => historique(e.iuf, () => { requetes++; return pause(2500); })), { source: "etoile", etoile: e.titre }); }
    catch (err) { if (/plafond/.test(err.message)) throw err; erreurs++; }
  }
  while (aLire.length) {
    const iuf = aLire.shift();
    let h;
    try { h = await appel(() => historique(iuf, () => { requetes++; return pause(2500); })); } catch (e) { if (/plafond/.test(e.message)) throw e; erreurs++; continue; }
    if (!h.chronos.length && !h.nom) { erreurs++; continue; }
    const battus = enregistrerHistorique(iuf, h);
    fiches++;
    if (battus) notes.push(`${iuf}: ${battus} record(s)`);
    // Compétitions disputées pour le CAO : résultats du club (découvre les coéquipiers, toutes saisons)
    for (const { idcpt } of competsCAO.all(iuf)) {
      if (competLue.get(idcpt)) continue;
      try {
        const r = await appel(() => resultatsClub(idcpt));
        compets++;
        for (const autre of enregistrerCompetition(idcpt, r)) if (!connus.has(autre) && nouveau.get(autre)) { connus.add(autre); aLire.push(autre); }
        // Relais : composition et temps de chaque relayeur (une requête par épreuve de relais)
        try { await enregistrerRelaisCompetition(idcpt, r, (idepr) => appel(() => relaisEpreuve(idcpt, idepr))); } catch (e) { if (/plafond/.test(e.message)) throw e; erreurs++; }
      } catch (e) { if (/plafond/.test(e.message)) throw e; erreurs++; }
    }
  }
} catch (e) { notes.push(e.message); }

db.prepare("DELETE FROM courses WHERE iuf NOT IN (SELECT iuf FROM nageurs)").run();
db.prepare("DELETE FROM sessions WHERE expire_le < datetime('now')").run();
// Abonnés : une notification par nouvelle actu de résultats
try { notes.push(await (await import("../src/lib/notifs.mjs")).notifierResultats()); } catch (e) { notes.push(`notifications : ${e.message}`); }
// Abonnés « Records du CAO » : une notification par nageur qui bat un record du club
try { notes.push(await (await import("../src/lib/notifs.mjs")).notifierRecords()); } catch (e) { notes.push(`records : ${e.message}`); }
// Abonnés « Mes nageurs suivis » : records perso et nouveaux badges des nageurs suivis ou liés à leur compte
try { notes.push(await (await import("../src/lib/notifs-perso.mjs")).notifierSuivis()); } catch (e) { notes.push(`suivis : ${e.message}`); }
// Objectifs personnels atteints : notification au nageur et à ses parents
try { notes.push(await (await import("../src/lib/objectifs.mjs")).verifierObjectifs()); } catch (e) { notes.push(`objectifs : ${e.message}`); }
// Sécurité : rappel hebdomadaire (3 au plus) aux comptes sans second facteur
try { notes.push(await (await import("../src/lib/notifs-securite.mjs")).rappelsMfa()); } catch (e) { notes.push(`sécurité : ${e.message}`); }
// Sécurité : jetons d'accès des comptes inactifs depuis 30 jours
try { notes.push(await (await import("../src/lib/notifs-securite.mjs")).purgerJetonsInactifs()); } catch (e) { notes.push(`jetons : ${e.message}`); }
// Boutique : relance des commandes non réglées depuis 5 jours
try { notes.push(await (await import("../src/lib/notifs-boutique.mjs")).relancerCommandes()); } catch (e) { notes.push(`boutique : ${e.message}`); }
// Mes inscriptions : relance des paiements en attente depuis 7 jours
try { notes.push(await (await import("../src/lib/notifs-dossier.mjs")).relancerPaiements()); } catch (e) { notes.push(`dossiers : ${e.message}`); }
db.prepare("UPDATE synchros SET fin = datetime('now'), nageurs = ?, erreurs = ?, note = ? WHERE id = ?").run(fiches, erreurs, `${compets} compétitions, ${requetes} requêtes | ${notes.join(" | ")}`.slice(0, 4000), synchro);
console.log(`FFN : ${fiches} fiche(s), ${compets} compétition(s), ${requetes} requête(s), ${erreurs} erreur(s). ${notes.join(" | ")}`);
