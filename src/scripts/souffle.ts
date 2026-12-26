/** Page « Souffle » : deux exercices de respiration sans blocage. */
import { $$, choix } from "./nage";
import { minuteur, INS, EXP, type Phase } from "./minuteur";
const cycle = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i): Phase[] => [{ x: INS, s: a, r: 1, tour: i + 1 }, { x: EXP, s: b, r: 0, tour: i + 1 }]).flat();
let prog = "calme";
const souffle = minuteur("souffle", () => (prog === "calme" ? cycle(18, 4, 6) : cycle(10, 4, 8)));
choix("souffle", (x) => { prog = x; $$("[data-dit]").forEach((e) => { e.hidden = e.dataset.dit !== x; }); souffle.arreter(); });

/* Un rappel ouvre directement le bon exercice (?souffle=calme ou long) */
const demande = new URLSearchParams(location.search).get("souffle"); $$("[data-souffle]").find((b) => b.dataset.souffle === demande)?.click();
