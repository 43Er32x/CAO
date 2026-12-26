/**
 * Simulateurs de la page « Le crawl » : nageur articulé (profil et face), vitesse dans le cycle, résistance de l'eau, course fréquence × amplitude.
 * Repères : x vers l'avant, y vers le haut, en mètres, épaule à l'origine. Un cycle = un coup de bras droit + un coup de bras gauche.
 * Modèle pédagogique : gestes dessinés à partir de positions clés, vitesse calculée par m·dv/dt = propulsion − K·v².
 */
import { tr, nb, val, lire, ecrire, chrono, calme, RAD, SOLEIL, preparer, courbe, mod, vers, px, fleche, eau, PEAU, choix, poser, TAU, LAGON, CORAIL, DOUX, $, $$, zone, figer, type Pt, type Vue, ecartCent, autour } from "./nage";
import * as M from "./mannequin";
import { optimum, proche, membresW, trajetMax, OBLIQUE, MARGE_TRAJET } from "./optimum";
/* ——— Morphologie et position : valeurs par défaut = nageur de référence (K = 27) ——— */
const DEFAUT = { taille: 180, masse: 75, env: 184, epaules: 40, avb: 27, main: 150, doigts: 1.05, coude: 110, roue: 42, rouh: 25, chev: 60, batt: 40, incl: 2.5, fat: 0, ent: 0 };
type Corps = typeof DEFAUT;
let corps: Corps = { ...DEFAUT };
/** Surface vue de face, en m² : tronc (masse / taille), corps incliné, pieds trop profonds. Ordres de grandeur. */
const surfaceFace = (m: Corps, defaut = "") => .075 * ((m.masse / m.taille) / (75 / 180)) + .35 * .8 * (m.taille / 100) * (m.epaules / 100) * .8 * Math.sin((m.incl + (m.fat / 100) * 5 + (defaut === "tete" ? 12.5 : 0)) * RAD) + Math.max(0, m.batt - 40) / 100 * .04 + (defaut === "genoux" ? .02 : 0);
const coefK = (m: Corps, defaut = "") => (27 * surfaceFace(m, defaut)) / surfaceFace(DEFAUT);
const chuteCoude = (m: Corps, defaut: string) => (defaut === "coude" ? 1 : (m.fat / 100) * .6);
const longBras = (m: Corps) => (m.env - m.epaules) / 200;

/* ——— Bras : positions clés du geste (0 = entrée de la main, .35 = appui pris, .72 = sortie) ——— */
const P = [0, .1, .25, .35, .45, .55, .65, .72, .8, .88, .95, 1];
const PRISE = .35, SORTIE = .72;
const bras = (hum: number[], av: number[], lh: number[], la: number[]) => ({ hum: courbe(P, hum), av: courbe(P, av), lh: courbe(P, lh), la: courbe(P, la) });
const AV = [15, 4, 10, 78, 92, 100, 135, 168, 150, 95, 32, 15];
const LA = [1, 1, 1, 1, 1, 1, 1, 1, 1, .55, .8, 1];
// Angles : 0° vers l'avant, 90° vers le fond, 180° vers les pieds, 270° vers le ciel ; lh et la : raccourcis dus à la vue de profil
const BRAS = bras([-8, 2, 6, 24, 58, 105, 150, 172, 218, 270, 318, 352], AV, [1, 1, 1, .9, .65, .55, .8, 1, 1, 1, 1, 1], LA);
const BRAS_COUDE = bras([-8, 6, 24, 50, 76, 112, 150, 172, 218, 270, 318, 352], [15, 6, 12, 32, 62, 96, 135, 168, 150, 95, 32, 15], [1, 1, 1, 1, 1, .9, .9, 1, 1, 1, 1, 1], LA);
// Écarts latéraux (vue de face), + vers l'extérieur
const LAT_COUDE = courbe(P, [.02, .02, .03, .1, .15, .16, .1, .03, .12, .2, .1, .02]);
const LAT_MAIN = courbe(P, [-.02, 0, 0, 0, -.07, -.12, -.06, .02, .08, .22, .08, -.02]);

/** Main qui quitte l'eau à la taille : le coude monte tôt, l'avant-bras pend */
const BRAS_TAILLE = bras([-8, 2, 6, 24, 58, 105, 165, 200, 236, 275, 318, 352], [15, 4, 10, 78, 92, 98, 112, 122, 118, 92, 32, 15], [1, 1, 1, .9, .65, .55, .75, .9, 1, 1, 1, 1], LA);
const etat = { T: 0, joue: !calme, vue: 1, idc: -.05, cad: 36, K: 27, vit: 1.4, temps: 6, souffle: 3, defaut: "" };

/** Temps réel du cycle → position dans le geste. Indice de coordination = part propulsive − 50 % ; retour aérien : 25 % du cycle */
function geste(tau: number, idc: number) {
  const a = .25 - idc, b = .5 + idc;
  if (tau < a) return (tau / a) * PRISE;
  if (tau < a + b) return PRISE + ((tau - a) / b) * (SORTIE - PRISE);
  return SORTIE + ((tau - a - b) / .25) * (1 - SORTIE);
}
/** Poussée d'un bras. La prise d'appui propulse déjà un peu : environ 29 % de la force des phases suivantes (Koga et al., 2020) */
const force = (tau: number, idc: number) => {
  const a = .25 - idc, u = (tau - a) / (.5 + idc), w = tau / a;
  const appui = .53 * (u < 0 ? Math.sin((Math.PI / 2) * Math.max(0, (w - .3) / .7)) ** 2 : u < .35 ? Math.cos(((Math.PI / 2) * u) / .35) ** 2 : 0);
  return appui + (u > 0 && u < 1 ? Math.sin(Math.PI * u) * (.6 + .8 * u) : 0);
};

