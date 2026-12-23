/** Raccourci « Ma fiche » : le profil public du nageur lié au compte, sinon l'onglet pour lier sa fiche. */
import type { APIRoute } from "astro";
import { compteCourant } from "../../lib/auth.mjs";
import { liaisonsDuCompte } from "../../lib/liaisons.mjs";
export const prerender = false;
export const GET: APIRoute = ({ cookies, redirect }) => {
  const compte = compteCourant(cookies);
  if (!compte) return redirect("/compte?retour=/compte/ma-fiche", 302);
  const l = (liaisonsDuCompte(compte.id) as any[]).find((x) => x.statut === "valide" && x.role === "nageur") ?? (liaisonsDuCompte(compte.id) as any[]).find((x) => x.statut === "valide");
  return redirect(l ? `/nageurs/${l.iuf}` : "/compte/nageurs#ma-fiche", 302);
};
