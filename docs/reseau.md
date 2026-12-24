---
ordre: 13
titre: "Réseau, DNS et Cloudflare"
resume: "Domaine, enregistrements DNS, tunnel Cloudflare, réglages Cloudflare et nginx."
---

# Réseau, DNS et Cloudflare

Relevé du 24 décembre 2026. Les enregistrements DNS sont publics. Les réglages du tableau de bord Cloudflare ne sont pas lisibles depuis le serveur : cette page distingue ce qui a été **mesuré** de l'extérieur et ce qui reste **à vérifier** dans le tableau de bord.

## Chemin complet

```text
1. DNS        cao.getyourunicorn.com ──► adresses de Cloudflare (jamais celle du serveur)
2. Cloudflare HTTPS avec le visiteur, cache des fichiers, ajout de CF-Connecting-IP
3. Tunnel     4 connexions QUIC, ouvertes par le serveur VERS Cloudflare
4. cloudflared  choisit le service local d'après le nom demandé
5. nginx      127.0.0.1:3020, en-têtes, tailles, journaux
6. Node       127.0.0.1:3021, le site
```

Aucun port du serveur n'est ouvert pour ce site. Les ports 80 et 443 du serveur servent un autre usage ; nginx n'y répond pas pour le site du club, qui n'écoute que sur `127.0.0.1`.

## Domaine et DNS

La zone `getyourunicorn.com` est gérée par Cloudflare (serveurs `ben` et `adaline.ns.cloudflare.com`).

| Nom | Type | Valeur | Rôle |
|---|---|---|---|
| `cao` | CNAME proxifié | `<identifiant du tunnel>.cfargotunnel.com` | Site. Vu de l'extérieur : des adresses A et AAAA de Cloudflare |
| `@` | MX 1, 5, 100 | `mx1`, `mx2`, `mx3.mail.ovh.net` | Réception des e-mails |
| `@` | TXT | `v=spf1 include:mx.ovh.com -all` | SPF |
| `_dmarc` | TXT | `v=DMARC1; p=reject; rua=…` | DMARC |
| `ovhmo-selector-1._domainkey` | CNAME | `….dkim.mail.ovh.net` | DKIM |
| `ovhmo-selector-2._domainkey` | CNAME | `….dkim.mail.ovh.net` | DKIM, clé de rechange |
| `@` | DS, DNSKEY | Algorithme 13 | DNSSEC |

Le type et la cible du premier enregistrement sont ceux que crée un tunnel ; Cloudflare les masque de l'extérieur. Le rôle des enregistrements de messagerie est expliqué dans [E-mails : SMTP, SPF, DKIM, DMARC](emails-technique.md).

Règles :
- `cao` doit rester **proxifié** (nuage orange) : un tunnel ne fonctionne pas autrement.
- Les enregistrements MX, SPF, DKIM et DMARC restent en **DNS seul** (nuage gris).
- Ne jamais créer d'enregistrement A vers l'adresse du serveur : cela la révélerait.

### DNSSEC

