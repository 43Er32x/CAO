/**
 * Abonnement aux actualités par notifications (Web Push, sans service tiers ni adresse e-mail).
 * Les clés VAPID sont créées au premier besoin et gardées dans la base.
 */
import webpush from "web-push";
import { db } from "./db.mjs";
import { actusAuto } from "./actus.mjs";

db.exec(`
CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS abonnements (
  id INTEGER PRIMARY KEY, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
  themes TEXT NOT NULL DEFAULT 'resultats,club', cree_le TEXT NOT NULL DEFAULT (datetime('now')), dernier_envoi TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, cle TEXT UNIQUE, theme TEXT NOT NULL, titre TEXT NOT NULL, texte TEXT, lien TEXT,
  envoyee_le TEXT NOT NULL DEFAULT (datetime('now')), destinataires INTEGER NOT NULL DEFAULT 0, reussis INTEGER NOT NULL DEFAULT 0
);`);

export const THEMES = { resultats: "Résultats du CAO", club: "Vie du club" };
const SITE = "https://cao.getyourunicorn.com";

export function clesVapid() {
  const lire = (k) => db.prepare("SELECT valeur FROM reglages WHERE cle = ?").get(k)?.valeur;
  let pub = lire("vapid_public"), priv = lire("vapid_prive");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('vapid_public', ?), ('vapid_prive', ?)").run(k.publicKey, k.privateKey);
    pub = k.publicKey; priv = k.privateKey;
  }
  return { pub, priv };
}

const themesValides = (t) => [...new Set((Array.isArray(t) ? t : []).filter((x) => x in THEMES))];

/** Enregistre (ou met à jour) un abonnement du navigateur */
export function abonner(sub, themes) {
  const e = String(sub?.endpoint ?? ""), p = String(sub?.keys?.p256dh ?? ""), a = String(sub?.keys?.auth ?? "");
  if (!/^https:\/\/[^\s]{10,900}$/.test(e) || !/^[\w-]{40,200}$/.test(p) || !/^[\w-]{10,100}$/.test(a)) throw new Error("abonnement invalide");
  const t = themesValides(themes);
  if (!t.length) throw new Error("aucun thème");
  db.prepare(`INSERT INTO abonnements (endpoint, p256dh, auth, themes) VALUES (?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, themes = excluded.themes`).run(e, p, a, t.join(","));
  return t;
}
export const desabonner = (endpoint) => db.prepare("DELETE FROM abonnements WHERE endpoint = ?").run(String(endpoint ?? "")).changes;
export const themesDe = (endpoint) => db.prepare("SELECT themes FROM abonnements WHERE endpoint = ?").get(String(endpoint ?? ""))?.themes?.split(",") ?? null;
export const nbAbonnes = () => db.prepare(`SELECT COUNT(*) n, SUM(themes LIKE '%resultats%') resultats, SUM(themes LIKE '%club%') club FROM abonnements`).get();

/** Envoie une notification à tous les abonnés du thème ; une même clé n'est jamais envoyée deux fois */
export async function envoyer({ cle = null, theme, titre, texte = "", lien = "/actualites" }) {
  if (!(theme in THEMES)) throw new Error("thème inconnu");
  if (cle && db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle)) return null;
  const { pub, priv } = clesVapid();
  webpush.setVapidDetails(SITE, pub, priv);
  const subs = db.prepare("SELECT * FROM abonnements WHERE (',' || themes || ',') LIKE ?").all(`%,${theme},%`);
  const charge = JSON.stringify({ titre, texte: texte.slice(0, 240), lien, tag: cle ?? `cao-${Date.now()}` });
  let reussis = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, charge, { TTL: 3 * 86400, urgency: "normal" });
      reussis++; db.prepare("UPDATE abonnements SET dernier_envoi = datetime('now') WHERE id = ?").run(s.id);
    } catch (e) {
      // Abonnement expiré ou révoqué par le navigateur : on l'oublie
      if (e?.statusCode === 404 || e?.statusCode === 410) db.prepare("DELETE FROM abonnements WHERE id = ?").run(s.id);
    }
  }));
  db.prepare("INSERT INTO notifications (cle, theme, titre, texte, lien, destinataires, reussis) VALUES (?, ?, ?, ?, ?, ?, ?)").run(cle, theme, titre, texte, lien, subs.length, reussis);
  return { destinataires: subs.length, reussis };
}

