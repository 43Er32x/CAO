/** Exercices à sec : postures de chaque exercice, défauts à éviter et dessin du mannequin, de profil ou de face. Utilisé par preparation.ts et seance.ts. */
import { RAD, TAU, LAGON, preparer, px, zone, type Pt, type Vue } from "./nage";
import { bras, jambe, buste, busteDessus, cou, tete, teteDessus, effort } from "./mannequin";
import { LONG, plier } from "./corps";

/* ——— Postures ——— en mètres, sol à y = 0, nageur tourné vers la droite.
   h : bassin ; t : direction bassin → épaule (degrés) ; n : tête par rapport au buste ; b / B : bras proche / du fond, en angles [bras, avant-bras] ;
   m / M : main posée au sol ou tenue à un point fixe ; p / P : chevilles ; f / F : direction du pied ; d : dos rond (+) ou creux (-) ; e : épaule qui glisse */
type Pose = { h: Pt; t: number; n?: number; b?: Pt; B?: Pt; m?: Pt; M?: Pt; p: Pt; P?: Pt; f?: number; F?: number; d?: number; e?: Pt };
type Exo = { k: [number, Pose][]; s: number; plat?: boolean; coude?: number; u?: [Pt, Pt]; fort: string; elast?: Pt; barre?: Pt; mur?: number; charge?: "haltere" | "balle"; pied?: boolean; faute?: { z: string; p: Partial<Pose>; tout?: boolean } };
const D: Pose = { h: [0, .92], t: 88, p: [0, .06], f: -9, b: [-88, -80] };
const QUATRE: Pose = { h: [-.3, .49], t: 8, m: [.2, .04], p: [-.72, .06], f: 180 };
const HAUT: Pose = { h: [-.123, .434], t: 15.8, m: [.36, .04], p: [-.95, .2], f: -78 };
const DOS: Pose = { h: [0, .12], t: 180, b: [90, 90], p: [.42, .56], f: 20 };
const PROFIL: Record<string, Exo> = {
  squat: { s: 3.2, fort: "c", k: [[0, { ...D, b: [-60, -50] }], [.45, { h: [-.22, .5], t: 56, b: [0, 0], p: [0, .06], f: -9 }], [.55, { h: [-.22, .5], t: 56, b: [0, 0], p: [0, .06], f: -9 }], [1, { ...D, b: [-60, -50] }]] },
  fente: { s: 3.4, fort: "c", k: [[0, { ...D, b: [-115, -50] }], [.45, { h: [-.25, .5], t: 86, b: [-115, -50], p: [.05, .06], f: -9, P: [-.72, .2], F: -72 }], [.55, { h: [-.25, .5], t: 86, b: [-115, -50], p: [.05, .06], f: -9, P: [-.72, .2], F: -72 }], [1, { ...D, b: [-115, -50] }]] },
  pont: { s: 3.2, fort: "c", k: [[0, { h: [0, .11], t: 180, b: [-3, -5], p: [.42, .06], f: -9 }], [.4, { h: [-.067, .36], t: 210, n: -30, b: [-3, -5], p: [.42, .06], f: -9 }], [.65, { h: [-.067, .36], t: 210, n: -30, b: [-3, -5], p: [.42, .06], f: -9 }], [1, { h: [0, .11], t: 180, b: [-3, -5], p: [.42, .06], f: -9 }]] },
  charniere: { faute: { z: "mi", p: { d: .1, n: -28 } }, s: 3.6, fort: "c", charge: "haltere", k: [[0, { ...D, b: [-88, -88] }], [.5, { h: [-.22, .86], t: 12, b: [-90, -90], p: [0, .06], f: -9 }], [1, { ...D, b: [-88, -88] }]] },
  mollets: { s: 2.4, fort: "j", k: [[0, D], [.4, { ...D, h: [.07, 1.035], p: [.07, .175], f: -50 }], [.6, { ...D, h: [.07, 1.035], p: [.07, .175], f: -50 }], [1, D]] },
  saut: { s: 2.2, fort: "cj", k: [[0, D], [.3, { h: [-.18, .6], t: 50, b: [-130, -130], p: [0, .06], f: -9 }], [.38, { h: [-.18, .6], t: 50, b: [-130, -130], p: [0, .06], f: -9 }], [.52, { h: [.03, 1.24], t: 88, b: [82, 88], p: [0, .39], f: -65 }], [.68, { h: [0, .78], t: 70, b: [10, 10], p: [0, .06], f: -9 }], [.8, { h: [-.1, .72], t: 62, b: [-40, -30], p: [0, .06], f: -9 }], [1, D]] },
  longueur: { s: 2.8, fort: "cj", k: [[0, { ...D, h: [-.8, .92], p: [-.8, .06] }], [.25, { h: [-.98, .6], t: 48, b: [-135, -135], p: [-.8, .06], f: -9 }], [.32, { h: [-.96, .6], t: 48, b: [-135, -135], p: [-.8, .06], f: -9 }], [.44, { h: [-.35, 1.02], t: 62, b: [55, 60], p: [-.78, .33], f: -60 }], [.54, { h: [.2, 1], t: 62, b: [20, 20], p: [.5, .4], f: 5 }], [.64, { h: [.48, .56], t: 52, b: [-10, -10], p: [.72, .06], f: -9 }], [.76, { h: [.5, .56], t: 52, b: [-10, -10], p: [.72, .06], f: -9 }], [1, { ...D, h: [.72, .92], p: [.72, .06] }]] },
  lancer: { s: 2.4, fort: "tb", charge: "balle", k: [[0, { ...D, b: [-50, -20] }], [.35, { ...D, h: [.03, .98], p: [.03, .12], f: -28, b: [95, 85] }], [.42, { ...D, h: [.03, .98], p: [.03, .12], f: -28, b: [95, 85] }], [.56, { h: [-.24, .64], t: 30, b: [-65, -70], p: [0, .06], f: -9 }], [.7, { h: [-.24, .64], t: 30, b: [-65, -70], p: [0, .06], f: -9 }], [1, { ...D, b: [-50, -20] }]] },
  tractions: { s: 3.6, fort: "tb", coude: -1, barre: [.02, 2.35], k: [[0, { h: [0, 1.15], t: 90, m: [.02, 2.35], p: [-.12, .33], f: -80 }], [.4, { h: [-.02, 1.68], t: 98, m: [.02, 2.35], p: [-.25, .9], f: -100 }], [.5, { h: [-.02, 1.68], t: 98, m: [.02, 2.35], p: [-.25, .9], f: -100 }], [1, { h: [0, 1.15], t: 90, m: [.02, 2.35], p: [-.12, .33], f: -80 }]] },
  tirage: { faute: { z: "mi", p: { t: 45 } }, s: 3, fort: "tb", elast: [1.15, 1.95], k: [[0, { h: [-.12, .9], t: 74, b: [28, 28], p: [0, .06], f: -9 }], [.45, { h: [-.12, .9], t: 74, b: [-98, -96], p: [0, .06], f: -9 }], [.55, { h: [-.12, .9], t: 74, b: [-98, -96], p: [0, .06], f: -9 }], [1, { h: [-.12, .9], t: 74, b: [28, 28], p: [0, .06], f: -9 }]] },
  coude: { faute: { z: "co", p: { b: [-75, -25] } }, s: 3.6, fort: "ab", elast: [1.3, 1.08], k: [[0, { h: [-.3, .84], t: 14, n: -4, b: [2, 2], p: [-.06, .06], f: -9 }], [.3, { h: [-.3, .84], t: 14, n: -4, b: [-14, -88], p: [-.06, .06], f: -9 }], [.42, { h: [-.3, .84], t: 14, n: -4, b: [-14, -88], p: [-.06, .06], f: -9 }], [.65, { h: [-.3, .84], t: 14, n: -4, b: [-150, -165], p: [-.06, .06], f: -9 }], [1, { h: [-.3, .84], t: 14, n: -4, b: [2, 2], p: [-.06, .06], f: -9 }]] },
  pompes: { faute: { z: "h", p: { h: [-.11, .2], t: 25, d: -.05 } }, s: 3, fort: "bt", plat: true, coude: -1, k: [[0, HAUT], [.45, { ...HAUT, h: [-.09, .245], t: 3 }], [.52, { ...HAUT, h: [-.09, .245], t: 3 }], [1, HAUT]] },
  rowing: { faute: { z: "mi", tout: true, p: { d: .1, n: -28 } }, s: 2.8, fort: "bt", charge: "haltere", k: [[0, { h: [-.24, .85], t: 20, b: [-90, -90], p: [0, .06], f: -9 }], [.4, { h: [-.24, .85], t: 20, b: [-172, -92], p: [0, .06], f: -9 }], [.55, { h: [-.24, .85], t: 20, b: [-172, -92], p: [0, .06], f: -9 }], [1, { h: [-.24, .85], t: 20, b: [-90, -90], p: [0, .06], f: -9 }]] },
  planche: { faute: { z: "h", tout: true, p: { h: [-.1, .18], t: 20, n: -10, d: -.05 } }, s: 6, fort: "t", k: [[0, { h: [-.096, .3], t: 7, b: [-90, 0], p: [-.95, .2], f: -78 }], [.4, { h: [-.096, .3], t: 7, b: [-90, 0], p: [-.95, .2], f: -78 }], [.55, { h: [-.096, .3], t: 7, b: [-90, 0], B: [5, 5], p: [-.95, .2], f: -78 }], [.8, { h: [-.096, .3], t: 7, b: [-90, 0], B: [5, 5], p: [-.95, .2], f: -78 }], [1, { h: [-.096, .3], t: 7, b: [-90, 0], p: [-.95, .2], f: -78 }]] },
  creux: { faute: { z: "mi", p: { d: -.1 } }, s: 5, fort: "t", k: [[0, { h: [0, .11], t: 180, b: [178, 180], p: [.86, .08], f: 0 }], [.3, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .3], f: 12 }], [.8, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .3], f: 12 }], [1, { h: [0, .11], t: 180, b: [178, 180], p: [.86, .08], f: 0 }]] },
  insecte: { s: 5, fort: "t", k: [[0, DOS], [.4, { ...DOS, b: [168, 170], B: [90, 90], P: [.85, .2], F: 5 }], [.55, { ...DOS, b: [168, 170], B: [90, 90], P: [.85, .2], F: 5 }], [1, DOS]] },
  chien: { s: 5, fort: "t", plat: true, coude: -1, k: [[0, QUATRE], [.4, { ...QUATRE, b: [8, 8], P: [-1.14, .54], F: 184 }], [.65, { ...QUATRE, b: [8, 8], P: [-1.14, .54], F: 184 }], [1, QUATRE]] },
  visage: { s: 3, fort: "b", elast: [1.3, 1.55], u: [[1, 1], [.4, .72]], k: [[0, { ...D, b: [4, 4] }], [.45, { ...D, b: [-178, 42] }], [.6, { ...D, b: [-178, 42] }], [1, { ...D, b: [4, 4] }]] },
  y: { faute: { z: "te", p: { n: 38 } }, s: 3.4, fort: "b", k: [[0, { h: [-.3, .12], t: 0, b: [-4, 0], p: [-1.15, .08], f: 180 }], [.4, { h: [-.3, .12], t: 5, n: -6, b: [22, 22], p: [-1.15, .08], f: 180 }], [.65, { h: [-.3, .12], t: 5, n: -6, b: [22, 22], p: [-1.15, .08], f: 180 }], [1, { h: [-.3, .12], t: 0, b: [-4, 0], p: [-1.15, .08], f: 180 }]] },
  omoplates: { faute: { z: "co", p: { h: [-.1, .3], t: 7, e: [0, 0] } }, s: 3, fort: "bt", plat: true, coude: -1, k: [[0, { ...HAUT, d: .03 }], [.45, { ...HAUT, h: [-.123, .41], t: 11.5, e: [0, .06], d: -.02 }], [.55, { ...HAUT, h: [-.123, .41], t: 11.5, e: [0, .06], d: -.02 }], [1, { ...HAUT, d: .03 }]] },
  fleche: { faute: { z: "mi", p: { d: -.09, t: 95 } }, s: 5, fort: "b", mur: -.17, k: [[0, { ...D, t: 90 }], [.35, { ...D, t: 90, b: [90, 91] }], [.8, { ...D, t: 90, b: [90, 91] }], [1, { ...D, t: 90 }]] },
  chevilles: { s: 6, fort: "j", k: [[0, { h: [-.05, .24], t: 82, b: [-70, -20], p: [-.07, .06], f: 180 }], [.5, { h: [-.06, .23], t: 104, b: [-70, -28], p: [-.07, .06], f: 180 }], [1, { h: [-.05, .24], t: 82, b: [-70, -20], p: [-.07, .06], f: 180 }]] },
  hanche: { s: 6, fort: "c", k: [[0, { h: [0, .5], t: 90, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }], [.4, { h: [.15, .43], t: 92, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }], [.75, { h: [.15, .43], t: 92, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }], [1, { h: [0, .5], t: 90, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }]] },
  pectoraux: { s: 6, fort: "b", coude: 1, mur: -.42, k: [[0, { ...D, h: [-.12, .92], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.1, .06] }], [.4, { ...D, h: [.12, .89], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.34, .06] }], [.75, { ...D, h: [.12, .89], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.34, .06] }], [1, { ...D, h: [-.12, .92], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.1, .06] }]] },
  chat: { s: 5, fort: "t", plat: true, coude: -1, k: [[0, { ...QUATRE, d: -.05, n: 32 }], [.5, { ...QUATRE, d: .09, n: -52 }], [1, { ...QUATRE, d: -.05, n: 32 }]] },
  battements: { s: .9, fort: "t", k: [[0, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .2], P: [.835, .38], f: 5 }], [.5, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .38], P: [.835, .2], f: 5 }], [1, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .2], P: [.835, .38], f: 5 }]] },
  pointe: { s: 3, fort: "j", pied: true, elast: [1.2, .14], k: [[0, { h: [-.3, .12], t: 100, b: [-125, -130], p: [.55, .08], f: 18 }], [.45, { h: [-.3, .12], t: 100, b: [-125, -130], p: [.55, .08], f: 88 }], [.6, { h: [-.3, .12], t: 100, b: [-125, -130], p: [.55, .08], f: 88 }], [1, { h: [-.3, .12], t: 100, b: [-125, -130], p: [.55, .08], f: 18 }]] },
};
/* Exercices vus de face. Repère du corps : x le long du corps depuis le bassin, y vers la gauche de l'image (vers le haut quand le corps est couché).
   h : bassin dans l'image ; ang : direction du corps ; j : [genou x, y, cheville x, y] par jambe ; b : [coude, main] par bras */
