/** Petit traceur de courbes de chronos en SVG (plus haut = plus rapide), partagé par la progression et le comparateur. */
export interface Point { x: number; y: number; info: string; rp?: boolean }
export interface Serie { nom: string; classe: string; points: Point[] }
export interface Options { xMin: number; xMax: number; etiquetteX: (x: number) => string; pasX?: number[] }
/** Graduations au 1er janvier de chaque année (au plus ~6), ou chaque trimestre sur une période courte */
export function pasAnnees(xMin: number, xMax: number) {
  const pas: number[] = [];
  const ans = (xMax - xMin) / (365.25 * 864e5);
  if (ans < 2) { const d = new Date(xMin); d.setUTCDate(1); d.setUTCMonth(Math.ceil(d.getUTCMonth() / 3) * 3); for (; +d <= xMax; d.setUTCMonth(d.getUTCMonth() + 3)) if (+d >= xMin) pas.push(+d); return pas; }
  const saut = Math.ceil(ans / 6);
  for (let a = new Date(xMin).getUTCFullYear() + 1; Date.UTC(a, 0, 1) <= xMax; a += saut) pas.push(Date.UTC(a, 0, 1));
  return pas;
}

const NS = "http://www.w3.org/2000/svg";
export const chrono = (cs: number) => {
  const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return (m ? `${m}:${String(s).padStart(2, "0")}` : String(s)) + "." + String(c).padStart(2, "0");
};
const el = (nom: string, attrs: Record<string, string | number>, parent?: Element) => {
  const e = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
};

export function tracer(svg: SVGSVGElement, series: Serie[], o: Options) {
  // Repère à la taille réelle du dessin : le texte garde sa taille, du téléphone à l'écran large
  const W = Math.max(320, Math.round(svg.getBoundingClientRect().width || 760)), H = W < 560 ? 240 : 320, G = W < 560 ? 52 : 64, D = 18, HAUT = 26, BAS = 34;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const tous = series.flatMap((s) => s.points).filter((p) => p.x >= o.xMin && p.x <= o.xMax);
  if (!tous.length) { el("text", { x: W / 2, y: H / 2, "text-anchor": "middle", class: "c-vide" }, svg).textContent = document.documentElement.lang === "en" ? "No races in this period" : "Aucune course sur cette période"; return; }
  const min = Math.min(...tous.map((p) => p.y)), max = Math.max(...tous.map((p) => p.y));
  const marge = Math.max(15, (max - min) * 0.08);
  const y0 = min - marge, y1 = max + marge;
  const px = (x: number) => G + ((x - o.xMin) / Math.max(1, o.xMax - o.xMin)) * (W - G - D);
  const py = (y: number) => HAUT + ((y - y0) / (y1 - y0)) * (H - HAUT - BAS);
  // Grille : 4 temps de référence, graduations en x
  for (let i = 0; i <= 3; i++) {
    const y = min + ((max - min) * i) / 3;
    el("line", { x1: G, x2: W - D, y1: py(y), y2: py(y), class: "c-grille" }, svg);
    el("text", { x: G - 8, y: py(y) + 4, "text-anchor": "end", class: "c-lab" }, svg).textContent = chrono(Math.round(y));
  }
  const pas = o.pasX ?? Array.from({ length: 5 }, (_, i) => o.xMin + ((o.xMax - o.xMin) * i) / 4);
  for (const x of pas) el("text", { x: px(x), y: H - 10, "text-anchor": "middle", class: "c-lab" }, svg).textContent = o.etiquetteX(x);
  el("line", { x1: G, x2: W - D, y1: H - BAS + 6, y2: H - BAS + 6, class: "c-axe" }, svg);
  series.forEach((s, rang) => {
    const pts = s.points.filter((p) => p.x >= o.xMin && p.x <= o.xMax).sort((a, b) => a.x - b.x);
    if (!pts.length) return;
    const g = el("g", { class: `c-serie ${s.classe}` }, svg);
    // Ligne des records : meilleur temps à date (en escalier)
    let best = Infinity, d = "";
    for (const p of pts) {
      if (p.y < best) { d += d ? ` H${px(p.x)} V${py(p.y)}` : `M${px(p.x)} ${py(p.y)}`; best = p.y; }
    }
    d += ` H${px(pts[pts.length - 1].x)}`;
    el("path", { d, class: "c-record" }, g);
    for (const p of pts) {
      const c = el("circle", { cx: px(p.x), cy: py(p.y), r: p.rp ? 4.5 : 3, class: p.rp ? "c-pt c-pt--rp" : "c-pt" }, g);
      el("title", {}, c).textContent = p.info;
    }
    const m = pts.reduce((a, b) => (b.y < a.y ? b : a));
    el("text", { x: Math.min(px(m.x), W - D - 4), y: rang === 0 && series.length > 1 ? py(m.y) + 20 : py(m.y) - 9, "text-anchor": "end", class: "c-best" }, g).textContent = chrono(m.y);
  });
}
