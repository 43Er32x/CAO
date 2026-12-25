/**
 * Simulateurs de la page « Le dos » : nageur articulé (profil, dessus, face), relais entre les bras, perte de vitesse entre deux appuis, axe d'entrée des mains, repères vidéo.
 * Repères : x vers l'avant, y sur le côté, z vers le haut, en mètres ; surface de l'eau à z = 0. Un cycle = deux mouvements de bras.
 * Durées de référence (cycle de 1,80 s) : entrée 0, début de traction 0,30, fin de poussée 1,00, sortie 1,20, bras à la verticale 1,50. L'autre bras a un demi-cycle d'écart.
 */
import { $, $$, tr, nb, val, ecrire, chrono, calme, RAD, TAU, SOLEIL, LAGON, CORAIL, DOUX, PEAU, PEAU_LOIN, MAILLOT, BONNET, preparer, courbe, mod, px, membre, rond, fleche, eau, choix, zone, type Pt, type Vue } from "./nage";

type P3 = [number, number, number];
const chemin = (t: number[], pts: P3[]) => { const c = [0, 1, 2].map((k) => courbe(t, pts.map((p) => p[k]))); return (x: number): P3 => [c[0](x), c[1](x), c[2](x)]; };
/* ——— Gestes : p = position dans le mouvement d'un bras, 0 et 1 = entrée de la main ; main vue depuis l'épaule, y vers l'extérieur ——— */
const TRACTION = .167, FIN = .556, SORTIE = .667;
const TB = [0, .08, .167, .25, .333, .42, .5, .556, .61, .667, .75, .833, .92, 1];
const MAIN = chemin(TB, [[.71, 0, -.02], [.67, .1, -.18], [.58, .22, -.3], [.4, .36, -.3], [.2, .4, -.24], [-.08, .4, -.2], [-.38, .28, -.24], [-.6, .1, -.27], [-.67, .05, -.13], [-.68, .04, .05], [-.48, .04, .53], [0, .03, .72], [.5, .02, .51], [.71, 0, -.02]]);
const TENDU = chemin(TB, [[.71, 0, -.02], [.66, .08, -.27], [.5, .13, -.49], [.3, .18, -.62], [.08, .2, -.68], [-.2, .18, -.66], [-.45, .13, -.52], [-.6, .1, -.34], [-.67, .05, -.13], [-.68, .04, .05], [-.48, .04, .53], [0, .03, .72], [.5, .02, .51], [.71, 0, -.02]]);
// Jambes, f : 0 = pied en bas, .5 = pied à la surface. La remontée propulse.
const TJ = [0, .2, .5, .75, 1], CUISSE = courbe(TJ, [14, 6, 0, 7, 14]), GENOU = courbe(TJ, [5, 32, 5, 1, 5]), PIED = courbe(TJ, [2, 24, -4, -8, 2]);

