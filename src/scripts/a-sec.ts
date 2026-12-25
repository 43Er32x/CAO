/** Page « À sec » : mannequin qui montre chaque exercice, séance composée selon l'âge, le matériel et le temps, minuteur de respiration. */
import { $, $$, tr, nb, val, ecrire, calme, RAD, TAU, LAGON, SOLEIL, DOUX, preparer, px, choix, type Pt, type Vue } from "./nage";
import { bras, jambe, buste, cou, tete, effort, LOIN } from "./mannequin";
import { LONG, plier } from "./corps";

/* ——— Postures ——— en mètres, sol à y = 0, nageur tourné vers la droite.
   h : bassin ; t : direction bassin → épaule (degrés) ; n : tête par rapport au buste ; b / B : bras proche / du fond, en angles [bras, avant-bras] ;
   m / M : main posée au sol ou tenue à un point fixe ; p / P : chevilles ; f / F : direction du pied ; d : dos rond (+) ou creux (-) ; e : épaule qui glisse */
type Pose = { h: Pt; t: number; n?: number; b?: Pt; B?: Pt; m?: Pt; M?: Pt; p: Pt; P?: Pt; f?: number; F?: number; d?: number; e?: Pt };
type Exo = { k: [number, Pose][]; s: number; plat?: boolean; coude?: number; u?: [Pt, Pt]; fort: string; elast?: Pt; barre?: Pt; mur?: number; charge?: "haltere" | "balle" };
const D: Pose = { h: [0, .92], t: 88, p: [0, .06], f: -9, b: [-88, -80] };
const QUATRE: Pose = { h: [-.3, .49], t: 8, m: [.2, .04], p: [-.72, .06], f: 180 };
const HAUT: Pose = { h: [-.123, .434], t: 15.8, m: [.36, .04], p: [-.95, .2], f: -78 };
const DOS: Pose = { h: [0, .12], t: 180, b: [90, 90], p: [.42, .56], f: 20 };
const EXOS: Record<string, Exo> = {
  squat: { s: 3.2, fort: "c", k: [[0, { ...D, b: [-60, -50] }], [.45, { h: [-.22, .5], t: 56, b: [0, 0], p: [0, .06], f: -9 }], [.55, { h: [-.22, .5], t: 56, b: [0, 0], p: [0, .06], f: -9 }], [1, { ...D, b: [-60, -50] }]] },
  fente: { s: 3.4, fort: "c", k: [[0, { ...D, b: [-115, -50] }], [.45, { h: [-.25, .5], t: 86, b: [-115, -50], p: [.05, .06], f: -9, P: [-.72, .2], F: -72 }], [.55, { h: [-.25, .5], t: 86, b: [-115, -50], p: [.05, .06], f: -9, P: [-.72, .2], F: -72 }], [1, { ...D, b: [-115, -50] }]] },
  pont: { s: 3.2, fort: "c", k: [[0, { h: [0, .11], t: 180, b: [-3, -5], p: [.42, .06], f: -9 }], [.4, { h: [-.067, .36], t: 210, n: -30, b: [-3, -5], p: [.42, .06], f: -9 }], [.65, { h: [-.067, .36], t: 210, n: -30, b: [-3, -5], p: [.42, .06], f: -9 }], [1, { h: [0, .11], t: 180, b: [-3, -5], p: [.42, .06], f: -9 }]] },
  charniere: { s: 3.6, fort: "c", charge: "haltere", k: [[0, { ...D, b: [-88, -88] }], [.5, { h: [-.22, .86], t: 12, b: [-90, -90], p: [0, .06], f: -9 }], [1, { ...D, b: [-88, -88] }]] },
  mollets: { s: 2.4, fort: "j", k: [[0, D], [.4, { ...D, h: [.07, 1.035], p: [.07, .175], f: -50 }], [.6, { ...D, h: [.07, 1.035], p: [.07, .175], f: -50 }], [1, D]] },
  saut: { s: 2.2, fort: "cj", k: [[0, D], [.3, { h: [-.18, .6], t: 50, b: [-130, -130], p: [0, .06], f: -9 }], [.38, { h: [-.18, .6], t: 50, b: [-130, -130], p: [0, .06], f: -9 }], [.52, { h: [.03, 1.24], t: 88, b: [82, 88], p: [0, .39], f: -65 }], [.68, { h: [0, .78], t: 70, b: [10, 10], p: [0, .06], f: -9 }], [.8, { h: [-.1, .72], t: 62, b: [-40, -30], p: [0, .06], f: -9 }], [1, D]] },
  longueur: { s: 2.8, fort: "cj", k: [[0, { ...D, h: [-.8, .92], p: [-.8, .06] }], [.25, { h: [-.98, .6], t: 48, b: [-135, -135], p: [-.8, .06], f: -9 }], [.32, { h: [-.96, .6], t: 48, b: [-135, -135], p: [-.8, .06], f: -9 }], [.44, { h: [-.35, 1.02], t: 62, b: [55, 60], p: [-.78, .33], f: -60 }], [.54, { h: [.2, 1], t: 62, b: [20, 20], p: [.5, .4], f: 5 }], [.64, { h: [.48, .56], t: 52, b: [-10, -10], p: [.72, .06], f: -9 }], [.76, { h: [.5, .56], t: 52, b: [-10, -10], p: [.72, .06], f: -9 }], [1, { ...D, h: [.72, .92], p: [.72, .06] }]] },
  lancer: { s: 2.4, fort: "tb", charge: "balle", k: [[0, { ...D, b: [-50, -20] }], [.35, { ...D, h: [.03, .98], p: [.03, .12], f: -28, b: [95, 85] }], [.42, { ...D, h: [.03, .98], p: [.03, .12], f: -28, b: [95, 85] }], [.56, { h: [-.24, .64], t: 30, b: [-65, -70], p: [0, .06], f: -9 }], [.7, { h: [-.24, .64], t: 30, b: [-65, -70], p: [0, .06], f: -9 }], [1, { ...D, b: [-50, -20] }]] },
  tractions: { s: 3.6, fort: "tb", coude: -1, barre: [.02, 2.35], k: [[0, { h: [0, 1.15], t: 90, m: [.02, 2.35], p: [-.12, .33], f: -80 }], [.4, { h: [-.02, 1.68], t: 98, m: [.02, 2.35], p: [-.25, .9], f: -100 }], [.5, { h: [-.02, 1.68], t: 98, m: [.02, 2.35], p: [-.25, .9], f: -100 }], [1, { h: [0, 1.15], t: 90, m: [.02, 2.35], p: [-.12, .33], f: -80 }]] },
  tirage: { s: 3, fort: "tb", elast: [1.15, 1.95], k: [[0, { h: [-.12, .9], t: 74, b: [28, 28], p: [0, .06], f: -9 }], [.45, { h: [-.12, .9], t: 74, b: [-98, -96], p: [0, .06], f: -9 }], [.55, { h: [-.12, .9], t: 74, b: [-98, -96], p: [0, .06], f: -9 }], [1, { h: [-.12, .9], t: 74, b: [28, 28], p: [0, .06], f: -9 }]] },
  coude: { s: 3.6, fort: "ab", elast: [1.3, 1.08], k: [[0, { h: [-.3, .84], t: 14, n: -4, b: [2, 2], p: [-.06, .06], f: -9 }], [.3, { h: [-.3, .84], t: 14, n: -4, b: [-14, -88], p: [-.06, .06], f: -9 }], [.42, { h: [-.3, .84], t: 14, n: -4, b: [-14, -88], p: [-.06, .06], f: -9 }], [.65, { h: [-.3, .84], t: 14, n: -4, b: [-150, -165], p: [-.06, .06], f: -9 }], [1, { h: [-.3, .84], t: 14, n: -4, b: [2, 2], p: [-.06, .06], f: -9 }]] },
  pompes: { s: 3, fort: "bt", plat: true, coude: -1, k: [[0, HAUT], [.45, { ...HAUT, h: [-.09, .245], t: 3 }], [.52, { ...HAUT, h: [-.09, .245], t: 3 }], [1, HAUT]] },
  rowing: { s: 2.8, fort: "bt", charge: "haltere", k: [[0, { h: [-.24, .85], t: 20, b: [-90, -90], p: [0, .06], f: -9 }], [.4, { h: [-.24, .85], t: 20, b: [-172, -92], p: [0, .06], f: -9 }], [.55, { h: [-.24, .85], t: 20, b: [-172, -92], p: [0, .06], f: -9 }], [1, { h: [-.24, .85], t: 20, b: [-90, -90], p: [0, .06], f: -9 }]] },
  planche: { s: 6, fort: "t", k: [[0, { h: [-.096, .3], t: 7, b: [-90, 0], p: [-.95, .2], f: -78 }], [.4, { h: [-.096, .3], t: 7, b: [-90, 0], p: [-.95, .2], f: -78 }], [.55, { h: [-.096, .3], t: 7, b: [-90, 0], B: [5, 5], p: [-.95, .2], f: -78 }], [.8, { h: [-.096, .3], t: 7, b: [-90, 0], B: [5, 5], p: [-.95, .2], f: -78 }], [1, { h: [-.096, .3], t: 7, b: [-90, 0], p: [-.95, .2], f: -78 }]] },
  creux: { s: 5, fort: "t", k: [[0, { h: [0, .11], t: 180, b: [178, 180], p: [.86, .08], f: 0 }], [.3, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .3], f: 12 }], [.8, { h: [0, .11], t: 166, n: -4, b: [163, 166], p: [.835, .3], f: 12 }], [1, { h: [0, .11], t: 180, b: [178, 180], p: [.86, .08], f: 0 }]] },
  insecte: { s: 5, fort: "t", k: [[0, DOS], [.4, { ...DOS, b: [168, 170], B: [90, 90], P: [.85, .2], F: 5 }], [.55, { ...DOS, b: [168, 170], B: [90, 90], P: [.85, .2], F: 5 }], [1, DOS]] },
  chien: { s: 5, fort: "t", plat: true, coude: -1, k: [[0, QUATRE], [.4, { ...QUATRE, b: [8, 8], P: [-1.14, .54], F: 184 }], [.65, { ...QUATRE, b: [8, 8], P: [-1.14, .54], F: 184 }], [1, QUATRE]] },
  rotation: { s: 3, fort: "a", elast: [1.05, 1.4], u: [[.12, 1], [.12, 1]], k: [[0, { ...D, b: [-20, 0] }], [.45, { ...D, b: [-20, 88] }], [.55, { ...D, b: [-20, 88] }], [1, { ...D, b: [-20, 0] }]] },
  visage: { s: 3, fort: "b", elast: [1.3, 1.55], u: [[1, 1], [.4, .72]], k: [[0, { ...D, b: [4, 4] }], [.45, { ...D, b: [-178, 42] }], [.6, { ...D, b: [-178, 42] }], [1, { ...D, b: [4, 4] }]] },
  y: { s: 3.4, fort: "b", k: [[0, { h: [-.3, .12], t: 0, b: [-4, 0], p: [-1.15, .08], f: 180 }], [.4, { h: [-.3, .12], t: 5, n: -6, b: [22, 22], p: [-1.15, .08], f: 180 }], [.65, { h: [-.3, .12], t: 5, n: -6, b: [22, 22], p: [-1.15, .08], f: 180 }], [1, { h: [-.3, .12], t: 0, b: [-4, 0], p: [-1.15, .08], f: 180 }]] },
  omoplates: { s: 3, fort: "bt", plat: true, coude: -1, k: [[0, { ...HAUT, d: .03 }], [.45, { ...HAUT, h: [-.123, .41], t: 11.5, e: [0, .06], d: -.02 }], [.55, { ...HAUT, h: [-.123, .41], t: 11.5, e: [0, .06], d: -.02 }], [1, { ...HAUT, d: .03 }]] },
  fleche: { s: 5, fort: "b", mur: -.17, k: [[0, { ...D, t: 90 }], [.35, { ...D, t: 90, b: [90, 91] }], [.8, { ...D, t: 90, b: [90, 91] }], [1, { ...D, t: 90 }]] },
  chevilles: { s: 6, fort: "j", k: [[0, { h: [-.05, .24], t: 82, b: [-70, -20], p: [-.07, .06], f: 180 }], [.5, { h: [-.06, .23], t: 104, b: [-70, -28], p: [-.07, .06], f: 180 }], [1, { h: [-.05, .24], t: 82, b: [-70, -20], p: [-.07, .06], f: 180 }]] },
  hanche: { s: 6, fort: "c", k: [[0, { h: [0, .5], t: 90, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }], [.4, { h: [.15, .43], t: 92, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }], [.75, { h: [.15, .43], t: 92, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }], [1, { h: [0, .5], t: 90, b: [-115, -50], p: [.42, .06], f: -9, P: [-.52, .06], F: 180 }]] },
  pectoraux: { s: 6, fort: "b", coude: 1, mur: -.42, k: [[0, { ...D, h: [-.12, .92], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.1, .06] }], [.4, { ...D, h: [.12, .89], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.34, .06] }], [.75, { ...D, h: [.12, .89], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.34, .06] }], [1, { ...D, h: [-.12, .92], b: undefined, m: [-.36, 1.66], B: [-88, -80], p: [-.1, .06], P: [.1, .06] }]] },
  chat: { s: 5, fort: "t", plat: true, coude: -1, k: [[0, { ...QUATRE, d: -.05, n: 32 }], [.5, { ...QUATRE, d: .09, n: -52 }], [1, { ...QUATRE, d: -.05, n: 32 }]] },
};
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
const CADRES: Record<string, ReturnType<typeof cadre>> = {};
let exo = "squat", temps = 0, joue = !calme;
const toile = $<HTMLCanvasElement>("#c-exo");
function dessiner() {
  const { g, w, h } = preparer(toile); if (!w || !h) return;
  const e = EXOS[exo], x = (temps / e.s) % 1, q = (CADRES[exo] ??= cadre(e)), sol = h - 34, ech = Math.min((w - 40) / (q.x1 - q.x0), (sol - 24) / q.y1, 340), v: Vue = { g, e: ech, ox: w / 2 - ((q.x0 + q.x1) / 2) * ech, oy: sol };
  g.fillStyle = "#101722"; g.fillRect(0, 0, w, h); g.fillStyle = "#1b2432"; g.fillRect(0, sol, w, h - sol); g.fillStyle = "#39465a"; g.fillRect(0, sol, w, 2);
  if (e.mur !== undefined) { const [X] = px(v, [e.mur, 0]); g.fillStyle = "#2b3648"; g.fillRect(X - 14, 0, 14, sol); }
  const c = corps(e, x), a = (s: string, loin = false) => effort(e.fort.includes(s) ? .3 : 0, loin), dc = (p: Pt): Pt => [p[0] + .03, p[1] + .012], j = (J: typeof c.J, loin: boolean) => jambe(v, loin ? dc(c.h) : c.h, loin ? dc(J.ge) : J.ge, loin ? dc(J.ch) : J.ch, loin ? dc(J.or) : J.or, { coul: a("c", loin), bas: a("j", loin), short: !e.fort.includes("c") });
  const charge = (p: Pt) => { const [X, Y] = px(v, p); g.lineWidth = 2; g.strokeStyle = "#0b1020"; if (e.charge === "balle") { g.fillStyle = "#c2553d"; g.beginPath(); g.arc(X, Y, .13 * ech, 0, TAU); g.fill(); g.stroke(); } else { g.fillStyle = "#77859b"; g.beginPath(); g.arc(X, Y, .085 * ech, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#2b3648"; g.beginPath(); g.arc(X, Y, .025 * ech, 0, TAU); g.fill(); } };
  const bb = (B: Bras, loin: boolean) => { const o = { coul: a("b", loin), avant: a(e.fort.includes("a") ? "a" : "b", loin) }; loin ? bras(v, dc(c.rac), dc(B.co), dc(B.ma), { ...o, po: B.po && dc(B.po) }) : bras(v, c.rac, B.co, B.ma, { ...o, po: B.po }); };
  if (e.barre) { const [X, Y] = px(v, e.barre); g.strokeStyle = "#39465a"; g.lineWidth = 4; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, 0); g.stroke(); }
  const main: Pt = melP(c.A.po ?? melP(c.A.co, c.A.ma, .57), c.A.ma, .7);
  if (e.elast) { const [X, Y] = px(v, e.elast), [MX, MY] = px(v, main), long = Math.hypot(e.elast[0] - main[0], e.elast[1] - main[1]); g.strokeStyle = LAGON; g.lineWidth = Math.max(2, 5.5 - long * 1.8); g.beginPath(); g.moveTo(X, Y); g.lineTo(MX, MY); g.stroke(); g.fillStyle = "#77859b"; g.fillRect(X - 3, 0, 8, sol); g.fillStyle = LAGON; g.beginPath(); g.arc(X, Y, 6, 0, TAU); g.fill(); }
  bb(c.B, true); j(c.K, true); j(c.J, false); cou(v, c.ep, c.te); buste(v, c.ep, c.mi, c.h, { coul: a("t") }); tete(v, c.te, c.n);
  if (e.charge === "balle") charge(c.A.ma);
  bb(c.A, false); if (e.charge === "haltere") charge(main);
  if (e.barre) { const [X, Y] = px(v, e.barre); g.fillStyle = "#c9d3e2"; g.beginPath(); g.arc(X, Y, 7, 0, TAU); g.fill(); g.strokeStyle = "#0b1020"; g.lineWidth = 2; g.stroke(); }
}

/* ——— Choix de l'exercice et filtres ——— */
let fam = "tout", mat = "tout";
const puces = $$<HTMLButtonElement>("[data-exo]");
function montrer(id: string, bouger = false) {
  exo = id; temps = calme ? EXOS[id].s * .45 : 0; puces.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.exo === id))); $$("[data-fiche]").forEach((f) => { f.hidden = f.dataset.fiche !== id; });
  ecrire("nom-exo", puces.find((b) => b.dataset.exo === id)!.textContent!); dessiner(); if (bouger) $("#exercices").scrollIntoView({ behavior: calme ? "auto" : "smooth" });
}
function filtrer() {
  let premier = ""; puces.forEach((b) => { const ok = (fam === "tout" || b.dataset.fam === fam) && (mat === "tout" || Number(b.dataset.mat) <= Number(mat)); b.hidden = !ok; if (ok && !premier) premier = b.dataset.exo!; });
  $("#aucun").hidden = !!premier; if (premier && puces.find((b) => b.dataset.exo === exo)!.hidden) montrer(premier);
}
puces.forEach((b) => b.addEventListener("click", () => { montrer(b.dataset.exo!); if (!vus.has(toile)) toile.scrollIntoView({ block: "center", behavior: calme ? "auto" : "smooth" }); }));
choix("famille", (x) => { fam = x; filtrer(); }); choix("materiel", (x) => { mat = x; filtrer(); });
const lecture = $("#b-exo"), etiquette = () => { lecture.textContent = joue ? tr("Pause", "Pause") : tr("Lecture", "Play"); };
lecture.addEventListener("click", () => { joue = !joue; etiquette(); }); etiquette();

