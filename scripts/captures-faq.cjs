/**
 * Images d'exemple de la FAQ (public/faq/*.webp) : captures du site avec un compte, des nageurs et des commandes FICTIFS, sur une base jetable.
 * À relancer après un changement d'interface : pnpm build && node scripts/captures-faq.cjs /chemin/vers/chrome
 */
const { spawn } = require("node:child_process"), { DatabaseSync } = require("node:sqlite"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { createHash } = require("node:crypto");
const RACINE = path.join(__dirname, ".."), SORTIE = path.join(RACINE, "public/faq"), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "faq-")), DB = path.join(TMP, "demo.db");
const PORT = 4397, B = "http://127.0.0.1:" + PORT, W = (ms) => new Promise((r) => setTimeout(r, ms)), h = (s) => createHash("sha256").update(s).digest("hex");
fs.mkdirSync(SORTIE, { recursive: true });
(async () => {
  const srv = spawn(process.execPath, ["dist/server/entry.mjs"], { cwd: RACINE, env: { PATH: process.env.PATH, HOST: "127.0.0.1", PORT: String(PORT), CAO_URL: B, CAO_DB: DB, CAO_GOOGLE_ID: "exemple", CAO_GOOGLE_SECRET: "exemple", CAO_GOOGLE_ID: "exemple", CAO_GOOGLE_SECRET: "exemple" } });
  let ch, ko = 0;
  try {
    await W(2500);
    for (const p of ["/boutique", "/compte", "/contact", "/nageurs", "/notifications", "/compte/nageurs", "/nageurs/990001", "/nageurs/comparer", "/console/messagerie", "/console/competitions"]) await fetch(B + p, { headers: { "user-agent": "Mozilla/5.0 capture" } }).then((r) => r.text());
    const d = new DatabaseSync(DB); d.exec("PRAGMA busy_timeout = 3000");
    const ins = (t, o) => Number(d.prepare(`INSERT INTO ${t} (${Object.keys(o).join(",")}) VALUES (${Object.keys(o).map(() => "?").join(",")})`).run(...Object.values(o)).lastInsertRowid);
    // Comptes fictifs : Léa (fiche liée), Noé (demande de liaison en attente), un entraîneur
    const compte = (cle, email, prenom) => { const id = ins("comptes", { email, prenom, hash: "", email_verifie: 1, fetes_off: 1 }); d.prepare("INSERT INTO sessions (jeton, compte_id, expire_le, eleve_le, vu_le, appareil) VALUES (?, ?, datetime('now', '+30 day'), datetime('now'), datetime('now'), 'Safari · iPhone')").run(h(cle), id); return id; };
    const lea = compte("s-lea", "lea.martin@example.com", "Léa"), noe = compte("s-noe", "noe.petit@example.com", "Noé"), coach = compte("s-coach", "coach@example.com", "Camille");
    for (const [j, a, n] of [["s-l2", "Chrome · Windows", 3], ["s-l3", "Chrome · Android", 12]]) d.prepare("INSERT INTO sessions (jeton, compte_id, expire_le, vu_le, appareil) VALUES (?, ?, datetime('now', '+18 day'), datetime('now', ?), ?)").run(h(j), lea, "-" + n + " day", a);
    ins("acces_console", { compte_id: coach, role: "entraineur" }); ins("entraineurs", { nom: "Camille Dupont", compte_id: coach });
    for (const [iuf, nom, sexe] of [["990001", "MARTIN Léa", "F"], ["990002", "PETIT Noé", "M"]]) ins("nageurs", { iuf, nom, annee: 2012, sexe, club: "CA ORSAY", source: "club", nb_perfs: 4, cao_debut: "2020-10-01", cao_fin: new Date().toISOString().slice(0, 10), derniere: new Date().toISOString().slice(0, 10), histo_le: "2099-01-01 00:00:00", maj_le: "2099-01-01 00:00:00", top: 900 });
    const temps = (c) => (c >= 6000 ? Math.floor(c / 6000) + ":" + String(Math.floor((c % 6000) / 100)).padStart(2, "0") : String(Math.floor(c / 100))) + "." + String(c % 100).padStart(2, "0");
    for (const [iuf, base] of [["990001", 0], ["990002", 60]]) for (const [ep, c] of [["50 NL", 2985], ["100 NL", 6540], ["100 Dos", 7410], ["50 Pap.", 3310]]) {
      ins("perfs", { iuf, epreuve: ep, bassin: 25, temps: temps(c + base), centiemes: c + base, age: 14, points: 880, lieu: "MASSY", date: "2026-11-15", niveau: "DEP" });
      for (const [an, plus] of [[2024, 420], [2025, 190], [2026, 0]]) ins("chronos", { iuf, epreuve: ep, bassin: 25, temps: temps(c + base + plus), centiemes: c + base + plus, age: an - 2012, points: 880 - plus, lieu: "MASSY", date: an + "-11-15", niveau: "DEP", idcpt: "x" + an, club: "CA ORSAY" });
    }
    ins("progres", { iuf: "990001", epreuve: "100 NL", bassin: 25, ancien: "1:07.30", nouveau: "1:05.40", gain: 190, date: "2026-11-15" });
    ins("liaisons", { compte_id: lea, iuf: "990001", role: "nageur", statut: "valide" }); ins("liaisons", { compte_id: noe, iuf: "990002", role: "nageur", statut: "attente", jeton: "exemple-faq" });
    ins("suivis", { compte_id: lea, iuf: "990001" });
    ins("objectifs", { iuf: "990001", compte_id: lea, epreuve: "100 NL", bassin: 25, cible: 6400, depart: 6730, public: 1 });
    const comp = ins("compets_club", { titre: "Meeting d'hiver", lieu: "Piscine de Massy", debut: "2099-01-18", fin: "2099-01-18", bassin: 25, rdv: "8 h 15 devant la piscine", cree_par: coach });
    ins("convocations", { compet_id: comp, iuf: "990001", epreuves: "50 NL, 100 Dos", envoyee_le: "2026-01-01 00:00:00" });
    const fil = ins("coach_fils", { coach_id: coach, iuf: "990001" });
    ins("coach_msgs", { fil_id: fil, auteur: "coach", compte_id: coach, signature: "Camille Dupont · entraîneur", texte: "Mercredi, l'entraînement est décalé à 18 h 30. Pense au bonnet du club !" });
    ins("coach_msgs", { fil_id: fil, auteur: "famille", compte_id: lea, signature: "Léa", texte: "C'est noté, merci !" });
    const bon = d.prepare("SELECT id FROM produits WHERE visuel = 'bonnet'").get().id;
    d.prepare("UPDATE produits SET tailles = ?, suivi_stock = 1, precommande = 1, source = 'club', publie_le = 1, description = 'Bonnet en silicone, logo du club : six couleurs au choix.' WHERE id = ?").run(JSON.stringify(["Noir", "Blanc", "Bleu", "Rose", "Jaune", "Orange"]), bon);
    for (const [t, q] of [["Noir", 8], ["Blanc", 5], ["Bleu", 6], ["Rose", 4], ["Jaune", 3], ["Orange", 0]]) d.prepare("INSERT OR REPLACE INTO stocks (produit_id, taille, quantite) VALUES (?, ?, ?)").run(bon, t, q);
    const cmd = ins("commandes", { reference: "CMD-26-EXEMPLE", compte_id: lea, statut: "prete", total: 1200, paiement: "CB", paye_le: "2026-12-01 10:00:00", jeton: "exemple-faq", code_retrait: "123456" });
    ins("lignes_commande", { commande_id: cmd, produit_id: bon, nom: "Bonnet silicone CAO", taille: "Bleu", quantite: 1, prix: 1200 });
    d.close();

    ch = spawn(process.argv[2], ["--headless", "--no-sandbox", "--disable-gpu", "--lang=fr-FR", "--remote-debugging-port=9334", "--user-data-dir=" + path.join(TMP, "chrome"), "about:blank"]); await W(2000);
    const tab = (await (await fetch("http://127.0.0.1:9334/json")).json()).find((x) => x.type === "page"), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let n = 0; const at = {}; ws.onmessage = (e) => { const m = JSON.parse(e.data); at[m.id]?.(m.result); };
    const S = (method, params = {}) => new Promise((r) => { at[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
    const J = async (e) => (await S("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
    await S("Page.enable"); await S("Network.enable");
    // Copie locale de démonstration : navigateur ordinaire, sinon le blocage des robots du site refuse les fiches
    await S("Network.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", acceptLanguage: "fr-FR" }); await S("Emulation.setLocaleOverride", { locale: "fr-FR" }); await S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    await S("Page.addScriptToEvaluateOnNewDocument", { source: "try{localStorage.setItem('cao-guide-v1','1');localStorage.setItem('cao-fetes-off','1')}catch(e){}" });
    /** Capture un élément de la page (sel = expression JS), avec une marge */
    const prendre = async (nom, sel, marge = 14) => {
      const r = await J("(()=>{const e=" + sel + ";if(!e)return null;const r=e.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height]})()");
      if (!r || !r[2]) { ko++; return console.log("INTROUVABLE", nom, await J("location.href+' | '+document.title+' | '+document.querySelector('main,body').innerText.slice(0,300)")); }
      const clip = { x: Math.max(0, r[0] - marge), y: Math.max(0, r[1] - marge), width: r[2] + marge * 2, height: r[3] + marge * 2, scale: 1 };
      const img = await S("Page.captureScreenshot", { format: "webp", quality: 80, clip, captureBeyondViewport: true }), buf = Buffer.from(img.data, "base64");
      fs.writeFileSync(path.join(SORTIE, nom + ".webp"), buf); console.log(nom, Math.round(clip.width) + "x" + Math.round(clip.height), Math.round(buf.length / 1024) + " Ko");
    };
    const page = async (url, session, avant = "", largeur = 390) => {
      await S("Network.clearBrowserCookies"); if (session) await S("Network.setCookie", { name: "cao_session", value: session, url: B });
      await S("Emulation.setDeviceMetricsOverride", { width: largeur, height: 1400, deviceScaleFactor: 2, mobile: true });
      await S("Page.navigate", { url: "about:blank" }); await S("Page.navigate", { url: B + url }); await W(1500);
      await J("(()=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());const s=document.createElement('style');s.textContent='.entete,.appli-barre,.appli-feuille,.appli-voile,.fete-particules,.panier,.guide,.tirer{display:none!important}*{animation:none!important;transition:none!important}';document.head.append(s)})()");
      if (avant) await J(avant); await W(500);
    };
    const q = (s) => "document.querySelector(" + JSON.stringify(s) + ")";
    await page("/compte?mode=creer"); await prendre("creer-compte", q(".acces__carte"), 0);
    await page("/compte/nageurs#compte", "s-lea"); await prendre("mon-espace", q(".esp-onglets"));
    await page("/compte/securite", "s-lea", q("#jetons") + ".open=true"); await prendre("appareils", q("#jetons"), 0);
    await page("/compte/nageurs#ma-fiche", "s-noe"); await prendre("lier-fiche", q(".mf-qr"), 6);
    await page("/nageurs/990001", "s-lea"); await prendre("objectif", q(".obj__carte"), 0);
    await page("/nageurs/comparer?a=990001&b=990002", null, "", 560); await prendre("comparer", q(".table-defile"), 0);
    await page("/compte/nageurs#agenda", "s-lea"); await prendre("convocation", q(".ag__c"), 0); await prendre("lien-agenda", q(".ag__abo"), 0);
    await page("/compte/nageurs?coach=" + fil + "#messages", "s-lea"); await prendre("messages", q(".fil-msg"), 0);
    await page("/boutique", null, q("#p-" + bon + " [data-teinte=Bleu]") + ".click()"); await prendre("commander", q("#p-" + bon), 0);
    await J(q("#p-" + bon + " [data-teinte=Orange]") + ".click()"); await W(400); await prendre("precommande", q("#p-" + bon), 0);
    await page("/boutique/commande/CMD-26-EXEMPLE", "s-lea"); await prendre("retrait", q(".cmd__qr"), 0);
    await page("/compte/nageurs#notifications", "s-lea", q(".abo__etat") + ".style.display='none'"); await prendre("notifications", q("#abonnement"), 0);
    // Installation : schémas dessinés (menus du téléphone, hors du site)
    const schema = (titre, etapes) => "<style>body{margin:0;background:#0b1426;font:16px/1.4 Inter,system-ui,sans-serif;color:#eaf1ff}#s{width:362px;padding:18px;box-sizing:border-box;border-top:5px solid #d4ff1e;background:#0b1426}h1{font-size:18px;margin:0 0 12px}ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}li{display:grid;grid-template-columns:30px 1fr;gap:10px;align-items:center}i{font:800 15px system-ui;width:30px;height:30px;border-radius:50%;background:#d4ff1e;color:#06080c;display:grid;place-items:center}span.b{display:flex;justify-content:space-between;align-items:center;background:#f2f2f7;color:#111;border-radius:12px;padding:11px 14px;font-weight:600}span.b svg{width:24px;height:24px;flex:none}img{width:44px;height:44px;border-radius:10px}</style><div id=s><h1>" + titre + "</h1><ol>" + etapes.map((e, i) => "<li><i>" + (i + 1) + "</i><span class=b>" + e + "</span></li>").join("") + "</ol></div>";
    const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="#0a7aff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>";
    const partager = svg('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>'), plus = svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>'), points = svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>');
    const icone = '<img src="data:image/png;base64,' + fs.readFileSync(path.join(RACINE, "public/icone-180.png")).toString("base64") + '">';
    const cadre = (await S("Page.getFrameTree")).frameTree.frame.id;
    for (const [nom, titre, etapes] of [
      ["installer-iphone", "Sur iPhone, dans Safari", ["Partager" + partager, "Sur l'écran d'accueil" + plus, "Ajouter", "L'icône CAO est là !" + icone]],
      ["installer-android", "Sur Android, dans Chrome", ["Menu" + points, "Installer l'application" + plus, "Installer", "L'icône CAO est là !" + icone]],
    ]) { await S("Page.navigate", { url: "about:blank" }); await W(300); const f = (await S("Page.getFrameTree")).frameTree.frame.id; await S("Page.setDocumentContent", { frameId: f || cadre, html: schema(titre, etapes) }); await W(500); await prendre(nom, q("#s"), 0); }
  } catch (e) { ko++; console.log("ERR", e); } finally { ch?.kill(); srv.kill(); await W(500); fs.rmSync(TMP, { recursive: true, force: true }); }
  process.exit(ko ? 1 : 0);
})();
