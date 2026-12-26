/**
 * Rappels de la page « Préparation physique » : souffle, apnée douce et deux séances de renforcement par semaine.
 * Chaque appareil garde ses propres rappels (jours et heures de Paris), sans compte. L'envoi passe par Web Push, une fois par jour et par rappel.
 * Ils n'entrent pas dans le centre de notifications : un rappel de la veille n'a plus d'intérêt.
 */
import webpush from "web-push";
import { db } from "./db.mjs";
import { clesVapid, serviceDePush, SITE } from "./notifs.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS rappels (
  endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, langue TEXT NOT NULL DEFAULT 'fr',
  reglages TEXT NOT NULL, faits TEXT NOT NULL DEFAULT '{}', maj_le TEXT NOT NULL DEFAULT (datetime('now')))`);

export const RAPPELS = ["calme", "long", "apnee", "forceA", "forceB"];
/** Nom des deux séances de la semaine, selon le but (mêmes séances que src/scripts/seance.ts) */
const SEANCES = {
  general: { fr: ["pousser et gainer", "tirer et tourner"], en: ["push and brace", "pull and rotate"] },
  vite: { fr: ["force", "sauts et vitesse"], en: ["strength", "jumps and speed"] },
  epaules: { fr: ["stabiliser", "ouvrir"], en: ["steady", "open up"] },
  souple: { fr: ["haut du corps", "bas du corps"], en: ["upper body", "lower body"] },
};
const MAX_JOURS = { calme: 7, long: 7, apnee: 3, forceA: 1, forceB: 1 };
/** Écart entre deux jours de la semaine, en tournant (dimanche et lundi se suivent) */
const ecart = (a, b) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);
const minutes = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

/** Vérifie les choix reçus. Lève une erreur s'ils sont incohérents ou risqués. */
export function verifierRappels(r) {
  const jeune = r?.jeune === true, but = Object.hasOwn(SEANCES, r?.but) ? r.but : "general", liste = [];
  for (const x of Array.isArray(r?.liste) ? r.liste.slice(0, 5) : []) {
    if (!RAPPELS.includes(x?.q) || liste.some((y) => y.q === x.q)) throw new Error("rappel inconnu");
    const j = [...new Set((Array.isArray(x.j) ? x.j : []).map(Number))].filter((d) => Number.isInteger(d) && d >= 1 && d <= 7).sort();
    if (!j.length || j.length > MAX_JOURS[x.q] || !/^([01]\d|2[0-3]):[0-5]\d$/.test(x.h)) throw new Error("jour ou heure invalide");
    // Avant 15 ans, l'apnée se fait avec l'entraîneur : jamais sur un rappel du téléphone
    if (x.q === "apnee" && jeune) throw new Error("pas de rappel d'apnée avant 15 ans");
    liste.push({ q: x.q, j, h: x.h });
  }
  if (!liste.length) throw new Error("aucun rappel");
  const a = liste.find((x) => x.q === "forceA"), b = liste.find((x) => x.q === "forceB");
  if (!!a !== !!b) throw new Error("il faut les deux séances");
  if (a && ecart(a.j[0], b.j[0]) < 2) throw new Error("deux séances le même jour ou deux jours de suite");
  return { jeune, but, liste };
}
const PARIS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function heureParis(d = new Date()) {
  const p = Object.fromEntries(PARIS.formatToParts(d).map((x) => [x.type, x.value]));
  return { jour: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday) + 1, date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
/** Rappels à envoyer maintenant : l'heure est passée depuis moins de 15 minutes (redémarrage du site compris) et rien n'est parti aujourd'hui */
export function rappelsDus(reglages, faits, ici = heureParis()) {
  return reglages.liste.filter((x) => { const d = ici.min - minutes(x.h); return x.j.includes(ici.jour) && d >= 0 && d < 15 && faits[x.q] !== ici.date; }).map((x) => x.q);
}
export function texteRappel(q, { but, jeune }, langue = "fr") {
  const en = langue === "en", base = (en ? "/en" : "") + "/preparation", k = q === "forceB" ? 1 : 0;
  if (q === "calme") return { titre: en ? "🌙 3 minutes to calm down" : "🌙 3 minutes pour te calmer", texte: en ? "Breathe in for 4 seconds, out for 6. Then off to sleep." : "Inspire 4 secondes, souffle 6. Puis au lit.", lien: base + "/souffle?souffle=calme#souffle" };
  if (q === "long") return { titre: en ? "💨 Long breaths out" : "💨 Souffle long", texte: en ? "Ten breaths: in for 4 seconds, out for 8. Two minutes." : "Dix respirations : inspire 4 secondes, souffle 8. Deux minutes.", lien: base + "/souffle?souffle=long#souffle" };
  if (q === "apnee") return { titre: en ? "🫁 Gentle breath-hold" : "🫁 Apnée douce", texte: en ? "Only with someone next to you, sitting or lying down, never in water. Tired or just eaten? Skip it." : "Seulement avec quelqu'un à côté, assis ou allongé, jamais dans l'eau. Fatigué ou tu sors de table ? Passe ton tour.", lien: base + "/apnee#apnee" };
  const nom = SEANCES[but][en ? "en" : "fr"][k], l = k ? "B" : "A";
  return { titre: `💪 ${en ? "Session" : "Séance"} ${l}${en ? ": " : " : "}${nom}`, texte: (en ? "The timer guides you. Any pain? Stop." : "Le chrono te guide. Une douleur ? Tu arrêtes.") + (jeune ? (en ? " With a trained adult nearby." : " Avec un adulte formé à côté.") : ""), lien: `${base}/renforcement?seance=${l.toLowerCase()}#seance` };
}

