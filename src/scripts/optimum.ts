/**
 * Réglage de référence des simulateurs : cherche les réglages les plus efficaces, les pose, donne la plage que le modèle ne départage pas et dit ce que coûte un autre réglage.
 * Limite des nages à bras complets : pendant la poussée, la main ne peut reculer par rapport au corps que d'une longueur donnée par le bras. Elle recule de la vitesse du corps, plus une part du dérapage dans l'eau.
 */
import { $, $$, tr, nb, ecrire, poser } from "./nage";

/** Part du dérapage de la main dirigée vers les pieds ; le reste part sur les côtés et vers le fond (hypothèse) */
export const OBLIQUE = .3;
/** Trajet possible de la main par rapport au corps pendant la poussée : 1,30 m pour 1,84 m d'envergure (bras de 0,72 m) */
export const trajetMax = (env: number) => (1.3 * (env - 40)) / 144;
/** Au-delà de 12 % de dépassement, un réglage est dit irréalisable : les gestes varient d'un nageur à l'autre */
export const MARGE_TRAJET = 1.12;
/** Puissance pour bouger bras et jambes : 30 W à 36 cycles/min et 6 battements (Zamparo et al., 2005, crawl à 1,4 m/s), comme le cube de la cadence. Partage 20 / 10 : hypothèse. */
export const membresW = (cad: number, temps: number) => 20 * (cad / 36) ** 3 + 10 * ((temps * cad) / 216) ** 3;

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
  /** Phrase d'un réglage choisi à la main que le modèle juge au moins aussi bon que la référence */
  proche?: () => string;
};
export function optimum(o: Options) {
  const b = $<HTMLButtonElement>("#b-optimum"); let actif = true, meilleur = 0, minuteur = 0, pose = false;
  const dire = () => {
    b.setAttribute("aria-pressed", String(actif)); const a = o.actuel(), p = 1 - a.note / meilleur, defaut = $("[data-defaut][aria-pressed='true']")?.dataset.defaut;
    ecrire("o-optimum", !a.possible ? tr("Réglage irréalisable : la main ou le pied devrait pousser plus loin que la longueur du geste.", "Not possible: the hand or foot would have to push further than the movement is long.") : p > .0005 ? o.perd(p) : defaut ? o.nul?.() ?? tr("Le modèle ne chiffre pas ce défaut : il se voit, mais son coût n'est pas calculé.", "The model does not put a figure on this fault: you can see it, but its cost is not calculated.") : actif || !o.proche ? o.bon() : o.proche());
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
/** Phrases communes : le modèle ne départage pas moins de 2 % de vitesse */
export const proche = () => tr("Équivalent au réglage de référence : l'écart est trop petit pour que le modèle tranche.", "Equivalent to the reference setting: the gap is too small for the model to decide.");
export const perdVitesse = (p: number) => (p < .02 ? tr("Moins de 2 % d'écart avec le réglage de référence : trop peu pour que le modèle tranche.", "Less than 2% from the reference setting: too little for the model to decide.") : tr("Environ ", "About ") + nb(p * 100) + tr(" % moins vite que le réglage de référence, à puissance égale.", "% slower than the reference setting, at equal power."));
