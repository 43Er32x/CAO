#!/usr/bin/env node
/** Rattrapage du Classement National des Clubs, saison par saison depuis 2010-2011 (5 s entre deux requêtes, relançable). */
import { actualiserClassements, saisonDefinitive, PREMIERE_SAISON } from "../src/lib/classements.mjs";
const pause = () => new Promise((r) => setTimeout(r, Number(process.env.CAO_PAUSE_MS ?? 5000)));
const appel = async (f) => { try { return await f(); } finally { await pause(); } };
const d = new Date();
for (let s = d.getFullYear() + (d.getMonth() >= 8 ? 1 : 0); s >= PREMIERE_SAISON; s--) {
  if (saisonDefinitive(s)) continue;
  try { console.log(s, (await actualiserClassements(s, appel)) ? "ok" : "club non classé"); }
  catch (e) { console.error(s, e.message); if (/FFN 403/.test(e.message)) { console.error("Arrêt : la FFN refuse les requêtes. Relancer plus tard."); break; } }
}
