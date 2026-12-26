/** Rappels de préparation physique : place les exercices dans la semaine selon les jours de piscine et l'heure du coucher, puis abonne l'appareil ou crée un fichier d'agenda. */
import { $, $$, tr, EN, ecrire } from "./nage";
import { profil, reglerProfil, titreSeance } from "./seance";

type Ligne = { q: string; j: number[]; h: string };
const CLE = "cao-rappels", boite = $("#rappels"), JOURS = EN ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] : ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const eau = $<HTMLInputElement>("#r-eau"), lit = $<HTMLInputElement>("#r-lit"), age = $<HTMLSelectElement>("#r-age"), but = $<HTMLSelectElement>("#r-but");
const lignes = $$("[data-rappel]"), ligne = (q: string) => lignes.find((l) => l.dataset.rappel === q)!, caseDe = (q: string) => ligne(q).querySelector<HTMLInputElement>("[data-actif]")!;
const boutons = (z: HTMLElement) => [...z.querySelectorAll<HTMLButtonElement>("[data-jour]")], choisis = (z: HTMLElement) => boutons(z).filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => Number(b.dataset.jour));
const creneaux = (q: string) => [...ligne(q).querySelectorAll<HTMLElement>("[data-creneau]")], heureDe = (z: HTMLElement) => z.querySelector<HTMLInputElement>("[data-heure]")!;
const piscine = () => $$("[data-piscine]").filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => Number(b.dataset.piscine));
const jeune = () => Number(age.value) < 15, deux = (n: number) => String(n).padStart(2, "0"), min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), heure = (m: number) => { const x = ((Math.round(m / 5) * 5) % 1440 + 1440) % 1440; return deux(Math.floor(x / 60)) + ":" + deux(x % 60); };
const ecart = (a: number, b: number) => Math.min((a - b + 7) % 7, (b - a + 7) % 7);

/* ——— Proposition ——— essaie toutes les répartitions et garde la mieux espacée, en évitant les jours chargés */
function meilleurs(n: number, chargés: number[][]) {
  let top: number[] = [], note = -1e9;
  for (let m = 1; m < 128; m++) {
    const j = [1, 2, 3, 4, 5, 6, 7].filter((d) => m & (1 << (d - 1))); if (j.length !== n) continue;
    const petit = n < 2 ? 3 : Math.min(...j.flatMap((a, i) => j.slice(i + 1).map((b) => ecart(a, b)))), s = petit * 10 - (petit < 2 && n < 4 ? 100 : 0) - chargés.reduce((t, c, k) => t + j.filter((d) => c.includes(d)).length * (k ? 4 : 7), 0);
    if (s > note) { note = s; top = j; }
  }
  return top;
}
const mettre = (z: HTMLElement, j: number[], h: string) => { boutons(z).forEach((b) => b.setAttribute("aria-pressed", String(j.includes(Number(b.dataset.jour))))); heureDe(z).value = h; };
function proposer() {
  const nage = piscine(), a = eau.value ? min(eau.value) : 1140, dodo = lit.value ? min(lit.value) : 1350, freq = (q: string) => Number(ligne(q).querySelector<HTMLSelectElement>("[data-frequence]")!.value);
  // Renforcement : un jour sans piscine si possible (fin de journée, ou matinée le week-end) ; sinon deux heures avant l'eau
  const f = meilleurs(2, [nage]); creneaux("force").forEach((z, i) => mettre(z, [f[i]], nage.includes(f[i]) ? heure(Math.max(420, a - 120)) : f[i] > 5 ? "10:30" : "18:00"));
  const n = freq("calme"); mettre(creneaux("calme")[0], n === 7 ? [1, 2, 3, 4, 5, 6, 7] : n === 5 ? [1, 2, 3, 4, 7] : meilleurs(n, []), heure(dodo - 30));
  const l = freq("long"), jl = l === 5 ? [1, 2, 3, 4, 5] : meilleurs(l, [nage]); mettre(creneaux("long")[0], jl, "17:45");
  // Apnée : reposé, loin d'un repas. Un jour de piscine, trois heures avant l'eau, jamais juste après l'entraînement
  const p = meilleurs(freq("apnee"), [nage, f]); mettre(creneaux("apnee")[0], p, p.some((d) => nage.includes(d)) ? heure(Math.max(600, Math.min(1110, a - 180))) : "18:30");
}

