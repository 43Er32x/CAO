/** Visuels de résultats à partager (PNG) : format portrait Instagram 1080×1350 et format aperçu de lien 1200×630. */
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { resultatCompetition, epreuveCourte, tempsCourt } from "./actus.mjs";

const x = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
let logo = "";
for (const p of ["public/logo-cao.png", "dist/client/logo-cao.png", new URL("../../public/logo-cao.png", import.meta.url)]) {
  try { logo = "data:image/png;base64," + readFileSync(p).toString("base64"); break; } catch {}
}
const F = "Barlow Condensed";
const NOIR = "#06080c", JAUNE = "#d4ff1e", CYAN = "#00e0ff", GRIS = "#8c97ab";
const MED = { 1: ["#f5b700", "#3d2c00"], 2: ["#c8d1dc", "#222c3a"], 3: ["#c97a3d", "#ffffff"] };

/** Coupe un texte en lignes d'environ n caractères (largeur moyenne des majuscules condensées). */
function lignes(t, n, max) {
  const mots = t.split(/\s+/), out = [];
  let l = "";
  for (const m of mots) { if ((l + " " + m).trim().length > n && l) { out.push(l); l = m; } else l = (l + " " + m).trim(); }
  if (l) out.push(l);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s*\S*$/, "") + "…"; }
  return out;
}
const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "");
const couloirs = (w, h) => Array.from({ length: 7 }, (_, i) => `<rect x="${((i + 1) * w) / 8}" y="0" width="2" height="${h}" fill="#ffffff" opacity=".045"/>`).join("");
const losange = (xx, y, w, h, fill) => `<polygon points="${xx + 14},${y} ${xx + w},${y} ${xx + w - 14},${y + h} ${xx},${y + h}" fill="${fill}"/>`;

function lignesResultats(r, n) {
  const liste = r.podiums.length ? r.podiums.map((p) => ({ ...p, badge: String(p.place) })) : r.records.map((p) => ({ ...p, badge: "RP" }));
  return liste.slice(0, n);
}

