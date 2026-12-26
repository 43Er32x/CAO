/** Minuteurs de respiration et d'apnée douce de la page « Préparation physique ». Le blocage est plafonné selon l'âge et aucun temps n'est enregistré. */
import { $, $$, tr, val, ecrire, TAU, LAGON, SOLEIL, DOUX, preparer, choix } from "./nage";

type Phase = { x: string; s: number; r: number; libre?: boolean; tour: number }; // texte, secondes, taille du cercle à la fin (0 à 1)
const INS = tr("Inspire", "Breathe in"), EXP = tr("Souffle", "Breathe out"), LIBRE = tr("Respire normalement", "Breathe normally"), BLOQUE = tr("Bloque, relâché", "Hold, relaxed");
/** Avant 12 ans : pas d'apnée. De 12 à 14 ans : 20 s au plus, repos toujours d'une minute. Dès 15 ans : 40 s au plus, repos qui raccourcissent. */
const AGES: Record<string, { max: number; depart: number; repos: number[] }> = { enfant: { max: 0, depart: 0, repos: [] }, ado: { max: 20, depart: 15, repos: [60, 60, 60, 60, 60] }, grand: { max: 40, depart: 20, repos: [60, 60, 50, 40, 30] } };
const cycle = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i): Phase[] => [{ x: INS, s: a, r: 1, tour: i + 1 }, { x: EXP, s: b, r: 0, tour: i + 1 }]).flat();
const arrets: (() => void)[] = []; // un seul minuteur tourne à la fois

/** Un cercle, son bouton et ses messages. phases() donne la suite au moment du départ */
function minuteur(id: string, phases: () => Phase[]) {
  let suite: Phase[] = [], debut = 0, marche = false, annonce = -1;
  const cercle = $<HTMLCanvasElement>("#c-" + id), depart = $<HTMLButtonElement>("#b-" + id);
  function peindre(now: number) {
    const { g, w, h } = preparer(cercle); if (!w) return; let r = marche ? (now - debut) / 1000 : 0, i = 0; while (marche && i < suite.length && r >= suite[i].s) r -= suite[i++].s;
    if (marche && i >= suite.length) return arreter(tr("Terminé. Reste assis un moment.", "Done. Stay seated for a moment."));
    const p = suite[i], k = marche ? r / p.s : 0, d = k * k * (3 - 2 * k), a = i ? suite[i - 1].r : 0, taille = !marche ? .35 : p.libre ? .35 + .12 * Math.sin((r / 4.5) * TAU) : a + (p.r - a) * d, R = Math.min(w, h) / 2 - 14, x = w / 2, y = h / 2;
    g.lineWidth = 6; g.strokeStyle = "#263142"; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
    if (marche) { g.strokeStyle = SOLEIL; g.beginPath(); g.arc(x, y, R, -TAU / 4, -TAU / 4 + TAU * k); g.stroke(); }
    g.fillStyle = "rgba(0,224,255,.24)"; g.strokeStyle = LAGON; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * (.42 + .5 * taille), 0, TAU); g.fill(); g.stroke();
    g.textAlign = "center"; g.fillStyle = "#fff"; const mot = marche ? p.x : tr("Prêt", "Ready"); g.font = "700 22px system-ui"; g.font = "700 " + Math.min(22, (22 * R * 1.75) / g.measureText(mot).width) + "px system-ui"; g.fillText(mot, x, y - 2); // le mot tient toujours dans le cercle g.fillStyle = DOUX; g.font = "600 17px system-ui"; if (marche) g.fillText(Math.ceil(p.s - r) + " s", x, y + 26);
    if (marche && i !== annonce) { annonce = i; ecrire(id + "-dit", p.x + tr(", tour ", ", round ") + p.tour + tr(" sur ", " of ") + suite[suite.length - 1].tour); }
  }
  function arreter(dit = "") { marche = false; annonce = -1; depart.textContent = tr("Démarrer", "Start"); ecrire(id + "-dit", dit); ecrire(id + "-fin", dit); peindre(performance.now()); }
  function boucle(now: number) { if (!marche) return; peindre(Math.max(now, debut)); requestAnimationFrame(boucle); }
  depart.addEventListener("click", () => { if (marche) return arreter(); arrets.forEach((f) => f()); suite = phases(); ecrire(id + "-fin", ""); marche = true; debut = performance.now(); depart.textContent = tr("Arrêter", "Stop"); requestAnimationFrame(boucle); });
  addEventListener("resize", () => peindre(performance.now())); arrets.push(() => { if (marche) arreter(); }); peindre(performance.now());
  return { arreter, depart };
}

/* Le souffle : jamais de blocage */
let prog = "calme";
const souffle = minuteur("souffle", () => (prog === "calme" ? cycle(18, 4, 6) : cycle(10, 4, 8)));
choix("souffle", (x) => { prog = x; $$("[data-dit]").forEach((e) => { e.hidden = e.dataset.dit !== x; }); souffle.arreter(); });

/* L'apnée douce : âge et case cochée obligatoires */
let age = ""; const pret = $<HTMLInputElement>("#r-pret"), tenue = $<HTMLInputElement>("#r-tenue");
const apnee = minuteur("apnee", () => AGES[age].repos.flatMap((r, i): Phase[] => { const tour = i + 1; return [{ x: LIBRE, s: r - 16, r: .35, libre: true, tour }, { x: INS, s: 4, r: .8, tour }, { x: EXP, s: 4, r: 0, tour }, { x: INS, s: 4, r: 1, tour }, { x: BLOQUE, s: Math.min(val("r-tenue"), AGES[age].max), r: 1, tour }, { x: EXP, s: 4, r: 0, tour }]; }));
function accord() {
  const ok = !!age && AGES[age].max > 0; $("#apnee-non").hidden = age !== "enfant"; $("#apnee-oui").hidden = !ok; $("#apnee-coach").hidden = age !== "ado";
  apnee.depart.disabled = !ok || !pret.checked; ecrire("o-tenue", val("r-tenue") + " s");
}
choix("apnee-age", (x) => { age = x; const A = AGES[x]; if (A.max) { tenue.max = String(A.max); tenue.value = String(A.depart); } pret.checked = false; accord(); apnee.arreter(); });
pret.addEventListener("change", () => { accord(); if (!pret.checked) apnee.arreter(); }); tenue.addEventListener("input", () => { accord(); apnee.arreter(); });
accord();

/* Un rappel ouvre directement le bon exercice (?souffle=calme, long ou apnee) ; les anciens rappels d'apnée pointaient vers #souffle */
const demande = new URLSearchParams(location.search).get("souffle"); $$("[data-souffle]").find((b) => b.dataset.souffle === demande)?.click();
if (demande === "apnee" && location.hash === "#souffle") location.replace("#apnee");
