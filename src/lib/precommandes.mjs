/** Précommandes de la boutique : liste et récapitulatif de la console, export CSV (mêmes filtres). */
import { db } from "./db.mjs";
import { etatStock, STATUTS_COMMANDE } from "./boutique.mjs";
import { liaisonsDuCompte } from "./liaisons.mjs";

export const FILTRES = { encours: "En cours", a_payer: "À régler", payee: "En attente de stock", prete: "Prêtes", retiree: "Retirées", annulee: "Annulées", toutes: "Toutes" };
const STATUTS = { encours: ["a_payer", "payee", "prete"], toutes: Object.keys(STATUTS_COMMANDE) };
export const statutCourt = (s) => String(STATUTS_COMMANDE[s] ?? s).split(" :")[0].replace("Payée · en attente de stock", "En attente de stock");
/** Filtres lus dans l'adresse : ?article=<id>&statut=<filtre> */
export const filtresDe = (url) => ({ article: Math.max(0, Math.floor(Number(url.searchParams.get("article")) || 0)), statut: Object.hasOwn(FILTRES, url.searchParams.get("statut") ?? "") ? url.searchParams.get("statut") : "encours" });

/** Lignes précommandées, de la plus ancienne commande à la plus récente */
export function precommandes({ article = 0, statut = "encours" } = {}) {
  const sts = STATUTS[statut] ?? [statut], noms = new Map();
  const nageur = (id) => {
    if (!noms.has(id)) { const ls = liaisonsDuCompte(id).filter((x) => x.statut === "valide"), f = ls.find((x) => x.role === "nageur") ?? ls[0]; noms.set(id, f ? [f.prenom, f.nom].filter(Boolean).join(" ") : ""); }
    return noms.get(id);
  };
  return db.prepare(`SELECT c.reference, c.compte_id, c.statut, c.paiement, c.cree_le, c.paye_le, co.email, l.produit_id, l.nom article, l.taille, l.quantite, l.prix
    FROM lignes_commande l JOIN commandes c ON c.id = l.commande_id JOIN comptes co ON co.id = c.compte_id
    WHERE l.precommande = 1 AND (? = 0 OR l.produit_id = ?) AND c.statut IN (${sts.map(() => "?").join(",")}) ORDER BY c.cree_le, c.id, l.id`).all(article, article, ...sts).map((l) => ({ ...l, nageur: nageur(l.compte_id) }));
}
/** Articles du filtre : en précommande aujourd'hui, ou déjà précommandés */
export const articlesPrecommandes = () => db.prepare(`SELECT p.id, p.nom, p.precommande FROM produits p
  WHERE p.precommande = 1 OR EXISTS (SELECT 1 FROM lignes_commande l WHERE l.produit_id = p.id AND l.precommande = 1) ORDER BY p.nom`).all();
/** À recevoir par article et par taille ou couleur : quantité promise aux commandes en cours, moins le stock en main */
export function aRecevoir(article = 0) {
  return articlesPrecommandes().filter((a) => !article || a.id === article).flatMap((a) => {
    const q = db.prepare(`SELECT COALESCE(SUM(CASE WHEN c.statut = 'a_payer' THEN l.quantite END), 0) a_regler, COALESCE(SUM(CASE WHEN c.statut <> 'a_payer' THEN l.quantite END), 0) payees
      FROM lignes_commande l JOIN commandes c ON c.id = l.commande_id WHERE l.precommande = 1 AND l.produit_id = ? AND COALESCE(l.taille, '') = ? AND c.statut IN ('a_payer', 'payee', 'prete')`);
    return etatStock(db.prepare("SELECT * FROM produits WHERE id = ?").get(a.id)).map((e) => ({ id: a.id, nom: a.nom, taille: e.taille, enMain: e.physique, manque: Math.max(0, e.reserve - e.physique), ...q.get(a.id, e.taille) })).filter((x) => x.payees || x.a_regler);
  });
}
