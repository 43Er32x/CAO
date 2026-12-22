/**
 * Groupes de compétition déduits, saison par saison : la FFN ne connaît pas les groupes d'entraînement,
 * on rapproche donc les nageurs du CAO qui font les mêmes compétitions (surtout les petites), nagent les mêmes relais
 * et ont des âges proches, puis on forme des communautés (méthode de Louvain). Mis en cache 6 heures.
 */
import { db } from "./db.mjs";

const saisonDe = (d) => (Number(d.slice(5, 7)) >= 9 ? Number(d.slice(0, 4)) + 1 : Number(d.slice(0, 4)));

/** Poids de l'écart d'âge : jamais un adulte (20 ans et plus dans la saison) avec un jeune, rien au-delà de 4 ans d'écart entre jeunes */
function facteurAge(ya, yb, s) {
  if (!(ya > 1900 && yb > 1900)) return 0.3;
  const adA = s - ya >= 20, adB = s - yb >= 20;
  if (adA !== adB) return 0;
  if (adA) return 1;
  const dd = Math.abs(ya - yb);
  return dd > 4 ? 0 : Math.exp(-dd / 3);
}

/** Louvain (une passe de déplacements locaux) sur un graphe pondéré : Map nœud → communauté */
function louvain(noeuds, aretes) {
  const adj = new Map(noeuds.map((n) => [n, new Map()]));
  let m2 = 0;
  for (const [k, w] of aretes) {
    const [a, b] = k.split("|");
    adj.get(a).set(b, (adj.get(a).get(b) ?? 0) + w);
    adj.get(b).set(a, (adj.get(b).get(a) ?? 0) + w);
    m2 += 2 * w;
  }
  const comm = new Map(noeuds.map((n) => [n, n]));
  const deg = new Map(noeuds.map((n) => [n, [...adj.get(n).values()].reduce((a, b) => a + b, 0)]));
  const tot = new Map(deg);
  let bouge = true, tours = 0;
  while (bouge && tours++ < 30) {
    bouge = false;
    for (const n of noeuds) {
      const ki = deg.get(n), c0 = comm.get(n);
      if (!ki) continue;
      const liens = new Map();
      for (const [v, w] of adj.get(n)) liens.set(comm.get(v), (liens.get(comm.get(v)) ?? 0) + w);
      tot.set(c0, tot.get(c0) - ki);
      let mieux = c0, gain = (liens.get(c0) ?? 0) - (tot.get(c0) * ki) / m2;
      for (const [c, w] of liens) { const g = w - (tot.get(c) * ki) / m2; if (g > gain + 1e-9) { gain = g; mieux = c; } }
      tot.set(mieux, (tot.get(mieux) ?? 0) + ki);
      if (mieux !== c0) { comm.set(n, mieux); bouge = true; }
    }
  }
  return comm;
}

let cache = null;
function calculer() {
  const nageurs = new Map(db.prepare("SELECT iuf, annee FROM nageurs WHERE masque = 0 AND etoile IS NULL").all().map((n) => [n.iuf, n]));
  const dates = new Map(db.prepare(`SELECT idcpt, MIN(d) d FROM (SELECT idcpt, date d FROM competitions UNION ALL SELECT idcpt, MIN(date) FROM chronos WHERE idcpt IS NOT NULL GROUP BY idcpt) WHERE d IS NOT NULL GROUP BY idcpt`).all().map((r) => [r.idcpt, r.d]));
  const saisons = new Map();
  const S = (s) => saisons.get(s) ?? saisons.set(s, { comp: new Map(), relais: new Map() }).get(s);
  for (const p of db.prepare(`SELECT iuf, idcpt FROM chronos WHERE club = 'CA ORSAY' AND idcpt IS NOT NULL UNION SELECT iuf, idcpt FROM courses`).iterate()) {
    const d = dates.get(p.idcpt);
    if (!d || !nageurs.has(p.iuf)) continue;
    const c = S(saisonDe(d)).comp;
    (c.get(p.idcpt) ?? c.set(p.idcpt, new Set()).get(p.idcpt)).add(p.iuf);
  }
  for (const r of db.prepare("SELECT r.idcpt, r.id, m.iuf FROM relais r JOIN relais_membres m ON m.relais_id = r.id WHERE m.iuf IS NOT NULL").iterate()) {
    const d = dates.get(r.idcpt);
    if (!d || !nageurs.has(r.iuf)) continue;
    const rel = S(saisonDe(d)).relais;
    (rel.get(r.id) ?? rel.set(r.id, new Set()).get(r.id)).add(r.iuf);
  }
  const parSaison = new Map();
  for (const [s, { comp, relais }] of saisons) {
    const nb = new Map();
    for (const e of comp.values()) for (const i of e) nb.set(i, (nb.get(i) ?? 0) + 1);
    const actifs = [...nb].filter(([, k]) => k >= 2).map(([i]) => i);
    const A = new Set(actifs);
    const aretes = new Map();
    const ajouter = (a, b, w) => { if (w <= 0) return; const k = a < b ? `${a}|${b}` : `${b}|${a}`; aretes.set(k, (aretes.get(k) ?? 0) + w); };
    const an = (i) => nageurs.get(i).annee;
    for (const e of comp.values()) {
      const L = [...e].filter((i) => A.has(i));
      if (L.length < 2) continue;
      const w = 1 / Math.log2(L.length + 1);
      for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) ajouter(L[x], L[y], w * facteurAge(an(L[x]), an(L[y]), s));
    }
    for (const e of relais.values()) {
      const L = [...e].filter((i) => A.has(i));
      for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) ajouter(L[x], L[y], 0.6 * facteurAge(an(L[x]), an(L[y]), s));
    }
    const comm = louvain(actifs, aretes);
    const groupes = new Map();
    for (const [n, c] of comm) (groupes.get(c) ?? groupes.set(c, []).get(c)).push(n);
    const deNageur = new Map();
    for (const g of groupes.values()) if (g.length >= 3) for (const n of g) deNageur.set(n, g);
    parSaison.set(s, { deNageur, comp, relais });
  }
  return parSaison;
}

/** Groupes d'un nageur, de la saison la plus récente à la plus ancienne : [{ saison, membres: [{ iuf, compets, relais }] }] (lui exclu, triés par compétitions communes) */
export function groupesDuNageur(iuf) {
  if (!cache || cache.t < Date.now() - 6 * 3_600_000) cache = { t: Date.now(), v: calculer() };
  const res = [];
  for (const [saison, { deNageur, comp, relais }] of cache.v) {
    const g = deNageur.get(iuf);
    if (!g) continue;
    const mesComps = [...comp.values()].filter((e) => e.has(iuf)), mesRelais = [...relais.values()].filter((e) => e.has(iuf));
    const membres = g.filter((m) => m !== iuf).map((m) => ({
      iuf: m,
      compets: mesComps.filter((e) => e.has(m)).length,
      relais: mesRelais.filter((e) => e.has(m)).length,
    })).sort((a, b) => b.compets - a.compets || b.relais - a.relais);
    res.push({ saison, membres });
  }
  return res.sort((a, b) => b.saison - a.saison);
}
