#!/usr/bin/env node
/** Rattrapage des relais pour les compétitions déjà connues (les plus récentes d'abord). 2,5 s entre deux requêtes. Relançable : reprend où il s'est arrêté. */
import { db } from "../src/lib/db.mjs";
import { resultatsClub, relaisEpreuve } from "../src/lib/ffn.mjs";
import { enregistrerRelaisCompetition } from "../src/lib/relais.mjs";
const pause = () => new Promise((r) => setTimeout(r, 2500));
const ids = db.prepare("SELECT idcpt FROM competitions WHERE idcpt NOT IN (SELECT idcpt FROM relais_lus) ORDER BY date DESC").all().map((r) => r.idcpt).slice(0, Number(process.env.CAO_MAX_COMPETS ?? 1e9));
let ok = 0, rel = 0;
for (const id of ids) {
  try {
    const r = await resultatsClub(id); await pause();
    rel += await enregistrerRelaisCompetition(id, r, async (idepr) => { const e = await relaisEpreuve(id, idepr); await pause(); return e; });
    ok++;
  } catch (e) { console.error(id, e.message); await pause(); }
  if (ok % 25 === 0) console.log(`${ok}/${ids.length} compétitions, ${rel} relais`);
}
console.log(`Terminé : ${ok}/${ids.length} compétitions relues, ${rel} relais enregistrés`);
