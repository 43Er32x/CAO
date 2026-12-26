/** Séances de la page « Préparation physique » : trois séances prêtes ou sur mesure, chrono qui enchaîne efforts et repos, carnet gardé sur l'appareil. */
import { $, $$, tr, nb, calme, choix, ecrire } from "./nage";
import { dessinerExo, duree } from "./exos";
import { montrer, nomExo, infoExo } from "./preparation";

/** s : séries ; q : répétitions ou secondes (tenu) ; c : des deux côtés ; r : repos en secondes */
type Item = { id: string; s: number; q: number; tenu?: boolean; c?: boolean; r: number };
type Seance = { nom: string; tours?: number; pause?: number; items: Item[]; note: string };
const i = (id: string, s: number, q: number, r: number, o: { tenu?: boolean; c?: boolean } = {}): Item => ({ id, s, q, r, ...o }), T = { tenu: true }, C = { c: true };
const PRETES: Record<string, Seance> = {
  debut: { nom: tr("Je débute", "Beginner"), tours: 2, pause: 60, items: [i("creux", 1, 15, 20, T), i("planche", 1, 20, 20, T), i("squat", 1, 10, 20), i("pompes", 1, 6, 20), i("rotation", 1, 12, 20, C)], note: tr("Pompes sur les genoux au début. Deux fois par semaine. Il te faut un élastique léger.", "Start with push-ups on your knees. Twice a week. You need a light band.") },
  regulier: { nom: tr("Je nage régulièrement", "Regular swimmer"), tours: 3, pause: 60, items: [i("creux", 1, 25, 15, T), i("laterale", 1, 20, 15, { ...T, ...C }), i("coude", 1, 12, 15), i("pompes", 1, 8, 15), i("squat", 1, 12, 15), i("pont", 1, 10, 15), i("rotation", 1, 12, 15, C)], note: tr("Deux à trois fois par semaine, jamais deux jours de suite. Il te faut un élastique.", "Two or three times a week, never two days in a row. You need a band.") },
  compet: { nom: tr("Je fais des compétitions", "Competitive swimmer"), items: [i("saut", 3, 5, 45), i("longueur", 3, 4, 45), i("coude", 3, 8, 60), i("pompes", 3, 10, 45), i("creux", 3, 30, 30, T), i("laterale", 2, 30, 30, { ...T, ...C }), i("pointe", 2, 15, 20, C), i("rotation", 2, 15, 30, C), i("ecarte", 2, 15, 30)], note: tr("Les sauts d'abord, en baskets, sur un sol sec, et avant de nager. Avant 15 ans, fais valider la séance par ton entraîneur.", "Jumps first, in trainers, on a dry floor, and before you swim. Under 15, have your coach approve the session.") },
};
/* Sur mesure : pour chaque but, deux séances différentes à faire dans la semaine, sans exercice en commun, par ordre de priorité. Le matériel et l'âge minimum viennent des boutons de la page. */
const BUTS: Record<string, { a: string[]; b: string[]; na: string; nb: string }> = {
  general: { na: tr("pousser et gainer", "push and brace"), nb: tr("tirer et tourner", "pull and rotate"), a: ["squat", "tractions", "pompes", "planche", "rotation", "pont", "insecte", "mollets", "omoplates", "lancer"], b: ["fente", "tirage", "rowing", "laterale", "creux", "y", "charniere", "chien", "ecarte", "pointe", "chat"] },
  vite: { na: tr("force", "strength"), nb: tr("sauts et vitesse", "jumps and speed"), a: ["squat", "tractions", "charniere", "tirage", "pompes", "creux", "rotation", "pont", "mollets", "omoplates"], b: ["saut", "lancer", "longueur", "fente", "coude", "laterale", "pointe", "ecarte", "planche", "insecte"] },
  epaules: { na: tr("stabiliser", "steady"), nb: tr("ouvrir", "open up"), a: ["rotation", "omoplates", "rowing", "planche", "coude", "insecte", "pectoraux", "pont"], b: ["ecarte", "y", "visage", "fleche", "chien", "laterale", "chat", "pompes"] },
  souple: { na: tr("haut du corps", "upper body"), nb: tr("bas du corps", "lower body"), a: ["fleche", "pectoraux", "chat", "y", "insecte", "omoplates"], b: ["chevilles", "hanche", "pointe", "pont", "chien", "mollets"] },
};
export const titreSeance = (but: string, jour: string) => { const B = BUTS[but] ?? BUTS.general; return jour === "b" ? B.nb : B.na; };
const DOUXS = ["fleche", "chevilles", "hanche", "pectoraux", "chat"], TENUS = ["planche", "creux", "laterale"], VIFS = ["saut", "longueur", "lancer"], CHARGES = ["tractions", "rowing", "charniere", "squat"], PETITS = ["rotation", "visage", "y", "omoplates", "coude", "ecarte", "pointe"], COTES = ["fente", "hanche", "pectoraux", "rotation", "rowing", "laterale", "pointe"];
const reg = { age: "15", but: "general", equip: "0", duree: "30", jour: "a" } as Record<string, string>;
function dose(id: string): Item {
  const age = Number(reg.age), enf = age < 12, s = enf || reg.duree === "15" ? 2 : 3, c = COTES.includes(id);
  if (DOUXS.includes(id)) return { id, s: 2, q: 30, tenu: true, c, r: 15 };
  if (TENUS.includes(id)) return { id, s, q: (enf ? 15 : age < 15 ? 25 : age < 18 ? 30 : 40) - (id === "laterale" ? 5 : 0), tenu: true, c, r: 40 };
  if (VIFS.includes(id)) return { id, s, q: enf ? 4 : 5, r: enf ? 60 : 90 };
  if (PETITS.includes(id)) return { id, s, q: 12, c, r: 40 };
  if (reg.equip === "2" && CHARGES.includes(id) && age >= 15) return { id, s, q: age < 18 ? 8 : 6, c, r: 120 };
  return { id, s, q: enf ? 8 : 10, c, r: 60 };
}
const temps = (x: Item) => x.s * (x.q * (x.tenu ? 1 : 3) * (x.c ? 2 : 1) + x.r), CHAUFFE = 300;
const total = (S: Seance) => CHAUFFE + (S.tours ?? 1) * S.items.reduce((a, x) => a + temps(x), 0) + ((S.tours ?? 1) - 1) * (S.pause ?? 0);
function composer(): Seance {
  const items: Item[] = [], age = Number(reg.age); let t = CHAUFFE;
  for (const id of BUTS[reg.but][reg.jour as "a" | "b"]) { const f = infoExo(id), d = dose(id); if (f.mat > Number(reg.equip) || age < f.min || t + temps(d) > Number(reg.duree) * 60 + 45) continue; t += temps(d); items.push(d); }
  return { nom: tr("Séance ", "Session ") + reg.jour.toUpperCase() + tr(" : ", ": ") + titreSeance(reg.but, reg.jour), items, note: age < 15 ? tr("Avec un adulte formé à côté. Poids du corps et élastique léger : on arrête dès que le geste se dégrade.", "With a trained adult nearby. Body weight and a light band: stop as soon as the movement gets sloppy.") : reg.equip === "2" ? tr("Choisis une charge qui te laisse deux répétitions en réserve. Fais-toi montrer le geste avant d'ajouter du poids.", "Pick a weight that leaves you two reps in reserve. Have someone show you the movement before adding weight.") : tr("Arrête chaque série quand il te reste environ deux répétitions propres.", "End each set when you have about two clean reps left.") };
}
const el = <K extends keyof HTMLElementTagNameMap>(n: K, texte = "", classe = "") => { const e = document.createElement(n); e.textContent = texte; if (classe) e.className = classe; return e; };
const dit = (x: Item, tours?: number) => (tours ? "" : x.s + " × ") + x.q + (x.tenu ? " s" : tours ? tr(" fois", " reps") : "") + (x.c ? tr(" par côté", " per side") : "") + (tours ? "" : tr(", repos ", ", rest ") + x.r + " s");
let genre = "debut", S = PRETES.debut;
function afficher() {
  S = genre === "mesure" ? composer() : PRETES[genre]; $("#s-mesure").hidden = genre !== "mesure"; const l = $("#s-liste"); l.replaceChildren();
  const ligne = (n: string, d: string, id?: string) => { const li = el("li"); li.append(el("strong", n), el("span", d)); if (id) { const b = el("button", tr("Voir", "Watch"), "pastille"); b.type = "button"; b.setAttribute("aria-label", tr("Voir : ", "Watch: ") + n); b.addEventListener("click", () => montrer(id, true)); li.append(b); } l.append(li); };
  ligne(tr("Échauffement", "Warm-up"), tr("5 min : marche rapide, cercles de bras, squats lents", "5 min: brisk walk, arm circles, slow squats"));
  if (S.tours) ligne(S.tours + tr(" tours de circuit", " rounds"), S.pause + tr(" s de repos entre deux tours", " s of rest between rounds"));
  S.items.forEach((x) => ligne(nomExo(x.id), dit(x, S.tours), x.id));
  ecrire("s-nom", S.nom); ecrire("s-total", tr("Environ ", "About ") + nb(Math.round(total(S) / 60)) + " min"); ecrire("s-note", S.note);
}
choix("genre", (x) => { genre = x; afficher(); });
/* Le profil (âge, but, matériel, temps) reste sur l'appareil et sert aussi aux rappels */
const PROFIL = "cao-asec-profil";
for (const c of ["age", "but", "equip", "duree", "jour"]) choix("s-" + c, (x) => { reg[c] = x; afficher(); if (c !== "jour") { const { jour, ...p } = reg; try { localStorage.setItem(PROFIL, JSON.stringify(p)); } catch { /* le choix vaut pour cette visite */ } dispatchEvent(new Event("cao-profil")); } });
export const profil = () => ({ age: reg.age, but: reg.but });
export const reglerProfil = (c: string, v: string) => $$("[data-s-" + c + "]").find((b) => b.getAttribute("data-s-" + c) === v)?.click();
try { const p = JSON.parse(localStorage.getItem(PROFIL) ?? "{}"); for (const c of ["age", "but", "equip", "duree"]) if (p[c]) reglerProfil(c, String(p[c])); } catch { /* profil illisible : valeurs de départ */ }

