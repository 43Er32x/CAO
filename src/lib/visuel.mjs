/** Visuels de résultats à partager (PNG), aux dimensions d'Instagram. */
import { CLUB_FFN } from "./ffn.mjs";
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

/**
 * Formats Instagram (largeur 1080) : publication 4:5 (1080×1350), story 9:16 (1080×1920), carré 1:1 (1080×1080, aussi pour l'aperçu des liens et l'accueil).
 * Story : 250 px libres en haut et en bas, là où l'appli pose son interface. La grille du profil rogne le 4:5 de 34 px par côté : la marge est de 70.
 */
export const FORMATS = { publication: { H: 1350, marge: 0 }, story: { H: 1920, marge: 250 }, carre: { H: 1080, marge: 0 } };
export const formatDe = (f) => (Object.hasOwn(FORMATS, f ?? "") ? f : "carre");
const W = 1080, M = 70;

/** Fond, bandeau du club et contenu : le contenu est dessiné dans un cadre de hauteur h, décalé sous la zone réservée de la story */
function cadre(format, { accent, surtitre, contenu, droite }) {
  const { H, marge } = FORMATS[format], h = H - 2 * marge;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${NOIR}"/>${couloirs(W, H)}
  <polygon points="${W * 0.62},0 ${W * 0.64},0 ${W * 0.38},${H} ${W * 0.36},${H}" fill="${accent}" opacity=".08"/>
  <rect width="${W}" height="16" fill="${JAUNE}"/>
  <defs><filter id="noir" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="1.12" intercept="-.12"/><feFuncG type="linear" slope="1.12" intercept="-.12"/><feFuncB type="linear" slope="1.12" intercept="-.12"/></feComponentTransfer></filter></defs>
  <g transform="translate(0 ${marge})">
  <text x="${M}" y="104" font-family="${F}" font-weight="700" font-size="31" letter-spacing="6" fill="${CYAN}">▶ ${x(surtitre)}</text>
  ${contenu}
  <rect x="0" y="${h - 164}" width="${W}" height="${164 + marge}" fill="#000"/>
  ${logo ? `<image x="${M - 20}" y="${h - 168}" width="172" height="172" filter="url(#noir)" href="${logo}" xlink:href="${logo}"/>` : ""}
  <text x="${M + 160}" y="${h - 80}" font-family="${F}" font-weight="900" font-style="italic" font-size="50" fill="#fff">${CLUB_FFN.nom}</text>
  <text x="${M + 160}" y="${h - 40}" font-family="${F}" font-weight="700" font-size="32" letter-spacing="1" fill="${CYAN}">cao-natation.com</text>
  <text x="${W - M}" y="${h - 72}" text-anchor="end" font-family="${F}" font-weight="700" font-size="27" fill="${JAUNE}">${droite}</text>
  </g>
</svg>`;
}
/** Bas du contenu (au-dessus du bandeau) */
const basDe = (format) => FORMATS[format].H - 2 * FORMATS[format].marge - 184;
/** Lignes : hauteur ajustée à la place (min à max), nombre de lignes montrées, et décalage pour centrer s'il reste du vide */
function repartir(place, n, min, max) {
  let rh = Math.min(max, Math.floor(place / Math.max(1, n))), nb = n;
  if (rh < min) { rh = min; nb = Math.max(2, Math.floor((place - 40) / rh)); rh = Math.floor((place - 40) / nb); }
  return { rh, nb, decal: Math.min(150, Math.max(0, Math.round((place - rh * nb) / 2))) };
}
/** Pastilles : médailles, puis records persos */
function pastilles(m, records, y, h) {
  const l = Math.round(h * 1.42), g = 18, t = Math.round(h * 0.65), p = Math.round(h * 0.18);
  const cases = [[m.o, "OR", ...MED[1], l], [m.a, "ARGENT", ...MED[2], l], [m.b, "BRONZE", ...MED[3], l], [records, records > 1 ? "RECORDS PERSOS" : "RECORD PERSO", CYAN, NOIR, Math.round(h * 2.05)]].filter((c) => c[0] > 0);
  let xx = M;
  return cases.map(([n, lib, fond, encre, w]) => { const s = losange(xx, y, w, h, fond) + `<text x="${xx + w / 2}" y="${y + h * 0.64}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${t}" fill="${encre}">${n}</text><text x="${xx + w / 2}" y="${y + h * 0.9}" text-anchor="middle" font-family="${F}" font-weight="700" font-size="${p}" letter-spacing="3" fill="${encre}">${lib}</text>`; xx += w + g; return s; }).join("");
}
/** Une ligne de résultat : pastille, titre, précision, temps */
function ligneResultat(yy, rh, { badge, petit, fond, encre, titre, precision, clair, temps }) {
  const k = rh / 96, v = (n) => Math.round(n * Math.max(0.74, k)), bw = v(80), bh = Math.round(64 * k), h0 = yy + Math.round(12 * k);
  return `<rect x="${M}" y="${yy + rh - 4}" width="${W - 2 * M}" height="2" fill="#fff" opacity=".08"/>` + losange(M, h0, bw, bh, fond) +
    `<text x="${M + bw / 2}" y="${h0 + bh * 0.71}" text-anchor="middle" font-family="${F}" font-weight="900" font-style="italic" font-size="${v(petit ? 34 : 42)}" fill="${encre}">${badge}</text>` +
    `<text x="${M + bw + 24}" y="${yy + Math.round(48 * k)}" font-family="${F}" font-weight="900" font-style="italic" font-size="${v(45)}" fill="#fff">${x(titre)}</text>` +
    `<text x="${M + bw + 24}" y="${yy + Math.round(79 * k)}" font-family="${F}" font-weight="600" font-size="${v(27)}" fill="${clair ? CYAN : GRIS}">${x(precision)}</text>` +
    `<text x="${W - M}" y="${yy + Math.round(64 * k)}" text-anchor="end" font-family="${F}" font-weight="700" font-size="${v(58)}" fill="${JAUNE}">${x(temps)}</text>`;
}
const suite = (y, texte) => `<text x="${M}" y="${y + 32}" font-family="${F}" font-weight="600" font-size="27" fill="${GRIS}">${x(texte)}</text>`;

/** Résultats du club sur une compétition */
export function svgResultats(r, format = "carre") {
  const grand = format !== "carre";
  // Titre entier : 2 lignes en grand, sinon 3 lignes plus petites
  let tc = 18, tp = grand ? 118 : 104, tl = grand ? 110 : 96, titre = lignes(r.titre.toUpperCase(), tc, 9);
  if (titre.length > 2) { tc = 22; tp = grand ? 100 : 86; tl = grand ? 94 : 80; titre = lignes(r.titre.toUpperCase(), tc, 3); }
  let y = grand ? 224 : 200;
  let s = titre.map((l, i) => `<text x="${M}" y="${y + i * tl}" font-family="${F}" font-weight="900" font-style="italic" font-size="${l.length > tc ? Math.floor((tp * tc) / l.length) : tp}" fill="${i === titre.length - 1 ? JAUNE : "#fff"}">${x(l)}</text>`).join("");
  y += (titre.length - 1) * tl + 56;
  const sous = lignes(r.competition, 52, grand ? 2 : 1);
  s += sous.map((l, i) => `<text x="${M}" y="${y + i * 42}" font-family="${F}" font-weight="600" font-size="35" fill="${GRIS}">${x(l)}</text>`).join("");
  y += sous.length * 42 + (grand ? 36 : 22);
  if (r.medailles.o + r.medailles.a + r.medailles.b + r.records.length) { const h = grand ? 136 : 118; s += pastilles(r.medailles, r.records.length, y, h); y += h + (grand ? 40 : 26); }
  // Podiums d'abord, puis les records persos les plus nets pour remplir l'image
  const vus = new Set(r.podiums.map((p) => p.iuf + p.epreuve));
  const tous = [...r.podiums.map((p) => ({ ...p, badge: String(p.place) })),
    ...r.records.filter((p) => !vus.has(p.iuf + p.epreuve)).sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0)).map((p) => ({ ...p, badge: "RP" }))];
  const { rh, nb, decal } = repartir(basDe(format) - y, tous.length, grand ? 82 : 74, grand ? 124 : 104);
  s += tous.slice(0, nb).map((p, i) => { const rp = p.badge === "RP", [fond, encre] = !rp && MED[p.place] ? MED[p.place] : [CYAN, NOIR];
    return ligneResultat(y + i * rh, rh, { badge: p.badge, petit: rp, fond, encre, titre: r.court(p.nom).toUpperCase(), precision: `${epreuveCourte(p.epreuve)}${rp ? ` · ancien record ${tempsCourt(p.ancien)}` : ""}`, temps: tempsCourt(p.temps) }); }).join("");
  if (tous.length > nb) s += suite(y + nb * rh, `+ ${tous.length - nb} autre${tous.length - nb > 1 ? "s" : ""} sur le site`);
  return cadre(format, { accent: CYAN, surtitre: `RÉSULTATS FFN · ${dateFr(r.date).toUpperCase()}`, contenu: `<g transform="translate(0 ${decal})">${s}</g>`, droite: `${r.nageurs.length} NAGEUR${r.nageurs.length > 1 ? "S" : ""} · ${r.courses.length} COURSE${r.courses.length > 1 ? "S" : ""}` });
}

