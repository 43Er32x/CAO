/**
 * Simulateur de la page « Les virages » : culbute de crawl, culbute de dos, virages à deux mains de papillon et de brasse, de profil.
 * Le mur est à x = 0, le nageur arrive de la gauche. Angles en degrés, 0 vers le mur, 90 vers le haut. Pendant l'appui, les pieds restent fixés au mur.
 * Les gestes sont des positions clés dessinées à la main, pas des mesures.
 */
import { $, $$, tr, nb, ecrire, lire, val, calme, RAD, SOLEIL, LAGON, ORANGE, preparer, courbe, px, fleche, eau, choix, zone, figer, type Pt, type Vue } from "./nage";
import { silhouette, LONG } from "./corps";
import { optimum } from "./optimum";

/** t, bassin x, bassin y, tronc, tête (par rapport au tronc), cuisse, jambe, pied, bras 1, pli 1, bras 2, pli 2, ventre (1 devant, −1 retourné) */
const vers = (o: Pt, deg: number, l: number): Pt => [o[0] + Math.cos(deg * RAD) * l, o[1] + Math.sin(deg * RAD) * l];
type Cle = number[];
type Geste = { cles: Cle[]; appui: [number, number]; pieds: number; etapes: number[] };
const CULBUTE: Cle[] = [
  [.72, -1.42, -.13, -10, -12, 180, 174, 178, -178, 0, -178, 0, 1], [.92, -1.12, -.13, -68, -30, 158, 95, 95, -186, 24, -186, 24, 1], [1.12, -.84, -.24, -132, -28, 98, 12, 40, -190, 34, -190, 34, 1],
  [1.32, NaN, NaN, -170, -10, 50, -36, 88, -184, 20, -184, 20, 1], [1.46, NaN, NaN, -177, -3, 44, -30, 88, -181, 4, -181, 4, 1], [1.62, NaN, NaN, -180, 0, 3, -3, 40, -180, 0, -180, 0, 1],
];
/** Au départ du mur, le papillonneur est déjà sur le ventre ; le brasseur peut finir de se retourner pendant la glisse */
const papillon = (G: Geste): Geste => ({ ...G, cles: G.cles.map((c) => (c[0] === 1.6 ? [...c.slice(0, 12), .1] : c[0] === 1.8 ? [...c.slice(0, 12), -.8] : c)) });
const GESTES: Record<string, Geste> = {
  crawl: { appui: [1.32, 1.62], pieds: -.4, etapes: [0, .72, 1.22, 1.62, 1.95, 2.7], cles: [[0, -2.55, -.12, 0, 0, 180, 180, 180, 0, 0, -180, 0, 1], [.4, -1.93, -.12, 0, 0, 180, 176, 180, -80, -25, -180, 0, 1], ...CULBUTE, [1.95, -1.72, -.55, -180, 0, 0, 0, 0, -180, 0, -180, 0, .2], [2.3, -2.45, -.55, -180, 0, 0, 0, 0, -180, 0, -180, 0, -1], [2.7, -3.2, -.48, -180, 0, 4, -4, -4, -180, 0, -180, 0, -1]] },
  dos: { appui: [1.32, 1.62], pieds: -.42, etapes: [0, .42, 1.22, 1.62, 1.95, 2.7], cles: [[0, -2.55, -.13, 0, 0, 180, 180, 180, 90, 0, -180, 0, -1], [.22, -2.2, -.13, 0, 0, 180, 178, 180, 40, 0, -180, 0, -.2], [.42, -1.9, -.13, 0, 0, 180, 178, 180, -20, -15, -180, 0, 1], ...CULBUTE, [1.95, -1.72, -.58, -180, 0, 0, 0, 0, -180, 0, -180, 0, 1], [2.3, -2.45, -.58, -180, 0, -4, 4, 4, -180, 0, -180, 0, 1], [2.7, -3.2, -.5, -180, 0, 4, -4, -4, -180, 0, -180, 0, 1]] },
  brasse: { appui: [1.42, 1.8], pieds: -.5, etapes: [0, .5, .72, 1.42, 1.8, 2.9], cles: [[0, -1.95, -.16, 0, 0, 180, 180, 180, 0, 0, 0, 0, 1], [.5, -1.25, -.16, 4, 0, 180, 178, 180, 0, 0, 0, 0, 1], [.72, -1.05, -.26, 22, 0, 205, 120, 130, -30, -30, 4, 0, 1], [1, -.8, -.42, 62, 0, 285, 190, 200, -110, -30, 14, 0, 1], [1.24, -.64, -.46, 104, 0, 352, 268, 330, -165, -20, 75, 40, 1], [1.42, NaN, NaN, 142, 5, 395, 322, 445, -180, 0, 128, 60, 1], [1.6, NaN, NaN, 168, 3, 392, 328, 445, -180, 0, 166, 24, .8], [1.8, NaN, NaN, 180, 0, 362, 358, 400, -180, 0, 180, 0, .3], [2.15, -1.78, -.62, 180, 0, 360, 360, 360, -180, 0, 180, 0, -1], [2.9, -3.2, -.56, 180, 0, 360, 360, 360, -180, 0, 180, 0, -1]] },
};
GESTES.papillon = papillon(GESTES.brasse);
const aMains = () => genre === "papillon" || genre === "brasse";
/** Culbute de dos avec une glisse sur le ventre avant de tourner : départ plus loin du mur, puis une demi-seconde d'attente, bras aux hanches */
const PAUSE = .55;
const geste = (): Geste => {
  const G = GESTES[genre]; if (defaut !== "attente" || genre !== "dos") return G;
  const [a, b, c, ...suite] = G.cles, tard = (k: Cle) => [k[0] + PAUSE, ...k.slice(1)], plus = (k: Cle) => [k[0], k[1] - .55, ...k.slice(2)], pose = [c[0] + PAUSE, c[1], c[2], ...c.slice(3)]; pose[8] = -176; pose[9] = 0;
  return { ...G, appui: [G.appui[0] + PAUSE, G.appui[1] + PAUSE], etapes: G.etapes.map((e, i) => (i > 1 ? e + PAUSE : e)), cles: [plus(a), plus(b), plus(c), pose, ...suite.map(tard)] };
};
/* ——— Poussée au mur : quel angle de genou fait gagner le plus de temps ? ———
 * Force F = couple / bras de levier du genou, plafonnée ; le couple est maximal vers 115° et baisse quand le genou se ferme (hypothèse sur la forme). Valeurs réglées pour retrouver les écarts mesurés par David et al. (2022) :
 * environ 0,55 s perdue trop près du mur et 0,33 s trop loin, sur 5 m aller-retour. Puis glisse à K = 17.
 * Temps compté de l'arrivée des hanches à une longueur de jambe du mur jusqu'à leur passage à 4 m. */