export function reglerRappels(sub, r, langue) {
  const e = String(sub?.endpoint ?? ""), p = String(sub?.keys?.p256dh ?? ""), a = String(sub?.keys?.auth ?? "");
  if (!/^https:\/\/[^\s]{10,900}$/.test(e) || !serviceDePush(e) || !/^[\w-]{40,200}$/.test(p) || !/^[\w-]{10,100}$/.test(a)) throw new Error("abonnement invalide");
  const ok = verifierRappels(r), ici = heureParis();
  // Une heure déjà passée aujourd'hui ne déclenche pas d'envoi au moment où l'on enregistre
  const faits = Object.fromEntries(ok.liste.filter((x) => minutes(x.h) <= ici.min).map((x) => [x.q, ici.date]));
  db.prepare(`INSERT INTO rappels (endpoint, p256dh, auth, langue, reglages, faits) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, langue = excluded.langue, reglages = excluded.reglages, faits = excluded.faits, maj_le = datetime('now')`)
    .run(e, p, a, langue === "en" ? "en" : "fr", JSON.stringify(ok), JSON.stringify(faits));
  return ok;
}
export const rappelsDe = (endpoint) => { const r = db.prepare("SELECT reglages FROM rappels WHERE endpoint = ?").get(String(endpoint ?? "")); return r ? JSON.parse(r.reglages) : null; };
export const arreterRappels = (endpoint) => db.prepare("DELETE FROM rappels WHERE endpoint = ?").run(String(endpoint ?? "")).changes;

async function pousser(l, message, tag) {
  const { pub, priv } = clesVapid(); webpush.setVapidDetails(SITE, pub, priv);
  try { await webpush.sendNotification({ endpoint: l.endpoint, keys: { p256dh: l.p256dh, auth: l.auth } }, JSON.stringify({ ...message, tag }), { TTL: 2 * 3600, urgency: "high" }); return true; }
  catch (e) { if (e?.statusCode === 404 || e?.statusCode === 410) arreterRappels(l.endpoint); return false; }
}
export async function essayerRappel(endpoint) {
  const l = db.prepare("SELECT * FROM rappels WHERE endpoint = ?").get(String(endpoint ?? "")); if (!l) return false;
  const r = JSON.parse(l.reglages); return pousser(l, texteRappel(r.liste[0].q, r, l.langue), "rappel-essai");
}
export async function envoyerRappels(ici = heureParis()) {
  let n = 0;
  for (const l of db.prepare("SELECT * FROM rappels").all()) {
    const r = JSON.parse(l.reglages), faits = JSON.parse(l.faits), dus = rappelsDus(r, faits, ici);
    for (const q of dus) {
      faits[q] = ici.date; db.prepare("UPDATE rappels SET faits = ? WHERE endpoint = ?").run(JSON.stringify(faits), l.endpoint); // noté avant l'envoi : jamais deux fois
      if (await pousser(l, texteRappel(q, r, l.langue), "rappel-" + q)) n++;
    }
  }
  return n;
}
if (!globalThis.__caoRappelsPrepa) globalThis.__caoRappelsPrepa = setInterval(() => { envoyerRappels().catch((e) => console.error("rappels préparation", e)); }, 60 * 1000);
