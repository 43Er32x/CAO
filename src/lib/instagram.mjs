/**
 * Fil Instagram du club pour la section « Suivez-nous ! » de l'accueil.
 * Instagram n'autorise pas la lecture d'un compte sans l'accord de son propriétaire : le club relie son compte une fois
 * à un service de flux, puis on renseigne l'une de ces variables d'environnement (service cao-site) :
 *  - CAO_INSTAGRAM_FLUX   : URL d'un flux JSON (Behold.so, gratuit : https://feeds.behold.so/XXXX). Rendu natif, dans le style du site.
 *  - CAO_INSTAGRAM_WIDGET : URL d'un widget à intégrer en iframe (LightWidget, comme ffnatation.fr).
 * Sans configuration, l'accueil montre les visuels de résultats du club (format Instagram carré 1080×1080).
 */
const UA = "CAO-Natation-2027/1.0 (+https://cao.getyourunicorn.com)";
let cache = { t: 0, posts: [] };

export const widgetInstagram = () => process.env.CAO_INSTAGRAM_WIDGET || null;

export async function postsInstagram(n = 8) {
  const url = process.env.CAO_INSTAGRAM_FLUX;
  if (!url) return [];
  if (Date.now() - cache.t < 3600_000 && cache.posts.length) return cache.posts.slice(0, n);
  try {
    const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(6000) });
    const j = await r.json();
    const brut = Array.isArray(j) ? j : j.posts ?? j.data ?? [];
    const posts = brut.map((p) => ({
      url: p.permalink,
      image: p.sizes?.medium?.mediaUrl ?? p.sizes?.large?.mediaUrl ?? (p.mediaType === "VIDEO" || p.media_type === "VIDEO" ? p.thumbnailUrl ?? p.thumbnail_url : p.mediaUrl ?? p.media_url),
      legende: (p.prunedCaption ?? p.caption ?? "").slice(0, 140),
      video: (p.mediaType ?? p.media_type) === "VIDEO",
    })).filter((p) => p.url && p.image);
    if (posts.length) cache = { t: Date.now(), posts };
  } catch {}
  return cache.posts.slice(0, n);
}
