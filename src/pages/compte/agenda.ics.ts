/** Abonnement iCal de Mon espace : convocations (hors absences) et qualifications FFN des nageurs du compte. Accès par jeton secret. */
import type { APIRoute } from "astro";
import { compteDuJeton, agendaDuCompte, qualifsDuCompte } from "../../lib/convocations.mjs";
export const prerender = false;
const esc = (s: string) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const jour = (d: string) => d.replace(/-/g, "");
const lendemain = (d: string) => new Date(Date.parse(d + "T12:00:00Z") + 86400000).toISOString().slice(0, 10).replace(/-/g, "");
const plier = (l: string) => { const out = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = " " + s.slice(74); } out.push(s); return out.join("\r\n"); };
export const GET: APIRoute = async ({ url }) => {
  const id = compteDuJeton(url.searchParams.get("k"));
  if (!id) return new Response("Lien d'agenda invalide.", { status: 404 });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const evts: string[] = [];
  for (const v of agendaDuCompte(id) as any[]) {
    if (v.statut === "non") continue;
    const desc = [v.epreuves ? "Épreuves : " + v.epreuves : "", v.rdv ? "Rendez-vous : " + v.rdv : "", v.infos ?? "", v.statut === "attente" ? "⏳ Présence à confirmer dans Mon espace" : "✅ Présence confirmée"].filter(Boolean).join("\n");
    evts.push(["BEGIN:VEVENT", "UID:convoc-" + v.compet_id + "-" + v.iuf + "@cao-natation", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + jour(v.debut), "DTEND;VALUE=DATE:" + lendemain(v.fin),
      "SUMMARY:" + esc((v.annulee ? "ANNULÉ · " : "🏊 ") + v.titre + " · " + v.nom), v.lieu || v.adresse ? "LOCATION:" + esc([v.lieu, v.adresse].filter(Boolean).join(", ")) : "", "DESCRIPTION:" + esc(desc),
      v.annulee ? "STATUS:CANCELLED" : "STATUS:CONFIRMED", "END:VEVENT"].filter(Boolean).map(plier).join("\r\n"));
  }
  for (const q of (await qualifsDuCompte(id)) as any[]) {
    evts.push(["BEGIN:VEVENT", "UID:qualif-" + jour(q.debut) + "-" + q.iuf + "@cao-natation", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + jour(q.debut), "DTEND;VALUE=DATE:" + lendemain(q.fin),
      "SUMMARY:" + esc("🏅 " + q.titre + " · " + q.nom), q.lieu ? "LOCATION:" + esc(q.lieu) : "", "DESCRIPTION:" + esc("Qualifié(e) · " + (q.epreuves || "")), "END:VEVENT"].filter(Boolean).map(plier).join("\r\n"));
  }
  const corps = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CAO Natation//Agenda//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:CAO Natation · compétitions", "X-WR-TIMEZONE:Europe/Paris", "REFRESH-INTERVAL;VALUE=DURATION:PT6H", ...evts, "END:VCALENDAR"].join("\r\n") + "\r\n";
  return new Response(corps, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900", "Content-Disposition": 'inline; filename="cao-natation.ics"' } });
};