/* ——— Semaine affichée et contrôle ——— */
const NOMS: Record<string, string> = { calme: tr("Se calmer", "Calm down"), long: tr("Souffle long", "Long breath out"), apnee: tr("Apnée douce", "Gentle breath-hold") };
const nomDe = (q: string) => NOMS[q] ?? tr("Séance ", "Session ") + (q === "forceA" ? "A" : "B") + tr(" : ", ": ") + titreSeance(but.value, q === "forceA" ? "a" : "b");
function liste(): Ligne[] {
  return lignes.flatMap((l) => { const q = l.dataset.rappel!; if (!caseDe(q).checked || (q === "apnee" && jeune())) return []; return creneaux(q).map((z) => ({ q: q === "force" ? "force" + z.dataset.creneau : q, j: choisis(z), h: heureDe(z).value })); });
}
function souci(L: Ligne[]) {
  if (!L.length) return tr("Coche au moins un rappel.", "Tick at least one reminder.");
  const v = L.find((x) => !x.j.length || !/^\d\d:\d\d$/.test(x.h)); if (v) return nomDe(v.q) + tr(" : choisis un jour et une heure.", ": choose a day and a time.");
  const a = L.find((x) => x.q === "forceA"), b = L.find((x) => x.q === "forceB"); if (a && b && ecart(a.j[0], b.j[0]) < 2) return tr("Laisse au moins un jour entre les deux séances de renforcement.", "Leave at least one day between the two strength sessions.");
  if ((L.find((x) => x.q === "apnee")?.j.length ?? 0) > 3) return tr("Apnée : trois jours par semaine au plus.", "Breath-holding: three days a week at most.");
  return "";
}
let actif = false, modifie = false, endpoint = "";
const etat = (s: string) => ecrire("r-etat", s);
function peindre() {
  const L = liste(), nage = piscine(), s = souci(L), ol = $("#r-semaine"); ol.replaceChildren();
  JOURS.forEach((nom, i) => {
    const li = document.createElement("li"), b = document.createElement("b"), d = document.createElement("div"); b.textContent = nom;
    const items = L.filter((x) => x.j.includes(i + 1)).map((x) => ({ h: x.h, x: nomDe(x.q), c: "" })); if (nage.includes(i + 1)) items.push({ h: eau.value, x: tr("Piscine", "Swimming"), c: "eau" });
    items.sort((x, y) => x.h.localeCompare(y.h)).forEach((x) => { const e = document.createElement("span"); e.textContent = x.h + "  " + x.x; e.className = x.c; d.append(e); });
    if (!items.length) { const e = document.createElement("span"); e.className = "rien"; e.textContent = tr("Repos", "Rest"); d.append(e); }
    li.append(b, d); ol.append(li);
  });
  ecrire("r-alerte", s); $("#r-apnee-non").hidden = !jeune(); caseDe("apnee").disabled = jeune();
  lignes.forEach((l) => { const q = l.dataset.rappel!; l.querySelector<HTMLElement>("[data-corps]")!.hidden = !caseDe(q).checked || (q === "apnee" && jeune()); });
  $$("[data-nom-seance]").forEach((e) => { e.textContent = titreSeance(but.value, e.dataset.nomSeance!); });
  const go = $<HTMLButtonElement>("#r-activer"); go.disabled = !!s || (actif && !modifie); $<HTMLButtonElement>("#r-agenda").disabled = !!s;
  go.textContent = !actif ? tr("Activer mes rappels", "Turn on my reminders") : modifie ? tr("Enregistrer les changements", "Save the changes") : tr("Rappels activés", "Reminders are on");
  $("#r-stop").hidden = !actif; $("#r-essai").hidden = !actif || modifie;
}
const change = () => { modifie = true; garder(); peindre(); };

