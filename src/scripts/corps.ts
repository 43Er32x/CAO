/** Silhouette de profil commune aux simulateurs de coulée et de virage : articulations en mètres, dessin du plus loin au plus proche. */
import { membre, rond, PEAU, PEAU_LOIN, MAILLOT, BONNET, type Pt, type Vue } from "./nage";

export type Silhouette = { ha: Pt; ep: Pt; te: Pt; ge: Pt; ch: Pt; or: Pt; bras: { co: Pt; ma: Pt }[]; ventre: Pt };
export const LONG = { tronc: .5, tete: .21, cuisse: .44, jambe: .42, pied: .19, bras: .3, avant: .42 };
/** Coude ou genou entre deux points : triangle de côtés a et b, pointe du côté « sens » */
export function plier(o: Pt, m: Pt, a: number, b: number, sens: number): { co: Pt; ma: Pt } {
  const dx = m[0] - o[0], dy = m[1] - o[1], d = Math.max(.001, Math.hypot(dx, dy)), D = Math.min(d, (a + b) * .999), u: Pt = [dx / d, dy / d];
  const c = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - c * c)) * sens;
  return { co: [o[0] + u[0] * c - u[1] * h, o[1] + u[1] * c + u[0] * h], ma: [o[0] + u[0] * D, o[1] + u[1] * D] };
}
export function silhouette(v: Vue, s: Silhouette) {
  const mi = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const unBras = (b: { co: Pt; ma: Pt }, coul: string) => { membre(v, s.ep, b.co, .055, .042, coul); membre(v, b.co, b.ma, .04, .026, coul); };
  if (s.bras[1]) unBras(s.bras[1], PEAU_LOIN);
  membre(v, s.ch, s.or, .038, .02, PEAU); membre(v, s.ge, s.ch, .06, .038, PEAU); membre(v, s.ha, s.ge, .092, .062, PEAU);
  membre(v, s.ep, s.te, .06, .055, PEAU); membre(v, s.ep, s.ha, .118, .1, PEAU);
  membre(v, mi(s.ha, s.ep, .16), mi(s.ha, s.ge, .14), .108, .098, MAILLOT);
  const o = (k: number): Pt => [s.te[0] + s.ventre[0] * k, s.te[1] + s.ventre[1] * k];
  rond(v, s.te, .108, .108, 0, PEAU); rond(v, o(-.022), .106, .1, 0, BONNET); rond(v, o(.07), .036, .03, 0, MAILLOT);
  unBras(s.bras[0], PEAU);
}
