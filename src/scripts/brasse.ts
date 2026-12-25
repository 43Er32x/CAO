/**
 * Simulateurs de la page « La brasse » : nageur articulé (profil et dessus), vitesse dans le cycle, durée de glisse à puissance égale, coulée, test A / B / C au bassin.
 * Repères : x vers l'avant, y vers l'extérieur, z vers le haut, en mètres, bassin à l'origine. Le geste est dessiné à partir de positions clés.
 * Modèle pédagogique : m·dv/dt = bras + jambes − K(t)·v², où K(t) suit la surface vue de face (buste relevé, cuisses, bras ouverts).
 */
import { $, $$, tr, nb, val, ecrire, chrono, calme, RAD, TAU, SOLEIL, LAGON, CORAIL, DOUX, PEAU, PEAU_LOIN, MAILLOT, BONNET, preparer, courbe, mod, px, membre, rond, fleche, eau, choix, zone, type Pt, type Vue } from "./nage";

/* ——— Gestes : bras (0 allongé → 1 allongé), jambes (0 allongées → 1 jointes) ——— */
type P3 = [number, number, number];
const chemin = (t: number[], pts: P3[]) => { const c = [0, 1, 2].map((k) => courbe(t, pts.map((p) => p[k]))); return (x: number): P3 => [c[0](x), c[1](x), c[2](x)]; };
const TB = [0, .3, .45, .6, .72, .88, 1];
// Mains et coudes : x et z depuis l'épaule, y depuis l'axe du corps
const MAIN = chemin(TB, [[.72, .04, 0], [.56, .48, -.08], [.36, .44, -.27], [.22, .12, -.3], [.32, .05, -.17], [.57, .04, -.06], [.72, .04, 0]]);
const COUDE = chemin(TB, [[.28, .15, 0], [.27, .31, -.03], [.18, .4, -.08], [-.02, .28, -.2], [.05, .16, -.22], [.24, .13, -.11], [.28, .15, 0]]);
const TJ = [0, .45, .56, .7, .84, 1];
// Genoux, chevilles et orteils : x et z depuis le bassin
const GENOU = chemin(TJ, [[-.44, .07, 0], [-.3, .22, -.3], [-.32, .23, -.28], [-.37, .21, -.17], [-.43, .12, -.04], [-.44, .07, 0]]);
const CHEV = chemin(TJ, [[-.86, .05, 0], [-.47, .13, .07], [-.52, .37, .04], [-.7, .42, -.1], [-.83, .17, -.07], [-.86, .05, 0]]);
const PIED = chemin(TJ, [[-.2, 0, 0], [-.14, .05, .1], [-.02, .19, .02], [-.07, .16, -.05], [-.15, .05, -.06], [-.2, 0, 0]]);

const CORPS0 = { taille: 180, masse: 75, env: 184, ouv: 96, gen: 44, desc: 30, pied: 90, buste: 24 };
type Corps = typeof CORPS0;
type Reglage = { m: Corps; mouv: number; glisse: number; dec: number; P: number; defaut: string };
let r: Reglage = { m: { ...CORPS0 }, mouv: 1.1, glisse: .45, dec: 0, P: 140, defaut: "" };
let t = 0, joue = !calme, ralenti = 1, avance = 0;

