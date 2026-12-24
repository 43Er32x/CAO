/**
 * Créneaux des groupes d'inscription : jour, horaires, bassin, entraîneur attitré (un par créneau).
 * Le texte « creneau » du groupe (affiché à l'inscription) est recalculé à partir de ses créneaux.
 * Contient aussi le planning officiel 2026-2027 du club, importable une fois depuis la console.
 */
import { db } from "./db.mjs";
import "./inscriptions.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS creneaux (
  id INTEGER PRIMARY KEY, groupe_id INTEGER NOT NULL REFERENCES groupes(id) ON DELETE CASCADE,
  jour INTEGER NOT NULL CHECK (jour BETWEEN 0 AND 6), debut TEXT NOT NULL, fin TEXT NOT NULL, bassin TEXT,
  entraineur_id INTEGER REFERENCES entraineurs(id) ON DELETE SET NULL, note TEXT
);
CREATE INDEX IF NOT EXISTS creneaux_groupe ON creneaux (groupe_id);
`);
for (const sql of ["ALTER TABLE groupes ADD COLUMN code TEXT", "ALTER TABLE groupes ADD COLUMN saison INTEGER", "ALTER TABLE groupes ADD COLUMN ordre INTEGER"]) { try { db.exec(sql); } catch {} }

export const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
export const ORDRE_JOURS = [1, 2, 3, 4, 5, 6, 0];
export const BASSINS = ["Bassin d'apprentissage", "Bassin 25 m", "Bassin 50 m"];
export const heure = (h) => String(h ?? "").replace(/^0/, "").replace(":", "h").replace(/h00$/, "h");

/** Texte lisible des créneaux d'un groupe : « Lundi 17h30 – 18h, Vendredi 17h30 – 18h » */
export function texteCreneaux(groupeId) {
  const cs = db.prepare("SELECT * FROM creneaux WHERE groupe_id = ? ORDER BY (jour + 6) % 7, debut").all(groupeId);
  return cs.map((c) => `${JOURS[c.jour]} ${heure(c.debut)} – ${heure(c.fin)}${c.note ? ` (${c.note})` : ""}`).join(", ");
}
export function majTexte(groupeId) {
  const t = texteCreneaux(groupeId);
  if (t) db.prepare("UPDATE groupes SET creneau = ? WHERE id = ?").run(t, groupeId);
  const bassins = [...new Set(db.prepare("SELECT bassin FROM creneaux WHERE groupe_id = ? AND bassin IS NOT NULL").all(groupeId).map((r) => r.bassin))];
  if (bassins.length) db.prepare("UPDATE groupes SET lieu = ? WHERE id = ?").run(bassins.join(" / "), groupeId);
}

export const creneauxDuGroupe = (groupeId) => db.prepare(`SELECT c.*, e.nom entraineur, e.visible entraineur_visible FROM creneaux c LEFT JOIN entraineurs e ON e.id = c.entraineur_id
  WHERE c.groupe_id = ? ORDER BY (c.jour + 6) % 7, c.debut`).all(groupeId);
export const tousLesCreneaux = () => db.prepare(`SELECT c.*, e.nom entraineur, g.nom groupe, g.code, g.activite FROM creneaux c JOIN groupes g ON g.id = c.groupe_id
  LEFT JOIN entraineurs e ON e.id = c.entraineur_id WHERE g.actif = 1 ORDER BY (c.jour + 6) % 7, c.debut, g.ordre`).all();

const A = "Bassin d'apprentissage", P = "Bassin 25 m", G = "Bassin 50 m";
/** Planning 2026-2027 : [activité, code, nom, naissance min, max, tarif €, places, test, créneaux [jour, début, fin, bassin, note]] */
export const PLANNING_2027 = [
  ["jardin-aquatique", "JA 1A", "Jardin aquatique 1 (PS–MS)", 2022, 2023, 253, 10, 0, [[1, "17:30", "18:00", A]]],
  ["jardin-aquatique", "JA 1B", "Jardin aquatique 1 (PS–MS)", 2022, 2023, 253, 10, 0, [[2, "17:30", "18:00", A]]],
  ["jardin-aquatique", "JA 1C", "Jardin aquatique 1 (PS–MS)", 2022, 2023, 253, 10, 0, [[5, "17:30", "18:00", A]]],
  ["jardin-aquatique", "JA 2A", "Jardin aquatique 2 (MS–GS)", 2021, 2022, 253, 10, 0, [[1, "18:00", "18:30", A]]],
  ["jardin-aquatique", "JA 2B", "Jardin aquatique 2 (MS–GS)", 2021, 2022, 253, 10, 0, [[2, "18:00", "18:30", A]]],
  ["jardin-aquatique", "JA 2C", "Jardin aquatique 2 (MS–GS)", 2021, 2022, 253, 10, 0, [[5, "18:00", "18:30", A]]],
  ["ecole-de-natation", "ENF 1A", "ENF 1 (MS–GS)", 2021, 2022, 276, 12, 0, [[2, "18:30", "19:15", A]]],
  ["ecole-de-natation", "ENF 1B", "ENF 1 (MS–GS)", 2021, 2022, 276, 12, 0, [[5, "18:30", "19:15", A]]],
  ["ecole-de-natation", "ENF 2A", "ENF 2 (GS–CP)", 2020, 2021, 276, 12, 0, [[2, "19:15", "20:00", A]]],
  ["ecole-de-natation", "ENF 2B", "ENF 2 (GS–CP)", 2020, 2021, 276, 12, 0, [[5, "19:15", "20:00", A]]],
  ["ecole-de-natation", "ENF 2C", "ENF 2 (GS–CP)", 2020, 2021, 276, 12, 0, [[1, "18:30", "19:15", A]]],
  ["ecole-de-natation", "ENF 3A", "ENF 3 (CP–CE1)", 2019, 2020, 296, 12, 0, [[6, "09:30", "10:15", P]]],
  ["ecole-de-natation", "ENF 3B", "ENF 3 (CP–CE1)", 2019, 2020, 296, 12, 0, [[6, "10:15", "11:00", P]]],
  ["ecole-de-natation", "INI 1A", "Initiation 1 (CP–CE1)", 2019, 2020, 301, 16, 0, [[1, "17:30", "18:15", P], [5, "17:30", "18:15", P]]],
  ["ecole-de-natation", "INI 1B", "Initiation 1 (CP–CE1)", 2019, 2020, 301, 16, 0, [[2, "17:30", "18:15", P], [6, "08:45", "09:30", P]]],
  ["ecole-de-natation", "INI 2A", "Initiation 2 (CE1–CE2)", 2018, 2019, 301, 16, 0, [[1, "18:15", "19:00", P], [5, "18:15", "19:00", P]]],
  ["ecole-de-natation", "INI 2B", "Initiation 2 (CE1–CE2)", 2018, 2019, 301, 16, 0, [[2, "18:15", "19:00", P], [6, "09:30", "10:15", P]]],
  ["ecole-de-natation", "INI 3A", "Initiation 3 (CE1–CM1)", 2017, 2019, 301, 16, 0, [[3, "17:00", "17:45", P], [6, "10:15", "11:00", P]]],
  ["ecole-de-natation", "INI 3B", "Initiation 3 (CE1–CM1)", 2017, 2019, 301, 16, 0, [[3, "17:45", "18:30", P], [6, "11:00", "11:45", P]]],
  ["natation-course", "PRE AV", "Pré-Avenir (CE1–CE2)", 2018, 2019, 339, 20, 1, [[1, "17:30", "19:00", P], [2, "17:30", "19:00", P], [5, "17:30", "19:00", P]]],
  ["natation-course", "AV", "Avenir (CE2–CM2)", 2016, 2018, 339, 20, 1, [[1, "19:00", "20:30", P], [2, "19:00", "20:30", P], [3, "16:00", "18:00", G, "avenirs 2016 ou accord entraîneur"], [5, "19:00", "20:30", P]]],
  ["natation-course", "BEN 2", "Benjamin 2 (6e–4e)", 2013, 2015, 369, 20, 1, [[1, "17:00", "18:30", G], [2, "18:00", "19:00", G], [4, "17:30", "18:30", P]]],
  ["natation-course", "BEN", "Benjamin (6e–4e)", 2013, 2015, 439, 24, 1, [[1, "18:30", "20:00", G], [2, "17:00", "20:00", G, "PP 17h–17h45"], [3, "16:00", "18:00", G], [4, "18:30", "20:30", P], [5, "17:00", "20:00", G, "PP 17h–17h45"]]],
  ["natation-course", "JS1", "Junior / Senior 1", 1990, 2012, 431, 24, 1, [[1, "17:00", "20:00", G, "PP 17h–18h"], [2, "06:30", "08:00", P], [2, "17:00", "20:00", G, "PP 17h–18h"], [3, "17:00", "20:00", G, "PP 17h–18h"], [4, "06:30", "08:00", P], [5, "17:00", "20:00", G, "PP 17h–18h"], [6, "08:00", "09:45", P]]],
  ["natation-course", "JS2", "Junior / Senior 2", 1990, 2012, 381, 24, 1, [[1, "18:30", "20:00", G], [2, "19:15", "21:30", G, "PP 19h15–20h"], [3, "18:30", "20:00", P], [4, "18:00", "20:00", G]]],
  ["natation-course", "MASTER", "Master", 1946, 2001, 431, 30, 1, [[1, "20:30", "21:50", P], [2, "20:00", "21:30", G], [5, "20:30", "21:50", P], [6, "13:00", "15:00", G]]],
  ["natation-loisir", "LOAV A", "Loisir Avenir (CE2–6e)", 2014, 2018, 301, 16, 0, [[6, "09:45", "10:30", P]]],
  ["natation-loisir", "LOAV B", "Loisir Avenir (CE2–6e)", 2014, 2018, 301, 16, 0, [[6, "10:30", "11:15", P]]],
  ["natation-loisir", "LOJE A", "Loisir Jeune (collège–lycée)", 2008, 2015, 243, 20, 0, [[4, "17:00", "18:00", G]]],
  ["natation-loisir", "LOJE B", "Loisir Jeune (collège–lycée)", 2008, 2015, 243, 20, 0, [[5, "19:00", "20:00", P]]],
  ["adultes-debutants", "NAT AD DEB", "Adulte débutant", 1946, 2008, 320, 15, 0, [[6, "08:30", "09:30", P]]],
  ["natation-loisir", "NAT AD A", "Natation adulte 1h15 (25 m)", 1946, 2008, 215, 20, 0, [[1, "20:30", "21:45", P]]],
  ["natation-loisir", "NAT AD B", "Natation adulte 1h15 (25 m)", 1946, 2008, 215, 20, 0, [[2, "06:30", "07:45", P]]],
  ["natation-loisir", "NAT AD C", "Natation adulte 1h15 (50 m)", 1946, 2008, 260, 20, 0, [[3, "20:00", "21:15", G]]],
  ["natation-loisir", "NAT AD D", "Natation adulte 1h (25 m)", 1946, 2008, 210, 20, 0, [[3, "07:45", "08:45", P]]],
  ["natation-loisir", "NAT AD E", "Natation adulte 1h (25 m)", 1946, 2008, 210, 20, 0, [[6, "08:45", "09:45", P]]],
  ["natation-loisir", "NAT AD F", "Natation adulte 1h15 (25 m)", 1946, 2008, 215, 20, 0, [[4, "06:30", "07:45", P]]],
  ["natation-loisir", "NAT AD G", "Natation adulte 1h15 (25 m)", 1946, 2008, 215, 20, 0, [[4, "20:30", "21:45", P]]],
  ["natation-loisir", "NAT AD H", "Natation adulte 1h15 (25 m)", 1946, 2008, 215, 20, 0, [[5, "06:30", "07:45", P]]],
  ["natation-loisir", "NAT AD I", "Natation adulte 1h15 (50 m)", 1946, 2008, 260, 20, 0, [[6, "08:45", "10:00", G]]],
  ["natation-loisir", "NAT AD J", "Natation adulte 1h15 (50 m)", 1946, 2008, 260, 20, 0, [[6, "09:45", "11:00", G]]],
  ["natation-artistique", "NA POU", "Poussins", 2018, 2021, 317, 14, 1, [[3, "15:00", "16:00", P], [6, "09:30", "12:30", P]]],
  ["natation-artistique", "NA PROMO", "Promo Avenirs", 2015, 2018, 332, 14, 1, [[3, "16:00", "17:00", P], [6, "09:30", "12:30", P]]],
  ["natation-artistique", "NA AV", "Avenirs", 2015, 2019, 387, 14, 1, [[1, "18:30", "20:30", P], [3, "15:00", "16:30", P], [6, "16:00", "20:30", P]]],
  ["natation-artistique", "NA JEU", "Jeunes", 2012, 2014, 487, 14, 1, [[2, "18:30", "20:30", P], [3, "16:30", "18:00", G], [6, "16:00", "20:30", P]]],
  ["natation-artistique", "NA JUN", "Juniors", 2008, 2011, 481, 14, 1, [[2, "18:30", "20:30", P], [3, "16:30", "18:00", G], [6, "16:00", "20:30", P]]],
  ["natation-artistique", "NA SEN", "Senior (18 ans et +)", 1946, 2008, 386, 14, 1, [[6, "16:00", "20:30", P]]],
  ["natation-artistique", "NA MAS", "Master (25 ans et +)", 1946, 2001, 386, 14, 1, [[5, "19:30", "21:30", P]]],
  ["natation-artistique", "NA LOI E", "Loisir enfant", 2010, 2018, 301, 14, 0, [[6, "11:00", "12:30", G]]],
  ["natation-artistique", "NA LOI A", "Loisir adulte", 1946, 2008, 300, 14, 0, [[6, "11:00", "12:30", G]]],
  ["aquaform", "AQ TO A", "Aquatonic", 1946, 2008, 300, 18, 0, [[1, "19:15", "20:00", A]]],
  ["aquaform", "AQ TO B", "Aquatonic", 1946, 2008, 300, 18, 0, [[2, "20:00", "20:45", A]]],
  ["aquaform", "AQ TR A", "Aqua-training", 1946, 2008, 300, 18, 0, [[1, "20:00", "20:45", A]]],
  ["aquaform", "AQ TR B", "Aqua-training", 1946, 2008, 300, 18, 0, [[2, "20:45", "21:30", A]]],
  ["aquaform", "AQ TR C", "Aqua-training", 1946, 2008, 300, 18, 0, [[5, "20:00", "20:45", A]]],
  ["aquaform", "AQ HYROX", "Aqua Hyrox", 1946, 2008, 320, 18, 0, [[6, "07:45", "08:45", P]]],
  ["water-polo", "WP MASTER", "Water-polo Master", 1946, 2008, 331, 22, 0, [[2, "20:30", "21:50", P], [6, "11:00", "12:30", G]]],
];

/**
 * Importe le planning 2026-2027 : crée chaque groupe (par code) avec ses créneaux, sans toucher à un groupe déjà présent ;
 * les groupes d'exemple (et ceux repris de Comiti) sont désactivés, ceux qui ont des inscriptions restent en base.
 */
export function importerPlanning2027() {
  let crees = 0;
  db.exec("BEGIN");
  try {
    const ins = db.prepare("INSERT INTO groupes (activite, nom, creneau, lieu, annee_min, annee_max, places, tarif, test_requis, source, code, saison, ordre) VALUES (?, ?, '', NULL, ?, ?, ?, ?, ?, 'club', ?, 2027, ?)");
    const cr = db.prepare("INSERT INTO creneaux (groupe_id, jour, debut, fin, bassin, note) VALUES (?, ?, ?, ?, ?, ?)");
    PLANNING_2027.forEach(([act, code, nom, amin, amax, tarif, places, test, cs], i) => {
      if (db.prepare("SELECT 1 FROM groupes WHERE code = ? AND saison = 2027").get(code)) return;
      const id = ins.run(act, `${code} · ${nom}`, amin, amax, places, tarif * 100, test, code, i).lastInsertRowid;
      for (const [j, d, f, b, n] of cs) cr.run(id, j, d, f, b, n ?? null);
      majTexte(id); crees++;
    });
    if (crees) db.prepare("UPDATE groupes SET actif = 0 WHERE source IN ('exemple', 'comiti')").run();
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  return crees;
}
