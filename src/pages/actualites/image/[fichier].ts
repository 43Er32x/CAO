/** Images des actualités « Vie du club » (déposées depuis la console). */
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOSSIER_ACTUS, imageValide } from "../../../lib/actus-club.mjs";
export const prerender = false;
export const GET: APIRoute = ({ params }) => {
  const f = String(params.fichier ?? "");
  if (!imageValide(f)) return new Response(null, { status: 404 });
  try { return new Response(readFileSync(join(DOSSIER_ACTUS, f)), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } }); }
  catch { return new Response(null, { status: 404 }); }
};
