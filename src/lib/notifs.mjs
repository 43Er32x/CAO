/**
 * Abonnement aux actualités par notifications (Web Push, sans service tiers ni adresse e-mail).
 * Les clés VAPID sont créées au premier besoin et gardées dans la base.
 */
import webpush from "web-push";
import { db } from "./db.mjs";
import { actusAuto } from "./actus.mjs";
import { planifierMails, mailBienvenue } from "./mails.mjs";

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

export const THEMES = { resultats: "Résultats du CAO", records: "Records du CAO", suivis: "Mes nageurs suivis", admin: "Mes inscriptions", commandes: "Mes commandes", boutique: "Boutique du club", club: "Vie du club" };
// Thèmes système, sans case à cocher : toujours envoyés aux appareils du compte concerné
export const THEMES_SYSTEME = { securite: "Sécurité du compte", messages: "Mes messages", agenda: "Compétitions et convocations", objectifs: "Mes objectifs", bienvenue: "Bienvenue" };
// Thème « suivis » : notifications personnelles (records perso, badges) des nageurs suivis par le compte lié à l'abonnement
try { db.exec("ALTER TABLE abonnements ADD COLUMN compte_id INTEGER"); } catch {}
// Notifications personnelles : nageur concerné (centre de notifications : visibles par les comptes qui le suivent)
try { db.exec("ALTER TABLE notifications ADD COLUMN iuf TEXT"); } catch {}
// Notifications « Mes inscriptions » : réservées au compte concerné
try { db.exec("ALTER TABLE notifications ADD COLUMN compte_id INTEGER"); } catch {}
// Abonnés reliés à un compte avant l'arrivée du thème « Mes inscriptions » : on l'ajoute (une fois)
if (!db.prepare("SELECT 1 FROM reglages WHERE cle = 'theme_commandes_init'").get()) {
  db.prepare("UPDATE abonnements SET themes = themes || ',commandes' WHERE compte_id IS NOT NULL AND themes NOT LIKE '%commandes%'").run();
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('theme_commandes_init', datetime('now'))").run();
}
if (!db.prepare("SELECT 1 FROM reglages WHERE cle = 'theme_admin_init'").get()) {
  db.prepare("UPDATE abonnements SET themes = themes || ',admin' WHERE compte_id IS NOT NULL AND themes NOT LIKE '%admin%'").run();
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('theme_admin_init', datetime('now'))").run();
}
export const SITE = "https://cao.getyourunicorn.com";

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

