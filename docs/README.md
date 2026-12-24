---
ordre: 0
titre: "Documentation du site"
resume: "Point d'entrée : ce que contient la documentation et par où commencer."
---

# Documentation du site

Cette documentation décrit le site du CA Orsay Natation : à quoi il sert, comment l'administrer, comment il est construit et comment il est protégé. Elle s'adresse aux responsables du club, à un développeur qui reprend le projet, et à un assistant IA.

Adresse du site : https://cao.getyourunicorn.com. C'est une proposition de refonte, volontairement fermée aux moteurs de recherche.

## Par où commencer

| Je veux… | Page |
|---|---|
| Comprendre le site et qui fait quoi | [Présentation](presentation.md) |
| Gérer le club au quotidien | [Administrer le site](administration.md) |
| Comprendre la construction technique | [Architecture](architecture.md) |
| Savoir où sont les données | [Données](donnees.md) |
| Comprendre les résultats FFN | [Synchronisation FFN](ffn.md) |
| Comprendre la connexion | [Comptes et connexion](comptes.md) |
| Suivre un nageur, de l'inscription au groupe | [Inscriptions et nageurs](inscriptions.md) |
| Convoquer, écrire aux familles | [Compétitions et messagerie](competitions.md) |
| Gérer articles, stock et retraits | [Boutique](boutique.md) |
| Savoir qui reçoit quoi | [Notifications et e-mails](notifications.md) |
| Vérifier les protections en place | [Sécurité](securite.md) |
| Comprendre le DNS, le tunnel et Cloudflare | [Réseau, DNS et Cloudflare](reseau.md) |
| Comprendre l'envoi des e-mails (SMTP, SPF, DKIM, DMARC) | [E-mails : SMTP, SPF, DKIM, DMARC](emails-technique.md) |
| Répondre à une question RGPD | [Vie privée](vie-privee.md) |
| Déployer, sauvegarder, dépanner | [Exploitation](exploitation.md) |
| Brancher une IA | [Assistant IA](assistant-ia.md) |
| Connaître ce qui manque | [Limites connues](limites.md) |
| Retrouver un fichier, une table, une variable | [Référence technique](reference-technique.md) |

## Pour un assistant IA

1. Lire cette page, puis [Architecture](architecture.md) et la page du domaine concerné.
2. Utiliser la [référence technique](reference-technique.md) pour trouver le bon fichier. Elle est générée depuis le code.
3. En cas de contradiction, le code fait foi : signaler l'écart.
4. Lire [Limites connues](limites.md) avant d'affirmer qu'une fonction existe.
5. Aucun secret ne figure ici, et il ne faut jamais en ajouter.

## Tenir la documentation à jour

Les pages sont des fichiers Markdown dans `docs/`. La référence technique est régénérée à chaque déploiement par `scripts/generer-doc.mjs`. Le déploiement est refusé si un fichier du code ou une table n'est pas décrit, ou si un lien entre les pages est cassé. Le contenu des autres pages, lui, se relit à la main quand le site change.
