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
  const { coul = PEAU, avant = coul, paume = 0, pouce = 0, k = 1 } = o, po = o.po ?? entre(co, ma, .57), long = Math.hypot(ma[0] - po[0], ma[1] - po[1]), P = [ep, co, po];
  const haut = [tube(v, P, L_BRAS, coul, { a: 1.04, k })], bas = [tube(v, P, L_BRAS, avant, { de: avant === coul ? .97 : .9, k })], la = main(v, po, ma, long, avant, paume, pouce, k);
  // Un avant-bras replié sur le bras garde son contour, sinon les deux se confondent
  const x = (co[0] - ep[0]) * (po[0] - co[0]) + (co[1] - ep[1]) * (po[1] - co[1]), plie = x < -.35 * Math.hypot(co[0] - ep[0], co[1] - ep[1]) * Math.hypot(po[0] - co[0], po[1] - co[1]);
  if (plie) { peindre(v, haut); peindre(v, [...bas, ...la]); } else peindre(v, [...haut, ...bas, ...la]);
  if (paume > .4 && long >= .05) doigts(v, po, ma, long, paume, k);
}
function main(v: Vue, po: Pt, ma: Pt, long: number, coul: string, p: number, pouce: number, k: number): Piece[] {
  if (long < .05) { const r = .042 * k; return [{ c: lisser(v, Array.from({ length: 8 }, (_, i): Pt => [ma[0] + Math.cos((i / 8) * TAU) * r, ma[1] + Math.sin((i / 8) * TAU) * r])), coul, axe: [ma, [ma[0] + .001, ma[1]]], r }]; }
  const d: Pt = [(ma[0] - po[0]) / long, (ma[1] - po[1]) / long], s = pouce || 1, n: Pt = [d[1] * s, -d[0] * s], q = (a: number, b: number): Pt => [po[0] + d[0] * a * long + n[0] * b * k, po[1] + d[1] * a * long + n[1] * b * k];
  const l = [[-.1, .025], [.18, .026 + .01 * p], [.42, .027 + .02 * p], [.72, .022 + .019 * p], [.93, .014 + .014 * p], [1.02, .006 + .006 * p]];
  const m: Piece = { c: lisser(v, [...l.map(([a, b]) => q(a, b)), ...l.map(([a, b]) => q(a, -b)).reverse()]), coul, axe: [q(0, 0), q(1, 0)], r: .03 };
  return pouce ? [tube(v, [q(.12, .012), q(.34, .034 + .022 * p), q(.56, .034 + .03 * p)], [[0, .014, .014], [1, .013, .013], [2, .009, .009]], coul, { k }), m] : [m];
}
function doigts(v: Vue, po: Pt, ma: Pt, long: number, p: number, k: number) {
  const g = v.g, d: Pt = [(ma[0] - po[0]) / long, (ma[1] - po[1]) / long], q = (a: number, b: number): Pt => [po[0] + d[0] * a * long + d[1] * b * k, po[1] + d[1] * a * long - d[0] * b * k];
  g.strokeStyle = CONTOUR; g.lineWidth = Math.max(.8, .005 * v.e); g.beginPath(); for (const b of [-.018, 0, .018]) { g.moveTo(...px(v, q(.55, b * p * 1.1))); g.lineTo(...px(v, q(.97 - Math.abs(b) * 2, b * p * .9))); } g.stroke();
}