/* ——— Vitesse dans le cycle : à vitesse moyenne égale, que coûte la coordination ? ——— */
const N = 240, PART_JAMBES: Record<number, number> = { 2: .04, 4: .07, 6: .1 };
const partJambes = (m: Corps, temps: number) => PART_JAMBES[temps] * Math.max(.4, Math.min(1.25, .4 + (.6 * (m.chev - 20)) / 40));
let cycle = { v: new Float32Array(N), varia: 0, surcout: 0, pic: 0 };
function calculer() {
  const { idc, cad, vit, temps } = etat, dt = 60 / cad / N, f = new Float32Array(N);
  let somme = 0;
  for (let i = 0; i < N; i++) { f[i] = force(i / N, idc) + force(mod(i / N + .5), idc); somme += f[i]; }
  const K = (etat.K = coefK(corps, etat.defaut)), part = partJambes(corps, temps), moyBras = somme / N;
  for (let i = 0; i < N; i++) f[i] = ((1 - part) * f[i]) / moyBras + part * (1 + Math.cos(TAU * temps * (i / N)));
  // Quand les bras repartent vers l'avant, le corps recule un peu : même calcul que sur la page du dos (3,5 % de la masse par segment)
  const xm = Float32Array.from({ length: N }, (_, i) => { const S = posture(i / N); return .035 * .7 * (S.D.co[0] + S.D.ma[0] + S.G.co[0] + S.G.ma[0]); });
  let amp = K * vit * vit, v = vit; const V = new Float32Array(N);
  for (let essai = 0; essai < 40; essai++) {
    let m = 0;
    for (let i = 0; i < N; i++) { const b = Math.max(.05, v - (xm[(i + 4) % N] - xm[(i + N - 4) % N]) / (8 * dt)); v += ((amp * f[i] - K * b * b) / corps.masse) * dt; V[i] = b; m += b; }
    m /= N; amp *= (vit / m) ** 1.5;
  }
  const moy = V.reduce((s, x) => s + x, 0) / N;
  const et = Math.sqrt(V.reduce((s, x) => s + (x - moy) ** 2, 0) / N), cube = V.reduce((s, x) => s + x ** 3, 0) / N;
  cycle = { v: V, varia: et / moy, surcout: cube / moy ** 3 - 1, pic: amp * Math.max(...f) };
}
const vitesse = (T: number) => cycle.v[Math.floor(mod(T) * N) % N];

/* ——— Posture complète à l'instant T ——— */
/** Tour de tête : > 0 à droite, < 0 à gauche */
function respiration(T: number) {
  const c = .26 + (etat.defaut === "souffle" ? .15 : 0); let r = 0; const j0 = Math.round((T - c) / .5);
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    if (mod(j + 1, etat.souffle) !== 0) continue;
    const e = (T - (c + .5 * j)) / .24;
    if (Math.abs(e) < 1) r += Math.cos((e * Math.PI) / 2) ** 2 * (mod(j, 2) === 1 ? 1 : -1);
  }
  return Math.max(-1, Math.min(1, r * 1.4));
}
function posture(T: number) {
  const { idc, temps, defaut } = etat, m = corps, fat = m.fat / 100, q = chuteCoude(m, defaut), mel = (k: "hum" | "av" | "lh" | "la", p: number) => (defaut === "taille" ? BRAS_TAILLE : BRAS)[k](p) * (1 - q) + BRAS_COUDE[k](p) * q, souffle = respiration(T);
  const ht = m.taille / 180, lb = longBras(m), avb = m.avb / 100, lm = .18 * ht, haut = Math.max(.18, lb - avb - lm);
  const onde = Math.cos(TAU * (mod(T) - .375)) * (1 - .3 * fat), roulis = (defaut === "plat" ? 9 : m.roue) * onde; // > 0 : épaule droite vers le fond
  const bassin = (defaut === "plat" ? 6 : m.rouh) * onde, pente = m.incl + fat * 5 + (defaut === "tete" ? 12.5 : 0);
  const unBras = (tau: number, cote: number) => {
    const p = geste(tau, idc), pli = 1 + ((m.coude - 110) / 70) * .8 * Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, (p - .3) / .45)))), ep: Pt = [0, -(m.epaules / 100) * .45 * Math.sin(roulis * RAD) * cote];
    const bas = defaut === "plonge" && p < .35 ? 44 * Math.abs(souffle) * Math.sin(Math.PI * Math.min(1, p / .35)) : 0, co = vers(ep, mel("hum", p) + bas, haut * Math.min(1, mel("lh", p) * pli)), po = vers(co, mel("av", p) + bas, avb * mel("la", p)), ma = vers(po, mel("av", p) + bas + (p > PRISE && p < SORTIE ? 0 : -4), lm * mel("la", p));
    const croise = ((defaut === "croise" ? -.3 : 0) + m.ent / 100) * Math.max(0, 1 - Math.min(p, 1 - p) / .33);
    const tendu = p > .3 && p < .75 ? Math.max(0, (m.coude - 110) / 70) * Math.sin((Math.PI * (p - .3)) / .45) : 0, latM = LAT_MAIN(p) + croise;
    return { p, tau, ep, co, po, ma, pousse: p > PRISE && p < SORTIE, latC: (LAT_COUDE(p) + croise * .4) * (1 - tendu) + (latM / 2) * tendu, latM };
  };
  const D = unBras(mod(T), 1), G = unBras(mod(T + .5), -1);
  const hanche = vers([0, -.02], 180 - pente, .56 * ht), amp = m.batt / 40;
  const uneJambe = (dec: number, cote: number) => {
    const f = TAU * (temps / 2) * T + dec, velo = defaut === "genoux";
    const h: Pt = [hanche[0], hanche[1] - .1 * Math.sin(bassin * RAD) * cote];
    const cuisse = 180 - pente + (velo ? -26 : -9 * amp) + (velo ? 22 : 8 * amp) * Math.sin(f);
    const ouvre = defaut === "ciseaux" ? 24 * Math.abs(souffle) * cote : 0, tibia = cuisse + ouvre * .5 + (velo ? 62 : 17) * (.5 + .5 * Math.sin(f - 1.3));
    const ge = vers(h, cuisse + ouvre, .44 * ht), ch = vers(ge, tibia, .42 * ht), pi = vers(ch, tibia + (velo ? -38 : 10 * Math.sin(f - 2.2)) - Math.max(0, 65 - m.chev) * .9, .23 * ht);
    return { h, ge, ch, pi };
  };
  return { D, G, roulis, bassin, pente, hanche, JD: uneJambe(0, 1), JG: uneJambe(Math.PI, -1), souffle };
}

