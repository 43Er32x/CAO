/** Silhouette de profil commune aux simulateurs de coulée et de virage : articulations en mètres, dessin du plus loin au plus proche. */
import type { Pt, Vue } from "./nage";
import { bras, jambe, buste, cou, tete, LOIN } from "./mannequin";

export type Silhouette = { ha: Pt; ep: Pt; te: Pt; ge: Pt; ch: Pt; or: Pt; bras: { co: Pt; ma: Pt }[]; ventre: Pt };
export const LONG = { tronc: .5, tete: .21, cuisse: .44, jambe: .42, pied: .19, bras: .3, avant: .42 };
/** Coude ou genou entre deux points : triangle de côtés a et b, pointe du côté « sens » */
export function plier(o: Pt, m: Pt, a: number, b: number, sens: number): { co: Pt; ma: Pt } {
  const dx = m[0] - o[0], dy = m[1] - o[1], d = Math.max(.001, Math.hypot(dx, dy)), D = Math.min(d, (a + b) * .999), u: Pt = [dx / d, dy / d];
  const c = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - c * c)) * sens;
  return { co: [o[0] + u[0] * c - u[1] * h, o[1] + u[1] * c + u[0] * h], ma: [o[0] + u[0] * D, o[1] + u[1] * D] };
}
/** Côté du ventre par rapport à un axe : +1, -1, ou entre les deux quand le corps vrille */
const cote = (a: Pt, b: Pt, w: Pt) => { const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; return Math.max(-1, Math.min(1, (y * w[0] - x * w[1]) / d)); };
export function silhouette(v: Vue, s: Silhouette) {
  const sb = -cote(s.ep, s.ha, s.ventre), st = cote(s.ep, s.te, s.ventre), mi: Pt = [(s.ep[0] + s.ha[0]) / 2, (s.ep[1] + s.ha[1]) / 2], deg = (Math.atan2(s.te[1] - s.ep[1], s.te[0] - s.ep[0]) * 180) / Math.PI;
  if (s.bras[1]) bras(v, s.ep, s.bras[1].co, s.bras[1].ma, { coul: LOIN });
  jambe(v, s.ha, s.ge, s.ch, s.or, { sens: sb }); cou(v, s.ep, s.te); buste(v, s.ep, mi, s.ha, { sens: sb });
  tete(v, s.te, deg, { sens: st, tourne: Math.max(0, 1 - Math.abs(st) * 1.25) });
  bras(v, s.ep, s.bras[0].co, s.bras[0].ma);
}
