/**
 * Test à trois variantes au bassin (brasse, papillon) : neuf passages, médianes, verdict. La saisie reste sur l'appareil.
 */
import { $, $$, tr, nb, ecrire } from "./nage";
/* ——— Test A / B / C : 9 passages, médianes, verdict. Gardé sur l'appareil seulement ——— */
const bloc = $("[data-test]"), CLE = bloc.dataset.test!, D = Number(bloc.dataset.distance), champs = $$<HTMLInputElement | HTMLSelectElement>("[data-essai]"), VAR = bloc.dataset.variantes!.split(",");
const nombre = (s: string) => { const x = parseFloat(s.replace(",", ".")); return x > 0 && x < 200 ? x : null; };
const mediane = (x: number[]) => { const s = [...x].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
function majTest(garder = true) {
  const quoi = document.querySelector<HTMLSelectElement>("#t-quoi")?.value; if (quoi) $$("[data-consigne]").forEach((e) => (e.hidden = e.dataset.consigne !== quoi));
  const lignes = $$("[data-variante]").map((l) => ({ v: l.dataset.variante!, T: nombre(l.querySelector<HTMLInputElement>("[data-c='T']")!.value), t: nombre(l.querySelector<HTMLInputElement>("[data-c='t']")!.value), e: nombre(l.querySelector<HTMLInputElement>("[data-c='e']")!.value) }));
  const res = VAR.map((v) => {
    const L = lignes.filter((x) => x.v === v), Ts = L.flatMap((x) => x.T ?? []), ts = L.flatMap((x) => x.t ?? []), es = L.flatMap((x) => x.e ?? []);
    const T = Ts.length ? mediane(Ts) : null, c = ts.length ? mediane(ts) : null, d = Ts.length > 1 ? Math.max(...Ts) - Math.min(...Ts) : null, e = es.length ? mediane(es) : null;
    [["T", T && nb(T, 2) + " s"], ["d", d !== null && nb(d, 2) + " s"], ["v", T && nb(D / T, 2) + " m/s"], ["c", c && nb(180 / c, 1)], ["a", T && c && nb((D * c) / (3 * T), 2) + " m"], ["e", e && nb(e, 1)]].forEach(([k, x]) => ecrire("r-" + v + "-" + k, (x as string) || "–"));
    return { v, n: Ts.length, T, d: d ?? 0, e };
  });
  const manque = 9 - res.reduce((s, x) => s + x.n, 0); let txt: string;
  if (manque) txt = tr("Encore ", "Still ") + manque + tr(manque > 1 ? " chronos à saisir avant de conclure." : " chrono à saisir avant de conclure.", manque > 1 ? " times to enter before concluding." : " time to enter before concluding.");
  else {
    const [a, b] = [...res].sort((x, y) => x.T! - y.T!), ecart = b.T! - a.T!, disp = Math.max(a.d, b.d, .2), dur = a.e !== null && b.e !== null && a.e - b.e >= 1;
    txt = ecart <= disp ? tr("Pas de gagnant. " + a.v + " devance " + b.v + " de " + nb(ecart, 2) + " s, mais l'incertitude est d'environ " + nb(disp, 1) + " s. Garde la variante la plus confortable.", "No winner. " + a.v + " leads " + b.v + " by " + nb(ecart, 2) + " s, but the uncertainty is about " + nb(disp, 1) + " s. Keep the most comfortable variant.")
      : dur ? tr(a.v + " est plus rapide de " + nb(ecart, 2) + " s, mais avec un effort plus élevé. Refais le test à effort égal.", a.v + " is " + nb(ecart, 2) + " s faster, but at a higher effort. Repeat the test at equal effort.")
      : tr(a.v + " gagne aujourd'hui, de " + nb(ecart, 2) + " s sur " + b.v + ". Confirme un autre jour, à effort comparable et sans douleur, avant de changer ta nage.", a.v + " wins today, by " + nb(ecart, 2) + " s over " + b.v + ". Confirm on another day, at similar effort and without pain, before changing your stroke.");
  }
  ecrire("t-verdict", txt);
  if (garder) try { localStorage.setItem(CLE, JSON.stringify(champs.map((c) => c.value))); } catch {}
}
try { const x = JSON.parse(localStorage.getItem(CLE) || "null"); if (Array.isArray(x)) champs.forEach((c, i) => { if (typeof x[i] === "string") c.value = x[i]; }); } catch {}
champs.forEach((c) => c.addEventListener("input", () => majTest()));
$("#b-effacer").addEventListener("click", () => { champs.forEach((c) => { if (c instanceof HTMLInputElement) c.value = ""; }); try { localStorage.removeItem(CLE); } catch {} majTest(false); });
majTest(false);