const CORPS0 = { taille: 180, masse: 75, env: 184, ent: 0, roul: 35, chev: 60 };
type Corps = typeof CORPS0;
type Reglage = { m: Corps; cad: number; P: number; delai: number; temps: number; defaut: string };
let r: Reglage = { m: { ...CORPS0 }, cad: 33, P: 130, delai: .2, temps: 6, defaut: "" };
let T = 0, joue = !calme, ralenti = 1, avance = 0; // T en cycles
const duree = (q: Reglage) => 60 / q.cad;
const arret = (q: Reglage) => (q.defaut === "cuisse" ? .3 / duree(q) : 0);
/** Part du cycle sans traction entre la fin d'un bras et le début de l'autre */
const vide = (q: Reglage) => Math.min(.34, q.delai / duree(q) + arret(q));
/** Temps du bras (en cycles) → position dans le geste */
function geste(q: Reglage, tau: number) {
  const d = vide(q), h = Math.min(arret(q), d), b = .5 - d, reste = .5 + d - h, a = reste * .273, x = mod(tau);
  if (x < a) return (x / a) * TRACTION;
  if (x < a + b) return TRACTION + ((x - a) / b) * (FIN - TRACTION);
  if (x < a + b + h) return FIN + .02;
  return FIN + ((x - a - b - h) / (reste - a)) * (1 - FIN);
}
const roulis = (q: Reglage, x: number) => (q.defaut === "plat" ? 6 : q.m.roul) * Math.cos(TAU * (x - .23)); // > 0 : épaule du bras suivi vers le fond
const pied = (q: Reglage, x: number, s: number) => mod((q.temps / 2) * x + (s > 0 ? 0 : .5));
/** s = 1 : côté suivi (le plus proche sur la vue de profil), -1 : l'autre */
function unBras(q: Reglage, x: number, s: number, ze: number, xe: number) {
  const { m, defaut } = q, p = geste(q, x + (s > 0 ? 0 : .5)), L = (m.env - 40) / 200, k = L / .72, rl = roulis(q, x) * s * RAD, l = .2 * (m.taille / 180);
  const ep: P3 = [xe, l * Math.cos(rl), ze - l * .8 * Math.sin(rl)], h = (defaut === "tendu" ? TENDU : MAIN)(p), w = Math.max(0, 1 - Math.min(p, 1 - p) / .2);
  h[1] += (m.ent / 100 + (defaut === "croise" ? -.27 : 0)) * w;
  if (defaut === "plat" && p > .1 && p < .6) h[2] *= .7;
  const v = h.map((a) => a * k) as P3, d = Math.hypot(...v), a = .43 * L, b = .57 * L, D = Math.min(d, (a + b) * .999), u = v.map((z) => z / d) as P3;
  // Coude : triangle bras / avant-bras, pointe vers le fond et l'extérieur
  const c = (a * a - b * b + D * D) / (2 * D), hau = Math.sqrt(Math.max(0, a * a - c * c)), pole: P3 = [-.2, .5, -1], ps = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], n = pole.map((z, i) => z - ps * u[i]), nn = Math.hypot(...n) || 1;
  const point = (f: (i: number) => number): P3 => [ep[0] + f(0), ep[1] + f(1), ep[2] + f(2)];
  return { p, ep, co: point((i) => u[i] * c + (n[i] / nn) * hau), ma: point((i) => u[i] * D) };
}
function pose(q: Reglage, x: number) {
  const { m, defaut } = q, h = m.taille / 180, assis = defaut === "assis", zb = assis ? -.31 : -.14, ze = assis ? -.07 : -.1, ha: Pt = [0, zb], xe = Math.sqrt((.56 * h) ** 2 - (ze - zb) ** 2);
  const jambe = (s: number) => {
    const f = pied(q, x, s), velo = defaut === "genoux", up = velo ? Math.max(0, Math.sin(Math.PI * Math.min(1, f / .5))) : 0, cu = CUISSE(f) * (assis ? .7 : 1) - 26 * up, ti = cu + GENOU(f) + 48 * up, pi = ti + PIED(f) - Math.max(0, 60 - m.chev) * .9;
    const suite = (o: Pt, deg: number, l: number): Pt => [o[0] - Math.cos(deg * RAD) * l, o[1] - Math.sin(deg * RAD) * l], h0: Pt = [0, zb - .06 * Math.sin(roulis(q, x) * .6 * RAD) * s], ge = suite(h0, cu, .44 * h), ch = suite(ge, ti, .42 * h);
    return { f, h0, ge, ch, or: suite(ch, pi, .21 * h) };
  };
  return { ha, ep: [xe, ze] as Pt, A: unBras(q, x, 1, ze, xe), B: unBras(q, x, -1, ze, xe), JA: jambe(1), JB: jambe(-1), tete: (assis ? [xe + .17, .09] : [xe + .23, -.025]) as Pt, r: roulis(q, x) };
}

