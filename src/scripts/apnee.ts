/** Page « Apnée douce » : minuteur de blocages courts, plafonné selon l'âge. L'âge et la case « quelqu'un est à côté de moi » sont obligatoires. */
import { $, val, ecrire, choix } from "./nage";
import { minuteur, INS, EXP, LIBRE, BLOQUE, type Phase } from "./minuteur";
/** Avant 12 ans : pas d'apnée. De 12 à 14 ans : 20 s au plus, repos toujours d'une minute. Dès 15 ans : 40 s au plus, repos qui raccourcissent. */
const AGES: Record<string, { max: number; depart: number; repos: number[] }> = { enfant: { max: 0, depart: 0, repos: [] }, ado: { max: 20, depart: 15, repos: [60, 60, 60, 60, 60] }, grand: { max: 40, depart: 20, repos: [60, 60, 50, 40, 30] } };
let age = ""; const pret = $<HTMLInputElement>("#r-pret"), tenue = $<HTMLInputElement>("#r-tenue");
const apnee = minuteur("apnee", () => AGES[age].repos.flatMap((r, i): Phase[] => { const tour = i + 1; return [{ x: LIBRE, s: r - 16, r: .35, libre: true, tour }, { x: INS, s: 4, r: .8, tour }, { x: EXP, s: 4, r: 0, tour }, { x: INS, s: 4, r: 1, tour }, { x: BLOQUE, s: Math.min(val("r-tenue"), AGES[age].max), r: 1, tour }, { x: EXP, s: 4, r: 0, tour }]; }));
function accord() {
  const ok = !!age && AGES[age].max > 0; $("#apnee-non").hidden = age !== "enfant"; $("#apnee-oui").hidden = !ok; $("#apnee-coach").hidden = age !== "ado";
  apnee.depart.disabled = !ok || !pret.checked; ecrire("o-tenue", val("r-tenue") + " s");
}
choix("apnee-age", (x) => { age = x; const A = AGES[x]; if (A.max) { tenue.max = String(A.max); tenue.value = String(A.depart); } pret.checked = false; accord(); apnee.arreter(); });
pret.addEventListener("change", () => { accord(); if (!pret.checked) apnee.arreter(); }); tenue.addEventListener("input", () => { accord(); apnee.arreter(); });
accord();
