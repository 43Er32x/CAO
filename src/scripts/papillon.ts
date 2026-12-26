/**
 * Simulateurs de la page « Le papillon » : nageur articulé (profil et dessus), deux battements par cycle, variations de vitesse, repères vidéo.
 * Repères : x vers l'avant, y vers l'extérieur, z vers le haut, en mètres ; surface de l'eau à z = 0. Le geste est dessiné à partir de positions clés.
 * Durées de référence (cycle de 1,50 s) : entrée 0, appui 0,30, traction 0,45, poussée 0,75, sortie 1,10. Battements vers le bas : 0 à 0,30 s et 0,75 à 1,10 s.
 */
import { $, $$, tr, nb, val, ecrire, calme, RAD, TAU, SOLEIL, LAGON, CORAIL, DOUX, PEAU, preparer, courbe, mod, px, fleche, eau, choix, zone, figer, type Pt, type Vue, ecartCent, autour } from "./nage";
import * as M from "./mannequin";
import { chercher, optimum, perdVitesse, proche, trajetMax, OBLIQUE, MARGE_TRAJET } from "./optimum";

type P3 = [number, number, number];
const chemin = (t: number[], pts: P3[]) => { const c = [0, 1, 2].map((k) => courbe(t, pts.map((p) => p[k]))); return (x: number): P3 => [c[0](x), c[1](x), c[2](x)]; };
/* ——— Gestes : p = position dans le cycle, 0 et 1 = entrée des mains ——— */
const APPUI = .2, TRACTION = .3, MILIEU = .5, SORTIE = .733;
const TB = [0, .2, .3, .5, .63, .733, .79, .85, .93, 1];
// Mains et coudes : x et z depuis l'épaule, y depuis l'axe du corps
const MAIN = chemin(TB, [[.71, .2, -.02], [.7, .25, .02], [.5, .4, -.26], [.04, .14, -.52], [-.28, .15, -.38], [-.56, .3, -.08], [-.38, .66, .06], [-.04, .9, .09], [.45, .64, .08], [.71, .2, -.02]]);
const COUDE = chemin(TB, [[.29, .24, .03], [.29, .27, .02], [.25, .38, -.06], [.04, .41, -.2], [-.16, .37, -.15], [-.28, .34, .02], [-.17, .43, .08], [-.02, .47, .1], [.22, .4, .1], [.29, .24, .03]]);
const ZEPAULE = courbe([0, .2, .3, .5, .65, .733, .87, 1], [-.05, -.17, -.15, -.04, .05, .05, .01, -.05]);
const ZBASSIN = courbe([0, .2, .32, .5, .733, 1], [-.15, -.05, -.07, -.15, -.08, -.15]);
// Jambes, s : 0 = pieds en haut, .4 = pieds en bas, 1 = de retour en haut
const TJ = [0, .2, .4, .7, .88, 1];
const CUISSE = courbe(TJ, [13, 22, 20, -3, 2, 13]), GENOU = courbe(TJ, [48, 34, 4, 3, 28, 48]), PIED = courbe(TJ, [-6, -14, 16, 6, 0, -6]);
const INSPIRE = courbe([0, .45, .66, .78, .91, 1], [0, 0, 28, 26, 0, 0]), INSPIRE_TARD = courbe([0, .12, .45, .66, .95, 1], [22, 0, 0, 28, 30, 22]);

const CORPS0 = { taille: 180, masse: 75, env: 184, mains: 40, amp: 100, chev: 60 };
type Corps = typeof CORPS0;
type Reglage = { m: Corps; cad: number; P: number; dec: number; pause: number; resp: number; defaut: string };
let r: Reglage = { m: { ...CORPS0 }, cad: 40, P: 170, dec: 0, pause: 0, resp: 1, defaut: "" };
let t = 0, tour = 0, joue = !calme, ralenti = 1, avance = 0;

