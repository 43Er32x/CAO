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
    // « NOM Prénom (2002) H FRA - CLUB » (H = homme, parfois M) ou « NOM Prénom » seul
    const m = /^(.*?) \((\d{4})\) ([FMH])\b/.exec(x.ind) ?? [];
    return { iuf: String(x.iuf), nom: m[1] ?? x.ind, annee: Number(m[2]) || null, sexe: m[3] === "H" ? "M" : m[3] ?? null, club: x.clb ?? "" };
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

/** Toutes les performances d'un nageur dans un bassin (vue « Performances » de l'extranat) : une ligne par course. */
export function lirePerformances(html, bassin) {
  const res = [];
  for (const tr of html.replace(/data-tippy-content='[^']*'/g, "").match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
    const th = /<th[^>]*scope="row"[^>]*>([\s\S]*?)<\/th>/.exec(tr);
    if (!th) continue;
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => texte(m[1]));
    const temps = (tds[0] ?? "").split(" ").pop() ?? "";
    const c = centiemes(temps);
    const date = /(\d{2})\/(\d{2})\/(\d{4})/.exec(tds[4] ?? "");
    if (!c || !date) continue;
    res.push({
      epreuve: texte(th[1]), bassin, temps, centiemes: c,
      age: Number((/(\d+) ans/.exec(tds[1] ?? "") ?? [])[1]) || null,
      points: Number((/(\d+) pts/.exec(tds[2] ?? "") ?? [])[1]) || null,
      lieu: (tds[3] ?? "").replace(/\(\w{3}\)/, "").trim(),
      date: `${date[3]}-${date[2]}-${date[1]}`,
      niveau: (tds[5] ?? "").replace(/[\[\]]/g, "") || null,
      idcpt: (/idcpt=(\d+)/.exec(tr) ?? [])[1] ?? null,
      club: tds[7] ?? "",
    });
  }
  return res;
}

/** Historique complet d'un nageur (bassins de 25 et 50 m) : fiche + toutes ses courses. */
export async function historique(iuf, pause = async () => {}) {
  const base = `${FFN}/nat_recherche.php?idact=nat&idrch_id=${encodeURIComponent(iuf)}&idopt=prf`;
  const h25 = await lire(`${base}&idbas=25`);
  await pause();
  const h50 = await lire(`${base}&idbas=50`);
  const id = lireFiche(h25);
  return { nom: id.nom, annee: id.annee, sexe: id.sexe, nbPerfs: id.nbPerfs, chronos: [...lirePerformances(h25, 25), ...lirePerformances(h50, 50)] };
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
  // Lecture ligne à ligne (<tr>) : en-tête de nageur (nom, année, [IUF]) puis ses courses
  const EVOL = { "arrow-trend-up": "amelioration", equals: "egal", "arrow-trend-down": "baisse", plus: "nouvelle" };
  const nageurs = [];
  let courant = null;
  for (const tr of html.replace(/<script[\s\S]*?<\/script>/g, " ").split(/<tr[\s>]/).slice(1)) {
    const brut = texte(tr);
    const n = /([^|]+?) \((\d{4})\/\d+ ans\)/.exec(brut);
    const iuf = /\[(\d{5,9})\]/.exec(brut)?.[1];
    if (n && iuf) { courant = { iuf, nom: n[1].trim(), annee: Number(n[2]), courses: [] }; nageurs.push(courant); continue; }
    if (!courant) continue;
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => texte(m[1]));
    if (tds.length < 5) continue;
    const place = /^(\d+)(?:er|e)$/.exec(tds[0])?.[1];
    const epreuve = tds[1];
    // Disqualification, forfait, abandon : « --- » à la place du classement et un code à la place du temps
    if (tds[0] === "---") {
      const code = tds.slice(3).find((x) => /^(DSQ|DNS|DNF|ABD|NC|DQ)\b/.test(x));
      if (code && epreuve) (courant.incidents ??= []).push({ epreuve, phase: tds[2] ?? "", code, relayeur: Number(/(\d+)\s*(?:er|e) Relay/.exec(tds[3] ?? "")?.[1]) || null });
      continue;
    }
    // Relais : gardés à part (composition et temps de chaque relayeur lus ensuite sur la page de l'épreuve)
    if (/^\d+x\d+/.test(epreuve)) {
      const t = tds.find((x) => /^\d{2}:\d{2}\.\d{2}$/.test(x)), idepr = /go=epr\S*?idepr=(\d+)/.exec(tr)?.[1];
      if (t && idepr) (courant.relais ??= []).push({ place: place ? Number(place) : null, epreuve, phase: tds[2] ?? "", temps: t, centiemes: centiemes(t), points: Number(tds.map((x) => /^(\d+) pts$/.exec(x)?.[1]).find(Boolean)) || null, idepr });
    }
    if (!place || /^4x/.test(epreuve) || !/(Nage Libre|Dos|Brasse|Papillon|4 Nages)/.test(epreuve)) continue;
    const temps = tds.find((x) => /^\d{2}:\d{2}\.\d{2}$/.test(x));
    if (!temps) continue;
    const pts = tds.map((x) => /^(\d+) pts$/.exec(x)?.[1]).find(Boolean);
    const icone = /fa-solid fa-(arrow-trend-up|equals|arrow-trend-down|plus)/.exec(tr)?.[1];
    const avant = /MPP : (\d{2}:\d{2}\.\d{2})/.exec(tr)?.[1] ?? null;
    courant.courses.push({ place: Number(place), epreuve, phase: tds[2] ?? "", temps, centiemes: centiemes(temps), points: pts ? Number(pts) : null, evolution: icone ? EVOL[icone] : null, ancien: avant });
  }
  const bassin = Number(/Bassin de[\s\S]{0,300}?(25|50) m[èe]tres/.exec(html)?.[1]) || null;
  return { titre: morceaux.join(" - ").trim() || entete, lieu, date: dateFin(quand), quand, bassin, nageurs };
}