DNSSEC est actif : les réponses sont signées et validées. L'enregistrement DS est déposé chez le bureau d'enregistrement du domaine. **Avant de changer de gestionnaire DNS**, retirer le DS et attendre son expiration (jusqu'à 24 heures), sinon tout le domaine devient injoignable, e-mails compris.

### Vérifier

```bash
curl -s -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=getyourunicorn.com&type=TXT'
```

`"AD":true` indique une réponse validée par DNSSEC. Le serveur bloque les requêtes DNS directes vers l'extérieur : `dig @1.1.1.1` y échoue, la commande ci-dessus fonctionne.

## Tunnel Cloudflare

| Élément | Valeur |
|---|---|
| Service | `cloudflared.service`, relancé 5 secondes après une panne |
| Configuration | `/etc/cloudflared/config.yml` (tunnel géré par fichier) |
| Identifiants | Fichier `.json` dans `/root/.cloudflared`, lisible par `root` seul : **secret** |
| Transport | QUIC (UDP 7844 sortant), 4 connexions vers plusieurs centres de Paris |
| Mises à jour | Manuelles (`--no-autoupdate`) |
| Mesures | `127.0.0.1:20241/metrics`, en local seulement |

Partie qui concerne le site :

```yaml
ingress:
  - hostname: cao.getyourunicorn.com
    service: http://localhost:3020
  # … autres sites du serveur …
  - service: http_status:404
```

Les règles sont lues de haut en bas et la dernière, obligatoire, répond 404 à tout nom inconnu. Entre `cloudflared` et nginx, le trafic est en HTTP mais ne quitte pas la machine ; entre le serveur et Cloudflare, il est chiffré par le tunnel.

Ce tunnel est **partagé** avec d'autres sites : une erreur dans ce fichier les coupe tous.

### Modifier la configuration

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak
sudo nano /etc/cloudflared/config.yml
sudo cloudflared tunnel --config /etc/cloudflared/config.yml ingress validate
sudo cloudflared tunnel --config /etc/cloudflared/config.yml ingress rule https://cao.getyourunicorn.com
sudo systemctl restart cloudflared
```

Ajouter un nom demande deux choses : une règle `ingress` **et** l'enregistrement DNS, créé par `cloudflared tunnel route dns <tunnel> <nom>`.

### Surveiller et dépanner

```bash
systemctl status cloudflared
sudo journalctl -u cloudflared -n 50 --no-pager
curl -sI -H 'Host: cao.getyourunicorn.com' http://127.0.0.1:3020/
```

| Ce que voit le visiteur | Cause probable |
|---|---|
| Erreur 1033 ou 530 | Tunnel arrêté : vérifier `cloudflared` |
| Erreur 502 de Cloudflare | Tunnel actif, mais nginx ne répond pas sur 3020 |
| « Le site se met à jour » (503) | Le site (3021) est arrêté. Normal quelques secondes à chaque mise en ligne ; sinon, voir `journalctl -u cao-site` |
| Erreur 404 vide | Nom absent des règles `ingress` |
| Erreur 413 | Envoi trop gros (limites ci-dessous) |

Si le fichier d'identifiants fuite : supprimer le tunnel dans Cloudflare, en créer un autre, refaire les enregistrements DNS. Un simple redémarrage ne suffit pas.

## Cloudflare

### Mesuré

| Réglage | Constat |
|---|---|
| Versions TLS | 1.3 uniquement ; 1.0, 1.1 et 1.2 refusées |
| Protocoles | HTTP/2 et HTTP/3 |
| Certificat | Émis et renouvelé par Cloudflare (Let's Encrypt), pour le domaine et ses sous-domaines directs |
| Pages | Jamais en cache (`cf-cache-status: DYNAMIC`) |
| Images et fichiers | En cache, 4 heures pour le logo |
| HTTP vers HTTPS | Redirection 301 vers la même adresse (« Always Use HTTPS », activé le 24 décembre 2026) |

### À vérifier dans le tableau de bord

| Où | Réglage conseillé |
|---|---|
| SSL/TLS → Overview | Full (strict) ; sans effet sur le tunnel lui-même, utile aux autres noms de la zone |
| SSL/TLS → Edge Certificates | Garder « Always Use HTTPS » et **Universal SSL** activés (le bouton du bas affiche l'action : « Disable Universal SSL » veut dire qu'il est actif, ne pas cliquer). Sans Universal SSL, plus de certificat : tout le domaine tombe avec `ERR_SSL_VERSION_OR_CIPHER_MISMATCH`. Remède : le réactiver une seule fois et attendre que le certificat passe de « Pending Validation » à « Active » . **Minimum TLS Version : 1.3**, choix du 24 décembre 2026 : la sécurité passe avant les appareils anciens (Android 8.0 et avant, Safari 10, Internet Explorer 11), qui ne peuvent plus ouvrir le site. Pour les accepter de nouveau : remettre 1.2. **HSTS** : réglé ici pour tout le domaine, sous-domaines compris ; garder au moins 6 mois, sans Preload |
| Caching → Configuration | Respecter les en-têtes du site ; aucune règle « Cache Everything » sur ce nom, sinon des pages privées pourraient être partagées |
| Speed | Rocket Loader désactivé : la politique CSP bloquerait ses scripts |
| Scrape Shield | Email Obfuscation désactivé, pour la même raison |
| Security → WAF et Bots | Ne pas imposer de défi sur `/mcp`, `/compte/agenda.ics` et `/desabonnement`, appelés par des machines |
| Mon profil → Authentication | Second facteur obligatoire : qui contrôle ce compte contrôle le site et les e-mails |

Après une image remplacée sous le même nom : Caching → Purge Cache → Custom Purge, avec son adresse.

### Adresse IP du visiteur

Cloudflare transmet l'adresse réelle dans `CF-Connecting-IP`. nginx ne croit cet en-tête que s'il vient de la machine elle-même, donc du tunnel, puis le transmet au site. Les blocages, limites et journaux reposent dessus. Exposer un jour nginx sans Cloudflare permettrait de falsifier cette adresse.

## nginx

Fichier : `/etc/nginx/sites-available/cao.getyourunicorn.com`. Il n'est pas dans le dépôt : l'inclure dans les sauvegardes.

| Rôle | Détail |
|---|---|
| Relais | Vers `127.0.0.1:3021`, avec `Host`, `X-Forwarded-Proto: https` et `CF-Connecting-IP` |
| Taille des envois | 64 Ko partout ; 10 Mo pour Mon espace (en français et sous `/en`), 50 Mo pour les articles, 95 Mo pour les actualités |
| En-têtes | `X-Robots-Tag`, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS (1 an, remplacé par la valeur réglée dans Cloudflare), COOP, CORP |
| Images des e-mails | CORP ouvert pour le logo, les visuels de résultats et les `.jpg` : les messageries peuvent les afficher |
| Journal | Paramètres masqués pour les clés, agendas, QR codes, connexions et désabonnements |

La politique CSP vient du site, pas de nginx. Cloudflare limite aussi les envois à 100 Mo sur les offres gratuite et Pro : relever la limite nginx au-delà ne servirait à rien.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## Changer d'adresse, par exemple pour cao-natation.com

Ce domaine est aujourd'hui géré ailleurs (serveurs DNS d'OVH) et sert le site actuel du club.

1. Ajouter le domaine à Cloudflare et y recopier **tous** ses enregistrements, e-mails compris, avant de changer les serveurs DNS.
2. Ajouter la règle `ingress`, l'enregistrement DNS et le `server_name` nginx.
3. Définir `CAO_URL` et corriger les adresses écrites dans le code : `grep -rn "cao.getyourunicorn.com" src scripts astro.config.mjs`.
4. Déclarer les nouveaux retours de connexion chez Google et les autres fournisseurs.
5. Prévenir les membres : une passkey est liée au nom de domaine, elle devra être **recréée**. Les notifications des appareils et l'application installée aussi.
6. Mettre en place SPF, DKIM et DMARC sur le nouveau domaine avant d'y envoyer des e-mails.
7. Retirer `noindex` seulement si le club veut être référencé, en gardant les fiches nageurs fermées.
