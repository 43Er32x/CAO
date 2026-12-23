/**
 * Inscriptions au club, sans Comiti : groupes, membres de la famille, dossier (santé, autorisations), paiement, liste
 * d'attente, console du club. Mode démonstration par défaut (CAO_INSCRIPTIONS=demo) : aucun paiement réel.
 */
import { randomBytes } from "node:crypto";
import { db } from "./db.mjs";

export const MODE_DEMO = (process.env.CAO_INSCRIPTIONS ?? "demo") !== "reel";

db.exec(`
CREATE TABLE IF NOT EXISTS groupes (
  id INTEGER PRIMARY KEY, activite TEXT NOT NULL, nom TEXT NOT NULL, creneau TEXT NOT NULL, lieu TEXT,
  annee_min INTEGER, annee_max INTEGER, places INTEGER NOT NULL DEFAULT 0, tarif INTEGER NOT NULL,
  test_requis INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'club', ref_comiti TEXT UNIQUE, actif INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS membres (
  id INTEGER PRIMARY KEY, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
  prenom TEXT NOT NULL, nom TEXT NOT NULL, naissance TEXT NOT NULL, sexe TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inscriptions (
  id INTEGER PRIMARY KEY, reference TEXT NOT NULL UNIQUE, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
  membre_id INTEGER NOT NULL REFERENCES membres(id) ON DELETE CASCADE, groupe_id INTEGER NOT NULL REFERENCES groupes(id),
  saison INTEGER NOT NULL, statut TEXT NOT NULL, montant INTEGER NOT NULL, certificat_requis INTEGER NOT NULL DEFAULT 0,
  droit_image INTEGER NOT NULL DEFAULT 0, autorisation_parentale INTEGER, contact_urgence TEXT, paiement TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), paye_le TEXT, note_club TEXT,
  UNIQUE (membre_id, groupe_id, saison)
);
`);
try { db.exec("ALTER TABLE comptes ADD COLUMN role TEXT NOT NULL DEFAULT 'membre'"); } catch {}
try { db.exec("ALTER TABLE membres ADD COLUMN licence TEXT"); } catch {}
/** « en 2015 » (année seule) ou « le 30/12/2002 » (date complète, anciens profils) */
export const naissanceFr = (n) => (/^\d{4}$/.test(String(n)) ? `en ${n}` : `le ${new Date(n).toLocaleDateString("fr-FR")}`);

export const STATUTS = {
  test: "Test de niveau à passer",
  attente: "Liste d'attente",
  a_payer: "En attente de paiement",
  payee: "Inscription validée",
  annulee: "Annulée",
};

/** Groupes d'exemple (le club les remplace dans sa console) ; tarifs en centimes. */
const EXEMPLES = [
  ["jardin-aquatique", "Jardin aquatique · petits (PS–MS)", "Mercredi 10h00 – 10h30", "Bassin d'apprentissage", 2021, 2023, 15, 19000, 0],
  ["jardin-aquatique", "Jardin aquatique · grands (GS–CE1)", "Samedi 9h00 – 9h45", "Bassin d'apprentissage", 2018, 2020, 15, 21000, 0],
  ["ecole-de-natation", "Initiation Jaune 1", "Mercredi 14h00 – 15h00", "Bassin 25 m", 2016, 2018, 16, 23000, 1],
  ["ecole-de-natation", "Initiation Jaune 2", "Samedi 10h00 – 11h00", "Bassin 25 m", 2015, 2017, 16, 23000, 1],
  ["natation-course", "Avenirs & Benjamins", "Lundi, mercredi, vendredi 18h00 – 19h30", "Bassin 50 m", 2012, 2016, 24, 32000, 1],
  ["natation-artistique", "Loisir & Poussines", "Mercredi 16h00 – 17h30", "Grand bassin", 2014, 2018, 14, 27000, 1],
  ["natation-loisir", "Loisir adultes perfectionnement", "Jeudi 20h30 – 21h30", "Bassin 50 m", 1946, 2008, 20, 21000, 0],
  ["aquaform", "Aquatonic", "Lundi 19h00 – 19h45", "Bassin d'apprentissage", 1946, 2008, 18, 20000, 0],
  ["water-polo", "Water-polo adultes", "Mardi 21h00 – 22h30 et samedi", "Piscine intérieure", 1956, 2008, 22, 22000, 0],
];
if (!db.prepare("SELECT 1 FROM groupes LIMIT 1").get()) {
  const ins = db.prepare("INSERT INTO groupes (activite, nom, creneau, lieu, annee_min, annee_max, places, tarif, test_requis, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'exemple')");
  for (const g of EXEMPLES) ins.run(...g);
}

