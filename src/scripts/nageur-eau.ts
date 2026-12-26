/** Nageur en ondulation du fond d'eau (Eau.astro) : le mannequin des pages /nages, dessiné sur une petite toile que l'eau animée utilise comme texture. */
import { silhouette, plier, LONG } from "./corps";
import type { Pt } from "./nage";

const CORPS = 2.25, HANCHE = .545; // du bout des doigts aux orteils, en mètres ; place de la hanche sur cette longueur
/** Cadre de la texture, en longueurs de corps : de .1 devant les doigts à .2 derrière les orteils */
export const CADRE = { avant: .1, large: 1.3, haut: .4875 };
/** Dessine le nageur à la phase donnée. sens : 1 vers la droite, -1 vers la gauche. Renvoie la hauteur des pieds, en longueurs de corps */
export function dessinerNageur(g: CanvasRenderingContext2D, phase: number, sens: number) {
  const { width: w, height: h } = g.canvas, e = w / CADRE.large / CORPS, tronc = (s: number) => .018 * Math.max(0, Math.min(1, (s - .15) / .4)) * Math.sin(5.65 * s - phase) * CORPS;
  const suite = (o: Pt, a: number, l: number): Pt => [o[0] - Math.cos(a) * l * sens, o[1] + Math.sin(a) * l], devant = (o: Pt, a: number, l: number): Pt => [o[0] + Math.cos(a) * l * sens, o[1] - Math.sin(a) * l];
  // Vague : petite aux mains, plus ample à la hanche, puis cuisse, genou et cheville avec un retard croissant. Angles positifs vers le dos
  const ha: Pt = [0, tronc(HANCHE)], buste = Math.atan2(ha[1] - tronc(.32), LONG.tronc), ep = devant(ha, buste, LONG.tronc), te = devant(ep, buste * .5 + .06, .2), ma = devant(ep, buste * .3, .715);
  const a1 = buste + .2 * Math.sin(phase - 1), a2 = a1 + .5 * (.5 + .5 * Math.sin(phase - 2.3)), a3 = a2 + .3 * Math.sin(phase - 3.2) - .1;
  const ge = suite(ha, a1, LONG.cuisse), ch = suite(ge, a2, LONG.jambe), or = suite(ch, a3, LONG.pied), b = (m: Pt) => plier(ep, m, LONG.bras, LONG.avant, sens);
  g.clearRect(0, 0, w, h);
  silhouette({ g, e, ox: ((sens > 0 ? CADRE.large - CADRE.avant - HANCHE : CADRE.avant + HANCHE) / CADRE.large) * w, oy: h / 2 }, { ha, ep, te, ge, ch, or, bras: [b(ma), b([ma[0], ma[1] - .03])], ventre: [0, -1] });
  return or[1] / CORPS;
}