/* ——— Physique ——— */
const N = 160, PALE = .05 * 1.54, PALE_PIED = .035 * 1.54;
const K_DOS = 26.9, PART: Record<number, number> = { 2: .05, 4: .09, 6: .13 };
const cloche = (x: number, a: number, b: number) => (x > a && x < b ? Math.sin((Math.PI * (x - a)) / (b - a)) : 0);
const pousseBras = (p: number) => cloche(p, TRACTION - .01, FIN + .01) * (.75 + .5 * Math.max(0, Math.min(1, (p - TRACTION) / (FIN - TRACTION))));
const poussePied = (f: number) => cloche(f, .02, .5);
const freinage = (q: Reglage) => K_DOS * ((q.m.masse / q.m.taille) / (75 / 180)) * (1 + (q.defaut === "assis" ? .22 : 0) + (q.defaut === "genoux" ? .13 : 0) + (q.defaut === "plat" ? .05 : 0) + (q.defaut === "croise" ? .04 : 0) + .3 * (Math.min(0, q.m.ent) / 100) ** 2 + Math.max(0, q.m.roul - 45) * .004);
/** Part de la main et de l'avant-bras qui pousse vraiment vers les pieds */
function appui(q: Reglage) { const e = q.m.ent / 100 + (q.defaut === "croise" ? -.27 : 0), ro = q.defaut === "plat" ? 6 : q.m.roul; return Math.max(.3, 1 - 3.5 * e * e - .35 * (Math.max(0, 35 - ro) / 35) ** 1.5 - (q.defaut === "tendu" ? .4 : 0)); }
type Bilan = { v: Float32Array; moy: number; min: number; max: number };
function simuler(q: Reglage): Bilan {
  const Tc = duree(q), dt = Tc / N, z = () => new Float32Array(N), fa = z(), fb = z(), fp = z(), xm = z(), v = z(), K = freinage(q), part = PART[q.temps];
  for (let i = 0; i < N; i++) { const x = i / N, S = pose(q, x); fa[i] = pousseBras(S.A.p); fb[i] = pousseBras(S.B.p); fp[i] = poussePied(S.JA.f) + poussePied(S.JB.f); xm[i] = .035 * (S.A.co[0] + S.A.ma[0] + S.B.co[0] + S.B.ma[0]) * .7; }
  const sb = fa.reduce((a, b) => a + b, 0) * dt * 2, sp = fp.reduce((a, b) => a + b, 0) * dt, pb = PALE * appui(q), pp = PALE_PIED * Math.max(.35, Math.min(1.2, .35 + (.65 * (q.m.chev - 20)) / 40)), gestes = 10 * (1.8 / Tc) ** 2 + 1.2 * q.temps;
  let a = 0, b = 500, x = 1, moy = 1;
  for (let e = 0; e < 16; e++) {
    const imp = (a + b) / 2; let W = 0;
    for (let c = 0; c < 4; c++) { W = 0; moy = 0; for (let i = 0; i < N; i++) {
      const Fa = (imp * (1 - part) * fa[i]) / sb, Fb = (imp * (1 - part) * fb[i]) / sb, Fp = (imp * part * fp[i]) / sp, vb = Math.max(.02, x - (xm[(i + 4) % N] - xm[(i + N - 4) % N]) / (8 * dt));
      x = Math.max(.02, x + ((Fa + Fb + Fp - K * vb * vb) / q.m.masse) * dt); v[i] = vb; moy += vb;
      W += dt * (vb * (Fa + Fb + Fp) + Fa * Math.sqrt((2 * Fa) / (1000 * pb)) + Fb * Math.sqrt((2 * Fb) / (1000 * pb)) + Fp * Math.sqrt((2 * Fp) / (1000 * pp)));
    } moy /= N; }
    W / Tc + gestes < q.P ? (a = imp) : (b = imp);
  }
  return { v, moy, min: Math.min(...v), max: Math.max(...v) };
}
let bilan = simuler(r);
const vitesse = () => bilan.v[Math.min(N - 1, Math.floor(mod(T) * N))];