/** Poussée montrée à l'écran : coupée à la taille quand la main sort trop tôt */
const pousse = (b: { p: number; tau: number }) => (etat.defaut === "taille" && b.p > .58 ? 0 : force(b.tau, etat.idc));
let avance = 0; // distance parcourue, fait défiler le bassin

function dessinerProfil() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-profil")), e = Math.min(w / 2.75, h / 1.42) / Math.max(1, corps.taille / 180, longBras(corps) / .74), v: Vue = { g, e, ox: w / 2 + .5 * e, oy: h * .37 };
  const surface = eau(v, w, h, avance), S = posture(etat.T);
  // Repères au fond du bassin : ils défilent à la vitesse instantanée
  g.fillStyle = "rgba(255,255,255,.1)"; const pas = .5 * e, dec = mod(avance * e, pas);
  for (let x = -dec; x < w; x += pas) g.fillRect(x, h - 12, pas * .5, 5);
  g.fillStyle = "rgba(190,240,255,.35)";
  for (let i = 0; i < 16; i++) { const x = mod(i * 97.3 - avance * e, w), y = v.oy + (.12 + ((i * 37) % 60) / 100) * e; g.beginPath(); g.arc(x, y, 1 + (i % 3) * .7, 0, TAU); g.fill(); }
  const unBras = (b: typeof S.D, loin: boolean) => M.bras(v, b.ep, b.co, b.ma, { po: b.po, coul: M.effort(pousse(b), loin) });
  const uneJambe = (j: typeof S.JD, loin: boolean) => M.jambe(v, j.h, j.ge, j.ch, j.pi, { coul: loin ? M.LOIN : PEAU });
  unBras(S.G, true); uneJambe(S.JG, true); uneJambe(S.JD, false);
  const haut = etat.defaut === "tete", te: Pt = haut ? [.2, .13] : [.23, .02], s = S.souffle;
  M.cou(v, [.03, .01], te); M.buste(v, [0, -.012], [S.hanche[0] * .5, S.hanche[1] * .5 - .012], S.hanche);
  M.tete(v, te, haut ? 52 : 8, { tourne: haut ? 0 : s * .85, bouche: haut ? .6 : Math.max(0, s) });
  // Bulles d'expiration, tant que le visage est dans l'eau
  if (Math.abs(s) < .3 && !haut) { g.fillStyle = "rgba(220,250,255,.65)"; for (let i = 0; i < 6; i++) { const q = mod(etat.T * 2.4 + i / 6); const [x, y] = px(v, [te[0] - .02 - q * .38, te[1] - .13 + q * .06 + Math.sin(i * 9) * .02]); g.beginPath(); g.arc(x, y, 1.5 + (i % 3), 0, TAU); g.fill(); } }
  unBras(S.D, false);
  surface();
  // Force de la main sur l'eau, vers l'arrière
  for (const b of [S.G, S.D]) { const f = pousse(b), cachee = b === S.G && b.ma[0] < .1 && b.ma[1] > -.2; if (f > .06 && !cachee) fleche(v, b.ma, [b.ma[0] - f * .24, b.ma[1]], CORAIL); }
  const d = etat.defaut;
  if (d === "tete") { zone(v, te, .17); zone(v, S.hanche, .17); }
  if (d === "coude") for (const b of [S.G, S.D]) if (b.p > .15 && b.p < .62) zone(v, b.co, .11);
  if (d === "genoux") { zone(v, S.JG.ge, .12); zone(v, S.JD.ge, .12); }
  if (d === "plat") zone(v, S.D.ep, .16);
  if (d === "souffle" && Math.abs(s) > .25) zone(v, te, .17);
  if (d === "plonge" && Math.abs(s) > .25) for (const b of [S.G, S.D]) if (b.p > .04 && b.p < .33) zone(v, b.ma, .13);
  if (d === "ciseaux" && Math.abs(s) > .3) { zone(v, S.JG.ch, .13); zone(v, S.JD.ch, .13); }
  if (d === "taille") for (const b of [S.G, S.D]) if (b.p > .58 && b.p < .8) zone(v, b.ma, .12);
  if (haut) { g.strokeStyle = CORAIL; g.setLineDash([5, 5]); g.lineWidth = 1.5; const [ax, ay] = px(v, [0, -.02]), [bx, by] = px(v, S.JD.ch); g.beginPath(); g.moveTo(ax, ay); g.lineTo(px(v, [S.JD.ch[0], 0])[0], ay); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); }
}