const duree = (q: Reglage) => 60 / q.cad;
const pause = (q: Reglage) => Math.min(.45 * duree(q), q.pause + (q.defaut === "pause" ? .35 : 0));
const retard = (q: Reglage) => q.dec + (q.defaut === "batt2" ? .12 : 0); // secondes, + = battement plus tard
/** Position dans le cycle au temps s : les bras peuvent attendre devant, à la fin de l'allonge */
function position(q: Reglage, s: number) { const h = pause(q), M = duree(q) - h, a = APPUI * M; return s < a ? s / M : s < a + h ? APPUI : (s - h) / M; }
function jambes(q: Reglage, p: number) {
  const d = Math.max(-.12, Math.min(.16, retard(q) / (duree(q) - pause(q)))), h = MILIEU + d, b = SORTIE + d;
  return p < .2 ? { s: (.4 * p) / .2, n: 1 } : p < h ? { s: .4 + (.6 * (p - .2)) / (h - .2), n: 0 } : p < b ? { s: (.4 * (p - h)) / (b - h), n: 2 } : { s: .4 + (.6 * (p - b)) / (1 - b), n: 0 };
}
/** Bras qui accrochent la surface au retour quand le deuxième battement arrive trop tard */
const accroche = (q: Reglage) => Math.max(0, Math.min(1, retard(q) / .12));
const respire = (q: Reglage, n: number) => mod(n, q.resp) === 0;
/** Défauts visibles mais non chiffrés : le modèle les ignore */
const VUS = new Set(["alterne", "croise", "coude", "souseau"]);
const DECALE = .24; // part du cycle entre les deux pieds, défaut « Pieds qui alternent »
/** Bras qui revient sous la surface : trajet plus bas et plus près du corps */
const sousEau = (x: P3, p: number): P3 => { const k = p > .7 ? Math.sin((Math.PI * (p - .7)) / .3) : 0; return [x[0], x[1] * (1 - .55 * k), x[2] - .38 * k]; };
function pose(q: Reglage, p: number, souffle: boolean) {
  const { m, defaut } = q, kb = (m.env - 40) / 144, h = m.taille / 180, am = (m.amp / 100) * (defaut === "genoux" ? 1.35 : 1), J = jambes(q, p), en = p > .4 && p < .95 ? Math.sin((Math.PI * (p - .4)) / .55) : 0;
  const zb = -.1 + (ZBASSIN(p) + .1) * am - (defaut === "monte" ? .07 * en : 0), ze = -.05 + (ZEPAULE(p) + .05) * (.6 + .4 * am) + (souffle ? .025 * en : -.02 * en) + (defaut === "monte" ? .16 * en : 0);
  const ha: Pt = [0, zb], dz = Math.max(-.4, Math.min(.4, ze - zb)), ep: Pt = [Math.sqrt((.56 * h) ** 2 - dz * dz), ze];
  const ma = MAIN(p), co = COUDE(p), entree = Math.max(0, 1 - Math.min(p, 1 - p) / .25), plus = (m.mains - 40) / 200;
  ma[1] += plus * entree; co[1] += plus * .5 * entree;
  if (defaut === "croise") { ma[1] -= .24 * entree; co[1] -= .08 * entree; }
  if (defaut === "coude" && p > .18 && p < .6) { const k = Math.sin((Math.PI * (p - .18)) / .42); co[0] -= .13 * k; co[2] -= .16 * k; ma[0] += .1 * k; ma[2] += .1 * k; }
  if (p > .7 && p < 1) { const a = Math.sin((Math.PI * (p - .7)) / .3) * accroche(q); ma[2] -= .13 * a; co[2] -= .09 * a; }
  if (defaut === "monte" && p > .2 && p < .5) ma[0] += .1 * Math.sin((Math.PI * (p - .2)) / .3);
  for (const x of [ma, co]) { x[0] *= kb; x[2] *= kb; }
  const cu = CUISSE(J.s) * am + (defaut === "genoux" ? 16 * Math.max(0, 1 - Math.abs(J.s > .5 ? 1 - J.s : J.s) / .3) : 0), ge = GENOU(J.s) * (.35 + .65 * am), ti = cu - ge, pi = ti + PIED(J.s) + Math.max(0, 60 - m.chev) * .8;
  const suite = (o: Pt, deg: number, l: number): Pt => [o[0] - Math.cos(deg * RAD) * l, o[1] - Math.sin(deg * RAD) * l];
  const gen = suite(ha, cu, .44 * h), che = suite(gen, ti, .42 * h), ort = suite(che, pi, .22 * h);
  return { ha, ep, ma, co, gen, che, ort, cu, J, h, tete: defaut === "tete" ? INSPIRE_TARD(p) : souffle ? INSPIRE(p) : 0, pente: Math.atan2(ep[1] - ha[1], ep[0]) / RAD };
}