/** Groupes réels publiés sur Comiti : ajoutés ou mis à jour (places, tarif, créneau). */
export function importerComiti(groupes) {
  const ACT = (nom) => /débutant/i.test(nom) && /adulte/i.test(nom) ? "adultes-debutants" : /aqua/i.test(nom) ? "aquaform" : /polo/i.test(nom) ? "water-polo" : /artisti|synchro/i.test(nom) ? "natation-artistique" : /jardin|JA\b/i.test(nom) ? "jardin-aquatique" : /ENF|jaune|initiation/i.test(nom) ? "ecole-de-natation" : /compet|course|avenir|benjamin/i.test(nom) ? "natation-course" : "natation-loisir";
  const st = db.prepare(`INSERT INTO groupes (activite, nom, creneau, lieu, annee_min, annee_max, places, tarif, test_requis, source, ref_comiti)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'comiti', ?)
    ON CONFLICT(ref_comiti) DO UPDATE SET nom = excluded.nom, creneau = excluded.creneau, lieu = excluded.lieu, places = excluded.places, tarif = excluded.tarif`);
  for (const g of groupes) {
    if (!g.tarif) continue;
    st.run(ACT(g.nom), g.nom.replace(/^NAT [A-Z]+ \w+ [A-Z]? ?- /, ""), `${g.jour ?? ""} ${g.horaire ?? ""}`.trim(), g.lieu, g.naissance?.[0] ?? (/adulte/i.test(g.nom) ? 1946 : null), g.naissance?.[1] ?? (/adulte/i.test(g.nom) ? 2008 : null), g.attente ? 0 : g.places, Math.round(g.tarif * 100), g.id);
  }
}

export const placesPrises = (groupeId, saison) => db.prepare("SELECT COUNT(*) n FROM inscriptions WHERE groupe_id = ? AND saison = ? AND statut IN ('a_payer', 'payee', 'test')").get(groupeId, saison).n;
export const nouvelleReference = () => `CAO-${new Date().getFullYear().toString().slice(2)}-${randomBytes(3).toString("hex").toUpperCase()}`;
export const euros = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
/** Âge : avec la seule année de naissance (cas courant), âge atteint dans l'année, comme les catégories FFN */
export const ageAu = (naissance, date = new Date()) => { if (/^\d{4}$/.test(String(naissance))) return date.getFullYear() - Number(naissance); const n = new Date(naissance); let a = date.getFullYear() - n.getFullYear(); if (date < new Date(date.getFullYear(), n.getMonth(), n.getDate())) a--; return a; };

/**
 * Réduction famille recalculée après une annulation : une inscription encore à payer garde ses -10 % seulement
 * si un autre membre du compte a une inscription payée ou à payer la même saison.
 */
export function recalculerRemises(compteId, saison) {
  const lignes = db.prepare(`SELECT i.id, i.membre_id, i.montant, g.tarif FROM inscriptions i JOIN groupes g ON g.id = i.groupe_id
    WHERE i.compte_id = ? AND i.saison = ? AND i.statut = 'a_payer'`).all(compteId, saison);
  for (const l of lignes) {
    const autres = db.prepare("SELECT COUNT(DISTINCT membre_id) n FROM inscriptions WHERE compte_id = ? AND saison = ? AND membre_id <> ? AND statut IN ('a_payer', 'payee')").get(compteId, saison, l.membre_id).n;
    const montant = Math.round(l.tarif * (autres >= 1 ? 0.9 : 1));
    if (montant !== l.montant) db.prepare("UPDATE inscriptions SET montant = ? WHERE id = ?").run(montant, l.id);
  }
}
