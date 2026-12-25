/**
 * Nage la plus efficace : cherche les réglages qui vont le plus vite à effort égal, les pose dans le simulateur et dit ce que coûte un autre réglage.
 * Limite commune : la main et le pied ne peuvent pousser que sur une longueur limitée (durée de poussée × vitesse ≤ celle du nageur de référence). Sans elle, le calcul choisirait une cadence absurde.
 */
import { $, $$, tr, nb, ecrire, poser } from "./nage";

/** Levier : nom, minimum, maximum, pas */
export type Levier = [string, number, number, number];
/** Recherche par pas de plus en plus fins, un ou deux leviers à la fois. La note est à maximiser ; un réglage impossible reçoit une note proche de 0. */
export function chercher(depart: Record<string, number>, note: (x: Record<string, number>) => number, L: Levier[]) {
  let x = { ...depart }, n = note(x);
  for (const gros of [6, 3, 1]) for (let tour = 0; tour < 40; tour++) {
    let y = x, m = n;
    const essai = (d: [number, number][]) => { const z = { ...x }; for (const [i, s] of d) { const [k, a, b, p] = L[i]; z[k] = Math.max(a, Math.min(b, Math.round((x[k] + s * gros * p) / p) * p)); } const v = note(z); if (v > m * 1.00005) { m = v; y = z; } };
    for (let i = 0; i < L.length; i++) for (const s of [-1, 1]) { essai([[i, s]]); for (let j = i + 1; j < L.length; j++) for (const u of [-1, 1]) essai([[i, s], [j, u]]); }
    if (y === x) break; x = y; n = m;
  }
  return { x, n };
}

type Options = {
  /** Curseurs réglés par le calcul, et curseurs qui changent le nageur ou l'effort (le calcul est alors refait) */
  leviers: string[]; autres: string[];
  /** Boutons qui remplacent le réglage, et boutons après lesquels il faut recalculer */
  quitte?: string; refait?: string;
  /** Meilleurs réglages : valeurs des curseurs et note */
  calculer: () => { valeurs: Record<string, number>; note: number; poser?: () => void };
  /** Note du réglage affiché, défaut compris */
  actuel: () => { note: number; possible: boolean };
  maj: () => void;
  /** Phrase quand le meilleur réglage est affiché, puis quand un autre réglage perd « p » (part de la note) */
  bon: () => string; perd: (p: number) => string;
  /** Phrase d'un défaut sans perte calculée, si le modèle le chiffre quand même */
  nul?: () => string;
};
export function optimum(o: Options) {
  const b = $<HTMLButtonElement>("#b-optimum"); let actif = true, meilleur = 0, minuteur = 0, pose = false;
  const dire = () => {
    b.setAttribute("aria-pressed", String(actif)); const a = o.actuel(), p = 1 - a.note / meilleur;
    ecrire("o-optimum", !a.possible ? tr("Réglage irréalisable : il faudrait pousser l'eau plus loin que la longueur du geste.", "Not possible: you would have to push the water further than the stroke is long.") : p > .0005 ? o.perd(p) : $("[data-defaut][aria-pressed='true']")?.dataset.defaut ? o.nul?.() ?? tr("Le modèle ne chiffre pas ce défaut : il se voit, mais son coût n'est pas calculé.", "The model does not put a figure on this fault: you can see it, but its cost is not calculated.") : o.bon());
  };
  const refaire = () => {
    const r = o.calculer(); meilleur = r.note;
    if (actif) { pose = true; for (const k in r.valeurs) poser(k, r.valeurs[k]); r.poser?.(); o.maj(); pose = false; }
    dire();
  };
  const bientot = () => { clearTimeout(minuteur); minuteur = window.setTimeout(refaire, 160); };
  b.addEventListener("click", () => { actif = true; refaire(); });
  o.leviers.forEach((i) => $("#" + i).addEventListener("input", () => { actif = false; dire(); }));
  o.autres.forEach((i) => $("#" + i).addEventListener("input", bientot));
  if (o.quitte) $$(o.quitte).forEach((e) => e.addEventListener("click", () => { if (!pose) { actif = false; bientot(); } }));
  if (o.refait) $$(o.refait).forEach((e) => e.addEventListener("click", bientot));
  $$("[data-defaut]").forEach((e) => e.addEventListener("click", dire));
  refaire(); return refaire;
}
/** Phrase commune : vitesse perdue à puissance égale */
export const perdVitesse = (p: number) => (p < .01 ? tr("Presque aussi rapide : moins de 1 % d'écart avec la nage la plus efficace, à puissance égale.", "Almost as fast: less than 1% from the most efficient stroke, at equal power.") : tr("Environ ", "About ") + nb(p * 100) + tr(" % moins vite que la nage la plus efficace, à puissance égale.", "% slower than the most efficient stroke, at equal power."));
