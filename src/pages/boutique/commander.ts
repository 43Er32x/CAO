import type { APIRoute } from "astro";
import { compteCourant, origineValide } from "../../lib/auth.mjs";
import { creerCommande } from "../../lib/boutique.mjs";
import { db } from "../../lib/db.mjs";
import { notifierCommande } from "../../lib/notifs-boutique.mjs";
export const prerender = false;
export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!origineValide(request)) return new Response("Requête refusée", { status: 403 });
  const f = await request.formData();
  const brut = String(f.get("panier") ?? "[]");
  const compte = compteCourant(cookies);
  if (!compte) {
    // Le panier reste dans le navigateur : on revient le valider après connexion
    return redirect(`/compte?mode=creer&retour=${encodeURIComponent("/boutique?commander=1")}`, 303);
  }
  try {
    const ref = creerCommande(compte.id, JSON.parse(brut));
    const c = db.prepare("SELECT id FROM commandes WHERE reference = ?").get(ref) as any;
    if (c) await notifierCommande(c.id, "a_payer");
    try { db.prepare("INSERT INTO paniers (compte_id, contenu, maj) VALUES (?, '[]', ?) ON CONFLICT(compte_id) DO UPDATE SET contenu = '[]', maj = excluded.maj").run(compte.id, Date.now()); } catch {}
    return redirect(`/boutique/commande/${ref}?nouvelle=1`, 303);
  } catch (e) {
    return redirect(`/boutique?erreur=${encodeURIComponent((e as Error).message)}`, 303);
  }
};
