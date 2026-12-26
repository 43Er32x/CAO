import { defineMiddleware } from "astro:middleware";
import type { APIContext, MiddlewareNext } from "astro";
import { compteCourant, facteurs, ipDe, suivreSession } from "./lib/auth.mjs";
import { roleConsole } from "./lib/console.mjs";
import { doitSePresenter } from "./lib/entraineurs.mjs";
import { reseau, estBloquee } from "./lib/journal-auth.mjs";
// Charge dès le démarrage la vérification des échéances de paiement (toutes les 10 min)
import "./lib/notifs-dossier.mjs";
import "./lib/notifs-boutique.mjs";
// Rappels de préparation physique (souffle, apnée, renforcement) : vérifiés chaque minute
import "./lib/rappels.mjs";
import { demarrerMails } from "./lib/mails.mjs";
demarrerMails();

/**
 * Version anglaise : /en/... rend la même page avec Astro.locals.langue = "en" (réécriture interne),
 * puis on préfixe les liens internes du HTML (href, action) et les redirections, pour rester en anglais.
 * Le choix de langue est mémorisé (cookie cao_langue) : une arrivée directe sur une page FR redirige vers l'anglais.
 */
const NE_PAS_PREFIXER = /^\/(?:_astro|api|console|mcp|en|compte\/(?:sso|deconnexion))(?:[\/?#]|$)|\.[a-z0-9]{2,12}(?:[?#]|$)/i;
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
const FICHE = /^\/nageurs\/([^/]*\d[^/]*)(?:\/visuel\.png)?\/?$/i;
const COMPARER = /^\/nageurs\/comparer\/?$/i;
/**
 * Consultation limitée : 30 fiches (ou comparaisons) différentes par heure glissante, par compte connecté ou par adresse.
 * Revoir une fiche ou changer d'onglet ne compte pas. En mémoire seulement : aucune adresse IP n'est enregistrée.
 */
const MAX_FICHES = 30, HEURE = 3_600_000;
const vues = new Map<string, Map<string, number>>();
let purge = 0;
/** 0 si la consultation est permise, sinon le nombre de secondes à attendre */
function attenteFiche(qui: string, page: string): number {
  const now = Date.now();
  if (now - purge > 60_000) { purge = now; for (const [k, m] of vues) { for (const [f, t] of m) if (now - t >= HEURE) m.delete(f); if (!m.size) vues.delete(k); } }
  const m = vues.get(qui) ?? new Map<string, number>();
  for (const [f, t] of m) if (now - t >= HEURE) m.delete(f);
  if (m.has(page)) return 0;
  if (m.size >= MAX_FICHES) return Math.max(1, Math.ceil((Math.min(...m.values()) + HEURE - now) / 1000));
  m.set(page, now); vues.set(qui, m);
  return 0;
}
const ROBOT = /(?<!cu)bot\b|bot[\/_-]|crawl|spider|slurp|scrap|archiver|headless|phantomjs|puppeteer|playwright|selenium|curl|wget|python|aiohttp|httpx|go-http|libwww|java\/|okhttp|axios|node-fetch|undici|guzzle|gptbot|chatgpt|oai-|openai|claude|anthropic|perplexity|meta-external|bytedance|google-extended|googleother|mediapartners/i;
/** Aperçu d'un lien partagé par une famille (WhatsApp, iMessage, Facebook…) : autorisé, toujours en noindex */
const APERCU = /facebookexternalhit|whatsapp|twitterbot|telegrambot|slackbot-linkexpanding|discordbot|linkedinbot/i;
const NOINDEX = "noindex, nofollow, noarchive, nosnippet, noimageindex";
const refuserRobot = () => new Response("Les fiches nageurs ne sont pas ouvertes aux robots. Assistants IA : utilisez le serveur MCP du club (/mcp) avec une clé personnelle.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": NOINDEX } });
const estRobot = (ua: string) => !ua.trim() || (ROBOT.test(ua) && !APERCU.test(ua));
function attentePour(ctx: APIContext, chemin: string): number {
  const q = ctx.url.searchParams;
  const page = COMPARER.test(chemin) ? (q.get("a") && q.get("b") ? `c:${[q.get("a"), q.get("b")].sort().join("|").slice(0, 60)}` : "") : (FICHE.exec(chemin)?.[1] ?? "").replace(/\D/g, "").slice(0, 20);
  if (!page) return 0;
  const compte = compteCourant(ctx.cookies) as any;
  // Entraîneurs et responsables (avec second facteur) : pas de limite, la console renvoie sans cesse vers les fiches
  if (compte && roleConsole(compte) && facteurs(compte.id).mfa) return 0;
  return attenteFiche(compte ? `c${compte.id}` : reseau(ipDe(ctx.request, ctx.clientAddress)), page);
}
/** Page d'explication, dans la langue du visiteur (statut 429) */
async function pageLimite(ctx: APIContext, next: MiddlewareNext, secondes: number): Promise<Response> {
  const en = /^\/en(?:\/|$)/.test(ctx.url.pathname);
  Object.assign(ctx.locals as any, { langue: en ? "en" : "fr", limiteFiches: { max: MAX_FICHES, minutes: Math.ceil(secondes / 60) } });
  const res = await next("/consultation-limitee");
  const h = new Headers(res.headers);
  h.set("Cache-Control", "private, no-store"); h.set("X-Robots-Tag", NOINDEX); h.set("Retry-After", String(secondes)); h.delete("content-length");
  const html = await res.text();
  return new Response(en ? angliciser(html) : html, { status: 429, headers: h });
}
const avecEntete = (res: Response, nom: string, valeur: string) => {
  try { res.headers.set(nom, valeur); return res; }
  catch { const h = new Headers(res.headers); h.set(nom, valeur); return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h }); }
};

