/**
 * Centre de notifications : GET → { dernier, vu, items } selon les thèmes du compte connecté (?n=1 : sans la liste).
 * POST { vu } : marque comme lu jusqu'à cet id, côté serveur (synchronisé entre les appareils du compte).
 */
import type { APIRoute } from "astro";
import { compteCourant, origineValide } from "../../lib/auth.mjs";
import { centreNotifications, notifVu, marquerVu } from "../../lib/notifs.mjs";
import { derniereNouveaute, boutiqueVu, marquerBoutiqueVue } from "../../lib/boutique.mjs";
import { nonLusDuCompte } from "../../lib/contact.mjs";
export const prerender = false;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" } });
export const GET: APIRoute = ({ cookies, url }) => {
  const compte = compteCourant(cookies);
  const court = !!url.searchParams.get("n");
  const { items } = centreNotifications(compte?.id ?? null, court ? 1 : 40) as any;
  return json({ dernier: items[0]?.id ?? 0, vu: compte ? notifVu(compte.id) : null, boutique: derniereNouveaute(), boutiqueVu: compte ? boutiqueVu(compte.id) : null, messages: compte ? nonLusDuCompte(compte.id) : 0, items: court ? undefined : items });
};
export const POST: APIRoute = async ({ cookies, request }) => {
  if (!origineValide(request)) return json({ erreur: "origine" }, 403);
  const compte = compteCourant(cookies);
  if (!compte) return json({ erreur: "connexion" }, 401);
  try {
    const b = JSON.parse((await request.text()).slice(0, 200));
    if (b.vu !== undefined) marquerVu(compte.id, b.vu);
    if (b.boutiqueVu !== undefined) marquerBoutiqueVue(compte.id, Math.min(Date.now(), Number(b.boutiqueVu) || 0));
    return json({ vu: notifVu(compte.id), boutiqueVu: boutiqueVu(compte.id) });
  }
  catch { return json({ erreur: "requête" }, 400); }
};