/* ——— Dessin ——— */
const grand = () => Math.max(1, r.m.taille / 180, r.m.env / 184);
const lignes = (g: CanvasRenderingContext2D, e: number, w: number, y: number, h: number) => { g.fillStyle = "rgba(255,255,255,.1)"; for (let x = -mod(avance * e, .5 * e); x < w; x += .5 * e) g.fillRect(x, y, .25 * e, h); };
function dessinerProfil() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-profil")), e = Math.min(w / 2.62, h / 1.56) / grand(), v: Vue = { g, e, ox: w / 2 - .12 * e, oy: h * .485 }, surface = eau({ ...v, oy: v.oy + .07 * e }, w, h, avance), S = pose(r, T), d = r.defaut, X = (q: P3): Pt => [q[0], q[2]];
  lignes(g, e, w, h - 12, 5);
  g.fillStyle = "rgba(190,240,255,.35)"; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(mod(i * 97.3 - avance * e, w), v.oy + (.12 + ((i * 37) % 55) / 100) * e, 1 + (i % 3) * .7, 0, TAU); g.fill(); }
  const bras = (b: typeof S.A, loin: boolean) => { const c = pousseBras(b.p) > .05 ? (loin ? "#8fae1c" : SOLEIL) : loin ? PEAU_LOIN : PEAU; membre(v, X(b.ep), X(b.co), .056, .042, loin ? PEAU_LOIN : PEAU); membre(v, X(b.co), X(b.ma), .041, .017, c); };
  const jambe = (j: typeof S.JA, loin: boolean) => { const c = poussePied(j.f) > .05 ? (loin ? "#8fae1c" : SOLEIL) : loin ? PEAU_LOIN : PEAU; membre(v, j.h0, j.ge, .083, .054, loin ? PEAU_LOIN : PEAU); membre(v, j.ge, j.ch, .054, .032, c); membre(v, j.ch, j.or, .032, .013, c); };
  bras(S.B, true); jambe(S.JB, true); jambe(S.JA, false);
  const mi: Pt = [S.ep[0] * .5, (S.ha[1] + S.ep[1]) / 2 - .008]; membre(v, S.ep, mi, .115, .1, PEAU); membre(v, mi, S.ha, .1, .1, PEAU); membre(v, [.05, S.ha[1] + .004], [-.06, S.ha[1] - .004], .102, .09, MAILLOT);
  const te = S.tete, inc = d === "assis" ? .75 : 0; membre(v, [S.ep[0] + .03, S.ep[1]], te, .066, .06, PEAU); rond(v, te, .125, .1, -inc, PEAU);
  const [tx, ty] = px(v, te); g.save(); g.translate(tx, ty); g.rotate(-inc); g.beginPath(); g.ellipse(0, 0, .128 * e, .103 * e, 0, 0, TAU); g.clip(); g.fillStyle = BONNET; g.beginPath(); g.ellipse(.075 * e, .035 * e, .115 * e, .11 * e, .5, 0, TAU); g.fill();
  g.fillStyle = MAILLOT; g.beginPath(); g.ellipse(-.02 * e, -.088 * e, .03 * e, .02 * e, 0, 0, TAU); g.fill(); g.fillStyle = "#7a1f2b"; g.beginPath(); g.ellipse(-.082 * e, -.07 * e, .017 * e, .011 * e, -.5, 0, TAU); g.fill(); g.restore();
  bras(S.A, false); surface();
  if (d === "assis") { zone(v, te, .17); zone(v, S.ha, .15); }
  if (d === "genoux") for (const j of [S.JA, S.JB]) if (j.f < .5) zone(v, j.ge, .13);
  for (const b of [S.A, S.B]) {
    if (d === "tendu" && b.p > .1 && b.p < FIN) zone(v, X(b.co), .11);
    if (d === "cuisse" && b.p > .5 && b.p < .62) zone(v, X(b.ma), .12);
    if (d === "croise" && (b.p < .12 || b.p > .93)) zone(v, X(b.ma), .11);
    if (d === "plat" && b.p > .56) zone(v, X(b.ep), .13);
    const f = pousseBras(b.p); if (f > .1) { const m = X(b.ma); fleche(v, m, d === "tendu" && b.p < .4 ? [m[0] - f * .1, m[1] - f * .15] : [m[0] - f * .2, m[1]], CORAIL); }
  }
}
function dessinerDessus() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-dessus")), e = Math.min(w / 2.62, h / 1.5) / grand(), v: Vue = { g, e, ox: w / 2 - .12 * e, oy: h / 2 }, S = pose(r, T), d = r.defaut, l = .2 * (r.m.taille / 180);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0a3b7c"); gr.addColorStop(.5, "#0d5fae"); gr.addColorStop(1, "#0a3b7c"); g.fillStyle = gr; g.fillRect(0, 0, w, h); lignes(g, e, w, h / 2 - 5, 10);
  g.strokeStyle = "rgba(255,255,255,.3)"; g.setLineDash([4, 6]); g.lineWidth = 1; for (const s of [1, -1]) { g.beginPath(); g.moveTo(px(v, [S.ep[0], 0])[0], h / 2 + s * l * e); g.lineTo(w, h / 2 + s * l * e); g.stroke(); } g.setLineDash([]);
  // Le bras suivi est en bas, comme sur la vue de profil
  const X = (q: P3, s: number): Pt => [q[0], -s * q[1]], bras = (b: typeof S.A, s: number) => { membre(v, X(b.ep, s), X(b.co, s), .055, .042, PEAU); membre(v, X(b.co, s), X(b.ma, s), .042, .02, pousseBras(b.p) > .05 ? SOLEIL : PEAU); };
  const deux: [typeof S.A, number][] = [[S.A, 1], [S.B, -1]], air = (b: typeof S.A) => b.p > SORTIE - .02;
  for (const [b, s] of deux) if (!air(b)) bras(b, s);
  for (const [j, s] of [[S.JA, 1], [S.JB, -1]] as [typeof S.JA, number][]) { const c = poussePied(j.f) > .05 ? SOLEIL : PEAU; membre(v, [0, -s * .08], [j.ge[0], -s * .07], .083, .055, PEAU); membre(v, [j.ge[0], -s * .07], [j.ch[0], -s * .06], .054, .032, c); membre(v, [j.ch[0], -s * .06], [j.or[0], -s * .055], .034, .02, c); }
  const la = l * Math.cos(S.r * RAD) + .02, [ax] = px(v, [S.ep[0] + .05, 0]), [bx] = px(v, [-.06, 0]), my = h / 2; g.fillStyle = PEAU; g.beginPath(); g.moveTo(ax, my - la * e); g.quadraticCurveTo((ax + bx) / 2, my - .13 * e, bx, my - .15 * e); g.lineTo(bx, my + .15 * e); g.quadraticCurveTo((ax + bx) / 2, my + .13 * e, ax, my + la * e); g.closePath(); g.fill();
  rond(v, [S.ep[0] + .02, 0], .07, la, 0, PEAU); rond(v, [0, 0], .1, .16, 0, MAILLOT);
  const t0 = S.tete[0]; rond(v, [t0, 0], .125, .09, 0, PEAU); const [cx] = px(v, [t0, 0]); g.save(); g.beginPath(); g.ellipse(cx, my, .128 * e, .093 * e, 0, 0, TAU); g.clip(); g.fillStyle = BONNET; g.fillRect(cx + .015 * e, my - .12 * e, .2 * e, .24 * e); g.restore();
  for (const s of [1, -1]) rond(v, [t0 - .018, s * .036], .02, .026, 0, MAILLOT); rond(v, [t0 - .085, 0], .011, .024, 0, "#7a1f2b");
  for (const [b, s] of deux) if (air(b)) bras(b, s);
  for (const [b, s] of deux) {
    const m = X(b.ma, s), f = pousseBras(b.p); if (f > .1) fleche(v, m, [m[0] - f * .2, m[1]], CORAIL);
    if (d === "croise" && (b.p < .12 || b.p > .93)) zone(v, m, .12); if (d === "cuisse" && b.p > .5 && b.p < .62) zone(v, m, .12); if (d === "tendu" && b.p > .1 && b.p < FIN) zone(v, X(b.co, s), .1); if (d === "plat" && b.p > .56) zone(v, X(b.ep, s), .12);
  }
  if (d === "assis") zone(v, [t0, 0], .16); if (d === "genoux") { if (S.JA.f < .5) zone(v, [S.JA.ge[0], -.07], .1); else zone(v, [S.JB.ge[0], .07], .1); }
}
function dessinerFace() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-face")), e = Math.min(w / 1.7, h / 1.7) / grand(), v: Vue = { g, e, ox: w / 2, oy: h * .54 }, surface = eau({ ...v, oy: v.oy + .07 * e }, w, h, avance), S = pose(r, T), X = (q: P3, s: number): Pt => [-s * q[1], q[2]], rl = S.r * RAD, d = r.defaut;
  const bras = (b: typeof S.A, s: number) => { membre(v, X(b.ep, s), X(b.co, s), .058, .045, PEAU); membre(v, X(b.co, s), X(b.ma, s), .044, .026, pousseBras(b.p) > .05 ? SOLEIL : PEAU); };
  const c: Pt = [0, S.ep[1]]; for (const [b, s] of [[S.A, 1], [S.B, -1]] as [typeof S.A, number][]) if (b.p > .3 && b.p < .8) bras(b, s);
  rond(v, c, .2 * (r.m.taille / 180), .115, -rl * .9, PEAU); g.strokeStyle = LAGON; g.lineWidth = 3; const [x1, y1] = px(v, X(S.A.ep, 1)), [x2, y2] = px(v, X(S.B.ep, -1)); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  for (const [b, s] of [[S.A, 1], [S.B, -1]] as [typeof S.A, number][]) if (!(b.p > .3 && b.p < .8)) bras(b, s);
  const te: Pt = [0, S.tete[1]]; rond(v, te, .092, .105, 0, BONNET); g.strokeStyle = "rgba(6,8,12,.35)"; g.lineWidth = 1.5; const [a, b] = px(v, te); g.beginPath(); g.moveTo(a, b - .1 * e); g.lineTo(a, b + .1 * e); g.stroke();
  surface(); if (d === "plat") for (const [b, s] of [[S.A, 1], [S.B, -1]] as [typeof S.A, number][]) if (b.p > .56) zone(v, X(b.ep, s), .12);
  if (d === "croise") for (const [b, s] of [[S.A, 1], [S.B, -1]] as [typeof S.A, number][]) if (b.p < .12 || b.p > .93) zone(v, X(b.ma, s), .11);
}
const police = (g: CanvasRenderingContext2D) => { g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle"; };
function dessinerCycle() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-cycle")), g0 = 62, l = w - g0 - 10, gris = "#39424f", b = bilan; police(g);
  const bande = (y: number, nom: string, f: (x: number) => string) => { g.fillStyle = "#cfe0f5"; g.textAlign = "left"; g.fillText(nom, 4, y + 7); for (let i = 0; i < 240; i++) { g.fillStyle = f(i / 240); g.fillRect(g0 + (i / 240) * l, y, l / 240 + 1, 14); } };
  const coul = (p: number) => (p >= TRACTION && p < FIN ? SOLEIL : p < TRACTION ? "#24548f" : gris);
  bande(4, tr("Ce bras", "This arm"), (x) => coul(geste(r, x))); bande(22, tr("L'autre", "Other"), (x) => coul(geste(r, x + .5))); bande(40, tr("Pieds", "Feet"), (x) => (pied(r, x, 1) < .5 ? SOLEIL : LAGON));
  const h0 = 68, h1 = h - 10, max = Math.max(1.6, b.max * 1.05), y = (x: number) => h1 - (x / max) * (h1 - h0);
  g.strokeStyle = "rgba(255,255,255,.18)"; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(g0, y(b.moy)); g.lineTo(g0 + l, y(b.moy)); g.stroke(); g.setLineDash([]); g.fillStyle = DOUX; g.fillText(nb(b.moy, 2), 4, y(b.moy)); g.fillText("m/s", 4, y(b.moy) + 14);
  g.strokeStyle = LAGON; g.lineWidth = 2.5; g.beginPath(); b.v.forEach((x, i) => { const X = g0 + (i / N) * l; i ? g.lineTo(X, y(x)) : g.moveTo(X, y(x)); }); g.stroke();
  const X = g0 + mod(T) * l; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, 2); g.lineTo(X, h1); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(X, y(vitesse()), 4.5, 0, TAU); g.fill();
}
const NOMS = [tr("Entrée et appui", "Entry and catch"), tr("Avant-bras orienté", "Forearm set"), tr("Poussée", "Push"), tr("Sortie de la main", "Hand exit"), tr("Montée du bras", "Arm rising"), tr("Retour devant", "Back to front")];
const phase = (p: number) => (p < TRACTION ? 0 : p < .333 ? 1 : p < FIN ? 2 : p < SORTIE ? 3 : p < .833 ? 4 : 5);
const curseur = $<HTMLInputElement>("#s-instant");
function dessiner() {
  dessinerProfil(); dessinerDessus(); dessinerFace(); dessinerCycle(); const a = geste(r, T), b = geste(r, T + .5), f = phase(a);
  ecrire("o-phase", NOMS[f]); ecrire("o-autre", NOMS[phase(b)]); ecrire("o-souffle", a > SORTIE - .02 ? tr("inspire", "breathe in") : tr("souffle", "breathe out")); ecrire("o-vinst", nb(vitesse(), 2) + " m/s"); ecrire("o-roulis", nb(Math.abs(roulis(r, T))) + "°");
  $$("[data-phase]").forEach((e) => e.classList.toggle("actif", Number(e.dataset.phase) === f));
  if (document.activeElement !== curseur || joue) curseur.value = String(Math.round(mod(T) * 999));
}

