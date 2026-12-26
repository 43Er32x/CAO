/**
 * Simulateur de la page « Les coulées » : de la poussée au mur (ou de l'entrée dans l'eau) jusqu'aux 15 m, dans les quatre nages.
 * Modèle : M·dv/dt = −K·v² en glisse ; K dépend de la profondeur (Tor et al.) et de la position. Ondulations : 2,5·(Kréf·vk² − K·v²), vk baissant de 1,5 % par ondulation :
 * l'ondulation devient alors utile sous 1,29 × vk, soit environ 2,1 m/s pour vk = 1,60 m/s, des nageurs nationaux (Lyttle et Blanksby : 1,9 à 2,2 m/s). x = position de la tête.
 * En surface, la nage fournit une puissance constante : au-dessus de l'allure de nage, elle pousse moins et le nageur ralentit au moins autant qu'en glisse.
 */
import { $, $$, tr, nb, val, lire, ecrire, calme, RAD, TAU, SOLEIL, LAGON, CORAIL, DOUX, ORANGE, preparer, fleche, eau, choix, poser, zone, figer, type Pt, type Vue } from "./nage";
import { silhouette, plier, LONG } from "./corps";
import { chercher, optimum } from "./optimum";

const M = 75, K0 = .5 * 1000 * .458 * .074, K_CUISSES = .5 * 1000 * .664 * .0784, K_NAGE = 30, DT = .01, FREQ = 2;
const vague = (p: number) => .75 + .25 * Math.exp(-Math.max(0, p) / .32); // 1 en surface, 0,80 à 0,5 m, 0,76 à 1 m
const K_REF = (K0 * vague(.5)) / vague(.75), USURE = .015; // chaque ondulation perd 1,5 % de vitesse (hypothèse)
const NAGE: Record<string, { vs: number; vk: number; D: number }> = { papillon: { vs: 150, vk: 140, D: 7 }, dos: { vs: 135, vk: 130, D: 7 }, brasse: { vs: 115, vk: 140, D: 9 }, crawl: { vs: 155, vk: 140, D: 6 } };
type Q = { n: string; dep: boolean; v0: number; prof: number; decl: number; vk: number; D: number; vs: number; defaut: string };
const ATTENTE = .6; // secondes sans pousser, défaut « Pause à la sortie »
type Pas = { x: number; v: number; y: number; ph: number; p: number };
/** ph : 0 glisse, 1 ondulations, 2 remontée, 3 nage ; en brasse 4 traction, 5 glisse mains aux cuisses, 6 retour des bras, 7 ciseau */
type Course = { pas: Pas[]; t15: number; sortie: number; vSortie: number; coups: number };
let q: Q = { n: "crawl", dep: false, v0: 2.3, prof: .5, decl: 2.1, vk: 1.4, D: 6, vs: 1.55, defaut: "" };
/** Position de la tête au début du calcul : pieds au mur, plongeon, ou départ de dos dans l'eau, plus court (hypothèse) */
const debut = (s: Q) => (s.dep ? (s.n === "dos" ? 3 : 3.5) : 1.75);
const lisse = (u: number) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
const cloche = (u: number) => (u > 0 && u < 1 ? (Math.PI / 2) * Math.sin(Math.PI * u) : 0);