/* ——— Physique ——— */
const N = 160, PALE_BRAS = .055 * 1.54, PALE_PIEDS = .055 * 1.54, PART_BRAS = .65;
const cloche = (x: number, a: number, b: number) => (x > a && x < b ? Math.sin((Math.PI * (x - a)) / (b - a)) : 0);
const pousseBras = (p: number) => cloche(p, .24, .74) * (.7 + .6 * Math.max(0, Math.min(1, (p - .24) / .5)));
const poussePieds = (J: { s: number; n: number }) => (J.n ? cloche(J.s, 0, .4) : 0);
function freinage(q: Reglage, p: number, souffle: boolean) {
  const x = pose(q, p, souffle), sousEau = p < .73 ? Math.max(0, x.ma[1] - .2) * .5 : 0;
  return 22 * ((q.m.masse / q.m.taille) / (75 / 180)) * (1 + 1.1 * Math.abs(Math.sin(x.pente * RAD)) + .55 * Math.abs(Math.sin(x.cu * RAD)) + .15 * (q.m.amp / 100) + sousEau + (x.tete > 5 ? .1 : 0) + (p > .74 ? .7 * accroche(q) : 0));
}
/** Le bassin avance ou recule un peu quand bras et jambes se déplacent (centre de masse) */
const recul = (q: Reglage, p: number, b: boolean) => { const x = pose(q, p, b); return .1 * (x.ep[0] + .5 * x.co[0] + .5 * x.ma[0]) + .32 * (.5 * x.gen[0] + .5 * x.che[0]) + .5 * x.ep[0] * .5; };
/** traj : recul des mains par rapport au corps pendant la poussée, en mètres */
type Bilan = { v: Float32Array; moy: number; min: number; max: number; traj: number };
function simuler(q: Reglage, souffle: boolean): Bilan {
  if (VUS.has(q.defaut)) q = { ...q, defaut: "" };
  const T = duree(q), dt = T / N, z = () => new Float32Array(N), fb = z(), fp = z(), K = z(), xm = z(), dv = z(), v = z();
  for (let i = 0; i < N; i++) { const p = position(q, i * dt); fb[i] = pousseBras(p); fp[i] = poussePieds(jambes(q, p)); K[i] = freinage(q, p, souffle); xm[i] = recul(q, p, souffle); }
  for (let i = 0; i < N; i++) dv[i] = (xm[(i + 4) % N] - xm[(i + N - 4) % N]) / (8 * dt);
  const sb = fb.reduce((a, b) => a + b, 0) * dt, sp = fp.reduce((a, b) => a + b, 0) * dt, pied = PALE_PIEDS * (q.m.amp / 100) ** 3 * Math.max(.35, Math.min(1.2, .35 + (.65 * (q.m.chev - 20)) / 40)), gestes = 14 * (1.5 / (T - pause(q))) ** 2;
  let a = 0, b = 500, x = 1, moy = 1, traj = 0;
  for (let e = 0; e < 16; e++) {
    const imp = (a + b) / 2; let W = 0;
    for (let c = 0; c < 4; c++) { W = 0; moy = 0; traj = 0; for (let i = 0; i < N; i++) { const Fb = (imp * PART_BRAS * fb[i]) / sb, Fp = (imp * (1 - PART_BRAS) * fp[i]) / sp, vb = Math.max(.02, x - dv[i]); x = Math.max(.02, x + ((Fb + Fp - K[i] * vb * vb) / q.m.masse) * dt); v[i] = vb; moy += vb; if (Fb) traj += dt * (vb + OBLIQUE * Math.sqrt((2 * Fb) / (1000 * PALE_BRAS))); W += dt * (vb * (Fb + Fp) + Fb * Math.sqrt((2 * Fb) / (1000 * PALE_BRAS)) + Fp * Math.sqrt((2 * Fp) / (1000 * pied))); } moy /= N; }
    (W + gestes) / T < q.P ? (a = imp) : (b = imp);
  }
  return { v, moy, min: Math.min(...v), max: Math.max(...v), traj };
}
/** Moyenne entre cycles avec et sans inspiration */
const allure = (q: Reglage) => { const a = simuler(q, true).moy; return q.resp === 1 ? a : (a + (q.resp - 1) * simuler(q, false).moy) / q.resp; };
let avec = simuler(r, true), sans = simuler(r, false), moyenne = avec.moy;
const B = () => (respire(r, tour) ? avec : sans), T = () => duree(r);
const vitesse = () => B().v[Math.min(N - 1, Math.floor((t / T()) * N))];

