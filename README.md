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