export function svgPortrait(r) {
  const W = 1080, H = 1350;
  const titre = lignes(r.titre.toUpperCase(), 17, 3);
  let y = 250;
  const tTitre = titre.map((l, i) => `<text x="70" y="${y + i * 112}" font-family="${F}" font-weight="900" font-style="italic" font-size="${l.length > 17 ? Math.floor((124 * 17) / l.length) : 124}" fill="${i === titre.length - 1 ? JAUNE : "#fff"}">${x(l)}</text>`).join("");
  y += (titre.length - 1) * 112 + 70;
  const sous = lignes(r.competition, 48, 2);
  const tSous = sous.map((l, i) => `<text x="70" y="${y + i * 46}" font-family="${F}" font-weight="600" font-size="38" fill="${GRIS}">${x(l)}</text>`).join("");
  y += sous.length * 46 + 40;
  // Médailles
  let med = "";
  const m = r.medailles, cases = [[1, m.o, "OR"], [2, m.a, "ARGENT"], [3, m.b, "BRONZE"]].filter((c) => c[1] > 0);
  cases.forEach(([p, n, lib], i) => { const xx = 70 + i * 210; med += losange(xx, y, 190, 150, MED[p][0]) + `<text x="${xx + 95}" y="${y + 98}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="100" fill="${MED[p][1]}">${n}</text><text x="${xx + 95}" y="${y + 135}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="26" letter-spacing="3" fill="${MED[p][1]}">${lib}</text>`; });
  if (r.records.length) { const xx = 70 + cases.length * 210; med += losange(xx, y, 250, 150, CYAN) + `<text x="${xx + 125}" y="${y + 98}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="100" fill="${NOIR}">${r.records.length}</text><text x="${xx + 125}" y="${y + 135}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="26" letter-spacing="3" fill="${NOIR}">RECORDS PERSOS</text>`; }
  if (cases.length || r.records.length) y += 205;
  // Lignes de résultats
  const reste = Math.max(2, Math.floor((H - 190 - y) / 92));
  const rows = lignesResultats(r, reste).map((p, i) => {
    const yy = y + i * 92, med2 = MED[p.place] && p.badge !== "RP" ? MED[p.place] : [CYAN, NOIR];
    return `<rect x="70" y="${yy + 84}" width="${W - 140}" height="2" fill="#fff" opacity=".08"/>` + losange(70, yy + 12, 74, 62, med2[0]) +
      `<text x="107" y="${yy + 59}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${p.badge === "RP" ? 32 : 44}" fill="${med2[1]}">${p.badge}</text>` +
      `<text x="172" y="${yy + 46}" font-family="${F}" font-weight="900" font-style="italic" font-size="46" fill="#fff">${x(r.court(p.nom).toUpperCase())}</text>` +
      `<text x="172" y="${yy + 76}" font-family="${F}" font-weight="600" font-size="28" fill="${GRIS}">${x(epreuveCourte(p.epreuve))}${p.badge === "RP" ? x(` · ancien record ${tempsCourt(p.ancien)}`) : ""}</text>` +
      `<text x="${W - 70}" y="${yy + 60}" text-anchor="end" font-family="${F}" font-weight="700" font-size="58" fill="${JAUNE}">${x(tempsCourt(p.temps))}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${NOIR}"/>${couloirs(W, H)}
  <polygon points="${W * 0.62},0 ${W * 0.64},0 ${W * 0.38},${H} ${W * 0.36},${H}" fill="${CYAN}" opacity=".08"/>
  <rect width="${W}" height="16" fill="${JAUNE}"/>
  <text x="70" y="112" font-family="${F}" font-weight="700" font-size="32" letter-spacing="6" fill="${CYAN}">▶ RÉSULTATS FFN · ${x(dateFr(r.date).toUpperCase())}</text>
  ${tTitre}${tSous}${med}${rows}
  <rect x="0" y="${H - 130}" width="${W}" height="130" fill="#000"/>
  ${logo ? `<image x="70" y="${H - 108}" width="86" height="86" href="${logo}" xlink:href="${logo}"/>` : ""}
  <text x="180" y="${H - 58}" font-family="${F}" font-weight="900" font-style="italic" font-size="52" fill="#fff">CAO NATATION</text>
  <text x="180" y="${H - 24}" font-family="${F}" font-weight="600" font-size="26" fill="${GRIS}">CA Orsay · Structure FFN 514</text>
  <text x="${W - 70}" y="${H - 52}" text-anchor="end" font-family="${F}" font-weight="700" font-size="28" fill="${JAUNE}">${r.nageurs.length} NAGEURS · ${r.courses.length} COURSES</text>
</svg>`;
}

export function svgApercu(r) {
  const W = 1200, H = 630;
  const titre = lignes(r.titre.toUpperCase(), 20, 3);
  const tTitre = titre.map((l, i) => `<text x="60" y="${200 + i * 96}" font-family="${F}" font-weight="900" font-style="italic" font-size="${l.length > 20 ? Math.floor((104 * 20) / l.length) : 104}" fill="${i === titre.length - 1 ? JAUNE : "#fff"}">${x(l)}</text>`).join("");
  const yS = 200 + (titre.length - 1) * 96 + 64;
  const m = r.medailles;
  const cases = [[1, m.o], [2, m.a], [3, m.b]].filter((c) => c[1] > 0);
  const med = cases.map(([p, n], i) => losange(60 + i * 140, yS + 40, 124, 96, MED[p][0]) + `<text x="${122 + i * 140}" y="${yS + 113}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="70" fill="${MED[p][1]}">${n}</text>`).join("") +
    (r.records.length ? losange(60 + cases.length * 140, yS + 40, 220, 96, CYAN) + `<text x="${170 + cases.length * 140}" y="${yS + 100}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="52" fill="${NOIR}">${r.records.length} RP</text>` : "");
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${NOIR}"/>${couloirs(W, H)}
  <rect width="${W}" height="12" fill="${JAUNE}"/>
  <text x="60" y="90" font-family="${F}" font-weight="700" font-size="28" letter-spacing="5" fill="${CYAN}">▶ RÉSULTATS FFN · ${x(dateFr(r.date).toUpperCase())}</text>
  ${tTitre}
  <text x="60" y="${yS}" font-family="${F}" font-weight="600" font-size="32" fill="${GRIS}">${x(lignes(r.competition, 60, 1)[0])}</text>
  ${med}
  ${logo ? `<image x="${W - 150}" y="${H - 150}" width="96" height="96" href="${logo}" xlink:href="${logo}"/>` : ""}
  <text x="${W - 170}" y="${H - 90}" text-anchor="end" font-family="${F}" font-weight="900" font-style="italic" font-size="44" fill="#fff">CAO NATATION</text>
</svg>`;
}

const cache = new Map();
export async function visuelPng(idcpt, format = "portrait") {
  const r = resultatCompetition(idcpt);
  if (!r) return null;
  const cle = `${idcpt}|${format}|${r.courses.length}|${r.records.length}|${r.podiums.length}`;
  if (cache.has(cle)) return cache.get(cle);
  const png = await sharp(Buffer.from(format === "apercu" ? svgApercu(r) : svgPortrait(r))).png({ compressionLevel: 9 }).toBuffer();
  if (cache.size > 200) cache.clear();
  cache.set(cle, png);
  return png;
}
