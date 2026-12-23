/** Centre de notifications : GET → { dernier, items } selon les thèmes du compte connecté. ?n=1 : seulement l'id de la dernière. */
import type { APIRoute } from "astro";
import { compteCourant } from "../../lib/auth.mjs";
import { centreNotifications } from "../../lib/notifs.mjs";
export const prerender = false;
export const GET: APIRoute = ({ cookies, url }) => {
  const compte = compteCourant(cookies);
  const { items } = centreNotifications(compte?.id ?? null, url.searchParams.get("n") ? 1 : 40) as any;
  return new Response(JSON.stringify({ dernier: items[0]?.id ?? 0, items: url.searchParams.get("n") ? undefined : items }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" } });
};