/** Position dans le geste au temps s (secondes depuis le début du cycle) */
function phases(q: Reglage, s: number) {
  const T = q.mouv + q.glisse, dec = q.defaut === "temps" ? -.36 : q.dec / 100;
  const pb = Math.min(1, s / (.82 * q.mouv)), u = mod(s - dec * q.mouv, T) / q.mouv;
  const pj = u < .36 ? 0 : u < .66 ? ((u - .36) / .3) * .52 : u < .92 ? .52 + ((u - .66) / .26) * .33 : u < 1 ? .85 + ((u - .92) / .08) * .15 : 1;
  return { pb, pj: pj >= 1 ? 0 : pj, fini: pj >= 1 || u < .36 };
}
const cloche = (x: number, a: number, b: number) => (x > a && x < b ? Math.sin((Math.PI * (x - a)) / (b - a)) : 0);
const ANGLE = courbe([0, .3, .66, .95, 1], [0, .15, 1, 0, 0]);
const buste = (q: Reglage, pb: number) => 3 + ((q.defaut === "buste" ? 40 : q.m.buste) - 3) * ANGLE(pb);
function membres(q: Reglage, pb: number, pj: number) {
  const { m, defaut } = q, kb = (m.env - 40) / 144, kj = m.taille / 180;
  const loin = defaut === "bras" ? Math.max(0, 1 - Math.abs(pb - .58) / .24) : 0;
  const larg = (y: number) => y * (1 + (m.ouv / 96 - 1) * Math.max(0, Math.min(1, (y - .1) / .3)));
  const fig = (p: P3, k: number): P3 => [p[0] * k, p[1], p[2] * k];
  const ma = fig(MAIN(pb), kb), co = fig(COUDE(pb), kb); ma[1] = larg(ma[1]); co[1] = larg(co[1]); ma[0] -= .42 * loin; co[0] -= .24 * loin; ma[2] -= .04 * loin;
  const plie = Math.max(0, Math.min(1, GENOU(pj)[2] / -.3)), ge = fig(GENOU(pj), kj), ch = fig(CHEV(pj), kj), pi = fig(PIED(pj), kj);
  const desc = (defaut === "genoux" ? 42 : m.desc) / 30, ecart = (defaut === "genoux" ? 74 : m.gen) / 44;
  ge[2] *= desc; ge[0] += (desc - 1) * .22 * plie; ge[1] = .07 + (ge[1] - .07) * ecart; ch[1] = .05 + (ch[1] - .05) * (.7 + .3 * ecart);
  const tourne = defaut === "pieds" ? .1 : m.pied / 100, tendu: P3 = [-.2 * kj, 0, .01];
  const or: P3 = [0, 1, 2].map((k) => ch[k] + tendu[k] * (1 - tourne) + pi[k] * tourne) as P3;
  return { ma, co, ge, ch, or, plie };
}

/* ——— Physique ——— */
const N = 160, PART_JAMBES = .6;
/** Pales : mains et avant-bras, pieds et bas de jambe (m², Cd compris). Plus on force, plus la pale recule dans l'eau : u = √(2F / ρ·Cd·S) */
const PALE_BRAS = .05 * 1.54, PALE_PIEDS = .055 * 1.54;
/** Surface de face rapportée à celle du corps allongé (environ 0,08 m²). Ordres de grandeur. */
function freinage(q: Reglage, pb: number, pj: number) {
  const { m } = q, x = membres(q, pb, pj);
  const tronc = (.56 * (m.taille / 180) * .4 * .5 * (Math.sin(buste(q, pb) * RAD) - Math.sin(3 * RAD))) / .08;
  return 22 * ((m.masse / m.taille) / (75 / 180)) * (1 + tronc + (.3 * .9 * Math.max(0, -x.ge[2])) / .08 + Math.max(0, x.ge[1] - .2) * 1.2 + Math.max(0, x.ma[1] - .1) * .5 + (q.defaut === "bras" && pb > .5 && pb < 1 ? .6 : 0));
}
/** Centre de masse des membres par rapport au bassin (jambes : environ 32 % du poids, bras : 10 %). Ramener les jambes freine le bassin, les relancer l'accélère. */
const recul = (q: Reglage, pb: number, pj: number) => { const x = membres(q, pb, pj); return .32 * (.5 * x.ge[0] + .5 * x.ch[0]) + .1 * (.5 * x.co[0] + .5 * x.ma[0]); };
type Bilan = { v: Float32Array; moy: number; T: number; min: number; max: number };
/** Vitesse sur un cycle établi, pour une puissance donnée : propulsion / rendement + énergie pour déplacer les membres */
function simuler(q: Reglage): Bilan {
  const T = q.mouv + q.glisse, dt = T / N, fb = new Float32Array(N), fj = new Float32Array(N), K = new Float32Array(N), v = new Float32Array(N), xm = new Float32Array(N), dv = new Float32Array(N);
  for (let i = 0; i < N; i++) { const { pb, pj } = phases(q, i * dt); fb[i] = cloche(pb, .2, .66); fj[i] = cloche(pj, .53, .95); K[i] = freinage(q, pb, pj); xm[i] = recul(q, pb, pj); }
  for (let i = 0; i < N; i++) dv[i] = (xm[(i + 3) % N] - xm[(i + N - 3) % N]) / (6 * dt); // lissé : la vitesse affichée est celle du bassin
  const sb = fb.reduce((a, b) => a + b, 0) * dt, sj = fj.reduce((a, b) => a + b, 0) * dt;
  const pj0 = PALE_PIEDS * (.25 + .75 * (q.defaut === "pieds" ? .1 : q.m.pied / 100)), gestes = 8 / q.mouv ** 2;
  let a = 0, b = 500, x = 1, moy = 1;
  for (let e = 0; e < 16; e++) {
    const imp = (a + b) / 2; let W = 0;
    for (let c = 0; c < 4; c++) { W = 0; moy = 0; for (let i = 0; i < N; i++) { const Fb = (imp * (1 - PART_JAMBES) * fb[i]) / sb, Fj = (imp * PART_JAMBES * fj[i]) / sj; const vb = Math.max(.02, x - dv[i]); x = Math.max(.02, x + ((Fb + Fj - K[i] * vb * vb) / q.m.masse) * dt); v[i] = vb; moy += vb; W += vb * dt * (Fb + Fj); W += dt * (Fb * Math.sqrt((2 * Fb) / (1000 * PALE_BRAS)) + Fj * Math.sqrt((2 * Fj) / (1000 * pj0))); } moy /= N; }
    (W + gestes) / T < q.P ? (a = imp) : (b = imp);
  }
  return { v, moy, T, min: Math.min(...v), max: Math.max(...v) };
}
let B = simuler(r), balayage: number[] = [];
const GMAX = 1.2, PAS = 24;

