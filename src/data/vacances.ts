// Vacances scolaires zone C (Paris, Créteil, Versailles), calendrier officiel de l'Éducation nationale
// (data.education.gouv.fr, jeu « fr-en-calendrier-scolaire »). debut : premier jour sans classe ; reprise : jour de la rentrée.
// Le bureau du club et la permanence sont fermés pendant ces périodes.
export const VACANCES_ZONE_C = [
  { nom: ["Vacances de la Toussaint", "Autumn half-term"], debut: "2026-10-17", reprise: "2026-11-02" },
  { nom: ["Vacances de Noël", "Christmas holidays"], debut: "2026-12-19", reprise: "2027-01-04" },
  { nom: ["Vacances d'hiver", "Winter holidays"], debut: "2027-02-06", reprise: "2027-02-22" },
  { nom: ["Vacances de printemps", "Spring holidays"], debut: "2027-04-03", reprise: "2027-04-19" },
  { nom: ["Vacances d'été", "Summer holidays"], debut: "2027-07-03", reprise: "2027-09-02" },
  { nom: ["Vacances de la Toussaint", "Autumn half-term"], debut: "2027-10-23", reprise: "2027-11-08" },
  { nom: ["Vacances de Noël", "Christmas holidays"], debut: "2027-12-18", reprise: "2028-01-03" },
  { nom: ["Vacances d'hiver", "Winter holidays"], debut: "2028-02-12", reprise: "2028-02-28" },
  { nom: ["Vacances de printemps", "Spring holidays"], debut: "2028-04-15", reprise: "2028-05-02" },
];

/** Date du jour à Paris, AAAA-MM-JJ */
export const aujourdhuiParis = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

/** Période de vacances en cours (zone C) ou null */
export function vacancesEnCours(jour = aujourdhuiParis()) {
  return VACANCES_ZONE_C.find((v) => jour >= v.debut && jour < v.reprise) ?? null;
}
