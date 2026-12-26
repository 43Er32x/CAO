/** Minuteur de respiration : un cercle qui grandit et rétrécit, un bouton et des messages lus à voix haute. Utilisé par souffle.ts et apnee.ts ; aucun temps n'est enregistré. */
import { $, tr, ecrire, TAU, LAGON, SOLEIL, DOUX, preparer } from "./nage";

export type Phase = { x: string; s: number; r: number; libre?: boolean; tour: number }; // texte, secondes, taille du cercle à la fin (0 à 1)
export const INS = tr("Inspire", "Breathe in"), EXP = tr("Souffle", "Breathe out"), LIBRE = tr("Respire normalement", "Breathe normally"), BLOQUE = tr("Bloque, relâché", "Hold, relaxed");

/** Un cercle, son bouton et ses messages. phases() donne la suite au moment du départ */
export function minuteur(id: string, phases: () => Phase[]) {
  let suite: Phase[] = [], debut = 0, marche = false, annonce = -1;
  const cercle = $<HTMLCanvasElement>("#c-" + id), depart = $<HTMLButtonElement>("#b-" + id);
  function peindre(now: number) {
    const { g, w, h } = preparer(cercle); if (!w) return; let r = marche ? (now - debut) / 1000 : 0, i = 0; while (marche && i < suite.length && r >= suite[i].s) r -= suite[i++].s;
    if (marche && i >= suite.length) return arreter(tr("Terminé. Reste assis un moment.", "Done. Stay seated for a moment."));
    const p = suite[i], k = marche ? r / p.s : 0, d = k * k * (3 - 2 * k), a = i ? suite[i - 1].r : 0, taille = !marche ? .35 : p.libre ? .35 + .12 * Math.sin((r / 4.5) * TAU) : a + (p.r - a) * d, R = Math.min(w, h) / 2 - 14, x = w / 2, y = h / 2;
    g.lineWidth = 6; g.strokeStyle = "#263142"; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
    if (marche) { g.strokeStyle = SOLEIL; g.beginPath(); g.arc(x, y, R, -TAU / 4, -TAU / 4 + TAU * k); g.stroke(); }
    g.fillStyle = "rgba(0,224,255,.24)"; g.strokeStyle = LAGON; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * (.42 + .5 * taille), 0, TAU); g.fill(); g.stroke();
    // Le mot rétrécit au besoin pour tenir dans le cercle
    g.textAlign = "center"; g.fillStyle = "#fff"; const mot = marche ? p.x : tr("Prêt", "Ready"); g.font = "700 22px system-ui"; g.font = "700 " + Math.min(22, (22 * R * 1.75) / g.measureText(mot).width) + "px system-ui"; g.fillText(mot, x, y - 2);
    g.fillStyle = DOUX; g.font = "600 17px system-ui"; if (marche) g.fillText(Math.ceil(p.s - r) + " s", x, y + 26);
    if (marche && i !== annonce) { annonce = i; ecrire(id + "-dit", p.x + tr(", tour ", ", round ") + p.tour + tr(" sur ", " of ") + suite[suite.length - 1].tour); }
  }
  function arreter(dit = "") { marche = false; annonce = -1; depart.textContent = tr("Démarrer", "Start"); ecrire(id + "-dit", dit); ecrire(id + "-fin", dit); peindre(performance.now()); }
  function boucle(now: number) { if (!marche) return; peindre(Math.max(now, debut)); requestAnimationFrame(boucle); }
  depart.addEventListener("click", () => { if (marche) return arreter(); suite = phases(); ecrire(id + "-fin", ""); marche = true; debut = performance.now(); depart.textContent = tr("Arrêter", "Stop"); requestAnimationFrame(boucle); });
  addEventListener("resize", () => peindre(performance.now())); peindre(performance.now());
  return { arreter, depart };
}