/** Notification courte d'une compétition : lieu et bilan en titre, podiums et plus beau record en quelques lignes */
const NAGE_COURTE = { "Nage Libre": "NL", "Papillon": "pap", "Dos": "dos", "Brasse": "brasse", "4 Nages": "4 N" };
const epreuveCourte = (e) => { const m = /^(\d+) (.+?)(?: (?:Dames|Messieurs|Mixtes?))?$/.exec(e ?? ""); return m ? `${m[1]} ${NAGE_COURTE[m[2]] ?? m[2].toLowerCase()}` : e; };
const nomCourt = (nom) => { const mots = String(nom).split(" "); const prenom = mots.filter((m) => m !== m.toUpperCase()).join(" "); const fam = mots.filter((m) => m === m.toUpperCase()).join(" "); return prenom ? `${prenom} ${fam.charAt(0)}.` : nom; };
const secondes = (c) => (c / 100).toFixed(2).replace(".", ",");
export function contenuResultats(a) {
  const m = a.medailles ?? {}, nbPod = (m.o ?? 0) + (m.a ?? 0) + (m.b ?? 0), nbRec = a.records?.length ?? 0;
  const bilan = [nbPod ? `${nbPod} podium${nbPod > 1 ? "s" : ""}` : "", nbRec ? `${nbRec} record${nbRec > 1 ? "s" : ""} perso${nbRec > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ");
  const titre = `🏊 ${a.lieu ?? a.competition ?? "Compétition"}${bilan ? ` : ${bilan}` : ""}`;
  const lignes = [];
  for (const [place, emoji] of [[1, "🥇"], [2, "🥈"], [3, "🥉"]]) {
    const p = (a.podiums ?? []).filter((x) => x.place === place);
    if (!p.length) continue;
    const vus = p.slice(0, 2).map((x) => `${nomCourt(x.nom)} ${epreuveCourte(x.epreuve)}`);
    lignes.push(`${emoji} ${vus.join(" · ")}${p.length > 2 ? ` +${p.length - 2}` : ""}`);
  }
  const top = (a.records ?? []).filter((r) => r.gain > 0).sort((x, y) => y.gain - x.gain)[0];
  if (top) lignes.push(`⚡ ${nomCourt(top.nom)} : ${top.temps.replace(/^00:/, "").replace(/^0/, "")} au ${epreuveCourte(top.epreuve)} (−${secondes(top.gain)} s)`);
  const chiffres = /(\d+) nageurs? du club, (\d+) courses?/.exec(a.texte ?? "");
  if (chiffres) lignes.push(`${chiffres[1]} nageurs du club · ${chiffres[2]} courses`);
  return { titre, texte: lignes.join("\n") || (a.texte ?? "") };
}

/** Après la synchro FFN : une notification par nouvelle actu de résultats (les anciennes sont marquées vues au premier passage) */
export async function notifierResultats() {
  const actus = actusAuto(8);
  const premiere = !db.prepare("SELECT 1 FROM notifications WHERE theme = 'resultats' LIMIT 1").get();
  const limite = new Date(Date.now() - 4 * 86400_000).toISOString().slice(0, 10);
  let envoyees = 0;
  for (const a of actus.slice().reverse()) {
    const cle = `resultats-${a.idcpt}`;
    if (db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle)) continue;
    if (premiere || (a.date ?? "") < limite) {
      db.prepare("INSERT INTO notifications (cle, theme, titre, texte, lien) VALUES (?, 'resultats', ?, ?, ?)").run(cle, a.titre, a.texte ?? "", a.lien);
      continue;
    }
    const r = await envoyer({ cle, theme: "resultats", ...contenuResultats(a), lien: a.lien });
    if (r) envoyees++;
  }
  return `notifications : ${envoyees} envoyée(s)`;
}