/* ——— Dessin ——— */
function posture() {
  const { pb, pj } = phases(r, t), x = membres(r, pb, pj), be = buste(r, pb), h = r.m.taille / 180;
  const ha: Pt = [0, -.1 - be * .0012], ep: Pt = [ha[0] + .56 * h * Math.cos(be * RAD), ha[1] + .56 * h * Math.sin(be * RAD)];
  return { ...x, pb, pj, be, ha, ep, fb: cloche(pb, .2, .66), fj: cloche(pj, .53, .95), h };
}
const echelle = (w: number, h: number) => Math.min(w / 2.62, h / 1.3) / Math.max(1, r.m.taille / 180, r.m.env / 184);
function dessinerProfil() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-profil")), e = echelle(w, h), v: Vue = { g, e, ox: w / 2 - .12 * e, oy: h * .43 }, surface = eau({ ...v, oy: v.oy + .07 * e }, w, h, avance), S = posture();
  g.fillStyle = "rgba(255,255,255,.1)"; for (let x = -mod(avance * e, .5 * e); x < w; x += .5 * e) g.fillRect(x, h - 12, .25 * e, 5);
  g.fillStyle = "rgba(190,240,255,.35)"; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(mod(i * 97.3 - avance * e, w), v.oy + (.12 + ((i * 37) % 60) / 100) * e, 1 + (i % 3) * .7, 0, TAU); g.fill(); }
  const B3 = (p: P3): Pt => [S.ep[0] + p[0], S.ep[1] + p[2]], J3 = (p: P3): Pt => [S.ha[0] + p[0], S.ha[1] + p[2]];
  const cote = (loin: boolean) => {
    const d = loin ? .018 : 0, dec = (p: Pt): Pt => [p[0] + d, p[1] + d], cj = S.fj > .05 ? (loin ? "#8fae1c" : SOLEIL) : loin ? PEAU_LOIN : PEAU, cb = S.fb > .05 ? (loin ? "#8fae1c" : SOLEIL) : loin ? PEAU_LOIN : PEAU;
    const jambe = () => { membre(v, dec(S.ha), dec(J3(S.ge)), .083, .054, loin ? PEAU_LOIN : PEAU); membre(v, dec(J3(S.ge)), dec(J3(S.ch)), .054, .032, cj); membre(v, dec(J3(S.ch)), dec(J3(S.or)), .032, .014, cj); };
    const bras = () => { membre(v, dec(S.ep), dec(B3(S.co)), .055, .042, loin ? PEAU_LOIN : PEAU); membre(v, dec(B3(S.co)), dec(B3(S.ma)), .041, .017, cb); };
    return { jambe, bras };
  };
  const loin = cote(true), pres = cote(false); loin.bras(); loin.jambe(); pres.jambe();
  const mi: Pt = [S.ha[0] + (S.ep[0] - S.ha[0]) * .5, S.ha[1] + (S.ep[1] - S.ha[1]) * .5 - .01];
  membre(v, S.ep, mi, .115, .1, PEAU); membre(v, mi, S.ha, .1, .1, PEAU); membre(v, [S.ha[0] + .05, S.ha[1] + .003], [S.ha[0] - .06, S.ha[1] - .005], .102, .09, MAILLOT);
  // Tête : dans l'axe pendant la glisse, portée par le buste à l'inspiration
  const n = (S.be + (S.be > 12 ? (S.be - 12) * .5 : 0)) * RAD, te: Pt = [S.ep[0] + .22 * Math.cos(n), S.ep[1] + .22 * Math.sin(n) + .01], incl = -Math.min(.35, (S.be - 3) * .014);
  membre(v, [S.ep[0] + .03, S.ep[1] + .01], te, .066, .06, PEAU); rond(v, te, .125, .1, incl, PEAU);
  const [tx, ty] = px(v, te); g.save(); g.beginPath(); g.ellipse(tx, ty, .128 * e, .103 * e, incl, 0, TAU); g.clip(); g.fillStyle = BONNET; g.beginPath(); g.ellipse(tx - .01 * e, ty - .06 * e, .15 * e, .085 * e, incl, 0, TAU); g.fill(); g.restore();
  const haut = S.be > 14; rond(v, [te[0] + (haut ? .1 : .06), te[1] - (haut ? .012 : .06)], .028, .019, incl, MAILLOT); if (haut) rond(v, [te[0] + .085, te[1] - .062], .02, .015, 0, "#7a1f2b");
  if (te[1] < .02) { g.fillStyle = "rgba(220,250,255,.65)"; for (let i = 0; i < 6; i++) { const q = mod(avance * 1.6 + i / 6), [x, y] = px(v, [te[0] - q * .4, te[1] - .13 + q * .08]); g.beginPath(); g.arc(x, y, 1.5 + (i % 3), 0, TAU); g.fill(); } }
  pres.bras(); surface();
  const d = r.defaut, pied: P3 = [(S.ch[0] + S.or[0]) / 2, 0, (S.ch[2] + S.or[2]) / 2];
  if (d === "genoux") zone(v, J3(S.ge), .14);
  if (d === "pieds" || d === "temps") zone(v, J3(pied), .14);
  if (d === "bras" || d === "temps") zone(v, B3(S.ma), .12);
  if (d === "buste") { zone(v, mi, .19); zone(v, S.ha, .13); }
  if (S.fb > .1) { const p = B3(S.ma); fleche(v, p, [p[0] - S.fb * .22, p[1]], CORAIL); }
  if (S.fj > .1) { const p = J3(S.ch); fleche(v, p, [p[0] - S.fj * .28, p[1]], CORAIL); }
}
function dessinerDessus() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-dessus")), e = echelle(w, h), v: Vue = { g, e, ox: w / 2 - .12 * e, oy: h / 2 }, S = posture(), l = .2 * S.h;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0a3b7c"); gr.addColorStop(.5, "#0d5fae"); gr.addColorStop(1, "#0a3b7c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.1)"; for (let x = -mod(avance * e, .5 * e); x < w; x += .5 * e) g.fillRect(x, h / 2 - 5, .25 * e, 10);
  for (const s of [1, -1]) {
    const J = (p: P3): Pt => [S.ha[0] + p[0], s * p[1]], cj = S.fj > .05 ? SOLEIL : PEAU;
    membre(v, [S.ha[0], s * .08], J(S.ge), .083, .055, PEAU); membre(v, J(S.ge), J(S.ch), .054, .032, cj); membre(v, J(S.ch), J(S.or), .034, .016, cj);
  }
  for (const s of [1, -1]) {
    const E = (p: P3): Pt => [S.ep[0] + p[0], s * p[1]], cb = S.fb > .05 ? SOLEIL : PEAU;
    membre(v, [S.ep[0], s * (l - .03)], E(S.co), .055, .042, PEAU); membre(v, E(S.co), E(S.ma), .042, .02, cb);
  }
  const [ax, ay] = px(v, [S.ep[0] + .05, l]), [bx] = px(v, [S.ha[0] - .06, 0]); g.fillStyle = PEAU; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2, h / 2 - .13 * e, bx, h / 2 - .15 * e); g.lineTo(bx, h / 2 + .15 * e); g.quadraticCurveTo((ax + bx) / 2, h / 2 + .13 * e, ax, h - ay); g.closePath(); g.fill();
  rond(v, [S.ep[0] + .02, 0], .07, l, 0, PEAU); rond(v, [S.ha[0], 0], .1, .165, 0, MAILLOT); rond(v, [S.ep[0] + .22 * Math.cos(S.be * RAD), 0], .125, .09, 0, BONNET);
  for (const s of [1, -1]) {
    const d = r.defaut;
    if (d === "genoux") zone(v, [S.ha[0] + S.ge[0], s * S.ge[1]], .12);
    if (d === "pieds" || d === "temps") zone(v, [S.ha[0] + (S.ch[0] + S.or[0]) / 2, (s * (S.ch[1] + S.or[1])) / 2], .13);
    if (d === "bras" || d === "temps") zone(v, [S.ep[0] + S.ma[0], s * S.ma[1]], .11);
    if (S.fb > .1) { const p: Pt = [S.ep[0] + S.ma[0], s * S.ma[1]]; fleche(v, p, [p[0] - S.fb * .2, p[1]], CORAIL); }
    if (S.fj > .1) { const p: Pt = [S.ha[0] + S.ch[0], s * S.ch[1]]; fleche(v, p, [p[0] - S.fj * .26, p[1]], CORAIL); }
  }
}
const police = (g: CanvasRenderingContext2D) => { g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle"; };
function dessinerCycle() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-cycle")), g0 = 52, l = w - g0 - 10; police(g);
  const bande = (y: number, nom: string, f: (p: ReturnType<typeof phases>) => string) => { g.fillStyle = "#cfe0f5"; g.textAlign = "left"; g.fillText(nom, 4, y + 8); for (let i = 0; i < 200; i++) { g.fillStyle = f(phases(r, (i / 200) * B.T)); g.fillRect(g0 + (i / 200) * l, y, l / 200 + 1, 16); } };
  bande(6, tr("Bras", "Arms"), ({ pb }) => (pb >= 1 ? "#24548f" : pb > .2 && pb < .66 ? SOLEIL : "#39424f"));
  bande(28, tr("Jambes", "Legs"), ({ pj }) => (pj === 0 ? "#24548f" : pj > .53 && pj < .95 ? SOLEIL : "#39424f"));
  const h0 = 58, h1 = h - 10, max = Math.max(2, B.max * 1.05), y = (x: number) => h1 - (x / max) * (h1 - h0);
  g.strokeStyle = "rgba(255,255,255,.18)"; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(g0, y(B.moy)); g.lineTo(g0 + l, y(B.moy)); g.stroke(); g.setLineDash([]);
  g.fillStyle = DOUX; g.fillText(nb(B.moy, 2), 4, y(B.moy)); g.fillText("m/s", 4, y(B.moy) + 14); g.fillText("0", 4, y(0) - 4);
  g.strokeStyle = LAGON; g.lineWidth = 2.5; g.beginPath(); B.v.forEach((x, i) => { const X = g0 + (i / N) * l; i ? g.lineTo(X, y(x)) : g.moveTo(X, y(x)); }); g.stroke();
  const X = g0 + (t / B.T) * l; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, 2); g.lineTo(X, h1); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(X, y(vitesse()), 4.5, 0, TAU); g.fill();
}
const vitesse = () => B.v[Math.min(N - 1, Math.floor((t / B.T) * N))];
function dessinerGlisse() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-glisse")), m = { g: 48, d: 14, h: 18, b: 32 }, mi = Math.min(...balayage) - .02, ma = Math.max(...balayage) + .03; police(g);
  const X = (s: number) => m.g + (s / GMAX) * (w - m.g - m.d), Y = (v: number) => h - m.b - ((v - mi) / (ma - mi)) * (h - m.h - m.b);
  for (let i = 0; i <= 3; i++) { const v = mi + ((ma - mi) * i) / 3; g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(m.g, Y(v)); g.lineTo(w - m.d, Y(v)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(nb(v, 2), m.g - 6, Y(v)); }
  g.textAlign = "center"; for (const s of [0, .3, .6, .9]) g.fillText(nb(s, 1), X(s), h - 14); g.textAlign = "right"; g.fillText(tr("glisse (s)", "glide (s)"), w - m.d, h - 14); g.textAlign = "left"; g.fillText("m/s", m.g + 6, 10);
  g.strokeStyle = LAGON; g.lineWidth = 2.5; g.beginPath(); balayage.forEach((v, i) => (i ? g.lineTo(X((i / PAS) * GMAX), Y(v)) : g.moveTo(X(0), Y(v)))); g.stroke();
  const lire = (s: number) => { const i = Math.min(PAS - 1, Math.floor((s / GMAX) * PAS)), k = (s / GMAX) * PAS - i; return balayage[i] * (1 - k) + balayage[i + 1] * k; };
  for (const [n, d, c] of [["B", -.1, "#fff"], ["C", .1, "#fff"], ["A", 0, SOLEIL]] as [string, number, string][]) { const s = r.glisse + d; if (s < 0 || s > GMAX) continue; g.fillStyle = c; g.beginPath(); g.arc(X(s), Y(lire(s)), 5.5, 0, TAU); g.fill(); g.textAlign = "center"; g.fillText(n, X(s), Y(lire(s)) + 17); }
}
const NOMS = [tr("Ouverture", "Outsweep"), tr("Ramené", "Insweep"), tr("Retour", "Recovery"), tr("Ciseau", "Kick"), tr("Glisse", "Glide")];
const phase = (s: number) => { const { pb, pj } = phases(r, s); return pj > .53 ? 3 : pb < .42 ? 0 : pb < .66 ? 1 : pb < 1 || pj > 0 ? 2 : 4; };
const curseur = $<HTMLInputElement>("#s-instant");
function dessiner() {
  dessinerProfil(); dessinerDessus(); dessinerCycle();
  const p = phase(t); ecrire("o-phase", NOMS[p]); ecrire("o-vinst", nb(vitesse(), 2) + " m/s"); $$("[data-phase]").forEach((e) => e.classList.toggle("actif", Number(e.dataset.phase) === p));
  if (document.activeElement !== curseur || joue) curseur.value = String(Math.round((t / B.T) * 999));
}

