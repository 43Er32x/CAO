/**
 * Passkeys, en JSON : { action: "options-connexion" | "connexion" | "options-ajout" | "ajout", reponse?, nom? }.
 * Connexion : sans compte (passkey seule) ou en étape « mfa » (second facteur après le mot de passe).
 * Ajout : compte connecté, ou étape « config » (premier facteur imposé après le mot de passe).
 */
import type { APIRoute } from "astro";
import { db } from "../../lib/db.mjs";
import { compteCourant, etapeCourante, terminerEtape, ouvrirSession, fermerEtape, origineValide, tropDEssais, ipDe, poserDefi, prendreDefi, facteurs, nouveauxCodesSecours, retourSur, confirmationRequise, deverrouiller } from "../../lib/auth.mjs";
import { optionsAjout, verifierAjout, optionsConnexion, verifierConnexion } from "../../lib/passkeys.mjs";
import { alerteSecurite } from "../../lib/notifs-securite.mjs";
import { noter } from "../../lib/journal-auth.mjs";
export const prerender = false;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  if (!origineValide(request)) return json({ erreur: "Requête refusée. Recharge la page." }, 403);
  if (tropDEssais(`passkey:${ipDe(request, clientAddress)}`, 30)) return json({ erreur: "Trop d'essais. Réessaie dans un quart d'heure." }, 429);
  let b: any;
  try { const t = await request.text(); if (t.length > 20_000) throw 0; b = JSON.parse(t); } catch { return json({ erreur: "Requête invalide." }, 400); }
  const etape = etapeCourante(cookies) as any;
  const compte = compteCourant(cookies) as any;
  try {
    switch (b.action) {
      case "options-connexion": {
        const pour = etape?.nature === "mfa" ? etape.compte_id : null;
        const o = await optionsConnexion(pour);
        poserDefi(cookies, { type: "connexion", defi: o.challenge, compte: pour });
        return json(o);
      }
      case "connexion": {
        const d = prendreDefi(cookies);
        if (d?.type !== "connexion") return json({ erreur: "La demande a expiré. Réessaie." }, 400);
        const id = await verifierConnexion(b.reponse, d.defi, d.compte);
        const retour = retourSur(etape?.retour);
        if (d.compte) terminerEtape(cookies, id, ipDe(request, clientAddress)); else { fermerEtape(cookies); ouvrirSession(cookies, id, ipDe(request, clientAddress)); }
        return json({ ok: true, retour });
      }
      // Confirmation d'identité par passkey avant de modifier la sécurité
      case "options-deverrouiller": {
        if (!compte) return json({ erreur: "Connecte-toi d'abord." }, 401);
        const o = await optionsConnexion(compte.id);
        poserDefi(cookies, { type: "deverrouiller", defi: o.challenge, compte: compte.id });
        return json(o);
      }
      case "deverrouiller": {
        const d = prendreDefi(cookies);
        if (!compte || d?.type !== "deverrouiller" || d.compte !== compte.id) return json({ erreur: "La demande a expiré. Réessaie." }, 400);
        await verifierConnexion(b.reponse, d.defi, compte.id);
        deverrouiller(cookies);
        return json({ ok: true });
      }
      case "options-ajout": {
        const qui = compte ?? (etape?.nature === "config" ? { id: etape.compte_id, email: etape.email, prenom: etape.prenom } : null);
        if (!qui) return json({ erreur: "Connecte-toi d'abord." }, 401);
        // Étape « config » : seulement tant que le compte n'a aucun second facteur
        if (!compte && facteurs(qui.id).mfa) return json({ erreur: "Ce compte a déjà un second facteur : reconnecte-toi." }, 403);
        if (compte && confirmationRequise(cookies, compte.id)) return json({ erreur: "Confirme d'abord ton identité (en haut de la page Sécurité)." }, 403);
        const o = await optionsAjout(qui);
        poserDefi(cookies, { type: "ajout", defi: o.challenge, compte: qui.id });
        return json(o);
      }
      case "ajout": {
        const d = prendreDefi(cookies);
        const qui = compte?.id ?? (etape?.nature === "config" ? etape.compte_id : null);
        if (d?.type !== "ajout" || !qui || d.compte !== qui) return json({ erreur: "La demande a expiré. Réessaie." }, 400);
        if (!compte && facteurs(qui).mfa) return json({ erreur: "Ce compte a déjà un second facteur : reconnecte-toi." }, 403);
        if (compte && confirmationRequise(cookies, compte.id)) return json({ erreur: "Confirme d'abord ton identité (en haut de la page Sécurité)." }, 403);
        const premier = !facteurs(qui).mfa;
        await verifierAjout(qui, b.reponse, d.defi, b.nom);
        await alerteSecurite(qui, "passkey_on", { nom: String(b.nom ?? "").slice(0, 60) });
        // Premier second facteur : codes de secours générés et montrés une seule fois
        const codes = premier ? nouveauxCodesSecours(qui) : null;
        if (!compte) terminerEtape(cookies, qui, ipDe(request, clientAddress));
        return json({ ok: true, codes, retour: retourSur(etape?.retour) });
      }
    }
    return json({ erreur: "Action inconnue." }, 400);
  } catch (e: any) {
    if (b.action === "connexion" || b.action === "deverrouiller") noter("passkey", { compteId: compte?.id ?? etape?.compte_id ?? null, ip: ipDe(request, clientAddress) });
    return json({ erreur: /UNIQUE/.test(e?.message) ? "Cette passkey est déjà enregistrée." : e?.message?.startsWith("Passkey") ? e.message : "Passkey refusée. Réessaie." }, 400);
  }
};
