/** Images des actualités « Vie du club » (déposées depuis la console). En .jpg : la même image, pour les e-mails. */
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOSSIER_ACTUS, imageValide } from "../../../lib/actus-club.mjs";
import { enJpeg } from "../../../lib/image-mail.mjs";
export const prerender = false;
export const GET: APIRoute = async ({ params }) => {
  const demande = String(params.fichier ?? ""), jpeg = demande.endsWith(".jpg"), f = jpeg ? demande.replace(/\.jpg$/, ".webp") : demande;
  if (!imageValide(f)) return new Response(null, { status: 404 });
  try {
    const chemin = join(DOSSIER_ACTUS, f);
    return new Response(new Uint8Array(jpeg ? await enJpeg(chemin) : readFileSync(chemin)), { headers: { "Content-Type": jpeg ? "image/jpeg" : "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch { return new Response(null, { status: 404 }); }
};
