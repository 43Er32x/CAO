/** Messages envoyés via le formulaire de contact (plus d'adresse e-mail affichée sur le site). */
import { db } from "./db.mjs";
db.exec(`CREATE TABLE IF NOT EXISTS messages_contact (
  id INTEGER PRIMARY KEY, cree_le TEXT NOT NULL DEFAULT (datetime('now')), nom TEXT, email TEXT NOT NULL, sujet TEXT NOT NULL, message TEXT NOT NULL,
  compte_id INTEGER, traite_le TEXT, traite_par TEXT
)`);
export const SUJETS = ["Inscriptions", "Questions administratives", "Jardin aquatique", "École de natation", "Natation course", "Natation artistique", "Natation loisir", "Aquaform", "Water-polo", "Devenir officiel", "Partenariat", "Don", "Le site / mon compte", "Autre"];
export const emailValide = (e) => /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(e) && e.length <= 160;
export function enregistrerMessage({ nom, email, sujet, message, compteId }) {
  return db.prepare("INSERT INTO messages_contact (nom, email, sujet, message, compte_id) VALUES (?, ?, ?, ?, ?)").run(nom || null, email, sujet, message, compteId ?? null).lastInsertRowid;
}
export const messagesNonTraites = () => db.prepare("SELECT COUNT(*) n FROM messages_contact WHERE traite_le IS NULL").get().n;
