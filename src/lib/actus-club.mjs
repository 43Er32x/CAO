/**
 * Actualités « Vie du club » gérées depuis la console (création, édition, suppression, images).
 * Les 4 actus historiques (src/data/club.ts) sont reprises en base au premier lancement.
 * Images : converties en WebP (1600 px max) dans <dossier de la base>/actus, servies par /actualites/image/<fichier>.
 */
import { db } from "./db.mjs";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomBytes } from "node:crypto";
import { ACTUALITES, ACTUALITES_EN } from "../data/club";

export const DOSSIER_ACTUS = join(dirname(process.env.CAO_DB ?? "/srv/cao/data/cao.db"), "actus");
db.exec(`CREATE TABLE IF NOT EXISTS actus_club (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, titre TEXT NOT NULL, texte TEXT NOT NULL DEFAULT '', titre_en TEXT, texte_en TEXT,
  images TEXT NOT NULL DEFAULT '[]', lien TEXT, publie INTEGER NOT NULL DEFAULT 1, epingle INTEGER NOT NULL DEFAULT 0,
  auteur_id INTEGER, cree_le TEXT NOT NULL DEFAULT (datetime('now')), maj_le TEXT NOT NULL DEFAULT (datetime('now'))
)`);

/** Reprise des actus écrites en dur (une seule fois) */
db.exec("CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
function initialiserActus(historiques = ACTUALITES, anglais = ACTUALITES_EN) {
  if (db.prepare("SELECT 1 FROM reglages WHERE cle = 'actus_club_init'").get()) return;
  const ins = db.prepare("INSERT INTO actus_club (date, titre, texte, titre_en, texte_en) VALUES (?, ?, ?, ?, ?)");
  historiques.forEach((a, i) => ins.run(a.date, a.titre, a.texte ?? "", anglais[i]?.titre ?? null, anglais[i]?.texte ?? null));
  db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('actus_club_init', datetime('now'))").run();
}

initialiserActus();
/** Paragraphes d'un texte saisi dans la console (lignes vides = nouveau paragraphe) */
export const paragraphes = (t) => String(t ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const versActu = (r, langue = "fr") => {
  const images = JSON.parse(r.images || "[]");
  const en = langue === "en";
  return {
    id: r.id, date: r.date, titre: (en && r.titre_en) || r.titre, texte: (en && r.texte_en) || r.texte,
    images, image: images[0] ? `/actualites/image/${images[0]}` : null, lien: `/actualites/club/${r.id}`, lienExterne: r.lien,
    publie: !!r.publie, epingle: !!r.epingle, brut: r,
  };
};
/** Actus publiées (les plus récentes d'abord, épinglées en tête) */
export const actusClub = (langue = "fr", limite = 100) =>
  db.prepare("SELECT * FROM actus_club WHERE publie = 1 AND date <= date('now', '+1 day') ORDER BY epingle DESC, date DESC, id DESC LIMIT ?").all(limite).map((r) => versActu(r, langue));
export const toutesActusClub = () => db.prepare("SELECT * FROM actus_club ORDER BY date DESC, id DESC").all().map((r) => versActu(r));
export const actuClub = (id, langue = "fr") => { const r = db.prepare("SELECT * FROM actus_club WHERE id = ?").get(Number(id)); return r ? versActu(r, langue) : null; };

export function enregistrerActu({ id = null, date, titre, texte = "", titre_en = null, texte_en = null, lien = null, publie = 1, epingle = 0, auteur_id = null }) {
  titre = String(titre ?? "").trim().slice(0, 140);
  if (!titre) throw new Error("Le titre est obligatoire.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) date = new Date().toISOString().slice(0, 10);
  texte = String(texte ?? "").trim().slice(0, 8000);
  lien = lien && /^(https?:\/\/|\/)/.test(lien) ? String(lien).slice(0, 500) : null;
  const vals = [date, titre, texte, titre_en?.trim() || null, texte_en?.trim() || null, lien, publie ? 1 : 0, epingle ? 1 : 0];
  if (id) { db.prepare("UPDATE actus_club SET date = ?, titre = ?, texte = ?, titre_en = ?, texte_en = ?, lien = ?, publie = ?, epingle = ?, maj_le = datetime('now') WHERE id = ?").run(...vals, Number(id)); return Number(id); }
  // Le numéro d'une actu supprimée n'est jamais redonné : ses anciens liens mèneraient à une autre actu
  const suivant = Math.max(db.prepare("SELECT MAX(id) n FROM actus_club").get().n ?? 0, Number(db.prepare("SELECT valeur FROM reglages WHERE cle = 'actus_club_max'").get()?.valeur ?? 0)) + 1;
  return Number(db.prepare("INSERT INTO actus_club (id, date, titre, texte, titre_en, texte_en, lien, publie, epingle, auteur_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(suivant, ...vals, auteur_id).lastInsertRowid);
}

/** Ajoute des images (Buffer) à une actu, converties en WebP */
export async function ajouterImages(id, fichiers) {
  const sharp = (await import("sharp")).default;
  const a = db.prepare("SELECT images FROM actus_club WHERE id = ?").get(Number(id));
  if (!a) throw new Error("Actu introuvable.");
  const images = JSON.parse(a.images || "[]");
  mkdirSync(DOSSIER_ACTUS, { recursive: true });
  for (const buf of fichiers) {
    if (images.length >= 12) break;
    const nom = `${id}-${randomBytes(6).toString("hex")}.webp`;
    const out = await sharp(buf, { failOn: "none" }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    writeFileSync(join(DOSSIER_ACTUS, nom), out);
    images.push(nom);
  }
  db.prepare("UPDATE actus_club SET images = ?, maj_le = datetime('now') WHERE id = ?").run(JSON.stringify(images), Number(id));
  return images;
}
const nomValide = (n) => /^\d+-[0-9a-f]{12}\.webp$/.test(n);
export function retirerImage(id, nom) {
  const a = db.prepare("SELECT images FROM actus_club WHERE id = ?").get(Number(id));
  if (!a || !nomValide(nom)) return;
  const images = JSON.parse(a.images || "[]").filter((x) => x !== nom);
  db.prepare("UPDATE actus_club SET images = ? WHERE id = ?").run(JSON.stringify(images), Number(id));
  try { rmSync(join(DOSSIER_ACTUS, nom)); } catch {}
}
/** Met une image en couverture (première de la liste) */
export function couverture(id, nom) {
  const a = db.prepare("SELECT images FROM actus_club WHERE id = ?").get(Number(id));
  if (!a) return;
  const images = JSON.parse(a.images || "[]");
  if (!images.includes(nom)) return;
  db.prepare("UPDATE actus_club SET images = ? WHERE id = ?").run(JSON.stringify([nom, ...images.filter((x) => x !== nom)]), Number(id));
}
export function supprimerActu(id) {
  const a = db.prepare("SELECT images FROM actus_club WHERE id = ?").get(Number(id));
  if (!a) return;
  for (const nom of JSON.parse(a.images || "[]")) try { rmSync(join(DOSSIER_ACTUS, nom)); } catch {}
  db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('actus_club_max', ?) ON CONFLICT(cle) DO UPDATE SET valeur = MAX(CAST(valeur AS INTEGER), CAST(excluded.valeur AS INTEGER))").run(String(Number(id)));
  db.prepare("DELETE FROM actus_club WHERE id = ?").run(Number(id));
}
export const imageValide = nomValide;