/** Visuel « ma dernière compétition » d'un nageur (prénom + initiale du nom seulement). */
export function svgNageur(d, format = "carre") {
  const grand = format !== "carre", serre = !grand && d.lignes.length >= 4; // carré avec beaucoup de courses : en-tête plus compact
  const nom = d.qui.toUpperCase(), R = grand ? 110 : 92, place = d.avatar ? 2 * R + 34 : 0; // photo de profil ronde à gauche du nom, qui se réduit pour tenir
  const car = 11 * (1 - place / (W - 2 * M)), taille = Math.min(grand ? 170 : 150, Math.floor((150 * car) / Math.max(car, nom.length)) + (grand ? 10 : 0));
  let y = grand ? 292 : 266, s = "";
  if (d.avatar) {
    const cx = M + R, cy = 156 + R;
    s += `<defs><clipPath id="av"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs><image x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" preserveAspectRatio="xMidYMid slice" clip-path="url(#av)" href="${d.avatar}" xlink:href="${d.avatar}"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${JAUNE}" stroke-width="6"/>`;
    y = Math.round(cy + taille * 0.36);
    s += `<text x="${M + place}" y="${y}" font-family="${F}" font-weight="900" font-style="italic" font-size="${taille}" fill="#fff">${x(nom)}</text>`;
    y = Math.max(y + 64, cy + R + 58);
  } else {
    s += `<text x="${M}" y="${y}" font-family="${F}" font-weight="900" font-style="italic" font-size="${taille}" fill="#fff">${x(nom)}</text>`;
    y += grand ? 72 : 64;
  }
  // Compétition (1 à 2 lignes), puis le lieu et le bassin sur leur propre ligne, toujours visibles
  const sous = lignes(d.competition, 52, serre ? 1 : 2);
  s += sous.map((l, i) => `<text x="${M}" y="${y + i * 44}" font-family="${F}" font-weight="600" font-size="36" fill="${GRIS}">${x(l)}</text>`).join("");
  y += sous.length * 44;
  const ou = [d.lieu, d.bassin ? `bassin ${d.bassin} m` : ""].filter(Boolean).join(" · ");
  if (ou) {
    // Repère de lieu dessiné (pas d'emoji : la police du rendu n'en a pas)
    s += `<path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" fill="${CYAN}" transform="translate(${M - 4} ${y - 31}) scale(1.45)"/>` +
      `<text x="${M + 34}" y="${y}" font-family="${F}" font-weight="700" font-size="36" fill="#fff">${x(ou)}</text>`;
    y += 44;
  }
  y += serre ? 10 : 26;
  const m = d.medailles;
  if (m.o + m.a + m.b + d.records) { const h = serre ? 96 : grand ? 140 : 124; s += pastilles(m, d.records, y, h); y += h + (serre ? 28 : 44); }
  const { rh, nb, decal } = repartir(basDe(format) - y, d.lignes.length, serre ? 64 : 84, grand ? 128 : 108);
  s += d.lignes.slice(0, nb).map((p, i) => { const [fond, encre] = p.place <= 3 && !p.relais ? MED[p.place] : ["#1b2330", "#fff"];
    return ligneResultat(y + i * rh, rh, { badge: `${p.place}${p.place === 1 ? "re" : "e"}`, fond, encre, titre: epreuveCourte(p.epreuve).toUpperCase(), clair: !!p.rp,
      precision: p.rp ? `RECORD PERSO · −${ecart(p.rp.gain)} (avant ${tempsCourt(p.rp.ancien)})` : `${p.phase ?? ""}${p.points ? ` · ${p.points} pts` : ""}`, temps: tempsCourt(p.temps) }); }).join("");
  const n = d.lignes.length;
  if (n > nb) s += suite(y + nb * rh, `+ ${n - nb} autre${n - nb > 1 ? "s courses" : " course"}`);
  return cadre(format, { accent: d.sexe === "F" ? "#ff2a3d" : CYAN, surtitre: `DERNIÈRE COMPÉTITION · ${dateFr(d.date).toUpperCase()}`, contenu: `<g transform="translate(0 ${decal})">${s}</g>`, droite: `${n} COURSE${n > 1 ? "S" : ""}` });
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

export async function visuelNageurPng(iuf, format = "carre") {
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
export async function visuelPng(idcpt, format = "carre") {
  const r = resultatCompetition(idcpt);
  if (!r) return null;
  const cle = `${idcpt}|${format}|${r.courses.length}|${r.records.length}|${r.podiums.length}`;
  if (cache.has(cle)) return cache.get(cle);
  const png = await sharp(Buffer.from(svgResultats(r, format))).png({ compressionLevel: 9 }).toBuffer();
  if (cache.size > 200) cache.clear();
  cache.set(cle, png);
  return png;
}
