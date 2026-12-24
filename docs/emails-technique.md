---
ordre: 14
titre: "E-mails : SMTP, SPF, DKIM, DMARC"
resume: "Relais d'envoi, authentification du domaine, limites, délivrabilité et dépannage."
---

# E-mails : SMTP, SPF, DKIM, DMARC

Cette page couvre l'acheminement. Pour savoir quel e-mail part et à qui, voir [Notifications et e-mails](notifications.md).

## Vue d'ensemble

```text
Site ──► table « mails » ──► client SMTP (src/lib/mail.mjs)
                                   │ TLS, port 465, mot de passe de la boîte
                                   ▼
                          ssl0.ovh.net   relais OVH : signe avec DKIM
                                   │
                                   ▼
             messagerie du destinataire : vérifie SPF, DKIM et DMARC
```

Le serveur du site n'envoie jamais directement aux destinataires et n'a pas de serveur de messagerie. Il dépose chaque e-mail chez OVH, dont les adresses sont connues des messageries. Aucun port entrant n'est nécessaire.

## Relais SMTP

| Élément | Valeur |
|---|---|
| Offre | OVH MX Plan 5 |
| Serveur | `ssl0.ovh.net` |
| Port | 465, TLS dès la connexion |
| Autre port géré par le code | 587 avec STARTTLS |
| Authentification | `AUTH PLAIN`, adresse complète et mot de passe de la boîte |
| Certificat du serveur | Vérifié : une fausse identité fait échouer l'envoi |
| Délai maximum | 15 secondes sans réponse |
| Variables | `CAO_SMTP_URL` (secret) et `CAO_MAIL_FROM`, dans `/etc/cao/sso.env` |

Format, avec l'adresse et le mot de passe encodés comme dans une adresse web (`@` devient `%40`) :

```text
CAO_SMTP_URL=smtps://<boîte encodée>:<mot de passe encodé>@ssl0.ovh.net:465
CAO_MAIL_FROM="CAO Natation <adresse de la boîte>"
```

### Dialogue avec le relais

```text
connexion TLS        ◄ 220
EHLO cao-natation    ◄ 250
AUTH PLAIN …         ◄ 235
MAIL FROM:<boîte>    ◄ 250   adresse de retour, contrôlée par SPF
RCPT TO:<membre>     ◄ 250
DATA                 ◄ 354
message              ◄ 250   accepté par OVH
QUIT
```

« Envoyé » dans la table `mails` veut dire **accepté par OVH**, pas forcément remis au destinataire. Un refus ultérieur revient dans la boîte d'envoi, que le site ne lit pas.

### Contenu du message

- Deux versions, texte et HTML, encodées en base64 UTF-8.
- `Message-ID` unique et `Auto-Submitted: auto-generated`, qui évite les réponses automatiques.
- `List-Unsubscribe` et `List-Unsubscribe-Post` : bouton « Se désabonner » de Gmail et d'Apple Mail. Absents des codes, de la sécurité et de la bienvenue.

## File d'attente et limites

| Limite | Valeur |
|---|---|
| OVH, par boîte | 200 e-mails par heure |
| OVH, par adresse IP | 300 par heure |
| Site | 150 par heure ; le reste est gardé pour les codes, envoyés hors de la file |

- Un e-mail à la fois, relevé toutes les 20 secondes, la sécurité en premier.
- Après un échec : nouvel essai 5, 15, 45 puis 135 minutes plus tard. Au cinquième échec, abandon.
- Un envoi interrompu par un redémarrage n'est pas rejoué, pour éviter un doublon.

## SPF : qui a le droit d'envoyer

```text
getyourunicorn.com  TXT  "v=spf1 include:mx.ovh.com -all"
```

- `include:mx.ovh.com` autorise les serveurs d'OVH.
- `-all` refuse tous les autres.

Un domaine n'a qu'**un seul** enregistrement SPF. Pour ajouter un service d'envoi, compléter la même ligne (`include:…` avant `-all`), sans dépasser 10 recherches DNS.

## DKIM : le message n'a pas été modifié

OVH signe chaque message avec une clé privée qu'il garde. La clé publique (RSA 2048 bits) est lue dans le DNS :

