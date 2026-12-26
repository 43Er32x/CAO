/** Page « Préparation physique » : choix et démonstration des exercices, avec le geste juste ou l'erreur à éviter. */
import { $, $$, tr, ecrire, calme, choix } from "./nage";
import { dessinerExo, duree, aFaute } from "./exos";

let exo = "squat", temps = 0, joue = !calme, faux = false, fam = "tout", mat = "tout";
const toile = $<HTMLCanvasElement>("#c-exo"), puces = $$<HTMLButtonElement>("[data-exo]"), erreur = $<HTMLButtonElement>("#b-erreur"), vus = new Set<Element>();
const dessiner = () => dessinerExo(toile, exo, temps, faux);
const montrerErreur = (x: boolean) => { faux = x; erreur.setAttribute("aria-pressed", String(x)); erreur.textContent = x ? tr("Voir le bon geste", "Show it done right") : tr("Voir l'erreur", "Show the mistake"); if (calme) temps = duree(exo) * .45; dessiner(); };
export function montrer(id: string, bouger = false) {
  exo = id; temps = calme ? duree(id) * .45 : 0; erreur.hidden = !aFaute(id); puces.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.exo === id))); $$("[data-fiche]").forEach((f) => { f.hidden = f.dataset.fiche !== id; });
  const puce = puces.find((b) => b.dataset.exo === id)!, bande = puce.parentElement!; if (bande.scrollWidth > bande.clientWidth) { const a = bande.getBoundingClientRect(), b = puce.getBoundingClientRect(); bande.scrollBy({ left: b.left - a.left - (a.width - b.width) / 2, behavior: calme ? "auto" : "smooth" }); }
  ecrire("nom-exo", nomExo(id)); montrerErreur(false); if (bouger) { fam = mat = "tout"; for (const n of ["famille", "materiel"]) $$("[data-" + n + "]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-" + n) === "tout"))); filtrer(); $("#exercices").scrollIntoView({ behavior: calme ? "auto" : "smooth" }); }
}
export const nomExo = (id: string) => puces.find((b) => b.dataset.exo === id)!.textContent!;
export const infoExo = (id: string) => { const b = puces.find((p) => p.dataset.exo === id)!; return { mat: Number(b.dataset.mat), min: Number(b.dataset.min) }; };
function filtrer() {
  let premier = ""; puces.forEach((b) => { const ok = (fam === "tout" || b.dataset.fam === fam) && (mat === "tout" || Number(b.dataset.mat) <= Number(mat)); b.hidden = !ok; if (ok && !premier) premier = b.dataset.exo!; });
  $("#aucun").hidden = !!premier; if (premier && puces.find((b) => b.dataset.exo === exo)!.hidden) montrer(premier);
}
puces.forEach((b) => b.addEventListener("click", () => { montrer(b.dataset.exo!); if (!vus.has(toile)) toile.scrollIntoView({ block: "center", behavior: calme ? "auto" : "smooth" }); }));
$$("[data-voir]").forEach((b) => b.addEventListener("click", () => montrer(b.dataset.voir!, true)));
choix("famille", (x) => { fam = x; filtrer(); }); choix("materiel", (x) => { mat = x; filtrer(); });
erreur.addEventListener("click", () => montrerErreur(!faux));
const lecture = $("#b-exo"), etiquette = () => { lecture.textContent = joue ? tr("Pause", "Pause") : tr("Lecture", "Play"); };
lecture.addEventListener("click", () => { joue = !joue; etiquette(); }); etiquette();

/* Boucle : ne dessine que si la démonstration est à l'écran */
new IntersectionObserver((l) => l.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)))).observe(toile);
let avant = performance.now();
function boucle(now: number) { const dt = Math.min(.1, (now - avant) / 1000); avant = now; if (joue && vus.has(toile)) { temps += dt; dessiner(); } requestAnimationFrame(boucle); }
addEventListener("resize", dessiner); montrer("squat"); requestAnimationFrame(boucle);
/* Un lien peut ouvrir un exercice précis (?exo=battements) */
const voulu = new URLSearchParams(location.search).get("exo"); if (voulu && puces.some((b) => b.dataset.exo === voulu)) montrer(voulu);