/* ——— Dessin ——— */
const grand = () => Math.max(1, r.m.taille / 180, r.m.env / 184);
function dessinerProfil() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-profil")), e = Math.min(w / 2.62, h / 1.3) / grand(), v: Vue = { g, e, ox: w / 2 - .12 * e, oy: h * .4 }, surface = eau({ ...v, oy: v.oy + .07 * e }, w, h, avance), S = pose(r, position(r, t), respire(r, tour)), d = r.defaut;
  g.fillStyle = "rgba(255,255,255,.1)"; for (let x = -mod(avance * e, .5 * e); x < w; x += .5 * e) g.fillRect(x, h - 12, .25 * e, 5);
  g.fillStyle = "rgba(190,240,255,.35)"; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(mod(i * 97.3 - avance * e, w), v.oy + (.12 + ((i * 37) % 60) / 100) * e, 1 + (i % 3) * .7, 0, TAU); g.fill(); }
  const p = position(r, t), fb = pousseBras(p), fp = poussePieds(S.J), B3 = (x: P3): Pt => [S.ep[0] + x[0], S.ep[1] + x[2]], dec = (q: Pt, l: boolean): Pt => (l ? [q[0] + .018, q[1] + .018] : q);
  const sous = (x: P3, l: boolean) => (d === "souseau" && !l ? sousEau(x, p) : x), S2 = d === "alterne" ? pose(r, mod(p + DECALE), respire(r, tour)) : S, dz = S.ha[1] - S2.ha[1], J2 = (q: Pt): Pt => [q[0], q[1] + dz];
  const bras = (l: boolean) => M.bras(v, dec(S.ep, l), dec(B3(sous(S.co, l)), l), dec(B3(sous(S.ma, l)), l), { coul: l ? M.LOIN : PEAU, avant: M.effort(fb, l) });
  const jambe = (l: boolean) => { const L = l ? S2 : S; M.jambe(v, dec(S.ha, l), dec(J2(L.gen), l), dec(J2(L.che), l), dec(J2(L.ort), l), { coul: l ? M.LOIN : PEAU, bas: M.effort(poussePieds(L.J), l) }); };
  bras(true); jambe(true); jambe(false);
  const mi: Pt = [S.ep[0] * .5, (S.ha[1] + S.ep[1]) / 2 + .012], n = (Math.max(-8, S.pente * .4) + S.tete) * RAD, te: Pt = [S.ep[0] + .22 * Math.cos(n), S.ep[1] + .22 * Math.sin(n)], haut = S.tete > 10;
  M.cou(v, [S.ep[0] + .02, S.ep[1]], te); M.buste(v, S.ep, mi, S.ha); M.tete(v, te, 6 + S.pente * .3 + S.tete * 1.7, { bouche: Math.max(0, Math.min(1, (S.tete - 8) / 14)) });
  if (!haut) { g.fillStyle = "rgba(220,250,255,.65)"; for (let i = 0; i < 6; i++) { const q = mod(avance * 1.6 + i / 6), [x, y] = px(v, [te[0] - q * .4, te[1] - .13 + q * .06]); g.beginPath(); g.arc(x, y, 1.5 + (i % 3), 0, TAU); g.fill(); } }
  bras(false); surface();
  const pied: Pt = [(S.che[0] + S.ort[0]) / 2, (S.che[1] + S.ort[1]) / 2];
  if (d === "batt2") { zone(v, pied, .14); if (p > .66) zone(v, B3(S.ma), .11); }
  if (d === "tete") zone(v, te, .17);
  if (d === "alterne") { zone(v, pied, .13); zone(v, J2([(S2.che[0] + S2.ort[0]) / 2, (S2.che[1] + S2.ort[1]) / 2]), .13); }
  if (d === "coude" && p > .2 && p < .58) zone(v, B3(S.co), .12);
  if (d === "souseau" && p > .73 && p < .97) zone(v, B3(sousEau(S.ma, p)), .13);
  if (d === "genoux") zone(v, S.gen, .14);
  if (d === "pause") zone(v, B3(S.ma), .12);
  if (d === "monte") { zone(v, mi, .19); zone(v, S.ha, .13); }
  if (fb > .1) { const m = B3(S.ma); fleche(v, m, d === "monte" && p < .5 ? [m[0] - fb * .1, m[1] - fb * .18] : [m[0] - fb * .2, m[1]], CORAIL); }
  if (fp > .1) fleche(v, pied, [pied[0] - fp * .2, pied[1] - fp * .1], CORAIL);
  g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillStyle = "#cfe0f5"; if (S.J.n) g.fillText(tr("Battement ", "Kick ") + S.J.n, 10, h - 20);
}
function dessinerDessus() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-dessus")), e = Math.min(w / 2.62, h / 1.98) / grand(), v: Vue = { g, e, ox: w / 2 - .12 * e, oy: h / 2 }, p = position(r, t), S = pose(r, p, respire(r, tour)), l = .2 * S.h, fb = pousseBras(p), fp = poussePieds(S.J), d = r.defaut;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0a3b7c"); gr.addColorStop(.5, "#0d5fae"); gr.addColorStop(1, "#0a3b7c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.1)"; for (let x = -mod(avance * e, .5 * e); x < w; x += .5 * e) g.fillRect(x, h / 2 - 5, .25 * e, 10);
  g.strokeStyle = "rgba(255,255,255,.22)"; g.setLineDash([4, 6]); g.lineWidth = 1; for (const s of [1, -1]) { g.beginPath(); g.moveTo(px(v, [S.ep[0], 0])[0], h / 2 + s * l * e); g.lineTo(w, h / 2 + s * l * e); g.stroke(); } g.setLineDash([]); // axes des épaules
  for (const s of [1, -1]) M.jambe(v, [0, s * .08], [S.gen[0], s * .07], [S.che[0], s * .055], [S.ort[0], s * .05], { bas: M.effort(fp), dessus: true });
  const E = (q0: P3, s: number): Pt => { const q = d === "souseau" && s > 0 ? sousEau(q0, p) : q0; return [S.ep[0] + q[0], s * q[1]]; }, bras = () => { for (const s of [1, -1]) M.bras(v, [S.ep[0], s * (l - .03)], E(S.co, s), E(S.ma, s), { avant: M.effort(fb), paume: 1, pouce: s }); };
  // Sous le corps pendant la poussée, au-dessus pendant le retour
  const dessous = p > .3 && p < .72; if (dessous) bras(); M.busteDessus(v, S.ep[0], 0, l, false); if (!dessous) bras();
  M.teteDessus(v, S.ep[0] + .22, { leve: Math.max(0, Math.min(1, (S.tete - 6) / 14)) });
  for (const s of [1, -1]) {
    if (d === "pause" || (d === "batt2" && p > .66) || (d === "croise" && (p < .14 || p > .93)) || (d === "souseau" && s > 0 && p > .73 && p < .97)) zone(v, E(S.ma, s), .12);
    if (d === "coude" && p > .2 && p < .58) zone(v, E(S.co, s), .11);
    if (fb > .1) { const m = E(S.ma, s); fleche(v, m, [m[0] - fb * .2, m[1]], CORAIL); }
  }
  if (d === "tete") zone(v, [S.ep[0] + .22, 0], .17); if (d === "batt2") zone(v, [(S.che[0] + S.ort[0]) / 2, 0], .16); if (d === "genoux") for (const s of [1, -1]) zone(v, [S.gen[0], s * .07], .1);
}
const police = (g: CanvasRenderingContext2D) => { g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle"; };
function dessinerCycle() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-cycle")), g0 = 52, l = w - g0 - 10, b = B(); police(g);
  const bande = (y: number, nom: string, f: (p: number) => string) => { g.fillStyle = "#cfe0f5"; g.textAlign = "left"; g.fillText(nom, 4, y + 8); for (let i = 0; i < 240; i++) { g.fillStyle = f(position(r, (i / 240) * T())); g.fillRect(g0 + (i / 240) * l, y, l / 240 + 1, 16); } };
  bande(6, tr("Bras", "Arms"), (p) => (p < TRACTION ? "#24548f" : p < SORTIE ? SOLEIL : "#39424f")); bande(28, tr("Pieds", "Feet"), (p) => (jambes(r, p).n ? SOLEIL : "#39424f"));
  const h0 = 58, h1 = h - 10, max = Math.max(2, b.max * 1.05), y = (x: number) => h1 - (x / max) * (h1 - h0);
  g.strokeStyle = "rgba(255,255,255,.18)"; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(g0, y(b.moy)); g.lineTo(g0 + l, y(b.moy)); g.stroke(); g.setLineDash([]); g.fillStyle = DOUX; g.fillText(nb(b.moy, 2), 4, y(b.moy)); g.fillText("m/s", 4, y(b.moy) + 14);
  g.strokeStyle = LAGON; g.lineWidth = 2.5; g.beginPath(); b.v.forEach((x, i) => { const X = g0 + (i / N) * l; i ? g.lineTo(X, y(x)) : g.moveTo(X, y(x)); }); g.stroke();
  const X = g0 + (t / T()) * l; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, 2); g.lineTo(X, h1); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(X, y(vitesse()), 4.5, 0, TAU); g.fill();
}
const NOMS = [tr("Entrée et allonge", "Entry and reach"), tr("Appui", "Catch"), tr("Traction", "Pull"), tr("Poussée", "Push"), tr("Sortie des bras", "Arms exit"), tr("Retour devant", "Back to front")];
const phase = (p: number) => (p < APPUI ? 0 : p < TRACTION ? 1 : p < MILIEU ? 2 : p < SORTIE ? 3 : p < .867 ? 4 : 5);
const curseur = $<HTMLInputElement>("#s-instant");
function dessiner() {
  dessinerProfil(); dessinerDessus(); dessinerCycle(); const p = position(r, t), f = phase(p), J = jambes(r, p);
  ecrire("o-phase", NOMS[f]); ecrire("o-pieds", J.n ? tr("battement ", "kick ") + J.n + tr(", vers le bas", ", downwards") : tr("remontée", "rising")); ecrire("o-vinst", nb(vitesse(), 2) + " m/s");
  $$("[data-phase]").forEach((e) => e.classList.toggle("actif", Number(e.dataset.phase) === f));
  if (document.activeElement !== curseur || joue) curseur.value = String(Math.round((t / T()) * 999));
}

