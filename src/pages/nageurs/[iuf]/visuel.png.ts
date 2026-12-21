import type { APIRoute } from "astro";
import { visuelNageurPng } from "../../../lib/visuel.mjs";
export const prerender = false;
export const GET: APIRoute = async ({ params, url }) => {
  const iuf = String(params.iuf).replace(/\D/g, "");
  const png = await visuelNageurPng(iuf, url.searchParams.get("format") === "apercu" ? "apercu" : "portrait");
  if (!png) return new Response(null, { status: 404 });
  const nom = url.searchParams.get("telecharger") ? { "content-disposition": `attachment; filename="cao-derniere-competition-${iuf}.png"` } : {};
  return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600", ...nom } });
};
