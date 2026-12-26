/** Minuteur de respiration et d'apnée douce de la page « Préparation physique ». Le blocage est plafonné selon l'âge et aucun temps n'est enregistré. */
import { $, $$, tr, val, ecrire, TAU, LAGON, SOLEIL, DOUX, preparer, choix } from "./nage";

type Phase = { x: string; s: number; r: number; libre?: boolean; tour: number }; // texte, secondes, taille du cercle à la fin (0 à 1)
const INS = tr("Inspire", "Breathe in"), EXP = tr("Souffle", "Breathe out"), LIBRE = tr("Respire normalement", "Breathe normally"), BLOQUE = tr("Bloque, relâché", "Hold, relaxed");
/** Avant 12 ans : pas d'apnée. De 12 à 14 ans : 20 s au plus, repos toujours d'une minute. Dès 15 ans : 40 s au plus, repos qui raccourcissent. */
const AGES: Record<string, { max: number; depart: number; repos: number[] }> = { enfant: { max: 0, depart: 0, repos: [] }, ado: { max: 20, depart: 15, repos: [60, 60, 60, 60, 60] }, grand: { max: 40, depart: 20, repos: [60, 60, 50, 40, 30] } };
let prog = "calme", age = "", suite: Phase[] = [], debut = 0, marche = false, annonce = -1;
const cercle = $<HTMLCanvasElement>("#c-souffle"), depart = $<HTMLButtonElement>("#b-souffle"), pret = $<HTMLInputElement>("#r-pret"), tenue = $<HTMLInputElement>("#r-tenue");
function preparerSuite() {
  suite = []; const cycle = (n: number, a: number, b: number) => { for (let t = 1; t <= n; t++) suite.push({ x: INS, s: a, r: 1, tour: t }, { x: EXP, s: b, r: 0, tour: t }); };
  if (prog === "calme") cycle(18, 4, 6); else if (prog === "long") cycle(10, 4, 8);
  else AGES[age].repos.forEach((r, i) => suite.push({ x: LIBRE, s: r - 16, r: .35, libre: true, tour: i + 1 }, { x: INS, s: 4, r: .8, tour: i + 1 }, { x: EXP, s: 4, r: 0, tour: i + 1 }, { x: INS, s: 4, r: 1, tour: i + 1 }, { x: BLOQUE, s: Math.min(val("r-tenue"), AGES[age].max), r: 1, tour: i + 1 }, { x: EXP, s: 4, r: 0, tour: i + 1 }));
}
function peindre(now: number) {
  const { g, w, h } = preparer(cercle); if (!w) return; let r = marche ? (now - debut) / 1000 : 0, i = 0; while (marche && i < suite.length && r >= suite[i].s) r -= suite[i++].s;
  if (marche && i >= suite.length) return arreter(tr("Terminé. Reste assis un moment.", "Done. Stay seated for a moment."));
  const p = suite[i], k = marche ? r / p.s : 0, d = k * k * (3 - 2 * k), a = i ? suite[i - 1].r : 0, taille = !marche ? .35 : p.libre ? .35 + .12 * Math.sin((r / 4.5) * TAU) : a + (p.r - a) * d, R = Math.min(w, h) / 2 - 14, x = w / 2, y = h / 2;
  g.lineWidth = 6; g.strokeStyle = "#263142"; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
  if (marche) { g.strokeStyle = SOLEIL; g.beginPath(); g.arc(x, y, R, -TAU / 4, -TAU / 4 + TAU * k); g.stroke(); }
  g.fillStyle = "rgba(0,224,255,.24)"; g.strokeStyle = LAGON; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * (.42 + .5 * taille), 0, TAU); g.fill(); g.stroke();
  g.textAlign = "center"; g.fillStyle = "#fff"; g.font = "700 " + Math.min(22, w / 16) + "px system-ui"; g.fillText(marche ? p.x : tr("Prêt", "Ready"), x, y - 2); g.fillStyle = DOUX; g.font = "600 17px system-ui"; if (marche) g.fillText(Math.ceil(p.s - r) + " s", x, y + 26);
  if (marche && i !== annonce) { annonce = i; ecrire("souffle-dit", p.x + tr(", tour ", ", round ") + p.tour + tr(" sur ", " of ") + suite[suite.length - 1].tour); }
}
function arreter(dit = "") { marche = false; annonce = -1; depart.textContent = tr("Démarrer", "Start"); ecrire("souffle-dit", dit); ecrire("souffle-fin", dit); peindre(performance.now()); }
function accord() {
  const a = prog === "apnee", ok = !!age && AGES[age].max > 0; $("#zone-apnee").hidden = !a; $("#apnee-non").hidden = age !== "enfant"; $("#apnee-oui").hidden = !ok; $("#apnee-coach").hidden = age !== "ado";
  depart.disabled = a && (!ok || !pret.checked); ecrire("o-tenue", val("r-tenue") + " s");
}
choix("souffle", (x) => { prog = x; $$("[data-dit]").forEach((e) => { e.hidden = e.dataset.dit !== x; }); accord(); arreter(); });
choix("apnee-age", (x) => { age = x; const A = AGES[x]; if (A.max) { tenue.max = String(A.max); tenue.value = String(A.depart); } pret.checked = false; accord(); arreter(); });
pret.addEventListener("change", () => { accord(); if (!pret.checked) arreter(); }); tenue.addEventListener("input", () => { accord(); arreter(); });
depart.addEventListener("click", () => { if (marche) return arreter(); preparerSuite(); ecrire("souffle-fin", ""); marche = true; debut = performance.now(); depart.textContent = tr("Arrêter", "Stop"); requestAnimationFrame(boucle); });
function boucle(now: number) { if (!marche) return; peindre(Math.max(now, debut)); requestAnimationFrame(boucle); }
addEventListener("resize", () => peindre(performance.now())); accord(); peindre(performance.now());
/* Un rappel ouvre directement le bon exercice (?souffle=calme, long ou apnee) */
const demande = new URLSearchParams(location.search).get("souffle"); $$("[data-souffle]").find((b) => b.dataset.souffle === demande)?.click();
