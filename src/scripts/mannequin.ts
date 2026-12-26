/**
 * Mannequin commun aux simulateurs /nages : membres galbés, mains, pieds, buste, tête de profil ou de face, avec volume et contour.
 * Tout est en mètres, y vers le haut. « sens » : +1 ventre vers le fond (nageur vers la droite), -1 sur le dos, valeurs intermédiaires quand le corps vrille.
 * Le jaune est réservé à ce qui propulse : le bonnet est celui du club, en silicone noir avec le logo argenté.
 */
import { px, PEAU, SOLEIL, LAGON, TAU, type Pt, type Vue } from "./nage";

export const LOIN = "#a07a72", TISSU = "#1a2440", TISSU_LOIN = "#121a30", CONTOUR = "rgba(38,16,24,.6)";
/** Logo du bonnet (même dessin que le bonnet silicone de la boutique). Une fois chargé, les toiles arrêtées se redessinent */
const LOGO = new Image(); let logo: HTMLCanvasElement | null = null;
LOGO.onload = () => {
  // Le logo épouse l'arrondi du crâne : ses bords se resserrent et descendent, comme sur un bonnet porté
  const c = document.createElement("canvas"), g = c.getContext("2d")!, N = 158, L = 316, A = 1.05; c.width = L; c.height = 150; g.imageSmoothingQuality = "high";
  const X = (i: number) => (Math.sin((i / N - .5) * 2 * A) / Math.sin(A) + 1) * L / 2;
  for (let i = 0; i < N; i++) g.drawImage(LOGO, (i / N) * LOGO.naturalWidth, 0, LOGO.naturalWidth / N, LOGO.naturalHeight, X(i), 30 * (1 - Math.cos((i / N - .5) * 2 * A)) / (1 - Math.cos(A)), X(i + 1) - X(i) + .4, 120);
  logo = c; dispatchEvent(new Event("resize"));
};
LOGO.src = "/nages/logo-bonnet.png";
/** Morphologie choisie par le visiteur (ChoixMannequin.astro) : elle change les volumes et le maillot, jamais les articulations ni les calculs */
type Forme = { bras: number; jambe: number; tete: number; epaules: number; taille: number; hanches: number; nez: number; machoire: number; combi: boolean; chignon: number; buste: Larg };
const FORMES: Record<string, Forme> = {
  homme: { bras: 1, jambe: 1, tete: 1, epaules: 1, taille: .7, hanches: .82, nez: 1, machoire: 1, combi: false, chignon: 0, buste: [[0, .075, .085], [.18, .112, .118], [.5, .118, .13], [.9, .1, .11], [1.35, .092, .1], [1.75, .12, .1], [2, .118, .092]] },
  femme: { bras: .86, jambe: .95, tete: .96, epaules: .92, taille: .62, hanches: .86, nez: .78, machoire: .9, combi: true, chignon: .02, buste: [[0, .066, .074], [.18, .098, .108], [.5, .103, .126], [.9, .086, .096], [1.35, .082, .088], [1.75, .12, .094], [2, .116, .088]] },
  enfant: { bras: .8, jambe: .84, tete: 1.17, epaules: .88, taille: .68, hanches: .74, nez: .5, machoire: .9, combi: true, chignon: 0, buste: [[0, .062, .07], [.18, .09, .096], [.5, .094, .102], [.9, .086, .098], [1.35, .082, .092], [1.75, .1, .086], [2, .097, .078]] },
};
const CLE = "cao-mannequin"; export const FORME_DEFAUT = "homme";
export const formeChoisie = () => { try { const f = localStorage.getItem(CLE) ?? ""; return Object.hasOwn(FORMES, f) ? f : FORME_DEFAUT; } catch { return FORME_DEFAUT; } };
let F = FORMES[formeChoisie()];
/** Change de mannequin, garde le choix sur l'appareil et redessine les toiles, même arrêtées */
export function choisirForme(f: string) { if (!Object.hasOwn(FORMES, f)) return; F = FORMES[f]; try { localStorage.setItem(CLE, f); } catch { /* le choix vaut pour cette page */ } dispatchEvent(new Event("resize")); }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const entre = (a: Pt, b: Pt, k: number): Pt => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/** Mélange de deux couleurs #rrggbb */
export function mele(a: string, b: string, k: number) {
  const n = (s: string, i: number) => parseInt(s.slice(1 + 2 * i, 3 + 2 * i), 16), q = Math.max(0, Math.min(1, k));
  return "#" + [0, 1, 2].map((i) => Math.round(lerp(n(a, i), n(b, i), q)).toString(16).padStart(2, "0")).join("");
}
/** Couleur d'un membre selon la force qu'il exerce sur l'eau : peau au repos, jaune quand il propulse */
export const effort = (f: number, loin = false) => mele(loin ? LOIN : PEAU, loin ? "#9dbd1c" : SOLEIL, f <= .04 ? 0 : .45 + f * .9);

