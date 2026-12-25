/** Version simple ou complète des pages /nages. Le choix reste sur l'appareil ; un lien direct vers une partie avancée ouvre la version complète. */
const page = document.querySelector<HTMLElement>(".technique")!, CLE = "cao-nages-niveau";
const boutons = [...document.querySelectorAll<HTMLButtonElement>("[data-niveau-choix]")];
function appliquer(n: string) {
  page.dataset.niveau = n;
  boutons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.niveauChoix === n)));
  dispatchEvent(new Event("resize")); // les graphiques qui viennent d'apparaître se redessinent à la bonne taille
}
function cible() { try { return location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null; } catch { return null; } }
function suivreLien() { const c = cible(); if (c?.closest(".expert") && page.dataset.niveau !== "expert") { appliquer("expert"); c.scrollIntoView(); } }
let garde: string | null = null; try { garde = localStorage.getItem(CLE); } catch { /* stockage bloqué : version simple */ }
appliquer(garde === "expert" ? "expert" : "simple"); suivreLien(); addEventListener("hashchange", suivreLien);
boutons.forEach((b) => b.addEventListener("click", () => {
  const n = b.dataset.niveauChoix!; appliquer(n); try { localStorage.setItem(CLE, n); } catch { /* le choix vaut pour cette page */ }
  if (b.dataset.vers) document.getElementById(b.dataset.vers)?.scrollIntoView();
}));