/* ——— Mémoire de l'appareil ——— */
type Garde = { piscine: number[]; eau: string; lit: string; on: string[]; freq: Record<string, string>; creneaux: Record<string, [number[], string][]>; endpoint: string };
function garder() {
  const g: Garde = { piscine: piscine(), eau: eau.value, lit: lit.value, on: lignes.map((l) => l.dataset.rappel!).filter((q) => caseDe(q).checked), freq: {}, creneaux: {}, endpoint };
  lignes.forEach((l) => { const q = l.dataset.rappel!, s = l.querySelector<HTMLSelectElement>("[data-frequence]"); if (s) g.freq[q] = s.value; g.creneaux[q] = creneaux(q).map((z) => [choisis(z), heureDe(z).value]); });
  try { localStorage.setItem(CLE, JSON.stringify(g)); } catch { /* stockage bloqué : les rappels partent quand même */ }
}
function reprendre() {
  try {
    const g: Garde | null = JSON.parse(localStorage.getItem(CLE) ?? "null"); if (!g) return false;
    $$("[data-piscine]").forEach((b) => b.setAttribute("aria-pressed", String(g.piscine.includes(Number(b.dataset.piscine))))); eau.value = g.eau; lit.value = g.lit; endpoint = g.endpoint ?? "";
    lignes.forEach((l) => { const q = l.dataset.rappel!, s = l.querySelector<HTMLSelectElement>("[data-frequence]"); caseDe(q).checked = g.on.includes(q); if (s && g.freq[q]) s.value = g.freq[q]; creneaux(q).forEach((z, i) => mettre(z, ...g.creneaux[q][i])); });
    return true;
  } catch { return false; }
}

/* ——— Notifications ——— */
const compatible = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window, ios = /iP(hone|ad|od)/.test(navigator.userAgent);
const api = (m: string, corps: unknown) => fetch("/api/rappels", { method: m, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).then((r) => r.json());
const octets = (s: string) => Uint8Array.from([...atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"))].map((c) => c.charCodeAt(0)));
const reglages = () => ({ jeune: jeune(), but: but.value, liste: liste() });
const enregistrer = async (sub: PushSubscription) => { const r = await api("POST", { abonnement: sub.toJSON(), reglages: reglages(), langue: EN ? "en" : "fr" }); if (!r.ok) throw new Error(r.erreur); endpoint = sub.endpoint; actif = true; modifie = false; garder(); };
async function activer() {
  if (!compatible) return etat(ios ? tr("Sur iPhone : touche Partager, puis « Sur l'écran d'accueil ». Ouvre le site depuis l'icône et reviens ici. Ou ajoute les rappels à ton agenda.", "On iPhone: tap Share, then “Add to Home Screen”. Open the site from the icon and come back here. Or add the reminders to your calendar.") : tr("Ce navigateur ne gère pas les notifications. Ajoute plutôt les rappels à ton agenda.", "This browser does not support notifications. Add the reminders to your calendar instead."));
  try {
    if ((await Notification.requestPermission()) !== "granted") return etat(tr("Notifications refusées. Autorise-les dans les réglages du navigateur, ou utilise ton agenda.", "Notifications refused. Allow them in your browser settings, or use your calendar."));
    await navigator.serviceWorker.register("/sw.js"); const r = await navigator.serviceWorker.ready;
    await enregistrer((await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(boite.dataset.cle!) })));
    etat(tr("C'est enregistré. Ton téléphone te préviendra aux heures affichées.", "Saved. Your phone will remind you at the times shown.")); peindre();
  } catch { etat(tr("Impossible d'activer les notifications ici. Réessaie dans Chrome, Firefox ou Safari, ou ajoute les rappels à ton agenda.", "Notifications could not be turned on here. Try Chrome, Firefox or Safari, or add the reminders to your calendar.")); }
}
$("#r-activer").addEventListener("click", () => void activer());
$("#r-stop").addEventListener("click", async () => {
  try { if (endpoint) await api("DELETE", { endpoint }); actif = false; endpoint = ""; garder(); etat(tr("Rappels arrêtés et effacés du site.", "Reminders stopped and erased from the site.")); peindre(); }
  catch { etat(tr("Pas de réseau : réessaie pour arrêter les rappels.", "No connection: try again to stop the reminders.")); }
});
$("#r-essai").addEventListener("click", async () => { const r = await api("POST", { essai: endpoint }).catch(() => ({ ok: false })); etat(r.ok ? tr("Essai envoyé : il arrive dans quelques secondes.", "Test sent: it will arrive in a few seconds.") : tr("L'essai n'est pas parti. Enregistre tes rappels à nouveau.", "The test did not go out. Save your reminders again.")); });

/* ——— Agenda ——— marche partout, même sans notification */
$("#r-agenda").addEventListener("click", () => {
  const J = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"], ici = new Date(), propre = (s: string) => s.replace(/([,;\\])/g, "\\$1"), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CAO Natation//Preparation//FR"];
  for (const x of liste()) {
    const d = new Date(ici); while (!x.j.includes(d.getDay() || 7) || (d.toDateString() === ici.toDateString() && min(x.h) <= ici.getHours() * 60 + ici.getMinutes())) d.setDate(d.getDate() + 1);
    const lien = location.origin + (EN ? "/en" : "") + "/preparation" + (x.q.startsWith("force") ? "?seance=" + x.q.slice(-1).toLowerCase() + "#seance" : "?souffle=" + x.q + (x.q === "apnee" ? "#apnee" : "#souffle")), jeuneMot = jeune() && x.q.startsWith("force") ? tr("Avec un adulte formé à côté. ", "With a trained adult nearby. ") : "", mot = x.q === "apnee" ? tr("Jamais seul, jamais dans l'eau. ", "Never alone, never in water. ") : jeuneMot;
    L.push("BEGIN:VEVENT", "UID:cao-" + x.q + "@cao.getyourunicorn.com", "DTSTAMP:" + ici.toISOString().replace(/[-:]|\.\d+/g, ""), "DTSTART:" + d.getFullYear() + deux(d.getMonth() + 1) + deux(d.getDate()) + "T" + x.h.replace(":", "") + "00", "DURATION:PT" + (x.q.startsWith("force") ? 30 : 10) + "M", "RRULE:FREQ=WEEKLY;BYDAY=" + x.j.map((k) => J[k - 1]).join(","), "SUMMARY:" + propre(nomDe(x.q)), "DESCRIPTION:" + propre(mot + lien), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + propre(nomDe(x.q)), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  }
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([L.concat("END:VCALENDAR", "").join("\r\n")], { type: "text/calendar" })); a.href = u; a.download = tr("rappels-cao.ics", "cao-reminders.ics"); a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  etat(tr("Ouvre le fichier téléchargé pour l'ajouter à ton agenda.", "Open the downloaded file to add it to your calendar."));
});