/** Courbe fermée et lisse qui passe entre les points */
function lisser(v: Vue, pts: Pt[]) {
  const c = new Path2D(), p = pts.map((q) => px(v, q)), n = p.length, m = (i: number): Pt => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2];
  c.moveTo(...m(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(p[i % n][0], p[i % n][1], ...m(i)); c.closePath(); return c;
}
type Piece = { c: Path2D; coul: string; axe: Pt[]; r: number; trait?: boolean };
/** Pièces d'un même membre : tous les contours d'abord, puis les volumes. Les jonctions restent donc sans trait. Lumière venue de la surface, ombre dessous. */
function peindre(v: Vue, pieces: Piece[]) {
  const g = v.g; g.save(); g.lineJoin = g.lineCap = "round"; g.strokeStyle = CONTOUR; g.lineWidth = Math.max(1.8, .013 * v.e);
  for (const p of pieces) if (p.trait !== false) g.stroke(p.c);
  for (const p of pieces) { g.fillStyle = p.coul; g.fill(p.c); }
  for (const { c, coul, axe, r } of pieces) {
    if (coul === TISSU || coul === TISSU_LOIN) continue; g.save(); g.clip(c);
    const ligne = (dy: number, l: number, s: string) => { g.strokeStyle = s; g.lineWidth = l * v.e; g.beginPath(); axe.forEach((q, i) => { const [x, y] = px(v, [q[0], q[1] + dy]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    ligne(-r * 1.05, r * 1.1, "rgba(90,20,30,.11)"); ligne(-r * 1.2, r * .75, "rgba(80,15,35,.14)"); ligne(r * .5, r * .8, "rgba(255,255,255,.12)"); ligne(r * .55, r * .35, "rgba(255,255,255,.17)"); g.restore();
  }
  g.restore();
}
const volume = (v: Vue, c: Path2D, coul: string, axe: Pt[], r: number, trait = true) => peindre(v, [{ c, coul, axe, r, trait }]);
/** Largeurs : [position (0 = premier point, 1 = deuxième…), demi-largeur côté dos, demi-largeur côté ventre] */
type Larg = [number, number, number][];
function tube(v: Vue, pts: Pt[], larg: Larg, coul: string, o: { sens?: number; de?: number; a?: number; trait?: boolean; k?: number } = {}): Piece {
  const { sens = 1, de = 0, a = pts.length - 1, trait = true, k = 1 } = o, n = pts.length - 1, dir: Pt[] = [];
  for (let i = 0; i < n; i++) { const x = pts[i + 1][0] - pts[i][0], y = pts[i + 1][1] - pts[i][1], d = Math.hypot(x, y); dir.push(d > .012 ? [x / d, y / d] : dir[i - 1] ?? [0, -1]); }
  const J = .16, en = (s: number): { p: Pt; d: Pt } => {
    const i = Math.min(n - 1, Math.floor(s)), j = Math.round(s);
    if (j > 0 && j < n && Math.abs(s - j) < J) { const u = (s - j + J) / (2 * J), A = entre(pts[j], pts[j - 1], J), B = entre(pts[j], pts[j + 1], J), d = entre(dir[j - 1], dir[j], u), l = Math.hypot(...d) || 1; return { p: entre(entre(A, pts[j], u), entre(pts[j], B, u), u), d: l < .15 ? dir[j] : [d[0] / l, d[1] / l] }; }
    return { p: entre(pts[i], pts[i + 1], s - i), d: dir[i] };
  };
  const w = (s: number) => { let i = 0; while (i < larg.length - 2 && s > larg[i + 1][0]) i++; const [s0, a0, b0] = larg[i], [s1, a1, b1] = larg[i + 1], u = Math.max(0, Math.min(1, (s - s0) / (s1 - s0))), q = u * u * (3 - 2 * u), x = lerp(a0, a1, q) * k, y = lerp(b0, b1, q) * k; return [(x + y) / 2 + ((x - y) / 2) * sens, (x + y) / 2 - ((x - y) / 2) * sens]; };
  const N = Math.max(6, Math.round((a - de) * 11)), G: Pt[] = [], D: Pt[] = [], axe: Pt[] = []; let r = 0;
  for (let i = 0; i <= N; i++) { const s = lerp(de, a, i / N), { p, d } = en(s), [x, y] = w(s), m: Pt = [d[1], -d[0]]; axe.push(p); r = Math.max(r, (x + y) / 2); G.push([p[0] + m[0] * x, p[1] + m[1] * x]); D.push([p[0] - m[0] * y, p[1] - m[1] * y]); }
  const bout = (s: number, q: number): Pt[] => { const { p, d } = en(s), [x, y] = w(s), m: Pt = [d[1], -d[0]], l = ((x + y) / 2) * q; return [[p[0] + d[0] * l * .8 + m[0] * x * .7, p[1] + d[1] * l * .8 + m[1] * x * .7], [p[0] + d[0] * l * 1.05, p[1] + d[1] * l * 1.05], [p[0] + d[0] * l * .8 - m[0] * y * .7, p[1] + d[1] * l * .8 - m[1] * y * .7]]; };
  const c = lisser(v, [...G, ...bout(a, 1), ...D.reverse(), ...bout(de, -1).reverse()]); return { c, coul, axe, r, trait };
}

const L_BRAS: Larg = [[0, .055, .055], [.22, .06, .057], [.6, .047, .046], [1, .037, .037], [1.28, .044, .042], [1.75, .029, .029], [2, .025, .025]];
type Bras = { coul?: string; avant?: string; po?: Pt; paume?: number; pouce?: number; k?: number };
/** Bras complet : épaule, coude, bout des doigts. paume : 0 = main vue par la tranche, 1 = main vue à plat ; pouce : côté du pouce, 0 = caché */
export function bras(v: Vue, ep: Pt, co: Pt, ma: Pt, o: Bras = {}) {
  const { coul = PEAU, avant = coul, paume = 0, pouce = 0 } = o, k = (o.k ?? 1) * F.bras, po = o.po ?? entre(co, ma, .57), long = Math.hypot(ma[0] - po[0], ma[1] - po[1]), P = [ep, co, po];
  const haut = [tube(v, P, L_BRAS, coul, { a: 1.04, k })], bas = [tube(v, P, L_BRAS, avant, { de: avant === coul ? .97 : .9, k })], la = main(v, po, ma, long, avant, paume, pouce, k);
  // Un avant-bras replié sur le bras garde son contour, sinon les deux se confondent
  const x = (co[0] - ep[0]) * (po[0] - co[0]) + (co[1] - ep[1]) * (po[1] - co[1]), plie = x < -.35 * Math.hypot(co[0] - ep[0], co[1] - ep[1]) * Math.hypot(po[0] - co[0], po[1] - co[1]);
  if (plie) { peindre(v, haut); peindre(v, [...bas, ...la]); } else peindre(v, [...haut, ...bas, ...la]);
  if (long >= .085) { if (paume > .4) doigts(v, po, ma, long, paume, k); else pouceTranche(v, po, ma, long, k); }
}
function main(v: Vue, po: Pt, ma: Pt, long: number, coul: string, p: number, pouce: number, k: number): Piece[] {
  if (long < .085) { const r = .042 * k; return [{ c: lisser(v, Array.from({ length: 8 }, (_, i): Pt => [ma[0] + Math.cos((i / 8) * TAU) * r, ma[1] + Math.sin((i / 8) * TAU) * r])), coul, axe: [ma, [ma[0] + .001, ma[1]]], r }]; }
  const d: Pt = [(ma[0] - po[0]) / long, (ma[1] - po[1]) / long], s = pouce || 1, n: Pt = [d[1] * s, -d[0] * s], q = (a: number, b: number): Pt => [po[0] + d[0] * a * long + n[0] * b * k, po[1] + d[1] * a * long + n[1] * b * k];
  if (p <= .4) { // par la tranche : paume épaisse, doigts à peine fléchis
    const l = [[-.12, .025, .025], [.12, .025, .027], [.36, .026, .028], [.6, .018, .021], [.85, .012, .016], [1.02, .004, .009]];
    return [{ c: lisser(v, [...l.map(([a, b]) => q(a, b)), ...l.map(([a, , b]) => q(a, -b)).reverse()]), coul, axe: [q(0, 0), q(1, 0)], r: .024 }];
  }
  // À plat : une paume et quatre doigts de longueurs différentes, à peine écartés comme dans l'eau
  const u = .55 + .45 * p, l = [[-.12, .024], [.08, .028], [.3, .041 * u], [.5, .043 * u], [.58, .036 * u]];
  const paume: Piece = { c: lisser(v, [...l.map(([a, b]) => q(a, b)), ...l.map(([a, b]) => q(a, -b)).reverse()]), coul, axe: [q(0, 0), q(.6, 0)], r: .034 };
  const ds = DOIGTS.map(([b, bout, r]) => tube(v, [q(.44, b * u), q((.44 + bout) / 2, b * u * 1.12), q(bout - .05, b * u * 1.2)], [[0, r * 1.05, r * 1.05], [1, r, r], [2, r * .82, r * .82]], coul, { k: k * u }));
  return [...(pouce ? [tube(v, [q(.08, .016), q(.3, .05 * u), q(.52, .066 * u), q(.64, .066 * u)], [[0, .016, .016], [1, .014, .014], [2, .0115, .0115], [3, .009, .009]], coul, { k })] : []), ...ds, paume];
}
/** Doigts, de l'index à l'auriculaire : écart à l'axe de la main, longueur, demi-largeur */
const DOIGTS: [number, number, number][] = [[.0325, .95, .0098], [.011, 1.03, .0102], [-.0105, .98, .0098], [-.031, .83, .0086]];
function doigts(v: Vue, po: Pt, ma: Pt, long: number, p: number, k: number) {
  const g = v.g, d: Pt = [(ma[0] - po[0]) / long, (ma[1] - po[1]) / long], u = .55 + .45 * p, q = (a: number, b: number): Pt => [po[0] + d[0] * a * long + d[1] * b * k, po[1] + d[1] * a * long - d[0] * b * k];
  g.save(); g.lineCap = "round"; g.strokeStyle = CONTOUR; g.lineWidth = Math.max(.8, .0045 * v.e); g.beginPath();
  for (const b of [-.021, 0, .021]) { g.moveTo(...px(v, q(.56, b * u))); g.lineTo(...px(v, q(.86 - Math.abs(b) * 2, b * u * 1.18))); } g.stroke();
  g.strokeStyle = "rgba(120,60,50,.28)"; g.beginPath(); g.moveTo(...px(v, q(.2, -.02 * u))); g.quadraticCurveTo(...px(v, q(.36, -.004)), ...px(v, q(.42, .03 * u))); g.stroke(); g.restore();
}
/** Main vue par la tranche : le pouce est posé contre l'index, devant nous */
function pouceTranche(v: Vue, po: Pt, ma: Pt, long: number, k: number) {
  const g = v.g, d: Pt = [(ma[0] - po[0]) / long, (ma[1] - po[1]) / long], q = (a: number, b: number): Pt => [po[0] + d[0] * a * long + d[1] * b * k, po[1] + d[1] * a * long - d[0] * b * k];
  const l = (pts: Pt[]) => { g.beginPath(); g.moveTo(...px(v, pts[0])); for (let i = 1; i + 1 < pts.length; i += 2) g.quadraticCurveTo(...px(v, pts[i]), ...px(v, pts[i + 1])); g.stroke(); };
  g.save(); g.lineCap = g.lineJoin = "round"; g.strokeStyle = CONTOUR; g.lineWidth = Math.max(.8, .006 * v.e);
  l([q(.2, -.012), q(.4, -.014), q(.52, -.008), q(.6, -.002), q(.53, .006), q(.44, .012), q(.36, .012)]); // bord du pouce, ouvert vers le poignet
  g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = .006 * v.e; l([q(.26, 0), q(.4, .001), q(.51, 0)]);
  g.strokeStyle = "rgba(120,60,50,.35)"; g.lineWidth = Math.max(.7, .004 * v.e); g.beginPath(); g.moveTo(...px(v, q(.66, .002))); g.lineTo(...px(v, q(.94, .001))); g.stroke(); g.restore();
}

const L_JAMBE: Larg = [[0, .098, .088], [.3, .085, .088], [.7, .062, .07], [1, .05, .055], [1.3, .062, .043], [1.6, .048, .037], [1.92, .032, .03], [2, .032, .03]];
const L_JAMBE_DESSUS: Larg = [[0, .08, .08], [.35, .076, .076], [.8, .056, .056], [1, .052, .052], [1.3, .055, .055], [1.9, .033, .033], [2, .032, .032]];
type Jambe = { coul?: string; bas?: string; sens?: number; dessus?: boolean; short?: boolean; k?: number; derriere?: boolean };
/** Jambe complète : hanche, genou, cheville, bout du pied. Mollet côté dos, cuissard sur le haut de la cuisse */
export function jambe(v: Vue, ha: Pt, ge: Pt, ch: Pt, or: Pt, o: Jambe = {}) {
  const { coul = PEAU, bas = coul, sens = 1, dessus = false, short = true } = o, k = (o.k ?? 1) * F.jambe, l = dessus ? L_JAMBE_DESSUS : L_JAMBE, P = [ha, ge, ch];
  const cuisse = [tube(v, P, l, coul, { sens, a: 1.04, k })]; const collant = short ? [tube(v, P, l.map(([s, a, b]) => [s, a + .003, b + .003]), coul === LOIN ? TISSU_LOIN : TISSU, { sens, a: .42, trait: false, k })] : [];
  // Vu de derrière, le tibia et le pied sont plus près de nous que la cuisse
  if (o.derriere) { peindre(v, cuisse); peindre(v, collant); peindre(v, [tube(v, P, l, bas, { sens, de: 1, k }), pied(v, ch, or, bas, 0, k)]); return; }
  peindre(v, [pied(v, ch, or, bas, dessus ? 0 : sens, k), ...cuisse, tube(v, P, l, bas, { sens, de: bas === coul ? .97 : .88, k })]); peindre(v, collant);
}
function pied(v: Vue, ch: Pt, or: Pt, coul: string, sens: number, k: number): Piece {
  const L = Math.max(.05, Math.hypot(or[0] - ch[0], or[1] - ch[1])), d: Pt = [(or[0] - ch[0]) / L, (or[1] - ch[1]) / L], n: Pt = [d[1], -d[0]], q = (a: number, b: number): Pt => [ch[0] + d[0] * a * L + n[0] * b * k, ch[1] + d[1] * a * L + n[1] * b * k];
  const f = (x: number, y: number) => (sens ? lerp((x + y) / 2, sens > 0 ? x : y, Math.abs(sens)) : (x + y) / 2); // x : plante et talon, y : cou-de-pied
  const l = [[-.2, .034, .02], [0, .05, .036], [.3, .034, .034], [.65, .03, .022], [.9, .022, .014], [1.03, .008, .006]];
  const c = lisser(v, [...l.map(([a, x, y]) => q(a, f(x, y))), ...l.map(([a, x, y]) => q(a, -f(y, x))).reverse()]); return { c, coul, axe: [q(-.1, 0), q(1, 0)], r: .032 };
}

/** Buste de profil, épaule → milieu du dos → bassin : poitrine, creux des reins, fessier, maillot */
export function buste(v: Vue, ep: Pt, mi: Pt, ha: Pt, o: { sens?: number; k?: number; coul?: string } = {}) {
  const { sens = 1, k = 1, coul = PEAU } = o, peau = coul.toLowerCase() === PEAU, l = Math.hypot(ep[0] - ha[0], ep[1] - ha[1]) || 1, a: Pt = [ep[0] + ((ep[0] - ha[0]) / l) * .035, ep[1] + ((ep[1] - ha[1]) / l) * .035], P = [a, mi, ha];
  const b = tube(v, P, F.buste, coul, { sens, k }), c = b.c, g = v.g, d: Pt = [(a[0] - ha[0]) / l, (a[1] - ha[1]) / l], t = entre(a, ha, .72), n: Pt = [-d[1], d[0]]; peindre(v, [b]);
  g.save(); g.clip(c); const q = (x: number, y: number) => px(v, [t[0] + d[0] * x + n[0] * y, t[1] + d[1] * x + n[1] * y]);
  g.fillStyle = TISSU; g.beginPath(); g.moveTo(...q(0, .2)); g.quadraticCurveTo(...q(-.02, 0), ...q(0, -.2)); g.lineTo(...q(-.5, -.2)); g.lineTo(...q(-.5, .2)); g.fill();
  g.strokeStyle = LAGON; g.lineWidth = .013 * v.e; g.beginPath(); g.moveTo(...q(0, .2)); g.quadraticCurveTo(...q(-.02, 0), ...q(0, -.2)); g.stroke();
  if (F.combi) { // Maillot une pièce : dégagé sous le bras, bretelle sur l'épaule. Buste qui travaille : il laisse voir le jaune
    const P2 = (x: number, y: number) => q(x, y * sens), bord = () => { g.beginPath(); g.moveTo(...P2(.24, .2)); g.bezierCurveTo(...P2(.13, .05), ...P2(.13, -.045), ...P2(.27, -.05)); g.quadraticCurveTo(...P2(.36, -.05), ...P2(.45, -.012)); };
    const tissu = () => { bord(); g.lineTo(...P2(.45, -.05)); g.quadraticCurveTo(...P2(.35, -.085), ...P2(.3, -.2)); g.lineTo(...P2(-.5, -.2)); g.lineTo(...P2(-.5, .2)); g.closePath(); g.fill(); };
    g.save(); g.globalAlpha = peau ? 1 : .35; g.fillStyle = TISSU; tissu(); g.restore();
    g.strokeStyle = LAGON; g.lineWidth = .009 * v.e; bord(); g.stroke();
    const [, y0] = px(v, entre(a, ha, .4)), lum = g.createLinearGradient(0, y0 - .13 * v.e, 0, y0 + .13 * v.e); lum.addColorStop(0, "rgba(150,185,240,.32)"); lum.addColorStop(.5, "rgba(150,185,240,.05)"); lum.addColorStop(1, "rgba(0,0,0,.2)");
    if (peau) { g.fillStyle = lum; tissu(); }
  }
  // Bas des côtes et omoplate, à peine marqués
  else { g.strokeStyle = "rgba(90,35,45,.28)"; g.lineWidth = .009 * v.e; g.beginPath(); g.moveTo(...q(.12, -.11 * sens)); g.quadraticCurveTo(...q(.17, -.03 * sens), ...q(.27, -.01 * sens)); g.stroke(); }
  g.restore();
}
/** Cou, à dessiner avant le buste */
export const cou = (v: Vue, ep: Pt, te: Pt) => peindre(v, [tube(v, [ep, te], [[0, .07, .07], [.5, .055, .055], [1, .055, .055]], PEAU, { k: F.bras })]);

/** Matière du bonnet : silicone noir satiné, éclairé par la surface, avec un reflet de l'eau dessous. c : centre du crâne */
function silicone(v: Vue, forme: Path2D, c: Pt) {
  const g = v.g, [x, y] = px(v, c), e = v.e, f = g.createRadialGradient(x + .015 * e, y - .075 * e, 0, x, y - .01 * e, .15 * e);
  f.addColorStop(0, "#465063"); f.addColorStop(.4, "#212732"); f.addColorStop(.78, "#0e1117"); f.addColorStop(1, "#06080b");
  g.fillStyle = f; g.fill(forme); g.save(); g.clip(forme);
  const haut = (a: number, bas: string) => { const d = g.createLinearGradient(0, y - .12 * e, 0, y + .12 * e); d.addColorStop(0, `rgba(222,233,250,${a})`); d.addColorStop(.45, `rgba(222,233,250,${a * .12})`); d.addColorStop(1, bas); return d; };
  // Bande brillante parallèle au sommet, puis arête fine
  g.save(); g.translate(0, .026 * e); g.strokeStyle = haut(.13, "rgba(0,0,0,0)"); g.lineWidth = .026 * e; g.stroke(forme); g.strokeStyle = haut(.34, "rgba(0,0,0,0)"); g.lineWidth = .007 * e; g.stroke(forme); g.restore();
  g.strokeStyle = haut(.85, "rgba(70,150,215,.5)"); g.lineWidth = Math.max(1.6, .009 * e); g.stroke(forme);
  g.restore();
}
/** Tête entièrement couverte, vue de face ou de derrière */
export const bonnetRond = (v: Vue, c: Pt, rx: number, ry: number) => silicone(v, lisser(v, Array.from({ length: 16 }, (_, i): Pt => [c[0] + Math.cos((i / 16) * TAU) * rx, c[1] + Math.sin((i / 16) * TAU) * ry])), c);

const VISAGE: [number, number, number, number][] = [[.128, .01, .128, 0], [.112, .062, .112, .055], [.07, .09, .068, .08], [.045, .094, .042, .086], [.028, .088, .026, .087], [.01, .101, .012, .087], [-.007, .121, -.004, .086], [-.017, .119, -.014, .085], [-.025, .1, -.024, .083], [-.034, .1, -.034, .08], [-.04, .107, -.042, .077], [-.046, .098, -.05, .073], [-.053, .105, -.058, .069], [-.062, .093, -.068, .063], [-.075, .1, -.08, .054], [-.092, .092, -.097, .036], [-.101, .068, -.11, .01], [-.09, .028, -.1, -.036], [-.074, -.015, -.07, -.063], [-.06, -.07, -.025, -.083], [.01, -.105, .01, -.087], [.075, -.092, .065, -.082], [.116, -.045, .112, -.055]];
/** Verre de lunettes : joint noir, verre bleuté, œil derrière, éclat. rx et ry en mètres, oeil : décalage de l'iris en part du verre */
function verre(v: Vue, X: number, Y: number, rx: number, ry: number, rot: number, oeil: Pt = [0, 0]) {
  const g = v.g, e = v.e; g.save(); g.translate(X, Y); g.rotate(rot); const ov = (x: number, y: number, a: number, b: number, s: string | CanvasGradient) => { g.fillStyle = s; g.beginPath(); g.ellipse(x * rx * e, y * ry * e, a * rx * e, b * ry * e, 0, 0, TAU); g.fill(); };
  const d = g.createLinearGradient(rx * e, 0, -rx * e, 0); d.addColorStop(0, "#0a86b5"); d.addColorStop(1, "#7be9ff");
  ov(0, 0, 1, 1, "#0b1020"); ov(0, 0, .74, .76, d); ov(oeil[0], oeil[1], .3, .5, "rgba(255,255,255,.75)"); ov(oeil[0], oeil[1], .26, .25, "#16283c"); ov(.38, -.3, .16, .26, "rgba(255,255,255,.85)"); g.restore();
}
/** Tête. deg : direction du sommet du crâne ; tourne : 0 = profil, 1 = visage vers nous, -1 = visage de l'autre côté ; bouche : 0 fermée, 1 ouverte */
export function tete(v: Vue, c: Pt, deg: number, o: { sens?: number; tourne?: number; bouche?: number; k?: number } = {}) {
  const { sens = 1, tourne = 0, bouche = 0 } = o, k = (o.k ?? 1.04) * F.tete, a = (deg * Math.PI) / 180, s = sens < 0 ? -1 : 1, t = Math.abs(tourne), g = v.g;
  const q = (x: number, y: number): Pt => [c[0] + (Math.cos(a) * x + Math.sin(a) * y * s) * k, c[1] + (Math.sin(a) * x - Math.cos(a) * y * s) * k], Q = (x: number, y: number) => px(v, q(x, y));
  // [vers le sommet, vers le visage] de profil, puis de face : front, nez, lèvres, menton, mâchoire, nuque
  const PT = VISAGE.map(([x, y, fx, fy]): [number, number, number, number] => {
    const m = x < -.046 && y > .02 ? .013 * bouche : 0; // la mâchoire descend quand la bouche s'ouvre
    if (y > .096 && x > -.03 && x < .02) y = .096 + (y - .096) * F.nez;
    if (fx < -.045) fy *= F.machoire;
    if (x < -.07) { y *= .5 + .5 * F.machoire; x *= .4 + .6 * F.machoire; fx *= .4 + .6 * F.machoire; }
    return [x - m, y, fx - m, fy];
  });
  const p = lisser(v, PT.map(([x, y, fx, fy]) => q(lerp(x, fx, t), lerp(y, fy, t)))); volume(v, p, PEAU, [q(-.06, 0), q(.1, 0)], .1);
  g.save(); g.clip(p);
  g.strokeStyle = "rgba(60,30,60,.16)"; g.lineWidth = .05 * v.e; g.beginPath(); const bas = s > 0 ? -.1 : .1; g.moveTo(...Q(.1, -bas)); g.lineTo(...Q(-.03, -bas)); if (Math.abs(Math.sin(a)) < .5) g.stroke();
  const trace = (pts: [number, number][], coul: string, l: number) => { g.strokeStyle = coul; g.lineWidth = Math.max(.8, l * v.e); g.lineCap = "round"; g.beginPath(); g.moveTo(...Q(...pts[0])); pts[2] ? g.quadraticCurveTo(...Q(...pts[1]), ...Q(...pts[2])) : g.lineTo(...Q(...pts[1])); g.stroke(); };
  if (tourne > -.45 && t < .5) { // oreille à moitié sous le bonnet, angle de la mâchoire
    const [X, Y] = Q(-.016, -.014); g.fillStyle = "#e3ad8c"; g.beginPath(); g.ellipse(X, Y, .024 * k * v.e, .0145 * k * v.e, -a, 0, TAU); g.fill(); g.strokeStyle = "rgba(110,50,45,.55)"; g.lineWidth = Math.max(.8, .005 * v.e); g.stroke();
    trace([[-.002, -.014], [-.012, -.004], [-.03, -.013]], "rgba(120,55,45,.5)", .005); trace([[-.045, -.004], [-.08, .006], [-.088, .045]], "rgba(130,65,55,.22)", .007);
  }
  // Bonnet : du front à la nuque ; il couvre tout quand le visage est de l'autre côté
  const dos = tourne < 0, H = [lerp(.085, dos ? -.09 : .062, t), lerp(-.01, dos ? -.085 : .075, t), lerp(-.055, dos ? -.07 : .05, t)];
  const ourlet = (d: number) => { const c = new Path2D(); c.moveTo(...Q(H[0] + d, .16)); c.quadraticCurveTo(...Q(H[1] + d, 0), ...Q(H[2] + d, -.16)); return c; };
  g.strokeStyle = "rgba(45,15,25,.3)"; g.lineWidth = .02 * v.e; g.stroke(ourlet(-.004)); g.restore();
  // Le silicone a une épaisseur : il dépasse un peu du crâne
  const crane = lisser(v, PT.map(([x, y, fx, fy]) => { const ch = x > 0 && x < .1 && y < -.08 ? F.chignon * (1 - t) : 0; return q(.02 + (lerp(x, fx, t) - .02) * 1.05, lerp(y, fy, t) * 1.05 - ch); })), bon = ourlet(0); bon.lineTo(...Q(.25, -.2)); bon.lineTo(...Q(.25, .2)); bon.closePath(); g.save(); g.clip(bon);
  silicone(v, crane, q(.03, 0));
  g.clip(crane);
  g.strokeStyle = "rgba(170,188,214,.5)"; g.lineWidth = Math.max(1, .005 * v.e); g.stroke(ourlet(.009)); // bourrelet du bord
  const large = Math.cos((t * Math.PI) / 2);
  if (logo && large > .3) { const [X, Y] = Q(.071, -.012 - .05 * t), l = .138 * k * v.e; g.translate(X, Y); g.rotate(Math.PI / 2 - a); g.scale(large, 1); g.imageSmoothingQuality = "high"; g.drawImage(logo, -l / 2, -l * .2, l, l * .475); }
  g.restore(); g.save(); g.clip(p);
  if (tourne > -.45) {
    const y = lerp(.082, .036, t), face = t > .35, ell = (x: number, f: number, rx: number, ry: number, coul: string) => { const [X, Y] = Q(x, f); g.fillStyle = coul; g.beginPath(); g.ellipse(X, Y, rx * k * v.e, ry * k * v.e, -a, 0, TAU); g.fill(); };
    // Pommettes, nez
    ell(-.022, lerp(.058, .05, t), .017, .019, "rgba(222,92,78,.17)"); if (face) ell(-.022, -.05, .017, .019, "rgba(222,92,78,.17)");
    if (face) { trace([[.016, .004], [-.004, .008], [-.014, .012]], "rgba(130,65,50,.45)", .006); for (const c of [1, -1]) ell(-.018, c * .0085, .003, .0048, "rgba(90,35,35,.7)"); for (const c of [1, -1]) trace([[.054, c * .02], [.06, c * .036], [.054, c * .054]], "#6b4630", .007); }
    else { ell(-.0165, .105 - .01 * (1 - F.nez), .0032, .0052, "rgba(90,35,35,.75)"); trace([[-.008, .096], [-.018, .092], [-.022, .097]], "rgba(130,65,50,.4)", .005); }
    // Bouche : lèvres, puis intérieur et dents quand elle s'ouvre
    const by = lerp(.1, 0, t), bx = -.0465 - .006 * bouche, lb = lerp(.015, .025, t), ob = .015 * bouche;
    if (bouche > .15) { ell(bx, by, ob + .0075, lb + .003, "#c0695f"); ell(bx, by, ob + .002, lb - .002, "#54101c"); ell(bx + ob * .72, by, .0045, lb * .66, "#f6f1ea"); }
    else { ell(bx + .0055, by, .0052, lb * .85, "#c97a6c"); ell(bx - .0062, by, .006, lb * .75, "#d18677"); trace([[bx, by - lb], [bx - .002, by], [bx, by + (face ? lb : .02)]], "rgba(110,40,42,.85)", .005); }
    // Lunettes : élastique par-dessus le bonnet, puis les verres
    const eg = new Path2D(); eg.moveTo(...Q(.03, lerp(y, .1, t))); eg.quadraticCurveTo(...Q(.03, -.02), ...Q(.018, -.12)); g.lineCap = "butt"; g.strokeStyle = "#05070b"; g.lineWidth = .013 * v.e; g.stroke(eg); g.strokeStyle = "#4b5a70"; g.lineWidth = .007 * v.e; g.stroke(eg);
    if (t > .35) verre(v, ...Q(.03, -y), .02 * k, .026 * k, -a); verre(v, ...Q(.03, y), .02 * k, lerp(.021, .026, t) * k, -a, [0, (face ? 0 : .22) * s]);
  }
  g.restore();
}

/** Buste vu du dessus, tête vers la droite. l : demi-largeur d'épaules ; face : poitrine visible (dos) ou dos visible (papillon, brasse) */
export function busteDessus(v: Vue, xe: number, xh: number, l: number, face: boolean) {
  const larg = l; l *= F.epaules; const T = (xe - xh) / .56, d: [number, number][] = [[.62, .05], [.6, l * .62], [.56, l * .98], [.47, l * 1.0], [.36, l * .88], [.2, larg * F.taille], [.1, larg * F.taille], [0, larg * F.hanches], [-.09, larg * F.hanches * .98], [-.13, larg * .4]];
  const P = [...d.map(([x, y]): Pt => [xh + x * T, y]), ...d.map(([x, y]): Pt => [xh + x * T, -y]).reverse()], c = lisser(v, P), g = v.g; volume(v, c, PEAU, [[xh, 0], [xe, 0]], l * .9);
  const L = (pts: Pt[], s: string, w: number) => { g.strokeStyle = s; g.lineWidth = w * v.e; g.beginPath(); const q = pts.map(([x, y]) => px(v, [xh + x * T, y])); g.moveTo(...q[0]); g.quadraticCurveTo(...q[1], ...q[2]); g.stroke(); }, o = "rgba(100,40,45,.36)";
  g.save(); g.lineCap = "round"; g.clip(c);
  if (face) { L([[.5, 0], [.4, 0], [.12, 0]], o, .008); for (const s of [1, -1]) { L([[.5, s * .02], [.36, s * .02], [.39, s * l * .8]], o, .01); L([[.3, s * l * .7], [.24, s * .06], [.14, s * .05]], o, .007); } }
  else { L([[.52, 0], [.3, 0], [.1, 0]], o, .013); for (const s of [1, -1]) L([[.5, s * l * .45], [.38, s * l * .25], [.35, s * l * .7]], o, .01); }
  if (F.combi) { // maillot une pièce : dos nageur, ou encolure ronde devant
    const q = (x: number, y: number) => px(v, [xh + x * T, y * l]), h = face ? .43 : .36, demi = () => { g.beginPath(); g.moveTo(...q(.28, 1.2)); g.quadraticCurveTo(...q(.36, .5), ...q(.64, .52)); g.lineTo(...q(.64, .3)); g.quadraticCurveTo(...q(h, .3), ...q(h, 0)); g.quadraticCurveTo(...q(h, -.3), ...q(.64, -.3)); g.lineTo(...q(.64, -.52)); g.quadraticCurveTo(...q(.36, -.5), ...q(.28, -1.2)); };
    demi(); g.strokeStyle = LAGON; g.lineWidth = .012 * v.e; g.stroke(); g.lineTo(...q(-.2, -1.2)); g.lineTo(...q(-.2, 1.2)); g.closePath(); g.fillStyle = TISSU; g.fill();
    g.fillStyle = "rgba(150,185,240,.13)"; g.beginPath(); g.moveTo(...q(.3, .75)); g.quadraticCurveTo(...q(.1, .35), ...q(-.15, .6)); g.lineTo(...q(-.15, .8)); g.quadraticCurveTo(...q(.1, .55), ...q(.3, .9)); g.fill();
  }
  const [hx] = px(v, [xh + .075 * T, 0]), [bx] = px(v, [xh - .2, 0]), y0 = v.oy; g.fillStyle = TISSU; g.fillRect(bx, y0 - .3 * v.e, hx - bx, .6 * v.e); if (!F.combi) g.fillStyle = LAGON; g.fillRect(hx - .008 * v.e, y0 - .3 * v.e, .013 * v.e, .6 * v.e);
  g.restore();
}
/** Tête vue du dessus. face : visage vers nous (dos) ; leve : 0 à 1, visage qui apparaît devant quand la tête se lève */
export function teteDessus(v: Vue, x: number, o: { face?: boolean; leve?: number; k?: number } = {}) { tete(v, [x, 0], 0, { tourne: o.face ? 1 : -1, bouche: o.face ? .5 : 0, k: o.k ?? 1.04 }); if (o.leve) { const g = v.g, [X, Y] = px(v, [x + .1 * F.tete, 0]); g.fillStyle = PEAU; g.beginPath(); g.ellipse(X, Y, .035 * o.leve * v.e, .06 * F.tete * v.e, 0, 0, TAU); g.fill(); for (const s of [1, -1]) verre(v, X + .008 * v.e, Y + s * .028 * F.tete * v.e, .013, .02, 0); } }

/* ——— Vue de face : le nageur arrive vers nous ——— */
/** Section d'épaules inclinée par le roulis (radians, positif : le côté droit de l'image descend) */
export function busteFace(v: Vue, c: Pt, l: number, ep: number, r: number, coul = PEAU, trait = true) {
  const hanches = coul === TISSU, kl = hanches ? F.hanches / .82 : F.epaules; l *= kl; ep *= hanches ? kl : lerp(1, F.epaules, .7);
  const pts = Array.from({ length: 20 }, (_, i): Pt => { const a = (i / 20) * TAU, x = Math.cos(a) * l, y = Math.sin(a) * ep * (1 - .18 * Math.abs(Math.cos(a))); return [c[0] + x * Math.cos(r) - y * Math.sin(r), c[1] + x * Math.sin(r) + y * Math.cos(r)]; });
  volume(v, lisser(v, pts), coul, [[c[0] - l * .7 * Math.cos(r), c[1] - l * .7 * Math.sin(r)], [c[0] + l * .7 * Math.cos(r), c[1] + l * .7 * Math.sin(r)]], ep * .8, trait);
  if (F.combi && !hanches) { const [X, Y] = px(v, c), g = v.g; g.fillStyle = TISSU; g.beginPath(); g.ellipse(X, Y, l * .62 * v.e, ep * .8 * v.e, -r, 0, TAU); g.fill(); }
}
/** Tête de face. vis : décalage du visage sur le côté ; leve : visage relevé vers nous ; null : seul le bonnet se voit */
export function teteFace(v: Vue, c: Pt, vis: number | null, leve = 0, bouche = 0) {
  if (F.tete !== 1) { const [X, Y] = px(v, c); v = { ...v, e: v.e * F.tete }; v.ox = X - c[0] * v.e; v.oy = Y + c[1] * v.e; } // toute la tête change d'échelle autour de son centre
  const g = v.g, o = lisser(v, Array.from({ length: 16 }, (_, i): Pt => [c[0] + Math.cos((i / 16) * TAU) * .1, c[1] + Math.sin((i / 16) * TAU) * .118])), ell = (x: number, y: number, rx: number, ry: number, s: string) => { const [X, Y] = px(v, [c[0] + x, c[1] + y]); g.fillStyle = s; g.beginPath(); g.ellipse(X, Y, rx * v.e, ry * v.e, 0, 0, TAU); g.fill(); };
  bonnetRond(v, c, .103, .121); g.save(); g.clip(o);
  if (vis !== null) {
    const y = -.175 + .14 * leve; ell(vis, y, .087, .087, "rgba(170,188,214,.45)"); ell(vis, y, .083, .083, "#0b0e13"); ell(vis, y, .08, .08, PEAU);
    for (const s of [1, -1]) ell(vis + s * .047, y - .008, .017, .014, "rgba(222,92,78,.17)");
    g.strokeStyle = "#0b1020"; g.lineWidth = .008 * v.e; g.beginPath(); g.moveTo(...px(v, [c[0] + vis - .1, c[1] + y + .044])); g.quadraticCurveTo(...px(v, [c[0] + vis, c[1] + y + .034]), ...px(v, [c[0] + vis + .1, c[1] + y + .044])); g.stroke();
    for (const s of [1, -1]) verre(v, ...px(v, [c[0] + vis + s * .032, c[1] + y + .036]), .019, .025, -Math.PI / 2);
    ell(vis, y + .006, .009, .011, "rgba(190,110,85,.35)"); for (const s of [1, -1]) ell(vis + s * .005, y - .002, .003, .0022, "rgba(90,35,35,.7)");
    if (bouche > .15) { ell(vis, y - .032, .024, .008 + .013 * bouche, "#c0695f"); ell(vis, y - .032, .019, .003 + .012 * bouche, "#54101c"); ell(vis, y - .03 + .009 * bouche, .014, .0035, "#f6f1ea"); }
    else { ell(vis, y - .027, .02, .0045, "#c97a6c"); ell(vis, y - .035, .017, .005, "#d18677"); ell(vis, y - .031, .021, .0016, "rgba(110,40,42,.85)"); }
  }
  g.restore();
}
