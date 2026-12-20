#!/usr/bin/env node
/**
 * Mise à jour quotidienne depuis l'extranat FFN (timer systemd cao-ffn) :
 * 1. annuaire qualificatif du club (saison en cours et précédente) ;
 * 2. fiche de chaque nageur suivi par un compte (une requête toutes les 3 s, au plus une fois par 20 h).
 */
import { db, enregistrerFiche } from "../src/lib/db.mjs";
import { qualifs, fiche, rechercher, CLUB_FFN } from "../src/lib/ffn.mjs";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const now = new Date();
const saison = now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
const synchro = db.prepare("INSERT INTO synchros (debut) VALUES (datetime('now'))").run().lastInsertRowid;
let nageurs = 0, erreurs = 0;
const notes = [];

for (const s of [saison, saison - 1]) {
  try {
    const liste = await qualifs(s);
    db.prepare("DELETE FROM qualifs WHERE saison = ?").run(s);
    const ins = db.prepare("INSERT OR REPLACE INTO qualifs (saison, competition, iuf, epreuves) VALUES (?, ?, ?, ?)");
    for (const q of liste) ins.run(s, q.competition, q.iuf, JSON.stringify(q.epreuves));
    notes.push(`qualifs ${s}: ${liste.length}`);
  } catch (e) { erreurs++; notes.push(`qualifs ${s}: ${e.message}`); }
  await pause(3000);
}

const aLire = db.prepare("SELECT DISTINCT n.iuf FROM nageurs n JOIN suivis s ON s.iuf = n.iuf WHERE n.maj_le IS NULL OR n.maj_le < datetime('now', '-20 hours')").all();
for (const { iuf } of aLire) {
  try {
    const club = (await rechercher(iuf)).find((x) => x.iuf === iuf)?.club ?? null;
    await pause(1500);
    if (club && club !== CLUB_FFN.nom) { db.prepare("UPDATE nageurs SET club = ?, actif = 0, maj_le = datetime('now') WHERE iuf = ?").run(club, iuf); continue; }
    const battus = enregistrerFiche(iuf, await fiche(iuf));
    nageurs++;
    if (battus) notes.push(`${iuf}: ${battus} record(s)`);
  } catch (e) { erreurs++; notes.push(`${iuf}: ${e.message}`); }
  await pause(3000);
}
// Nageurs que plus personne ne suit : on n'en garde rien
db.prepare("DELETE FROM nageurs WHERE iuf NOT IN (SELECT iuf FROM suivis)").run();
db.prepare("DELETE FROM sessions WHERE expire_le < datetime('now')").run();
db.prepare("UPDATE synchros SET fin = datetime('now'), nageurs = ?, erreurs = ?, note = ? WHERE id = ?").run(nageurs, erreurs, notes.join(" | ").slice(0, 4000), synchro);
console.log(`FFN : ${nageurs} nageur(s), ${erreurs} erreur(s). ${notes.join(" | ")}`);
