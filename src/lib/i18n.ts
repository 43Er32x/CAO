/**
 * Traduction FR / EN du site public. Les mêmes pages servent les deux langues : /en/club rend la page /club
 * en anglais (voir src/middleware.ts, qui pose Astro.locals.langue et préfixe les liens internes en /en).
 * Usage dans une page : const t = traducteur(langueDe(Astro)); puis {t("Bonjour", "Hello")}.
 */
export type Langue = "fr" | "en";
export const langueDe = (A: { locals: any }): Langue => (A.locals?.langue === "en" ? "en" : "fr");
export const traducteur = (l: Langue) => (fr: string, en: string) => (l === "en" ? en : fr);
/** Locale pour toLocaleDateString / toLocaleString / Intl */
export const localeDe = (l: Langue) => (l === "en" ? "en-GB" : "fr-FR");
/** Chemin interne dans la langue voulue (/club → /en/club). Inutile pour les liens du HTML rendu : le middleware les préfixe déjà. */
export const avecLangue = (l: Langue, chemin: string) => (l === "en" && chemin.startsWith("/") && !/^\/en(\/|$)/.test(chemin) ? (chemin === "/" ? "/en" : "/en" + chemin) : chemin);
/** Date ISO → « 12 octobre 2013 » / « 12 October 2013 » */
export const dateLongue = (l: Langue, d: string | Date, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) => new Date(d).toLocaleDateString(localeDe(l), opts);

/** Épreuves FFN : « 100 Bra. », « 50 Nage Libre Dames », « 4x50 4 Nages Messieurs » → anglais */
const EPREUVES: [RegExp, string][] = [
  [/\bNage Libre\b/gi, "Freestyle"], [/\bNL\b/g, "Free"],
  [/\b4 Nages\b/gi, "IM"], [/\b4 N\./g, "IM"],
  [/\bBrasse\b/gi, "Breaststroke"], [/\bBra\./g, "Breast"],
  [/\bPapillon\b/gi, "Butterfly"], [/\bPap\./g, "Fly"],
  [/\bDos\b/g, "Back"],
  [/\bMessieurs\b/g, "Men"], [/\bDames\b/g, "Women"], [/\bMixte\b/g, "Mixed"],
];
export const traduireEpreuve = (l: Langue, e: string) => (l === "en" ? EPREUVES.reduce((s, [re, en]) => s.replace(re, en), e ?? "") : e);
/** Noms de nage longs (« Nage libre », « Brasse »…) */
const NAGES_EN: Record<string, string> = { "nage libre": "freestyle", dos: "backstroke", brasse: "breaststroke", papillon: "butterfly", "4 nages": "individual medley" };
export const traduireNage = (l: Langue, n: string) => {
  if (l !== "en" || !n) return n;
  const en = NAGES_EN[n.toLowerCase()];
  return en ? (n[0] === n[0].toUpperCase() ? en[0].toUpperCase() + en.slice(1) : en) : n;
};
/** Phases FFN : « Séries », « Finale A », « Séries : 12 ans », « Séries : 15 ans et plus », « Hors-Concours » */
const PHASES: [RegExp, string][] = [
  [/Premières séries/gi, "First heats"], [/Demi-finales?/gi, "Semi-final"], [/Finales?/gi, "Final"], [/Séries/gi, "Heats"],
  [/Hors-Concours/gi, "Exhibition"], [/(\d+)\s*ans et plus/gi, "$1 & over"], [/(\d+)-(\d+) ans/gi, "ages $1-$2"], [/(\d+) ans/gi, "age $1"],
];
export const traduirePhase = (l: Langue, p: string) => (l === "en" ? PHASES.reduce((s, [re, en]) => s.replace(re, en), p ?? "") : p);
/** Saison « 2026-27 » identique dans les deux langues ; « Saison » → « Season » via t() */
