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

/* Sur téléphone, les deux vues se suivent : un défaut de croisement ou de largeur se voit mieux sur la deuxième */
document.querySelectorAll<HTMLButtonElement>("[data-defaut]").forEach((b) => b.addEventListener("click", () => {
  const e = document.querySelector<HTMLElement>("#ecrans"); if (e && e.scrollWidth > e.clientWidth + 20) e.scrollTo({ left: b.dataset.defaut === "croise" ? e.scrollWidth : 0, behavior: "smooth" });
}));

/* Sur téléphone, le bandeau des pages glisse de côté : la page ouverte est amenée au milieu */
const bandeau = document.querySelector<HTMLElement>(".nages"), ici = bandeau?.querySelector<HTMLElement>("[aria-current]");
if (bandeau && ici) { const a = bandeau.getBoundingClientRect(), b = ici.getBoundingClientRect(); bandeau.scrollLeft += b.left - a.left - (a.width - b.width) / 2; }
/* Tableaux affichés en fiches sur téléphone : chaque case reprend le titre de sa colonne */
document.querySelectorAll<HTMLTableElement>(".saisie, .bilan, .compare--pile").forEach((t) => {
  const titres = [...(t.tHead?.rows[0]?.cells ?? [])].map((c) => c.textContent!.trim());
  [...t.tBodies].forEach((b) => [...b.rows].forEach((l) => [...l.cells].forEach((c, i) => { if (c.tagName === "TD" && !c.dataset.l && titres[i]) c.dataset.l = titres[i]; })));
});
