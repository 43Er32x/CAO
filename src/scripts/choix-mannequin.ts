/** Boutons « Homme, Femme, Enfant » : change le mannequin de toutes les toiles de la page et garde le choix sur l'appareil. */
import { choisirForme, formeChoisie } from "./mannequin";
const boutons = [...document.querySelectorAll<HTMLButtonElement>("[data-mannequin]")];
const montrer = (f: string) => boutons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mannequin === f)));
montrer(formeChoisie());
boutons.forEach((b) => b.addEventListener("click", () => { choisirForme(b.dataset.mannequin!); montrer(b.dataset.mannequin!); }));
