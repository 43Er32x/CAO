/** Boutique du club : produits, commandes (retrait à la permanence), paiement (démo par défaut, comme les inscriptions). */
import { randomBytes } from "node:crypto";
import { db } from "./db.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS produits (
  id INTEGER PRIMARY KEY, nom TEXT NOT NULL, description TEXT, categorie TEXT NOT NULL, prix INTEGER NOT NULL,
  visuel TEXT, tailles TEXT, stock INTEGER, actif INTEGER NOT NULL DEFAULT 1, source TEXT NOT NULL DEFAULT 'club',
  ref_comiti TEXT UNIQUE, ordre INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS commandes (
  id INTEGER PRIMARY KEY, reference TEXT NOT NULL UNIQUE, compte_id INTEGER NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
  statut TEXT NOT NULL, total INTEGER NOT NULL, paiement TEXT, note TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')), paye_le TEXT
);
CREATE TABLE IF NOT EXISTS lignes_commande (
  id INTEGER PRIMARY KEY, commande_id INTEGER NOT NULL REFERENCES commandes(id) ON DELETE CASCADE,
  produit_id INTEGER NOT NULL, nom TEXT NOT NULL, taille TEXT, quantite INTEGER NOT NULL, prix INTEGER NOT NULL
);
`);

export const STATUTS_COMMANDE = { a_payer: "À régler", payee: "Payée · en préparation", prete: "Prête : à retirer à la permanence", retiree: "Retirée", annulee: "Annulée" };
export const CATEGORIES = { equipement: "Équipement", textile: "Textile", accessoire: "Accessoires" };

/** Articles d'exemple (le club les remplace dans sa console) : prix indicatifs, en centimes. */
const EXEMPLES = [
  ["Bonnet silicone CAO", "Bonnet en silicone noir, logo du club. Obligatoire en compétition.", "equipement", 1200, "bonnet", null, 1],
  ["Maillot d'entraînement CAO", "Maillot résistant au chlore, aux couleurs du club.", "equipement", 3500, "maillot", '["6 ans","8 ans","10 ans","12 ans","14 ans","XS","S","M","L","XL"]', 2],
  ["Sweat à capuche CAO", "Sweat noir brodé CAO Natation, pour le bord du bassin et les déplacements.", "textile", 3800, "sweat", '["6 ans","8 ans","10 ans","12 ans","14 ans","XS","S","M","L","XL","XXL"]', 3],
  ["Tee-shirt du club", "Tee-shirt technique, porté par les nageurs et les officiels en compétition.", "textile", 1500, "teeshirt", '["6 ans","8 ans","10 ans","12 ans","14 ans","XS","S","M","L","XL","XXL"]', 4],
  ["Sac filet", "Sac filet pour palmes, plaquettes et pull-buoy.", "accessoire", 1000, "sac", null, 5],
  ["Serviette microfibre CAO", "Grande serviette microfibre, séchage rapide.", "accessoire", 2000, "serviette", null, 6],
];
if (!db.prepare("SELECT 1 FROM produits LIMIT 1").get()) {
  const ins = db.prepare("INSERT INTO produits (nom, description, categorie, prix, visuel, tailles, ordre, source) VALUES (?, ?, ?, ?, ?, ?, ?, 'exemple')");
  for (const p of EXEMPLES) ins.run(...p);
}

export const euros = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export const reference = () => `CMD-${new Date().getFullYear().toString().slice(2)}-${randomBytes(3).toString("hex").toUpperCase()}`;

/** Crée une commande à partir d'un panier [{id, taille, quantite}] : prix et disponibilités recalculés côté serveur. */
export function creerCommande(compteId, panier) {
  const lignes = [];
  for (const l of Array.isArray(panier) ? panier.slice(0, 30) : []) {
    const p = db.prepare("SELECT * FROM produits WHERE id = ? AND actif = 1").get(Number(l.id));
    const q = Math.min(10, Math.max(1, Math.floor(Number(l.quantite) || 1)));
    if (!p) continue;
    const tailles = p.tailles ? JSON.parse(p.tailles) : null;
    const taille = tailles ? (tailles.includes(l.taille) ? l.taille : null) : null;
    if (tailles && !taille) throw new Error(`Choisis une taille pour « ${p.nom} ».`);
    if (p.stock !== null && p.stock < q) throw new Error(`Plus assez de stock pour « ${p.nom} ».`);
    lignes.push({ p, q, taille });
  }
  if (!lignes.length) throw new Error("Ton panier est vide.");
  const total = lignes.reduce((s, l) => s + l.p.prix * l.q, 0);
  const ref = reference();
  db.exec("BEGIN");
  try {
    const c = db.prepare("INSERT INTO commandes (reference, compte_id, statut, total) VALUES (?, ?, 'a_payer', ?)").run(ref, compteId, total);
    const ins = db.prepare("INSERT INTO lignes_commande (commande_id, produit_id, nom, taille, quantite, prix) VALUES (?, ?, ?, ?, ?, ?)");
    for (const l of lignes) {
      ins.run(c.lastInsertRowid, l.p.id, l.p.nom, l.taille, l.q, l.p.prix);
      if (l.p.stock !== null) db.prepare("UPDATE produits SET stock = stock - ? WHERE id = ?").run(l.q, l.p.id);
    }
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  return ref;
}

/** Annulation : remet le stock. */
export function annulerCommande(id) {
  const c = db.prepare("SELECT * FROM commandes WHERE id = ?").get(id);
  if (!c || c.statut === "annulee") return;
  for (const l of db.prepare("SELECT * FROM lignes_commande WHERE commande_id = ?").all(id)) db.prepare("UPDATE produits SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL").run(l.quantite, l.produit_id);
  db.prepare("UPDATE commandes SET statut = 'annulee' WHERE id = ?").run(id);
}

/** Articles de la section natation publiés sur la boutique Comiti (les autres sections du CAO sont ignorées). */
export async function importerBoutiqueComiti() {
  const r = await fetch("https://cao.comiti-sport.fr/activites/shop", { headers: { "user-agent": "CAO-Natation-2027/1.0" }, signal: AbortSignal.timeout(30_000) });
  const html = await r.text();
  const blocs = html.split(/href="\/activites\/shop\/(\d+)"/);
  let n = 0, autres = 0;
  const vus = new Set();
  for (let i = 1; i < blocs.length; i += 2) {
    const id = blocs[i];
    if (vus.has(id)) continue;
    vus.add(id);
    const t = (blocs[i - 1].slice(-4000) + blocs[i + 1].slice(0, 4000)).replace(/<[^>]+>/g, " | ").replace(/\s+/g, " ");
    const section = /Section : (Section [^|]+)/.exec(t)?.[1]?.trim() ?? "";
    if (!/natation/i.test(section)) { autres++; continue; }
    const nom = /Neuf \| ([^|]+) \| ([\d.,]+)€/.exec(t);
    if (!nom) continue;
    const img = new RegExp(`/uploads/offer/${id}/[^"']+`).exec(html)?.[0];
    db.prepare(`INSERT INTO produits (nom, categorie, prix, visuel, source, ref_comiti) VALUES (?, 'textile', ?, ?, 'comiti', ?)
      ON CONFLICT(ref_comiti) DO UPDATE SET nom = excluded.nom, prix = excluded.prix, visuel = excluded.visuel`).run(nom[1].trim(), Math.round(Number(nom[2].replace(",", ".")) * 100), img ? "https://cao.comiti-sport.fr" + img : null, id);
    n++;
  }
  return { natation: n, autres };
}
