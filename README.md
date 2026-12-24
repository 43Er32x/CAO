# CA Orsay Natation · proposition 2027

Maquette de refonte (non officielle) du site www.cao-natation.com, publiée sur https://cao.getyourunicorn.com (sans indexation).

## Ce que fait le site
- Pages statiques (Astro) : accueil animé (lumière sous l'eau en WebGL), « Choisis ta ligne d'eau » (filtre par âge et envie), 8 activités, inscriptions, club, actualités, partenaires, contact.
- `/inscription` : l'inscription Comiti intégrée dans le site (avec lien de secours vers Comiti).
- `/compte` : connexion d'abord par Google, Apple, Microsoft ou Facebook (OAuth/OpenID Connect, `src/lib/sso.mjs`) ou par passkey ; email + mot de passe (scrypt) en second choix, avec second facteur obligatoire (passkey ou appli TOTP, codes de secours) configuré dès la création du compte. `/compte/securite` gère passkeys, appli, codes et comptes reliés. Session en cookie httpOnly.
- `/compte/nageur/<iuf>` : records personnels 25 m / 50 m, points FFN, records battus, qualifications.
- `/competition` : chiffres publics du club (aucun nom affiché).
- `scripts/sync-ffn.mjs` : chaque nuit (timer `cao-ffn`), annuaire qualificatif du club 514 et fiches des nageurs suivis sur ffn.extranat.fr ; requêtes espacées de 3 s ; les nageurs que plus personne ne suit sont effacés.

## Développer
`pnpm install`, `pnpm dev` (base SQLite dans `./data/cao.db`, ou `CAO_DB=...`), `node scripts/sync-ffn.mjs`.

## Publier
`sh scripts/deployer.sh` (service `cao-site`, utilisateur système `cao`, données dans `/srv/cao/data`).

## Inscriptions (sans Comiti)

- `/inscription` : compte famille → membre → groupe (selon l'année de naissance, places en direct) → dossier (questionnaire de santé, urgence, autorisations) → paiement ou liste d'attente. Référence `CAO-AA-XXXXXX`, suivi dans `/compte/inscriptions`, attestation imprimable.
- `/console` : responsables du club (emails dans `CAO_ADMINS`) : statuts, groupes, places, tarifs, liste d'attente, export CSV, reprise des groupes publiés sur Comiti.
- Paiement : `CAO_INSCRIPTIONS=demo` (défaut) simule le paiement en ligne ; brancher un prestataire (HelloAsso, Stripe) avant `reel`.

## Fiches nageurs

`/nageurs` et `/nageurs/<IUF>` : tous les nageurs du club vus en compétition FFN (saison en cours et précédente), découverts chaque nuit de proche en proche (fiche → compétitions → résultats du club). Chaque fiche propose « Ne plus apparaître ».

## Connexion (SSO, passkeys, second facteur)

Un fournisseur n'apparaît sur `/compte` que si ses identifiants sont définis (drop-in systemd `cao-site.service.d/sso.conf`) :

| Fournisseur | Variables | Adresse de retour à déclarer |
|---|---|---|
| Google | `CAO_GOOGLE_ID`, `CAO_GOOGLE_SECRET` | `https://cao.getyourunicorn.com/compte/sso/google/retour` |
| Apple | `CAO_APPLE_ID` (Services ID), `CAO_APPLE_EQUIPE` (Team ID), `CAO_APPLE_CLE_ID`, `CAO_APPLE_CLE` (clé .p8, `\n` pour les retours à la ligne) | `…/compte/sso/apple/retour` |
| Microsoft | `CAO_MICROSOFT_ID`, `CAO_MICROSOFT_SECRET` (application « comptes personnels et professionnels ») | `…/compte/sso/microsoft/retour` |
| Facebook | `CAO_FACEBOOK_ID`, `CAO_FACEBOOK_SECRET` | `…/compte/sso/facebook/retour` |

- `CAO_URL` : origine du site (passkeys et retours SSO), `https://cao.getyourunicorn.com` par défaut ; en local `http://localhost:4321`.
- E-mails (codes de vérification) : `sudo /opt/node-24/bin/node scripts/configurer-mail.mjs` teste la boîte, puis enregistre `CAO_SMTP_URL` et `CAO_MAIL_FROM` dans `/etc/cao/sso.env`.
- `CAO_CLE_MFA` : chiffre les secrets TOTP en base (AES-256-GCM). À définir avant la première activation et à ne plus changer.
- Un email déjà inscrit n'est rattaché automatiquement qu'avec Google ou Apple (adresse vérifiée) ; sinon, se connecter puis relier le compte depuis `/compte/securite`.