function parcourir(s: Q, D: number): Course {
  const br = s.n === "brasse", x0 = debut(s), prof = s.defaut === "surface" ? .12 : s.prof, y0 = s.dep ? .35 : .45, decl = s.defaut === "tot" ? 99 : s.defaut === "long" ? s.decl * .62 : s.decl, deux = s.defaut === "deux";
  const mont = Math.min(D - x0 - .3, Math.max(.8, prof * (s.defaut === "raide" ? 1.1 : 3.4))), forme = (s.defaut === "tete" ? 1.25 : 1) * (s.defaut === "bras" ? 1.3 : 1);
  const fond = (z: number) => (z >= D ? .06 : z > D - mont ? prof + (.06 - prof) * lisse((z - D + mont) / mont) : y0 + (prof - y0) * lisse((z - x0) / 1.8));
  const pas: Pas[] = []; let x = x0, v = s.v0, ph = 0, dep = 0, sortie = 0, vSortie = 0, ondule = 0;
  for (let i = 0; i < 3000 && x < 15; i++) {
    const t = i * DT, e = t - dep, y = fond(x);
    const K = (K0 * forme * vague(y)) / vague(.75) * (s.defaut === "raide" && x > D - mont && x < D ? 2.6 : 1), va = (n: number) => { ph = n; dep = t; };
    let F = -K * v * v, p = 0;
    if (ph !== 3) {
      if (br) {
        if (ph === 0 && v <= decl) va(4);
        else if (ph === 4) { p = e / .65; F *= 1.6; F += 130 * cloche(p); if (p >= 1) va(5); }
        else if (ph === 5) { F *= K_CUISSES / K0; p = e / (deux ? .5 : .3); if (p >= 1) va(6); }
        else if (ph === 6) { p = e / .55; F *= 1.55 + .8 * Math.sin(Math.PI * Math.min(1, p)); if (p >= 1) va(7); }
        else if (ph === 7) { p = e / .6; F += 95 * cloche(p / .7); if (p >= 1) { va(3); sortie = x; vSortie = v; } }
      } else {
        if (v <= decl && !ondule) ondule = t || DT;
        if (ondule) { p = (t - ondule) * FREQ; F = 2.5 * (K_REF * (s.vk * (s.defaut === "genoux" ? .85 : 1) * Math.max(.5, 1 - USURE * p)) ** 2 - K * v * v); }
        ph = x > D - mont ? 2 : ondule ? 1 : 0;
        if (x >= D) { va(3); sortie = x; vSortie = v; }
      }
    }
    if (ph === 3) { const at = s.defaut === "attente" ? ATTENTE : 0; F = K_NAGE * ((t - dep < at ? 0 : s.vs * s.vs * Math.min(1, s.vs / v)) - v * v); p = Math.max(0, t - dep - at); }
    pas.push({ x, v, y, ph, p }); v = Math.max(.1, v + (F / M) * DT); x += (v * DT) / Math.hypot(1, (fond(x + .05) - y) / .05); // descendre et remonter allonge le chemin
  }
  return { pas, t15: pas.length * DT, sortie: sortie || 15, vSortie: vSortie || v, coups: ondule ? Math.floor((pas.filter((a) => a.ph === 1 || a.ph === 2).length * DT) * FREQ) : 0 };
}
/** En brasse, la distance de sortie découle de l'enchaînement : on la cherche en trois passes pour placer la remontée */
function courir(s: Q): Course { if (s.n !== "brasse") return parcourir(s, s.D); let D = 9, r = parcourir(s, D); for (let i = 0; i < 4; i++) { D = Math.max(s.dep ? 5 : 3.5, r.sortie); r = parcourir(s, D); } return r; }
let C = courir(q), T = 0, joue = !calme, ralenti = 1;

