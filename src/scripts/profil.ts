/** Profil de préparation physique (âge, but, matériel, temps), gardé sur l'appareil et partagé entre les pages renforcement et rappels ; noms des séances A et B de chaque but. */
import { tr } from "./nage";
const CLE = "cao-asec-profil";
export type Profil = Partial<Record<"age" | "but" | "equip" | "duree", string>>;
export function lireProfil(): Profil { try { return JSON.parse(localStorage.getItem(CLE) ?? "{}") ?? {}; } catch { return {}; } }
export function garderProfil(p: Profil) { try { localStorage.setItem(CLE, JSON.stringify({ ...lireProfil(), ...p })); } catch { /* le choix vaut pour cette visite */ } }
const NOMS: Record<string, [string, string]> = {
  general: [tr("pousser et gainer", "push and brace"), tr("tirer et tourner", "pull and rotate")], vite: [tr("force", "strength"), tr("sauts et vitesse", "jumps and speed")],
  epaules: [tr("stabiliser", "steady"), tr("ouvrir", "open up")], souple: [tr("haut du corps", "upper body"), tr("bas du corps", "lower body")],
};
export const titreSeance = (but: string, jour: string) => (NOMS[but] ?? NOMS.general)[jour === "b" ? 1 : 0];
