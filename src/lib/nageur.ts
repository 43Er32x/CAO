/** Petites aides d'affichage des nageurs (noms FFN : « NOM Prénom »). */
import { localeDe, type Langue } from "./i18n";
export const prenomDe = (nom: string) => nom.split(" ").filter((m) => m !== m.toUpperCase()).join(" ") || nom;
export const nomDeFamille = (nom: string) => nom.split(" ").filter((m) => m === m.toUpperCase()).join(" ");
export const sansZero = (t: string) => t.replace(/^00:/, "").replace(/^0(\d:)/, "$1");
export const dateFr = (d: string | null, mois: "short" | "long" = "short", langue: Langue = "fr") => (d ? new Date(d).toLocaleDateString(localeDe(langue === "en" ? "en" : "fr"), { day: "numeric", month: mois, year: "numeric" }) : "");
/** Catégories FFN par âge dans l'année de fin de saison (approximation affichée à titre indicatif) */
export function categorie(annee: number | null, sexe: string | null, saison: number, langue: Langue = "fr") {
  if (!annee) return "";
  const age = saison - annee;
  const f = sexe === "F";
  const en = langue === "en";
  if (age <= (f ? 10 : 11)) return en ? "Minis" : "Avenirs";
  if (age <= (f ? 13 : 14)) return en ? "Youth" : "Jeunes";
  if (age <= (f ? 17 : 18)) return en ? "Juniors" : "Juniors";
  if (age < 25) return en ? "Seniors" : "Seniors";
  return en ? "Masters" : "Maîtres";
}
export const saisonCourante = () => { const n = new Date(); return n.getMonth() >= 8 ? n.getFullYear() + 1 : n.getFullYear(); };
