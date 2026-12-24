---
ordre: 11
titre: "Sécurité"
resume: "Protections en place, vérifiées dans le code et sur le serveur, et leurs limites."
---

# Sécurité

Cette page liste ce qui est réellement en place. Ce qui manque est dans [Limites connues](limites.md). Aucun site n'est inviolable : ces mesures réduisent le risque et aident à réagir.

## Connexion

| Mesure | Détail |
|---|---|
| Mots de passe | scrypt avec sel aléatoire, 10 caractères au moins |
| Second facteur | Obligatoire avec un mot de passe, et pour toute la console |
| Passkeys | WebAuthn, liées au domaine : elles résistent à l'hameçonnage |
| Codes d'application | Secret chiffré en AES-256-GCM, code à usage unique |
| Codes de secours | Seule une empreinte est gardée, puis confirmation par e-mail |
| Google et autres | OpenID Connect avec `state`, PKCE et `nonce` |
| Sessions | Jeton aléatoire de 256 bits, empreinte en base, cookie `HttpOnly`, `Secure`, `SameSite=Lax` |
| Inactivité | Sessions et clés supprimées après 30 jours |
| Actions sensibles | Second facteur redemandé, valable 5 minutes |

Le propriétaire du compte est prévenu de chaque changement de sécurité.

## Attaques par essais

- Limites par quart d'heure sur les connexions, codes, envois et recherches (table `essais`).
- Une adresse IP est bloquée 90 jours après 15 échecs en une heure, ou 5 pendant une vague.
- 25 échecs en une heure, toutes adresses confondues, alertent les responsables.
- Une adresse d'où un membre de l'équipe s'est connecté depuis 30 jours n'est pas bloquée automatiquement.
- En IPv6, tout le bloc /64 compte comme une seule adresse.

## Droits

- Les droits sont vérifiés par le serveur à chaque page et à chaque action. Masquer un bouton n'est jamais la seule protection.
- Un rôle console exige une adresse vérifiée et un second facteur.
- Un entraîneur est limité à ses groupes. Une famille ne voit que ses dossiers, commandes et conversations.
- Une fiche n'est liée qu'après vérification par le club ; un payeur doit être confirmé.

## Application

| Risque | Protection |
|---|---|
| Injection SQL | Requêtes préparées pour les valeurs |
| Script injecté (XSS) | Échappement par Astro, politique CSP avec empreintes des scripts |
| Formulaire envoyé depuis un autre site | En-tête `Origin` contrôlé, cookies `SameSite` |
| Affichage dans un cadre | `X-Frame-Options: DENY` et `frame-ancestors 'none'` |
| Fichier piégé | Type lu dans le contenu pour la boutique, réencodage des images, tailles limitées |
| Prix modifié | Montants recalculés par le serveur |
| Requêtes forcées vers l'extérieur | Notifications limitées aux services connus, liens de console contrôlés |
| Désabonnement falsifié | Lien signé (HMAC) |
| Page privée en cache | `Cache-Control: private, no-store` |

## Fiches nageurs

Robots et moteurs refusés, 30 fiches différentes par heure pour un visiteur ou un compte ordinaire, masquage sur demande.

## Assistant IA

Lecture seule. Les outils de la console demandent une clé dédiée, valable 90 jours, envoyée en en-tête. Le rôle et le second facteur sont revérifiés à chaque appel, et chaque appel est journalisé. Les textes écrits par des tiers sont signalés à l'IA comme des données, pas des consignes.

## Serveur

- Site joignable seulement par le tunnel Cloudflare, en TLS 1.2 ou 1.3, avec HSTS. La redirection de HTTP vers HTTPS reste à activer : voir [Réseau, DNS et Cloudflare](reseau.md#à-activer).
- Domaine signé par DNSSEC. SPF, DKIM et DMARC (`p=reject`) empêchent d'envoyer un e-mail au nom du domaine : voir [E-mails](emails-technique.md).
- Service lancé sous un utilisateur sans privilège, système en lecture seule sauf le dossier de données, mémoire limitée à 512 Mo.
- Code en production appartenant à `root` : le site ne peut pas se modifier.
- Secrets dans `/etc/cao`, lisibles par `root` seul, absents du dépôt.
- Clés, liens d'agenda et jetons masqués dans le journal d'accès, gardé 14 jours.
- Pare-feu, CrowdSec, fail2ban et mises à jour automatiques actifs sur le serveur.

## Contrôles avant publication

`scripts/test-acces.mjs` lance le vrai site sur une base jetable et vérifie le cloisonnement des rôles, la connexion, les blocages, les clés, la boutique et les e-mails. Un seul échec bloque la mise en ligne.

## En cas d'incident

1. Console → Journal de sécurité : repérer l'adresse et le compte visé, bloquer si besoin.
2. Compte compromis : changer le mot de passe, retirer les moyens inconnus, « tout déconnecter » dans Sécurité.
3. Accès console douteux : le retirer dans Accès à la console.
4. Secret exposé : le renouveler chez le fournisseur, mettre à jour `/etc/cao`, redémarrer le site. **Ne pas** changer `CAO_CLE_MFA` sans prévoir la suite : les applications de codes et les codes de secours cesseraient de fonctionner.
5. Garder les journaux et une copie de la base avant toute réparation.
6. Si des données personnelles sont touchées : le club évalue la notification à la CNIL, à faire sous 72 heures quand elle est requise, et l'information des personnes.