/* ——— Réglages ——— */
const REGLES: [keyof Corps, string][] = [["taille", " cm"], ["masse", " kg"], ["env", " cm"], ["ent", " cm"], ["roul", "°"], ["chev", "°"]];
let repere: number | null = null;
const ecart = (cm: number) => (cm === 0 ? tr("dans l'axe", "in line") : nb(Math.abs(cm)) + " cm " + (cm < 0 ? tr("vers la tête", "towards the head") : tr("vers l'extérieur", "outwards")));
function maj() {
  r.cad = val("s-cad"); r.P = val("s-puis"); r.delai = val("s-delai") / 100; for (const [k] of REGLES) r.m[k] = val("c-" + k); bilan = simuler(r);
  ecrire("v-cad", nb(r.cad) + " cycles/min"); ecrire("v-puis", nb(r.P) + " W"); ecrire("v-delai", nb(r.delai, 2) + " s"); for (const [k, u] of REGLES) ecrire("cv-" + k, k === "ent" ? ecart(r.m.ent) : nb(r.m[k]) + u);
  const m = bilan.moy, D = duree(r); ecrire("o-moy", nb(m, 2) + " m/s"); ecrire("o-100", chrono(100 / m)); ecrire("o-duree", nb(D, 2) + " s"); ecrire("o-entrees", nb(r.cad * 2) + tr(" par minute", " per minute")); ecrire("o-dpc", nb(m * D, 2) + " m"); ecrire("o-stature", nb((m * D) / (r.m.taille / 100), 2) + tr(" × ta taille", " × your height")); ecrire("o-batt", nb(r.temps * r.cad) + tr(" par minute", " per minute")); ecrire("o-bornes", nb(bilan.min, 2) + tr(" à ", " to ") + nb(bilan.max, 2) + " m/s");
  const base = repere ?? simuler({ ...r, m: { ...CORPS0 }, delai: .2, defaut: "" }).moy, gain = 100 / base - 100 / m, qui = repere ? tr("ton repère", "your saved setting") : tr("le nageur de référence, même cadence", "the reference swimmer, same stroke rate");
  ecrire("co-verdict", Math.abs(gain) < .05 ? tr("À puissance égale, même temps que ", "At equal power, same time as ") + qui + "." : tr("À puissance égale, ", "At equal power, ") + nb(Math.abs(gain), 1) + tr(" s de ", " s ") + (gain > 0 ? tr("moins", "faster") : tr("plus", "slower")) + tr(" aux 100 m que ", " over 100 m than ") + qui + ".");
  dessiner();
}
const bJoue = $<HTMLButtonElement>("#b-joue");
function jouer(oui: boolean) { joue = oui; bJoue.textContent = oui ? "⏸ Pause" : tr("▶ Lecture", "▶ Play"); bJoue.setAttribute("aria-pressed", String(oui)); }
bJoue.addEventListener("click", () => jouer(!joue));
curseur.addEventListener("input", () => { jouer(false); T = Number(curseur.value) / 1000; dessiner(); });
["s-cad", "s-puis", "s-delai", ...REGLES.map(([k]) => "c-" + k)].forEach((i) => $("#" + i).addEventListener("input", maj));
choix("ralenti", (v) => { ralenti = Number(v); });
choix("temps", (v) => { r.temps = Number(v); maj(); });
choix("defaut", (v) => { r.defaut = v; $$("[data-fiche]").forEach((f) => (f.hidden = f.dataset.fiche !== v)); maj(); });
$("#b-repere").addEventListener("click", () => { repere = bilan.moy; maj(); });
$("#b-remise").addEventListener("click", () => { repere = null; for (const [k] of REGLES) $<HTMLInputElement>("#c-" + k).value = String(CORPS0[k]); maj(); majGlisse(); });
$$<HTMLButtonElement>("[data-voir-phase]").forEach((b) => b.addEventListener("click", () => {
  const n = Number(b.dataset.voirPhase), ts = Array.from({ length: 400 }, (_, i) => i / 400).filter((x) => phase(geste(r, x)) === n);
  jouer(false); T = ts[Math.floor(ts.length / 2)]; dessiner(); $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
}));

