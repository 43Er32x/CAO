/**
 * Lecture des pages publiques de l'extranat FFN (ffn.extranat.fr) pour les nageurs du CA Orsay (structure 514).
 * Requêtes espacées, identifiées, une fois par jour au plus par nageur (voir scripts/sync-ffn.mjs).
 */
export const FFN = "https://ffn.extranat.fr/webffn";
export const CLUB_FFN = { id: "514", nom: "CA ORSAY" };
const UA = "Mozilla/5.0 (compatible; CAO-Natation-2027/1.0; +https://cao.getyourunicorn.com)";

const ENTITES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#039;": "'", "&nbsp;": " " };
const texte = (html) => html.replace(/<[^>]+>/g, " ").replace(/&(amp|lt|gt|quot|#039|nbsp);/g, (m) => ENTITES[m]).replace(/\s+/g, " ").trim();

export async function lire(url) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/json" }, signal: AbortSignal.timeout(25_000) });
  if (!r.ok) throw new Error(`FFN ${r.status} ${url}`);
  return await r.text();
}

/** Recherche par nom ou IUF : [{ iuf, nom, annee, sexe, club }] */
export async function rechercher(q) {
  const brut = await lire(`${FFN}/_recherche.php?go=ind&idrch=${encodeURIComponent(q)}`);
  let liste = [];
  try { liste = JSON.parse(brut); } catch { return []; }
  return liste.filter((x) => x.iuf).map((x) => {
    const m = /^(.*?) \((\d{4})\) ([FM]) /.exec(x.ind) ?? [];
    return { iuf: String(x.iuf), nom: m[1] ?? x.ind, annee: Number(m[2]) || null, sexe: m[3] ?? null, club: x.clb ?? "" };
  });
}

/** temps « 01:03.02 » → centièmes */
export function centiemes(t) {
  const m = /^(?:(\d+):)?(\d+)[.,](\d{2})$/.exec(t.trim());
  return m ? (Number(m[1] ?? 0) * 60 + Number(m[2])) * 100 + Number(m[3]) : null;
}

/** Fiche d'un nageur : identité et meilleures performances personnelles (25 m et 50 m). */
export function lireFiche(html) {
  const h5 = /<h5[^>]*>([\s\S]*?)<\/h5>/.exec(html);
  const ident = h5 ? texte(h5[1]) : "";
  const mi = /^(.*?) \((\d{4})\)/.exec(ident);
  const sexe = /fa-venus/.test(h5?.[1] ?? "") ? "F" : /fa-mars/.test(h5?.[1] ?? "") ? "M" : null;
  const nbPerfs = Number((/possède\s*<b>(\d+)<\/b>/.exec(html) ?? [])[1] ?? 0);
  const perfs = [];
  const sections = html.split(/Bassin : (25|50) mètres/);
  for (let i = 1; i < sections.length; i += 2) {
    const bassin = Number(sections[i]);
    const corps = sections[i + 1].split("</table>")[0];
    for (const tr of corps.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
      const th = /<th[^>]*>([\s\S]*?)<\/th>/.exec(tr);
      if (!th) continue;
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => texte(m[1]));
      const temps = (tds[0] ?? "").split(" ").pop() ?? "";
      const c = centiemes(temps);
      if (!c) continue;
      const date = /(\d{2})\/(\d{2})\/(\d{4})/.exec(tds[4] ?? "");
      perfs.push({
        epreuve: texte(th[1]), bassin, temps, centiemes: c,
        age: Number((/(\d+) ans/.exec(tds[1] ?? "") ?? [])[1]) || null,
        points: Number((/(\d+) pts/.exec(tds[2] ?? "") ?? [])[1]) || null,
        lieu: (tds[3] ?? "").replace(/\(\w{3}\)/, "").trim(),
        date: date ? `${date[3]}-${date[2]}-${date[1]}` : null,
        niveau: (tds[5] ?? "").replace(/[\[\]]/g, "") || null,
        club: tds[7] ?? "",
        idcpt: (/idcpt=(\d+)/.exec(tr) ?? [])[1] ?? null,
      });
    }
  }
  const competitions = [...new Set([...html.matchAll(/idcpt=(\d+)/g)].map((m) => m[1]))];
  return { nom: mi?.[1] ?? ident, annee: mi ? Number(mi[2]) : null, sexe, nbPerfs, perfs, competitions };
}

export async function fiche(iuf) {
  return lireFiche(await lire(`${FFN}/nat_recherche.php?idact=nat&idrch_id=${encodeURIComponent(iuf)}`));
}