function dessinerFace() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-face")), e = Math.min(w / 1.45, h / 1.42) / Math.max(1, longBras(corps) / .74), v: Vue = { g, e, ox: w / 2, oy: h * .37 };
  const surface = eau(v, w, h, avance), S = posture(etat.T), r = S.roulis * RAD;
  g.strokeStyle = "rgba(255,255,255,.22)"; g.setLineDash([4, 6]); g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.strokeStyle = LAGON; g.stroke(); g.strokeStyle = "rgba(255,255,255,.3)"; for (const k of [-1, 1]) { const x = w / 2 + (k * corps.epaules * e) / 200; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.setLineDash([]); // axe du corps, et axe de chaque épaule
  // On regarde le nageur arriver : son côté droit est à gauche de l'image
  const le = corps.epaules / 200, assis = etat.defaut === "tete";
  for (const [k, j] of [[-1, S.JD], [1, S.JG]] as [number, typeof S.JD][]) M.jambe(v, [k * .08, j.h[1]], [k * .085, j.ge[1]], [k * .085, assis ? j.ch[1] : Math.min(j.ge[1], j.ch[1]) - .01], [k * .085, j.pi[1] - .02], { coul: M.LOIN, dessus: true, k: .85 });
  M.busteFace(v, [0, S.hanche[1] * .8 - .03], .175, .12, S.bassin * RAD, M.TISSU);
  M.busteFace(v, [0, -.02], le + .02, .13, r);
  const zones: [Pt, number][] = [], d = etat.defaut;
  const bras = (b: typeof S.D, k: number) => {
    const c = M.effort(pousse(b)), ep: Pt = [k * (le - .01) * Math.cos(r), (le - .01) * Math.sin(r) * k], co: Pt = [ep[0] + k * b.latC, ep[1] + b.co[1] - b.ep[1]], ma: Pt = [ep[0] + k * b.latM, ep[1] + b.ma[1] - b.ep[1]];
    if (d === "croise" && (b.p > .9 || b.p < .35)) zones.push([ma, .12]);
    if (d === "coude" && b.p > .15 && b.p < .62) zones.push([co, .11]);
    if (d === "plat") zones.push([ep, .12]);
    M.bras(v, ep, co, ma, { coul: c, paume: 1, pouce: k * (ma[1] < co[1] ? -1 : 1), k: 1 + Math.max(0, b.ma[0]) * .15 });
  };
  const loin = S.D.ma[0] < S.G.ma[0];
  loin ? bras(S.D, -1) : bras(S.G, 1);
  const te: Pt = [0, assis ? .12 : .01], s = S.souffle;
  M.teteFace(v, te, -s * .075, assis ? 1 : Math.abs(s) * .9, assis ? .6 : Math.abs(s));
  loin ? bras(S.G, 1) : bras(S.D, -1);
  surface();
  if (d === "tete" || (d === "souffle" && Math.abs(s) > .25)) zones.push([te, .17]);
  if (d === "tete" || d === "genoux") zones.push([[-.09, S.JD.ge[1]], .11], [[.09, S.JG.ge[1]], .11]);
  zones.forEach(([p, r]) => zone(v, p, r));
  g.fillStyle = "#cfe0f5"; g.font = "700 11px JetBrains Mono Variable, monospace"; g.textAlign = "left"; g.fillText(tr("Épaules ", "Shoulders ") + nb(Math.abs(S.roulis)) + "° · " + tr("bassin ", "hips ") + nb(Math.abs(S.bassin)) + "°", 10, h - 12);
}

/* Chronologie des deux bras et vitesse instantanée, sur un cycle */
function dessinerCycle() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-cycle")), g0 = 44, l = w - g0 - 10, t = mod(etat.T);
  const { idc } = etat, a = .25 - idc, b = .5 + idc;
  g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle";
  const bande = (y: number, dec: number, nom: string) => {
    g.fillStyle = "#cfe0f5"; g.textAlign = "left"; g.fillText(nom, 4, y + 8);
    for (const [d, f, c] of [[0, a, "#24548f"], [a, a + b, SOLEIL], [a + b, 1, "#39424f"]] as [number, number, string][]) for (const k of [-1, 0, 1]) {
      const x0 = Math.max(0, d - dec + k), x1 = Math.min(1, f - dec + k); if (x1 > x0) { g.fillStyle = c; g.fillRect(g0 + x0 * l, y, (x1 - x0) * l - 1, 16); }
    }
  };
  bande(6, 0, tr("Droit", "Right")); bande(28, .5, tr("Gauche", "Left"));
  const h0 = 58, h1 = h - 10, min = etat.vit * .65, max = etat.vit * 1.35, y = (x: number) => h1 - ((Math.max(min, Math.min(max, x)) - min) / (max - min)) * (h1 - h0);
  g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(g0, y(etat.vit)); g.lineTo(g0 + l, y(etat.vit)); g.stroke(); g.setLineDash([]);
  g.fillStyle = DOUX; g.fillText(nb(etat.vit, 2), 4, y(etat.vit)); g.fillText("m/s", 4, y(etat.vit) + 14);
  g.strokeStyle = LAGON; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i < N; i++) { const X = g0 + (i / N) * l; i ? g.lineTo(X, y(cycle.v[i])) : g.moveTo(X, y(cycle.v[i])); } g.stroke();
  g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(g0 + t * l, 2); g.lineTo(g0 + t * l, h1); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(g0 + t * l, y(vitesse(etat.T)), 4.5, 0, TAU); g.fill();
}

const NOMS = [tr("Entrée et allonge", "Entry and reach"), tr("Prise d'appui", "Catch"), tr("Traction", "Pull"), tr("Poussée", "Push"), tr("Retour aérien", "Recovery")];
const phase = (p: number) => (p < .25 ? 0 : p < PRISE ? 1 : p < .55 ? 2 : p < SORTIE ? 3 : 4);
const curseur = $<HTMLInputElement>("#s-instant");
function dessinerLabo() {
  dessinerProfil(); dessinerFace(); dessinerCycle();
  const p = phase(geste(mod(etat.T), etat.idc));
  ecrire("o-phase", NOMS[p]); ecrire("o-vinst", nb(vitesse(etat.T), 2) + " m/s");
  $$("[data-phase]").forEach((e) => e.classList.toggle("actif", Number(e.dataset.phase) === p));
  if (document.activeElement !== curseur || etat.joue) curseur.value = String(Math.round(mod(etat.T) * 1000));
}
function majLabo() {
  etat.idc = val("s-idc") / 100; etat.cad = val("s-cad"); etat.vit = val("s-vit") / 100;
  calculer();
  const i = val("s-idc");
  ecrire("v-idc", (i > 0 ? "+" : i < 0 ? "−" : "") + Math.abs(i) + " %"); ecrire("v-cad", nb(etat.cad) + tr(" cycles/min", " cycles/min")); ecrire("v-vit", nb(etat.vit, 2) + " m/s");
  ecrire("o-coord", i <= -2 ? tr("Rattrapé", "Catch-up") : i >= 2 ? tr("Superposition", "Superposition") : tr("Opposition", "Opposition"));
  ecrire("o-amp", nb((etat.vit * 60) / etat.cad, 2) + " m"); ecrire("o-varia", "− " + nb((1 - Math.min(...cycle.v) / etat.vit) * 100) + tr(" à + ", " to + ") + nb((Math.max(...cycle.v) / etat.vit - 1) * 100) + " %"); ecrire("o-surcout", "+ " + nb(cycle.surcout * 100, 1) + " %"); ecrire("o-pic", nb(cycle.pic) + " N");
  const moteur = Math.abs(i) < 1 ? "" : nb((Math.abs(i) / 100) * (60 / etat.cad), 2) + tr(" s à chaque relais, soit ", " s at each handover, or ") + nb((Math.abs(i) / 100) * 2 * (60 / etat.cad), 2) + " s";
  ecrire("o-mort", i < 0 ? tr("Temps mort entre deux tractions : ", "Gap between two pulls: ") + moteur + tr(" par cycle", " per cycle") : i > 0 ? tr("Les deux bras poussent ensemble : ", "Both arms push together for: ") + moteur + tr(" par cycle", " per cycle") : tr("Un bras prend le relais de l'autre, sans trou.", "One arm takes over from the other, no gap."));
  majCorps(); dessinerLabo();
}

