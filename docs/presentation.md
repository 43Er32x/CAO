---
ordre: 1
titre: "Présentation"
resume: "Ce que fait le site, pour qui, et le vocabulaire utilisé."
---

# Présentation

## Ce que fait le site

- **Vitrine du club** : activités, club, calendrier, partenaires, contact et questions fréquentes, en français et en anglais (`/en/…`).
- **Les 4 nages** (`/nages`) : une page par nage (`/nages/papillon`, `/nages/dos`, `/nages/brasse`, `/nages/crawl`) avec simulateur, défauts, exercices et sources. Au chargement, les simulateurs (nages, coulées, virages) montrent un réglage de référence calculé par le modèle, avec la plage de réglages qu'il ne départage pas (`src/scripts/optimum.ts`). Chaque défaut a un bouton « Figer sur le défaut » ; certains se voient sans que le modèle chiffre leur coût. Chaque nage a aussi un test au bassin, imprimable. La brasse a en plus une lecture de vidéo : délai entre pieds joints et mains, ouverture des mains, gain d'une glisse plus longue (`src/scripts/video-brasse.ts`). Tout est calculé dans le navigateur ; les essais saisis y restent (`localStorage`). Deux niveaux : une version simple par défaut (simulateur, défauts, 4 points, 3 exercices) et une version complète, au choix ; le choix est mémorisé sur l'appareil. Trois pages complètent les nages : `/nages/coulees` (consignes de sécurité, puis simulateur du mur à la reprise de nage), `/nages/virages` (culbutes et virages animés) et `/nages/regles` (règlement FFN résumé, avec un quiz ; à relire à chaque nouvelle édition du règlement). `/crawl` et `/brasse` redirigent vers les nouvelles adresses.
- **Préparation physique** (`/preparation`, ancienne adresse `/a-sec` redirigée) : 30 exercices hors de l'eau montrés par le mannequin animé, avec l'erreur à éviter (`src/scripts/exos.ts`, `preparation.ts`) ; trois séances prêtes ou sur mesure, chrono de séance, fiche à imprimer et carnet gardé dans le navigateur (`seance.ts`) ; sur mesure, deux séances différentes par semaine (A et B) selon le but ; rappels de souffle, d'apnée douce et de renforcement placés selon les jours de piscine et l'heure du coucher (`Rappels.astro`, `rappels.ts`), envoyés par notification à l'heure de Paris (`src/lib/rappels.mjs`, table `rappels`, une ligne par appareil, sans compte) ou ajoutés à un agenda ; pas de rappel d'apnée avant 15 ans ; un accueil et quatre pages (`/preparation/renforcement`, `/souffle`, `/apnee`, `/rappels`) ; les anciens liens `?seance=` et `?souffle=` sont renvoyés vers la bonne page ; minuteurs de souffle et d'apnée (`minuteur.ts`, `souffle.ts`, `apnee.ts`), sans apnée avant 12 ans, plafonnée à 20 s avant 15 ans et à 40 s ensuite ; routine d'avant-course, plan de 12 semaines et études. Dosages et âges à faire valider par un entraîneur.
- **Résultats sportifs** : fiches des nageurs, records du club, classements, relais et actualités tirés chaque nuit des données publiques de la FFN.
- **Inscription en ligne** : choix du groupe, dossier, test de niveau, liste d'attente et suivi.
- **Mon espace** : fiche liée, nageurs suivis, inscriptions, commandes, agenda, messages, notifications, sécurité.
- **Boutique** : articles, tailles ou couleurs, stock, précommandes, retrait par QR code ou code à 6 chiffres.
- **Console** : l'outil de gestion des responsables et des entraîneurs.
- **Serveur MCP** : accès en lecture pour un assistant IA, avec une clé.

## Qui fait quoi

| Rôle | Comment on l'obtient | Ce qu'il peut faire |
|---|---|---|
| Visiteur | Sans compte | Lire le site, 30 fiches nageurs par heure |
| Compte | Création sur `/compte` | Mon espace, inscriptions, commandes, nageurs suivis |
| Nageur | Compte lié à sa fiche, après vérification par le club | Compléter sa fiche, fixer un objectif, répondre aux convocations, écrire à son entraîneur |
| Payeur | A inscrit un nageur, puis a été confirmé | Planning, convocations et messages de groupe de ce nageur ; ses propres échanges avec l'entraîneur |
| Entraîneur | Accès donné dans la console | Tableau de bord, fiches liées, compétitions, messagerie, tests de niveau de ses groupes, assistant IA |
| Responsable | Accès donné dans la console, ou fixé sur le serveur | Toute la console |

## Vocabulaire

- **IUF** : numéro de licence FFN. C'est la seule identité d'un nageur sur le site ; le nom ne suffit jamais à relier deux fiches.
- **Saison** : du 1er septembre au 31 août, désignée par son année de fin. 2027 veut dire 2026-2027.
- **Groupe d'inscription** : ce que la famille choisit et paie (table `groupes`).
- **Groupe de la saison** : le groupe d'entraînement réel, avec son entraîneur et ses nageurs (table `groupes_saison`).
- **Fiche masquée** : fiche retirée du site à la demande de la personne.
- **Passkey** : connexion par empreinte, visage ou code de l'appareil, sans mot de passe.
- **Second facteur** : preuve demandée en plus du mot de passe (passkey ou code d'application).
