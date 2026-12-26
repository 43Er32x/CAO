/** Rappels de préparation physique d'un appareil : POST { abonnement, reglages, langue } enregistre, POST { essai } envoie un essai, PUT { endpoint } lit, DELETE { endpoint } arrête. */
import type { APIRoute } from "astro";
import { origineValide, tropDEssais } from "../../lib/auth.mjs";
import { reglerRappels, rappelsDe, arreterRappels, essayerRappel } from "../../lib/rappels.mjs";
export const prerender = false;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const lire = async (r: Request) => { const t = await r.text(); if (t.length > 4000) throw new Error("trop long"); return JSON.parse(t); };
const traiter = (agir: (b: any) => unknown): APIRoute => async ({ request }) => {
  if (!origineValide(request)) return json({ erreur: "origine" }, 403);
  if (request.method === "POST" && tropDEssais(`rappels:${request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "?"}`, 30)) return json({ erreur: "trop de demandes" }, 429);
  try { return json(await agir(await lire(request))); } catch (e: any) { return json({ erreur: e instanceof SyntaxError ? "requête" : e.message }, 400); }
};
export const POST = traiter(async (b) => (b.essai ? { ok: await essayerRappel(b.essai) } : { ok: true, reglages: reglerRappels(b.abonnement, b.reglages, b.langue) }));
export const PUT = traiter((b) => ({ reglages: rappelsDe(b.endpoint) }));
export const DELETE = traiter((b) => ({ ok: arreterRappels(b.endpoint) > 0 }));