/* Instant du cycle où chaque défaut se voit le mieux */
figer({ batt2: .77, tete: .02, genoux: .98, pause: .2, monte: .62, alterne: .3, croise: .02, coude: .36, souseau: .85 }, (p) => { jouer(false); let i = 0; while (i < 799 && position(r, (i / 800) * T()) < p) i++; t = (i / 800) * T(); dessiner(); });

/* ——— Réglages ——— */
const REGLES: [keyof Corps, string][] = [["taille", " cm"], ["masse", " kg"], ["env", " cm"], ["mains", " cm"], ["amp", " %"], ["chev", "°"]];
let repere: number | null = null;
function maj() {
  const part = t / T(); r.cad = val("s-cad"); r.P = val("s-puis"); r.dec = val("s-dec") / 100; r.pause = val("s-pause") / 100; for (const [k] of REGLES) r.m[k] = val("c-" + k);
  avec = simuler(r, true); sans = simuler(r, false); moyenne = (avec.moy + (r.resp - 1) * sans.moy) / r.resp; t = part * T();
  ecrire("v-cad", nb(r.cad) + " cycles/min"); ecrire("v-puis", nb(r.P) + " W"); ecrire("v-pause", nb(r.pause, 2) + " s"); ecrire("v-dec", r.dec === 0 ? tr("avec la sortie des mains", "with the hand exit") : nb(Math.abs(r.dec), 2) + " s " + (r.dec < 0 ? tr("plus tôt", "earlier") : tr("plus tard", "later")));
  for (const [k, u] of REGLES) ecrire("cv-" + k, nb(r.m[k]) + u);
  ecrire("o-moy", nb(moyenne, 2) + " m/s"); ecrire("o-100", autour(100 / moyenne)); ecrire("o-duree", nb(T(), 2) + " s"); ecrire("o-dpc", nb(moyenne * T(), 2) + " m"); ecrire("o-stature", nb((moyenne * T()) / (r.m.taille / 100), 2) + tr(" × ta taille", " × your height")); ecrire("o-min", nb(avec.min, 2) + " m/s"); ecrire("o-max", nb(avec.max, 2) + " m/s");
  const base = repere ?? allure({ ...r, m: { ...CORPS0 }, defaut: "", dec: 0, pause: 0 }), gain = 100 / base - 100 / moyenne, qui = repere ? tr("ton repère", "your saved setting") : tr("le nageur de référence, même cadence", "the reference swimmer, same stroke rate");
  ecrire("co-verdict", ecartCent(gain, qui));
  dessiner();
}
const bJoue = $<HTMLButtonElement>("#b-joue");
function jouer(oui: boolean) { joue = oui; bJoue.textContent = oui ? "⏸ Pause" : tr("▶ Lecture", "▶ Play"); bJoue.setAttribute("aria-pressed", String(oui)); }
bJoue.addEventListener("click", () => jouer(!joue));
curseur.addEventListener("input", () => { jouer(false); t = (Number(curseur.value) / 1000) * T(); dessiner(); });
["s-cad", "s-puis", "s-dec", "s-pause", ...REGLES.map(([k]) => "c-" + k)].forEach((i) => $("#" + i).addEventListener("input", maj));
choix("ralenti", (v) => { ralenti = Number(v); });
choix("resp", (v) => { r.resp = Number(v); tour = 0; maj(); });
choix("defaut", (v) => { r.defaut = v; $$("[data-fiche]").forEach((f) => (f.hidden = f.dataset.fiche !== v)); maj(); });
$("#b-repere").addEventListener("click", () => { repere = moyenne; maj(); });
$("#b-remise").addEventListener("click", () => { repere = null; for (const [k] of REGLES) $<HTMLInputElement>("#c-" + k).value = String(CORPS0[k]); maj(); });
$$<HTMLButtonElement>("[data-voir-phase]").forEach((b) => b.addEventListener("click", () => {
  const n = Number(b.dataset.voirPhase), ts = Array.from({ length: 400 }, (_, i) => (i / 400) * T()).filter((s) => phase(position(r, s)) === n);
  jouer(false); tour = 0; t = ts[Math.floor(ts.length / 2)]; dessiner(); $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
}));

