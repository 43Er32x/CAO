#!/usr/bin/env node
/** Relit les résultats du club pour toutes les compétitions connues (rattrapage : records personnels, bassin). 2,5 s entre deux requêtes. */
import { db, enregistrerCompetition } from "../src/lib/db.mjs";
import { resultatsClub } from "../src/lib/ffn.mjs";
const ids = db.prepare("SELECT idcpt FROM competitions WHERE bassin IS NULL OR idcpt IN (SELECT idcpt FROM courses WHERE evolution IS NULL) ORDER BY date DESC").all().map((r) => r.idcpt);
let ok = 0;
for (const id of ids) {
  try { enregistrerCompetition(id, await resultatsClub(id)); ok++; } catch (e) { console.error(id, e.message); }
  await new Promise((r) => setTimeout(r, 2500));
}
console.log(`${ok}/${ids.length} compétitions relues`);
