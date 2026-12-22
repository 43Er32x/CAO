#!/usr/bin/env node
/**
 * Rattrapage pour les compétitions déjà connues (les plus récentes d'abord), 2,5 s entre deux requêtes, relançable :
 * relais (composition, temps de chaque relayeur) et disqualifications / forfaits / abandons.
 */
import { db, enregistrerIncidents } from "../src/lib/db.mjs";
import { resultatsClub, relaisEpreuve } from "../src/lib/ffn.mjs";
import { enregistrerRelaisCompetition } from "../src/lib/relais.mjs";
const PAUSE = Number(process.env.CAO_PAUSE_MS ?? 5000);
const pause = () => new Promise((r) => setTimeout(r, PAUSE));
let refus = 0; // la FFN répond 403 quand on va trop vite : on s'arrête après 3 refus d'affilée (relancer plus tard reprend où on en était)
const ids = db.prepare(`SELECT idcpt, idcpt IN (SELECT idcpt FROM relais_lus) relais_ok FROM competitions
  WHERE idcpt NOT IN (SELECT idcpt FROM relais_lus) OR idcpt NOT IN (SELECT idcpt FROM incidents_lus) ORDER BY date DESC`).all().slice(0, Number(process.env.CAO_MAX_COMPETS ?? 1e9));
let ok = 0, rel = 0;
for (const { idcpt: id, relais_ok } of ids) {
  try {
    const r = await resultatsClub(id); await pause();
    enregistrerIncidents(id, r);
    if (!relais_ok) rel += await enregistrerRelaisCompetition(id, r, async (idepr) => { const e = await relaisEpreuve(id, idepr); await pause(); return e; });
    ok++;
    refus = 0;
  } catch (e) {
    console.error(id, e.message); await pause();
    if (/FFN 403/.test(e.message) && ++refus >= 3) { console.error("Arrêt : la FFN refuse les requêtes (403). Relancer plus tard."); break; }
  }
  if (ok % 25 === 0) console.log(`${ok}/${ids.length} compétitions, ${rel} relais`);
}
console.log(`Terminé : ${ok}/${ids.length} compétitions relues, ${rel} relais enregistrés`);