/** Seuls les services de notification des navigateurs sont acceptés (sinon le serveur enverrait des requêtes vers n'importe quelle adresse) */
const PUSH_HOTES = ["fcm.googleapis.com", "android.googleapis.com", ".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];
export const serviceDePush = (e) => { try { const u = new URL(e); return u.protocol === "https:" && !u.port && PUSH_HOTES.some((h) => h.startsWith(".") ? u.hostname.endsWith(h) : u.hostname === h); } catch { return false; } };
/** Enregistre (ou met à jour) un abonnement du navigateur */
export function abonner(sub, themes, compteId = null) {
  const e = String(sub?.endpoint ?? ""), p = String(sub?.keys?.p256dh ?? ""), a = String(sub?.keys?.auth ?? "");
  if (!/^https:\/\/[^\s]{10,900}$/.test(e) || !serviceDePush(e) || !/^[\w-]{40,200}$/.test(p) || !/^[\w-]{10,100}$/.test(a)) throw new Error("abonnement invalide");
  const t = themesValides(themes);
  if (!t.length) throw new Error("aucun thème");
  db.prepare(`INSERT INTO abonnements (endpoint, p256dh, auth, themes, compte_id) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, themes = excluded.themes, compte_id = COALESCE(excluded.compte_id, compte_id)`).run(e, p, a, t.join(","), compteId);
  // Compte connecté : ces choix deviennent ceux du compte, appliqués à tous ses appareils
  if (compteId) {
    db.prepare("UPDATE comptes SET notif_themes = ? WHERE id = ?").run(t.join(","), compteId);
    db.prepare("UPDATE abonnements SET themes = ? WHERE compte_id = ?").run(t.join(","), compteId);
  }
  return t;
}
/** Thèmes choisis par le compte (synchronisés entre ses appareils), ou null s'il n'a encore rien choisi */
export function themesCompte(compteId) {
  if (!compteId) return null;
  const c = db.prepare("SELECT notif_themes FROM comptes WHERE id = ?").get(compteId)?.notif_themes;
  if (c) return c.split(",");
  const a = db.prepare("SELECT themes FROM abonnements WHERE compte_id = ? ORDER BY rowid DESC LIMIT 1").get(compteId)?.themes;
  return a ? a.split(",") : null;
}
try { db.exec("ALTER TABLE comptes ADD COLUMN notif_themes TEXT"); } catch {}
export const desabonner = (endpoint) => db.prepare("DELETE FROM abonnements WHERE endpoint = ?").run(String(endpoint ?? "")).changes;
export const themesDe = (endpoint) => db.prepare("SELECT themes FROM abonnements WHERE endpoint = ?").get(String(endpoint ?? ""))?.themes?.split(",") ?? null;
export const nbAbonnes = () => db.prepare(`SELECT COUNT(*) n, SUM(themes LIKE '%resultats%') resultats, SUM(themes LIKE '%club%') club, SUM(themes LIKE '%records%') records, SUM(themes LIKE '%suivis%' AND compte_id IS NOT NULL) suivis, SUM(themes LIKE '%admin%' AND compte_id IS NOT NULL) admin, SUM(themes LIKE '%commandes%' AND compte_id IS NOT NULL) commandes, SUM(themes LIKE '%boutique%') boutique FROM abonnements`).get();

/** Envoie une notification à tous les abonnés du thème ; une même clé n'est jamais envoyée deux fois */
/** Numéro de la prochaine notification : celui d'une notification supprimée n'est jamais redonné (elle passerait pour déjà lue) */
const NUMERO = "(SELECT MAX(COALESCE((SELECT MAX(id) FROM notifications), 0), COALESCE((SELECT CAST(valeur AS INTEGER) FROM reglages WHERE cle = 'notifications_max'), 0)) + 1)";
/** Supprime du site les notifications qui mènent à une page supprimée, et leurs e-mails pas encore partis */
export function effacerNotifications(lien) {
  const ids = db.prepare("SELECT id FROM notifications WHERE lien = ? ORDER BY id").all(lien).map((n) => n.id);
  if (!ids.length) return 0;
  db.prepare("INSERT INTO reglages (cle, valeur) SELECT 'notifications_max', CAST(MAX(id) AS TEXT) FROM notifications WHERE true ON CONFLICT(cle) DO UPDATE SET valeur = CAST(MAX(CAST(valeur AS INTEGER), CAST(excluded.valeur AS INTEGER)) AS TEXT)").run();
  for (const id of ids) {
    db.prepare("DELETE FROM mails WHERE statut = 'attente' AND cle LIKE ?").run(`n${id}-%`);
    db.prepare("DELETE FROM notifications WHERE id = ?").run(id);
  }
  return ids.length;
}
export async function envoyer({ cle = null, theme, titre, texte = "", lien = "/actualites", abonnes = null, iuf = null, compte_id = null }) {
  if (!(theme in THEMES) && !(theme in THEMES_SYSTEME)) throw new Error("thème inconnu");
  if (cle && db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle)) return null;
  const { pub, priv } = clesVapid();
  webpush.setVapidDetails(SITE, pub, priv);
  const subs = abonnes ?? db.prepare("SELECT * FROM abonnements WHERE (',' || themes || ',') LIKE ?").all(`%,${theme},%`);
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
  const id = Number(db.prepare(`INSERT INTO notifications (id, cle, theme, titre, texte, lien, destinataires, reussis, iuf, compte_id) VALUES (${NUMERO}, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(cle, theme, titre, texte, lien, subs.length, reussis, iuf, compte_id).lastInsertRowid);
  const mails = planifierMails({ cle, id, theme, titre, texte, lien, iuf, compte_id });
  return { destinataires: subs.length, reussis, mails };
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

/**
 * Nouveaux records du CAO (record absolu du club, par sexe, épreuve et bassin), après la synchro FFN :
 * on compare aux records déjà connus (table records_notifies). Premier passage : mémorisation sans envoi.
 * Seul un chrono récent (14 jours) déclenche une notification : un historique chargé tardivement ne spamme pas.
 */
db.exec("CREATE TABLE IF NOT EXISTS records_notifies (cle TEXT PRIMARY KEY, centiemes INTEGER NOT NULL, iuf TEXT, temps TEXT, date TEXT, maj_le TEXT NOT NULL DEFAULT (datetime('now')))");
try { db.exec("ALTER TABLE records_notifies ADD COLUMN nom TEXT"); } catch {}
export const tempsLisible = (t) => String(t ?? "").replace(/^00:/, "").replace(/^0(\d)/, "$1");
export function recordsActuels() {
  return db.prepare(`SELECT sexe, epreuve, bassin, centiemes, temps, date, iuf, nom FROM (
    SELECT n.sexe, h.epreuve, h.bassin, h.centiemes, h.temps, h.date, h.iuf, n.nom,
      ROW_NUMBER() OVER (PARTITION BY n.sexe, h.epreuve, h.bassin ORDER BY h.centiemes, h.date) rang
    FROM chronos h JOIN nageurs n ON n.iuf = h.iuf
    WHERE h.club = 'CA ORSAY' AND n.sexe IN ('F', 'M') AND n.masque = 0 AND n.etoile IS NULL) WHERE rang = 1`).all();
}
/** Épreuve des chronos (« 100 Pap. », « 200 4 N. ») au format « 100m pap », « 200m 4 nages » */
export const epreuveRecord = (e) => String(e ?? "").replace(/^(\d+) /, "$1m ").replace("Pap.", "pap").replace("Bra.", "brasse").replace("4 N.", "4 nages").replace("Dos", "dos");
/**
 * Notification d'un ou plusieurs nouveaux records du CAO d'un même nageur, du style :
 * « MONGIN Sthélyna : nouveau record du CAO » / « 100m pap (50m) en 1:03.83 · ancien record 1:04.21 »
 */
export function contenuRecords(rs) {
  const qui = rs[0].nom, iuf = rs[0].iuf;
  const titre = rs.length > 1 ? `${qui} : ${rs.length} nouveaux records du CAO` : `${qui} : nouveau record du CAO`;
  const texte = rs.map((r) => `${epreuveRecord(r.epreuve)} (${r.bassin}m) en ${tempsLisible(r.temps)}${r.avant ? ` · ancien record ${tempsLisible(r.avant.temps)}${r.avant.iuf && r.avant.iuf !== iuf && r.avant.nom ? ` (${r.avant.nom})` : ""}` : ""}`).join("\n");
  return { titre: `🏆 ${titre}`.replace(/^🏆 /, ""), texte, lien: `/nageurs/${iuf}` };
}
/** Abonnés « Mes nageurs suivis » dont le compte suit ce nageur (★) ou y est lié (sa fiche, son enfant) */
export function abonnesSuivant(iuf) {
  return db.prepare(`SELECT DISTINCT a.* FROM abonnements a JOIN (
      SELECT compte_id, iuf FROM suivis UNION SELECT compte_id, iuf FROM liaisons WHERE statut = 'valide') x ON x.compte_id = a.compte_id
    WHERE x.iuf = ? AND (',' || a.themes || ',') LIKE '%,suivis,%'`).all(iuf);
}
/** « DURET Terence : record du CAO battu » / « 50m dos (25m) : battu par MARTIN Léo en 28.90 · son record : 29.12 (2013) » */
export function contenuRecordBattu(r) {
  return {
    titre: `${r.avant.nom} : record du CAO battu`,
    texte: `${epreuveRecord(r.epreuve)} (${r.bassin}m) : battu par ${r.nom} en ${tempsLisible(r.temps)} · son record : ${tempsLisible(r.avant.temps)}${r.avant.date ? ` (${r.avant.date.slice(0, 4)})` : ""}`,
    lien: `/nageurs/${r.iuf}`,
  };
}
export async function notifierRecords({ joursMax = 14 } = {}) {
  const premiere = !db.prepare("SELECT 1 FROM records_notifies LIMIT 1").get();
  const limite = new Date(Date.now() - joursMax * 86400000).toISOString().slice(0, 10);
  const maj = db.prepare(`INSERT INTO records_notifies (cle, centiemes, iuf, temps, date, nom) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(cle) DO UPDATE SET centiemes = excluded.centiemes, iuf = excluded.iuf, temps = excluded.temps, date = excluded.date, nom = excluded.nom, maj_le = datetime('now')`);
  const nouveaux = [];
  for (const r of recordsActuels()) {
    const cle = `${r.sexe}|${r.epreuve}|${r.bassin}`;
    const avant = db.prepare("SELECT * FROM records_notifies WHERE cle = ?").get(cle);
    if (avant && avant.centiemes <= r.centiemes) continue;
    if (!premiere && r.date >= limite) nouveaux.push({ ...r, avant });
    maj.run(cle, r.centiemes, r.iuf, r.temps, r.date, r.nom);
  }
  if (premiere) return `records : ${db.prepare("SELECT COUNT(*) n FROM records_notifies").get().n} records mémorisés (premier passage, aucun envoi)`;
  // Ancien détenteur battu par un autre nageur : prévenir ceux qui le suivent (thème « Mes nageurs suivis »)
  let battus = 0;
  for (const r of nouveaux) {
    if (!r.avant?.iuf || r.avant.iuf === r.iuf) continue;
    const abonnes = abonnesSuivant(r.avant.iuf);
    const cle = `perso-battu-${r.avant.iuf}-${r.sexe}|${r.epreuve}|${r.bassin}-${r.centiemes}`;
    if (db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle) || !db.prepare("SELECT 1 FROM (SELECT iuf FROM suivis UNION SELECT iuf FROM liaisons WHERE statut = 'valide') WHERE iuf = ?").get(r.avant.iuf)) continue;
    await envoyer({ cle, theme: "suivis", abonnes, iuf: r.avant.iuf, ...contenuRecordBattu(r) });
    battus++;
  }
  let envoyes = 0;
  // Une notification par nageur (ses nouveaux records regroupés)
  const parNageur = new Map();
  for (const r of nouveaux) parNageur.set(r.iuf, [...(parNageur.get(r.iuf) ?? []), r]);
  for (const [iuf, rs] of parNageur) {
    const cle = `records-${iuf}-${rs.map((r) => r.centiemes).join("-")}`;
    if (db.prepare("SELECT 1 FROM notifications WHERE cle = ?").get(cle)) continue;
    await envoyer({ cle, theme: "records", ...contenuRecords(rs) });
    envoyes++;
  }
  return `records : ${nouveaux.length} nouveau(x), ${envoyes} notification(s), ${battus} ancien(s) détenteur(s) prévenu(s)`;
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
      db.prepare(`INSERT INTO notifications (id, cle, theme, titre, texte, lien) VALUES (${NUMERO}, ?, 'resultats', ?, ?, ?)`).run(cle, a.titre, a.texte ?? "", a.lien);
      continue;
    }
    const r = await envoyer({ cle, theme: "resultats", ...contenuResultats(a), lien: a.lien });
    if (r) envoyees++;
  }
  return `notifications : ${envoyees} envoyée(s)`;
}

/**
 * Centre de notifications : les notifications envoyées, filtrées selon les thèmes choisis par le compte
 * (union des thèmes de ses appareils abonnés ; tous les thèmes publics s'il n'a encore rien configuré).
 * Les notifications personnelles (thème « suivis ») ne sont visibles que des comptes qui suivent le nageur ou y sont liés.
 */
export function centreNotifications(compteId = null, limite = 40) {
  const publics = ["resultats", "records", "club", "boutique"];
  let themes = publics, iufs = [];
  if (compteId) {
    const t = db.prepare("SELECT themes FROM abonnements WHERE compte_id = ?").all(compteId).flatMap((r) => r.themes.split(","));
    themes = t.length ? [...new Set(t)] : [...publics, "suivis"];
    if (themes.includes("suivis")) iufs = db.prepare("SELECT iuf FROM suivis WHERE compte_id = ? UNION SELECT iuf FROM liaisons WHERE compte_id = ? AND statut = 'valide'").all(compteId, compteId).map((r) => r.iuf);
  }
  // Annonces de la boutique : toujours visibles dans le centre (le réglage ne concerne que les notifications push)
  const pub = [...new Set([...themes, "boutique"])].filter((t) => !["suivis", "admin", "commandes"].includes(t));
  const conds = [];
  const params = [];
  if (pub.length) { conds.push(`theme IN (${pub.map(() => "?").join(",")})`); params.push(...pub); }
  if (iufs.length) { conds.push(`(theme = 'suivis' AND iuf IN (${iufs.map(() => "?").join(",")}))`); params.push(...iufs); }
  // Son dossier d'inscription : toujours visible dans le centre (le réglage ne concerne que les notifications push)
  if (compteId) { conds.push("(theme IN ('admin', 'securite', 'commandes', 'messages', 'agenda', 'objectifs', 'bienvenue') AND compte_id = ?)"); params.push(compteId); }
  if (!conds.length) return { themes, items: [] };
  // Rien d'antérieur à la création du compte : un nouvel adhérent commence par son message de bienvenue
  const depuis = compteId ? "AND envoyee_le >= (SELECT cree_le FROM comptes WHERE id = ?)" : "";
  if (compteId) params.push(compteId);
  const items = db.prepare(`SELECT id, theme, titre, texte, lien, envoyee_le, iuf FROM notifications
    WHERE (${conds.join(" OR ")}) ${depuis} AND (cle IS NULL OR cle NOT LIKE 'test-%') AND envoyee_le >= datetime('now', '-90 days')
    ORDER BY id DESC LIMIT ?`).all(...params, limite);
  return { themes, items };
}

/** Première notification d'un compte, déposée à sa création (aucun appareil n'est encore abonné : pas d'envoi push). Ne lève jamais. */
export function souhaiterBienvenue(compteId) {
  try {
    db.prepare(`INSERT INTO notifications (id, cle, theme, titre, texte, lien, compte_id) VALUES (${NUMERO}, ?, 'bienvenue', ?, ?, '/compte/nageurs', ?)`)
      .run(`bienvenue-${compteId}-${Date.now()}`, "Bienvenue, merci de nous faire confiance !", "Ton compte CAO Natation est créé. Les nouveautés du club et tes messages arriveront ici.", compteId);
    mailBienvenue(compteId); // si l'adresse est déjà vérifiée (Google) ; sinon, à la vérification
  } catch (e) { console.error("bienvenue", e); }
}

/** Dernière notification vue par un compte (synchronisée entre ses appareils) */
try { db.exec("ALTER TABLE comptes ADD COLUMN notif_vu INTEGER NOT NULL DEFAULT 0"); } catch {}
export const notifVu = (compteId) => db.prepare("SELECT notif_vu FROM comptes WHERE id = ?").get(compteId)?.notif_vu ?? 0;
export const marquerVu = (compteId, id) => db.prepare("UPDATE comptes SET notif_vu = MAX(notif_vu, ?) WHERE id = ?").run(Math.max(0, Math.floor(Number(id) || 0)), compteId);