/* ——— Entre deux appuis : v(t) = v0 / [1 + (1 − q)·K·v0·t / m] ——— */
function majGlisse() {
  const v0 = val("g-v") / 100, d = val("g-t") / 100, q = val("g-q") / 100, m = val("c-masse"), f = (x: number, k: number) => v0 / (1 + ((1 - k) * K_DOS * v0 * x) / m), a = f(d, 0), b = f(d, q), pc = (x: number) => "− " + nb((1 - x / v0) * 100, 1) + " %";
  ecrire("gv-v", nb(v0, 2) + " m/s"); ecrire("gv-t", nb(d, 2) + " s"); ecrire("gv-q", nb(q * 100) + " %"); ecrire("go-0", nb(a, 3) + " m/s (" + pc(a) + ")"); ecrire("go-1", nb(b, 3) + " m/s (" + pc(b) + ")"); ecrire("go-2", nb(((v0 - a) - (v0 - b)) * 100, 1) + " cm/s"); ecrire("go-m", nb(m) + " kg");
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-glisse")), M = { g: 44, d: 14, h: 18, b: 30 }, X = (s: number) => M.g + (s / .6) * (w - M.g - M.d), mi = v0 * .7, Y = (x: number) => h - M.b - ((x - mi) / (v0 * 1.03 - mi)) * (h - M.h - M.b); police(g);
  for (let x = Math.ceil(mi * 10) / 10; x <= v0 + .001; x += .1) { g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(M.g, Y(x)); g.lineTo(w - M.d, Y(x)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(nb(x, 1), M.g - 6, Y(x)); }
  g.textAlign = "center"; for (const s of [.2, .4]) g.fillText(nb(s, 1) + " s", X(s), h - 14); g.textAlign = "left"; g.fillText("m/s", M.g + 6, 9);
  for (const [k, c] of [[0, CORAIL], [q, LAGON]] as [number, string][]) { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 60; i++) { const s = i / 100, y = Y(f(s, k)); i ? g.lineTo(X(s), y) : g.moveTo(X(s), y); } g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(X(d), Y(f(d, k)), 6, 0, TAU); g.fill(); }
}
["g-v", "g-t", "g-q", "c-masse"].forEach((i) => $("#" + i).addEventListener("input", majGlisse));