/* ——— Réactions ——— */
const bascule = (b: HTMLElement) => b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
$$("[data-piscine]").forEach((b) => b.addEventListener("click", () => { bascule(b); proposer(); change(); }));
[eau, lit].forEach((e) => e.addEventListener("change", () => { proposer(); change(); }));
$$("[data-frequence]").forEach((s) => s.addEventListener("change", () => { proposer(); change(); }));
$("#r-proposer").addEventListener("click", () => { proposer(); change(); });
lignes.forEach((l) => { const q = l.dataset.rappel!; caseDe(q).addEventListener("change", change); creneaux(q).forEach((z) => { heureDe(z).addEventListener("change", change); boutons(z).forEach((b) => b.addEventListener("click", () => { if (q === "force") boutons(z).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); else bascule(b); change(); })); }); });
age.addEventListener("change", () => { reglerProfil("age", age.value); change(); }); but.addEventListener("change", () => { reglerProfil("but", but.value); change(); });
const suivre = () => { age.value = profil().age; but.value = profil().but; }; addEventListener("cao-profil", () => { const avant = age.value + but.value; suivre(); if (age.value + but.value !== avant) change(); });
suivre(); if (!reprendre()) proposer(); peindre();
/* Cet appareil a-t-il déjà des rappels ? L'adresse de notification peut avoir changé : on la remet à jour */
if (compatible && endpoint && Notification.permission === "granted") void navigator.serviceWorker.getRegistration().then(async (r) => {
  const sub = await r?.pushManager.getSubscription(), connu = (await api("PUT", { endpoint })).reglages; if (!sub) return;
  if (connu && sub.endpoint !== endpoint) { const vieux = endpoint; await enregistrer(sub); await api("DELETE", { endpoint: vieux }); }
  else if (connu) { actif = true; modifie = JSON.stringify(connu.liste) !== JSON.stringify(liste()) || connu.but !== but.value || connu.jeune !== jeune(); }
  peindre();
}).catch(() => { /* hors ligne : l'état s'affichera à la prochaine visite */ });