/* ——— Mon corps : résistance, appui, puissance ——— */
const REGLES: [keyof Corps, string, number][] = [["taille", " cm", 0], ["masse", " kg", 0], ["env", " cm", 0], ["epaules", " cm", 0], ["avb", " cm", 0], ["main", " cm²", 0], ["coude", "°", 0], ["roue", "°", 0], ["rouh", "°", 0], ["chev", "°", 0], ["batt", " cm", 0], ["incl", "°", 1], ["fat", " %", 0], ["ent", " cm", 0]];
/** Bilan à la vitesse v. L'appui est traité comme une pale : F = ½·ρ·Cd·S·u², u = recul de la main dans l'eau ; rendement = v / (v + u) */
function bilan(m: Corps, v: number, idc: number, temps: number, defaut: string) {
  const K = coefK(m, defaut), F = K * v * v, parBras = (F * (1 - partJambes(m, temps))) / (2 * (.5 + idc));
  const S = ((m.main / 1e4) * m.doigts + (m.avb / 100) * .075 * .5) * (1 - .35 * chuteCoude(m, defaut)); // l'avant-bras compte pour moitié : il recule moins vite que la main
  const u = Math.sqrt((2 * parBras) / (1000 * 1.54 * S)), rend = v / (v + u); // Cd 1,1 en régime établi, + 40 % en accélération
  const a = Math.max(.18, longBras(m) - m.avb / 100 - .001 * m.taille), b = m.avb / 100 + .0005 * m.taille;
  return { K, F, u, rend, P: (F * v) / rend, moment: parBras * Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(m.coude * RAD)) };
}
type Reglage = { m: Corps; v: number; idc: number; temps: number; defaut: string };
const actuel = (): Reglage => ({ m: { ...corps }, v: etat.vit, idc: etat.idc, temps: etat.temps, defaut: etat.defaut });
const deReglage = (r: Reglage, v = r.v) => bilan(r.m, v, r.idc, r.temps, r.defaut);
let repere: Reglage | null = null;
function majCorps() {
  for (const [k, unite, d] of REGLES) ecrire("cv-" + k, nb(corps[k], d) + unite);
  const x = deReglage(actuel()), amp = (etat.vit * 60) / etat.cad;
  ecrire("co-k", nb(x.K, 1)); ecrire("co-f", nb(x.F) + " N"); ecrire("co-r", nb(x.rend * 100) + " %"); ecrire("co-p", nb(x.P) + " W"); ecrire("co-m", nb(x.moment) + " N·m"); ecrire("co-a", nb(amp / (corps.env / 100), 2) + " ×");
  // À puissance égale, quelle vitesse ? (recherche par dichotomie)
  const base: Reglage = repere ?? { m: { ...DEFAUT }, v: etat.vit, idc: etat.idc, temps: etat.temps, defaut: "" }, cible = deReglage(base).P;
  let bas = .3, haut = 4; for (let i = 0; i < 40; i++) { const v = (bas + haut) / 2; deReglage(actuel(), v).P < cible ? (bas = v) : (haut = v); }
  const gain = 100 / base.v - 100 / bas, qui = repere ? tr("ton repère", "your saved setting") : tr("le nageur de référence", "the reference swimmer");
  ecrire("co-verdict", ecartCent(gain, qui));
}
const lireCorps = () => { for (const [k] of REGLES) corps[k] = val("c-" + k); majLabo(); };
REGLES.forEach(([k]) => $("#c-" + k).addEventListener("input", lireCorps));
$("#b-repere").addEventListener("click", () => { repere = actuel(); majCorps(); });
$("#b-remise").addEventListener("click", () => { repere = null; for (const [k] of REGLES) $<HTMLInputElement>("#c-" + k).value = String(DEFAUT[k]); $("[data-doigts='1.05']").click(); lireCorps(); });
const bJoue = $<HTMLButtonElement>("#b-joue");
function jouer(oui: boolean) { etat.joue = oui; bJoue.textContent = oui ? tr("⏸ Pause", "⏸ Pause") : tr("▶ Lecture", "▶ Play"); bJoue.setAttribute("aria-pressed", String(oui)); }
bJoue.addEventListener("click", () => jouer(!etat.joue));
curseur.addEventListener("input", () => { jouer(false); etat.T = Math.floor(etat.T) + Number(curseur.value) / 1000.001; dessinerLabo(); });
["s-idc", "s-cad", "s-vit"].forEach((i) => $("#" + i).addEventListener("input", majLabo));
choix("ralenti", (v) => { etat.vue = Number(v); });
choix("temps", (v) => { etat.temps = Number(v); majLabo(); });
choix("doigts", (v) => { corps.doigts = Number(v); majLabo(); });
choix("souffle", (v) => { etat.souffle = Number(v); dessinerLabo(); });
choix("defaut", (v) => { etat.defaut = v; $$("[data-fiche]").forEach((f) => (f.hidden = f.dataset.fiche !== v)); majLabo(); });
// Exemples d'allures : vitesse (cm/s), fréquence, coordination, battements, respiration
$$<HTMLButtonElement>("[data-allure]").forEach((b) => b.addEventListener("click", () => {
  const [v, c, i, t, s] = b.dataset.allure!.split(",");
  $<HTMLInputElement>("#s-vit").value = v; $<HTMLInputElement>("#s-cad").value = c; $<HTMLInputElement>("#s-idc").value = i;
  $("[data-temps='" + t + "']").click(); $("[data-souffle='" + s + "']").click(); majLabo();
}));
const allerLabo = () => $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
// Une carte de phase fige le nageur au milieu de cette phase
const MILIEU = [.12, .31, .47, .64, .87];
$$<HTMLButtonElement>("[data-voir-phase]").forEach((b) => b.addEventListener("click", () => {
  const p = MILIEU[Number(b.dataset.voirPhase)]; let t = 0; while (t < .999 && geste(t, etat.idc) < p) t += .002;
  jouer(false); etat.T = Math.floor(etat.T) + t; dessinerLabo(); allerLabo();
}));

