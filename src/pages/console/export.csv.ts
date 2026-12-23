import type { APIRoute } from "astro";
import { db } from "../../lib/db.mjs";
import { compteCourant, estAdmin } from "../../lib/auth.mjs";
import { STATUTS } from "../../lib/inscriptions.mjs";
export const prerender = false;
const BOM = String.fromCharCode(0xfeff);
const cel = (v: unknown) => { const s = String(v ?? ""); return /[";\n\r]|^[=+\-@\t\r]/.test(s) ? `"${s.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"` : s; };
export const GET: APIRoute = ({ cookies, url }) => {
  const compte = compteCourant(cookies);
  if (!estAdmin(compte)) return new Response("Interdit", { status: 403 });
  const saison = Number(url.searchParams.get("saison")) || new Date().getFullYear();
  const lignes = db.prepare(`SELECT i.reference, m.nom, m.prenom, m.naissance, m.sexe, m.licence, g.nom AS groupe, g.creneau, i.statut, i.montant, i.paiement, i.paye_le,
    i.certificat_requis, i.droit_image, i.autorisation_parentale, i.contact_urgence, c.email, i.cree_le
    FROM inscriptions i JOIN membres m ON m.id = i.membre_id JOIN groupes g ON g.id = i.groupe_id JOIN comptes c ON c.id = i.compte_id WHERE i.saison = ? ORDER BY g.nom, m.nom`).all(saison) as any[];
  const tete = ["Référence", "Nom", "Prénom", "Naissance", "Sexe", "Licence FFN", "Groupe", "Créneau", "Statut", "Montant €", "Paiement", "Payé le", "Certificat requis", "Droit image", "Autorisation parentale", "Contact urgence", "Email", "Créée le"];
  const corps = lignes.map((l) => [l.reference, l.nom, l.prenom, l.naissance, l.sexe, l.licence ?? "", l.groupe, l.creneau, STATUTS[l.statut as keyof typeof STATUTS], (l.montant / 100).toFixed(2).replace(".", ","), l.paiement, l.paye_le, l.certificat_requis ? "oui" : "non", l.droit_image ? "oui" : "non", l.autorisation_parentale ? "oui" : "", l.contact_urgence, l.email, l.cree_le].map(cel).join(";"));
  return new Response(BOM + [tete.join(";"), ...corps].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="inscriptions-cao-${saison}.csv"`, "cache-control": "private, no-store" } });
};
