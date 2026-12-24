/** Téléchargement de la documentation en Markdown : tout en un fichier, ou une page (?page=securite). */
import type { APIRoute } from "astro";
import { compteCourant, estAdmin } from "../../lib/auth.mjs";
import { pageDoc, toutEnUn } from "../../lib/documentation";
export const prerender = false;

export const GET: APIRoute = ({ cookies, url }) => {
  if (!estAdmin(compteCourant(cookies))) return new Response("Réservé aux responsables du club.", { status: 403 });
  const id = url.searchParams.get("page"), page = id ? pageDoc(id) : null;
  if (id && !page) return new Response("Page de documentation introuvable.", { status: 404 });
  return new Response(page ? page.texte : toutEnUn(), { headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": `attachment; filename="${page ? page.id : "documentation-cao"}.md"`, "cache-control": "private, no-store" } });
};