const L_JAMBE: Larg = [[0, .098, .088], [.3, .085, .088], [.7, .062, .07], [1, .05, .055], [1.3, .062, .043], [1.6, .048, .037], [1.92, .032, .03], [2, .032, .03]];
const L_JAMBE_DESSUS: Larg = [[0, .08, .08], [.35, .076, .076], [.8, .056, .056], [1, .052, .052], [1.3, .055, .055], [1.9, .033, .033], [2, .032, .032]];
type Jambe = { coul?: string; bas?: string; sens?: number; dessus?: boolean; short?: boolean; k?: number; derriere?: boolean };
/** Jambe complète : hanche, genou, cheville, bout du pied. Mollet côté dos, cuissard sur le haut de la cuisse */
export function jambe(v: Vue, ha: Pt, ge: Pt, ch: Pt, or: Pt, o: Jambe = {}) {
  const { coul = PEAU, bas = coul, sens = 1, dessus = false, short = true, k = 1 } = o, l = dessus ? L_JAMBE_DESSUS : L_JAMBE, P = [ha, ge, ch];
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

const L_BUSTE: Larg = [[0, .075, .085], [.18, .112, .118], [.5, .118, .13], [.9, .1, .11], [1.35, .092, .1], [1.75, .12, .1], [2, .118, .092]];
/** Buste de profil, épaule → milieu du dos → bassin : poitrine, creux des reins, fessier, maillot */
export function buste(v: Vue, ep: Pt, mi: Pt, ha: Pt, o: { sens?: number; k?: number; coul?: string } = {}) {
  const { sens = 1, k = 1, coul = PEAU } = o, l = Math.hypot(ep[0] - ha[0], ep[1] - ha[1]) || 1, a: Pt = [ep[0] + ((ep[0] - ha[0]) / l) * .035, ep[1] + ((ep[1] - ha[1]) / l) * .035], P = [a, mi, ha];
  const b = tube(v, P, L_BUSTE, coul, { sens, k }), c = b.c, g = v.g, d: Pt = [(a[0] - ha[0]) / l, (a[1] - ha[1]) / l], t = entre(a, ha, .72), n: Pt = [-d[1], d[0]]; peindre(v, [b]);
  g.save(); g.clip(c); const q = (x: number, y: number) => px(v, [t[0] + d[0] * x + n[0] * y, t[1] + d[1] * x + n[1] * y]);
  g.fillStyle = TISSU; g.beginPath(); g.moveTo(...q(0, .2)); g.quadraticCurveTo(...q(-.02, 0), ...q(0, -.2)); g.lineTo(...q(-.5, -.2)); g.lineTo(...q(-.5, .2)); g.fill();
  g.strokeStyle = LAGON; g.lineWidth = .013 * v.e; g.beginPath(); g.moveTo(...q(0, .2)); g.quadraticCurveTo(...q(-.02, 0), ...q(0, -.2)); g.stroke();
  // Bas des côtes et omoplate, à peine marqués
  g.strokeStyle = "rgba(90,35,45,.28)"; g.lineWidth = .009 * v.e; g.beginPath(); g.moveTo(...q(.12, -.11 * sens)); g.quadraticCurveTo(...q(.17, -.03 * sens), ...q(.27, -.01 * sens)); g.stroke();
  g.restore();
}
/** Cou, à dessiner avant le buste */
export const cou = (v: Vue, ep: Pt, te: Pt) => peindre(v, [tube(v, [ep, te], [[0, .07, .07], [.5, .055, .055], [1, .055, .055]], PEAU)]);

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

/** Tête. deg : direction du sommet du crâne ; tourne : 0 = profil, 1 = visage vers nous, -1 = visage de l'autre côté ; bouche : 0 fermée, 1 ouverte */
export function tete(v: Vue, c: Pt, deg: number, o: { sens?: number; tourne?: number; bouche?: number; k?: number } = {}) {
  const { sens = 1, tourne = 0, bouche = 0, k = 1.04 } = o, a = (deg * Math.PI) / 180, s = sens < 0 ? -1 : 1, t = Math.abs(tourne), g = v.g;
  const q = (x: number, y: number): Pt => [c[0] + (Math.cos(a) * x + Math.sin(a) * y * s) * k, c[1] + (Math.sin(a) * x - Math.cos(a) * y * s) * k], Q = (x: number, y: number) => px(v, q(x, y));
  // [vers le sommet, vers le visage] de profil, puis de face
  const PT: [number, number, number, number][] = [[.128, .01, .128, 0], [.112, .062, .112, .055], [.065, .092, .065, .082], [.034, .09, .034, .086], [.012, .103, .012, .087], [-.008, .121, -.01, .086], [-.02, .1, -.025, .083], [-.038, .104, -.045, .076], [-.056, .096, -.065, .066], [-.082, .096, -.095, .045], [-.104, .075, -.112, 0], [-.088, .03, -.095, -.045], [-.07, -.02, -.065, -.066], [-.06, -.07, -.025, -.083], [.01, -.105, .01, -.087], [.075, -.092, .065, -.082], [.116, -.045, .112, -.055]];
  const p = lisser(v, PT.map(([x, y, fx, fy]) => q(lerp(x, fx, t), lerp(y, fy, t)))); volume(v, p, PEAU, [q(-.06, 0), q(.1, 0)], .1);
  g.save(); g.clip(p);
  g.strokeStyle = "rgba(60,30,60,.16)"; g.lineWidth = .05 * v.e; g.beginPath(); const bas = s > 0 ? -.1 : .1; g.moveTo(...Q(.1, -bas)); g.lineTo(...Q(-.03, -bas)); if (Math.abs(Math.sin(a)) < .5) g.stroke();
  if (tourne > -.45 && t < .5) { const [X, Y] = Q(-.014, -.012); g.fillStyle = "rgba(150,85,70,.55)"; g.beginPath(); g.ellipse(X, Y, .02 * v.e, .012 * v.e, -a, 0, TAU); g.fill(); } // oreille, à moitié sous le bonnet
  // Bonnet : du front à la nuque ; il couvre tout quand le visage est de l'autre côté
  const dos = tourne < 0, H = [lerp(.085, dos ? -.09 : .062, t), lerp(-.01, dos ? -.085 : .075, t), lerp(-.055, dos ? -.07 : .05, t)];
  const ourlet = (d: number) => { const c = new Path2D(); c.moveTo(...Q(H[0] + d, .16)); c.quadraticCurveTo(...Q(H[1] + d, 0), ...Q(H[2] + d, -.16)); return c; };
  g.strokeStyle = "rgba(45,15,25,.3)"; g.lineWidth = .02 * v.e; g.stroke(ourlet(-.004)); g.restore();
  // Le silicone a une épaisseur : il dépasse un peu du crâne
  const bon = ourlet(0); bon.lineTo(...Q(.25, -.2)); bon.lineTo(...Q(.25, .2)); bon.closePath(); g.save(); g.clip(bon);
  silicone(v, lisser(v, PT.map(([x, y, fx, fy]) => q(.02 + (lerp(x, fx, t) - .02) * 1.05, lerp(y, fy, t) * 1.05))), q(.03, 0));
  g.clip(lisser(v, PT.map(([x, y, fx, fy]) => q(.02 + (lerp(x, fx, t) - .02) * 1.05, lerp(y, fy, t) * 1.05))));
  g.strokeStyle = "rgba(170,188,214,.5)"; g.lineWidth = Math.max(1, .005 * v.e); g.stroke(ourlet(.009)); // bourrelet du bord
  const large = Math.cos((t * Math.PI) / 2);
  if (logo && large > .3) { const [X, Y] = Q(.071, -.012 - .05 * t), l = .138 * k * v.e; g.translate(X, Y); g.rotate(Math.PI / 2 - a); g.scale(large, 1); g.imageSmoothingQuality = "high"; g.drawImage(logo, -l / 2, -l * .2, l, l * .475); }
  g.restore(); g.save(); g.clip(p);
  if (tourne > -.45) {
    const y = lerp(.082, .036, t), ell = (x: number, f: number, rx: number, ry: number, coul: string) => { const [X, Y] = Q(x, f); g.fillStyle = coul; g.beginPath(); g.ellipse(X, Y, rx * v.e, ry * v.e, -a, 0, TAU); g.fill(); };
    g.strokeStyle = "#05070b"; g.lineWidth = .013 * v.e; g.beginPath(); g.moveTo(...Q(.03, y)); g.quadraticCurveTo(...Q(.03, -.02), ...Q(.018, -.12)); g.stroke(); g.strokeStyle = "#4b5a70"; g.lineWidth = .007 * v.e; g.stroke();
    ell(.03, y, .021, lerp(.022, .027, t), "#0b1020"); ell(.034, y + .003, .009, .011, "rgba(0,224,255,.75)");
    if (t > .35) { ell(.03, -y, .021, .027, "#0b1020"); ell(.034, -y + .003, .009, .011, "rgba(0,224,255,.75)"); g.strokeStyle = "rgba(120,60,50,.6)"; g.lineWidth = .008 * v.e; g.beginPath(); g.moveTo(...Q(.015, 0)); g.lineTo(...Q(-.02, .012)); g.stroke(); }
    const by = lerp(.098, 0, t); ell(-.052, by, .006 + .017 * bouche, lerp(.018, .026, t), bouche > .15 ? "#6d1522" : "#b0605a");
  }
  g.restore();
}

/** Buste vu du dessus, tête vers la droite. l : demi-largeur d'épaules ; face : poitrine visible (dos) ou dos visible (papillon, brasse) */
export function busteDessus(v: Vue, xe: number, xh: number, l: number, face: boolean) {
  const T = (xe - xh) / .56, d: [number, number][] = [[.62, .05], [.6, l * .62], [.56, l * .98], [.47, l * 1.0], [.36, l * .88], [.2, l * .7], [.1, l * .7], [0, l * .82], [-.09, l * .8], [-.13, l * .4]];
  const P = [...d.map(([x, y]): Pt => [xh + x * T, y]), ...d.map(([x, y]): Pt => [xh + x * T, -y]).reverse()], c = lisser(v, P), g = v.g; volume(v, c, PEAU, [[xh, 0], [xe, 0]], l * .9);
  const L = (pts: Pt[], s: string, w: number) => { g.strokeStyle = s; g.lineWidth = w * v.e; g.beginPath(); const q = pts.map(([x, y]) => px(v, [xh + x * T, y])); g.moveTo(...q[0]); g.quadraticCurveTo(...q[1], ...q[2]); g.stroke(); }, o = "rgba(100,40,45,.36)";
  g.save(); g.lineCap = "round"; g.clip(c);
  if (face) { L([[.5, 0], [.4, 0], [.12, 0]], o, .008); for (const s of [1, -1]) { L([[.5, s * .02], [.36, s * .02], [.39, s * l * .8]], o, .01); L([[.3, s * l * .7], [.24, s * .06], [.14, s * .05]], o, .007); } }
  else { L([[.52, 0], [.3, 0], [.1, 0]], o, .013); for (const s of [1, -1]) L([[.5, s * l * .45], [.38, s * l * .25], [.35, s * l * .7]], o, .01); }
  const [hx] = px(v, [xh + .075 * T, 0]), [bx] = px(v, [xh - .2, 0]), y0 = v.oy; g.fillStyle = TISSU; g.fillRect(bx, y0 - .3 * v.e, hx - bx, .6 * v.e); g.fillStyle = LAGON; g.fillRect(hx - .008 * v.e, y0 - .3 * v.e, .013 * v.e, .6 * v.e);
  g.restore();
}
/** Tête vue du dessus. face : visage vers nous (dos) ; leve : 0 à 1, visage qui apparaît devant quand la tête se lève */
export function teteDessus(v: Vue, x: number, o: { face?: boolean; leve?: number; k?: number } = {}) { tete(v, [x, 0], 0, { tourne: o.face ? 1 : -1, bouche: o.face ? .5 : 0, k: o.k ?? 1.04 }); if (o.leve) { const g = v.g, [X, Y] = px(v, [x + .1, 0]); g.fillStyle = PEAU; g.beginPath(); g.ellipse(X, Y, .035 * o.leve * v.e, .06 * v.e, 0, 0, TAU); g.fill(); g.fillStyle = "#0b1020"; for (const s of [1, -1]) { g.beginPath(); g.ellipse(X + .008 * v.e, Y + s * .028 * v.e, .012 * v.e, .019 * v.e, 0, 0, TAU); g.fill(); } } }

/* ——— Vue de face : le nageur arrive vers nous ——— */
/** Section d'épaules inclinée par le roulis (radians, positif : le côté droit de l'image descend) */
export function busteFace(v: Vue, c: Pt, l: number, ep: number, r: number, coul = PEAU, trait = true) {
  const pts = Array.from({ length: 20 }, (_, i): Pt => { const a = (i / 20) * TAU, x = Math.cos(a) * l, y = Math.sin(a) * ep * (1 - .18 * Math.abs(Math.cos(a))); return [c[0] + x * Math.cos(r) - y * Math.sin(r), c[1] + x * Math.sin(r) + y * Math.cos(r)]; });
  volume(v, lisser(v, pts), coul, [[c[0] - l * .7 * Math.cos(r), c[1] - l * .7 * Math.sin(r)], [c[0] + l * .7 * Math.cos(r), c[1] + l * .7 * Math.sin(r)]], ep * .8, trait);
}
/** Tête de face. vis : décalage du visage sur le côté ; leve : visage relevé vers nous ; null : seul le bonnet se voit */
export function teteFace(v: Vue, c: Pt, vis: number | null, leve = 0, bouche = 0) {
  const g = v.g, o = lisser(v, Array.from({ length: 16 }, (_, i): Pt => [c[0] + Math.cos((i / 16) * TAU) * .1, c[1] + Math.sin((i / 16) * TAU) * .118])), ell = (x: number, y: number, rx: number, ry: number, s: string) => { const [X, Y] = px(v, [c[0] + x, c[1] + y]); g.fillStyle = s; g.beginPath(); g.ellipse(X, Y, rx * v.e, ry * v.e, 0, 0, TAU); g.fill(); };
  bonnetRond(v, c, .103, .121); g.save(); g.clip(o);
  if (vis !== null) {
    const y = -.175 + .14 * leve; ell(vis, y, .087, .087, "rgba(170,188,214,.45)"); ell(vis, y, .083, .083, "#0b0e13"); ell(vis, y, .08, .08, PEAU);
    for (const s of [1, -1]) { ell(vis + s * .031, y + .036, .023, .017, "#0b1020"); ell(vis + s * .031 - .004, y + .04, .009, .006, "rgba(0,224,255,.75)"); }
    ell(vis, y + .008, .009, .014, "rgba(150,85,70,.55)"); ell(vis, y - .028, .022, .007 + .014 * bouche, bouche > .15 ? "#6d1522" : "#b0605a");
  }
  g.restore();
}
