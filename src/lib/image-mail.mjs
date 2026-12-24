/** Photo du site convertie en JPEG pour les e-mails (le WebP n'est pas lu par toutes les messageries). */
import { readFileSync } from "node:fs";
const jpegs = new Map(); // les dernières converties : une annonce est ouverte par beaucoup de monde à la fois
export async function enJpeg(chemin) {
  const deja = jpegs.get(chemin);
  if (deja) return deja;
  // Photo détourée : même fond que sur la boutique
  const j = await (await import("sharp")).default(readFileSync(chemin)).resize({ width: 1072, height: 1072, fit: "inside", withoutEnlargement: true }).flatten({ background: "#1a2230" }).jpeg({ quality: 82 }).toBuffer();
  if (jpegs.size >= 20) jpegs.delete(jpegs.keys().next().value);
  jpegs.set(chemin, j);
  return j;
}