/* ——— Résistance de l'eau ——— */
function majEau() {
  const v = val("r-vit") / 100, k = val("r-k"), r = val("r-rend") / 100, F = k * v * v, utile = F * v, tot = utile / r;
  ecrire("rv-vit", nb(v, 2) + " m/s"); ecrire("rv-k", nb(k)); ecrire("rv-rend", nb(r * 100) + " %");
  ecrire("ro-100", chrono(100 / v)); ecrire("ro-f", nb(F) + " N"); ecrire("ro-kg", tr("comme porter ", "like holding up ") + nb(F / 9.81, 1) + " kg");
  ecrire("ro-p", nb(tot) + " W"); ecrire("ro-perdu", nb(tot - utile) + tr(" W partent dans les remous", " W lost to swirling water"));
  const v2 = 100 / (100 / v - 1); ecrire("ro-gain", "+ " + nb(((v2 / v) ** 3 - 1) * 100, 1) + " %");
  const k2 = k * (v / v2) ** 3; ecrire("ro-gaink", "− " + nb((1 - k2 / k) * 100, 1) + " %");
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-eau")), m = { g: 46, d: 12, h: 14, b: 30 }, VM = 2.3, PM = Math.max(400, Math.ceil((k * VM ** 3) / r / 200) * 200);
  const X = (x: number) => m.g + ((x - .6) / (VM - .6)) * (w - m.g - m.d), Y = (p: number) => h - m.b - (p / PM) * (h - m.h - m.b);
  g.font = "11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle"; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const p = (PM * i) / 4; g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(m.g, Y(p)); g.lineTo(w - m.d, Y(p)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(nb(p), m.g - 6, Y(p)); }
  g.textAlign = "center"; for (const x of [.8, 1.2, 1.6, 2]) g.fillText(nb(x, 1), X(x), h - 14);
  g.textAlign = "right"; g.fillText("m/s", w - m.d, h - 14); g.textAlign = "left"; g.fillText("watts", m.g + 6, m.h);
  const trace = (f: (x: number) => number, c: string) => { g.beginPath(); for (let x = .6; x <= VM + .001; x += .02) x > .6 ? g.lineTo(X(x), Y(f(x))) : g.moveTo(X(x), Y(f(x))); g.strokeStyle = c; g.lineWidth = 2.5; g.stroke(); };
  trace((x) => k * x ** 3, LAGON); trace((x) => (k * x ** 3) / r, SOLEIL);
  g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(v), h - m.b); g.lineTo(X(v), Y(tot)); g.stroke(); g.setLineDash([]);
  for (const [p, c] of [[utile, LAGON], [tot, SOLEIL]] as [number, string][]) { g.fillStyle = c; g.beginPath(); g.arc(X(v), Y(p), 6, 0, TAU); g.fill(); }
}
["r-vit", "r-k", "r-rend"].forEach((i) => $("#" + i).addEventListener("input", majEau));
/* Résistance en plus ou en moins : ce que cela change à vitesse égale, puis à puissance égale (vitesse × (K / K')^(1/3)) */
function majResistance() {
  const v = val("r-vit") / 100, k = val("r-k"), d = val("r-d") / 100, m = val("c-masse"), k2 = k * (1 + d), v2 = v / Math.cbrt(1 + d), e = 100 / v2 - 100 / v, s = (x: number) => (x > 0 ? "+ " : x < 0 ? "− " : "") + nb(Math.abs(x) * 100) + " %";
  ecrire("rv-d", s(d)); ecrire("rd-f", nb(k * v * v, 1) + " N → " + nb(k2 * v * v, 1) + " N"); ecrire("rd-p", nb(k * v ** 3, 1) + " W → " + nb(k2 * v ** 3, 1) + " W"); ecrire("rd-m", nb((k2 * v ** 3) / m, 2) + " W/kg"); ecrire("rd-v", nb(v, 2) + " → " + nb(v2, 2) + " m/s"); ecrire("rd-t", autour(100 / v) + " → " + autour(100 / v2));
  ecrire("rd-verdict", Math.abs(e) < .05 ? tr("Bouge le curseur pour voir ce que coûte une position moins bonne.", "Move the slider to see what a worse position costs.") : Math.abs(e) < .5 ? tr("À puissance égale, moins d'une seconde d'écart aux 100 m.", "At equal power, less than a second apart over 100 m.") : tr("À puissance égale, environ ", "At equal power, about ") + nb(Math.abs(e)) + (e > 0 ? tr(" s de plus aux 100 m.", " s slower over 100 m.") : tr(" s de moins aux 100 m.", " s faster over 100 m.")));
}
["r-vit", "r-k", "r-d", "c-masse"].forEach((i) => $("#" + i).addEventListener("input", majResistance));
$$<HTMLButtonElement>("[data-voir-temps]").forEach((b) => b.addEventListener("click", () => { $("[data-temps='" + b.dataset.voirTemps + "']").click(); jouer(true); allerLabo(); }));

