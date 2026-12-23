/** Passkeys côté navigateur : dialogue avec /api/passkey. */
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";

export const passkeysDisponibles = () => browserSupportsWebAuthn();

async function appel(corps: unknown) {
  const r = await fetch("/api/passkey", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({ erreur: "Réponse invalide du serveur." }));
  if (!r.ok || j.erreur) throw new Error(j.erreur ?? "Erreur.");
  return j;
}
const annule = (e: any) => e?.name === "NotAllowedError" || e?.name === "AbortError";

/** Connexion (ou second facteur pendant l'étape « mfa ») ; renvoie l'adresse où aller. */
export async function seConnecterAvecPasskey(): Promise<string> {
  const options = await appel({ action: "options-connexion" });
  let reponse;
  try { reponse = await startAuthentication({ optionsJSON: options }); }
  catch (e) { throw new Error(annule(e) ? "Connexion par passkey annulée." : "Ton appareil n'a pas pu utiliser de passkey pour ce site."); }
  return (await appel({ action: "connexion", reponse })).retour;
}

/** Confirme son identité avec une passkey avant de modifier la sécurité du compte */
export async function deverrouillerAvecPasskey(): Promise<void> {
  const options = await appel({ action: "options-deverrouiller" });
  let reponse;
  try { reponse = await startAuthentication({ optionsJSON: options }); }
  catch (e) { throw new Error(annule(e) ? "Confirmation annulée." : "Ton appareil n'a pas pu utiliser de passkey pour ce site."); }
  await appel({ action: "deverrouiller", reponse });
}

/** Ajoute une passkey au compte ; renvoie les codes de secours s'il s'agit du premier second facteur. */
export async function ajouterPasskey(nom?: string): Promise<{ codes: string[] | null; retour: string }> {
  const options = await appel({ action: "options-ajout" });
  let reponse;
  try { reponse = await startRegistration({ optionsJSON: options }); }
  catch (e: any) { throw new Error(e?.name === "InvalidStateError" ? "Cet appareil a déjà une passkey pour ton compte." : annule(e) ? "Création de la passkey annulée." : "Ton appareil n'a pas pu créer de passkey."); }
  return appel({ action: "ajout", reponse, nom });
}

/** Affiche les codes de secours dans un élément, avec un bouton Copier. */
export function montrerCodes(cible: HTMLElement, codes: string[], suite: string) {
  cible.innerHTML = "";
  const titre = document.createElement("h3"); titre.textContent = "Tes codes de secours.";
  const p = document.createElement("p"); p.textContent = "Garde-les en lieu sûr (gestionnaire de mots de passe, papier). Chacun permet une seule connexion si tu perds ton téléphone ou ta passkey. Ils ne seront plus jamais affichés.";
  const ul = document.createElement("ul"); ul.className = "codes";
  for (const c of codes) { const li = document.createElement("li"); li.textContent = c; ul.append(li); }
  const copier = document.createElement("button"); copier.type = "button"; copier.className = "bouton bouton--contour"; copier.textContent = "Copier les codes";
  copier.onclick = () => navigator.clipboard?.writeText(codes.join("\n")).then(() => { copier.textContent = "Copiés ✓"; });
  const aller = document.createElement("a"); aller.className = "bouton bouton--soleil"; aller.href = suite; aller.innerHTML = 'C\'est noté, continuer <span class="fleche">→</span>';
  const actions = document.createElement("div"); actions.className = "codes__actions"; actions.append(copier, aller);
  cible.append(titre, p, ul, actions);
  cible.hidden = false;
}