const COUPLE = 260, FMAX = 1400, MASSE = 75, EAU = 1.3, ARRIVEE = 1.4, K_COULEE = 17, K_NAGE = 30;
function pousser(angle: number) {
  const s = (LONG.cuisse + LONG.jambe) / 2, dt = .002, x0 = 2 * s * Math.sin((angle * RAD) / 2); let x = x0, v = 0, t = 0;
  while (x < 4 && t < 9) {
    const k = Math.min(.999, x / (2 * s)), flex = 180 - 2 * Math.asin(k) / RAD, mur = x < 2 * s * .99;
    const F = mur ? Math.min(FMAX, (COUPLE * Math.exp(-(((flex - 65) / 45) ** 2))) / (s * Math.sqrt(1 - k * k))) : 0;
    // Une fois parti, le nageur trop lent se remet à nager à sa vitesse d'arrivée
    v += ((F + (!mur && v < ARRIVEE ? K_NAGE * (ARRIVEE ** 2 - v * v) + K_COULEE * v * v : 0) - K_COULEE * v * v) / (MASSE * (mur ? EAU : 1))) * dt; x += v * dt; t += dt;
    if (mur && t > 2) break;
  }
  return t + (2 * s - x0) / ARRIVEE;
}
const ANGLES = Array.from({ length: 23 }, (_, i) => 40 + i * 5), TEMPS = ANGLES.map((a) => pousser(a));
let genou = 95;
let genre = "crawl", defaut = "", T = 0, joue = !calme, ralenti = .5, f: ((t: number) => number)[] = [];
const pieds = () => GESTES[genre].pieds;
const jambes = (cu: number, ja: number): Pt => [LONG.cuisse * Math.cos(cu * RAD) + LONG.jambe * Math.cos(ja * RAD), LONG.cuisse * Math.sin(cu * RAD) + LONG.jambe * Math.sin(ja * RAD)];
const auMur = (cu: number, ja: number): Pt => { const l = jambes(cu, ja); return [-.05 - l[0], pieds() - l[1]]; };
function preparerGeste() {
  const G = geste(), [a, b] = G.appui, tour = aMains() ? 360 : 0;
  const cles = G.cles.map((k) => {
    const c = [...k], t = c[0], appui = t >= a && t < b;
    // Angle du genou choisi, au contact puis pendant la poussée
    if (appui) { const plie = 180 - (c[5] - tour - (c[6] - tour)), vise = t === a ? genou : (genou + 180) / 2 - 25, fl = 180 - Math.max(vise, t === a ? 0 : genou); if (plie > 0) { c[5] = tour + fl * .57; c[6] = tour - fl * .43; } }
    if (defaut === "loin" && appui) { c[5] = tour + 20; c[6] = tour - 15; }
    if (defaut === "pres" && appui) { c[5] = tour + 74; c[6] = tour - 56; }
    if (defaut === "regard" && t <= (aMains() ? .5 : .72)) c[4] = 42;
    if (defaut === "toucher" && t <= .5) { c[10] = -48; c[11] = -20; }
    if (defaut === "sortie" && t >= a) c[12] = genre === "dos" ? (t < b ? .2 : -1) : .15;
    if (defaut === "bras" && t >= b - .02) { c[8] += 24; c[9] = 18; c[10] -= 24; c[11] = -18; }
    if (Number.isNaN(c[1])) { const m = auMur(c[5], c[6]); c[1] = m[0]; c[2] = m[1]; }
    return c;
  });
  const bord = (p: Cle, r: Cle, t: number) => p.map((x, i) => (i ? x + ((x - r[i]) / (p[0] - r[0])) * (t - p[0]) : t)), n = cles.length, tous = [bord(cles[0], cles[1], cles[0][0] - .3), ...cles, bord(cles[n - 1], cles[n - 2], cles[n - 1][0] + .3)], ts = tous.map((c) => c[0]);
  f = Array.from({ length: 12 }, (_, i) => courbe(ts, tous.map((c) => c[i + 1])));
}
function pose(t: number) {
  const [x, y, tronc, tete, cu, ja, pi, b1, e1, b2, e2, ve] = f.map((k) => k(t)), [a, b] = geste().appui, ha: Pt = t >= a && t <= b ? auMur(cu, ja) : [x, y];
  const ep = vers(ha, tronc, LONG.tronc), ge = vers(ha, cu, LONG.cuisse), ch = vers(ge, ja, LONG.jambe), bras = (d: number, e: number) => { const co = vers(ep, d + e, LONG.bras); return { co, ma: vers(co, d - e * .7, LONG.avant) }; }, te = vers(ep, tronc + tete, LONG.tete), n = (tronc + tete - 90) * RAD;
  return { ha, ep, te, ge, ch, or: vers(ch, pi, LONG.pied), bras: [bras(b1, e1), bras(b2, e2)], ventre: [Math.cos(n) * ve, Math.sin(n) * ve] as Pt };
}
const fin = () => geste().etapes[5];
const etape = (t: number) => { const e = geste().etapes; let i = 0; while (i < 4 && t >= e[i + 1]) i++; return i; };
/** Vignette vue du dessus : le nageur arrive droit, pousse de travers et part vers la ligne d'eau */
function travers(g: CanvasRenderingContext2D, w: number, h: number, b: number) {
  const L = Math.min(190, w * .46), H = 84, x0 = 10, y0 = h - H - 10, mur = x0 + L - 12, y = y0 + H / 2 + 6, k = Math.max(0, Math.min(1, (T - b) / (fin() - b))), an = 17 * RAD, d = 24 + k * (L - 90);
  g.fillStyle = "rgba(6,8,12,.82)"; g.fillRect(x0, y0, L, H); g.fillStyle = "#c9d4e6"; g.fillRect(mur, y0, 12, H); g.fillStyle = "#cfe0f5"; g.font = "600 12px Archivo, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "top"; g.fillText(tr("Du dessus", "From above"), x0 + 8, y0 + 6);
  g.setLineDash([5, 5]); g.strokeStyle = LAGON; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 6, y); g.lineTo(mur - 3, y); g.stroke(); g.setLineDash([]);
  const p = (r: number): Pt => (T < b ? [mur - 6 - r, y] : [mur - 4 - r * Math.cos(an), y + r * Math.sin(an) - 0]), de = T < b ? Math.max(0, (1 - T / b) * 70) : d - 24, q0 = p(de), q1 = p(de + 34);
  if (T >= b) { g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.moveTo(...p(0)); g.lineTo(...q0); g.stroke(); }
  g.strokeStyle = "#f0c3a0"; g.lineCap = "round"; g.lineWidth = 9; g.beginPath(); g.moveTo(...q0); g.lineTo(...q1); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(...(T < b ? q0 : q1), 5, 0, 7); g.fill();
}
function dessiner() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-virage")), e = Math.min(w / 3.5, h / 1.95), v: Vue = { g, e, ox: w - .16 * e, oy: h * .37 }, surface = eau({ ...v, oy: v.oy + .07 * e }, w, h, T * .3), S = pose(T), [a, b] = geste().appui;
  g.fillStyle = "#c9d4e6"; g.fillRect(v.ox, v.oy - .22 * e, w, h); g.fillStyle = "#0b1020"; g.fillRect(v.ox, v.oy, 3, h);
  g.fillStyle = "rgba(11,16,32,.75)"; const [, cy] = px(v, [0, -.4]); g.fillRect(v.ox - 3, cy - .28 * e, 4, .56 * e); g.fillRect(v.ox - 3, cy - 2, .16 * e, 4);
  silhouette(v, S); surface();
  if (T >= a && T < b + .1) fleche(v, [S.ep[0] - .28, S.ep[1] - .3], [S.ep[0] - .28 - .5 * Math.min(1, (T - a) / (b - a)), S.ep[1] - .3], SOLEIL);
  if (defaut === "regard" && T < (aMains() ? .6 : .85)) zone(v, S.te, .22);
  if (defaut === "toucher" && T < .62) zone(v, S.bras[1].ma, .2);
  if (defaut === "attente" && T > .42 && T < .42 + PAUSE) zone(v, [(S.ha[0] + S.ep[0]) / 2, (S.ha[1] + S.ep[1]) / 2], .34);
  if (defaut === "sortie" && T > b - .1) zone(v, [(S.ha[0] + S.ep[0]) / 2, (S.ha[1] + S.ep[1]) / 2], .32);
  if (defaut === "diagonale") travers(g, w, h, b);
  if ((defaut === "loin" || defaut === "pres") && T > a - .25 && T < b + .1) zone(v, S.ge, .3);
  if (defaut === "bras" && T > b - .12) zone(v, S.bras[0].ma, .36);
  ecrire("o-etape", $("[data-liste='" + genre + "'] li:nth-child(" + (etape(T) + 1) + ") h3").textContent || ""); $$("[data-liste] li").forEach((l) => l.classList.toggle("actif", l.parentElement!.dataset.liste === genre && Number(l.dataset.i) === etape(T)));
  if (joue) curseur.value = String(Math.round((T / fin()) * 999));
}
const curseur = $<HTMLInputElement>("#s-instant"), bJoue = $<HTMLButtonElement>("#b-joue");
function jouer(oui: boolean) { joue = oui; bJoue.textContent = oui ? "⏸ Pause" : tr("▶ Lecture", "▶ Play"); }
bJoue.addEventListener("click", () => jouer(!joue));
curseur.addEventListener("input", () => { jouer(false); T = (Number(curseur.value) / 1000) * fin(); dessiner(); });
choix("ralenti", (v) => { ralenti = Number(v); });
choix("genre", (v) => { genre = v; T = 0; $$("[data-pour]").forEach((e) => (e.hidden = !e.dataset.pour!.split(" ").includes(v))); if ($("[data-defaut][aria-pressed='true']").hidden) $("[data-defaut='']").click(); $$("[data-liste]").forEach((l) => (l.hidden = l.dataset.liste !== v)); preparerGeste(); dessiner(); });
choix("defaut", (v) => { defaut = v; $$("[data-fiche]").forEach((x) => (x.hidden = x.dataset.fiche !== v)); preparerGeste(); dessiner(); });
$$<HTMLButtonElement>("[data-voir-phase]").forEach((b) => b.addEventListener("click", () => {
  const n = Number(b.dataset.voirPhase), e = geste().etapes; jouer(false); T = e[n] + (e[n + 1] - e[n]) * (n === 2 ? .45 : .6); curseur.value = String(Math.round((T / fin()) * 999)); dessiner(); $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
}));

