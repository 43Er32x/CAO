/** Page « La brasse » : délai entre pieds joints et ouverture des mains, écart des mains lu sur une photo, et gain de 0,20 s de glisse en plus. */
import { $, $$, tr, nb, val, ecrire, lire, choix, preparer, TAU, SOLEIL, LAGON, DOUX } from "./nage";
const milieu = (x: number[]) => { const s = [...x].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const sec = (x: number) => (x < 0 ? "− " : "") + nb(Math.abs(x), 2) + " s";

/* ——— Délai = (image des mains − image des pieds) / images par seconde ——— */
function majDelai() {
  const ips = lire("b-ips"), ok = ips !== null && ips > 0, mains = [0, 1, 2].map((i) => lire("b-m" + i)), d: number[] = [];
  mains.forEach((m, i) => { const p = lire("b-p" + i), x = ok && p !== null && m !== null ? (m - p) / ips! : null; if (x !== null) d.push(x); ecrire("bo-d" + i, x === null ? "–" : sec(x)); });
  if (!d.length) { ecrire("bo-delai", tr("Remplis au moins un cycle.", "Fill in at least one cycle.")); ecrire("bo-lecture", ""); ecrire("bo-cycle", ""); return; }
  const x = milieu(d), marge = Math.max(.05, 2 / ips!), pas = nb(Math.round(.1 * ips!));
  ecrire("bo-delai", tr("Délai : ", "Delay: ") + sec(x));
  ecrire("bo-lecture", x > marge ? tr("Les pieds se rejoignent avant que les mains s'ouvrent : tu glisses. ", "The feet meet before the hands open: you glide. ") + (x >= .15 ? tr("Pour le test au bassin, vise ", "For the pool test, aim for ") + sec(x - .1) + tr(" en B et ", " in B and ") + sec(x + .1) + tr(" en C, soit ", " in C, which is ") + pas + tr(" images d'écart.", " frames either way.") : tr("Ta glisse est déjà brève : teste plutôt l'ouverture des mains.", "Your glide is already short: test the hand opening instead."))
    : x >= -marge ? tr("Les deux gestes se suivent sans pause. Vérifie que le ciseau va jusqu'au bout, jambes serrées.", "The two movements follow on without a pause. Check that the kick finishes, legs squeezed together.")
    : tr("Les mains s'ouvrent avant la fin du ciseau. Cela se voit en sprint. Vérifie que tu tiens cette coordination à ton allure de course.", "The hands open before the kick ends. This happens in sprints. Check that you can hold this timing at race pace."));
  // Cadence tirée des ouvertures de mains successives
  const c = [1, 2].map((i) => (ok && mains[i] !== null && mains[i - 1] !== null ? (mains[i]! - mains[i - 1]!) / ips! : 0)).filter((y) => y > .5 && y < 6), T = c.length ? c.reduce((a, b) => a + b, 0) / c.length : 0;
  ecrire("bo-cycle", T ? tr("D'une ouverture des mains à l'autre : ", "From one hand opening to the next: ") + nb(T, 2) + " s, " + tr("soit ", "or ") + nb(60 / T, 1) + " cycles/min." + (x > 0 ? tr(" La glisse prend ", " The glide takes ") + nb((x / T) * 100) + tr(" % du cycle.", "% of the cycle.") : "") : "");
}

/* ——— Ouverture des mains : échelle = largeur d'épaules (cm / pixels) ——— */
function majOuverture() {
  const cm = lire("b-ecm"), pix = lire("b-epx"), ok = cm !== null && pix !== null && cm > 0 && pix > 0;
  const [a, o] = ["a", "o"].map((k) => { const x = [0, 1, 2].map((i) => lire("b-" + k + i)).filter((y): y is number => y !== null && y > 0), v = ok && x.length ? (milieu(x) * cm!) / pix! : null; ecrire("bo-" + k, v === null ? "–" : nb(v) + " cm"); return v; });
  if (o === null) { ecrire("bo-ouv", tr("Remplis l'ouverture maximale et l'échelle.", "Fill in the widest opening and the scale.")); ecrire("bo-essais", ""); return; }
  ecrire("bo-ouv", tr("Ouverture maximale : ", "Widest opening: ") + nb(o / cm!, 2) + tr(" fois tes épaules.", " times your shoulders."));
  ecrire("bo-essais", (a === null ? "" : a > cm! * 1.25 ? tr("Tu prends appui tard : essaie de basculer les doigts dès que les mains arrivent à la largeur des épaules. ", "You catch late: try tipping your fingers down as soon as your hands reach shoulder width. ") : tr("Tu prends appui à ", "You catch at ") + nb(a / cm!, 2) + tr(" fois tes épaules, puis les mains continuent de s'écarter. ", " times your shoulders, then the hands keep opening. "))
    + tr("Pour le test : A ", "For the test: A ") + nb(o) + " cm, B " + nb(o - 5) + " cm, C " + nb(o + 5) + tr(" cm, soit 2,5 cm par main.", " cm, or 2.5 cm per hand."));
}
if (document.getElementById("b-ips")) { $$("[data-video]").forEach((e) => e.addEventListener("input", () => { majDelai(); majOuverture(); })); majDelai(); majOuverture(); }

/* ——— Glisse sans propulsion : m·dv/dt = −k·v² ——— */
const FREINS = [15, 20, 30], DUREE = 1.2; let k = 20;
function majPerte() {
  const v0 = val("g-v") / 100, moy = val("g-m") / 100, s = val("g-g") / 100, m = val("c-masse"), v = (x: number, f = k) => v0 / (1 + (f * v0 * x) / m), d = (x: number) => (m / k) * Math.log(1 + (k * v0 * x) / m);
  ecrire("gv-v", nb(v0, 2) + " m/s"); ecrire("gv-m", nb(moy, 2) + " m/s"); ecrire("gv-g", nb(s, 2) + " s");
  const gagne = (d(s + .2) - d(s)) * 100, faut = moy * 20, e = gagne - faut, limite = v0 > moy ? (m / k) * (1 / moy - 1 / v0) : 0;
  ecrire("go-verdict", Math.abs(e) < .5 ? tr("Ni gain ni perte.", "No gain, no loss.") : e > 0 ? tr("Tu gagnes ", "You gain ") + nb(e, 1) + tr(" cm, sur le papier.", " cm, on paper.") : tr("Tu perds ", "You lose ") + nb(-e, 1) + " cm.");
  ecrire("go-detail", tr("Ces 0,20 s te font avancer de ", "Those 0.20 s move you ") + nb(gagne, 1) + tr(" cm. Il en faut ", " cm. You need ") + nb(faut, 1) + tr(" pour tenir ton allure. ", " to hold your pace. ") + (limite > 0 ? tr("Tu passes sous ton allure après ", "You drop below your pace after ") + nb(limite, 2) + tr(" s de glisse.", " s of gliding.") : tr("Tu finis déjà le ciseau sous ton allure moyenne : vérifie tes deux vitesses.", "You already finish the kick below your average pace: check both speeds.")));
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-perte")), M = { g: 44, d: 14, h: 18, b: 32 }, X = (x: number) => M.g + (x / DUREE) * (w - M.g - M.d), Y = (y: number) => h - M.b - ((y - .5) / 1.4) * (h - M.h - M.b); g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle";
  for (const y of [.6, 1, 1.4, 1.8]) { g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(M.g, Y(y)); g.lineTo(w - M.d, Y(y)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(nb(y, 1), M.g - 6, Y(y)); }
  g.textAlign = "center"; for (const x of [0, .4, .8]) g.fillText(nb(x, 1), X(x), h - 14); g.textAlign = "right"; g.fillText(tr("glisse (s)", "glide (s)"), w - M.d, h - 14); g.textAlign = "left"; g.fillText("m/s", M.g + 6, 9);
  g.fillStyle = SOLEIL; g.globalAlpha = .28; g.beginPath(); g.moveTo(X(s), Y(.5)); for (let x = 0; x <= .2001; x += .02) g.lineTo(X(s + x), Y(v(s + x))); g.lineTo(X(s + .2), Y(.5)); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(M.g, Y(moy)); g.lineTo(w - M.d, Y(moy)); g.stroke(); g.setLineDash([]); g.fillStyle = "#fff"; g.textAlign = "left"; g.fillText(tr("ton allure", "your pace"), M.g + 6, Y(moy) + 11);
  for (const f of [...FREINS.filter((x) => x !== k), k]) { g.strokeStyle = f === k ? LAGON : "#5b6b80"; g.lineWidth = f === k ? 3 : 2; g.beginPath(); for (let x = 0; x <= DUREE + .001; x += .03) x ? g.lineTo(X(x), Y(v(x, f))) : g.moveTo(X(0), Y(v0)); g.stroke(); }
  g.fillStyle = SOLEIL; for (const x of [s, s + .2]) { g.beginPath(); g.arc(X(x), Y(v(x)), 5, 0, TAU); g.fill(); }
}
if (document.getElementById("g-v")) { ["g-v", "g-m", "g-g", "c-masse"].forEach((i) => $("#" + i).addEventListener("input", majPerte)); choix("frein", (x) => { k = Number(x); majPerte(); }); addEventListener("resize", majPerte); document.fonts?.ready.then(majPerte); majPerte(); }
