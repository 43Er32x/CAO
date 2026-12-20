import type { APIRoute } from "astro";
import { visuelPng } from "../../../../lib/visuel.mjs";
export const prerender = false;
export const GET: APIRoute = async ({ params, url }) => {
  const png = await visuelPng(String(params.idcpt).replace(/\D/g, ""), url.searchParams.get("format") === "apercu" ? "apercu" : "portrait");
  if (!png) return new Response(null, { status: 404 });
  const nom = url.searchParams.get("telecharger") ? { "content-disposition": `attachment; filename="cao-resultats-${params.idcpt}.png"` } : {};
  return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600", ...nom } });
};