/* ——— Réglage de référence : cadence, deuxième battement et pause ——— */
let bornes = [0, 0, 0];
function meilleure() {
  const L = trajetMax(r.m.env), regle = (x: Record<string, number>): Reglage => ({ ...r, defaut: "", cad: x["s-cad"], dec: x["s-dec"] / 100, pause: x["s-pause"] / 100 });
  const f = (x: Record<string, number>, marge = 1.002) => { const q = regle(x), a = simuler(q, true), v = q.resp === 1 ? a.moy : (a.moy + (q.resp - 1) * simuler(q, false).moy) / q.resp; return a.traj <= L * marge ? v : .01 / a.traj; };
  const { x, n } = chercher({ "s-cad": 40, "s-dec": 0, "s-pause": 0 }, f, [["s-cad", 28, 64, 1], ["s-dec", -12, 15, 1]]); // sans pause : en ajouter une ne change presque rien, voir la plage
  const ok = (k: string, a: number, b: number, pas: number) => { const o: number[] = []; for (let i = a; i <= b; i += pas) if (f({ ...x, [k]: i }, MARGE_TRAJET) >= n * .98) o.push(i); return o.length ? o : [x[k]]; };
  const c = ok("s-cad", 28, 64, 1), p = ok("s-pause", 0, 40, 5); bornes = [c[0], c[c.length - 1], p[p.length - 1] / 100]; return { valeurs: x, note: n };
}

