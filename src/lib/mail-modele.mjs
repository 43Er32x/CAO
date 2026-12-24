/**
 * Modèle unique des e-mails, aux couleurs du site : tableaux et styles en ligne (seuls compris par toutes les messageries),
 * avec une version texte équivalente. Tout contenu passe par x() : rien n'est inséré tel quel dans le HTML.
 */
export const SITE_MAIL = "https://cao.getyourunicorn.com";
const x = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Gmail et Outlook ne chargent pas les polices du site : la suivante de la liste est affichée. Pas d'Impact, illisible en petit.
const TITRE = "'Barlow Condensed','Arial Narrow',Arial,Helvetica,sans-serif", CORPS = "'Inter',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif", CHRONO = "'JetBrains Mono',Menlo,Consolas,monospace";
const NUIT = "#06080c", SURFACE = "#10151d", SURFACE2 = "#161c26", TRAIT = "#232a36", JAUNE = "#d4ff1e", CYAN = "#00e0ff", TEXTE = "#dfe5ee", DOUX = "#8c97ab";
const absolu = (u) => (/^https:\/\//.test(u ?? "") ? u : SITE_MAIL + (String(u ?? "").startsWith("/") ? u : "/" + (u ?? "")));
/** Titre sans l'emoji de tête : il reste dans l'objet, pas dans le grand titre */
const sansEmoji = (s) => String(s ?? "").replace(/^[^\p{L}\p{N}«"(]+/u, "") || String(s ?? "");
const br = (s) => x(s).replace(/ (?=[:;?!»](?:\s|$))/g, "&nbsp;").replace(/\n/g, "<br>");

/**
 * surtitre, titre, paragraphes: [texte], code, image: { src, alt, lien }, sections: [{ titre, articles: [{ titre, texte, lien, quand, image }] }],
 * bouton: { texte, lien }, note, pourquoi (raison de l'envoi), desabo (adresse signée), reglages (lien vers les réglages)
 */
export function gabarit({ surtitre = "CAO Natation", titre, paragraphes = [], code, image, sections = [], bouton, note, pourquoi = "Tu reçois cet e-mail car tu as un compte CAO Natation.", desabo, reglages = false }) {
  const ligne = (html, haut = 0, bas = 18) => `<tr><td class="m" style="padding:${haut}px 32px ${bas}px">${html}</td></tr>`;
  const p = (t, c = TEXTE, taille = 16) => `<p style="margin:0;font-family:${CORPS};font-size:${taille}px;line-height:1.6;color:${c}">${t}</p>`;
  const article = (a) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px"><tr>${a.image ? `<td width="110" valign="top" style="background:${SURFACE2};border-left:4px solid ${CYAN};padding:14px 0 14px 14px"><a href="${x(absolu(a.lien))}"><img src="${x(absolu(a.image))}" width="96" alt="" style="display:block;width:96px;height:auto;border:0"></a></td>` : ""}<td valign="top" style="background:${SURFACE2};${a.image ? "" : `border-left:4px solid ${CYAN};`}padding:14px 16px">
<a href="${x(absolu(a.lien))}" style="font-family:${CORPS};font-size:16px;font-weight:700;line-height:1.35;color:#ffffff;text-decoration:none">${x(a.titre)}</a>
${a.texte ? `<div style="font-family:${CORPS};font-size:14px;line-height:1.5;color:${DOUX};padding-top:5px">${br(a.texte)}</div>` : ""}
<div style="font-family:${CHRONO};font-size:12px;color:${DOUX};padding-top:8px">${a.quand ? x(a.quand) + " &middot; " : ""}<a href="${x(absolu(a.lien))}" style="color:${CYAN};text-decoration:none">Voir &rarr;</a></div>
</td></tr></table>`;
  const apercu = paragraphes[0] ?? sections[0]?.articles[0]?.titre ?? "";
  const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${x(titre)}</title>
<style>:root{color-scheme:dark}@media(max-width:620px){.m{padding-left:20px!important;padding-right:20px!important}.t{font-size:30px!important}}</style></head>
<body style="margin:0;padding:0;background:${NUIT}" bgcolor="${NUIT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${x(code ? "Ton code est dans ce message." : String(apercu).slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${NUIT}" style="background:${NUIT}"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="${SURFACE}" style="width:100%;max-width:600px;background:${SURFACE}">
<tr><td style="height:6px;line-height:6px;font-size:0;background:${JAUNE}" bgcolor="${JAUNE}">&nbsp;</td></tr>
<tr><td class="m" bgcolor="#050505" style="background:#050505;padding:12px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><a href="${SITE_MAIL}"><img src="${SITE_MAIL}/logo-cao.png?mail=1" width="76" height="76" alt="CAO" style="display:block;border:0;color:#ffffff;font-family:${TITRE};font-size:24px"></a></td>
<td style="padding-left:14px"><div style="font-family:${TITRE};font-size:28px;line-height:1.1;font-weight:900;font-style:italic;color:#ffffff;text-transform:uppercase">CA Orsay</div>
<a href="https://cao-natation.com" style="display:inline-block;padding-top:5px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.3;font-weight:700;color:${CYAN};text-decoration:none"><span style="color:${CYAN}">cao-natation.com</span></a></td></tr></table></td></tr>
${ligne(`<div style="font-family:${CHRONO};font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${CYAN}">${x(surtitre)}</div>`, 30, 8)}
${ligne(`<h1 class="t" style="margin:0;font-family:${TITRE};font-size:36px;line-height:1.08;font-weight:900;font-style:italic;text-transform:uppercase;color:#ffffff">${x(sansEmoji(titre))}</h1>`)}
${paragraphes.map((t) => ligne(p(br(t)), 0, 14)).join("\n")}
${code ? ligne(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${NUIT};border:2px solid ${JAUNE};padding:16px 26px;font-family:${CHRONO};font-size:34px;font-weight:700;letter-spacing:9px;color:${JAUNE}">${x(code)}</td></tr></table>`, 6, 20) : ""}
${image ? ligne(`<a href="${x(absolu(image.lien))}"><img src="${x(absolu(image.src))}" width="536" alt="${x(image.alt)}" style="display:block;width:100%;max-width:536px;height:auto;border:1px solid ${TRAIT};color:${DOUX};font-family:${CORPS}"></a>`, 4, 20) : ""}
${sections.map((s) => ligne(`<div style="font-family:${TITRE};font-size:22px;font-weight:900;font-style:italic;text-transform:uppercase;color:${JAUNE};padding-bottom:10px">${x(s.titre)}</div>${s.articles.map(article).join("")}`, 8, 10)).join("\n")}
${bouton ? ligne(`<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${JAUNE}" style="background:${JAUNE}"><a href="${x(absolu(bouton.lien))}" style="display:inline-block;padding:15px 30px;font-family:${TITRE};font-size:19px;font-weight:900;font-style:italic;text-transform:uppercase;color:#06080c;text-decoration:none">${x(bouton.texte)}</a></td></tr></table>`, 8, 26) : ""}
${note ? ligne(`<div style="border-left:4px solid #ff2a3d;background:${SURFACE2};padding:12px 16px">${p(br(note), TEXTE, 14)}</div>`, 0, 26) : ""}
<tr><td class="m" bgcolor="#050505" style="background:#050505;padding:20px 32px 24px">${p(x(pourquoi), DOUX, 12)}
<p style="margin:8px 0 0;font-family:${CORPS};font-size:12px;line-height:1.6;color:${DOUX}">${reglages ? `<a href="${SITE_MAIL}/compte/nageurs#notifications" style="color:${CYAN}">Choisir mes e-mails</a> &middot; ` : ""}${desabo ? `<a href="${x(desabo)}" style="color:${CYAN}">Se désabonner</a> &middot; ` : ""}<a href="${SITE_MAIL}/confidentialite" style="color:${CYAN}">Confidentialité</a> &middot; Cette adresse ne reçoit pas de réponse.</p></td></tr>
</table></td></tr></table></body></html>`;
  const texte = [titre, "", ...paragraphes.flatMap((t) => [t, ""]), ...(code ? [`    ${code}`, ""] : []),
    ...sections.flatMap((s) => [`— ${s.titre} —`, "", ...s.articles.flatMap((a) => [a.titre, ...(a.texte ? [a.texte] : []), absolu(a.lien), ""])]),
    ...(bouton ? [`${bouton.texte} : ${absolu(bouton.lien)}`, ""] : []), ...(note ? [note, ""] : []), "--", "CAO Natation", pourquoi,
    ...(reglages ? [`Choisir mes e-mails : ${SITE_MAIL}/compte/nageurs#notifications`] : []), ...(desabo ? [`Se désabonner : ${desabo}`] : [])].join("\n");
  return { html, texte };
}

/** Codes de connexion et de vérification : envoyés tout de suite, sans passer par la file */
const PAS_TOI = "Ce n'est pas toi ? Ne donne ce code à personne, connecte-toi dès que possible et régénère tes codes de secours dans Mon espace → Compte → Sécurité.";
export const mailCodeConnexion = (code) => ({ sujet: "Ton code de connexion CAO Natation", ...gabarit({ surtitre: "Connexion", titre: "Ton code de connexion", code,
  paragraphes: ["Un code de secours vient d'être utilisé pour se connecter à ton compte. Pour terminer, saisis ce code, valable 10 minutes :"], note: PAS_TOI, pourquoi: "E-mail de sécurité, envoyé à la demande de connexion à ton compte." }) });
export const mailCodeVerification = (code) => ({ sujet: "Vérifie ton adresse e-mail · CAO Natation", ...gabarit({ surtitre: "Mon compte", titre: "Vérifie ton adresse", code,
  paragraphes: ["Saisis ce code dans Mon espace → Compte. Il est valable 30 minutes :"], pourquoi: "Tu reçois cet e-mail car ce code a été demandé depuis un compte CAO Natation. Si ce n'est pas toi, ignore-le." }) });
