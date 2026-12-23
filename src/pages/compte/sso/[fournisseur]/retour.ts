/**
 * Retour du fournisseur SSO (GET, ou POST pour Apple). Identité déjà connue : connexion. Mode « lier » : rattachement au
 * compte connecté. Email déjà utilisé : rattachement automatique seulement si le fournisseur garantit l'adresse (Google,
 * Apple), sinon il faut se connecter puis relier depuis « Sécurité ». Sinon : création du compte, sans mot de passe.
 */
import type { APIRoute } from "astro";
import { db } from "../../../../lib/db.mjs";
import { FOURNISSEURS, terminer } from "../../../../lib/sso.mjs";
import { compteCourant, ouvrirSession, fermerEtape, retourSur } from "../../../../lib/auth.mjs";
import { alerteSecurite } from "../../../../lib/notifs-securite.mjs";
export const prerender = false;

const traiter: APIRoute = async ({ params, request, url, cookies, redirect }) => {
  const cle = String(params.fournisseur);
  if (!(FOURNISSEURS as any)[cle]) return redirect("/compte?sso=indisponible", 303);
  const champs = request.method === "POST" ? await request.formData() : url.searchParams;
  if (champs.get("error")) return redirect("/compte?sso=annule", 303);
  let p: any;
  try { p = await terminer(cookies, cle, { code: champs.get("code"), state: champs.get("state"), utilisateur: champs.get("user") }); }
  catch { return redirect("/compte?sso=expire", 303); }
  const identite = db.prepare("SELECT compte_id FROM identites WHERE fournisseur = ? AND sujet = ?").get(cle, p.sujet) as any;
  const courant = compteCourant(cookies);

  if (p.lier && courant) {
    if (identite && identite.compte_id !== courant.id) return redirect(`/compte/securite?sso=deja&f=${cle}`, 303);
    if (!identite) { db.prepare("INSERT INTO identites (fournisseur, sujet, compte_id, email) VALUES (?, ?, ?, ?)").run(cle, p.sujet, courant.id, p.email); await alerteSecurite(courant.id, "sso_lie", { fournisseur: cle, email: p.email }); }
    return redirect(`/compte/securite?sso=lie&f=${cle}`, 303);
  }
  if (identite) {
    fermerEtape(cookies); ouvrirSession(cookies, identite.compte_id);
    return redirect(retourSur(p.retour), 303);
  }
  if (!p.email) return redirect("/compte?sso=sansemail", 303);
  const existant = db.prepare("SELECT id FROM comptes WHERE email = ?").get(p.email) as any;
  if (existant) {
    if (!p.emailVerifie) return redirect(`/compte?sso=email&f=${cle}`, 303);
    db.prepare("INSERT INTO identites (fournisseur, sujet, compte_id, email) VALUES (?, ?, ?, ?)").run(cle, p.sujet, existant.id, p.email);
    await alerteSecurite(existant.id, "sso_lie", { fournisseur: cle, email: p.email });
    fermerEtape(cookies); ouvrirSession(cookies, existant.id);
    return redirect(retourSur(p.retour), 303);
  }
  const r = db.prepare("INSERT INTO comptes (email, prenom, hash) VALUES (?, '', '')").run(p.email);
  const id = Number(r.lastInsertRowid);
  db.prepare("INSERT INTO identites (fournisseur, sujet, compte_id, email) VALUES (?, ?, ?, ?)").run(cle, p.sujet, id, p.email);
  fermerEtape(cookies); ouvrirSession(cookies, id);
  const retour = retourSur(p.retour);
  return redirect(retour === "/compte/nageurs" ? "/compte/nageurs?bienvenue=1" : retour, 303);
};
export const GET = traiter;
export const POST = traiter;