/* ——— Séance sur mesure ——— ordre de priorité par but ; chaque exercice porte son matériel (0 rien, 1 élastique, 2 salle) dans la page */
const BUTS: Record<string, string[]> = {
  general: ["squat", "tractions", "pompes", "tirage", "planche", "rotation", "pont", "rowing", "insecte", "fente", "creux", "y", "charniere", "chien", "omoplates", "mollets"],
  vite: ["saut", "squat", "tractions", "lancer", "tirage", "creux", "longueur", "rotation", "pompes", "charniere", "planche", "fente", "omoplates", "pont", "mollets"],
  epaules: ["rotation", "visage", "omoplates", "y", "pectoraux", "rowing", "coude", "chien", "planche", "fleche", "insecte", "pont", "chat"],
  souple: ["fleche", "chevilles", "hanche", "pectoraux", "chat", "y", "chien", "pont", "insecte"],
};
const DOUXS = ["fleche", "chevilles", "hanche", "pectoraux", "chat"], TENUS = ["planche", "creux"], VIFS = ["saut", "longueur", "lancer"], CHARGES = ["tractions", "rowing", "charniere", "squat"], PETITS = ["rotation", "visage", "y", "omoplates", "coude"], COTES = ["fente", "hanche", "pectoraux", "rotation", "rowing"];
const reg = { age: "ado", but: "general", mat: "0", duree: "30" } as Record<string, string>;
function dose(id: string) {
  const enf = reg.age === "enfant", ad = reg.age === "adulte", s = enf || reg.duree === "15" ? 2 : 3, cote = COTES.includes(id) ? tr(" par côté", " per side") : "", f = cote ? 2 : 1;
  if (DOUXS.includes(id)) return { x: "2 × 30 s" + cote, r: 15, t: 2 * (30 * f + 15) };
  if (TENUS.includes(id)) { const d = enf ? 15 : ad ? 40 : 30; return { x: s + " × " + d + " s", r: 40, t: s * (d + 40) }; }
  if (VIFS.includes(id)) { const n = enf ? 4 : 5, r = enf ? 60 : 90; return { x: s + " × " + n, r, t: s * (n * 3 + r) }; }
  if (PETITS.includes(id)) return { x: s + " × 12" + cote, r: 40, t: s * (12 * 3 * f + 40) };
  if (reg.mat === "2" && CHARGES.includes(id) && !enf) { const n = ad ? 6 : 8; return { x: s + " × " + n + cote, r: 120, t: s * (n * 3.5 * f + 120) }; }
  return { x: s + " × " + (enf ? 8 : 10) + cote, r: 60, t: s * ((enf ? 8 : 10) * 3.2 * f + 60) };
}
function composer() {
  const liste = $("#s-liste"), total = Number(reg.duree) * 60, chauffe = 5 * 60; let t = chauffe; liste.replaceChildren();
  const ligne = (n: string, d: string, id?: string) => { const li = document.createElement("li"), a = document.createElement("strong"), b = document.createElement("span"); a.textContent = n; b.textContent = d; li.append(a, b); if (id) { const v = document.createElement("button"); v.type = "button"; v.className = "pastille"; v.textContent = tr("Voir", "Watch"); v.setAttribute("aria-label", tr("Voir : ", "Watch: ") + n); v.addEventListener("click", () => { $<HTMLButtonElement>('[data-famille="tout"]').click(); $<HTMLButtonElement>('[data-materiel="tout"]').click(); montrer(id, true); }); li.append(v); } liste.append(li); };
  ligne(tr("Échauffement", "Warm-up"), tr("5 min : marche rapide ou corde, cercles de bras, squats lents", "5 min: brisk walk or skipping, arm circles, slow squats"));
  for (const id of BUTS[reg.but]) {
    const b = puces.find((p) => p.dataset.exo === id)!; if (Number(b.dataset.mat) > Number(reg.mat) || (reg.age === "enfant" && b.dataset.grand)) continue;
    const d = dose(id); if (t + d.t > total + 45) continue; t += d.t; ligne(b.textContent!, d.x + tr(", repos ", ", rest ") + d.r + " s", id);
  }
  ecrire("s-total", tr("Environ ", "About ") + nb(Math.round(t / 60)) + " min");
  ecrire("s-note", reg.age === "enfant" ? tr("Avec un adulte à côté. Sans charge : on apprend le geste, et on arrête dès qu'il se dégrade.", "With an adult nearby. No weights: learn the movement, and stop as soon as it gets sloppy.") : reg.mat === "2" ? tr("Choisis une charge qui te laisse deux répétitions en réserve. Fais-toi montrer le geste avant d'ajouter du poids.", "Pick a weight that leaves you two reps in reserve. Have someone show you the movement before adding weight.") : tr("Arrête chaque série quand il te reste environ deux répétitions propres.", "End each set when you have about two clean reps left."));
}
for (const c of ["age", "but", "equip", "duree"]) choix("s-" + c, (x) => { reg[c === "equip" ? "mat" : c] = x; composer(); });