/* ——— Course : fréquence × amplitude ——— */
const course = { dist: 100, t: 0, joue: false };
const nageur = (n: number) => { const f = val("f" + n), a = val("a" + n) / 100, v = (f * a) / 60; return { f, a, v, temps: course.dist / v }; };
function majCourse() {
  const n = [nageur(1), nageur(2)];
  n.forEach((x, i) => {
    const k = i + 1, t25 = 25 / x.v, coups = (25 / x.a) * 2;
    ecrire("vf" + k, nb(x.f) + " cycles/min"); ecrire("va" + k, nb(x.a, 2) + tr(" m par cycle", " m per cycle"));
    ecrire("t" + k, chrono(x.temps)); ecrire("d" + k, nb(x.v, 2) + tr(" m/s · ", " m/s · ") + nb(coups) + tr(" coups de bras aux 25 m · SWOLF ", " strokes per 25 m · SWOLF ") + nb(t25 + coups));
  });
  const [a, b] = n, e = Math.abs(a.temps - b.temps), prem = a.temps < b.temps ? 1 : 2;
  ecrire("ecart", e < .005 ? tr("Égalité parfaite : deux façons de nager, un seul chrono.", "Dead heat: two ways to swim, one time.") : tr("Couloir ", "Lane ") + prem + tr(" devant de ", " ahead by ") + nb(e, 2) + " s.");
  const v2 = course.dist / (a.temps - 1); // 1 s de mieux pour le couloir 1
  ecrire("gagner", tr("Pour gagner 1 s, le couloir 1 doit tourner ", "To gain 1 s, lane 1 must turn over ") + nb(((v2 / a.v) - 1) * a.f, 1) + tr(" cycles/min plus vite, ou avancer de ", " cycles/min faster, or travel ") + nb(((v2 / a.v) - 1) * a.a * 100, 1) + tr(" cm de plus par cycle.", " cm further per cycle."));
  dessinerCourse();
}
function dessinerCourse() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-course")), m = 14, L = w - 2 * m, hc = h / 2, bassin = 25;
  g.fillStyle = "#0a3b7c"; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.07)"; for (let i = 0; i < 2; i++) g.fillRect(m, hc * i + hc / 2 - 3, L, 6);
  for (let x = 0; x < w; x += 12) { g.fillStyle = (x / 12) % 2 ? "#fff" : CORAIL; g.fillRect(x, hc - 2, 11, 4); }
  [1, 2].forEach((k) => {
    const n = nageur(k), d = Math.min(course.dist, n.v * course.t), lg = Math.floor(d / bassin), fini = d >= course.dist;
    const sens = (fini ? course.dist / bassin - 1 : lg) % 2 ? -1 : 1, q = fini ? 1 : (d - lg * bassin) / bassin, l = Math.max(22, L * .075);
    const x = m + (sens > 0 ? q : 1 - q) * L, y = hc * (k - .5), c = k === 1 ? SOLEIL : LAGON, ph = (d / n.a) * TAU;
    g.lineCap = "round"; g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.moveTo(x - sens * l, y); g.lineTo(x - sens * 9, y); g.stroke();
    g.lineWidth = 3; // vue du dessus : un bras devant, l'autre derrière
    for (const s of [1, -1]) { const cx = x - sens * 12; g.beginPath(); g.moveTo(cx, y + s * 4); g.lineTo(cx + sens * Math.cos(ph + (s > 0 ? 0 : Math.PI)) * 15, y + s * 8); g.stroke(); }
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x - sens * 4, y, 4.5, 0, TAU); g.fill();
    g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "top"; g.textAlign = "left"; g.fillStyle = "#fff"; g.fillText(k + " · " + nb(d) + " m" + (fini ? " · " + chrono(n.temps) : ""), m, hc * (k - 1) + 8);
  });
}
["f1", "a1", "f2", "a2"].forEach((i) => $("#" + i).addEventListener("input", () => { course.t = 0; course.joue = false; majCourse(); }));
choix("distance", (v) => { course.dist = Number(v); course.t = 0; course.joue = false; majCourse(); });
$("#b-course").addEventListener("click", () => { course.t = 0; course.joue = true; if (calme) { course.t = 1e6; course.joue = false; dessinerCourse(); } });

/* Mes chiffres : temps et coups de bras sur 25 m → amplitude, fréquence, SWOLF */
function mesures() {
  const t = val("m-temps"), c = val("m-coups"), k = val("m-coulee"), tc = lire("m-tc"), trois = lire("m-trois");
  if (!(t >= 8 && t <= 120 && c >= 4 && c <= 80 && k >= 0 && k <= 15) || (tc !== null && !(tc >= 0 && tc < t - 3)) || (trois !== null && !(trois >= 2 && trois <= 12))) return null;
  // Cadence : 3 cycles chronométrés, sinon temps nagé en surface ; sans l'un ni l'autre, on ne la connaît pas
  const f = trois ? 180 / trois : tc !== null && (tc > 0 || k === 0) ? ((c / 2) * 60) / (t - tc) : null;
  return { a: (25 - k) / (c / 2), v: 25 / t, f, swolf: t + c };
}
function majMesures() {
  const m = mesures(); ecrire("mo", m ? tr("Environ ", "About ") + nb(m.a, 2) + tr(" m par cycle, ", " m per cycle, ") + (m.f ? nb(m.f, 1) + " cycles/min, " : tr("cadence inconnue sans la durée de la coulée, ", "stroke rate unknown without the underwater time, ")) + nb(m.v, 2) + tr(" m/s coulée comprise, SWOLF ", " m/s including the underwater phase, SWOLF ") + nb(m.swolf) + "." : tr("Vérifie les trois valeurs : elles semblent hors limites.", "Check the three values: they look out of range."));
  $<HTMLButtonElement>("#b-mesures").disabled = !m?.f;
}
["m-temps", "m-coups", "m-coulee", "m-tc", "m-trois"].forEach((i) => $("#" + i).addEventListener("input", majMesures));
$("#b-mesures").addEventListener("click", () => { const m = mesures(); if (!m?.f) return; poser("f1", m.f); poser("a1", m.a * 100); course.t = 0; course.joue = false; majCourse(); $("#c-course").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "center" }); });

