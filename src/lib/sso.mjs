/**
 * Connexion par Google, Apple, Microsoft et Facebook (OAuth 2.0 / OpenID Connect, flux « code » avec state, PKCE et nonce).
 * Un fournisseur n'apparaît que si ses identifiants sont définis dans l'environnement :
 *   CAO_GOOGLE_ID, CAO_GOOGLE_SECRET · CAO_MICROSOFT_ID, CAO_MICROSOFT_SECRET · CAO_FACEBOOK_ID, CAO_FACEBOOK_SECRET
 *   CAO_APPLE_ID (Services ID), CAO_APPLE_EQUIPE (Team ID), CAO_APPLE_CLE_ID (Key ID), CAO_APPLE_CLE (clé .p8, PEM)
 * Adresse de retour à déclarer chez chaque fournisseur : <CAO_URL>/compte/sso/<fournisseur>/retour
 */
import { randomBytes, createHash, createPrivateKey, sign } from "node:crypto";
import { SITE } from "./auth.mjs";

const env = (k) => process.env[k]?.trim() || "";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const lireJwt = (jwt) => JSON.parse(Buffer.from(String(jwt).split(".")[1] ?? "", "base64url").toString("utf8"));

function secretApple() {
  const maintenant = Math.floor(Date.now() / 1000);
  const entete = b64({ alg: "ES256", kid: env("CAO_APPLE_CLE_ID") });
  const corps = b64({ iss: env("CAO_APPLE_EQUIPE"), iat: maintenant, exp: maintenant + 300, aud: "https://appleid.apple.com", sub: env("CAO_APPLE_ID") });
  const cle = createPrivateKey(env("CAO_APPLE_CLE").replace(/\\n/g, "\n"));
  const sig = sign("sha256", Buffer.from(`${entete}.${corps}`), { key: cle, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${entete}.${corps}.${sig}`;
}

export const FOURNISSEURS = {
  google: {
    nom: "Google", actif: () => !!(env("CAO_GOOGLE_ID") && env("CAO_GOOGLE_SECRET")),
    autorisation: "https://accounts.google.com/o/oauth2/v2/auth", jeton: "https://oauth2.googleapis.com/token",
    id: () => env("CAO_GOOGLE_ID"), secret: () => env("CAO_GOOGLE_SECRET"), portee: "openid email profile", pkce: true,
    extra: { prompt: "select_account" },
    async profil(j) {
      const u = await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${j.access_token}` } })).json();
      return { sujet: u.sub, email: u.email, emailVerifie: u.email_verified === true, prenom: u.given_name || u.name, nonce: j.id_token ? lireJwt(j.id_token).nonce : null };
    },
  },
  apple: {
    nom: "Apple", actif: () => !!(env("CAO_APPLE_ID") && env("CAO_APPLE_EQUIPE") && env("CAO_APPLE_CLE_ID") && env("CAO_APPLE_CLE")),
    autorisation: "https://appleid.apple.com/auth/authorize", jeton: "https://appleid.apple.com/auth/token",
    id: () => env("CAO_APPLE_ID"), secret: secretApple, portee: "name email", pkce: false,
    // Apple renvoie le code par un POST depuis appleid.apple.com (le cookie d'état doit donc être SameSite=None)
    extra: { response_mode: "form_post" }, formPost: true,
    async profil(j, utilisateur) {
      // id_token reçu directement d'Apple en TLS, en échange de notre secret client : ses champs sont fiables
      const c = lireJwt(j.id_token);
      return { sujet: c.sub, email: c.email, emailVerifie: c.email_verified === true || c.email_verified === "true", prenom: utilisateur?.name?.firstName, nonce: c.nonce };
    },
  },
  microsoft: {
    nom: "Microsoft", actif: () => !!(env("CAO_MICROSOFT_ID") && env("CAO_MICROSOFT_SECRET")),
    autorisation: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", jeton: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    id: () => env("CAO_MICROSOFT_ID"), secret: () => env("CAO_MICROSOFT_SECRET"), portee: "openid email profile", pkce: true,
    extra: { prompt: "select_account" },
    async profil(j) {
      const u = await (await fetch("https://graph.microsoft.com/oidc/userinfo", { headers: { authorization: `Bearer ${j.access_token}` } })).json();
      // Microsoft ne garantit pas que l'adresse a été vérifiée : jamais de rattachement automatique par l'email
      return { sujet: u.sub, email: u.email, emailVerifie: false, prenom: u.given_name || u.name, nonce: j.id_token ? lireJwt(j.id_token).nonce : null };
    },
  },
  facebook: {
    nom: "Facebook", actif: () => !!(env("CAO_FACEBOOK_ID") && env("CAO_FACEBOOK_SECRET")),
    autorisation: "https://www.facebook.com/dialog/oauth", jeton: "https://graph.facebook.com/oauth/access_token",
    id: () => env("CAO_FACEBOOK_ID"), secret: () => env("CAO_FACEBOOK_SECRET"), portee: "email public_profile", pkce: true, sansNonce: true,
    async profil(j) {
      const u = await (await fetch(`https://graph.facebook.com/me?fields=id,first_name,email&access_token=${encodeURIComponent(j.access_token)}`)).json();
      return { sujet: u.id, email: u.email, emailVerifie: false, prenom: u.first_name };
    },
  },
};
export const fournisseursActifs = () => Object.entries(FOURNISSEURS).filter(([, f]) => f.actif()).map(([cle, f]) => ({ cle, nom: f.nom }));
export const urlRetour = (cle) => `${SITE}/compte/sso/${cle}/retour`;

