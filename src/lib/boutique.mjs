/** Boutique du club : produits, commandes (retrait à la permanence), paiement (démo par défaut, comme les inscriptions). */
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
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

export const STATUTS_COMMANDE = { a_payer: "À régler", payee: "Payée · en attente de stock", prete: "Prête : à retirer à la permanence", retiree: "Retirée", annulee: "Annulée" };

// ——— Stock ———
// Stock physique par article et par taille (taille '' = taille unique) ; un article non suivi est illimité.
// Disponible à la commande = physique − réservé (commandes à régler, payées ou prêtes). Le physique ne baisse qu'à la remise (scan du QR code).
db.exec(`
CREATE TABLE IF NOT EXISTS stocks (produit_id INTEGER NOT NULL, taille TEXT NOT NULL DEFAULT '', quantite INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (produit_id, taille));
CREATE TABLE IF NOT EXISTS mouvements_stock (id INTEGER PRIMARY KEY, produit_id INTEGER NOT NULL, taille TEXT NOT NULL DEFAULT '', delta INTEGER NOT NULL, motif TEXT, commande_id INTEGER, compte_id INTEGER, cree_le TEXT NOT NULL DEFAULT (datetime('now')));
`);
for (const sql of ["ALTER TABLE produits ADD COLUMN precommande INTEGER NOT NULL DEFAULT 0", "ALTER TABLE lignes_commande ADD COLUMN precommande INTEGER NOT NULL DEFAULT 0", "ALTER TABLE produits ADD COLUMN photos TEXT", "ALTER TABLE produits ADD COLUMN photos_couleurs TEXT", "ALTER TABLE produits ADD COLUMN publie_le INTEGER", "ALTER TABLE comptes ADD COLUMN boutique_vu INTEGER NOT NULL DEFAULT 0", "ALTER TABLE commandes ADD COLUMN code_retrait TEXT", "ALTER TABLE commandes ADD COLUMN dispo_le TEXT", "ALTER TABLE produits ADD COLUMN suivi_stock INTEGER NOT NULL DEFAULT 0", "ALTER TABLE commandes ADD COLUMN jeton TEXT", "ALTER TABLE commandes ADD COLUMN retire_le TEXT", "ALTER TABLE commandes ADD COLUMN retire_par INTEGER", "ALTER TABLE mouvements_stock ADD COLUMN article TEXT", "ALTER TABLE mouvements_stock ADD COLUMN auteur TEXT"]) { try { db.exec(sql); } catch {} }
{
  // Reprise de l'ancien stock (une colonne par article, décrémentée à la commande) : physique = ancien stock + commandes en cours
  db.exec("CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT)");
  if (!db.prepare("SELECT 1 FROM reglages WHERE cle = 'stock_v2'").get()) {
    for (const p of db.prepare("SELECT id, stock FROM produits WHERE stock IS NOT NULL").all()) {
      const enCours = db.prepare("SELECT COALESCE(SUM(l.quantite), 0) q FROM lignes_commande l JOIN commandes c ON c.id = l.commande_id WHERE l.produit_id = ? AND c.statut IN ('a_payer','payee','prete')").get(p.id).q;
      db.prepare("UPDATE produits SET suivi_stock = 1 WHERE id = ?").run(p.id);
      db.prepare("INSERT OR REPLACE INTO stocks (produit_id, taille, quantite) VALUES (?, '', ?)").run(p.id, p.stock + enCours);
    }
    db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('stock_v2', datetime('now'))").run();
  }
}
const ct = (t) => t ?? "";
// Un article se décline en tailles ou en couleurs (même colonne « tailles ») : des noms tous connus ci-dessous = des couleurs
export const COULEURS = {
  noir: { fond: "#06080c", encre: "#d4ff1e", en: "Black" }, blanc: { fond: "#ffffff", encre: "#06080c", en: "White" }, bleu: { fond: "#1557e0", encre: "#ffffff", en: "Blue" },
  rose: { fond: "#ff5fa8", encre: "#06080c", en: "Pink" }, jaune: { fond: "#ffd91a", encre: "#06080c", en: "Yellow" }, orange: { fond: "#ff7a1a", encre: "#06080c", en: "Orange" },
  rouge: { fond: "#e0202f", encre: "#ffffff", en: "Red" }, vert: { fond: "#17a34a", encre: "#ffffff", en: "Green" }, violet: { fond: "#7c3aed", encre: "#ffffff", en: "Purple" }, gris: { fond: "#8a94a6", encre: "#06080c", en: "Grey" },
};
export const couleurDe = (t) => { const k = String(t ?? "").trim().toLowerCase(); return Object.hasOwn(COULEURS, k) ? COULEURS[k] : null; };
/** « couleur » ou « taille » : le mot juste pour une variante (nom seul) ou un article (sa liste) */
export const motVariante = (v) => { const l = Array.isArray(v) ? v : [v]; return l.length && l.every((x) => couleurDe(x)) ? "couleur" : "taille"; };
// Journal des mouvements : qui (prénom + e-mail figés au moment du mouvement) et quel article (nom figé), pour qu'il survive à la suppression d'un compte ou d'un article
const auteurDe = (compteId) => { const c = compteId ? db.prepare("SELECT prenom, email FROM comptes WHERE id = ?").get(compteId) : null; return c ? `${c.prenom} <${c.email}>` : null; };
const nomArticle = (pid) => db.prepare("SELECT nom FROM produits WHERE id = ?").get(pid)?.nom ?? null;
const tracer = (pid, taille, delta, motif, compteId, commandeId = null) =>
  db.prepare("INSERT INTO mouvements_stock (produit_id, taille, delta, motif, commande_id, compte_id, article, auteur) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(pid, ct(taille), delta, motif, commandeId, compteId ?? null, nomArticle(pid), auteurDe(compteId));
db.exec(`UPDATE mouvements_stock SET article = (SELECT nom FROM produits p WHERE p.id = mouvements_stock.produit_id) WHERE article IS NULL;
UPDATE mouvements_stock SET auteur = (SELECT prenom || ' <' || email || '>' FROM comptes c WHERE c.id = mouvements_stock.compte_id) WHERE auteur IS NULL AND compte_id IS NOT NULL;`);
/** Suppression d'un article jamais commandé : le stock restant sort en mouvement « article supprimé », le journal est conservé */
export function supprimerStock(pid, compteId) {
  for (const s of db.prepare("SELECT taille, quantite FROM stocks WHERE produit_id = ? AND quantite <> 0").all(pid)) tracer(pid, s.taille, -s.quantite, "article supprimé", compteId);
  db.prepare("DELETE FROM stocks WHERE produit_id = ?").run(pid);
}
/** Point rouge « nouveauté boutique » : date (ms) du dernier article mis en vente, et dernière visite de la boutique par le compte */
export const derniereNouveaute = () => db.prepare("SELECT COALESCE(MAX(publie_le), 0) m FROM produits WHERE actif = 1").get().m;
export const boutiqueVu = (compteId) => db.prepare("SELECT boutique_vu FROM comptes WHERE id = ?").get(compteId)?.boutique_vu ?? 0;
export const marquerBoutiqueVue = (compteId, t = Date.now()) => db.prepare("UPDATE comptes SET boutique_vu = MAX(boutique_vu, ?) WHERE id = ?").run(Math.floor(Number(t) || 0), compteId);
export const physique = (pid, taille) => db.prepare("SELECT quantite FROM stocks WHERE produit_id = ? AND taille = ?").get(pid, ct(taille))?.quantite ?? 0;
const reserveDe = (pid, taille, statuts = ['a_payer', 'payee', 'prete']) => db.prepare(`SELECT COALESCE(SUM(l.quantite), 0) q FROM lignes_commande l JOIN commandes c ON c.id = l.commande_id
  WHERE l.produit_id = ? AND COALESCE(l.taille, '') = ? AND c.statut IN (${statuts.map(() => "?").join(",")})`).get(pid, ct(taille), ...statuts).q;
/** Vente en précommande : option activée et plus rien de disponible. Tant qu'il reste du stock, c'est une vente normale. */
export const enPrecommande = (p, taille) => !!p.precommande && physique(p.id, taille) - reserveDe(p.id, taille) <= 0;
/** Disponible à la commande (Infinity si l'article n'est pas suivi, ou en précommande : la remise attend alors l'arrivée du stock) */
export function disponible(p, taille) {
  if (!p.suivi_stock || enPrecommande(p, taille)) return Infinity;
  return Math.max(0, physique(p.id, taille) - reserveDe(p.id, taille));
}
/** État du stock d'un article : une ligne par taille { taille, physique, reserve, dispo } */
export function etatStock(p) {
  const tailles = p.tailles ? JSON.parse(p.tailles) : [""];
  return tailles.map((t) => { const ph = physique(p.id, t), re = reserveDe(p.id, t); return { taille: t, physique: ph, reserve: re, dispo: Math.max(0, ph - re) }; });
}
/** Fixe le stock physique (inventaire, réassort) en traçant le mouvement */
export function fixerStock(pid, taille, quantite, compteId, motif = "inventaire") {
  if (!compteId) throw new Error("Mouvement de stock sans auteur.");
  const q = Math.max(0, Math.floor(Number(quantite) || 0)), avant = physique(pid, taille);
  if (q === avant) return 0;
  db.prepare("INSERT INTO stocks (produit_id, taille, quantite) VALUES (?, ?, ?) ON CONFLICT(produit_id, taille) DO UPDATE SET quantite = excluded.quantite").run(pid, ct(taille), q);
  tracer(pid, taille, q - avant, motif, compteId);
  return q - avant;
}
/** Une commande payée peut-elle être remise ? (stock physique non promis à des commandes déjà prêtes) */
export function remettable(cid) {
  for (const l of db.prepare("SELECT l.*, p.suivi_stock FROM lignes_commande l JOIN produits p ON p.id = l.produit_id WHERE l.commande_id = ?").all(cid)) {
    if (!l.suivi_stock) continue;
    if (physique(l.produit_id, l.taille) - reserveDe(l.produit_id, l.taille, ["prete"]) < l.quantite) return false;
  }
  return true;
}
/** La commande contient-elle un article précommandé (pas en stock au moment de la commande) ? */
export const aPrecommande = (cid) => !!db.prepare("SELECT 1 FROM lignes_commande WHERE commande_id = ? AND precommande = 1").get(cid);
/** Passe en « prête » les commandes payées dont le stock est là (ordre de paiement). Renvoie les ids passés en prête. */
export function allouer() {
  const prets = [];
  for (const { id } of db.prepare("SELECT id FROM commandes WHERE statut = 'payee' ORDER BY paye_le, id").all()) {
    if (remettable(id)) { db.prepare("UPDATE commandes SET statut = 'prete' WHERE id = ? AND statut = 'payee'").run(id); prets.push(id); }
  }
  return prets;
}
/** Précommandes pas encore réglées dont le stock vient d'arriver, une seule fois chacune : le stock va d'abord aux commandes payées, puis aux non réglées par ordre d'arrivée. */
export function arriveesNonReglees() {
  const ids = [];
  for (const c of db.prepare("SELECT id FROM commandes WHERE statut = 'a_payer' AND dispo_le IS NULL ORDER BY id").all()) {
    if (!aPrecommande(c.id)) continue;
    const la = db.prepare("SELECT l.produit_id, l.taille, SUM(l.quantite) q FROM lignes_commande l JOIN produits p ON p.id = l.produit_id WHERE l.commande_id = ? AND p.suivi_stock = 1 GROUP BY l.produit_id, l.taille").all(c.id).every((l) => {
      const avant = db.prepare("SELECT COALESCE(SUM(x.quantite), 0) q FROM lignes_commande x JOIN commandes k ON k.id = x.commande_id WHERE x.produit_id = ? AND COALESCE(x.taille, '') = ? AND k.statut = 'a_payer' AND k.id < ?").get(l.produit_id, ct(l.taille), c.id).q;
      return physique(l.produit_id, l.taille) - reserveDe(l.produit_id, l.taille, ["payee", "prete"]) - avant >= l.q;
    });
    if (la && db.prepare("UPDATE commandes SET dispo_le = datetime('now') WHERE id = ? AND dispo_le IS NULL AND statut = 'a_payer'").run(c.id).changes) ids.push(c.id);
  }
  return ids;
}
/** Jeton secret du QR code de retrait */
export function jetonRetrait(c) {
  if (c.jeton) return c.jeton;
  const j = randomBytes(12).toString("base64url");
  db.prepare("UPDATE commandes SET jeton = ? WHERE id = ? AND jeton IS NULL").run(j, c.id);
  return db.prepare("SELECT jeton FROM commandes WHERE id = ?").get(c.id).jeton;
}
/** Code de retrait à 6 chiffres (alternative au QR code), unique parmi les commandes en cours */
export function codeRetrait(c) {
  if (c.code_retrait) return c.code_retrait;
  for (let k = 0; k < 50; k++) {
    const code = String(randomBytes(4).readUInt32BE(0) % 1000000).padStart(6, "0");
    if (db.prepare("SELECT 1 FROM commandes WHERE code_retrait = ? AND statut IN ('a_payer','payee','prete')").get(code)) continue;
    db.prepare("UPDATE commandes SET code_retrait = ? WHERE id = ? AND code_retrait IS NULL").run(code, c.id);
    break;
  }
  return db.prepare("SELECT code_retrait FROM commandes WHERE id = ?").get(c.id).code_retrait;
}
/** Commande en cours correspondant à un code de retrait */
export const commandeParCode = (code) => db.prepare("SELECT * FROM commandes WHERE code_retrait = ? AND statut IN ('a_payer','payee','prete','retiree') ORDER BY CASE WHEN statut = 'retiree' THEN 1 ELSE 0 END, id DESC LIMIT 1").get(String(code ?? "").replace(/\D/g, "")) ?? null;
/** Remise au comptoir (scan du QR) : retire le stock physique et clôt la commande. encaisser = règlement fait sur place. */
export function remettre(id, compteId, { encaisser = false } = {}) {
  if (!compteId) throw new Error("Remise sans auteur.");
  const c = db.prepare("SELECT * FROM commandes WHERE id = ?").get(id);
  if (!c) throw new Error("Commande introuvable.");
  if (c.statut === "retiree") throw new Error("Commande déjà remise.");
  if (c.statut === "annulee") throw new Error("Commande annulée.");
  if (c.statut === "a_payer" && !encaisser) throw new Error("Commande pas encore réglée.");
  if ((c.statut === "payee" || aPrecommande(c.id)) && c.statut !== "prete" && !remettable(c.id)) throw new Error("Stock insuffisant pour remettre cette commande.");
  db.exec("BEGIN");
  try {
    for (const l of db.prepare("SELECT l.*, p.suivi_stock FROM lignes_commande l JOIN produits p ON p.id = l.produit_id WHERE l.commande_id = ?").all(id)) {
      if (!l.suivi_stock) continue;
      db.prepare("INSERT INTO stocks (produit_id, taille, quantite) VALUES (?, ?, 0) ON CONFLICT DO NOTHING").run(l.produit_id, ct(l.taille));
      const avant = physique(l.produit_id, l.taille);
      db.prepare("UPDATE stocks SET quantite = MAX(0, quantite - ?) WHERE produit_id = ? AND taille = ?").run(l.quantite, l.produit_id, ct(l.taille));
      tracer(l.produit_id, l.taille, physique(l.produit_id, l.taille) - avant, "retrait (QR code)", compteId, id);
    }
    db.prepare(`UPDATE commandes SET statut = 'retiree', retire_le = datetime('now'), retire_par = ?, paye_le = COALESCE(paye_le, datetime('now')),
      paiement = CASE WHEN statut = 'a_payer' THEN 'réglé au retrait' ELSE paiement END WHERE id = ?`).run(compteId, id);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  return db.prepare("SELECT * FROM commandes WHERE id = ?").get(id);
}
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
export const MAX_COMMANDES_A_PAYER = 2;
export function creerCommande(compteId, panier) {
  // Limite les réservations non payées (chaque commande à payer bloque du stock pendant 7 jours)
  if (db.prepare("SELECT COUNT(*) n FROM commandes WHERE compte_id = ? AND statut = 'a_payer'").get(compteId).n >= MAX_COMMANDES_A_PAYER)
    throw new Error(`Tu as déjà ${MAX_COMMANDES_A_PAYER} commandes en attente de paiement : règle-les ou annule-les avant d'en passer une nouvelle.`);
  const lignes = [], demande = new Map();
  for (const l of Array.isArray(panier) ? panier.slice(0, 30) : []) {
    const p = db.prepare("SELECT * FROM produits WHERE id = ? AND actif = 1").get(Number(l.id));
    const q = Math.min(10, Math.max(1, Math.floor(Number(l.quantite) || 1)));
    if (!p) continue;
    const tailles = p.tailles ? JSON.parse(p.tailles) : null;
    const taille = tailles ? (tailles.includes(l.taille) ? l.taille : null) : null;
    if (tailles && !taille) throw new Error(`Choisis une ${motVariante(tailles)} pour « ${p.nom} ».`);
    const k = `${p.id}|${taille ?? ""}`; demande.set(k, (demande.get(k) ?? 0) + q);
    const dispo = disponible(p, taille);
    if (dispo < demande.get(k)) throw new Error(dispo > 0 ? `Plus que ${dispo} « ${p.nom}${taille ? ` (${taille})` : ""} » disponible${dispo > 1 ? "s" : ""}.` : `« ${p.nom}${taille ? ` (${taille})` : ""} » est épuisé.`);
    const pre = enPrecommande(p, taille) ? 1 : 0;
    lignes.push({ p, q, taille, pre });
  }
  if (!lignes.length) throw new Error("Ton panier est vide.");
  const total = lignes.reduce((s, l) => s + l.p.prix * l.q, 0);
  const ref = reference();
  db.exec("BEGIN");
  try {
    const c = db.prepare("INSERT INTO commandes (reference, compte_id, statut, total) VALUES (?, ?, 'a_payer', ?)").run(ref, compteId, total);
    const ins = db.prepare("INSERT INTO lignes_commande (commande_id, produit_id, nom, taille, quantite, prix, precommande) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const l of lignes) {
      ins.run(c.lastInsertRowid, l.p.id, l.p.nom, l.taille, l.q, l.p.prix, l.pre);
    }
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  return ref;
}

/** Annulation : la réservation est libérée (le stock physique n'avait pas bougé). Une commande déjà remise ne s'annule pas. */
export function annulerCommande(id) {
  const c = db.prepare("SELECT * FROM commandes WHERE id = ?").get(id);
  if (!c || c.statut === "annulee" || c.statut === "retiree") return false;
  db.prepare("UPDATE commandes SET statut = 'annulee' WHERE id = ?").run(id);
  return true;
}
/** Paiement reçu (carte ou console) : la commande passe en payée, puis en prête si le stock est là. Renvoie l'événement à notifier. */
export function marquerPayee(id, paiement) {
  db.prepare("UPDATE commandes SET statut = 'payee', paiement = COALESCE(?, paiement), paye_le = COALESCE(paye_le, datetime('now')) WHERE id = ? AND statut = 'a_payer'").run(paiement ?? null, id);
  const prets = allouer();
  return { evt: prets.includes(Number(id)) ? "payee_prete" : "payee", autres: prets.filter((x) => x !== Number(id)) };
}

// ——— Photos des articles : uniquement des fichiers envoyés depuis la console, jamais une adresse externe ———
export const DOSSIER_PRODUITS = join(dirname(process.env.CAO_DB ?? "/srv/cao/data/cao.db"), "produits");
export const imageProduitValide = (n) => /^[0-9a-f]{24}\.webp$/.test(n);
export const IMAGE_MAX_MO = 8, PHOTOS_MAX = 6;
/** Photos d'un article (la première est la couverture) ; vide : le dessin « visuel » est affiché */
export const photosDe = (p) => { try { return JSON.parse(p?.photos || "[]").filter((u) => imageProduitValide(String(u).replace("/boutique/image/", ""))); } catch { return []; } };
/** Vérifie et réencode une photo envoyée (JPEG, PNG, WebP), sans ses métadonnées */
async function preparerImage(fichier) {
  if (fichier.size > IMAGE_MAX_MO * 1024 * 1024) throw new Error(`Photo trop lourde (${IMAGE_MAX_MO} Mo maximum).`);
  const sharp = (await import("sharp")).default, illisible = "Ce fichier n'est pas une photo lisible (JPEG, PNG ou WebP).";
  const buf = Buffer.from(await fichier.arrayBuffer());
  // Format lu dans les premiers octets, pas dans le nom ni le type annoncé (un SVG déguisé n'atteint pas le décodeur)
  const jpeg = buf.subarray(0, 3).toString("hex") === "ffd8ff", png = buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a", webp = buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp) throw new Error(illisible);
  const sortie = await sharp(buf, { limitInputPixels: 50_000_000 }).rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer().catch(() => { throw new Error(illisible); });
  return sortie;
}
/** Enregistre les photos envoyées et renvoie leurs adresses sur le site. Tout est vérifié avant la première écriture. */
export async function enregistrerImagesProduit(fichiers, dejaLa = 0) {
  const envoyes = fichiers.filter((x) => x && typeof x === "object" && x.size > 0);
  if (dejaLa + envoyes.length > PHOTOS_MAX) throw new Error(`${PHOTOS_MAX} photos maximum par article${dejaLa ? ` (il en a déjà ${dejaLa})` : ""}.`);
  const pretes = [];
  for (const x of envoyes) pretes.push(await preparerImage(x));
  if (pretes.length) mkdirSync(DOSSIER_PRODUITS, { recursive: true });
  return pretes.map((s) => { const nom = `${randomBytes(12).toString("hex")}.webp`; writeFileSync(join(DOSSIER_PRODUITS, nom), s); return `/boutique/image/${nom}`; });
}
const ecrirePhotos = (id, l) => db.prepare("UPDATE produits SET photos = ? WHERE id = ?").run(l.length ? JSON.stringify(l) : null, id);
const photosArticle = (id) => photosDe(db.prepare("SELECT photos FROM produits WHERE id = ?").get(id));
export const ajouterPhotos = (id, urls) => { if (urls.length) ecrirePhotos(id, [...photosArticle(id), ...urls]); };
export function retirerPhoto(id, url) {
  const l = photosArticle(id);
  if (!l.includes(url)) return false;
  ecrirePhotos(id, l.filter((u) => u !== url));
  rmSync(join(DOSSIER_PRODUITS, url.replace("/boutique/image/", "")), { force: true });
  return true;
}
/** Photo → couleur montrée ({ adresse: couleur }), limité aux photos et couleurs actuelles de l'article */
export function couleursPhotos(p) {
  try { const m = JSON.parse(p?.photos_couleurs || "{}"), v = p.tailles ? JSON.parse(p.tailles) : []; return Object.fromEntries(photosDe(p).filter((u) => v.includes(m[u]) && couleurDe(m[u])).map((u) => [u, m[u]])); } catch { return {}; }
}
export function associerPhoto(id, url, couleur) {
  const p = db.prepare("SELECT * FROM produits WHERE id = ?").get(id);
  if (!p || !photosDe(p).includes(url)) return false;
  const m = couleursPhotos(p);
  if (!couleur) delete m[url];
  else if (couleurDe(couleur) && JSON.parse(p.tailles || "[]").includes(couleur)) m[url] = couleur;
  else return false;
  db.prepare("UPDATE produits SET photos_couleurs = ? WHERE id = ?").run(JSON.stringify(m), id);
  return true;
}
export function photoCouverture(id, url) { const l = photosArticle(id); if (!l.includes(url)) return false; ecrirePhotos(id, [url, ...l.filter((u) => u !== url)]); return true; }
export const effacerPhotos = (id) => { for (const u of photosArticle(id)) retirerPhoto(id, u); };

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
    db.prepare(`INSERT INTO produits (nom, categorie, prix, source, ref_comiti) VALUES (?, 'textile', ?, 'comiti', ?)
      ON CONFLICT(ref_comiti) DO UPDATE SET nom = excluded.nom, prix = excluded.prix`).run(nom[1].trim(), Math.round(Number(nom[2].replace(",", ".")) * 100), id);
    n++;
  }
  return { natation: n, autres };
}
