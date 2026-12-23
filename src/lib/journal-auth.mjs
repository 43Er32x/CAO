/**
 * Journal de sécurité : connexions réussies et refusées, gardé 6 mois, visible des responsables (Console → Sécurité).
 * Jamais de mot de passe, de code ni d'adresse e-mail saisie : seulement le compte visé s'il existe, l'adresse IP et la nature de l'échec.
 * Une adresse qui accumule les échecs est bloquée 90 jours (voir verifierBlocage) ; un responsable peut la débloquer.
 */
import { db } from "./db.mjs";
import { adminServeur } from "./auth.mjs"; // import croisé : utilisé seulement à l'exécution

/** IPv6 : un abonné dispose de tout un bloc /64, compté comme une seule adresse */
export const reseau = (ip) => {
  ip = String(ip ?? "").trim();
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [g, d = ""] = ip.split("::"), a = g ? g.split(":") : [], b = d ? d.split(":") : [];
  return [...a, ...(ip.includes("::") ? Array(Math.max(0, 8 - a.length - b.length)).fill("0") : []), ...b].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "").toLowerCase()).join(":");
};
db.exec(`CREATE TABLE IF NOT EXISTS journal_auth (id INTEGER PRIMARY KEY, evt TEXT NOT NULL, compte_id INTEGER REFERENCES comptes(id) ON DELETE SET NULL, ip TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS journal_auth_date ON journal_auth (cree_le);
CREATE TABLE IF NOT EXISTS ip_bloquees (reseau TEXT PRIMARY KEY, echecs INTEGER NOT NULL DEFAULT 0, par TEXT NOT NULL DEFAULT 'automatique', cree_le TEXT NOT NULL DEFAULT (datetime('now')), expire_le TEXT NOT NULL, leve_le TEXT);`);
if (!db.prepare("SELECT 1 FROM pragma_table_info('journal_auth') WHERE name = 'reseau'").get()) {
  db.exec("ALTER TABLE journal_auth ADD COLUMN reseau TEXT");
  for (const { ip } of db.prepare("SELECT DISTINCT ip FROM journal_auth WHERE ip IS NOT NULL").all()) db.prepare("UPDATE journal_auth SET reseau = ? WHERE ip = ?").run(reseau(ip), ip);
}
db.exec("CREATE INDEX IF NOT EXISTS journal_auth_reseau ON journal_auth (reseau, cree_le)");

export const EVENEMENTS = { connexion: "Connexion réussie", mdp: "Mot de passe refusé", mfa: "Second facteur refusé", secours: "Code de secours refusé", mail: "Code e-mail refusé", passkey: "Passkey refusée", mcp: "Clé MCP refusée", limite: "Trop d'essais : pause d'un quart d'heure" };
/** Seuil d'alerte aux responsables : échecs en une heure, toutes adresses confondues */
export const SEUIL_ALERTE = 25;
/** Échecs en une heure depuis une même adresse avant blocage : seule, ou pendant une vague (seuil d'alerte atteint) */
export const SEUIL_BLOCAGE = 15, SEUIL_BLOCAGE_VAGUE = 5, DUREE_BLOCAGE_J = 90;
let purge = 0, alerte = 0;

/** Note un événement (ne lève jamais : un journal en panne ne doit pas empêcher de se connecter) */
export function noter(evt, { compteId = null, ip = null } = {}) {
  try {
    const now = Date.now(), res = ip ? reseau(ip) : null;
    if (now - purge > 3_600_000) {
      purge = now;
      db.prepare("DELETE FROM journal_auth WHERE cree_le < datetime('now', '-6 months')").run();
      db.prepare("DELETE FROM ip_bloquees WHERE expire_le < datetime('now', '-1 day')").run();
    }
    // Une pause dure un quart d'heure : une seule ligne par adresse, sinon le journal se remplirait à volonté
    if (evt === "limite" && db.prepare("SELECT 1 FROM journal_auth WHERE evt = 'limite' AND ip IS ? AND cree_le > datetime('now', '-15 minutes')").get(ip)) return;
    db.prepare("INSERT INTO journal_auth (evt, compte_id, ip, reseau) VALUES (?, ?, ?, ?)").run(evt, compteId, ip ? String(ip).slice(0, 45) : null, res);
    if (evt === "connexion") return;
    // Un assistant dont la clé a été supprimée peut réessayer sans fin : il ne doit pas déclencher l'alerte
    const n = db.prepare("SELECT COUNT(*) n FROM journal_auth WHERE evt NOT IN ('connexion', 'mcp') AND cree_le > datetime('now', '-1 hour')").get().n;
    const vague = n >= SEUIL_ALERTE;
    const bloquees = verifierBlocage(vague ? SEUIL_BLOCAGE_VAGUE : SEUIL_BLOCAGE);
    if ((vague || bloquees) && now - alerte >= 3_600_000) { alerte = now; import("./notifs-securite.mjs").then((m) => m.alerterResponsables(n, bloquees)).catch((e) => console.error("alerte connexions", e)); }
  } catch (e) { console.error("journal de sécurité", e); }
}