/**
 * Adresse bloquée après trop d'échecs de connexion : tout le site sauf le contact et la confidentialité (pour demander le déblocage)
 * et le MCP (protégé par clé, appelé depuis les serveurs partagés des assistants). Une personne déjà connectée garde l'accès.
 */
const TOUJOURS_OUVERT = /^\/(?:contact|confidentialite|mcp)(?:\/|$)/i;
const pageBloquee = () => new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accès bloqué · CAO Natation</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#06080c;color:#e8edf5;font:1.05rem/1.6 system-ui,sans-serif}main{max-width:34rem;padding:2rem}h1{line-height:1.1}a{color:#d4ff1e}small{color:#9aa6b8}</style></head><body><main><h1>Accès bloqué</h1><p>Trop de tentatives de connexion ont échoué depuis ta connexion internet. Par sécurité, elle est bloquée pendant 90 jours au plus.</p><p>C'est une erreur, ou tu partages ce réseau avec d'autres personnes ? <a href="/contact">Écris au club</a> pour demander le déblocage, ou essaie depuis un autre réseau.</p><p lang="en"><small>Too many failed logins came from your internet connection, so it is blocked for up to 90 days. If this is a mistake, <a href="/en/contact">contact the club</a>.</small></p></main></body></html>`,
  { status: 403, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });

export const onRequest = defineMiddleware(async (ctx, next) => {
  let chemin = ctx.url.pathname;
  try { chemin = decodeURIComponent(chemin); } catch {}
  chemin = chemin.replace(/\/{2,}/g, "/").replace(/^\/en(?=\/|$)/i, "") || "/";
  if (!ctx.isPrerendered && !TOUJOURS_OUVERT.test(chemin) && estBloquee(ipDe(ctx.request, ctx.clientAddress)) && !compteCourant(ctx.cookies)) return pageBloquee();
  if (!ctx.isPrerendered && !/^\/(?:api|mcp)(?:\/|$)/i.test(chemin)) suivreSession(ctx.cookies, ctx.request.headers.get("user-agent"));
  const nageurs = !ctx.isPrerendered && NAGEURS.test(chemin);
  if (nageurs) {
    if (estRobot(ctx.request.headers.get("user-agent") ?? "")) return refuserRobot();
    const secondes = attentePour(ctx, chemin);
    if (secondes) return pageLimite(ctx, next, secondes);
  }
  const res = await traiter(ctx, next);
  if (ctx.isPrerendered) return res;
  const r = protegerCache(res, chemin, ctx.cookies.has("cao_session"));
  return nageurs ? avecEntete(r, "X-Robots-Tag", NOINDEX) : r;
});

const angliciser = (html: string) => html
  .replace('<html lang="fr"', '<html lang="en"')
  .replace(/(\s(?:href|action)=")(\/[^"]*)"/g, (_m, a, url) => `${a}${prefixer(url)}"`);

async function traiter(ctx: APIContext, next: MiddlewareNext): Promise<Response> {
  const p = ctx.url.pathname;
  const enAnglais = /^\/en(?:\/|$)/.test(p);
  // Console : un responsable ou un entraîneur doit avoir une passkey ou une appli d'authentification (pas seulement Google).
  // Testé sur le chemin sans préfixe /en : la réécriture anglaise ne repasse pas par ce middleware.
  const chemin = p.replace(/^\/en(?=\/|$)/i, "") || "/";
  if (/^\/console(?:\/|$)/i.test(chemin) && !ctx.isPrerendered) {
    const compte = compteCourant(ctx.cookies) as any;
    if (compte && roleConsole(compte) && !facteurs(compte.id).mfa) return ctx.redirect(`/compte/securite?console=1`, 302);
    // Première visite d'un entraîneur : prénom et nom d'abord
    if (compte && !/^\/console\/bienvenue\/?$/i.test(chemin) && doitSePresenter(compte)) return ctx.redirect(`/console/bienvenue?retour=${encodeURIComponent(chemin + ctx.url.search)}`, 302);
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
  const html = angliciser(await res.text());
  const h = new Headers(res.headers); h.delete("content-length");
  return new Response(html, { status: res.status, statusText: res.statusText, headers: h });
}
