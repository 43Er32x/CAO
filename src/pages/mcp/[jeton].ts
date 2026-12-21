/** Point d'accès MCP personnel : /mcp/<jeton> (le lien se crée dans Mon espace → Assistant IA). */
import type { APIRoute } from "astro";
import { compteDuJeton, repondre } from "../../lib/mcp.mjs";
import { tropDEssais } from "../../lib/auth.mjs";
export const prerender = false;
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export const POST: APIRoute = async ({ params, request }) => {
  const jeton = String(params.jeton ?? "");
  if (tropDEssais(`mcp:${jeton.slice(0, 20)}`, 300)) return json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Trop de requêtes, réessaie dans quelques minutes." } }, 429);
  const compte = compteDuJeton(jeton);
  if (!compte) return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Lien MCP invalide ou supprimé : crée-en un nouveau dans Mon espace." } }, 401);
  let msg: any;
  try { msg = await request.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON invalide" } }, 400); }
  if (Array.isArray(msg)) { const r = msg.map((m) => repondre(compte, m)).filter(Boolean); return r.length ? json(r) : new Response(null, { status: 202 }); }
  const r = repondre(compte, msg);
  return r ? json(r) : new Response(null, { status: 202 });
};
// Mode sans état : pas de flux SSE ni de session
export const GET: APIRoute = () => new Response("Serveur MCP du CAO Natation : ajoute cette adresse comme connecteur dans ton assistant IA.", { status: 405, headers: { allow: "POST", "content-type": "text/plain; charset=utf-8" } });
export const DELETE: APIRoute = () => new Response(null, { status: 405, headers: { allow: "POST" } });
