/** Photo de profil d'un nageur majeur dont la fiche est liée à son compte (et non masquée). */
import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { db } from "../../../lib/db.mjs";
import { profilDe, ficheVerifiee, ageDe } from "../../../lib/liaisons.mjs";
export const prerender = false;
const DOSSIER = join(dirname(process.env.CAO_DB ?? "/srv/cao/data/cao.db"), "photos");
export const GET: APIRoute = ({ params }) => {
  const iuf = /^(\d{3,12})\.webp$/.exec(String(params.fichier ?? ""))?.[1];
  const n = iuf ? (db.prepare("SELECT annee, masque FROM nageurs WHERE iuf = ?").get(iuf) as any) : null;
  const p = iuf ? (profilDe(iuf) as any) : null;
  if (!n || n.masque || !p?.photo || (ageDe(n.annee) ?? 0) < 18 || !ficheVerifiee(iuf!)) return new Response(null, { status: 404 });
  try { return new Response(readFileSync(join(DOSSIER, `${iuf}.webp`)), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" } }); }
  catch { return new Response(null, { status: 404 }); }
};
