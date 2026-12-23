/**
 * Point d'accès MCP unique : https://cao.getyourunicorn.com/mcp
 * Authentification par clé API (créée dans Mon espace → Assistant IA) :
 *   - en-tête « Authorization: Bearer cao_… » (recommandé) ou « X-API-Key: cao_… » ;
 *   - à défaut, paramètre « ?cle=cao_… » pour les applis qui ne permettent pas d'ajouter un en-tête.
 */
import type { APIRoute } from "astro";
import { createHash } from "node:crypto";
import { compteDuJeton, repondre } from "../../lib/mcp.mjs";
import { tropDEssais, ipDe } from "../../lib/auth.mjs";
import { noter } from "../../lib/journal-auth.mjs";
export const prerender = false;
const MAX_LOT = 20; // messages par envoi groupé, chacun compte dans la limite
const json = (corps: unknown, status = 200, h: Record<string, string> = {}) => new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
const cleDe = (request: Request, url: URL) => {
  const auth = request.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(auth);
  return (m?.[1] ?? request.headers.get("x-api-key") ?? url.searchParams.get("cle") ?? url.searchParams.get("key") ?? "").trim();
};

export const POST: APIRoute = async ({ request, url, clientAddress }) => {
  const cle = cleDe(request, url);
  // La clé n'est jamais écrite dans la table des essais : seulement une empreinte
  const quota = `mcp:${cle ? createHash("sha256").update(cle).digest("hex").slice(0, 24) : ipDe(request, clientAddress)}`;
  if (tropDEssais(quota, 300)) return json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Trop de requêtes, réessaie dans quelques minutes." } }, 429);
  const compte: any = cle ? compteDuJeton(cle) : null;
  // Clé passée dans l'adresse (?cle=) : jamais les outils console (la clé finit dans les historiques et journaux)
  if (compte && !/^Bearer\s/i.test(request.headers.get("authorization") ?? "") && !request.headers.get("x-api-key")) compte.par_url = true;
  if (!compte) {
    if (tropDEssais(`mcp-ko:${ipDe(request, clientAddress)}`, 30)) return json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Trop d'essais." } }, 429);
    if (cle) noter("mcp", { ip: ipDe(request, clientAddress) });
    return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: cle ? "Clé API invalide ou supprimée : crée-en une nouvelle dans Mon espace → Assistant IA." : "Clé API manquante : en-tête « Authorization: Bearer <ta clé> »." } }, 401);
  }
  let msg: any;
  try { msg = await request.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON invalide" } }, 400); }
  if (Array.isArray(msg)) {
    if (!msg.length || msg.length > MAX_LOT) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: `Envoi groupé : 1 à ${MAX_LOT} messages.` } }, 400);
    for (let k = 1; k < msg.length; k++) if (tropDEssais(quota, 300)) return json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Trop de requêtes, réessaie dans quelques minutes." } }, 429);
    const r = msg.map((m) => repondre(compte, m)).filter(Boolean); return r.length ? json(r) : new Response(null, { status: 202 }); }
  const r = repondre(compte, msg);
  return r ? json(r) : new Response(null, { status: 202 });
};
// Mode sans état : pas de flux SSE ni de session
export const GET: APIRoute = () => new Response("Serveur MCP du CAO Natation. Crée ta clé API dans Mon espace → Assistant IA.", { status: 405, headers: { allow: "POST", "content-type": "text/plain; charset=utf-8" } });
export const DELETE: APIRoute = () => new Response(null, { status: 405, headers: { allow: "POST" } });