/* ——— Dessin ——— */
const instant = () => C.pas[Math.min(C.pas.length - 1, Math.floor(T / DT))];
const pente = () => { const i = Math.min(C.pas.length - 1, Math.floor(T / DT)), a = C.pas[Math.max(0, i - 8)], b = C.pas[Math.min(C.pas.length - 1, i + 8)]; return b.x - a.x > .01 ? Math.atan2(a.y - b.y, b.x - a.x) : 0; };
const chemin = (pts: Pt[], u: number): Pt => { const k = Math.max(0, Math.min(.999, u)) * (pts.length - 1), i = Math.floor(k), f = lisse(k - i); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; };
const TRACTION: Pt[] = [[1.2, 0], [1, -.24], [.62, -.42], [.2, -.3], [-.12, -.13]], RETOUR: Pt[] = [[-.12, -.13], [.28, -.17], [.62, -.13], [1.2, 0]];
const CHEVILLE: Pt[] = [[-.86, 0], [-.66, .13], [-.68, -.05], [-.86, 0]];
function corps(o: Pt, an: number, s: Pas) {
  const dos = q.n === "dos", nage = s.ph === 3, P = (a: number, b: number): Pt => [o[0] + a * Math.cos(an) - b * Math.sin(an), o[1] + a * Math.sin(an) + b * Math.cos(an)];
  const br = q.n === "brasse", amp = br ? ((s.ph === 4 && s.p < .7) || (s.ph === 5 && q.defaut === "deux") ? 1 : 0) : s.ph === 1 || s.ph === 2 ? 1 : nage ? (q.n === "papillon" ? .8 : .35) : 0, w = br ? (s.ph === 5 ? s.p : s.p / .7) : nage ? s.p * 2 : s.p, sens = dos ? -1 : 1;
  const u = (a: number) => sens * amp * (.012 + .2 * (Math.max(0, 1.2 - a) / 2.25) ** 2.2) * Math.sin(TAU * w - 2.4 * (1.2 - a)), pt = (a: number, b = 0): Pt => P(a, b * sens + u(a));
  const ha = pt(0), ep = pt(LONG.tronc), te = pt(LONG.tronc + .2, q.defaut === "tete" && !nage ? .11 : -.015), ecart = q.defaut === "bras" && !nage ? .2 : 0;
  let ge = pt(-.44), ch = pt(-.86), or = pt(-1.05, -.02), mains: Pt[] = [pt(1.225, ecart), pt(1.225, -ecart)], sc = [ecart || (br && nage) ? -1 : 1, br && nage ? -1 : 1];
  if (q.defaut === "genoux" && amp && !nage) { const k = .45 + .55 * Math.max(0, Math.sin(TAU * w)); ge = pt(-.38, -.2 * k); ch = pt(-.76, .02 + .06 * k); or = pt(-.94, .06 * k - .02); }
  if (br && s.ph === 4) mains = [0, 1].map(() => { const m = chemin(TRACTION, s.p); return P(m[0], m[1]); });
  if (br && s.ph === 5) mains = [P(-.12, -.13), P(-.12, -.13)];
  if (br && s.ph === 6) mains = [0, 1].map(() => { const m = chemin(RETOUR, s.p); return P(m[0], m[1]); });
  const jb = br ? (s.ph === 6 ? s.p * .34 : s.ph === 7 ? .34 + s.p * .66 : 0) : 0;
  if (jb) { const m = chemin(CHEVILLE, jb), j = plier(ha, P(m[0], m[1]), LONG.cuisse, LONG.jambe, 1); ge = j.co; ch = j.ma; const f = jb > .25 && jb < .8; or = [ch[0] + (f ? -.05 : -.18), ch[1] + (f ? .17 : 0)]; }
  if (nage && !(q.defaut === "attente" && s.p === 0)) {
    if (br) { const c = (s.p / 1.2) % 1, m = c < .4 ? chemin([[1.2, 0], [.95, -.25], [.6, -.3], [.75, -.12], [1.2, 0]], c / .4) : [1.2, 0] as Pt; mains = [P(m[0], m[1]), P(m[0], m[1])]; }
    else mains = [0, 1].map((k) => { const a = -TAU * (s.p / (q.n === "papillon" ? 1.15 : 1.25) + (q.n === "papillon" ? 0 : k / 2)) * (dos ? -1 : 1), l = .7 - .12 * Math.max(0, -Math.sin(a)); return [ep[0] + Math.cos(a) * l, ep[1] + Math.sin(a) * l] as Pt; });
  }
  return { ha, ep, te, ge, ch, or, bras: mains.map((m, k) => plier(ep, m, LONG.bras, LONG.avant, sc[k])), ventre: [Math.sin(an) * sens, -Math.cos(an) * sens] as Pt };
}
const police = (g: CanvasRenderingContext2D, t = 13) => { g.font = "600 " + t + "px Archivo, system-ui, sans-serif"; g.textBaseline = "middle"; };
function dessinerGros() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-gros")), e = Math.min(w / 3.1, h / 1.75), s = instant(), v: Vue = { g, e, ox: w * .5 - (s.x - .72) * e, oy: h * .2 }, surface = eau({ ...v, oy: v.oy + .07 * e }, w, h, s.x), an = pente() * .8;
  g.fillStyle = "rgba(255,255,255,.12)"; for (let x = Math.floor(s.x - 3); x < s.x + 3; x += .5) g.fillRect(v.ox + x * e, h - 12, .25 * e, 5);
  for (const [x, c] of [[0, "#c9d4e6"], [5, "rgba(255,255,255,.35)"], [10, "rgba(255,255,255,.35)"], [15, CORAIL]] as [number, string][]) { const X = v.ox + x * e; if (X < -20 || X > w + 20) continue; g.fillStyle = c; x ? g.fillRect(X - 1.5, v.oy, 3, h) : g.fillRect(X - 400, 0, 400, h); if (x) { police(g); g.textAlign = "left"; g.fillText(x + " m", X + 8, h - 30); } }
  const c = corps([s.x - .72, -s.y - .06], an, s); silhouette(v, c); surface();
  if (s.ph !== 3) {
    const d = q.defaut;
    if (d === "tete") zone(v, c.te, .2); if (d === "bras") zone(v, c.bras[0].ma, .3); if (d === "tot") zone(v, c.ch, .28); if (d === "surface") zone(v, [c.ep[0] - .1, -.02], .24); if (d === "long" && tard(s)) zone(v, c.ge, .3); if (d === "genoux" && (s.ph === 1 || s.ph === 2 || (s.ph === 4 && s.p < .7))) zone(v, c.ge, .24); if (d === "deux" && s.ph === 5) zone(v, c.ch, .28); if (d === "raide" && (s.ph === 2 || s.ph === 6 || s.ph === 7)) zone(v, c.ep, .28);
  }
  if (q.defaut === "attente" && s.ph === 3 && s.p === 0) zone(v, c.bras[0].ma, .3);
  fleche(v, [c.te[0] + .1, -1.18], [c.te[0] + .1 + s.v * .32, -1.18], s.v > q.vs ? SOLEIL : LAGON);
}
const COUL: Record<number, string> = { 0: LAGON, 1: SOLEIL, 2: "#fff", 3: DOUX, 4: SOLEIL, 5: LAGON, 6: ORANGE, 7: SOLEIL };
function dessinerLigne() {
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-ligne")), X = (x: number) => 14 + (x / 15.6) * (w - 28), ys = 34, Y = (p: number) => ys + p * Math.min(80, (h - ys - 26) / 1.45);
  g.fillStyle = "#0a1424"; g.fillRect(0, 0, w, h); g.fillStyle = "#0a3b7c"; g.fillRect(0, ys, w, h - ys); g.fillStyle = "#c9d4e6"; g.fillRect(0, 0, X(0), h); police(g); g.textAlign = "center";
  for (const x of [5, 10, 15]) { g.fillStyle = x === 15 ? CORAIL : "rgba(255,255,255,.4)"; g.fillRect(X(x) - 1, ys, 2, h); g.fillStyle = "#fff"; g.fillText(x + " m", X(x), 16); }
  const s = instant(); g.lineWidth = 4; g.lineCap = "round";
  for (let i = 4; i < C.pas.length; i += 4) { const a = C.pas[i - 4], b = C.pas[i]; g.strokeStyle = COUL[b.ph]; g.globalAlpha = b.x <= s.x ? 1 : .32; g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = "#fff"; g.beginPath(); g.arc(X(s.x), Y(s.y), 7, 0, TAU); g.fill();
}
function dessinerVitesse() {
  const el = $<HTMLCanvasElement>("#c-vitesse"); if (!el.clientWidth) return;
  const { g, w, h } = preparer(el), m = { g: 40, d: 14, h: 18, b: 30 }, max = Math.max(2.6, q.v0 * 1.06), X = (x: number) => m.g + (x / 15) * (w - m.g - m.d), Y = (v: number) => h - m.b - (v / max) * (h - m.h - m.b); police(g);
  for (let v = 0; v <= max; v++) { g.strokeStyle = "rgba(255,255,255,.09)"; g.lineWidth = 1; g.beginPath(); g.moveTo(m.g, Y(v)); g.lineTo(w - m.d, Y(v)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(String(v), m.g - 6, Y(v)); }
  g.textAlign = "center"; for (const x of [5, 10, 15]) g.fillText(x + " m", X(x) - (x === 15 ? 10 : 0), h - 13); g.textAlign = "left"; g.fillText("m/s", m.g + 6, 9);
  g.setLineDash([6, 5]); g.strokeStyle = LAGON; g.lineWidth = 2; g.beginPath(); g.moveTo(m.g, Y(q.vs)); g.lineTo(w - m.d, Y(q.vs)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = SOLEIL; g.lineWidth = 2.5; g.beginPath(); C.pas.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.v)) : g.moveTo(X(p.x), Y(p.v)))); g.stroke();
  const s = instant(); g.fillStyle = "#fff"; g.beginPath(); g.arc(X(s.x), Y(s.v), 6, 0, TAU); g.fill();
}
const NOMS = [tr("Glisse", "Glide"), tr("Ondulations", "Dolphin kicks"), tr("Remontée", "Rising"), tr("Nage", "Swimming"), tr("Traction jusqu'aux cuisses", "Pull to the thighs"), tr("Glisse, mains aux cuisses", "Glide, hands at the thighs"), tr("Retour des bras", "Arms back to the front"), tr("Ciseau et sortie", "Kick and breakout")];
const curseur = $<HTMLInputElement>("#s-instant");
function dessiner() {
  const s = instant(); dessinerGros(); dessinerLigne(); dessinerVitesse();
  ecrire("o-phase", NOMS[s.ph]); ecrire("o-v", nb(s.v, 2) + " m/s"); ecrire("o-x", nb(s.x, 1) + " m"); ecrire("o-p", nb(s.y, 1) + " m"); if (joue) curseur.value = String(Math.round((T / C.t15) * 999));
}
function maj() {
  q = { ...q, v0: val("s-v0") / 100, prof: val("s-prof") / 100, decl: val("s-decl") / 100, vk: val("s-vk") / 100, D: val("s-dist") / 10, vs: val("s-vs") / 100 }; const br = q.n === "brasse";
  C = courir(q); T = Math.min(T, C.t15 - DT);
  ecrire("v-v0", nb(q.v0, 2) + " m/s"); ecrire("v-prof", nb(q.prof, 1) + " m"); ecrire("v-decl", nb(q.decl, 2) + " m/s"); ecrire("v-vk", nb(q.vk, 2) + " m/s"); ecrire("v-dist", nb(q.D, 1) + " m"); ecrire("v-vs", nb(q.vs, 2) + " m/s");
  $$("[data-pas-brasse]").forEach((e) => (e.hidden = br)); $$("[data-que-brasse]").forEach((e) => (e.hidden = !br)); $$("[data-nage-texte]").forEach((e) => (e.hidden = e.dataset.nageTexte !== q.n));
  ecrire("r-t", "≈ " + nb(C.t15, 1) + " s"); ecrire("r-s", nb(C.sortie, 1) + " m"); ecrire("r-v", nb(C.vSortie, 2) + " m/s"); ecrire("r-c", br ? "1" : String(C.coups));
  dessiner();
}
/** Vitesse d'ondulation mesurée, en cm/s : 5 m divisés par le temps de la tête entre 5 et 10 m */
const mesure = () => { const t = lire("m-vk"); return t && t >= 2.3 && t <= 6.2 ? 500 / t : null; };
$("#m-vk").addEventListener("input", () => { const v = mesure(); if (v) { poser("s-vk", v); $("#s-vk").dispatchEvent(new Event("input")); } });
const bJoue = $<HTMLButtonElement>("#b-joue");
function jouer(oui: boolean) { joue = oui; bJoue.textContent = oui ? "⏸ Pause" : tr("▶ Lecture", "▶ Play"); }
bJoue.addEventListener("click", () => jouer(!joue));
curseur.addEventListener("input", () => { jouer(false); T = (Number(curseur.value) / 1000) * C.t15; dessiner(); });
["s-v0", "s-prof", "s-decl", "s-vk", "s-dist", "s-vs"].forEach((i) => $("#" + i).addEventListener("input", maj));
choix("ralenti", (v) => { ralenti = Number(v); });
/** Le dos part dans l'eau : ni la même vitesse, ni la même profondeur qu'après un plongeon */
const bDepart = $("[data-mur='depart']"), PLONGEON = bDepart.textContent || "", DANS_EAU = $("#n-depart").textContent || "";
function poserDepart() { const dos = q.n === "dos"; bDepart.textContent = dos ? DANS_EAU : PLONGEON; poser("s-v0", q.dep ? (dos ? 280 : 320) : 230); poser("s-prof", q.dep ? (dos ? 70 : 90) : 50); }
choix("nage", (v) => { q.n = v; if (v !== "brasse" && q.defaut === "deux") $("[data-defaut='']").click(); poserDepart(); const n = NAGE[v]; poser("s-vs", n.vs); poser("s-vk", mesure() ?? n.vk); poser("s-dist", (n.D + (q.dep ? 2 : 0)) * 10); poser("s-decl", v === "brasse" ? 160 : v === "dos" ? 195 : 210); T = 0; maj(); refaire(); });
choix("mur", (v) => { q.dep = v === "depart"; poserDepart(); poser("s-dist", (NAGE[q.n].D + (q.dep ? 2 : 0)) * 10); T = 0; maj(); refaire(); });
choix("defaut", (v) => { q.defaut = v; $$("[data-fiche]").forEach((f) => (f.hidden = f.dataset.fiche !== v)); T = 0; maj(); });
/* Boutons « Voir le geste » : 0 glisse, 1 ondulations ou traction, 2 remontée, 3 reprise de nage */
$$<HTMLButtonElement>("[data-voir-phase]").forEach((b) => b.addEventListener("click", () => {
  const n = Number(b.dataset.voirPhase), br = q.n === "brasse", vise = [[0], br ? [4] : [1], br ? [7] : [2], [3]][n], i = C.pas.map((p, k) => (vise.includes(p.ph) ? k : -1)).filter((k) => k >= 0); if (!i.length) return;
  jouer(false); T = i[Math.floor(i.length * (n === 3 ? .15 : .5))] * DT; curseur.value = String(Math.round((T / C.t15) * 999)); dessiner(); $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
}));

