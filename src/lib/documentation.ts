/** Documentation du site (docs/*.md), intégrée au moment de la construction : page de la console, téléchargement et outil MCP. */
const bruts = import.meta.glob("/docs/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
export interface PageDoc { id: string; ordre: number; titre: string; resume: string; texte: string }
const champ = (tete: string, nom: string) => new RegExp("^" + nom + ": \"?(.*?)\"?$", "m").exec(tete)?.[1] ?? "";

export const PAGES: PageDoc[] = Object.entries(bruts).map(([chemin, brut]) => {
  const [, tete, texte] = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(brut)!;
  return { id: chemin.replace(/^.*\/|\.md$/g, ""), ordre: Number(champ(tete, "ordre")), titre: champ(tete, "titre"), resume: champ(tete, "resume"), texte };
}).sort((a, b) => a.ordre - b.ordre);
export const pageDoc = (id: string) => PAGES.find((p) => p.id === id);
export const adresseDoc = (id: string) => (id === "README" ? "/console/documentation" : `/console/documentation/${id}`);
/** Toutes les pages en un seul fichier, chacune précédée de son nom */
export const toutEnUn = () => PAGES.map((p) => `<!-- docs/${p.id}.md -->\n\n${p.texte.trim()}`).join("\n\n---\n\n") + "\n";

const plat = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, " ");
/** Lignes qui contiennent tous les mots, avec leur page et leur section */
export function chercherDoc(recherche: string, max = 40) {
  const mots = plat(recherche).split(/\s+/).filter((m) => m.length > 1), trouves: { page: string; section: string; ligne: string }[] = [];
  if (!mots.length) return trouves;
  for (const p of PAGES) {
    let section = p.titre;
    for (const ligne of p.texte.split("\n")) {
      const t = /^#+ (.+)/.exec(ligne);
      if (t) section = t[1];
      const l = plat(ligne + " " + section);
      if (ligne.trim() && mots.every((m) => l.includes(m)) && trouves.length < max) trouves.push({ page: p.id, section, ligne: ligne.trim().slice(0, 500) });
    }
  }
  return trouves;
}
