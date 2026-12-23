/** Flux RSS des actualités du club : résultats des compétitions (automatiques) et nouvelles du club. */
import type { APIRoute } from "astro";
import { actusAuto } from "../../lib/actus.mjs";
import { actusClub } from "../../lib/actus-club.mjs";
export const prerender = false;
const SITE = "https://cao.getyourunicorn.com";
const x = (s: string) => String(s ?? "").replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
export const GET: APIRoute = () => {
  const items = [
    ...actusAuto(20).map((a: any) => ({ titre: a.titre, texte: a.texte ?? "", lien: `${SITE}${a.lien}`, date: a.date, cat: "Résultats", id: `resultats-${a.idcpt}` })),
    ...(actusClub() as any[]).map((n) => ({ titre: n.titre, texte: n.texte, lien: `${SITE}${n.lien}`, date: n.date, cat: "Vie du club", id: `club-${n.id}` })),
  ].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 30);
  const corps = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>CAO Natation · Actualités</title>
<link>${SITE}/actualites</link>
<atom:link href="${SITE}/actualites/flux.xml" rel="self" type="application/rss+xml" />
<description>Résultats des compétitions et nouvelles du CA Orsay Natation (site de refonte non officiel).</description>
<language>fr</language>
${items.map((i) => `<item><title>${x(i.titre)}</title><link>${x(i.lien)}</link><guid isPermaLink="false">${x(i.id)}</guid><category>${i.cat}</category>${i.date ? `<pubDate>${new Date(i.date + "T08:00:00Z").toUTCString()}</pubDate>` : ""}<description>${x(i.texte)}</description></item>`).join("\n")}
</channel>
</rss>`;
  return new Response(corps, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
};