const COOKIE = "cao_sso";
/** Démarre la connexion : état gardé 10 minutes dans un cookie httpOnly, renvoie l'adresse du fournisseur. */
export function demarrer(cookies, cle, { retour, lier }) {
  const f = FOURNISSEURS[cle];
  const etat = { cle, state: randomBytes(24).toString("base64url"), nonce: randomBytes(24).toString("base64url"), verifier: f.pkce ? randomBytes(48).toString("base64url") : null, retour, lier: !!lier };
  cookies.set(COOKIE, Buffer.from(JSON.stringify(etat)).toString("base64url"), { path: "/compte/sso", httpOnly: true, secure: true, sameSite: f.formPost ? "none" : "lax", maxAge: 600 });
  const p = new URLSearchParams({ client_id: f.id(), redirect_uri: urlRetour(cle), response_type: "code", scope: f.portee, state: etat.state, ...(f.sansNonce ? {} : { nonce: etat.nonce }), ...(f.extra ?? {}) });
  if (etat.verifier) { p.set("code_challenge", createHash("sha256").update(etat.verifier).digest("base64url")); p.set("code_challenge_method", "S256"); }
  return `${f.autorisation}?${p}`;
}
/** Termine la connexion : vérifie l'état, échange le code, lit le profil. */
export async function terminer(cookies, cle, { code, state, utilisateur }) {
  const f = FOURNISSEURS[cle];
  let etat = null;
  try { etat = JSON.parse(Buffer.from(cookies.get(COOKIE)?.value ?? "", "base64url").toString("utf8")); } catch {}
  cookies.delete(COOKIE, { path: "/compte/sso" });
  if (!f?.actif() || !etat || etat.cle !== cle || !state || etat.state !== state || !code) throw new Error("La connexion a expiré ou a été interrompue. Réessaie.");
  const corps = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: urlRetour(cle), client_id: f.id(), client_secret: f.secret() });
  if (etat.verifier) corps.set("code_verifier", etat.verifier);
  const r = await fetch(f.jeton, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: corps, signal: AbortSignal.timeout(15_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token && !j.id_token) throw new Error(`${f.nom} a refusé la connexion.`);
  let u = null;
  try { u = typeof utilisateur === "string" && utilisateur ? JSON.parse(utilisateur) : null; } catch {}
  const profil = await f.profil(j, u);
  if (!profil?.sujet) throw new Error(`${f.nom} n'a pas renvoyé d'identifiant.`);
  if (!f.sansNonce && profil.nonce !== undefined && profil.nonce !== null && profil.nonce !== etat.nonce) throw new Error("Réponse de connexion invalide.");
  return { ...profil, sujet: String(profil.sujet), email: profil.email ? String(profil.email).toLowerCase() : null, retour: etat.retour, lier: etat.lier };
}
