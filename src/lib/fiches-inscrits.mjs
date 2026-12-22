/**
 * Fiche nageur d'un inscrit, vue depuis la console :
 * - déjà au CAO → lien vers sa fiche ;
 * - licence FFN connue mais pas encore en base → lecture précise de son historique FFN (25 et 50 m) et création d'une fiche
 *   « hors CAO » : consultable par son adresse pour les analyses, mais absente des listes du club (Cette saison, Anciens, MCP).
 */
import { db, enregistrerHistorique } from "./db.mjs";
import { historique } from "./ffn.mjs";
import { iufDuMembre } from "./groupes-saison.mjs";

const enCours = new Set();

/** { etat: "cao" | "hors" | "a_lire" | "inconnu", iuf, nom } */
export function ficheDe(membre) {
  const iuf = membre.licence || iufDuMembre(membre);
  if (!iuf) return { etat: "inconnu" };
  const n = db.prepare("SELECT iuf, nom, cao_debut, histo_le FROM nageurs WHERE iuf = ?").get(iuf);
  if (!n) return { etat: enCours.has(iuf) ? "en_cours" : "a_lire", iuf };
  return { etat: n.cao_debut ? "cao" : "hors", iuf, nom: n.nom };
}

/** Lit l'historique FFN d'une licence et crée (ou met à jour) sa fiche ; renvoie le nombre de chronos */
export async function importerFicheFFN(iuf) {
  iuf = String(iuf).replace(/\D/g, "");
  if (!iuf || enCours.has(iuf)) return 0;
  enCours.add(iuf);
  try {
    const h = await historique(iuf, () => new Promise((r) => setTimeout(r, 800)));
    if (!h?.nom) throw new Error(`Aucun nageur trouvé à la FFN pour la licence ${iuf}.`);
    enregistrerHistorique(iuf, h, { source: "inscription" });
    return h.chronos.length;
  } finally { enCours.delete(iuf); }
}

/** En tâche de fond (création d'un profil d'inscrit avec licence) : sans bloquer la page, erreurs ignorées */
export function importerEnFond(iuf) {
  if (!iuf || db.prepare("SELECT 1 FROM nageurs WHERE iuf = ?").get(iuf)) return;
  importerFicheFFN(iuf).catch((e) => console.error("Fiche FFN", iuf, e?.message));
}
