/** Photos des articles de la boutique (envoyées depuis la console). */
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOSSIER_PRODUITS, imageProduitValide } from "../../../lib/boutique.mjs";
export const prerender = false;
export const GET: APIRoute = ({ params }) => {
  const f = String(params.fichier ?? "");
  if (!imageProduitValide(f)) return new Response(null, { status: 404 });
  try { return new Response(readFileSync(join(DOSSIER_PRODUITS, f)), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } }); }
  catch { return new Response(null, { status: 404 }); }
};