/** Annuaire qualificatif du club pour une saison (idsai = année de fin) : [{ competition, iuf, nom, annee, epreuves }] */
export function lireQualifs(html) {
  const t = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " | ").replace(/&(amp|lt|gt|quot|#039|nbsp);/g, (m) => ENTITES[m]);
  const jetons = t.split("|").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const res = [];
  let competition = null, courant = null;
  for (let i = 0; i < jetons.length; i++) {
    const j = jetons[i];
    if (/^Qualifications (définitives|provisoires)/.test(j) && i > 0) { competition = jetons[i - 1].replace(/\s*-$/, ""); courant = null; continue; }
    const n = /^\d+\. (.+) \((\d{4})\/\d+ ans\)$/.exec(j);
    if (n && competition) {
      const iuf = jetons.slice(i + 1, i + 5).map((x) => /^\[(\d+)\]$/.exec(x)?.[1]).find(Boolean);
      if (iuf) { courant = { competition, iuf, nom: n[1], annee: Number(n[2]), epreuves: [] }; res.push(courant); }
      continue;
    }
    if (courant && /^(\d+ (NL|Dos|Bra\.|Pap\.|4 N\.))\*?$/.test(j)) courant.epreuves.push(j.replace("*", ""));
    if (/^ESPACE RESSOURCES/.test(j)) break;
  }
  return res;
}

export async function qualifs(saison) {
  return lireQualifs(await lire(`${FFN}/nat_perfs.php?idact=nat&go=clt&idsai=${saison}&idtrt=str&idrch_id=${CLUB_FFN.id}`));
}

const MOIS = { janvier: 1, février: 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, août: 8, aout: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12, decembre: 12 };
/** « Du Samedi 10 au Dimanche 11 Octobre 2026 » ou « Le Samedi 10 Octobre 2026 » → date ISO du dernier jour */
function dateFin(s) {
  const m = /(\d{1,2}) (\p{L}+) (\d{4})\s*$/u.exec(s.trim());
  const mois = m ? MOIS[m[2].toLowerCase()] : null;
  return m && mois ? `${m[3]}-${String(mois).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/** Résultats d'une compétition pour le club : titre, lieu, date et courses de chaque nageur du CAO. */
export function lireResultatsClub(html) {
  const titres = [...html.matchAll(/<(h[1-5]|p)[^>]*class="[^"]*(?:text-(?:xl|2xl|3xl|lg)|font-bold)[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => texte(m[2])).filter(Boolean);
  const entete = titres[0] ?? "";
  const quand = titres.find((t) => /^(Du|Le) /.test(t)) ?? "";
  const morceaux = entete.split(" - ");
  const lieu = morceaux.length > 1 ? morceaux.pop().replace(/\s*\(\w{3}\)\s*$/, "").trim() : null;
  const t = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " | ").replace(/&(amp|lt|gt|quot|#039|nbsp);/g, (m) => ENTITES[m]).replace(/&egrave;/g, "è");
  const jetons = t.split("|").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const nageurs = [];
  let courant = null;
  for (let i = 0; i < jetons.length; i++) {
    const j = jetons[i];
    const n = /^(.+) \((\d{4})\/\d+ ans\)$/.exec(j);
    if (n) {
      const iuf = jetons.slice(i + 1, i + 4).map((x) => /^\[(\d+)\]$/.exec(x)?.[1]).find(Boolean);
      courant = iuf ? { iuf, nom: n[1], annee: Number(n[2]), courses: [] } : null;
      if (courant) nageurs.push(courant);
      continue;
    }
    const place = /^(\d+)(?:er|e)$/.exec(j);
    if (courant && place) {
      const epreuve = jetons[i + 1] ?? "";
      if (/^4x/.test(epreuve) || !/(Nage Libre|Dos|Brasse|Papillon|4 Nages)/.test(epreuve)) continue;
      const phase = jetons[i + 2] ?? "";
      const temps = jetons.slice(i + 3, i + 6).find((x) => /^\d{2}:\d{2}\.\d{2}$/.test(x));
      const pts = jetons.slice(i + 3, i + 8).map((x) => /^(\d+) pts$/.exec(x)?.[1]).find(Boolean);
      if (temps) courant.courses.push({ place: Number(place[1]), epreuve, phase, temps, centiemes: centiemes(temps), points: pts ? Number(pts) : null });
    }
  }
  return { titre: morceaux.join(" - ").trim() || entete, lieu, date: dateFin(quand), quand, nageurs };
}

export async function resultatsClub(idcpt) {
  return lireResultatsClub(await lire(`${FFN}/resultats.php?idact=nat&idcpt=${encodeURIComponent(idcpt)}&go=res&idclb=${CLUB_FFN.id}`));
}
