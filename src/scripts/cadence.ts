/**
 * Seuil de cadence (papillon, dos, crawl, brasse) : quelle distance par cycle garder pour aller plus vite en tournant plus vite.
 */
import { $, $$, tr, nb, val, ecrire, chrono, preparer, TAU, SOLEIL, LAGON, DOUX } from "./nage";
const police = (g: CanvasRenderingContext2D) => { g.font = "700 11px JetBrains Mono Variable, monospace"; g.textBaseline = "middle"; };
/* ——— Cadence : quelle distance par cycle faut-il garder ? ——— */
function majCadence() {
  const ca = val("k-ca"), da = val("k-da") / 100, cb = val("k-cb"), db = val("k-db") / 100, va = (ca * da) / 60, vb = (cb * db) / 60, seuil = (ca * da) / cb, e = 100 / vb - 100 / va;
  ecrire("kv-ca", nb(ca, ca % 1 ? 1 : 0) + " cycles/min"); ecrire("kv-da", nb(da, 2) + " m"); ecrire("kv-cb", nb(cb, cb % 1 ? 1 : 0) + " cycles/min"); ecrire("kv-db", nb(db, 2) + " m");
  ecrire("ko-a", nb(va, 3) + " m/s · " + chrono(100 / va)); ecrire("ko-b", nb(vb, 3) + " m/s · " + chrono(100 / vb)); ecrire("ko-seuil", nb(seuil, 3) + " m");
  const ec = da - seuil; ecrire("ko-marge", Math.abs(ec) < .001 ? "0 cm" : (ec > 0 ? "− " : "+ ") + nb(Math.abs(ec) * 100, 1) + " cm (" + nb((Math.abs(ec) / da) * 100, 1) + " %)");
  ecrire("ko-verdict", Math.abs(e) < .05 ? tr("B égale A.", "B matches A.") : e < 0 ? tr("B gagne ", "B gains ") + nb(-e, 1) + tr(" s aux 100 m : la distance par cycle reste au-dessus du seuil.", " s over 100 m: distance per cycle stays above the threshold.") : tr("B perd ", "B loses ") + nb(e, 1) + tr(" s aux 100 m : la distance par cycle est tombée sous le seuil.", " s over 100 m: distance per cycle has dropped below the threshold."));
  const { g, w, h } = preparer($<HTMLCanvasElement>("#c-cadence")), m = { g: 44, d: 14, h: 18, b: 30 }, X = (c: number) => m.g + ((c - 24) / 40) * (w - m.g - m.d), Y = (d: number) => h - m.b - ((d - .9) / 2.2) * (h - m.h - m.b); police(g);
  for (const d of [1, 1.5, 2, 2.5, 3]) { g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); g.moveTo(m.g, Y(d)); g.lineTo(w - m.d, Y(d)); g.stroke(); g.fillStyle = DOUX; g.textAlign = "right"; g.fillText(nb(d, 1), m.g - 6, Y(d)); }
  g.textAlign = "center"; for (const c of [30, 40, 50]) g.fillText(String(c), X(c), h - 14); g.textAlign = "right"; g.fillText("cycles/min", w - m.d, h - 14); g.textAlign = "left"; g.fillText(tr("m par cycle", "m per cycle"), m.g + 6, 9);
  g.save(); g.beginPath(); g.rect(m.g, m.h, w - m.g - m.d, h - m.h - m.b); g.clip(); g.strokeStyle = LAGON; g.lineWidth = 2.5; g.beginPath(); for (let c = 24; c <= 64; c++) { const y = Y((ca * da) / c); c > 24 ? g.lineTo(X(c), y) : g.moveTo(X(c), y); } g.stroke(); g.restore();
  for (const [n, c, d, k] of [["A", ca, da, SOLEIL], ["B", cb, db, e <= .05 ? "#fff" : "#ff9d2e"]] as [string, number, number, string][]) { const y = Math.max(m.h, Math.min(h - m.b, Y(d))); g.fillStyle = k; g.beginPath(); g.arc(X(c), y, 6, 0, TAU); g.fill(); g.textAlign = "center"; g.fillText(n, X(c), y - 15); }
}
["k-ca", "k-da", "k-cb", "k-db"].forEach((i) => $("#" + i).addEventListener("input", majCadence));
$$<HTMLButtonElement>("[data-essai-cadence]").forEach((b) => b.addEventListener("click", () => { const v = b.dataset.essaiCadence!.split(","); ["k-ca", "k-da", "k-cb", "k-db"].forEach((i, n) => ($<HTMLInputElement>("#" + i).value = v[n])); majCadence(); }));
majCadence(); addEventListener("resize", majCadence); document.fonts?.ready.then(majCadence);
