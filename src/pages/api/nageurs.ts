/** Recherche de nageurs dans toute la FFN (extranat) : GET ?q=nom ou IUF → [{ iuf, nom, annee, sexe, club }]. */
import type { APIRoute } from "astro";
import { tropDEssais, ipDe } from "../../lib/auth.mjs";
import { rechercher } from "../../lib/ffn.mjs";
export const prerender = false;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
// Petit cache : une même recherche tapée par plusieurs visiteurs ne repart pas vers l'extranat
const cache = new Map<string, { t: number; r: unknown }>();
export const GET: APIRoute = async ({ url, request, clientAddress }) => {
  const q = (url.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  if (q.length < 3) return json([]);
  const cle = q.toLowerCase();
  const c = cache.get(cle);
  if (c && Date.now() - c.t < 10 * 60_000) return json(c.r);
  if (tropDEssais(`rch:${ipDe(request, clientAddress)}`, 60)) return json({ erreur: "trop de recherches" }, 429);
  try {
    const r = (await rechercher(q)).slice(0, 30);
    if (cache.size > 500) cache.clear();
    cache.set(cle, { t: Date.now(), r });
    return json(r);
  } catch { return json({ erreur: "FFN indisponible" }, 502); }
};
