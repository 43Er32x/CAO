/**
 * Outils communs aux simulateurs de nage (crawl et brasse) : textes FR / EN, toiles, interpolation des gestes, dessin du corps et de l'eau, boutons à choix.
 */
export const EN = document.documentElement.lang === "en";
export const tr = (fr: string, en: string) => (EN ? en : fr);
export const nb = (n: number, d = 0) => n.toLocaleString(EN ? "en-GB" : "fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
export const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
export const val = (id: string) => Number($<HTMLInputElement>("#" + id).value);
export const ecrire = (id: string, s: string) => { const e = document.getElementById(id); if (e && e.textContent !== s) e.textContent = s; };
export const chrono = (s: number) => { const c = Math.round(s * 100), m = Math.floor(c / 6000), r = (c % 6000) / 100; return m ? m + ":" + (r < 10 ? "0" : "") + r.toFixed(2) : r.toFixed(2); };
/** Temps issu d'un modèle : arrondi à la seconde, pour ne pas faire croire à une mesure */
export const autour = (s: number) => { const r = Math.round(s); return "≈ " + (r >= 60 ? Math.floor(r / 60) + " min " + String(r % 60).padStart(2, "0") : r + " s"); };
/** Écart aux 100 m à puissance égale, en clair */
export const ecartCent = (gain: number, qui: string) => (Math.abs(gain) < .5 ? tr("À puissance égale, moins d'une seconde d'écart aux 100 m avec ", "At equal power, less than a second apart over 100 m from ") + qui + "." : tr("À puissance égale, environ ", "At equal power, about ") + nb(Math.abs(gain)) + tr(" s de ", " s ") + (gain > 0 ? tr("moins", "faster") : tr("plus", "slower")) + tr(" aux 100 m que ", " over 100 m than ") + qui + tr(". C'est une estimation du modèle.", ". This is an estimate from the model."));
export const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const RAD = Math.PI / 180, TAU = Math.PI * 2;
export const SOLEIL = "#d4ff1e", LAGON = "#00e0ff", CORAIL = "#ff2a3d", DOUX = "#8c97ab";
/** Toile nette sur tous les écrans : renvoie le contexte et la taille en pixels CSS */
export function preparer(c: HTMLCanvasElement) {
  const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const g = c.getContext("2d")!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  return { g, w, h };
}

/* ——— Interpolation monotone (PCHIP) : passe par les positions clés sans jamais dépasser ——— */
export function courbe(xs: number[], ys: number[]) {
  const n = xs.length, d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const pente = (a: number, b: number) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  const m = ys.map((_, i) => (i === 0 || i === n - 1 ? pente(d[n - 2], d[0]) : pente(d[i - 1], d[i])));
  return (x: number) => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, u = 1 - t;
    return ys[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + ys[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
}

export const mod = (x: number, m = 1) => ((x % m) + m) % m;

export type Pt = [number, number];
export const vers = (o: Pt, deg: number, l: number): Pt => [o[0] + Math.cos(deg * RAD) * l, o[1] - Math.sin(deg * RAD) * l];
/* ——— Dessin ——— */
export const SURFACE = .07;
export type Vue = { g: CanvasRenderingContext2D; e: number; ox: number; oy: number };
export const px = (v: Vue, p: Pt): Pt => [v.ox + p[0] * v.e, v.oy - p[1] * v.e];
export function fleche(v: Vue, a: Pt, b: Pt, coul: string) {
  const [ax, ay] = px(v, a), [bx, by] = px(v, b), an = Math.atan2(by - ay, bx - ax), g = v.g;
  if (Math.hypot(bx - ax, by - ay) < 6) return;
  g.strokeStyle = g.fillStyle = coul; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  g.beginPath(); g.moveTo(bx + Math.cos(an) * 9, by + Math.sin(an) * 9); g.lineTo(bx + Math.cos(an + 2.4) * 8, by + Math.sin(an + 2.4) * 8); g.lineTo(bx + Math.cos(an - 2.4) * 8, by + Math.sin(an - 2.4) * 8); g.fill();
}
export function eau(v: Vue, w: number, h: number, avance: number) {
  const g = v.g, y0 = v.oy - SURFACE * v.e, gr = g.createLinearGradient(0, y0, 0, h);
  g.fillStyle = "#0a1424"; g.fillRect(0, 0, w, h);
  gr.addColorStop(0, "#0d5fae"); gr.addColorStop(.35, "#0a3b7c"); gr.addColorStop(1, "#041632");
  const onde = (x: number) => y0 + Math.sin(x / 38 + avance * 5) * 2.2 + Math.sin(x / 17 + avance * 8) * 1.1;
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, onde(x)); g.lineTo(w, h); g.fill();
  return () => { // Ce qui est sous l'eau prend sa couleur : on voit d'un coup d'œil ce qui sort
    g.fillStyle = "rgba(8,74,150,.12)"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, onde(x)); g.lineTo(w, h); g.fill();
    g.strokeStyle = "rgba(124,240,255,.75)"; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 6) x ? g.lineTo(x, onde(x)) : g.moveTo(x, onde(x)); g.stroke(); };
}
export const PEAU = "#f0c3a0";
/** Groupe de boutons à choix unique */
export function choix(nom: string, agir: (v: string) => void) {
  const bs = $$<HTMLButtonElement>("[data-" + nom + "]");
  bs.forEach((b) => b.addEventListener("click", () => { bs.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); agir(b.getAttribute("data-" + nom)!); }));
}
/** Bouton « Figer sur le défaut » : arrête l'animation à l'instant où le défaut se voit le mieux */
export function figer(quand: Record<string, number>, aller: (x: number) => void) {
  const b = $<HTMLButtonElement>("#b-fige"); let d = "";
  $$("[data-defaut]").forEach((e) => e.addEventListener("click", () => { d = e.dataset.defaut ?? ""; b.hidden = !(d in quand); }));
  b.addEventListener("click", () => { aller(quand[d]); $("#ecrans").scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" }); });
}
export const poser = (id: string, v: number) => { const e = $<HTMLInputElement>("#" + id); e.value = String(Math.round(Math.max(Number(e.min), Math.min(Number(e.max), v)))); };
/** Zone à observer quand un défaut est montré : cercle orange, posé par-dessus le nageur */
export const ORANGE = "#ff8a00";
export function zone(v: Vue, p: Pt, r: number) {
  const [x, y] = px(v, p), g = v.g; g.save();
  g.fillStyle = "rgba(255,138,0,.16)"; g.beginPath(); g.arc(x, y, r * v.e, 0, TAU); g.fill();
  g.strokeStyle = "rgba(6,8,12,.55)"; g.lineWidth = 5; g.stroke(); g.strokeStyle = ORANGE; g.lineWidth = 3; g.stroke(); g.restore();
}
/** Nombre saisi (virgule acceptée), ou null si le champ est vide ou illisible */
export const lire = (id: string) => { const s = $<HTMLInputElement>("#" + id).value.trim().replace(",", "."); return s === "" || !Number.isFinite(Number(s)) ? null : Number(s); };
/** Nombre avec son signe, « + » compris */
export const signe = (x: number, d: number) => { const s = nb(Math.abs(x), d); return (Number(Math.abs(x).toFixed(d)) === 0 ? "" : x > 0 ? "+" : "−") + s; };
