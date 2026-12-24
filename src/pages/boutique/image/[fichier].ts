/** Photos des articles de la boutique (envoyées depuis la console). En .jpg : la même photo pour les e-mails, le WebP n'étant pas lu par toutes les messageries. */
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOSSIER_PRODUITS, imageProduitValide } from "../../../lib/boutique.mjs";
export const prerender = false;
const jpegs = new Map<string, Buffer>(); // les dernières converties : une annonce est ouverte par beaucoup de monde à la fois
export const GET: APIRoute = async ({ params }) => {
  const demande = String(params.fichier ?? ""), jpeg = demande.endsWith(".jpg"), f = jpeg ? demande.replace(/\.jpg$/, ".webp") : demande;
  if (!imageProduitValide(f)) return new Response(null, { status: 404 });
  try {
    const webp = readFileSync(join(DOSSIER_PRODUITS, f));
    let corps: Buffer = webp;
    if (jpeg) {
      const deja = jpegs.get(f);
      corps = deja ?? await (await import("sharp")).default(webp).resize({ width: 1072, height: 1072, fit: "inside", withoutEnlargement: true }).flatten({ background: "#1a2230" /* photo détourée : même fond que sur la boutique */ }).jpeg({ quality: 82 }).toBuffer();
      if (!deja) { if (jpegs.size >= 20) jpegs.delete(jpegs.keys().next().value!); jpegs.set(f, corps); }
    }
    return new Response(new Uint8Array(corps), { headers: { "Content-Type": jpeg ? "image/jpeg" : "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch { return new Response(null, { status: 404 }); }
};
