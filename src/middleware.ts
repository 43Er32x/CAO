import { defineMiddleware } from "astro:middleware";
import type { APIContext, MiddlewareNext } from "astro";
import { compteCourant, facteurs, tropDEssais, ipDe } from "./lib/auth.mjs";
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

/** Espace privé : jamais gardé en cache (navigateur, CDN), y compris les redirections et les pages qui oublieraient l'en-tête */
const PRIVE = /^\/(?:compte|console|inscription|notifications|api|mcp)(?:\/|$)/i;
const protegerCache = (res: Response, chemin: string, connecte: boolean) => {
  if (res.headers.has("cache-control")) return res; // la page a choisi sa politique
  const prive = PRIVE.test(chemin);
  if (!prive && !(connecte && (res.headers.get("content-type") ?? "").includes("text/html"))) return res;
  const valeur = prive ? "private, no-store" : "private, no-cache";
  try { res.headers.set("Cache-Control", valeur); return res; }
  catch { const h = new Headers(res.headers); h.set("Cache-Control", valeur); return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h }); }
};

/**
 * Fiches nageurs (annuaire, fiches, comparateur, photos, visuels) : consultables par les visiteurs, jamais par les moteurs ni les robots.
 * Indépendant de robots.txt et de nginx, pour rester vrai si le reste du site est un jour indexé. Les assistants passent par le MCP (clé).
 */
const NAGEURS = /^\/nageurs(?:\/|$)/i;
const FICHE = /^\/nageurs\/(?:\d+|comparer)\/?$/i;
const ROBOT = /(?<!cu)bot\b|bot[\/_-]|crawl|spider|slurp|scrap|archiver|headless|phantomjs|puppeteer|playwright|selenium|curl|wget|python|aiohttp|httpx|go-http|libwww|java\/|okhttp|axios|node-fetch|undici|guzzle|gptbot|chatgpt|oai-|openai|claude|anthropic|perplexity|meta-external|bytedance|google-extended|googleother|mediapartners/i;
/** Aperçu d'un lien partagé par une famille (WhatsApp, iMessage, Facebook…) : autorisé, toujours en noindex */
const APERCU = /facebookexternalhit|whatsapp|twitterbot|telegrambot|slackbot-linkexpanding|discordbot|linkedinbot/i;
const NOINDEX = "noindex, nofollow, noarchive, nosnippet, noimageindex";
const refuser = (status: number, texte: string) => new Response(texte, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": NOINDEX, ...(status === 429 ? { "Retry-After": "900" } : {}) } });
function filtrerRobots(ctx: APIContext, chemin: string): Response | null {
  const ua = ctx.request.headers.get("user-agent") ?? "";
  if (!ua.trim() || (ROBOT.test(ua) && !APERCU.test(ua))) return refuser(403, "Les fiches nageurs ne sont pas ouvertes aux robots. Assistants IA : utilisez le serveur MCP du club (/mcp) avec une clé personnelle.");
  // Robot déguisé en navigateur : 200 fiches par quart d'heure et par adresse (400 par compte connecté)
  if (FICHE.test(chemin)) {
    const compte = compteCourant(ctx.cookies) as any;
    if (compte ? tropDEssais(`fiches-c:${compte.id}`, 400) : tropDEssais(`fiches:${ipDe(ctx.request, ctx.clientAddress)}`, 200)) return refuser(429, "Trop de fiches consultées d'affilée : réessaie dans un quart d'heure.");
  }
  return null;
}
const avecEntete = (res: Response, nom: string, valeur: string) => {
  try { res.headers.set(nom, valeur); return res; }
  catch { const h = new Headers(res.headers); h.set(nom, valeur); return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h }); }
};

export const onRequest = defineMiddleware(async (ctx, next) => {
  let chemin = ctx.url.pathname;
  try { chemin = decodeURIComponent(chemin); } catch {}
  chemin = chemin.replace(/\/{2,}/g, "/").replace(/^\/en(?=\/|$)/i, "") || "/";
  const nageurs = !ctx.isPrerendered && NAGEURS.test(chemin);
  const refus = nageurs ? filtrerRobots(ctx, chemin) : null;
  if (refus) return refus;
  const res = await traiter(ctx, next);
  if (ctx.isPrerendered) return res;
  const r = protegerCache(res, chemin, ctx.cookies.has("cao_session"));
  return nageurs ? avecEntete(r, "X-Robots-Tag", NOINDEX) : r;
});

async function traiter(ctx: APIContext, next: MiddlewareNext): Promise<Response> {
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
}