const vus = new Set<Element>(), obs = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)))); obs.observe($("#ecrans")); obs.observe($("#c-ligne"));
let avant = performance.now(), fin = 0;
function boucle(now: number) {
  const dt = Math.min(.05, (now - avant) / 1000); avant = now;
  if (joue && vus.size) { if (T >= C.t15 - DT) { fin += dt; if (fin > .9) { fin = 0; T = 0; } } else T = Math.min(C.t15 - DT, T + dt * ralenti); dessiner(); }
  requestAnimationFrame(boucle);
}
jouer(joue); maj(); addEventListener("resize", dessiner); document.fonts?.ready.then(dessiner); requestAnimationFrame(boucle);

/* ——— Coulée la plus efficace : sortie, profondeur et début des ondulations ou de la traction ———
 * Au moins 0,5 m de profondeur, comme le recommandent Tor et al., remontée progressive, sortie avant 14,5 m, et pas de sortie tant que la vitesse dépasse l'allure de nage.
 * Sous 0,05 s d'écart, le modèle ne sait pas trancher : on garde alors 0,5 m de profondeur et on affiche une plage de sortie. */
const MARGE = .05;
const pente0 = (x: Q, D: number) => (x.prof * 3.4) / Math.max(.1, D - debut(x) - .3);
const tropVite = (s: Q, r: Course) => s.n !== "brasse" && s.D < 14.5 && r.vSortie > s.vs * 1.02;
let ideal = { prof: 0, D: 0, decl: 0, de: 0, a: 0 };
function meilleure() {
  type X = Record<string, number>; type L = [string, number, number, number];
  const br = q.n === "brasse", f = (x: X) => { const s: Q = { ...q, defaut: "", prof: x["s-prof"] / 100, decl: x["s-decl"] / 100, D: x["s-dist"] / 10 }, r = courir(s), k = pente0(s, br ? r.sortie : s.D); return k > 1.001 ? .001 / k : tropVite(s, r) ? (.001 * s.vs) / r.vSortie : 1 / r.t15; };
  const PROF: L = ["s-prof", 50, 130, 10], DECL: L = ["s-decl", 110, 300, 5], DIST: L = ["s-dist", 40, 145, 5], reste = br ? [DECL] : [DECL, DIST];
  let b = { x: {} as X, n: 0 };
  for (const d of br ? [80] : [60, 90, 120, 145]) { const e = chercher({ "s-dist": d, "s-prof": 60, "s-decl": br ? 160 : 200 }, f, [PROF, ...reste]); if (e.n > b.n * 1.0002) b = e; }
  const s = chercher({ ...b.x, "s-prof": 50 }, f, reste); if (1 / s.n - 1 / b.n < MARGE) b = s;
  let de = b.x["s-dist"], a = de;
  if (!br) { const bon = (d: number) => 1 / chercher({ ...b.x, "s-dist": d }, f, [DECL]).n - 1 / b.n < MARGE; while (de > 40 && bon(de - 5)) de -= 5; while (a < 145 && bon(a + 5)) a += 5; }
  ideal = { prof: b.x["s-prof"] / 100, D: b.x["s-dist"] / 10, decl: b.x["s-decl"] / 100, de: de / 10, a: a / 10 };
  return { valeurs: b.x, note: b.n };
}
const egal = () => tr("Aussi rapide : moins de 0,05 s d'écart avec la meilleure coulée, le modèle ne tranche pas.", "Just as fast: less than 0.05 s from the best underwater phase, too close for the model to call.");
const petitDefaut = () => q.defaut === "deux" ? tr("Ici, le chrono ne compte pas : c'est une faute de règlement.", "Time does not matter here: it breaks the rules.") : tr("Dans cette coulée, ce défaut coûte moins de 0,05 s d'après le modèle. ", "In this underwater phase, this fault costs less than 0.05 s in the model. ") + (q.defaut === "tot" ? tr("Il pèse plus quand tu pars vite, après un plongeon par exemple.", "It matters more when you start fast, after a dive for example.") : tr("Il pèse plus quand tu restes longtemps sous l'eau.", "It matters more when you stay under for longer."));
const avertir = () => (tropVite(q, C) && !q.defaut ? tr("Tu sors à ", "You surface at ") + nb(C.vSortie, 2) + tr(" m/s, plus vite que tu ne nages. Reste en flèche : ta vitesse doit d'abord retomber à ton allure de nage.", " m/s, faster than you swim. Hold the arrow: let your speed drop to your swimming speed first.") : "");
const refaire = optimum({ leviers: ["s-dist", "s-prof", "s-decl"], autres: ["s-v0", "s-vk", "s-vs"], calculer: meilleure, maj, actuel: () => ({ note: 1 / C.t15, possible: true }), nul: petitDefaut,
  bon: () => {
    const br = q.n === "brasse", pareil = Math.abs(q.prof - ideal.prof) < .001 && Math.abs(q.decl - ideal.decl) < .001 && (br || Math.abs(q.D - ideal.D) < .001);
    if (!pareil) return avertir() || egal();
    const ou = br ? tr("sortie vers ", "breakout at about ") + nb(C.sortie, 1) + " m" : ideal.a > ideal.de ? tr("sortie entre ", "breakout between ") + nb(ideal.de, 1) + tr(" et ", " and ") + nb(ideal.a, 1) + tr(" m (moins de 0,05 s d'écart)", " m (less than 0.05 s apart)") : tr("sortie vers ", "breakout at about ") + nb(ideal.D, 1) + " m";
    return tr("La plus rapide jusqu'à 15 m : ", "Fastest to 15 m: ") + nb(q.prof, 1) + tr(" m de profondeur, ", " m deep, ") + ou + (br ? "." : tr(", pour des ondulations à ", ", for dolphin kicks at ") + nb(q.vk, 2) + " m/s." + (q.vk < q.vs ? tr(" Elles sont plus lentes que ta nage : ne reste pas longtemps dessous.", " They are slower than your swimming: do not stay under for long.") : ""));
  },
  perd: (p) => { const e = C.t15 * p; return avertir() || (q.defaut === "deux" ? petitDefaut() : e < MARGE ? (q.defaut ? petitDefaut() : egal()) : tr("Environ ", "About ") + nb(e, 1) + tr(" s de plus que la meilleure coulée, à 15 m.", " s slower than the best underwater phase, at 15 m.")); } });
