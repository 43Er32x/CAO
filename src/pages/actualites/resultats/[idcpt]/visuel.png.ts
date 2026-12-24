import type { APIRoute } from "astro";
import { visuelPng, formatDe } from "../../../../lib/visuel.mjs";
export const prerender = false;
export const GET: APIRoute = async ({ params, url }) => {
  const format = formatDe(url.searchParams.get("format"));
  const png = await visuelPng(String(params.idcpt).replace(/\D/g, ""), format);
  if (!png) return new Response(null, { status: 404 });
  const nom = url.searchParams.get("telecharger") ? { "content-disposition": `attachment; filename="cao-resultats-${params.idcpt}-${format}.png"` } : {};
  return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600", ...nom } });
};
