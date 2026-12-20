import type { APIRoute } from "astro";
import { fermerSession, origineValide } from "../../lib/auth.mjs";
export const prerender = false;
export const POST: APIRoute = ({ request, cookies, redirect }) => {
  if (origineValide(request)) fermerSession(cookies);
  return redirect("/compte", 303);
};