type Face = { h: Pt; ang: number; j: [number, number, number, number][]; b: [Pt, Pt][]; lien?: boolean; z: Pt[] };
type ExoFace = { s: number; fort: string; elast?: Pt; w: [number, number, number]; f: (k: number, faux: boolean) => Face };
const DEBOUT: Face["j"] = [[-.43, .1, -.86, .1], [-.43, -.1, -.86, -.1]], PEND: [Pt, Pt] = [[.17, -.23], [-.24, -.25]];
const accroupi = (k: number, faux: boolean): Face => { const y = .92 - .2 * k, g = faux ? .1 - .065 * k : .1 + .1 * k; return { h: [0, y], ang: 90, j: [[.48 - y - .02 * k, g, .06 - y, .13], [.48 - y - .02 * k, -g, .06 - y, -.13]], b: [[[.3, .22], [.3 + .02 * k, .1]], [[.3, -.22], [.3 + .02 * k, -.1]]], z: [[.46 - y, 0]] }; };
const FACE: Record<string, ExoFace> = {
  rotation: { s: 3.2, fort: "a", elast: [.95, 1.1], w: [-.75, 1.05, 1.85], f: (k, faux) => { const a = (-48 + 112 * k) * RAD, co: Pt = faux ? [.26 + .04 * k, .27 + .12 * k] : [.18, .215]; return { h: [0, .92], ang: 90, j: DEBOUT, b: [[co, [co[0] - .02, co[1] + .4 * Math.sin(a)]], PEND], z: [co] }; } },
  ecarte: { s: 3.2, fort: "b", w: [-1, 1, 1.85], f: (k) => { const a = (14 + 74 * k) * RAD, y = .17 + .3 * Math.sin(a), m = y + .42 * Math.sin(a) - .16 * (1 - k); return { h: [0, .92], ang: 90, j: DEBOUT, b: [[[.45, y], [.45, m]], [[.45, -y], [.45, -m]]], lien: true, z: [] }; } },
  laterale: { s: 5, fort: "t", w: [-1.05, .95, 1.3], f: (k, faux) => faux ? { h: [0, .3], ang: 26, j: [[-.43, .13, -.84, .19], [-.43, .03, -.84, .12]], b: [[[.22, .36], [.03, .15]], [[.33, -.44], [.4, -.42]]], z: [[0, -.06]] } : { h: [0, .385], ang: 17, j: [[-.43, .06, -.86, .03], [-.43, -.07, -.86, -.05]], b: [[[mel(.22, .548, k), mel(.36, .457, k)], [mel(.03, .67, k), mel(.15, .86, k)]], [[.372, -.457], [.44, -.44]]], z: [] } },
};
/** Genoux qui rentrent : ce défaut ne se voit que de face */
const GENOUX: ExoFace = { s: 3, fort: "c", w: [-.8, .8, 1.85], f: accroupi };
export const duree = (id: string) => (PROFIL[id] ?? FACE[id]).s;
const DE_FACE = ["squat", "saut", "longueur"];
export const aFaute = (id: string) => DE_FACE.includes(id) || !!PROFIL[id]?.faute || id === "rotation" || id === "laterale";
const mel = (a: number, b: number, k: number) => a + (b - a) * k, melP = (a: Pt, b: Pt, k: number): Pt => [mel(a[0], b[0], k), mel(a[1], b[1], k)];
const pol = (o: Pt, deg: number, l: number): Pt => [o[0] + Math.cos(deg * RAD) * l, o[1] + Math.sin(deg * RAD) * l];
type Bras = { co: Pt; ma: Pt; po?: Pt };
/** Articulations à l'instant x (0 à 1) */
function corps(e: Exo, x: number) {
  let i = 0; while (i < e.k.length - 2 && x > e.k[i + 1][0]) i++;
  const [x0, a] = e.k[i], [x1, b] = e.k[i + 1], r = Math.max(0, Math.min(1, (x - x0) / (x1 - x0))), k = r * r * (3 - 2 * r);
  const h = melP(a.h, b.h, k), t = mel(a.t, b.t, k), ep = pol(h, t, LONG.tronc), n = t + mel(a.n ?? 0, b.n ?? 0, k), te = pol(ep, n, LONG.tete), dec = melP(a.e ?? [0, 0], b.e ?? [0, 0], k), rac: Pt = [ep[0] + dec[0], ep[1] + dec[1]];
  const angles = (q: Pt, u: Pt): Bras => { const co = pol(rac, q[0], LONG.bras * u[0]); return { co, ma: pol(co, q[1], LONG.avant * u[1]) }; };
  const tenue = (m: Pt): Bras => { if (!e.plat) return plier(rac, m, LONG.bras, LONG.avant, e.coude ?? -1); const q = plier(rac, m, LONG.bras, LONG.avant * .57, e.coude ?? -1); return { co: q.co, po: q.ma, ma: [q.ma[0] + .17, Math.max(.022, q.ma[1] - .012)] }; };
  const u: Pt = e.u ? melP(e.u[0], e.u[1], i === 0 ? k : i === e.k.length - 2 ? 1 - k : 1) : [1, 1];
  const un = (q: Pose, loin: boolean): Bras => { const ang = loin ? q.B ?? (q.M || q.m ? undefined : q.b) : q.b, pt = loin ? q.M ?? q.m : q.m; return ang ? angles(ang, u) : tenue(pt!); };
  const membre = (loin: boolean): Bras => {
    const qa = loin ? a.B ?? (a.m ? undefined : a.b) : a.b, qb = loin ? b.B ?? (b.m ? undefined : b.b) : b.b;
    if (qa && qb) return angles(melP(qa, qb, k), u);
    const A = un(a, loin), B = un(b, loin); if (!qa && !qb) return tenue(melP(a.m!, b.m!, k));
    return { co: melP(A.co, B.co, k), ma: melP(A.ma, B.ma, k), po: melP(A.po ?? melP(A.co, A.ma, .57), B.po ?? melP(B.co, B.ma, .57), k) };
  };
  const pied = (loin: boolean) => { const c = melP(loin ? a.P ?? a.p : a.p, loin ? b.P ?? b.p : b.p, k), f = mel(loin ? a.F ?? a.f ?? -9 : a.f ?? -9, loin ? b.F ?? b.f ?? -9 : b.f ?? -9, k), q = plier(h, c, LONG.cuisse, LONG.jambe, 1); return { ge: q.co, ch: q.ma, or: pol(q.ma, f, LONG.pied) }; };
  const nm: Pt = [-Math.sin(t * RAD), Math.cos(t * RAD)], d = mel(a.d ?? 0, b.d ?? 0, k), mi: Pt = [(h[0] + ep[0]) / 2 + nm[0] * d, (h[1] + ep[1]) / 2 + nm[1] * d];
  return { h, ep, rac, te, n, mi, A: membre(false), B: membre(true), J: pied(false), K: pied(true) };
}
/** Cadre : tout le mouvement et le matériel tiennent dans l'image, sans changer d'échelle en route */
function cadre(e: Exo) {
  let x0 = 9, x1 = -9, y1 = 0; const voir = (p: Pt, m = .1) => { x0 = Math.min(x0, p[0] - m); x1 = Math.max(x1, p[0] + m); y1 = Math.max(y1, p[1] + m); };
  for (let i = 0; i <= 24; i++) { const c = corps(e, i / 24); [c.h, c.A.ma, c.B.ma, c.A.co, c.J.or, c.K.or, c.J.ge, c.J.ch].forEach((p) => voir(p)); voir(c.te, .16); }
  if (e.elast) voir(e.elast); if (e.barre) voir(e.barre); if (e.mur !== undefined) voir([e.mur, 0]); return { x0, x1, y1 };
}
const CADRES: Record<string, ReturnType<typeof cadre>> = {}, FAUX: Record<string, Exo> = {};
/** Même mouvement, avec le défaut */
const fautif = (id: string) => (FAUX[id] ??= ((e) => ({ ...e, k: e.k.map(([x, p], i) => [x, !e.faute!.tout && (i === 0 || i === e.k.length - 1) ? p : { ...p, ...e.faute!.p }] as [number, Pose]) }))(PROFIL[id]));
function decor(g: CanvasRenderingContext2D, w: number, h: number, sol: number) { g.fillStyle = "#101722"; g.fillRect(0, 0, w, h); g.fillStyle = "#1b2432"; g.fillRect(0, sol, w, h - sol); g.fillStyle = "#39465a"; g.fillRect(0, sol, w, 2); }
/** Dessine un exercice à un instant donné (en secondes), avec ou sans son défaut */
export function dessinerExo(toile: HTMLCanvasElement, id: string, temps: number, faux = false) {
  if (FACE[id] || (faux && DE_FACE.includes(id))) return deFace(toile, FACE[id] ?? GENOUX, temps, faux);
  const { g, w, h } = preparer(toile); if (!w || !h) return; faux &&= !!PROFIL[id].faute;
  const e = faux ? fautif(id) : PROFIL[id], x = (temps / e.s) % 1, q = (CADRES[id] ??= cadre(PROFIL[id])), sol = h - 34, ech = Math.min((w - 40) / (q.x1 - q.x0), (sol - 24) / q.y1, 340), v: Vue = { g, e: ech, ox: w / 2 - ((q.x0 + q.x1) / 2) * ech, oy: sol };
  decor(g, w, h, sol);
  if (e.mur !== undefined) { const [X] = px(v, [e.mur, 0]); g.fillStyle = "#2b3648"; g.fillRect(X - 14, 0, 14, sol); }
  const c = corps(e, x), a = (s: string, loin = false) => effort(e.fort.includes(s) ? .3 : 0, loin), dc = (p: Pt): Pt => [p[0] + .03, p[1] + .012], j = (J: typeof c.J, loin: boolean) => jambe(v, loin ? dc(c.h) : c.h, loin ? dc(J.ge) : J.ge, loin ? dc(J.ch) : J.ch, loin ? dc(J.or) : J.or, { coul: a("c", loin), bas: a("j", loin), short: !e.fort.includes("c") });
  const charge = (p: Pt) => { const [X, Y] = px(v, p); g.lineWidth = 2; g.strokeStyle = "#0b1020"; if (e.charge === "balle") { g.fillStyle = "#c2553d"; g.beginPath(); g.arc(X, Y, .13 * ech, 0, TAU); g.fill(); g.stroke(); } else { g.fillStyle = "#77859b"; g.beginPath(); g.arc(X, Y, .085 * ech, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#2b3648"; g.beginPath(); g.arc(X, Y, .025 * ech, 0, TAU); g.fill(); } };
  const bb = (B: Bras, loin: boolean) => { const o = { coul: a("b", loin), avant: a(e.fort.includes("a") ? "a" : "b", loin) }; loin ? bras(v, dc(c.rac), dc(B.co), dc(B.ma), { ...o, po: B.po && dc(B.po) }) : bras(v, c.rac, B.co, B.ma, { ...o, po: B.po }); };
  if (e.barre) { const [X, Y] = px(v, e.barre); g.strokeStyle = "#39465a"; g.lineWidth = 4; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, 0); g.stroke(); }
  const main: Pt = e.pied ? melP(c.J.ch, c.J.or, .85) : melP(c.A.po ?? melP(c.A.co, c.A.ma, .57), c.A.ma, .7);
  if (e.elast) { const [X, Y] = px(v, e.elast), [MX, MY] = px(v, main), long = Math.hypot(e.elast[0] - main[0], e.elast[1] - main[1]); g.strokeStyle = LAGON; g.lineWidth = Math.max(2, 5.5 - long * 1.8); g.beginPath(); g.moveTo(X, Y); g.lineTo(MX, MY); g.stroke(); g.fillStyle = "#77859b"; g.fillRect(X - 3, 0, 8, sol); g.fillStyle = LAGON; g.beginPath(); g.arc(X, Y, 6, 0, TAU); g.fill(); }
  bb(c.B, true); j(c.K, true); j(c.J, false); cou(v, c.ep, c.te); buste(v, c.ep, c.mi, c.h, { coul: a("t") }); tete(v, c.te, c.n);
  if (e.charge === "balle") charge(c.A.ma);
  bb(c.A, false); if (e.charge === "haltere") charge(main);
  if (e.barre) { const [X, Y] = px(v, e.barre); g.fillStyle = "#c9d3e2"; g.beginPath(); g.arc(X, Y, 7, 0, TAU); g.fill(); g.strokeStyle = "#0b1020"; g.lineWidth = 2; g.stroke(); }
  if (faux) zone(v, ({ h: c.h, mi: c.mi, co: c.A.co, te: c.te } as Record<string, Pt>)[e.faute!.z], .17);
}
function deFace(toile: HTMLCanvasElement, e: ExoFace, temps: number, faux: boolean) {
  const { g, w, h } = preparer(toile); if (!w || !h) return;
  const x = (temps / e.s) % 1, r = x < .4 ? x / .4 : x < .6 ? 1 : 1 - (x - .6) / .4, k = r * r * (3 - 2 * r), sol = h - 34, ech = Math.min((w - 40) / (e.w[1] - e.w[0]), (sol - 24) / e.w[2], 340), v: Vue = { g, e: ech, ox: w / 2 - ((e.w[0] + e.w[1]) / 2) * ech, oy: sol }, F = e.f(k, faux);
  decor(g, w, h, sol); const a = F.ang * RAD, monde = ([X, Y]: Pt): Pt => [F.h[0] + X * Math.cos(a) - Y * Math.sin(a), F.h[1] + X * Math.sin(a) + Y * Math.cos(a)], c = (s: string) => effort(e.fort.includes(s) ? .3 : 0);
  if (e.elast) { const [X, Y] = px(v, e.elast), [MX, MY] = px(v, monde(F.b[0][1])); g.fillStyle = "#77859b"; g.fillRect(X - 3, 0, 8, sol); g.strokeStyle = LAGON; g.lineWidth = 3.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(MX, MY); g.stroke(); }
  const [ox, oy] = px(v, F.h), L: Vue = { g, e: ech, ox: 0, oy: 0 }; g.save(); g.translate(ox, oy); g.rotate(-a);
  F.j.forEach(([gx, gy, cx, cy], i) => jambe(L, [0, i ? -.08 : .08], [gx, gy], [cx, cy], F.ang > 60 ? [cx - .055, cy + (i ? -.03 : .03)] : [cx - .06, cy - .02], { dessus: true, coul: c("c"), bas: c("j"), short: !e.fort.includes("c") }));
  cou(L, [.5, 0], [.7, 0]); busteDessus(L, .5, 0, .2, true); teteDessus(L, .73, { face: true });
  F.b.forEach(([co, ma], i) => { const actif = e.fort === "b" || (e.fort === "a" && !i); bras(L, [.45, i ? -.17 : .17], co, ma, { coul: actif && e.fort === "b" ? effort(.3) : undefined, avant: actif ? effort(.3) : undefined, paume: .8 }); });
  g.restore();
  if (e.elast) { const [X, Y] = px(v, e.elast), [MX, MY] = px(v, monde(F.b[0][1])); g.strokeStyle = LAGON; g.lineWidth = 3.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(MX, MY); g.stroke(); }
  if (F.lien) { const p = px(v, monde(F.b[0][1])), q = px(v, monde(F.b[1][1])); g.strokeStyle = LAGON; g.lineWidth = 5.5 - 2.5 * k; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
  if (faux) F.z.forEach((p) => zone(v, monde(p), .13));
}