const instants = (): Record<string, number> => { const [a, b] = geste().appui; return { loin: a, pres: a, regard: .3, bras: b + .05, diagonale: b + .5, attente: .42 + PAUSE * .8, toucher: .48, sortie: b + .08 }; };
figer(instants(), () => { jouer(false); T = instants()[defaut]; curseur.value = String(Math.round((T / fin()) * 999)); dessiner(); });

/* ——— Combien pèsent les virages dans une course ——— */
function majPoids() {
  const d = Number($<HTMLSelectElement>("#p-dist").value), L = Number($<HTMLSelectElement>("#p-bassin").value), gain = Number($<HTMLInputElement>("#p-gain").value) / 100, n = Math.max(0, d / L - 1);
  ecrire("pv-gain", nb(gain, 2) + " s"); ecrire("po-n", nb(n)); ecrire("po-g", nb(n * gain, 2) + " s"); ecrire("po-c", nb(Math.min(d, (15 * d) / L)) + " m (" + nb((1500 / L)) + " %)");
}
["p-dist", "p-bassin", "p-gain"].forEach((i) => $("#" + i).addEventListener("input", majPoids));
/* ——— Mesure en vidéo : quatre instants ——— */
function majVideo() {
  const [a, b, c, d] = ["m-a", "m-b", "m-c", "m-d"].map(lire), ok = a !== null && b !== null && c !== null && d !== null && a < b && b < c && c < d;
  ecrire("mo-1", ok ? nb(b! - a!, 2) + " s" : "–"); ecrire("mo-2", ok ? nb(c! - b!, 2) + " s" : "–"); ecrire("mo-3", ok ? nb(d! - c!, 2) + " s" : "–"); ecrire("mo-t", ok ? nb(d! - a!, 2) + " s" : tr("Vérifie l'ordre des temps", "Check the order of the times"));
}
["m-a", "m-b", "m-c", "m-d"].forEach((i) => $("#" + i).addEventListener("input", majVideo));

