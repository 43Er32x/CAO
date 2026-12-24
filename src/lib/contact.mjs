/** Messages envoyés via le formulaire de contact (plus d'adresse e-mail affichée sur le site). */
import { db } from "./db.mjs";
db.exec(`CREATE TABLE IF NOT EXISTS messages_contact (
  id INTEGER PRIMARY KEY, cree_le TEXT NOT NULL DEFAULT (datetime('now')), nom TEXT, email TEXT NOT NULL, sujet TEXT NOT NULL, message TEXT NOT NULL,
  compte_id INTEGER, traite_le TEXT, traite_par TEXT
)`);
export const SUJETS = ["Inscriptions", "Questions administratives", "Jardin aquatique", "École de natation", "Natation course", "Natation artistique", "Natation loisir", "Aquaform", "Water-polo", "Devenir officiel", "Partenariat", "Don", "Le site / mon compte", "Autre"];
export const emailValide = (e) => /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(e) && e.length <= 160;
export function enregistrerMessage({ nom, email, sujet, message, compteId }) {
  // Formulaire renvoyé (double clic, page rechargée) : le message déjà reçu n'est pas enregistré deux fois
  const deja = db.prepare("SELECT id FROM messages_contact WHERE email = ? AND sujet = ? AND message = ? AND compte_id IS ? AND cree_le > datetime('now', '-10 minutes')").get(email, sujet, message, compteId ?? null);
  if (deja) return deja.id;
  return db.prepare("INSERT INTO messages_contact (nom, email, sujet, message, compte_id) VALUES (?, ?, ?, ?, ?)").run(nom || null, email, sujet, message, compteId ?? null).lastInsertRowid;
}
export const messagesNonTraites = () => db.prepare("SELECT COUNT(*) n FROM messages_contact WHERE traite_le IS NULL").get().n;

// ——— Fil d'échange : réponses du club (visibles sur le site si le message vient d'un compte) et réponses du membre ———
db.exec(`CREATE TABLE IF NOT EXISTS reponses_contact (
  id INTEGER PRIMARY KEY, message_id INTEGER NOT NULL REFERENCES messages_contact(id) ON DELETE CASCADE,
  auteur TEXT NOT NULL, compte_id INTEGER, signature TEXT, texte TEXT NOT NULL, cree_le TEXT NOT NULL DEFAULT (datetime('now')), lu_le TEXT
)`);
try { db.exec("ALTER TABLE messages_contact ADD COLUMN dernier_le TEXT"); } catch {}
export const message = (id) => db.prepare("SELECT * FROM messages_contact WHERE id = ?").get(Number(id)) ?? null;
export const fil = (id) => db.prepare("SELECT * FROM reponses_contact WHERE message_id = ? ORDER BY id").all(Number(id));
/** Échanges d'un compte, le plus récent d'abord, avec le nombre de réponses du club non lues */
export const echangesDuCompte = (compteId) => db.prepare(`SELECT m.*, COALESCE(m.dernier_le, m.cree_le) activite,
  (SELECT COUNT(*) FROM reponses_contact r WHERE r.message_id = m.id) nb,
  (SELECT COUNT(*) FROM reponses_contact r WHERE r.message_id = m.id AND r.auteur = 'club' AND r.lu_le IS NULL) non_lus
  FROM messages_contact m WHERE m.compte_id = ? ORDER BY activite DESC`).all(compteId);
export const nonLusDuCompte = (compteId) => db.prepare("SELECT COUNT(*) n FROM reponses_contact r JOIN messages_contact m ON m.id = r.message_id WHERE m.compte_id = ? AND r.auteur = 'club' AND r.lu_le IS NULL").get(compteId).n;
export const marquerLu = (messageId) => db.prepare("UPDATE reponses_contact SET lu_le = datetime('now') WHERE message_id = ? AND auteur = 'club' AND lu_le IS NULL").run(Number(messageId));

