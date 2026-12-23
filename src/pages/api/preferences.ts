/** Préférences d'affichage du compte connecté (thèmes de fête). */
import type { APIRoute } from "astro";
import { compteCourant, origineValide } from "../../lib/auth.mjs";
import { reglerFetesCompte } from "../../lib/fetes.mjs";
export const prerender = false;
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!origineValide(request)) return new Response(null, { status: 403 });
  const compte = compteCourant(cookies) as any;
  if (!compte) return new Response(null, { status: 204 });
  const b = await request.json().catch(() => ({}));
  if (typeof b?.fetes === "boolean") reglerFetesCompte(compte.id, b.fetes);
  return new Response(null, { status: 204 });
};
