/** Visuels de résultats à partager (PNG) : format carré Instagram 1080×1080 et format aperçu de lien 1200×630. */
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { db } from "./db.mjs";
import { resultatCompetition, derniereCompetitionNageur, epreuveCourte, tempsCourt, ecart } from "./actus.mjs";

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
  // Format Instagram carré 1:1 (1080×1080) : titre sur 2 lignes au plus, compétition sur 1 ligne, bilan, puis les meilleurs résultats
  const W = 1080, H = 1080;
  // Titre entier : 2 lignes en grand, sinon 3 lignes plus petites
  let tc = 18, tp = 104, tl = 96, titre = lignes(r.titre.toUpperCase(), tc, 9);
  if (titre.length > 2) { tc = 22; tp = 86; tl = 80; titre = lignes(r.titre.toUpperCase(), tc, 3); }
  let y = 200;
  const tTitre = titre.map((l, i) => `<text x="70" y="${y + i * tl}" font-family="${F}" font-weight="900" font-style="italic" font-size="${l.length > tc ? Math.floor((tp * tc) / l.length) : tp}" fill="${i === titre.length - 1 ? JAUNE : "#fff"}">${x(l)}</text>`).join("");
  y += (titre.length - 1) * tl + 54;
  const sous = lignes(r.competition, 52, 1);
  const tSous = sous.map((l, i) => `<text x="70" y="${y + i * 42}" font-family="${F}" font-weight="600" font-size="34" fill="${GRIS}">${x(l)}</text>`).join("");
  y += sous.length * 42 + 26;
  // Médailles et records persos
  let med = "";
  const m = r.medailles, cases = [[1, m.o, "OR"], [2, m.a, "ARGENT"], [3, m.b, "BRONZE"]].filter((c) => c[1] > 0);
  cases.forEach(([p, n, lib], i) => { const xx = 70 + i * 188; med += losange(xx, y, 170, 118, MED[p][0]) + `<text x="${xx + 85}" y="${y + 76}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="78" fill="${MED[p][1]}">${n}</text><text x="${xx + 85}" y="${y + 106}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="22" letter-spacing="3" fill="${MED[p][1]}">${lib}</text>`; });
  if (r.records.length) { const xx = 70 + cases.length * 188; med += losange(xx, y, 240, 118, CYAN) + `<text x="${xx + 120}" y="${y + 76}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="78" fill="${NOIR}">${r.records.length}</text><text x="${xx + 120}" y="${y + 106}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="22" letter-spacing="3" fill="${NOIR}">RECORDS PERSOS</text>`; }
  if (cases.length || r.records.length) y += 150;
  // Lignes de résultats : autant que la place le permet (3 au moins)
  const RH = 82;
  // Podiums d'abord, puis les records persos les plus nets pour remplir le carré
  const vus = new Set(r.podiums.map((p) => p.iuf + p.epreuve));
  const tous = [...r.podiums.map((p) => ({ ...p, badge: String(p.place) })),
    ...r.records.filter((p) => !vus.has(p.iuf + p.epreuve)).sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0)).map((p) => ({ ...p, badge: "RP" }))];
  let reste = Math.max(3, Math.floor((H - 135 - y) / RH));
  if (tous.length > reste) reste = Math.max(3, Math.floor((H - 135 - y - 30) / RH));
  const rows = tous.slice(0, reste).map((p, i) => {
    const yy = y + i * RH, med2 = MED[p.place] && p.badge !== "RP" ? MED[p.place] : [CYAN, NOIR];
    return `<rect x="70" y="${yy + 76}" width="${W - 140}" height="2" fill="#fff" opacity=".08"/>` + losange(70, yy + 10, 70, 58, med2[0]) +
      `<text x="105" y="${yy + 54}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${p.badge === "RP" ? 30 : 40}" fill="${med2[1]}">${p.badge}</text>` +
      `<text x="164" y="${yy + 42}" font-family="${F}" font-weight="900" font-style="italic" font-size="42" fill="#fff">${x(r.court(p.nom).toUpperCase())}</text>` +
      `<text x="164" y="${yy + 70}" font-family="${F}" font-weight="600" font-size="26" fill="${GRIS}">${x(epreuveCourte(p.epreuve))}${p.badge === "RP" ? x(` · ancien record ${tempsCourt(p.ancien)}`) : ""}</text>` +
      `<text x="${W - 70}" y="${yy + 55}" text-anchor="end" font-family="${F}" font-weight="700" font-size="54" fill="${JAUNE}">${x(tempsCourt(p.temps))}</text>`;
  }).join("") + (tous.length > reste ? `<text x="70" y="${y + reste * RH + 30}" font-family="${F}" font-weight="600" font-size="26" fill="${GRIS}">+ ${tous.length - reste} autre(s) sur le site</text>` : "");
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${NOIR}"/>${couloirs(W, H)}
  <polygon points="${W * 0.62},0 ${W * 0.64},0 ${W * 0.38},${H} ${W * 0.36},${H}" fill="${CYAN}" opacity=".08"/>
  <rect width="${W}" height="16" fill="${JAUNE}"/>
  <text x="70" y="100" font-family="${F}" font-weight="700" font-size="30" letter-spacing="6" fill="${CYAN}">▶ RÉSULTATS FFN · ${x(dateFr(r.date).toUpperCase())}</text>
  ${tTitre}${tSous}${med}${rows}
  <rect x="0" y="${H - 120}" width="${W}" height="120" fill="#000"/>
  ${logo ? `<image x="70" y="${H - 100}" width="80" height="80" href="${logo}" xlink:href="${logo}"/>` : ""}
  <text x="172" y="${H - 54}" font-family="${F}" font-weight="900" font-style="italic" font-size="48" fill="#fff">CAO NATATION</text>
  <text x="172" y="${H - 22}" font-family="${F}" font-weight="600" font-size="24" fill="${GRIS}">CA Orsay · Structure FFN 514</text>
  <text x="${W - 70}" y="${H - 48}" text-anchor="end" font-family="${F}" font-weight="700" font-size="26" fill="${JAUNE}">${r.nageurs.length} NAGEURS · ${r.courses.length} COURSES</text>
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