/* ——— Variations de vitesse : P = K·v³·(1 + 1,5·a²) ——— */
const K_PAP = 28.5;
function majVariation() {
  const a = val("e-a") / 100, v = val("e-v") / 100, m = r.m.masse, p0 = K_PAP * v ** 3;
  ecrire("ev-a", "± " + nb(a * 100) + " %"); ecrire("ev-v", nb(v, 2) + " m/s"); ecrire("eo-0", nb(p0, 1) + " W"); ecrire("eo-1", nb(p0 * (1 + 1.5 * a * a), 1) + " W"); ecrire("eo-2", "+ " + nb(150 * a * a, 1) + " %"); ecrire("eo-3", nb(2 * m * a * v * v, 1) + " J"); ecrire("eo-4", nb(v * (1 - a), 2) + tr(" à ", " to ") + nb(v * (1 + a), 2) + " m/s");
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-variation")), m2 = { g: 40, d: 12, h: 16, b: 28 }, X = (s: number) => m2.g + (s / 1.5) * (w - m2.g - m2.d), Y = (x: number) => h - m2.b - (x / 2.6) * (h - m2.h - m2.b); police(g);
  for (const x of [0, 1, 2]) { g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(m2.g, Y(x)); g.lineTo(w - m2.d, Y(x)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(String(x), m2.g - 6, Y(x)); }
  g.textAlign = "center"; for (const s of [0, .5, 1]) g.fillText(nb(s, 1) + " s", X(s), h - 12); g.textAlign = "left"; g.fillText("m/s", m2.g + 6, 9);
  g.strokeStyle = "rgba(255,255,255,.5)"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(m2.g, Y(v)); g.lineTo(w - m2.d, Y(v)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = SOLEIL; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 120; i++) { const s = (i / 120) * 1.5, y = Y(v * (1 + a * Math.sin((4 * Math.PI * s) / 1.5))); i ? g.lineTo(X(s), y) : g.moveTo(X(s), y); } g.stroke();
}
["e-a", "e-v", "c-masse"].forEach((i) => $("#" + i).addEventListener("input", majVariation));

/* ——— Repères vidéo : écart = (image des pieds − image des mains) / images par seconde ——— */
function majVideo() {
  const lire = (id: string) => { const s = $<HTMLInputElement>("#" + id).value.trim(); return s === "" || !Number.isFinite(Number(s)) ? null : Number(s); }, fps = lire("vf"), suite = lire("vn"), h1 = lire("vh1");
  const ok = fps !== null && fps >= 10; for (let i = 1; i <= 4; i++) { const m = lire("vh" + i), p = lire("va" + i), e = ok && m !== null && p !== null ? (p - m) / fps! : null; ecrire("vo" + i, e === null ? "–" : (e > 0 ? "+" : e < 0 ? "−" : "") + nb(Math.abs(e), 2) + " s"); }
  const m4 = lire("vh4"), p4 = lire("va4"), e4 = ok && m4 !== null && p4 !== null ? (p4 - m4) / fps! : null, T0 = ok && suite !== null && h1 !== null && suite > h1 ? (suite - h1) / fps! : null;
  ecrire("vc", T0 ? tr("Cycle de ", "Cycle of ") + nb(T0, 2) + " s, " + nb(60 / T0, 1) + " cycles/min." : tr("Indique l'image de l'entrée des mains suivante pour obtenir ta cadence.", "Enter the frame of the next hand entry to get your stroke rate."));
  ecrire("vd", e4 === null ? tr("Remplis la ligne 4 pour juger ton deuxième battement.", "Fill in row 4 to judge your second kick.") : Math.abs(e4) <= 1.5 / fps! ? tr("Deuxième battement et sortie des mains tombent ensemble, à la précision de la vidéo.", "Second kick and hand exit happen together, within video precision.") : e4 > 0 ? tr("Les pieds finissent après la sortie des mains. Vérifie sur trois cycles, et regarde si les bras accrochent la surface : un écart isolé ne prouve rien.", "The feet finish after the hands exit. Check over three cycles, and see whether the arms catch the surface: a single gap proves nothing.") : tr("Les pieds finissent avant la sortie des mains. Vérifie sur trois cycles que le battement aide encore les bras à sortir.", "The feet finish before the hands exit. Check over three cycles that the kick still helps the arms out."));
}
$$("[data-video]").forEach((e) => e.addEventListener("input", majVideo));

/* ——— Boucle ——— */
let visible = false, avant = performance.now();
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe($("#ecrans"));
function boucle(now: number) {
  const dt = Math.min(.05, (now - avant) / 1000) * ralenti; avant = now;
  if (joue && visible) { avance += vitesse() * dt; t += dt; if (t >= T()) { t -= T(); tour++; } dessiner(); }
  requestAnimationFrame(boucle);
}
const tout = () => { maj(); majVariation(); };
jouer(joue); tout(); majVideo(); addEventListener("resize", tout); document.fonts?.ready.then(tout); requestAnimationFrame(boucle);

optimum({ leviers: ["s-cad", "s-dec", "s-pause"], autres: ["s-puis", ...REGLES.map(([k]) => "c-" + k)], refait: "#b-remise, [data-resp]", calculer: meilleure, actuel: () => ({ note: moyenne, possible: !!r.defaut || avec.traj <= trajetMax(r.m.env) * MARGE_TRAJET }), maj, perd: perdVitesse, proche,
  bon: () => tr("À ", "At ") + nb(r.P) + tr(" W : ", " W: ") + nb(r.cad) + tr(" cycles/min, ", " cycles/min, ") + tr("sans pause devant, ", "no pause in front, ") + nb(moyenne, 2) + tr(" m/s. ", " m/s. ") + tr("De ", "From ") + nb(bornes[0]) + tr(" à ", " to ") + nb(bornes[1]) + tr(" cycles/min", " cycles/min") + (bornes[2] ? tr(", ou avec une pause d'au plus ", ", or with a pause of up to ") + nb(bornes[2], 2) + " s" : "") + tr(", l'écart reste sous 2 %.", ", the difference stays under 2%.") });