/** Page d'une épreuve de relais : équipes (place, club, temps, relayeurs dans l'ordre, temps de chaque relayeur) */
export function lireRelaisEpreuve(html) {
  const decode = (s) => s.replace(/&(amp|lt|gt|quot|#039|nbsp);/g, (m) => ENTITES[m]);
  const equipes = [];
  let eq = null;
  for (const tr of html.replace(/<script[\s\S]*?<\/script>/g, " ").split(/<tr[\s>]/).slice(1)) {
    const iuf = /idres=\d+#(\d{5,9})"/.exec(tr)?.[1] ?? /#(\d{5,9})"/.exec(tr)?.[1];
    const sans = tr.replace(/data-tippy-content='[^']*'/g, "").replace(/data-tippy-content="[^"]*"/g, "");
    const n = /([^|>]+?) \((\d{4})\/\d+ ans\)/.exec(texte(sans));
    if (!iuf || !n) continue;
    const placeTxt = /^\s*(\d+)\.\s*/.exec(n[1]);
    const membre = { iuf, nom: n[1].replace(/^\s*\d+\.\s*/, "").trim(), annee: Number(n[2]) };
    const clubA = /Détail des performances pour ce club"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/.exec(tr);
    if (clubA) {
      const temps = /text-blue-600'>(\d{2}:\d{2}\.\d{2})</.exec(tr)?.[1] ?? null;
      const tip = decode(/data-tippy-content='([^']*m : [^']*)'/.exec(tr)?.[1] ?? "");
      const pas = [...tip.matchAll(/(\d+) m : <\/td><td[^>]*>(\d{2}:\d{2}\.\d{2})<\/td><td[^>]*>\([^)]*\)<\/td><td[^>]*>(?:\[(\d{2}:\d{2}\.\d{2})\])?<\/td>/g)]
        .map((m) => ({ d: Number(m[1]), relais: m[3] ?? null })).sort((a, b) => a.d - b.d).filter((x) => x.relais).map((x) => x.relais);
      eq = { place: placeTxt ? Number(placeTxt[1]) : null, club: texte(clubA[1]), temps, centiemes: temps ? centiemes(temps) : null,
        points: Number(/(\d+) pts/.exec(texte(sans))?.[1]) || null, partiels: pas, membres: [membre] };
      equipes.push(eq);
    } else if (eq) eq.membres.push(membre);
  }
  for (const e of equipes) if (e.partiels.length === e.membres.length) e.membres.forEach((m, i) => { m.partiel = e.partiels[i]; });
  return equipes;
}
export async function relaisEpreuve(idcpt, idepr) {
  return lireRelaisEpreuve(await lire(`${FFN}/resultats.php?idact=nat&idcpt=${encodeURIComponent(idcpt)}&go=epr&idepr=${encodeURIComponent(idepr)}`));
}

export async function resultatsClub(idcpt) {
  return lireResultatsClub(await lire(`${FFN}/resultats.php?idact=nat&idcpt=${encodeURIComponent(idcpt)}&go=res&idclb=${CLUB_FFN.id}`));
}