/* ——— Réglages ——— */
const REGLES: [keyof Corps, string][] = [["taille", " cm"], ["masse", " kg"], ["env", " cm"], ["ouv", " cm"], ["gen", " cm"], ["desc", " cm"], ["pied", " %"], ["buste", "°"]];
let repere: { v: number } | null = null;
function maj() {
  const part = t / B.T; r.mouv = val("s-mouv") / 100; r.glisse = val("s-glisse") / 100; r.P = val("s-puis"); r.dec = val("s-dec"); for (const [k] of REGLES) r.m[k] = val("c-" + k);
  B = simuler(r); t = part * B.T; balayage = Array.from({ length: PAS + 1 }, (_, i) => simuler({ ...r, glisse: (i / PAS) * GMAX }).moy);
  ecrire("v-mouv", nb(r.mouv, 2) + " s"); ecrire("v-glisse", nb(r.glisse, 2) + " s"); ecrire("v-puis", nb(r.P) + " W"); ecrire("v-dec", r.dec === 0 ? tr("normal", "normal") : nb(Math.abs((r.dec / 100) * r.mouv), 2) + " s " + (r.dec < 0 ? tr("plus tôt", "earlier") : tr("plus tard", "later")));
  for (const [k, u] of REGLES) ecrire("cv-" + k, nb(r.m[k]) + u);
  ecrire("o-moy", nb(B.moy, 2) + " m/s"); ecrire("o-100", chrono(100 / B.moy)); ecrire("o-cad", nb(60 / B.T, 1) + " cycles/min"); ecrire("o-dpc", nb(B.moy * B.T, 2) + " m"); ecrire("o-min", nb(B.min, 2) + " m/s"); ecrire("o-max", nb(B.max, 2) + " m/s"); ecrire("o-part", nb((r.glisse / B.T) * 100) + " %");
  const base = repere?.v ?? simuler({ ...r, m: { ...CORPS0 }, defaut: "" }).moy, gain = 100 / base - 100 / B.moy, qui = repere ? tr("ton repère", "your saved setting") : tr("le nageur de référence, même rythme", "the reference swimmer, same timing");
  ecrire("co-verdict", Math.abs(gain) < .05 ? tr("À puissance égale, même temps que ", "At equal power, same time as ") + qui + "." : tr("À puissance égale, ", "At equal power, ") + nb(Math.abs(gain), 1) + tr(" s de ", " s ") + (gain > 0 ? tr("moins", "faster") : tr("plus", "slower")) + tr(" aux 100 m que ", " over 100 m than ") + qui + ".");
  const i = balayage.indexOf(Math.max(...balayage)), opt = (i / PAS) * GMAX, tb = r.glisse >= .1 ? 15 / simuler({ ...r, glisse: r.glisse - .1 }).moy : null, tc = 15 / simuler({ ...r, glisse: r.glisse + .1 }).moy, ta = 15 / B.moy;
  const ec = (x: number) => (x < 0 ? "−" : "+") + nb(Math.abs(x), 2) + " s";
  ecrire("o-opt", i === 0 ? tr("Dans le modèle, à cette puissance, enchaîner sans glisse va le plus vite.", "In the model, at this power, swimming without a glide is fastest.") : tr("Dans le modèle, à cette puissance, la glisse la plus rapide dure environ ", "In the model, at this power, the fastest glide lasts about ") + nb(opt, 2) + " s.");
  ecrire("o-abc", tr("Sur 15 m, par rapport à A : ", "Over 15 m, compared with A: ") + (tb ? "B " + ec(tb - ta) + ", " : "") + "C " + ec(tc - ta) + tr(". Près du sommet, la courbe est presque plate : l'écart est souvent plus petit que l'erreur d'un chrono à la main (environ 0,2 s). Ne t'attends pas à un gagnant net, et choisis alors la variante la plus confortable.", ". Near the top the curve is almost flat: the gap is often smaller than hand-timing error (about 0.2 s). Do not expect a clear winner, and in that case pick the most comfortable variant."));
  dessiner(); dessinerGlisse(); majCoulee();
}
const bJoue = $<HTMLButtonElement>("#b-joue");
function jouer(oui: boolean) { joue = oui; bJoue.textContent = oui ? "⏸ Pause" : tr("▶ Lecture", "▶ Play"); bJoue.setAttribute("aria-pressed", String(oui)); }
bJoue.addEventListener("click", () => jouer(!joue));
curseur.addEventListener("input", () => { jouer(false); t = (Number(curseur.value) / 1000) * B.T; dessiner(); });
["s-mouv", "s-glisse", "s-puis", "s-dec", ...REGLES.map(([k]) => "c-" + k)].forEach((i) => $("#" + i).addEventListener("input", maj));
choix("ralenti", (v) => { ralenti = Number(v); });
choix("defaut", (v) => { r.defaut = v; $$("[data-fiche]").forEach((f) => (f.hidden = f.dataset.fiche !== v)); maj(); });
$("#b-repere").addEventListener("click", () => { repere = { v: B.moy }; maj(); });
$("#b-remise").addEventListener("click", () => { repere = null; for (const [k] of REGLES) $<HTMLInputElement>("#c-" + k).value = String(CORPS0[k]); maj(); });
$$<HTMLButtonElement>("[data-allure]").forEach((b) => b.addEventListener("click", () => { const [m, g, p] = b.dataset.allure!.split(","); $<HTMLInputElement>("#s-mouv").value = m; $<HTMLInputElement>("#s-glisse").value = g; $<HTMLInputElement>("#s-puis").value = p; maj(); }));
$$<HTMLButtonElement>("[data-voir-phase]").forEach((b) => b.addEventListener("click", () => {
  const n = Number(b.dataset.voirPhase), ts = Array.from({ length: 400 }, (_, i) => (i / 400) * B.T).filter((s) => phase(s) === n); if (!ts.length) return;
  jouer(false); t = ts[Math.floor(ts.length / 2)]; dessiner(); $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
}));