const lire = (id: string) => { const s = $<HTMLInputElement>("#" + id).value.trim().replace(",", "."); return s === "" || !Number.isFinite(Number(s)) ? null : Number(s); };
const signe = (x: number, d: number) => { const s = nb(Math.abs(x), d); return (Number(Math.abs(x).toFixed(d)) === 0 ? "" : x > 0 ? "+" : "−") + s; };
/* ——— Axe d'entrée : échelle = largeur de paume (cm / pixels), + vers l'extérieur, − vers la tête ——— */
function majAxe() {
  const cm = lire("x-cm"), pix = lire("x-px"), ok = cm !== null && pix !== null && cm > 0 && pix > 0;
  for (const c of ["d", "g"]) {
    const x = [1, 2, 3].map((i) => lire("x-" + c + i)).filter((y): y is number => y !== null), moy = x.reduce((a, b) => a + b, 0) / x.length, o = ok && x.length ? (moy * cm!) / pix! : null;
    ecrire("xo-" + c, o === null ? "–" : signe(o, 1) + " cm"); const seuil = (cm ?? 8) / 2;
    ecrire("xv-" + c, o === null ? tr("À compléter", "To fill in") : o < -seuil * 2 ? tr("Nettement vers la tête : vise plus large.", "Clearly towards the head: aim wider.") : o < -seuil / 2 ? tr("Un peu vers la tête.", "Slightly towards the head.") : o <= seuil ? tr("Près de l'axe.", "Close to the line.") : tr("À l'extérieur : surveille ta distance par cycle.", "Outside the line: watch your distance per cycle."));
  }
}
$$("[data-axe]").forEach((e) => e.addEventListener("input", majAxe));
/* ——— Relais des bras : délai = (début de traction d'un bras − fin de poussée de l'autre) / images par seconde ——— */
function majRelais() {
  const fps = lire("vf"), ok = fps !== null && fps >= 10, x = (id: string) => (ok ? lire(id) : null), e = (a: string, b: string) => { const p = x(a), q = x(b); return p === null || q === null ? null : (q - p) / fps!; };
  const g = e("v-fd", "v-tg"), d = e("v-fg", "v-td"), cy = e("v-e1", "v-e2"), demi = e("v-e1", "v-eg"), S = (y: number | null) => (y === null ? "–" : signe(y, 2) + " s");
  ecrire("vo-g", S(g)); ecrire("vo-d", S(d)); ecrire("vo-c", cy !== null && cy > 0 ? nb(cy, 2) + " s, " + nb(60 / cy, 1) + " cycles/min" : "–"); ecrire("vo-m", cy !== null && cy > 0 && demi !== null ? nb((demi / cy) * 100) + tr(" % du cycle", "% of the cycle") : "–");
  ecrire("vd", g === null || d === null ? tr("Remplis les deux côtés pour les comparer.", "Fill in both sides to compare them.") : Math.abs(g - d) <= 2.5 / fps! ? tr("Les deux relais se ressemblent, à la précision de la vidéo.", "Both handovers match, within video precision.") : tr("Le relais vers le bras ", "The handover to the ") + (g > d ? tr("gauche", "left") : tr("droit", "right")) + tr(" est plus long. Regarde si une main s'attarde à la cuisse ou si l'autre tarde à prendre appui, sur trois cycles.", " arm takes longer. Over three cycles, see whether one hand lingers at the thigh or the other is slow to catch."));
}
$$("[data-relais]").forEach((e) => e.addEventListener("input", majRelais));

/* ——— Boucle ——— */
const vus = new Set<Element>(), obs = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)))); obs.observe($("#ecrans")); obs.observe($("#c-face"));
let avant = performance.now();
function boucle(now: number) {
  const dt = Math.min(.05, (now - avant) / 1000) * ralenti; avant = now;
  if (joue && vus.size) { avance += vitesse() * dt; T = mod(T + dt / duree(r)); dessiner(); }
  requestAnimationFrame(boucle);
}
const tout = () => { maj(); majGlisse(); };
jouer(joue); tout(); majAxe(); majRelais(); addEventListener("resize", tout); document.fonts?.ready.then(tout); requestAnimationFrame(boucle);
