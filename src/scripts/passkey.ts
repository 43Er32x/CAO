/** Passkeys côté navigateur : dialogue avec /api/passkey. */
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { avecLangue, traducteur, type Langue } from "../lib/i18n";
import { traduireMessage } from "../lib/i18n-messages";

const langue: Langue = document.documentElement.lang === "en" ? "en" : "fr";
const t = traducteur(langue);
/** Chemin local dans la langue de la page (/en devant en anglais, sauf /console) : le navigateur n'a pas le préfixe automatique du middleware */
export const cheminLangue = (u: string) => (/^\/console(?:[\/?#]|$)/.test(u) ? u : avecLangue(langue, u));

export const passkeysDisponibles = () => browserSupportsWebAuthn();

async function appel(corps: unknown) {
  const r = await fetch("/api/passkey", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({ erreur: "Réponse invalide du serveur." }));
  if (!r.ok || j.erreur) throw new Error(traduireMessage(langue, j.erreur ?? "Erreur."));
  return j;
}
const annule = (e: any) => e?.name === "NotAllowedError" || e?.name === "AbortError";

/** Connexion (ou second facteur pendant l'étape « mfa ») ; renvoie l'adresse où aller. */
export async function seConnecterAvecPasskey(): Promise<string> {
  const options = await appel({ action: "options-connexion" });
  let reponse;
  try { reponse = await startAuthentication({ optionsJSON: options }); }
  catch (e) { throw new Error(annule(e) ? t("Connexion par passkey annulée.", "Passkey sign-in cancelled.") : t("Ton appareil n'a pas pu utiliser de passkey pour ce site.", "Your device could not use a passkey for this site.")); }
  return cheminLangue((await appel({ action: "connexion", reponse })).retour);
}

/** Confirme son identité avec une passkey avant de modifier la sécurité du compte */
export async function deverrouillerAvecPasskey(): Promise<void> {
  const options = await appel({ action: "options-deverrouiller" });
  let reponse;
  try { reponse = await startAuthentication({ optionsJSON: options }); }
  catch (e) { throw new Error(annule(e) ? t("Confirmation annulée.", "Confirmation cancelled.") : t("Ton appareil n'a pas pu utiliser de passkey pour ce site.", "Your device could not use a passkey for this site.")); }
  await appel({ action: "deverrouiller", reponse });
}

/** Ajoute une passkey au compte ; renvoie les codes de secours s'il s'agit du premier second facteur. */
export async function ajouterPasskey(nom?: string): Promise<{ codes: string[] | null; retour: string }> {
  const options = await appel({ action: "options-ajout" });
  let reponse;
  try { reponse = await startRegistration({ optionsJSON: options }); }
  catch (e: any) { throw new Error(e?.name === "InvalidStateError" ? t("Cet appareil a déjà une passkey pour ton compte.", "This device already has a passkey for your account.") : annule(e) ? t("Création de la passkey annulée.", "Passkey creation cancelled.") : t("Ton appareil n'a pas pu créer de passkey.", "Your device could not create a passkey.")); }
  const r = await appel({ action: "ajout", reponse, nom });
  return { ...r, retour: cheminLangue(r.retour) };
}

/** Affiche les codes de secours dans un élément, avec un bouton Copier. */
export function montrerCodes(cible: HTMLElement, codes: string[], suite: string) {
  cible.innerHTML = "";
  const titre = document.createElement("h3"); titre.textContent = t("Tes codes de secours.", "Your backup codes.");
  const p = document.createElement("p"); p.textContent = t("Garde-les en lieu sûr (gestionnaire de mots de passe, papier). Chacun permet une seule connexion si tu perds ton téléphone ou ta passkey. Ils ne seront plus jamais affichés.", "Keep them somewhere safe (password manager, paper). Each one lets you sign in once if you lose your phone or passkey. They will never be shown again.");
  const ul = document.createElement("ul"); ul.className = "codes";
  for (const c of codes) { const li = document.createElement("li"); li.textContent = c; ul.append(li); }
  const copier = document.createElement("button"); copier.type = "button"; copier.className = "bouton bouton--contour"; copier.textContent = t("Copier les codes", "Copy the codes");
  copier.onclick = () => navigator.clipboard?.writeText(codes.join("\n")).then(() => { copier.textContent = t("Copiés ✓", "Copied ✓"); });
  const aller = document.createElement("a"); aller.className = "bouton bouton--soleil"; aller.href = cheminLangue(suite); aller.innerHTML = t("C'est noté, continuer", "I've saved them, continue") + ' <span class="fleche">→</span>';
  const actions = document.createElement("div"); actions.className = "codes__actions"; actions.append(copier, aller);
  cible.append(titre, p, ul, actions);
  cible.hidden = false;
}
