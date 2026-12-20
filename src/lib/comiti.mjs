/** Import des groupes publiés sur cao.comiti-sport.fr (section Natation) : seul point de départ des groupes du site. */
const UA = "Mozilla/5.0 (compatible; CAO-Natation-2027/1.0; +https://cao.getyourunicorn.com)";
const ENT = { "&amp;": "&", "&#039;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
export async function lireComitiEnLigne() {
  const r = await fetch("https://cao.comiti-sport.fr/activites/school", { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Comiti ${r.status}`);
  return lireComiti(await r.text());
}
export function lireComiti(html) {
  const t = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " | ").replace(/&(amp|#039|quot|lt|gt|nbsp);/g, (m) => ENT[m]);
  const j = t.split("|").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const groupes = [];
  for (let i = 0; i < j.length; i++) {
    if (!/^Section Natation\s*:$/.test(j[i])) continue;
    const bloc = j.slice(i, i + 40);
    const fin = bloc.findIndex((x, k) => k > 0 && /^Section .+:$/.test(x));
    const b = fin > 0 ? bloc.slice(0, fin) : bloc;
    const idx = b.findIndex((x) => /^#\d+$/.test(x));
    if (idx < 0) continue;
    const id = b[idx].slice(1);
    const categorie = b[idx - 1];
    const nom = b[idx + 1];
    let k = idx + 2, naissance = null;
    const nm = /^\((\d{4})–(\d{4})\)$/.exec(b[k] ?? "");
    if (nm) { naissance = [Number(nm[1]), Number(nm[2])]; k++; }
    const jourIdx = b.findIndex((x) => /^(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)$/.test(x));
    const entraineur = jourIdx > k ? b.slice(k, jourIdx).join(" ") : null;
    const jour = jourIdx >= 0 ? b[jourIdx] : null;
    const horaire = jourIdx >= 0 ? b[jourIdx + 1] : null;
    const lieu = jourIdx >= 0 ? b[jourIdx + 2] : null;
    const placesTxt = b.find((x) => /place\(s\)|Liste d'attente|Complet/i.test(x)) ?? "";
    const places = /^(\d+) place/.exec(placesTxt) ? Number(/^(\d+)/.exec(placesTxt)[1]) : 0;
    const prix = b.filter((x) => /^\d+[.,]\d{2} €$/.test(x)).map((x) => Number(x.replace(" €", "").replace(",", ".")));
    groupes.push({ id, categorie, nom, naissance, entraineur, jour, horaire, lieu, places, attente: /attente/i.test(placesTxt), tarif: prix[0] ?? null, tarifReduit: prix[1] ?? null });
  }
  return groupes;
}
