# CA Orsay Natation · proposition 2027

Maquette de refonte (non officielle) du site www.cao-natation.com, publiée sur https://cao.getyourunicorn.com (sans indexation).

## Ce que fait le site
- Pages statiques (Astro) : accueil animé (lumière sous l'eau en WebGL), « Choisis ta ligne d'eau » (filtre par âge et envie), 8 activités, inscriptions, club, actualités, partenaires, contact.
- `/inscription` : l'inscription Comiti intégrée dans le site (avec lien de secours vers Comiti).
- `/compte` : comptes (email + mot de passe scrypt, session en cookie httpOnly), suivi de nageurs du CAO par nom ou IUF.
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
