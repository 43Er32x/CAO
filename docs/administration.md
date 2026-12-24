---
ordre: 2
titre: "Administrer le site"
resume: "Guide de la console, rubrique par rubrique, avec les gestes courants."
---

# Administrer le site

La console est à l'adresse `/console`. Il faut un accès (responsable ou entraîneur) **et** un second facteur actif : sans lui, le site renvoie vers la page Sécurité du compte. Le bouton « Visite guidée » du menu présente l'écran.

## Les rubriques

| Rubrique | Qui | À quoi elle sert |
|---|---|---|
| Tableau de bord | Tous | Ce qui attend une action, derniers événements |
| Inscriptions | Responsables | Statuts, places, tarifs, liste d'attente, export CSV |
| Messages | Responsables | Formulaire de contact : lire, répondre, classer, fermer temporairement la boîte |
| Boutique | Responsables | Commandes, articles et stock, précommandes, ventes |
| Actualités du club | Responsables | Actus « Vie du club », images, annonce aux abonnés |
| Notifications | Responsables | Nombre d'abonnés, envoi d'une notification libre, historique |
| Thème du site | Responsables | Décor de fête automatique, choisi ou désactivé |
| Fiches liées | Tous | Vérifier qui demande quelle fiche, confirmer les payeurs ; retraits et import CSV pour les responsables |
| Compétitions | Tous | Créer une compétition, convoquer, relancer, suivre les réponses |
| Messagerie | Tous | Écrire à un nageur, un groupe ou une liste |
| Tests de niveau | Tous | Valider, orienter ou refuser un candidat |
| Groupes & créneaux | Responsables | Jours, horaires, bassins, entraîneur de chaque créneau |
| Entraîneurs & effectifs | Responsables | Groupes de la saison, entraîneurs, placement des nageurs |
| Accès à la console | Responsables | Donner ou retirer un accès |
| Journal de sécurité | Responsables | Connexions, échecs, adresses bloquées |
| Assistant IA | Tous | Clés de lecture pour une IA, journal des appels |
| Documentation | Responsables | Ces pages |

Les pastilles du menu comptent ce qui reste à traiter.

## Gestes courants

### Donner un accès à quelqu'un
1. La personne crée son compte et vérifie son adresse e-mail (Google ou Apple la vérifient d'office).
2. Console → Accès à la console : saisir son adresse et choisir le rôle.
3. Elle active une passkey ou une application de codes. Un entraîneur indique ensuite son prénom et son nom, ce qui crée ou retrouve sa fiche.

On ne peut pas retirer son propre accès. Les responsables fixés sur le serveur (`CAO_ADMINS`) ne se retirent pas depuis la console.

### Traiter une inscription
- Test à passer : Tests de niveau → valider, orienter ou refuser.
- Paiement reçu à la permanence : Inscriptions → passer le statut à « Inscription validée ».
- Place libérée : « promouvoir » propose la place au premier de la liste d'attente.
- Chaque changement prévient la famille. Voir [Inscriptions et nageurs](inscriptions.md).

### Vérifier une fiche
Le nageur montre le QR code de sa demande ; le responsable ou l'entraîneur le scanne, contrôle l'identité et valide. La demande est aussi dans Fiches liées. Un compte est lié à une seule fiche, et une fiche à un seul compte.

### Publier une actualité
Actualités du club → Nouvelle actu. La case 🔔 est cochée d'office et prévient les abonnés (application et e-mail) une seule fois par actu. Un brouillon ne prévient personne. Supprimer une actu supprime ses images et sa notification sur le site, mais pas les e-mails déjà reçus.

### Mettre un article en vente
Boutique → Articles : ajouter les photos **avant** l'annonce, puis régler le stock par taille ou couleur. Un stock vide signifie « non suivi ». Voir [Boutique](boutique.md).

### Remettre une commande
Scanner le QR code du client, ou saisir son code à 6 chiffres, puis confirmer. Une commande à régler sur place propose « Encaissé et remis ».

### Débloquer une adresse IP
Journal de sécurité → repérer l'adresse → débloquer. Ses anciens échecs ne comptent plus.

### Masquer une fiche
Fiches liées → Demandes de retrait → masquer. La fiche disparaît des listes et du MCP, et n'est plus relue à la FFN.

### Fermer le contact pendant une absence
Messages → fermer la boîte, avec une date de reprise et un motif facultatifs.
