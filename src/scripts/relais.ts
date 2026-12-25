/** Relais entre les deux bras, lu sur une vidéo de profil (dos, crawl). */
import { $$, tr, nb, ecrire, lire, signe } from "./nage";
/* ——— Relais des bras : délai = (début de traction d'un bras − fin de poussée de l'autre) / images par seconde ——— */
function majRelais() {
  const fps = lire("vf"), ok = fps !== null && fps >= 10, x = (id: string) => (ok ? lire(id) : null), e = (a: string, b: string) => { const p = x(a), q = x(b); return p === null || q === null ? null : (q - p) / fps!; };
  const g = e("v-fd", "v-tg"), d = e("v-fg", "v-td"), cy = e("v-e1", "v-e2"), demi = e("v-e1", "v-eg"), S = (y: number | null) => (y === null ? "–" : signe(y, 2) + " s");
  ecrire("vo-g", S(g)); ecrire("vo-d", S(d)); ecrire("vo-c", cy !== null && cy > 0 ? nb(cy, 2) + " s, " + nb(60 / cy, 1) + " cycles/min" : "–"); ecrire("vo-m", cy !== null && cy > 0 && demi !== null ? nb((demi / cy) * 100) + tr(" % du cycle", "% of the cycle") : "–");
  ecrire("vd", g === null || d === null ? tr("Remplis les deux côtés pour les comparer.", "Fill in both sides to compare them.") : Math.abs(g - d) <= 2.5 / fps! ? tr("Les deux relais se ressemblent, à la précision de la vidéo.", "Both handovers match, within video precision.") : tr("Le relais vers le bras ", "The handover to the ") + (g > d ? tr("gauche", "left") : tr("droit", "right")) + tr(" est plus long. Regarde si une main s'attarde à la cuisse ou si l'autre tarde à prendre appui, sur trois cycles.", " arm takes longer. Over three cycles, see whether one hand lingers at the thigh or the other is slow to catch."));
}
$$("[data-relais]").forEach((e) => e.addEventListener("input", majRelais));
majRelais();