/* ——— Minuteur de respiration ——— jamais de durée maximale demandée ; blocage plafonné par le curseur */
type Phase = [string, number, number]; // texte, secondes, taille du cercle à la fin (0 à 1)
const INS = tr("Inspire", "Breathe in"), EXP = tr("Souffle", "Breathe out"), CALME_ = tr("Respire normalement", "Breathe normally");
let prog = "calme", debut = 0, marche = false, tour = 0;
const cycles = (): { n: number; p: Phase[] } => prog === "calme" ? { n: 18, p: [[INS, 4, 1], [EXP, 6, 0]] } : prog === "carre" ? { n: 12, p: [[INS, 4, 1], [tr("Pause", "Pause"), 4, 1], [EXP, 4, 0], [tr("Pause", "Pause"), 4, 0]] } : { n: 5, p: [[CALME_, 56, .3], [INS, 4, 1], [tr("Bloque, relâché", "Hold, relaxed"), val("r-tenue"), 1], [EXP, 4, 0]] };
const rond_ = $<HTMLCanvasElement>("#c-souffle"), depart = $<HTMLButtonElement>("#b-souffle"), pret = $<HTMLInputElement>("#r-pret");
let annonce = "";
function souffle(now: number) {
  const { g, w, h } = preparer(rond_); if (!w) return; const { n, p } = cycles(), T = p.reduce((s, x) => s + x[1], 0), t = marche ? (now - debut) / 1000 : 0; tour = Math.floor(t / T);
  if (marche && tour >= n) { arreter(tr("Terminé. Reste assis un moment.", "Done. Stay seated for a moment.")); return; }
  let r = t % T, i = 0; while (i < p.length - 1 && r >= p[i][1]) r -= p[i++][1];
  const avant = p[(i + p.length - 1) % p.length][2], k = r / p[i][1], doux = k * k * (3 - 2 * k), libre = p[i][0] === CALME_, taille = !marche ? .35 : libre ? .35 + .12 * Math.sin((r / 4.5) * TAU) : mel(avant, p[i][2], doux), R = Math.min(w, h) / 2 - 14, x = w / 2, y = h / 2;
  g.lineWidth = 6; g.strokeStyle = "#263142"; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
  if (marche) { g.strokeStyle = SOLEIL; g.beginPath(); g.arc(x, y, R, -TAU / 4, -TAU / 4 + TAU * k); g.stroke(); }
  g.fillStyle = "rgba(0,224,255,.24)"; g.strokeStyle = LAGON; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * (.42 + .5 * taille), 0, TAU); g.fill(); g.stroke();
  g.textAlign = "center"; g.fillStyle = "#fff"; g.font = "700 " + Math.min(24, w / 14) + "px system-ui"; g.fillText(marche ? p[i][0] : tr("Prêt", "Ready"), x, y - 2); g.fillStyle = DOUX; g.font = "600 17px system-ui"; if (marche) g.fillText(Math.ceil(p[i][1] - r) + " s", x, y + 26);
  if (marche) { const s = tour + "/" + i; if (s !== annonce) { annonce = s; ecrire("souffle-dit", p[i][0] + tr(", tour ", ", round ") + (tour + 1) + tr(" sur ", " of ") + n); } }
}
function arreter(dit = "") { marche = false; annonce = ""; depart.textContent = tr("Démarrer", "Start"); ecrire("souffle-dit", dit); souffle(performance.now()); }
function accord() { const a = prog === "apnee"; $("#zone-apnee").hidden = !a; depart.disabled = a && !pret.checked; ecrire("o-tenue", val("r-tenue") + " s"); }
choix("souffle", (x) => { prog = x; $$("[data-dit]").forEach((e) => { e.hidden = e.dataset.dit !== x; }); accord(); arreter(); });
pret.addEventListener("change", () => { accord(); if (!pret.checked) arreter(); }); $("#r-tenue").addEventListener("input", () => { accord(); arreter(); });
depart.addEventListener("click", () => { if (marche) return arreter(); marche = true; debut = performance.now(); depart.textContent = tr("Arrêter", "Stop"); });

/* ——— Boucle : ne dessine que ce qui est à l'écran ——— */
const vus = new Set<Element>(), oeil = new IntersectionObserver((l) => l.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)))); oeil.observe(toile); oeil.observe(rond_);
let avant = performance.now();
function boucle(now: number) { const dt = Math.min(.1, (now - avant) / 1000); avant = now; if (joue && vus.has(toile)) { temps += dt; dessiner(); } if (marche) souffle(now); requestAnimationFrame(boucle); }
addEventListener("resize", () => { dessiner(); souffle(performance.now()); });
montrer("squat"); composer(); accord(); souffle(avant); requestAnimationFrame(boucle);
