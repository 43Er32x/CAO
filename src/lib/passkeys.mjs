/** Passkeys (WebAuthn) : ajout à un compte, connexion sans mot de passe, ou second facteur après le mot de passe. */
import { randomBytes } from "node:crypto";
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import { db } from "./db.mjs";
import { SITE, RP_ID } from "./auth.mjs";

const idWebauthn = (compteId) => {
  const c = db.prepare("SELECT webauthn_id FROM comptes WHERE id = ?").get(compteId);
  if (c?.webauthn_id) return c.webauthn_id;
  const id = randomBytes(16).toString("base64url");
  db.prepare("UPDATE comptes SET webauthn_id = ? WHERE id = ?").run(id, compteId);
  return id;
};
export const passkeysDuCompte = (compteId) => db.prepare("SELECT id, nom, synchro, cree_le, utilise_le FROM passkeys WHERE compte_id = ? ORDER BY cree_le").all(compteId);

export async function optionsAjout(compte) {
  return generateRegistrationOptions({
    rpName: "CAO Natation", rpID: RP_ID,
    userName: compte.email, userDisplayName: compte.prenom,
    userID: Buffer.from(idWebauthn(compte.id), "base64url"),
    attestationType: "none",
    excludeCredentials: db.prepare("SELECT id, transports FROM passkeys WHERE compte_id = ?").all(compte.id).map((p) => ({ id: p.id, transports: p.transports ? JSON.parse(p.transports) : undefined })),
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
}
export async function verifierAjout(compteId, reponse, defi, nom) {
  const v = await verifyRegistrationResponse({ response: reponse, expectedChallenge: defi, expectedOrigin: SITE, expectedRPID: RP_ID, requireUserVerification: false });
  if (!v.verified) throw new Error("Passkey refusée.");
  const { credential, credentialBackedUp } = v.registrationInfo;
  db.prepare("INSERT INTO passkeys (id, compte_id, cle, compteur, transports, nom, synchro) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(credential.id, compteId, Buffer.from(credential.publicKey), credential.counter, JSON.stringify(credential.transports ?? []), String(nom ?? "").trim().slice(0, 60) || null, credentialBackedUp ? 1 : 0);
}

/** compteId null : connexion sans identifiant (passkey découvrable) ; sinon second facteur de ce compte. */
export async function optionsConnexion(compteId = null) {
  return generateAuthenticationOptions({
    rpID: RP_ID, userVerification: compteId ? "preferred" : "required",
    allowCredentials: compteId ? db.prepare("SELECT id, transports FROM passkeys WHERE compte_id = ?").all(compteId).map((p) => ({ id: p.id, transports: p.transports ? JSON.parse(p.transports) : undefined })) : [],
  });
}
/** Renvoie l'id du compte authentifié. Sans compteId (connexion directe), la vérification de l'utilisateur (biométrie, code) est exigée. */
export async function verifierConnexion(reponse, defi, compteId = null) {
  const p = db.prepare("SELECT * FROM passkeys WHERE id = ?").get(String(reponse?.id ?? ""));
  if (!p || (compteId && p.compte_id !== compteId)) throw new Error("Passkey inconnue pour ce site.");
  const v = await verifyAuthenticationResponse({
    response: reponse, expectedChallenge: defi, expectedOrigin: SITE, expectedRPID: RP_ID, requireUserVerification: !compteId,
    credential: { id: p.id, publicKey: new Uint8Array(p.cle), counter: p.compteur, transports: p.transports ? JSON.parse(p.transports) : undefined },
  });
  if (!v.verified) throw new Error("Passkey refusée.");
  db.prepare("UPDATE passkeys SET compteur = ?, utilise_le = datetime('now') WHERE id = ?").run(v.authenticationInfo.newCounter, p.id);
  return p.compte_id;
}
