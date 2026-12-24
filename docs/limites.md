---
ordre: 17
titre: "Limites connues"
resume: "Ce qui manque, ce qui est simulé et ce qui reste à décider."
---

# Limites connues

État constaté le 24 décembre 2026.

## À régler avant une ouverture officielle

| Sujet | État |
|---|---|
| Paiement en ligne | Simulé : aucun argent encaissé. Un prestataire comme HelloAsso reste à brancher, pour les inscriptions et la boutique |
| Sauvegarde hors du serveur | Pas d'automatisme. Une panne du serveur peut faire perdre les données |
| Test de restauration | À faire, puis à refaire régulièrement |
| Surveillance de disponibilité | Aucune alerte externe si le site tombe |
| Mentions légales | À relire et compléter par le club |
| Audit de sécurité indépendant | Pas réalisé par une personne extérieure |
| Redirection HTTPS | À activer dans Cloudflare (« Always Use HTTPS ») : `http://` répond encore sans redirection |
| Statut du site | Proposition fermée aux moteurs de recherche |

## Vie privée

- La suppression après 3 ans (comptes inactifs, adhérents) est annoncée sur la page Confidentialité, mais n'est **pas automatisée**.
- Supprimer un compte supprime aussi ses inscriptions et ses commandes, même payées. La page Confidentialité annonce 10 ans pour les commandes. À corriger avant d'encaisser de vrais paiements.

## Fonctionnement

- Un article se décline en tailles **ou** en couleurs, pas les deux à la fois.
- La console, les e-mails et les notifications n'existent qu'en français, même pour un membre qui utilise le site en anglais.
- Il n'y a pas de lien « mot de passe oublié ».
- Apple, Microsoft et Facebook sont prévus dans le code, mais pas activés.
- Tous les groupes n'ont pas encore d'entraîneur attitré : sans lui, seul un responsable valide les tests et confirme les payeurs.
- L'abonnement au calendrier ne contient pas les horaires d'entraînement.
- Les premiers e-mails d'une nouvelle adresse d'envoi peuvent arriver dans les indésirables.

## Technique

- Un seul serveur et une seule base : pas de bascule automatique en cas de panne.
- La lecture FFN dépend de la mise en page de leurs sites. Un changement chez eux peut l'interrompre.
- La politique CSP autorise les styles en ligne ; les scripts, eux, sont contrôlés.
- Les évolutions de la base se font au démarrage, sans outil de migration ni retour automatique.
