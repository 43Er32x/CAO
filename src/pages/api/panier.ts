/** Panier synchronisé entre les appareils du compte : GET → { maj, lignes }, PUT { maj, lignes } (le plus récent gagne). */
import type { APIRoute } from "astro";
import { db } from "../../lib/db.mjs";
import { compteCourant, origineValide } from "../../lib/auth.mjs";
export const prerender = false;
db.exec("CREATE TABLE IF NOT EXISTS paniers (compte_id INTEGER PRIMARY KEY REFERENCES comptes(id) ON DELETE CASCADE, contenu TEXT NOT NULL, maj INTEGER NOT NULL)");
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const nettoyer = (l: unknown) => (Array.isArray(l) ? l.slice(0, 30) : []).map((x: any) => ({
  id: Math.floor(Number(x?.id) || 0), nom: String(x?.nom ?? "").slice(0, 120), prix: Math.max(0, Math.floor(Number(x?.prix) || 0)),
  taille: String(x?.taille ?? "").slice(0, 30), quantite: Math.min(10, Math.max(1, Math.floor(Number(x?.quantite) || 1))),
})).filter((x) => x.id > 0);
export const GET: APIRoute = ({ cookies }) => {
  const c = compteCourant(cookies);
  if (!c) return json({ erreur: "non connecté" }, 401);
  const r = db.prepare("SELECT contenu, maj FROM paniers WHERE compte_id = ?").get(c.id) as any;
  return json(r ? { maj: r.maj, lignes: JSON.parse(r.contenu) } : { maj: 0, lignes: [] });
};
export const PUT: APIRoute = async ({ request, cookies }) => {
  if (!origineValide(request)) return json({ erreur: "origine" }, 403);
  const c = compteCourant(cookies);
  if (!c) return json({ erreur: "non connecté" }, 401);
  const t = await request.text();
  if (t.length > 20000) return json({ erreur: "trop long" }, 413);
  let b: any; try { b = JSON.parse(t); } catch { return json({ erreur: "requête" }, 400); }
  const maj = Math.min(Date.now() + 60000, Math.floor(Number(b?.maj) || Date.now()));
  const actuel = db.prepare("SELECT maj FROM paniers WHERE compte_id = ?").get(c.id) as any;
  if (actuel && actuel.maj > maj) return json({ ok: false, plusRecent: true });
  db.prepare("INSERT INTO paniers (compte_id, contenu, maj) VALUES (?, ?, ?) ON CONFLICT(compte_id) DO UPDATE SET contenu = excluded.contenu, maj = excluded.maj").run(c.id, JSON.stringify(nettoyer(b?.lignes)), maj);
  return json({ ok: true });
};
