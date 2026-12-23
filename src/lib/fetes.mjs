/**
 * Thèmes festifs du site (Noël, Halloween…) : décor léger pour tout le monde (bandeau, logo, animation discrète).
 * Réglage dans la console : automatique selon le calendrier, un thème choisi (jusqu'à une date), ou aucun.
 */
import { db } from "./db.mjs";
db.exec("CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");

/** Pâques (dimanche), algorithme de Meeus */
function paques(an) {
  const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(an, mois - 1, jour));
}
const md = (d) => d.toISOString().slice(5, 10);
const decale = (d, j) => new Date(d.getTime() + j * 86400000);

export const FETES = {
  noel: { nom: "Noël", emoji: "🎄", accent: "#ff3b4a", particules: ["❄", "❅", "❆"], sens: "tombe", message: "Joyeux Noël à tous les nageurs et à leurs familles !", periode: () => ["12-01", "12-26"] },
  "nouvel-an": { nom: "Nouvel an", emoji: "🎆", accent: "#ffd23f", particules: ["✨", "🎉", "🎊", "⭐"], sens: "tombe", message: "Bonne année ! Que la saison soit pleine de records.", periode: () => ["12-27", "01-07"] },
  "saint-valentin": { nom: "Saint-Valentin", emoji: "💘", accent: "#ff5fa2", particules: ["💘", "💖", "❤️"], sens: "monte", message: "Joyeuse Saint-Valentin !", periode: () => ["02-12", "02-14"] },
  paques: { nom: "Pâques", emoji: "🐣", accent: "#ffb3e6", particules: ["🥚", "🐣", "🌷"], sens: "tombe", message: "Joyeuses Pâques !", periode: (an) => { const p = paques(an); return [md(decale(p, -3)), md(decale(p, 1))]; } },
  ete: { nom: "Été", emoji: "☀️", accent: "#00e0ff", particules: ["🫧", "🫧", "☀️"], sens: "monte", message: "Bel été ! Rendez-vous à la rentrée.", periode: () => ["07-01", "08-31"] },
  halloween: { nom: "Halloween", emoji: "🎃", accent: "#ff8a00", particules: ["🦇", "🎃", "👻", "🕸"], sens: "tombe", message: "Joyeux Halloween ! Attention aux requins-zombies dans le grand bain…", periode: () => ["10-25", "11-01"] },
};

const REGLAGE_DEFAUT = { mode: "auto", theme: null, fin: null, message: "", animations: true };
export function reglageFetes() {
  try { return { ...REGLAGE_DEFAUT, ...JSON.parse(db.prepare("SELECT valeur FROM reglages WHERE cle = 'theme_site'").get()?.valeur ?? "{}") }; }
  catch { return { ...REGLAGE_DEFAUT }; }
}
export function enregistrerFetes(r, par) {
  const mode = ["auto", "manuel", "aucun"].includes(r.mode) ? r.mode : "auto";
  const theme = r.theme in FETES ? r.theme : null;
  if (mode === "manuel" && !theme) throw new Error("Choisis un thème.");
  const fin = /^\d{4}-\d{2}-\d{2}$/.test(String(r.fin ?? "")) ? String(r.fin) : null;
  const v = { mode, theme: mode === "manuel" ? theme : null, fin: mode === "manuel" ? fin : null, message: String(r.message ?? "").trim().slice(0, 160), animations: !!r.animations, par, le: new Date().toISOString() };
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('theme_site', ?)").run(JSON.stringify(v));
  return v;
}

const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const dans = (jour, [a, b]) => (a <= b ? jour >= a && jour <= b : jour >= a || jour <= b);
/** Thème du calendrier à une date (AAAA-MM-JJ) */
export function fetesDuCalendrier(date = aujourdhui()) {
  const an = Number(date.slice(0, 4)), jour = date.slice(5);
  return Object.keys(FETES).find((id) => dans(jour, FETES[id].periode(an))) ?? null;
}
/** Thème affiché maintenant : { id, ...thème, message, animations, source } ou null */
export function feteActive(apercu = null) {
  const r = reglageFetes();
  let id = null, source = r.mode;
  if (apercu && apercu in FETES) { id = apercu; source = "apercu"; }
  else if (r.mode === "manuel" && r.theme && (!r.fin || r.fin >= aujourdhui())) id = r.theme;
  else if (r.mode !== "aucun") { id = fetesDuCalendrier(); source = "auto"; }
  if (!id) return null;
  const f = FETES[id];
  return { id, ...f, message: (source !== "auto" || r.mode === "auto") && r.message ? r.message : f.message, animations: r.animations, source, fin: r.mode === "manuel" ? r.fin : null };
}
/** Période lisible d'un thème pour l'année en cours */
export function periodeLisible(id, an = Number(aujourdhui().slice(0, 4))) {
  const [a, b] = FETES[id].periode(an);
  const f = (s) => new Date(`2000-${s}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `${f(a)} → ${f(b)}`;
}
/** Particules : positions et durées fixes (pas d'aléatoire côté client, rendu identique) */
export function particules(f, n = 14) {
  return Array.from({ length: n }, (_, i) => {
    const h = (i * 7919) % 97;
    return { c: f.particules[i % f.particules.length], x: (i * 61 + 7) % 100, d: 9 + (h % 9), r: -((i * 37) % 17), t: 0.7 + (h % 5) * 0.15, o: 0.35 + (h % 4) * 0.12 };
  });
}

// ——— Préférence du visiteur connecté : thèmes de fête désactivés ———
try { db.exec("ALTER TABLE comptes ADD COLUMN fetes_off INTEGER NOT NULL DEFAULT 0"); } catch {}
export const fetesDesactivees = (compteId) => !!compteId && !!db.prepare("SELECT fetes_off FROM comptes WHERE id = ?").get(compteId)?.fetes_off;
export const reglerFetesCompte = (compteId, actives) => db.prepare("UPDATE comptes SET fetes_off = ? WHERE id = ?").run(actives ? 0 : 1, compteId);