/** Visuel « ma dernière compétition » d'un nageur (prénom + initiale du nom seulement). */
export function svgNageur(d, format = "portrait") {
  const portrait = format !== "apercu";
  // Format Instagram carré 1:1 (1080×1080), et format aperçu de lien 1200×630
  const W = portrait ? 1080 : 1200, H = portrait ? 1080 : 630, M = portrait ? 70 : 60;
  const nom = d.qui.toUpperCase();
  // Avatar (photo de profil vérifiée) : rond à gauche du nom, le nom se réduit pour tenir
  const R = portrait ? 92 : 68, decal = d.avatar ? 2 * R + 34 : 0;
  const car = portrait ? 11 * (1 - decal / (W - 2 * M)) : 14 * (1 - decal / (W - 2 * M));
  const taille = portrait ? Math.min(150, Math.floor((150 * car) / Math.max(car, nom.length))) : Math.min(110, Math.floor((110 * car) / Math.max(car, nom.length)));
  let y = portrait ? 250 : 185, s = "";
  if (d.avatar) {
    // Avatar sous le surtitre, nom centré verticalement sur l'avatar
    const cx = M + R, cy = (portrait ? 160 : 112) + R;
    s += `<defs><clipPath id="av"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs><image x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" preserveAspectRatio="xMidYMid slice" clip-path="url(#av)" href="${d.avatar}" xlink:href="${d.avatar}"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${JAUNE}" stroke-width="${portrait ? 6 : 5}"/>`;
    y = Math.round(cy + taille * 0.36);
    s += `<text x="${M + decal}" y="${y}" font-family="${F}" font-weight="900" font-style="italic" font-size="${taille}" fill="#fff">${x(nom)}</text>`;
    y = Math.max(y + (portrait ? 64 : 52), cy + R + (portrait ? 58 : 46));
  } else {
    s += `<text x="${M}" y="${y}" font-family="${F}" font-weight="900" font-style="italic" font-size="${taille}" fill="#fff">${x(nom)}</text>`;
    y += portrait ? 64 : 52;
  }
  const serre = portrait && d.lignes.length >= 4; // beaucoup de courses : en-tête plus compact
  // Compétition (1 à 2 lignes), puis le lieu et le bassin sur leur propre ligne, toujours visibles
  const sous = lignes(d.competition, portrait ? 52 : 64, portrait && !serre ? 2 : 1);
  s += sous.map((l, i) => `<text x="${M}" y="${y + i * 44}" font-family="${F}" font-weight="600" font-size="${portrait ? 36 : 32}" fill="${GRIS}">${x(l)}</text>`).join("");
  y += sous.length * 44;
  const ou = [d.lieu, d.bassin ? `bassin ${d.bassin} m` : ""].filter(Boolean).join(" · ");
  if (ou) {
    const e = portrait ? 1.45 : 1.3; // repère de lieu dessiné (pas d'emoji : la police du rendu n'en a pas)
    s += `<path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" fill="${CYAN}" transform="translate(${M - 4} ${y - 31}) scale(${e})"/>` +
      `<text x="${M + 34}" y="${y}" font-family="${F}" font-weight="700" font-size="${portrait ? 36 : 32}" fill="#fff">${x(ou)}</text>`;
    y += 44;
  }
  y += portrait ? (serre ? 14 : 30) : 20;
  // Pastilles : médailles et records perso
  const m = d.medailles, cases = [[1, m.o, "OR"], [2, m.a, "ARGENT"], [3, m.b, "BRONZE"]].filter((c) => c[1] > 0);
  const lh = portrait ? (serre ? 96 : 130) : 84, lw = portrait ? (serre ? 140 : 170) : 120;
  cases.forEach(([p, n, lib], i) => { const xx = M + i * (lw + 18); s += losange(xx, y, lw, lh, MED[p][0]) + `<text x="${xx + lw / 2}" y="${y + lh * 0.62}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${portrait ? Math.round(lh * 0.65) : 56}" fill="${MED[p][1]}">${n}</text>` + (portrait ? `<text x="${xx + lw / 2}" y="${y + lh - 14}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="${serre ? 20 : 24}" letter-spacing="3" fill="${MED[p][1]}">${lib}</text>` : ""); });
  if (d.records) { const xx = M + cases.length * (lw + 18), w = portrait ? (serre ? 220 : 250) : 190; s += losange(xx, y, w, lh, CYAN) + `<text x="${xx + w / 2}" y="${y + lh * 0.62}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${portrait ? Math.round(lh * 0.65) : 52}" fill="${NOIR}">${portrait ? d.records : d.records + " RP"}</text>` + (portrait ? `<text x="${xx + w / 2}" y="${y + lh - 14}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="${serre ? 20 : 24}" letter-spacing="3" fill="${NOIR}">${d.records > 1 ? "RECORDS PERSOS" : "RECORD PERSO"}</text>` : ""); }
  if (cases.length || d.records) y += lh + (portrait ? (serre ? 34 : 60) : 0);
  if (portrait) {
    const bas = H - 150, n = d.lignes.length;
    // Hauteur de ligne : 96 px si ça tient, sinon réduite (au moins 5 courses visibles, 6 si possible)
    let rh = 96;
    if (n * rh > bas - y) rh = Math.max(62, Math.floor((bas - y - (n > 6 ? 40 : 0)) / Math.min(n, 6)));
    const k = rh / 96;
    let reste = Math.floor((bas - y) / rh);
    if (n > reste) reste = Math.floor((bas - y - 40) / rh);
    const liste = d.lignes.slice(0, Math.max(2, reste));
    const fs = (v) => Math.round(v * Math.max(k, 0.72));
    s += liste.map((p, i) => {
      const yy = y + i * rh, med2 = p.place <= 3 && !p.relais ? MED[p.place] : ["#1b2330", "#fff"];
      const bh = Math.round(64 * k), bw = Math.round(80 * Math.max(k, 0.8));
      return `<rect x="${M}" y="${yy + rh - 10}" width="${W - 2 * M}" height="2" fill="#fff" opacity=".08"/>` + losange(M, yy + Math.round(12 * k), bw, bh, med2[0]) +
        `<text x="${M + bw / 2}" y="${yy + Math.round(12 * k) + bh * 0.72}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${fs(40)}" fill="${med2[1]}">${p.place}${p.place === 1 ? "re" : "e"}</text>` +
        `<text x="${M + bw + 24}" y="${yy + Math.round(48 * k)}" font-family="${F}" font-weight="900" font-style="italic" font-size="${fs(44)}" fill="#fff">${x(epreuveCourte(p.epreuve).toUpperCase())}</text>` +
        `<text x="${M + bw + 24}" y="${yy + Math.round(78 * k)}" font-family="${F}" font-weight="600" font-size="${fs(27)}" fill="${p.rp ? CYAN : GRIS}">${x(p.rp ? `RECORD PERSO · −${ecart(p.rp.gain)} (avant ${tempsCourt(p.rp.ancien)})` : `${p.phase ?? ""}${p.points ? ` · ${p.points} pts` : ""}`)}</text>` +
        `<text x="${W - M}" y="${yy + Math.round(62 * k)}" text-anchor="end" font-family="${F}" font-weight="700" font-size="${fs(58)}" fill="${JAUNE}">${x(tempsCourt(p.temps))}</text>`;
    }).join("");
    if (n > liste.length) s += `<text x="${M}" y="${y + liste.length * rh + 30}" font-family="${F}" font-weight="600" font-size="28" fill="${GRIS}">+ ${n - liste.length} autre(s) course(s)</text>`;
  } else {
    const best = d.lignes.find((l) => l.rp) ?? d.lignes[0];
    if (best) s += `<text x="${W - M}" y="${H - 175}" text-anchor="end" font-family="${F}" font-weight="700" font-size="30" fill="${GRIS}">${x(epreuveCourte(best.epreuve).toUpperCase())}</text><text x="${W - M}" y="${H - 110}" text-anchor="end" font-family="${F}" font-weight="700" font-size="76" fill="${JAUNE}">${x(tempsCourt(best.temps))}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${NOIR}"/>${couloirs(W, H)}
  <polygon points="${W * 0.62},0 ${W * 0.64},0 ${W * 0.38},${H} ${W * 0.36},${H}" fill="${d.sexe === "F" ? "#ff2a3d" : CYAN}" opacity=".08"/>
  <rect width="${W}" height="${portrait ? 16 : 12}" fill="${JAUNE}"/>
  <text x="${M}" y="${portrait ? 112 : 84}" font-family="${F}" font-weight="700" font-size="${portrait ? 32 : 28}" letter-spacing="6" fill="${CYAN}">▶ DERNIÈRE COMPÉTITION · ${x(dateFr(d.date).toUpperCase())}</text>
  ${s}
  ${portrait ? `<rect x="0" y="${H - 130}" width="${W}" height="130" fill="#000"/>` : ""}
  ${logo ? `<image x="${M}" y="${H - (portrait ? 108 : 120)}" width="${portrait ? 86 : 80}" height="${portrait ? 86 : 80}" href="${logo}" xlink:href="${logo}"/>` : ""}
  <text x="${M + 110}" y="${H - (portrait ? 58 : 70)}" font-family="${F}" font-weight="900" font-style="italic" font-size="${portrait ? 52 : 44}" fill="#fff">CAO NATATION</text>
  <text x="${M + 110}" y="${H - (portrait ? 24 : 38)}" font-family="${F}" font-weight="600" font-size="26" fill="${GRIS}">CA Orsay · Structure FFN 514</text>
${portrait ? `  <text x="${W - M}" y="${H - 52}" text-anchor="end" font-family="${F}" font-weight="700" font-size="28" fill="${JAUNE}">${d.lignes.length} COURSE${d.lignes.length > 1 ? "S" : ""}</text>` : ""}
</svg>`;
}

/** Photo de profil utilisable sur le visuel : mêmes règles que sur le site (fiche liée et vérifiée, majeur, non masquée) */
async function avatarDe(iuf) {
  try {
    const p = db.prepare(`SELECT p.photo FROM profils p JOIN nageurs n ON n.iuf = p.iuf WHERE p.iuf = ? AND p.photo IS NOT NULL AND n.masque = 0 AND n.annee <= ?
      AND EXISTS (SELECT 1 FROM liaisons l WHERE l.iuf = p.iuf AND l.statut = 'valide')`).get(iuf, new Date().getFullYear() - 18);
    if (!p) return null;
    const fichier = join(dirname(process.env.CAO_DB ?? "/srv/cao/data/cao.db"), "photos", `${iuf}.webp`);
    const jpg = await sharp(readFileSync(fichier)).resize(320, 320, { fit: "cover" }).jpeg({ quality: 85 }).toBuffer();
    return { version: p.photo, uri: "data:image/jpeg;base64," + jpg.toString("base64") };
  } catch { return null; }
}

export async function visuelNageurPng(iuf, format = "portrait") {
  const d = derniereCompetitionNageur(iuf);
  if (!d) return null;
  const av = await avatarDe(iuf);
  d.avatar = av?.uri ?? null;
  const cle = `n${iuf}|${d.idcpt}|${format}|${d.lignes.length}|${d.records}|${av?.version ?? 0}`;
  if (cache.has(cle)) return cache.get(cle);
  const png = await sharp(Buffer.from(svgNageur(d, format))).png({ compressionLevel: 9 }).toBuffer();
  if (cache.size > 200) cache.clear();
  cache.set(cle, png);
  return png;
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
