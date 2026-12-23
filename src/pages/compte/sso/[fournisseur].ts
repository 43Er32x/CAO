/** Démarre une connexion SSO (?retour=/chemin ; ?lier=1 pour relier ce fournisseur au compte connecté). */
import type { APIRoute } from "astro";
import { FOURNISSEURS, demarrer } from "../../../lib/sso.mjs";
import { compteCourant, retourSur, tropDEssais, ipDe, confirmationRequise } from "../../../lib/auth.mjs";
export const prerender = false;
export const GET: APIRoute = ({ params, url, cookies, redirect, request, clientAddress }) => {
  const cle = String(params.fournisseur);
  const f = (FOURNISSEURS as any)[cle];
  if (!f?.actif()) return redirect("/compte?sso=indisponible", 303);
  if (tropDEssais(`sso:${ipDe(request, clientAddress)}`, 30)) return redirect("/compte?sso=trop", 303);
  const courant = compteCourant(cookies) as any;
  const lier = url.searchParams.get("lier") === "1" && !!courant;
  // Relier un compte = modifier la sécurité : identité à confirmer d'abord
  if (lier && confirmationRequise(cookies, courant.id)) return redirect("/compte/securite?verrou=1", 303);
  return redirect(demarrer(cookies, cle, { retour: retourSur(url.searchParams.get("retour")), lier }), 302);
};