/** Même texte du même auteur dans le même échange depuis moins de 10 minutes : formulaire renvoyé, pas une nouvelle réponse */
const reponseDeja = (messageId, auteur, texte) => db.prepare("SELECT id FROM reponses_contact WHERE message_id = ? AND auteur = ? AND texte = ? AND cree_le > datetime('now', '-10 minutes')").get(messageId, auteur, texte)?.id;
/** Réponse du club : enregistrée, notifiée au compte (push + centre de notifications) ; traiter = classer le message */
export async function repondreClub(messageId, admin, texte, { traiter = true } = {}) {
  const m = message(messageId);
  const t = String(texte ?? "").trim().slice(0, 5000);
  if (!m || !t) throw new Error("Réponse vide.");
  const deja = reponseDeja(m.id, "club", t);
  if (deja) return deja;
  const signature = admin.prenom ? `${admin.prenom}, CAO Natation` : "L'équipe du CAO Natation";
  const rid = db.prepare("INSERT INTO reponses_contact (message_id, auteur, compte_id, signature, texte) VALUES (?, 'club', ?, ?, ?)").run(m.id, admin.id, signature, t).lastInsertRowid;
  db.prepare(`UPDATE messages_contact SET dernier_le = datetime('now')${traiter ? ", traite_le = datetime('now'), traite_par = ?" : ""} WHERE id = ?`).run(...(traiter ? [admin.email, m.id] : [m.id]));
  if (m.compte_id) {
    try {
      const { envoyer } = await import("./notifs.mjs");
      const abonnes = db.prepare("SELECT * FROM abonnements WHERE compte_id = ?").all(m.compte_id);
      await envoyer({ cle: `msg-${m.id}-${rid}`, theme: "messages", titre: `💬 Réponse du CAO · ${m.sujet}`, texte: t.replace(/\s+/g, " ").slice(0, 160), lien: `/compte/nageurs?msg=${m.id}#messages`, abonnes, compte_id: m.compte_id });
    } catch (e) { console.error("notification réponse", e); }
  }
  return rid;
}
/** Réponse du membre depuis le site : le message repasse « à traiter » dans la console */
export function repondreMembre(messageId, compteId, texte) {
  const m = message(messageId);
  const t = String(texte ?? "").trim().slice(0, 5000);
  if (!m || m.compte_id !== compteId) throw new Error("Échange introuvable.");
  if (!t) throw new Error("Écris ta réponse.");
  if (reponseDeja(m.id, "membre", t)) return;
  db.prepare("INSERT INTO reponses_contact (message_id, auteur, compte_id, texte) VALUES (?, 'membre', ?, ?)").run(m.id, compteId, t);
  db.prepare("UPDATE messages_contact SET dernier_le = datetime('now'), traite_le = NULL, traite_par = NULL WHERE id = ?").run(m.id);
}

// ——— Fermeture manuelle de la boîte de contact (en plus des vacances scolaires) ———
db.exec("CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
/** Fermeture en cours : { debut, reprise (AAAA-MM-JJ ou null), motif } ou null */
export function fermetureContact() {
  const r = db.prepare("SELECT valeur FROM reglages WHERE cle = 'contact_fermeture'").get();
  if (!r) return null;
  try {
    const f = JSON.parse(r.valeur);
    if (f.reprise && f.reprise <= aujourdhui()) { db.prepare("DELETE FROM reglages WHERE cle = 'contact_fermeture'").run(); return null; }
    return f;
  } catch { return null; }
}
export function fermerContact(reprise, motif, par) {
  const rep = /^\d{4}-\d{2}-\d{2}$/.test(String(reprise ?? "")) ? String(reprise) : null;
  if (rep && rep <= aujourdhui()) throw new Error("La date de réouverture doit être dans le futur.");
  const f = { debut: aujourdhui(), reprise: rep, motif: String(motif ?? "").trim().slice(0, 200), par };
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('contact_fermeture', ?)").run(JSON.stringify(f));
  return f;
}
export const rouvrirContact = () => db.prepare("DELETE FROM reglages WHERE cle = 'contact_fermeture'").run().changes;