/** Toujours immobile alors qu'il fallait déjà agir */
function tard(p: Pas) { return (p.ph === 0 || p.ph === 2) && p.p === 0 && p.v < q.decl * .9; }
/* Instant où chaque défaut se voit : numéro de phase, puis part de la phase */
const VOIR: Record<string, (p: Pas) => boolean> = { tete: (p) => p.ph === 0, bras: (p) => p.ph === 0, tot: (p) => p.ph === (q.n === "brasse" ? 4 : 1), surface: (p) => p.ph !== 3, raide: (p) => p.ph === (q.n === "brasse" ? 7 : 2), long: tard, genoux: (p) => (q.n === "brasse" ? p.ph === 4 && p.p > .1 && p.p < .3 : (p.ph === 1 || p.ph === 2) && Math.sin(TAU * p.p) > .85), attente: (p) => p.ph === 3 && p.p === 0, deux: (p) => p.ph === 5 };
figer(Object.fromEntries(Object.keys(VOIR).map((k) => [k, 0])), () => { const is = C.pas.map((p, i) => (VOIR[q.defaut]?.(p) ? i : -1)).filter((i) => i >= 0); if (!is.length) return; jouer(false); T = is[Math.floor(is.length / 2)] * DT; curseur.value = String(Math.round((T / C.t15) * 999)); dessiner(); });