/* ——— Chrono ——— une liste d'étapes : effort minuté, effort à valider soi-même, ou repos */
type Etape = { quoi: "chauffe" | "effort" | "repos"; id?: string; titre: string; sous: string; sec?: number };
function etapes(): Etape[] {
  const E: Etape[] = [{ quoi: "chauffe", titre: tr("Échauffement", "Warm-up"), sous: tr("Marche rapide, cercles de bras, squats lents", "Brisk walk, arm circles, slow squats"), sec: CHAUFFE }], n = S.tours ?? 1;
  for (let t = 1; t <= n; t++) {
    S.items.forEach((x) => { for (let s = 1; s <= x.s; s++) {
      const ou = S.tours ? tr("Tour ", "Round ") + t + "/" + n : tr("Série ", "Set ") + s + "/" + x.s;
      for (const cote of x.c ? [tr("premier côté", "first side"), tr("autre côté", "other side")] : [""]) E.push({ quoi: "effort", id: x.id, titre: nomExo(x.id), sous: ou + ", " + x.q + (x.tenu ? " s" : tr(" répétitions", " reps")) + (cote ? ", " + cote : ""), sec: x.tenu ? x.q : undefined });
      E.push({ quoi: "repos", titre: tr("Repos", "Rest"), sous: "", sec: x.r });
    } });
    if (t < n) E[E.length - 1].sec = S.pause;
  }
  E.pop(); E.forEach((e, k) => { if (e.quoi === "repos") { e.id = E[k + 1].id; e.sous = tr("Ensuite : ", "Next: ") + E[k + 1].titre; } }); return E;
}
const CLE = "cao-asec-carnet", zoneC = $("#chrono"), toile = $<HTMLCanvasElement>("#c-chrono"), bPause = $("#ch-pause"), bSuite = $("#ch-suite"), son = $<HTMLInputElement>("#ch-son");
let E: Etape[] = [], pos = 0, reste = 0, actif = false, pause = false, dernier = 0, debut = 0, anim = 0, audio: AudioContext | null = null, veille: { release(): Promise<void> } | null = null;
function bip(f: number, d = .12) { if (!son.checked || !audio) return; const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.18, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + d); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + d); }
async function eveil(oui: boolean) { try { if (oui) veille = await (navigator as any).wakeLock?.request("screen") ?? null; else { await veille?.release(); veille = null; } } catch { /* l'écran peut s'éteindre : sans gravité */ } }
const cadrer = () => zoneC.scrollIntoView({ block: innerHeight < 800 ? "start" : "center", behavior: calme ? "auto" : "smooth" });
function poser(k: number) {
  if (k >= E.length) return finir(); pos = k; const e = E[k]; reste = e.sec ?? 0; anim = calme && e.id ? duree(e.id) * .45 : 0; zoneC.dataset.etat = e.quoi; const change = toile.hidden !== !e.id; toile.hidden = !e.id; if (change) cadrer();
  ecrire("ch-titre", e.titre); ecrire("ch-sous", e.sous); ecrire("ch-etape", tr("Étape ", "Step ") + (k + 1) + "/" + E.length); bSuite.textContent = e.quoi === "effort" && !e.sec ? tr("Série finie", "Set done") : tr("Passer", "Skip"); bip(e.quoi === "repos" ? 440 : 880, .3); peindre();
}
function peindre() { const e = E[pos]; ecrire("ch-temps", e.sec ? (reste >= 60 ? Math.floor(Math.ceil(reste) / 60) + ":" + String(Math.ceil(reste) % 60).padStart(2, "0") : Math.ceil(reste) + " s") : tr("À ton rythme", "At your pace")); if (e.id) dessinerExo(toile, e.id, anim); }
function battre(now: number) {
  if (!actif) return; const dt = (now - dernier) / 1000; dernier = now;
  if (!pause) { if (!calme) anim += Math.min(dt, .1); if (E[pos].sec) { const a = Math.ceil(reste); reste -= dt; const b = Math.ceil(reste); if (b !== a && b > 0 && b <= 3) bip(660); if (reste <= 0) { poser(pos + 1); requestAnimationFrame(battre); return; } } peindre(); }
  requestAnimationFrame(battre);
}
function fermer() { actif = false; zoneC.hidden = true; void eveil(false); }
function finir() { fermer(); ecrire("s-bravo", tr("Séance finie en ", "Session done in ") + nb(Math.max(1, Math.round((Date.now() - debut) / 60000))) + " min."); $("#s-fin").hidden = false; $("#s-fin").scrollIntoView({ block: "center" }); bip(990, .6); }
$("#s-lancer").addEventListener("click", () => { audio ??= new AudioContext(); void audio.resume(); E = etapes(); actif = true; pause = false; bPause.textContent = tr("Pause", "Pause"); debut = Date.now(); $("#s-fin").hidden = true; zoneC.hidden = false; void eveil(true); poser(0); cadrer(); dernier = performance.now(); requestAnimationFrame(battre); });
bSuite.addEventListener("click", () => poser(pos + 1)); bPause.addEventListener("click", () => { pause = !pause; bPause.textContent = pause ? tr("Reprendre", "Resume") : tr("Pause", "Pause"); });
$("#ch-stop").addEventListener("click", fermer); document.addEventListener("visibilitychange", () => { if (actif && !document.hidden) void eveil(true); });

