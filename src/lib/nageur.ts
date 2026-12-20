/** Petites aides d'affichage des nageurs (noms FFN : « NOM Prénom »). */
export const prenomDe = (nom: string) => nom.split(" ").filter((m) => m !== m.toUpperCase()).join(" ") || nom;
export const nomDeFamille = (nom: string) => nom.split(" ").filter((m) => m === m.toUpperCase()).join(" ");
export const sansZero = (t: string) => t.replace(/^00:/, "").replace(/^0(\d:)/, "$1");
export const dateFr = (d: string | null, mois: "short" | "long" = "short") => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: mois, year: "numeric" }) : "");
/** Catégories FFN par âge dans l'année de fin de saison (approximation affichée à titre indicatif) */
export function categorie(annee: number | null, sexe: string | null, saison: number) {
  if (!annee) return "";
  const age = saison - annee;
  const f = sexe === "F";
  if (age <= (f ? 10 : 11)) return "Avenirs";
  if (age <= (f ? 13 : 14)) return "Jeunes";
  if (age <= (f ? 17 : 18)) return "Juniors";
  if (age < 25) return "Seniors";
  return "Maîtres";
}
export const saisonCourante = () => { const n = new Date(); return n.getMonth() >= 8 ? n.getFullYear() + 1 : n.getFullYear(); };
