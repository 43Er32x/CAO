/** Abonnement aux notifications : POST { abonnement, themes } pour s'abonner, DELETE { endpoint } pour se désabonner, PUT { endpoint } pour lire ses thèmes. */
import type { APIRoute } from "astro";
import { origineValide, tropDEssais, compteCourant } from "../../lib/auth.mjs";
import { abonner, desabonner, themesDe, themesCompte } from "../../lib/notifs.mjs";
export const prerender = false;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const lire = async (r: Request) => { const t = await r.text(); if (t.length > 4000) throw new Error("trop long"); return JSON.parse(t); };
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!origineValide(request)) return json({ erreur: "origine" }, 403);
  if (tropDEssais(`abo:${request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "?"}`, 20)) return json({ erreur: "trop de demandes" }, 429);
  try { const b = await lire(request); return json({ ok: true, themes: abonner(b.abonnement, b.themes, compteCourant(cookies)?.id ?? null) }); }
  catch (e: any) { return json({ erreur: e.message }, 400); }
};
export const PUT: APIRoute = async ({ request, cookies }) => {
  if (!origineValide(request)) return json({ erreur: "origine" }, 403);
  try {
    const b = await lire(request);
    const appareil = b.endpoint ? themesDe(b.endpoint) : null;
    // Connecté : les choix du compte priment (même liste sur tous ses appareils)
    const compte = themesCompte(compteCourant(cookies)?.id ?? null);
    return json({ themes: appareil ? (compte ?? appareil) : null, compte });
  } catch { return json({ erreur: "requête" }, 400); }
};
export const DELETE: APIRoute = async ({ request }) => {
  if (!origineValide(request)) return json({ erreur: "origine" }, 403);
  try { const b = await lire(request); return json({ ok: desabonner(b.endpoint) > 0 }); } catch { return json({ erreur: "requête" }, 400); }
};