/* ——— Coulée : K tiré de Vilas-Boas et al. (2010), ½·ρ·Cd·S pour chaque position ——— */
const KC = [.5 * 1000 * .458 * .074, .5 * 1000 * .664 * .0784];
function majCoulee() {
  const v0 = val("k-v0") / 100, vs = Math.min(B.moy, v0 - .05), M = r.m.masse; ecrire("kv-v0", nb(v0, 2) + " m/s");
  KC.forEach((K, i) => { const s = (M / K) * (1 / vs - 1 / v0), d = (M / K) * Math.log(v0 / vs); ecrire("ko-" + i, nb(s, 1) + " s · " + nb(d, 1) + " m"); });
  ecrire("ko-vs", nb(vs, 2) + " m/s");
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-coulee")), m = { g: 40, d: 12, h: 18, b: 30 }, X = (s: number) => m.g + (s / 4) * (w - m.g - m.d), Y = (v: number) => h - m.b - (v / 3.2) * (h - m.h - m.b); police(g);
  for (const v of [0, 1, 2, 3]) { g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(m.g, Y(v)); g.lineTo(w - m.d, Y(v)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(String(v), m.g - 6, Y(v)); }
  g.textAlign = "center"; for (const s of [0, 1, 2, 3]) g.fillText(s + " s", X(s), h - 14); g.textAlign = "left"; g.fillText("m/s", m.g + 6, 10);
  g.strokeStyle = "rgba(255,255,255,.45)"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(m.g, Y(vs)); g.lineTo(w - m.d, Y(vs)); g.stroke(); g.setLineDash([]);
  KC.forEach((K, i) => { g.strokeStyle = i ? LAGON : SOLEIL; g.lineWidth = 2.5; g.beginPath(); for (let s = 0; s <= 4; s += .05) { const v = v0 / (1 + (K * v0 * s) / M); s ? g.lineTo(X(s), Y(v)) : g.moveTo(X(s), Y(v)); } g.stroke(); });
}
$("#k-v0").addEventListener("input", majCoulee);

/* ——— Test A / B / C : 9 passages, médianes, verdict. Gardé sur l'appareil seulement ——— */
const CLE = "cao-brasse-test", champs = $$<HTMLInputElement | HTMLSelectElement>("[data-essai]"), VAR = ["A", "B", "C"];
const nombre = (s: string) => { const x = parseFloat(s.replace(",", ".")); return x > 0 && x < 200 ? x : null; };
const mediane = (x: number[]) => { const s = [...x].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
function majTest(garder = true) {
  const quoi = $<HTMLSelectElement>("#t-quoi").value; $$("[data-consigne]").forEach((e) => (e.hidden = e.dataset.consigne !== quoi));
  const lignes = $$("[data-variante]").map((l) => ({ v: l.dataset.variante!, T: nombre(l.querySelector<HTMLInputElement>("[data-c='T']")!.value), t: nombre(l.querySelector<HTMLInputElement>("[data-c='t']")!.value), e: nombre(l.querySelector<HTMLInputElement>("[data-c='e']")!.value) }));
  const res = VAR.map((v) => {
    const L = lignes.filter((x) => x.v === v), Ts = L.flatMap((x) => x.T ?? []), ts = L.flatMap((x) => x.t ?? []), es = L.flatMap((x) => x.e ?? []);
    const T = Ts.length ? mediane(Ts) : null, c = ts.length ? mediane(ts) : null, d = Ts.length > 1 ? Math.max(...Ts) - Math.min(...Ts) : null, e = es.length ? mediane(es) : null;
    [["T", T && nb(T, 2) + " s"], ["d", d !== null && nb(d, 2) + " s"], ["v", T && nb(15 / T, 2) + " m/s"], ["c", c && nb(180 / c, 1)], ["a", T && c && nb((5 * c) / T, 2) + " m"], ["e", e && nb(e, 1)]].forEach(([k, x]) => ecrire("r-" + v + "-" + k, (x as string) || "–"));
    return { v, n: Ts.length, T, d: d ?? 0, e };
  });
  const manque = 9 - res.reduce((s, x) => s + x.n, 0); let txt: string;
  if (manque) txt = tr("Encore ", "Still ") + manque + tr(manque > 1 ? " chronos à saisir avant de conclure." : " chrono à saisir avant de conclure.", manque > 1 ? " times to enter before concluding." : " time to enter before concluding.");
  else {
    const [a, b] = [...res].sort((x, y) => x.T! - y.T!), ecart = b.T! - a.T!, disp = Math.max(a.d, b.d), dur = a.e !== null && b.e !== null && a.e - b.e >= 1;
    txt = ecart <= disp ? tr("Pas de gagnant. " + a.v + " devance " + b.v + " de " + nb(ecart, 2) + " s, mais tes essais varient de " + nb(disp, 2) + " s : refais le test.", "No winner. " + a.v + " leads " + b.v + " by " + nb(ecart, 2) + " s, but your swims vary by " + nb(disp, 2) + " s: repeat the test.")
      : dur ? tr(a.v + " est plus rapide de " + nb(ecart, 2) + " s, mais avec un effort plus élevé. Refais le test à effort égal.", a.v + " is " + nb(ecart, 2) + " s faster, but at a higher effort. Repeat the test at equal effort.")
      : tr(a.v + " gagne aujourd'hui, de " + nb(ecart, 2) + " s sur " + b.v + ". Confirme un autre jour, à effort comparable et sans douleur, avant de changer ta nage.", a.v + " wins today, by " + nb(ecart, 2) + " s over " + b.v + ". Confirm on another day, at similar effort and without pain, before changing your stroke.");
  }
  ecrire("t-verdict", txt);
  if (garder) try { localStorage.setItem(CLE, JSON.stringify(champs.map((c) => c.value))); } catch {}
}
try { const x = JSON.parse(localStorage.getItem(CLE) || "null"); if (Array.isArray(x)) champs.forEach((c, i) => { if (typeof x[i] === "string") c.value = x[i]; }); } catch {}
champs.forEach((c) => c.addEventListener("input", () => majTest()));
$("#b-effacer").addEventListener("click", () => { champs.forEach((c) => { if (c instanceof HTMLInputElement) c.value = ""; }); try { localStorage.removeItem(CLE); } catch {} majTest(false); });

/* ——— Boucle ——— */
let visible = false, avant = performance.now();
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe($("#ecrans"));
function boucle(now: number) {
  const dt = Math.min(.05, (now - avant) / 1000) * ralenti; avant = now;
  if (joue && visible) { avance += vitesse() * dt; t = mod(t + dt, B.T); dessiner(); }
  requestAnimationFrame(boucle);
}
jouer(joue); maj(); majTest(false); addEventListener("resize", maj); document.fonts?.ready.then(maj); requestAnimationFrame(boucle);
