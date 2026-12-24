---
ordre: 3
titre: "Architecture"
resume: "Composants, trajet d'une requête, dossiers du projet et choix techniques."
---

# Architecture

## Vue d'ensemble

```text
Navigateur / application installée / assistant IA
        │ HTTPS
        ▼
Cloudflare (certificat, cache des images)
        │ tunnel sortant cloudflared
        ▼
nginx  127.0.0.1:3020   en-têtes de sécurité, taille des envois, journaux masqués
        ▼
Site Astro sur Node 24  127.0.0.1:3021   service systemd cao-site, utilisateur cao
        ▼
SQLite  /srv/cao/data/cao.db   + dossiers d'images (actus, produits, photos)
        ▲
Synchronisation FFN de 6 h   minuteur systemd cao-ffn ──► extranat FFN

Sorties du site : SMTP OVH (e-mails) · services de notification des navigateurs
                  Google (connexion) · FFN, liveffn, ffnatation · Comiti (à la demande)
```

Le détail du réseau est dans [Réseau, DNS et Cloudflare](reseau.md), celui de l'envoi dans [E-mails](emails-technique.md).

Tout tourne sur un seul serveur Ubuntu 24.04. L'application n'écoute que sur l'adresse locale : elle n'est joignable que par nginx et le tunnel.

## Briques

| Brique | Rôle |
|---|---|
| Astro 7 et `@astrojs/node` | Pages rendues par le serveur, peu de JavaScript côté navigateur |
| Node 24 et `node:sqlite` | Exécution et base de données, sans serveur de base séparé |
| `@simplewebauthn` | Passkeys |
| `web-push` | Notifications des navigateurs |
| `sharp` | Conversion des images et création des visuels à partager |
| `qrcode` | QR codes (fiches, retraits, application de codes) |
| Polices `@fontsource` | Servies par le site, sans appel à un tiers |

Le client SMTP (`src/lib/mail.mjs`) et le serveur MCP (`src/lib/mcp.mjs`) sont écrits dans le projet, sans dépendance.

## Dossiers

| Dossier | Contenu |
|---|---|
| `src/pages` | Une page ou une route par fichier ; le chemin donne l'adresse |
| `src/lib` | Règles métier et accès aux données |
| `src/components` | Éléments d'interface réutilisés |
| `src/layouts` | Gabarits du site, de la console et des pages légales |
| `src/data` | Textes du club, activités, questions fréquentes, vacances, communes |
| `src/scripts` | Scripts du navigateur partagés |
| `src/middleware.ts` | Contrôles appliqués à chaque requête |
| `scripts` | Déploiement, tests, synchronisation, rattrapages |
| `public` | Fichiers servis tels quels, dont `sw.js` (notifications) |
| `docs` | Cette documentation |

## Trajet d'une requête

`src/middleware.ts` s'exécute avant chaque page :

1. refuse une adresse IP bloquée (sauf contact, confidentialité, MCP et personnes déjà connectées) ;
2. met à jour la date de dernière visite de la session ;
3. sur `/nageurs`, refuse les robots et applique la limite de 30 fiches par heure ;
4. sur `/console`, exige un second facteur et, pour un entraîneur, son nom ;
5. gère l'anglais : `/en/club` rend la page `/club` avec les textes anglais et réécrit les liens ;
6. interdit la mise en cache des pages privées.

Chaque page vérifie ensuite elle-même les droits. Un formulaire envoie un champ `action` à sa propre page, qui contrôle l'origine de la requête, puis agit.

## Version anglaise

Toutes les pages, publiques et privées, existent en anglais sous `/en` : c'est la même page, avec des textes `t("français", "anglais")`. Les messages venus de `src/lib` (erreurs, statuts) sont traduits par `src/lib/i18n-messages.ts`.

`scripts/test-anglais.mjs` ouvre une centaine de pages et d'états sous `/en` et relève tout texte resté en français ; un seul bloque la mise en ligne. Un contenu volontairement français porte `lang="fr"`.

La console, les e-mails et les notifications restent en français. Les textes écrits par le club s'affichent dans leur langue ; les actualités ont un champ anglais.

## Conventions du code

- Noms, commentaires et messages en français. Les textes publics passent par `t("français", "anglais")`.
- Chaque module de `src/lib` crée ses tables et ajoute ses colonnes au chargement. Il n'y a pas d'outil de migration : on ajoute, on ne renomme pas.
- Certains modules sont aussi chargés par la synchronisation avec Node seul : ils ne doivent pas importer de fichier `.ts`.
- Montants en centimes, temps en centièmes, dates en UTC dans la base et affichées à l'heure de Paris.
- Aucune fenêtre native du navigateur (`alert`, `confirm`, `prompt`) : un test l'interdit.
- Un script en ligne n'est autorisé que dans `Base.astro` et `Guide.astro`, dont les empreintes entrent dans la politique CSP.

## Tâches automatiques

| Quand | Quoi | Où |
|---|---|---|
| 6 h, chaque jour | Synchronisation FFN, puis notifications, rappels et purges | `scripts/sync-ffn.mjs` |
| Toutes les 10 minutes | Échéances des inscriptions et des commandes | serveur du site |
| La veille d'une compétition, dès 17 h | Rappel aux convoqués | `src/lib/convocations.mjs` |
| Toutes les 20 secondes | File des e-mails | `src/lib/mails.mjs` |
| Lundi dès 18 h | Newsletter | `src/lib/mails.mjs` |
