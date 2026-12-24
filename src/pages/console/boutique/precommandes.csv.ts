/** Export des précommandes, avec les filtres de l'onglet (?article=&statut=). */
import type { APIRoute } from "astro";
import { compteCourant, estAdmin } from "../../../lib/auth.mjs";
import { filtresDe, precommandes, statutCourt } from "../../../lib/precommandes.mjs";
export const prerender = false;
const BOM = String.fromCharCode(0xfeff);
// Une cellule qui commence par = + - @ serait lue comme une formule par le tableur : précédée d'une apostrophe
const cel = (v: unknown) => { const s = String(v ?? ""); return /[";\n\r]|^[=+\-@\t\r]/.test(s) ? `"${s.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"` : s; };
const euro = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const jour = (d: string | null) => (d ? new Date(d.replace(" ", "T") + "Z").toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "");
export const GET: APIRoute = ({ cookies, url }) => {
  if (!estAdmin(compteCourant(cookies))) return new Response("Interdit", { status: 403 });
  const tete = ["Référence", "Date", "Nageur", "E-mail", "Article", "Taille / couleur", "Quantité", "Prix unitaire €", "Total €", "Statut", "Paiement", "Payée le"];
  const corps = (precommandes(filtresDe(url) as any) as any[]).map((l) => [l.reference, jour(l.cree_le), l.nageur, l.email, l.article, l.taille, l.quantite, euro(l.prix), euro(l.prix * l.quantite), statutCourt(l.statut), l.paiement, jour(l.paye_le)].map(cel).join(";"));
  return new Response(BOM + [tete.join(";"), ...corps].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="precommandes-cao-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "private, no-store" } });
};