```text
ovhmo-selector-1._domainkey.getyourunicorn.com  CNAME  ovhmo-selector-1._domainkey.<n°>.lg.dkim.mail.ovh.net
ovhmo-selector-2._domainkey.getyourunicorn.com  CNAME  ovhmo-selector-2._domainkey.<n°>.lg.dkim.mail.ovh.net
```

Les valeurs exactes sont dans l'espace client OVH (domaine e-mail → DKIM). Deux sélecteurs permettent de changer de clé sans coupure. Dans Cloudflare, ces CNAME doivent être en **DNS seul** : proxifiés, la signature devient introuvable.

## DMARC : que faire en cas d'échec

```text
_dmarc.getyourunicorn.com  TXT  "v=DMARC1; p=reject; rua=mailto:…@dmarc-reports.cloudflare.net"
```

- `p=reject` demande de **refuser** un message qui se fait passer pour le domaine. C'est le niveau le plus strict.
- `rua` envoie les rapports quotidiens à Cloudflare, lisibles dans Email → DMARC Management.
- DMARC réussit si SPF **ou** DKIM est valide pour le même domaine que l'expéditeur affiché.

Conséquence : l'adresse de `CAO_MAIL_FROM` doit rester en `@getyourunicorn.com` et envoyée par OVH. Tout autre service non déclaré serait refusé partout.

La politique vaut aussi pour les sous-domaines, faute de réglage `sp` distinct.

## Ce qui n'est pas en place

| Mécanisme | Utilité | Priorité |
|---|---|---|
| MTA-STS et TLS-RPT | Impose le chiffrement des e-mails **reçus** par le domaine | Faible : le site ne reçoit pas d'e-mails |
| BIMI | Affiche le logo dans certaines messageries ; Gmail demande un certificat payant | Facultatif |
| Traitement des retours | Repérer les adresses qui n'existent plus | Utile si le volume augmente |

## Vérifier

Dans Gmail, ouvrir un e-mail du site → ⋮ → « Afficher l'original ». SPF, DKIM et DMARC doivent afficher `PASS`. C'était le cas lors du dernier contrôle, le 24 décembre 2026.

État de la file, sans afficher d'adresse :

```bash
sudo -u cao /opt/node-24/bin/node -e 'const {DatabaseSync}=require("node:sqlite");console.table(new DatabaseSync("/srv/cao/data/cao.db",{readOnly:true}).prepare("SELECT statut, theme, COUNT(*) n, MAX(tentatives) essais FROM mails GROUP BY 1, 2").all())'
sudo journalctl -u cao-site --no-pager | grep "\[mail\]" | tail
```

## Dépanner

| Symptôme | Cause et action |
|---|---|
| Réponse 535 | Adresse ou mot de passe refusé : relancer `configurer-mail.mjs` |
| Réponse 550 ou 553 | Expéditeur différent de la boîte, ou destinataire inexistant |
| « délai dépassé » | OVH injoignable ou port 465 sortant bloqué : la file réessaie |
| Beaucoup de `attente` | Limite horaire atteinte, ou OVH en panne |
| Arrive dans les spams alors que tout est `PASS` | Réputation d'une adresse récente : éviter les envois groupés, demander d'ajouter l'adresse aux contacts |
| DKIM en échec | CNAME modifié, supprimé ou proxifié |
| SPF en échec | Second enregistrement SPF, ou service non déclaré |

## Changer le mot de passe ou la boîte

1. Modifier le mot de passe dans l'espace client OVH.
2. Lancer aussitôt :

```bash
cd /home/ubuntu/cao && sudo /opt/node-24/bin/node scripts/configurer-mail.mjs
```

Le mot de passe ne s'affiche pas. Le script envoie un essai, puis n'enregistre et ne redémarre le site que si l'essai réussit. Entre les deux étapes, la file attend et réessaie.

## Changer de fournisseur

1. Déclarer le nouveau service dans SPF et publier ses clés DKIM.
2. Attendre que les vérifications du fournisseur passent.
3. Relancer `configurer-mail.mjs` avec le nouveau serveur, puis contrôler les trois `PASS`.
4. Adapter `MAX_HEURE` dans `src/lib/mails.mjs` à la nouvelle limite.
5. Retirer OVH de SPF seulement si plus aucune boîte ne l'utilise.
