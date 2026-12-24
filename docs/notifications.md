---
ordre: 10
titre: "Notifications et e-mails"
resume: "Thèmes, canaux, réglages, newsletter, file d'envoi et configuration SMTP."
---

# Notifications et e-mails

## Trois canaux

1. **Centre de notifications** (`/notifications`) : l'historique sur le site.
2. **Notification de l'appareil** : après accord dans le navigateur. Sur iPhone, le site doit d'abord être ajouté à l'écran d'accueil.
3. **E-mail** : vers une adresse vérifiée, selon les réglages du compte.

Tout passe par `envoyer()` dans `src/lib/notifs.mjs`, qui enregistre la notification, prévient les appareils et prépare les e-mails.

## Thèmes

| Thème | Contenu | E-mail au départ |
|---|---|---|
| `resultats` | Résultats d'une compétition | Non |
| `records` | Record du club battu | Non |
| `suivis` | Records et badges des nageurs suivis | Non |
| `club` | Vie du club | Non |
| `boutique` | Nouvel article, retour en stock | Non |
| `admin` | Étapes d'une inscription | Oui |
| `commandes` | Étapes d'une commande | Oui |
| `agenda` | Convocations, rappels, payeur | Oui |
| `messages` | Nouveau message | Oui |
| `objectifs` | Objectif atteint | Non |
| `securite` | Alerte sur le compte | Toujours |
| `bienvenue` | Premier message | Une fois |

Les cinq premiers forment la newsletter : uniquement sur demande, en résumé le lundi dès 18 h ou dès que ça arrive. Les réglages sont dans Mon espace → Notifications. Un message privé est annoncé sans son contenu.

## Codes envoyés tout de suite

Le code de connexion (après un code de secours) et le code de vérification d'adresse partent sans passer par la file.

## File d'envoi

La table `mails` est vidée toutes les 20 secondes : 150 e-mails par heure au plus, la sécurité d'abord. En cas d'échec, 5 essais de plus en plus espacés. Un e-mail en attente depuis plus de 3 jours est abandonné. La synchronisation de nuit dépose ses e-mails dans la file ; seul le site les envoie.

## Désabonnement

Chaque e-mail, sauf sécurité, codes et bienvenue, contient un lien signé qui fonctionne sans connexion. Ouvrir le lien ne désabonne pas : il faut confirmer, ou utiliser le bouton de la messagerie.

## Aspect des e-mails

Un seul modèle, `src/lib/mail-modele.mjs` : logo, « CA ORSAY », adresse du club, couleurs du site, et une version texte. Les messageries ne chargent pas la police du site ; Arial prend le relais. Les images sont servies en JPEG.

## Configuration

La boîte d'envoi est chez OVH, avec SPF, DKIM et DMARC. L'expéditeur doit rester l'adresse de cette boîte. Pour la changer :

```bash
cd /home/ubuntu/cao && sudo /opt/node-24/bin/node scripts/configurer-mail.mjs
```

Le script envoie un essai et n'enregistre les réglages que s'il réussit. Relais, SPF, DKIM, DMARC et dépannage : [E-mails, partie technique](emails-technique.md).