/* ——— Carnet ——— reste dans ce navigateur, rien n'est envoyé */
type Note = { d: string; n: string; m: number; r: string };
const lire = (): Note[] => { try { const x = JSON.parse(localStorage.getItem(CLE) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
const RESSENTI: Record<string, string> = { facile: tr("Facile", "Easy"), bien: tr("Bien", "Good"), dur: tr("Dur", "Hard"), mal: tr("Douleur", "Pain") }, NOMS: Record<string, string> = { ...Object.fromEntries(Object.entries(PRETES).map(([k, x]) => [k, x.nom])), mesure: tr("Sur mesure", "Made to measure"), "mesure-a": tr("Séance A", "Session A"), "mesure-b": tr("Séance B", "Session B") };
function carnet() {
  const n = lire(), corps = $("#carnet tbody"); $("#carnet").hidden = !n.length; $("#carnet-vide").hidden = !!n.length; corps.replaceChildren();
  n.slice(0, 10).forEach((x) => { const l = el("tr"), th = el("th", new Date(x.d).toLocaleDateString(tr("fr-FR", "en-GB"), { day: "numeric", month: "short" })); th.scope = "row"; l.append(th, el("td", NOMS[x.n] ?? ""), el("td", x.m + " min"), el("td", RESSENTI[x.r] ?? "")); corps.append(l); });
}
$$("[data-ressenti]").forEach((b) => b.addEventListener("click", () => {
  const r = b.dataset.ressenti!; try { localStorage.setItem(CLE, JSON.stringify([{ d: new Date().toISOString(), n: genre === "mesure" ? "mesure-" + reg.jour : genre, m: Math.max(1, Math.round((Date.now() - debut) / 60000)), r }, ...lire()].slice(0, 60))); } catch { /* stockage bloqué */ }
  $("#s-fin").hidden = true; carnet(); ecrire("s-conseil", r === "mal" ? tr("Arrête cet exercice et parles-en à ton entraîneur, ou à un médecin si la douleur reste.", "Stop that exercise and tell your coach, or a doctor if the pain stays.") : r === "dur" ? tr("Garde la même séance, ou enlève un tour, jusqu'à ce que le geste reste propre.", "Keep the same session, or drop a round, until the movement stays clean.") : "");
}));
let sur = false; const vider = $("#carnet-vider"); vider.addEventListener("click", () => { if (!sur) { sur = true; vider.textContent = tr("Confirmer l'effacement", "Confirm erase"); return; } try { localStorage.removeItem(CLE); } catch { /* rien à effacer */ } sur = false; vider.textContent = tr("Effacer le carnet", "Erase the log"); carnet(); });
$("#s-papier").addEventListener("click", () => print());
/* Séance A puis séance B : celle qui n'a pas été faite la dernière fois est proposée. Un rappel ouvre directement la bonne (?seance=a ou b). */
const demandee = new URLSearchParams(location.search).get("seance"), derniere = lire().find((x) => x.n.startsWith("mesure-"))?.n;
if (demandee === "b" || (!demandee && derniere === "mesure-a")) reglerProfil("jour", "b");
if (demandee === "a" || demandee === "b") $("[data-genre='mesure']").click();
afficher(); carnet();