const locale = (r) => !r || r === "?" || /^127\./.test(r) || /^(?:0:0:0:0|::1)$/.test(r) || /^::ffff:127\./i.test(r);
/** Adresse d'où un responsable ou un entraîneur s'est connecté depuis 30 jours : jamais bloquée automatiquement (réseau du club, domicile) */
const deLEquipe = (r) => db.prepare("SELECT DISTINCT c.id, c.email FROM journal_auth j JOIN comptes c ON c.id = j.compte_id WHERE j.evt = 'connexion' AND j.reseau = ? AND c.email_verifie = 1 AND j.cree_le > datetime('now', '-30 days')").all(r)
  .some((c) => adminServeur(c.email) || db.prepare("SELECT 1 FROM acces_console WHERE compte_id = ?").get(c.id) || db.prepare("SELECT 1 FROM entraineurs WHERE lower(email) = ?").get(String(c.email).toLowerCase()));
/**
 * Bloque les adresses au-delà du seuil sur une heure. Les clés MCP refusées ne comptent pas : elles arrivent des serveurs
 * partagés des assistants (Claude, ChatGPT), qu'une seule clé expirée ferait bloquer pour tout le monde.
 */
function verifierBlocage(seuil) {
  const suspects = db.prepare(`SELECT j.reseau r, COUNT(*) n FROM journal_auth j LEFT JOIN ip_bloquees b ON b.reseau = j.reseau
    WHERE j.evt NOT IN ('connexion', 'mcp') AND j.reseau IS NOT NULL AND j.cree_le > datetime('now', '-1 hour')
      AND (b.leve_le IS NULL OR j.cree_le > b.leve_le) AND (b.reseau IS NULL OR b.expire_le <= datetime('now'))
    GROUP BY j.reseau HAVING n >= ?`).all(seuil);
  let k = 0;
  for (const { r, n } of suspects) if (!locale(r) && !deLEquipe(r)) { bloquer(r, "automatique", n); k++; }
  return k;
}
export function bloquer(ip, par, echecs = 0) {
  const r = reseau(ip);
  if (locale(r)) return false;
  db.prepare(`INSERT INTO ip_bloquees (reseau, echecs, par, expire_le) VALUES (?, ?, ?, datetime('now', ?))
    ON CONFLICT (reseau) DO UPDATE SET echecs = excluded.echecs, par = excluded.par, cree_le = datetime('now'), expire_le = excluded.expire_le, leve_le = NULL`).run(r, echecs, par, `+${DUREE_BLOCAGE_J} days`);
  return true;
}
/** Déblocage : les échecs passés ne comptent plus */
export const debloquer = (r) => db.prepare("UPDATE ip_bloquees SET expire_le = datetime('now'), leve_le = datetime('now') WHERE reseau = ? AND expire_le > datetime('now')").run(String(r)).changes > 0;
const qBloquee = db.prepare("SELECT 1 FROM ip_bloquees WHERE reseau = ? AND expire_le > datetime('now')");
export const estBloquee = (ip) => !!qBloquee.get(reseau(ip));

/** Journal des 30 derniers jours regroupé par adresse, les bloquées d'abord, puis la plus récente */
export function journalParAdresse() {
  const par = new Map();
  const groupe = (r) => { if (!par.has(r)) par.set(r, { reseau: r, ips: new Set(), echecs: 0, connexions: 0, comptes: new Set(), inconnus: 0, dernier: null, evts: [], bloquee: null }); return par.get(r); };
  for (const e of db.prepare("SELECT j.*, c.email FROM journal_auth j LEFT JOIN comptes c ON c.id = j.compte_id WHERE j.cree_le > datetime('now', '-30 days') ORDER BY j.id DESC LIMIT 5000").all()) {
    const g = groupe(e.reseau ?? "");
    if (e.ip) g.ips.add(e.ip);
    if (e.evt === "connexion") g.connexions++; else g.echecs++;
    if (e.email) g.comptes.add(e.email); else if (e.evt === "mdp" || e.evt === "secours") g.inconnus++;
    g.dernier ??= e.cree_le;
    if (g.evts.length < 25) g.evts.push(e);
  }
  for (const b of db.prepare("SELECT * FROM ip_bloquees WHERE expire_le > datetime('now')").all()) { const g = groupe(b.reseau); g.bloquee = b; g.dernier ??= b.cree_le; }
  return [...par.values()].map((g) => ({ ...g, ips: [...g.ips], comptes: [...g.comptes], nom: !g.reseau ? "Adresse non notée" : g.ips.size === 1 ? [...g.ips][0] : /^[0-9a-f]+(:[0-9a-f]+){3}$/.test(g.reseau) ? g.reseau + "::/64" : g.reseau }))
    .sort((a, b) => !!b.bloquee - !!a.bloquee || (a.dernier < b.dernier ? 1 : -1));
}
export const bilanJour = () => Object.fromEntries(db.prepare("SELECT evt, COUNT(*) n FROM journal_auth WHERE cree_le > datetime('now', '-1 day') GROUP BY evt").all().map((r) => [r.evt, r.n]));
