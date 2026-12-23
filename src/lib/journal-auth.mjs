/**
 * Journal de sécurité : connexions réussies et refusées, gardé 6 mois, visible des responsables (Console → Accès).
 * Jamais de mot de passe, de code ni d'adresse e-mail saisie : seulement le compte visé s'il existe, l'adresse IP et la nature de l'échec.
 */
import { db } from "./db.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS journal_auth (id INTEGER PRIMARY KEY, evt TEXT NOT NULL, compte_id INTEGER REFERENCES comptes(id) ON DELETE SET NULL, ip TEXT, cree_le TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS journal_auth_date ON journal_auth (cree_le);`);
export const EVENEMENTS = { connexion: "Connexion réussie", mdp: "Mot de passe refusé", mfa: "Second facteur refusé", secours: "Code de secours refusé", mail: "Code e-mail refusé", passkey: "Passkey refusée", mcp: "Clé MCP refusée", limite: "Trop d'essais : bloqué" };
/** Seuil d'alerte aux responsables : échecs en une heure, tous comptes confondus */
export const SEUIL_ALERTE = 25;
let purge = 0, alerte = 0;

/** Note un événement (ne lève jamais : un journal en panne ne doit pas empêcher de se connecter) */
export function noter(evt, { compteId = null, ip = null } = {}) {
  try {
    const now = Date.now();
    if (now - purge > 3_600_000) { purge = now; db.prepare("DELETE FROM journal_auth WHERE cree_le < datetime('now', '-6 months')").run(); }
    // Un blocage dure un quart d'heure : une seule ligne par adresse, sinon le journal se remplirait à volonté
    if (evt === "limite" && db.prepare("SELECT 1 FROM journal_auth WHERE evt = 'limite' AND ip IS ? AND cree_le > datetime('now', '-15 minutes')").get(ip)) return;
    db.prepare("INSERT INTO journal_auth (evt, compte_id, ip) VALUES (?, ?, ?)").run(evt, compteId, ip ? String(ip).slice(0, 45) : null);
    if (evt === "connexion" || now - alerte < 3_600_000) return;
    const n = db.prepare("SELECT COUNT(*) n FROM journal_auth WHERE evt <> 'connexion' AND cree_le > datetime('now', '-1 hour')").get().n;
    if (n >= SEUIL_ALERTE) { alerte = now; import("./notifs-securite.mjs").then((m) => m.alerterResponsables(n)).catch((e) => console.error("alerte connexions", e)); }
  } catch (e) { console.error("journal de sécurité", e); }
}
export const derniersEvenements = (n = 60) => db.prepare("SELECT j.*, c.email FROM journal_auth j LEFT JOIN comptes c ON c.id = j.compte_id ORDER BY j.id DESC LIMIT ?").all(n);
export const bilanJour = () => Object.fromEntries(db.prepare("SELECT evt, COUNT(*) n FROM journal_auth WHERE cree_le > datetime('now', '-1 day') GROUP BY evt").all().map((r) => [r.evt, r.n]));
