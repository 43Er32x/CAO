/**
 * Relais du CAO : équipes (épreuve, phase, place, temps) et relayeurs dans l'ordre, avec le temps de chacun.
 * Lus sur l'extranat : page des résultats du club (liste des relais) puis page de chaque épreuve (composition, temps par relayeur).
 */
import { db } from "./db.mjs";
import { CLUB_FFN, relaisEpreuve } from "./ffn.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS relais (
  id INTEGER PRIMARY KEY, idcpt TEXT NOT NULL, idepr TEXT, epreuve TEXT NOT NULL, phase TEXT NOT NULL DEFAULT '', place INTEGER,
  temps TEXT, centiemes INTEGER, points INTEGER, premier TEXT NOT NULL, lu_le TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (idcpt, epreuve, phase, premier)
);
CREATE TABLE IF NOT EXISTS relais_membres (
  relais_id INTEGER NOT NULL REFERENCES relais(id) ON DELETE CASCADE, ordre INTEGER NOT NULL, iuf TEXT NOT NULL, nom TEXT, annee INTEGER,
  partiel TEXT, partiel_cs INTEGER, PRIMARY KEY (relais_id, ordre)
);
CREATE INDEX IF NOT EXISTS relais_membres_iuf ON relais_membres (iuf);
CREATE TABLE IF NOT EXISTS relais_lus (idcpt TEXT PRIMARY KEY, lu_le TEXT NOT NULL DEFAULT (datetime('now')), nb INTEGER);
`);
const cs = (t) => { const m = /^(\d{2}):(\d{2})\.(\d{2})$/.exec(t ?? ""); return m ? (Number(m[1]) * 60 + Number(m[2])) * 100 + Number(m[3]) : null; };

/** Enregistre les relais d'une compétition. r = résultat de resultatsClub ; lireEpreuve(idepr) = équipes de l'épreuve */
export async function enregistrerRelaisCompetition(idcpt, r, lireEpreuve = (idepr) => relaisEpreuve(idcpt, idepr)) {
  const lignes = r.nageurs.flatMap((n) => (n.relais ?? []).map((x) => ({ ...x, iuf: n.iuf })));
  const parEpreuve = new Map();
  for (const l of lignes) parEpreuve.set(l.idepr, [...(parEpreuve.get(l.idepr) ?? []), l]);
  let nb = 0;
  for (const [idepr, ls] of parEpreuve) {
    const equipes = (await lireEpreuve(idepr)).filter((e) => e.club === CLUB_FFN.nom);
    for (const e of equipes) {
      // Phase, place et points : la ligne de la page club d'un relayeur de l'équipe, au même temps
      const iufs = new Set(e.membres.map((m) => m.iuf));
      const l = ls.find((x) => iufs.has(x.iuf) && x.centiemes === e.centiemes) ?? ls.find((x) => iufs.has(x.iuf));
      if (!l) continue;
      const id = db.prepare(`INSERT INTO relais (idcpt, idepr, epreuve, phase, place, temps, centiemes, points, premier) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(idcpt, epreuve, phase, premier) DO UPDATE SET place = excluded.place, temps = excluded.temps, centiemes = excluded.centiemes, points = excluded.points, idepr = excluded.idepr, lu_le = datetime('now')
        RETURNING id`).get(idcpt, idepr, l.epreuve, l.phase, l.place ?? e.place, e.temps ?? l.temps, e.centiemes ?? l.centiemes, e.points ?? l.points, e.membres[0].iuf).id;
      db.prepare("DELETE FROM relais_membres WHERE relais_id = ?").run(id);
      const ins = db.prepare("INSERT INTO relais_membres (relais_id, ordre, iuf, nom, annee, partiel, partiel_cs) VALUES (?, ?, ?, ?, ?, ?, ?)");
      e.membres.forEach((m, i) => ins.run(id, i + 1, m.iuf, m.nom, m.annee, m.partiel ?? null, cs(m.partiel)));
      nb++;
    }
  }
  db.prepare("INSERT OR REPLACE INTO relais_lus (idcpt, nb) VALUES (?, ?)").run(idcpt, nb);
  return nb;
}

/**
 * Records du club en relais : meilleur temps d'équipe par épreuve et bassin. Seuls comptent les relais complets (autant
 * de relayeurs que l'épreuve en demande) au temps plausible (au moins 20 s par 50 m), pour écarter les relais mal lus.
 * genre : "Dames", "Messieurs" ou "Mixtes" (vide = tous).
 */
export function recordsRelais({ bassin = null, genre = null } = {}) {
  return db.prepare(`SELECT * FROM (
      SELECT r.id, r.epreuve, r.temps, r.centiemes, r.points, c.bassin, c.date, c.lieu, c.titre,
        ROW_NUMBER() OVER (PARTITION BY r.epreuve, c.bassin ORDER BY r.centiemes, c.date) rang
      FROM relais r JOIN competitions c ON c.idcpt = r.idcpt
      WHERE r.centiemes > 0 AND c.bassin IS NOT NULL AND (?1 IS NULL OR c.bassin = ?1) AND (?2 IS NULL OR r.epreuve LIKE '% ' || ?2)
        AND (SELECT COUNT(*) FROM relais_membres m WHERE m.relais_id = r.id) = CAST(substr(r.epreuve, 1, instr(r.epreuve, 'x') - 1) AS INTEGER)
        AND r.centiemes >= 40 * CAST(substr(r.epreuve, 1, instr(r.epreuve, 'x') - 1) AS INTEGER) * CAST(substr(r.epreuve, instr(r.epreuve, 'x') + 1, instr(r.epreuve, ' ') - instr(r.epreuve, 'x') - 1) AS INTEGER))
    WHERE rang = 1`).all(bassin, genre);
}
let cacheRecordsRelais = { t: 0, ids: new Set() };
/** Identifiants des relais qui détiennent un record du club (gardés 10 minutes). */
export function idsRecordsRelais() {
  if (cacheRecordsRelais.t < Date.now() - 600_000) cacheRecordsRelais = { t: Date.now(), ids: new Set(recordsRelais().map((r) => r.id)) };
  return cacheRecordsRelais.ids;
}

/** Records du club en relais auxquels un nageur a participé : [{ id, epreuve, temps, bassin, genre: "Dames" | "Messieurs" | "Mixtes" }] */
export function recordsRelaisDe(iuf) {
  const ids = idsRecordsRelais();
  return recordsRelais().filter((r) => ids.has(r.id) && db.prepare("SELECT 1 FROM relais_membres WHERE relais_id = ? AND iuf = ?").get(r.id, iuf))
    .map((r) => ({ ...r, genre: /Mixtes?$/.test(r.epreuve) ? "Mixtes" : /Dames$/.test(r.epreuve) ? "Dames" : "Messieurs" }));
}
/** Nageurs qui ont nagé dans un relais record du club. */
export function detenteursRecordsRelais() {
  const ids = [...idsRecordsRelais()];
  if (!ids.length) return [];
  return db.prepare(`SELECT DISTINCT iuf FROM relais_membres WHERE relais_id IN (${ids.map(() => "?").join(",")})`).all(...ids).map((r) => r.iuf);
}

/** Relais d'un nageur, du plus récent au plus ancien, avec ses équipiers */
export function relaisDuNageur(iuf) {
  const rel = db.prepare(`SELECT r.*, m.ordre, m.partiel, m.partiel_cs, c.titre, c.lieu, c.date, c.bassin,
      (SELECT COUNT(*) FROM relais_membres x WHERE x.relais_id = r.id) nb
    FROM relais_membres m JOIN relais r ON r.id = m.relais_id JOIN competitions c ON c.idcpt = r.idcpt
    WHERE m.iuf = ? ORDER BY c.date DESC, r.epreuve, r.phase`).all(iuf);
  const eq = db.prepare("SELECT m.*, n.masque, n.nom nom_fiche FROM relais_membres m LEFT JOIN nageurs n ON n.iuf = m.iuf WHERE m.relais_id = ? ORDER BY m.ordre");
  return rel.map((r) => ({ ...r, equipe: eq.all(r.id) }));
}
