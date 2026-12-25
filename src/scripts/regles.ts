/** Quiz de la page « Les règles de course » : une réponse par situation, la règle s'affiche, puis le score. */
import { $, $$, tr } from "./nage";

const cas = $$("[data-bonne]"), encore = $<HTMLButtonElement>("#q-encore");
let faits = 0, justes = 0;
cas.forEach((li) => {
  const boutons = [...li.querySelectorAll<HTMLButtonElement>("[data-reponse]")], bloc = li.querySelector<HTMLElement>(".reponse")!, texte = bloc.querySelector("span")!;
  boutons.forEach((b) => b.addEventListener("click", () => {
    if (!texte.hidden) return;
    const juste = b.dataset.reponse === li.dataset.bonne; faits++; if (juste) justes++;
    boutons.forEach((x) => { x.setAttribute("aria-pressed", String(x === b)); x.disabled = x !== b; });
    bloc.className = "reponse " + (juste ? "juste" : "faux"); bloc.querySelector("strong")!.textContent = juste ? tr("Juste.", "Correct.") : tr("Raté.", "Wrong."); texte.hidden = false;
    $("#q-score").textContent = justes + " / " + faits + (faits === cas.length ? tr(" : quiz terminé.", ": quiz complete.") : ""); encore.hidden = false;
  }));
});
encore.addEventListener("click", () => {
  faits = justes = 0; $("#q-score").textContent = ""; encore.hidden = true;
  cas.forEach((li) => { li.querySelectorAll<HTMLButtonElement>("[data-reponse]").forEach((x) => { x.setAttribute("aria-pressed", "false"); x.disabled = false; }); li.querySelector<HTMLElement>(".reponse span")!.hidden = true; });
  $("#quiz").scrollIntoView({ block: "start" });
});