/* Instant où chaque défaut se voit le mieux : position du bras droit, ou moment d'une inspiration */
const DROIT: Record<string, number> = { coude: .4, croise: .03, taille: .66, plat: .85, tete: .4, genoux: .4, souffle: -1, plonge: -1, ciseaux: -1 };
figer(DROIT, (p) => {
  jouer(false); if (p < 0) { let m = 0; for (let i = 0; i < 480; i++) { const x = (i / 160), s = Math.abs(respiration(x)); if (s > m + .001) { m = s; etat.T = x; } } } else { let i = 0; while (i < 799 && geste(i / 800, etat.idc) < p) i++; etat.T = i / 800; }
  dessinerLabo();
});

/* ——— Boucle : seules les toiles visibles sont redessinées ——— */
const vus = new Set<Element>();
const obs = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target))));
obs.observe($("#ecrans")); obs.observe($("#c-course"));
let avant = performance.now();
function boucle(now: number) {
  const dt = Math.min(.05, (now - avant) / 1000); avant = now;
  if (etat.joue && vus.has($("#ecrans"))) { const d = dt * etat.vue; etat.T += (d * etat.cad) / 60; avance += vitesse(etat.T) * d; dessinerLabo(); }
  if (course.joue && vus.has($("#c-course"))) {
    const fin = Math.max(nageur(1).temps, nageur(2).temps); course.t += dt * Math.max(1, fin / 14); // la course tient en 14 s environ
    if (course.t >= fin) { course.t = fin + 1; course.joue = false; } dessinerCourse();
  }
  requestAnimationFrame(boucle);
}
const tout = () => { majLabo(); majEau(); majResistance(); majCourse(); majMesures(); };
jouer(etat.joue); tout(); addEventListener("resize", tout); document.fonts?.ready.then(tout);
requestAnimationFrame(boucle);

/* ——— Réglage de référence : à vitesse égale, la dépense la plus basse (poussée, à-coups et mouvements des membres) ———
 * Allonger la poussée (bras qui se recouvrent) réduit le dérapage, mais demande de tourner plus vite, donc de dépenser plus pour bouger les bras. Le minimum est très plat :
 * parmi les coordinations à moins de 3 % du minimum, on garde la plus proche des mesures (Chollet 2000 : −7,6 % à l'allure du 800 m ; Seifert 2004 : −8,4 % puis +0,9 % au-delà de 1,8 m/s). */
const PROCHE = 1.03;
const trajet = (idc: number, cad: number, u: number) => (.5 + idc) * (60 / cad) * (etat.vit + OBLIQUE * u);
const depense = (idc: number, cad: number, temps: number, defaut: string) => { const x = bilan(corps, etat.vit, idc, temps, defaut); return { u: x.u, avec: (s: number) => x.P * (1 + s) + membresW(cad, temps) }; };
let bornes = [0, 0];
function meilleure() {
  const garde = { ...etat }, cas: { i: number; cad: number; P: number }[] = [];
  for (let i = -20; i <= 8; i++) {
    const d = depense(i / 100, 36, etat.temps, ""), cad = Math.max(20, Math.ceil((36 * trajet(i / 100, 36, d.u)) / trajetMax(corps.env))); // cadence la plus lente que permet le bras
    if (cad > 65) continue;
    Object.assign(etat, { idc: i / 100, cad, defaut: "" }); calculer(); cas.push({ i, cad, P: depense(i / 100, cad, etat.temps, "").avec(cycle.surcout) });
  }
  Object.assign(etat, garde); calculer(); if (!cas.length) return { valeurs: {}, note: 1e-9 };
  const P = Math.min(...cas.map((x) => x.P)), ok = cas.filter((x) => x.P <= P * PROCHE), but = etat.vit < 1.8 ? -8 : 1; bornes = [ok[0].i, ok[ok.length - 1].i];
  const m = ok.reduce((a, b) => (Math.abs(b.i - but) < Math.abs(a.i - but) ? b : a));
  return { valeurs: { "s-idc": m.i, "s-cad": m.cad }, note: 1 / m.P };
}
const indice = (i: number) => (i < 0 ? "−" : i > 0 ? "+" : "") + nb(Math.abs(i));
optimum({ leviers: ["s-idc", "s-cad"], autres: ["s-vit", ...REGLES.map(([k]) => "c-" + k)], quitte: "[data-allure]", refait: "#b-remise, [data-doigts], [data-temps]", calculer: meilleure, maj: majLabo, proche,
  actuel: () => { const d = depense(etat.idc, etat.cad, etat.temps, etat.defaut); return { note: 1 / d.avec(cycle.surcout), possible: !!etat.defaut || trajet(etat.idc, etat.cad, d.u) <= trajetMax(corps.env) * MARGE_TRAJET }; },
  bon: () => tr("À ", "At ") + nb(etat.vit, 2) + tr(" m/s : ", " m/s: ") + nb(etat.cad) + tr(" cycles/min, coordination ", " cycles/min, coordination ") + indice(Math.round(etat.idc * 100)) + tr(" %. Avec une coordination de ", "%. With coordination from ") + indice(bornes[0]) + tr(" à ", " to ") + indice(bornes[1]) + tr(" % et la cadence qui va avec, l'écart de puissance reste sous 3 %.", "% and the stroke rate that goes with it, the difference in power stays under 3%.") + (etat.vit >= 1.8 ? tr(" À cette vitesse, les nageurs d'élite mesurés n'ont presque plus de temps mort : le modèle ne le reproduit pas.", " At this speed, the elite swimmers measured have almost no gap left: the model does not reproduce this.") : ""),
  perd: (p) => { const x = 1 / (1 - p) - 1; return x < PROCHE - 1 ? tr("Moins de 3 % de puissance d'écart avec le réglage de référence : trop peu pour que le modèle tranche.", "Less than 3% difference in power from the reference setting: too little for the model to decide.") : tr("Ce réglage demande environ ", "This setting takes about ") + nb(x * 100) + tr(" % de puissance de plus que le réglage de référence, à la même vitesse.", "% more power than the reference setting, at the same speed."); } });
