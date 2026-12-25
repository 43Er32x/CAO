/** Accueil des 4 nages : vitesse à puissance utile égale, v = (P / K)^(1/3), avec la traînée estimée de chaque nage (Gatta et al., 2015). */
import { $, tr, nb, val, ecrire, chrono } from "./nage";
const TRAINEE: [string, number][] = [[tr("Dos", "Backstroke"), 26.9], [tr("Papillon", "Butterfly"), 28.5], [tr("Crawl", "Front crawl"), 30], [tr("Brasse", "Breaststroke"), 37.5]];
const boite = $("#n-barres"), lignes = TRAINEE.map(([nom], i) => { const l = document.createElement("div"); l.className = "barre" + (i ? "" : " barre--1"); const s = document.createElement("span"), b = document.createElement("i"), x = document.createElement("b"); s.textContent = nom; l.append(s, b, x); boite.append(l); return { b, x }; });
function maj() {
  const P = val("n-puis"); ecrire("n-p", nb(P) + " W");
  TRAINEE.forEach(([, K], i) => { const v = Math.cbrt(P / K); lignes[i].b.style.width = (v / 2.15) * 100 + "%"; lignes[i].x.textContent = nb(v, 2) + " m/s · 100 m " + tr("en ", "in ") + chrono(100 / v); });
}
$("#n-puis").addEventListener("input", maj); maj();
