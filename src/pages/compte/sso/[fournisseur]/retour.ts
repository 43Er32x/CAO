/**
 * Retour du fournisseur SSO (GET, ou POST pour Apple). Identité déjà connue : connexion. Mode « lier » : rattachement au
 * compte connecté. Email déjà utilisé : rattachement automatique seulement si le fournisseur garantit l'adresse (Google,
 * Apple), sinon il faut se connecter puis relier depuis « Sécurité ». Sinon : création du compte, sans mot de passe.
 */
import type { APIRoute } from "astro";
import { db } from "../../../../lib/db.mjs";
import { FOURNISSEURS, terminer } from "../../../../lib/sso.mjs";
import { compteCourant, ouvrirSession, fermerEtape, retourSur, facteurs, apresMotDePasse, marquerEmailVerifie, reinitialiserAcces, ipDe } from "../../../../lib/auth.mjs";
import { alerteSecurite } from "../../../../lib/notifs-securite.mjs";
import { souhaiterBienvenue } from "../../../../lib/notifs.mjs";
export const prerender = false;

/** Ouvre la session, ou passe par le second facteur si le compte en a un (passkey, appli) */
const entrer = (cookies: any, compteId: number, retour: string, ip: string) => {
  fermerEtape(cookies);
  if (facteurs(compteId).mfa) return apresMotDePasse(cookies, compteId, retour);
  ouvrirSession(cookies, compteId, ip);
  return retour;
};
const traiter: APIRoute = async ({ params, request, url, cookies, redirect, clientAddress }) => {
  const ip = ipDe(request, clientAddress);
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
    if (!identite) {
      db.prepare("INSERT INTO identites (fournisseur, sujet, compte_id, email) VALUES (?, ?, ?, ?)").run(cle, p.sujet, courant.id, p.email);
      if (p.emailVerifie && p.email && p.email === String(courant.email).toLowerCase()) marquerEmailVerifie(courant.id);
      await alerteSecurite(courant.id, "sso_lie", { fournisseur: cle, email: p.email });
    }
    return redirect(`/compte/securite?sso=lie&f=${cle}`, 303);
  }
  if (identite) return redirect(entrer(cookies, identite.compte_id, retourSur(p.retour), ip), 303);
  if (!p.email) return redirect("/compte?sso=sansemail", 303);
  const existant = db.prepare("SELECT id, email_verifie FROM comptes WHERE email = ?").get(p.email) as any;
  if (existant) {
    if (!p.emailVerifie) return redirect(`/compte?sso=email&f=${cle}`, 303);
    // Adresse jamais prouvée : le compte a pu être créé par quelqu'un d'autre avec cette adresse.
    // Le propriétaire de l'adresse (prouvé par Google/Apple) le récupère : anciens moyens de connexion effacés.
    if (!existant.email_verifie) reinitialiserAcces(existant.id);
    db.prepare("INSERT INTO identites (fournisseur, sujet, compte_id, email) VALUES (?, ?, ?, ?)").run(cle, p.sujet, existant.id, p.email);
    marquerEmailVerifie(existant.id);
    await alerteSecurite(existant.id, "sso_lie", { fournisseur: cle, email: p.email });
    return redirect(entrer(cookies, existant.id, retourSur(p.retour), ip), 303);
  }
  const r = db.prepare("INSERT INTO comptes (email, prenom, hash, email_verifie) VALUES (?, '', '', ?)").run(p.email, p.emailVerifie ? 1 : 0);
  const id = Number(r.lastInsertRowid);
  db.prepare("INSERT INTO identites (fournisseur, sujet, compte_id, email) VALUES (?, ?, ?, ?)").run(cle, p.sujet, id, p.email);
  souhaiterBienvenue(id);
  fermerEtape(cookies); ouvrirSession(cookies, id, ip);
  const retour = retourSur(p.retour);
  return redirect(retour === "/compte/nageurs" ? "/compte/nageurs?bienvenue=1" : retour, 303);
};
export const GET = traiter;
export const POST = traiter;
