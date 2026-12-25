/** Axe d'entrée des mains, lu sur une vidéo du dessus (dos, crawl). */
import { $$, tr, nb, ecrire, lire, signe } from "./nage";
/* ——— Axe d'entrée : échelle = largeur de paume (cm / pixels), + vers l'extérieur, − vers le milieu du corps ——— */
function majAxe() {
  const moyennes: number[] = [];
  const cm = lire("x-cm"), pix = lire("x-px"), ok = cm !== null && pix !== null && cm > 0 && pix > 0;
  for (const c of ["d", "g"]) {
    const x = [1, 2, 3].map((i) => lire("x-" + c + i)).filter((y): y is number => y !== null), moy = x.reduce((a, b) => a + b, 0) / x.length, o = ok && x.length ? (moy * cm!) / pix! : null;
    if (o !== null) moyennes.push(o);
    ecrire("xo-" + c, o === null ? "–" : signe(o, 1) + " cm"); const seuil = (cm ?? 8) / 2;
    ecrire("xv-" + c, o === null ? tr("À compléter", "To fill in") : o < -seuil * 2 ? tr("Nettement vers le milieu du corps : vise plus large.", "Clearly towards the body line: aim wider.") : o < -seuil / 2 ? tr("Un peu vers le milieu du corps.", "Slightly towards the body line.") : o <= seuil ? tr("Près de l'axe.", "Close to the line.") : tr("À l'extérieur : surveille ta distance par cycle.", "Outside the line: watch your distance per cycle."));
  }
  if (!document.getElementById("xo-l")) return;
  const ep = lire("x-ep");
  ecrire("xo-l", ep !== null && ep > 0 && moyennes.length === 2 ? tr("Tes deux entrées sont espacées de ", "Your two entries are ") + nb(ep + moyennes[0] + moyennes[1], 1) + tr(" cm, pour des épaules à ", " cm apart, for shoulders at ") + nb(ep, ep % 1 ? 1 : 0) + " cm." : tr("Remplis les deux mains pour connaître la largeur entre tes entrées.", "Fill in both hands to get the width between your entries."));
}
$$("[data-axe]").forEach((e) => e.addEventListener("input", majAxe));
majAxe();
