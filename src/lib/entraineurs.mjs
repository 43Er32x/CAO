/**
 * Fiche d'un entraîneur (nom, groupes, créneaux) reliée au compte qui a l'accès « entraîneur » à la console.
 * L'accès se donne dans Console → Accès ; à sa première visite, l'entraîneur donne son prénom et son nom, ce qui crée sa fiche
 * ou reprend celle qui porte déjà ce nom (avec ses groupes et ses créneaux).
 */
import { db } from "./db.mjs";
import { estAdmin, emailVerifie } from "./auth.mjs";

try { db.exec("ALTER TABLE entraineurs ADD COLUMN compte_id INTEGER REFERENCES comptes(id) ON DELETE SET NULL"); } catch {}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS entraineurs_compte ON entraineurs (compte_id) WHERE compte_id IS NOT NULL");

/** Accès entraîneur donné dans la console, sur une adresse vérifiée */
export const estEntraineur = (compte) => !!compte && emailVerifie(compte) && !!db.prepare("SELECT 1 FROM acces_console WHERE compte_id = ? AND role = 'entraineur'").get(compte.id);
export const ficheEntraineur = (compte) => (compte?.id ? db.prepare("SELECT * FROM entraineurs WHERE compte_id = ?").get(compte.id) ?? null : null);
/** Première visite de la console : nom et prénom à donner avant tout le reste */
export const doitSePresenter = (compte) => !estAdmin(compte) && estEntraineur(compte) && !ficheEntraineur(compte);

const compteParId = (id) => (id ? db.prepare("SELECT * FROM comptes WHERE id = ?").get(id) : null);
/** Le compte relié à cette fiche a-t-il encore accès à la console ? */
export const ficheActive = (fiche) => { const c = compteParId(fiche?.compte_id); return !!c && (estAdmin(c) || estEntraineur(c)); };

/** « Gaufillier  charlotte » et « Charlotte GAUFILLIER » : même personne */
const cleNom = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(" ");
const propre = (v, quoi) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (!s) throw new Error(`Indique ton ${quoi}.`);
  if (s.length > 40 || !/^\p{L}[\p{L}\p{M}' ’.-]*$/u.test(s)) throw new Error(`Vérifie ton ${quoi} : des lettres uniquement.`);
  return s === s.toLowerCase() ? s.replace(/(^|[\s-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()) : s;
};

/** Crée la fiche du compte, ou reprend celle qui porte déjà ce nom. Renvoie { fiche, reprise } */
export function presenter(compte, { prenom, nom, visible }) {
  if (ficheEntraineur(compte)) throw new Error("Ce compte a déjà sa fiche d'entraîneur.");
  const complet = `${propre(prenom, "prénom")} ${propre(nom, "nom")}`;
  const memes = db.prepare("SELECT * FROM entraineurs").all().filter((e) => cleNom(e.nom) === cleNom(complet));
  const libre = memes.find((e) => !e.compte_id) ?? memes.find((e) => !ficheActive(e));
  if (memes.length && !libre) throw new Error("Un autre compte est déjà enregistré à ce nom. Vois avec un responsable du club.");
  const id = libre ? libre.id : Number(db.prepare("INSERT INTO entraineurs (nom) VALUES (?)").run(complet).lastInsertRowid);
  db.prepare("UPDATE entraineurs SET compte_id = ?, visible = ? WHERE id = ?").run(compte.id, visible ? 1 : 0, id);
  return { fiche: db.prepare("SELECT * FROM entraineurs WHERE id = ?").get(id), reprise: !!libre };
}

/** Relie une fiche existante à un compte qui a accès à la console et n'a pas encore de fiche */
export function relierEntraineur(ficheId, compteId) {
  const f = db.prepare("SELECT * FROM entraineurs WHERE id = ?").get(Number(ficheId)), c = compteParId(Number(compteId));
  if (!f || !c || !(estAdmin(c) || estEntraineur(c))) throw new Error("Choisis un compte qui a accès à la console.");
  if (ficheActive(f)) throw new Error("Cette fiche est déjà reliée à un compte.");
  if (ficheEntraineur(c)) throw new Error("Ce compte a déjà sa fiche d'entraîneur.");
  db.prepare("UPDATE entraineurs SET compte_id = ? WHERE id = ?").run(c.id, f.id);
}

/** Les responsables savent qui s'est présenté, et sous quel nom (une fiche reprise donne accès à ses groupes) */
export async function annoncerEntraineur(compte, { fiche, reprise }) {
  try {
    const { envoyer } = await import("./notifs.mjs");
    const ids = db.prepare("SELECT * FROM comptes WHERE email_verifie = 1").all().filter(estAdmin).map((c) => c.id);
    for (const id of ids) {
      const abonnes = db.prepare("SELECT * FROM abonnements WHERE compte_id = ? AND (',' || themes || ',') LIKE '%,admin,%'").all(id);
      await envoyer({ cle: `entraineur-${fiche.id}-${compte.id}-${id}-${Date.now()}`, theme: "admin", titre: `🏊 ${fiche.nom} a rejoint la console`,
        texte: `${compte.email} s'est présenté sous ce nom.${reprise ? " Sa fiche existait déjà : ses groupes et ses créneaux lui sont reliés." : " Tu peux lui attribuer ses groupes et ses créneaux."}`, lien: "/console/entraineurs#entraineurs", abonnes, compte_id: id });
    }
  } catch (e) { console.error("annonce entraîneur", e); }
}
