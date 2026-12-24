import { db } from "./db.mjs";
import { estAdmin, adminServeur, facteurs } from "./auth.mjs";
import { estEntraineur } from "./liaisons.mjs";
import { messagesNonTraites } from "./contact.mjs";
import { saisonCourante } from "./nageur";

/** Rôle dans la console : "admin" (responsable), "entraineur" ou null */
export const roleConsole = (compte) => (!compte ? null : estAdmin(compte) ? "admin" : estEntraineur(compte) ? "entraineur" : null);

/** Ce qui attend une action, pour les pastilles du menu et le tableau de bord */
export function compteursConsole() {
  const saison = saisonCourante();
  const un = (sql, ...p) => { try { return db.prepare(sql).get(...p)?.n ?? 0; } catch { return 0; } };
  return {
    liaisons: un("SELECT COUNT(*) n FROM liaisons WHERE statut = 'attente'"),
    payeurs: un("SELECT COUNT(*) n FROM payeurs WHERE statut = 'attente'"),
    retraits: un("SELECT COUNT(*) n FROM demandes_retrait WHERE traite_le IS NULL"),
    messages: (() => { try { return messagesNonTraites(); } catch { return 0; } })(),
    inscriptions: un("SELECT COUNT(*) n FROM inscriptions WHERE saison >= ? AND statut IN ('attente', 'a_payer', 'test')", saison),
    tests: un("SELECT COUNT(*) n FROM inscriptions WHERE statut = 'test'"),
    boutique: un("SELECT COUNT(*) n FROM commandes WHERE statut IN ('payee', 'prete')"),
  };
}

/** Qui a accès à la console : responsables du serveur (CAO_ADMINS), rôles donnés dans la console, entraîneurs avec e-mail */
export function listeAcces() {
  const serveur = (process.env.CAO_ADMINS ?? "").split(",").map((s) => s.trim()).filter(Boolean).map((email) => {
    const c = db.prepare("SELECT id, email FROM comptes WHERE email = ? COLLATE NOCASE").get(email);
    return { email, compte_id: c?.id ?? null, role: "admin", source: "serveur", mfa: c ? facteurs(c.id).mfa : false };
  });
  const base = db.prepare("SELECT a.*, c.email FROM acces_console a JOIN comptes c ON c.id = a.compte_id ORDER BY a.role, c.email").all()
    .filter((a) => !adminServeur(a.email)).map((a) => ({ ...a, source: "console", mfa: facteurs(a.compte_id).mfa }));
  const fiches = db.prepare("SELECT e.id, e.nom, e.email, c.id compte_id FROM entraineurs e LEFT JOIN comptes c ON c.email = e.email COLLATE NOCASE WHERE e.email IS NOT NULL AND e.email <> '' ORDER BY e.nom").all()
    .filter((e) => !adminServeur(e.email) && !base.some((b) => b.compte_id && b.compte_id === e.compte_id))
    .map((e) => ({ ...e, role: "entraineur", source: "fiche", mfa: e.compte_id ? facteurs(e.compte_id).mfa : false }));
  return [...serveur, ...base, ...fiches];
}