let vu = true; new IntersectionObserver((es) => es.forEach((x) => (vu = x.isIntersecting))).observe($("#ecrans"));
let avant = performance.now(), attente = 0;
function boucle(now: number) {
  const dt = Math.min(.05, (now - avant) / 1000); avant = now;
  if (joue && vu) { if (T >= fin()) { attente += dt; if (attente > .7) { attente = 0; T = 0; } } else T = Math.min(fin(), T + dt * ralenti); dessiner(); }
  requestAnimationFrame(boucle);
}
preparerGeste(); jouer(joue); dessiner(); majPoids(); majVideo(); addEventListener("resize", dessiner); document.fonts?.ready.then(dessiner); requestAnimationFrame(boucle);

/* ——— Virage le plus efficace ——— */
const BONS = ANGLES.filter((_, i) => TEMPS[i] < Math.min(...TEMPS) + .05);
const angle = () => (defaut === "loin" ? 145 : defaut === "pres" ? 50 : genou), temps = () => pousser(angle());
function majGenou() { genou = val("s-genou"); ecrire("v-genou", nb(genou) + "°"); preparerGeste(); dessiner(); }
$("#s-genou").addEventListener("input", majGenou);
optimum({ leviers: ["s-genou"], autres: [], maj: majGenou, calculer: () => { const m = Math.min(...TEMPS); return { valeurs: { "s-genou": ANGLES[TEMPS.indexOf(m)] }, note: 1 / m }; }, actuel: () => ({ note: 1 / temps(), possible: true }),
  bon: () => (defaut ? tr("L'appui est bon, mais ce défaut freine avant ou après le mur. Le modèle ne le chiffre pas.", "The wall contact is right, but this fault slows you before or after the wall. The model does not put a figure on it.") : tr("L'appui le plus rapide : genoux à environ ", "Fastest wall contact: knees at about ") + nb(genou) + tr("°. Entre ", "°. Between ") + nb(BONS[0]) + tr(" et ", " and ") + nb(BONS[BONS.length - 1]) + tr("°, l'écart reste sous 0,05 s.", "°, the difference stays under 0.05 s.")),
  perd: (p) => { const e = temps() * p; return e < .05 ? tr("Aussi rapide : moins de 0,05 s d'écart avec le meilleur appui.", "Just as fast: less than 0.05 s from the best wall contact.") : tr("Environ ", "About ") + nb(e, 1) + tr(" s perdues par virage, dans le modèle.", " s lost per turn, in the model."); } });
