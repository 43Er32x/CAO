import { defineMiddleware } from "astro:middleware";
import { compteCourant, facteurs } from "./lib/auth.mjs";
import { roleConsole } from "./lib/console.mjs";
// Charge dès le démarrage la vérification des échéances de paiement (toutes les 10 min)
import "./lib/notifs-dossier.mjs";
import "./lib/notifs-boutique.mjs";

/**
 * Version anglaise : /en/... rend la même page avec Astro.locals.langue = "en" (réécriture interne),
 * puis on préfixe les liens internes du HTML (href, action) et les redirections, pour rester en anglais.
 * Le choix de langue est mémorisé (cookie cao_langue) : une arrivée directe sur une page FR redirige vers l'anglais.
 */
const NE_PAS_PREFIXER = /^\/(?:_astro|api|console|mcp|en|compte|inscription)(?:[\/?#]|$)|\.[a-z0-9]{2,12}(?:[?#]|$)/i;
const prefixer = (url: string) => (NE_PAS_PREFIXER.test(url) || url.startsWith("//") ? url : url === "/" ? "/en" : "/en" + url);

export const onRequest = defineMiddleware(async (ctx, next) => {
  const p = ctx.url.pathname;
  const enAnglais = /^\/en(?:\/|$)/.test(p);
  // Console : un responsable ou un entraîneur doit avoir une passkey ou une appli d'authentification (pas seulement Google).
  // Testé sur le chemin sans préfixe /en : la réécriture anglaise ne repasse pas par ce middleware.
  const chemin = p.replace(/^\/en(?=\/|$)/i, "") || "/";
  if (/^\/console(?:\/|$)/i.test(chemin) && !ctx.isPrerendered) {
    const compte = compteCourant(ctx.cookies) as any;
    if (compte && roleConsole(compte) && !facteurs(compte.id).mfa) return ctx.redirect(`/compte/securite?console=1`, 302);
  }
  if (!enAnglais) {
    (ctx.locals as any).langue = "fr";
    // Arrivée directe (lien externe, favori) sur une page FR alors que l'anglais a été choisi
    if (ctx.request.method === "GET" && !ctx.isPrerendered && ctx.cookies.get("cao_langue")?.value === "en"
      && ctx.request.headers.get("sec-fetch-site") !== "same-origin" && ctx.request.headers.get("sec-fetch-dest") === "document" && prefixer(p) !== p) {
      return ctx.redirect(prefixer(p) + ctx.url.search, 302);
    }
    return next();
  }
  (ctx.locals as any).langue = "en";
  const res = await next((p.replace(/^\/en/, "") || "/") + ctx.url.search);
  const loc = res.headers.get("location");
  if (loc && loc.startsWith("/") && res.status >= 300 && res.status < 400) {
    const h = new Headers(res.headers); h.set("location", prefixer(loc));
    return new Response(null, { status: res.status, headers: h });
  }
  if (!(res.headers.get("content-type") ?? "").includes("text/html")) return res;
  const html = (await res.text())
    .replace('<html lang="fr"', '<html lang="en"')
    .replace(/(\s(?:href|action)=")(\/[^"]*)"/g, (_m, a, url) => `${a}${prefixer(url)}"`);
  const h = new Headers(res.headers); h.delete("content-length");
  return new Response(html, { status: res.status, statusText: res.statusText, headers: h });
});
