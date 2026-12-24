---
ordre: 4
titre: "Données"
resume: "Où sont stockées les données, comment les tables s'organisent et ce qui est effacé."
---

# Données

## Stockage

- **Base** : un seul fichier SQLite, `/srv/cao/data/cao.db`, en mode WAL (les fichiers `-wal` et `-shm` en font partie). Les clés étrangères sont actives.
- **Images** : à côté de la base, dans `actus` (actualités), `produits` (boutique) et `photos` (profils). Une image envoyée est réencodée en WebP.
- **Secrets** : dans `/etc/cao`, hors de la base et du dépôt. Exceptions tenues dans la table `reglages` : les clés des notifications et la clé qui signe les liens de désabonnement.
- **Navigateur** : cookies de session et de langue, panier et choix d'affichage.

Le fichier `data/cao.db` du dépôt est une base de développement sans compte ni nageur. Ce n'est pas la base du site.

## Familles de tables

| Domaine | Tables principales |
|---|---|
| Comptes et connexion | `comptes`, `sessions`, `identites`, `passkeys`, `codes_secours`, `etapes`, `essais`, `acces_console` |
| Sécurité | `journal_auth`, `ip_bloquees`, `mcp_jetons`, `mcp_journal` |
| Nageurs et FFN | `nageurs`, `chronos`, `perfs`, `competitions`, `courses`, `relais`, `qualifs`, `classements_club`, `synchros` |
| Lien compte et nageur | `liaisons`, `liaisons_preapprouvees`, `payeurs`, `suivis`, `profils`, `objectifs`, `demandes_retrait` |
| Inscriptions | `membres`, `groupes`, `inscriptions`, `creneaux` |
| Entraînement | `entraineurs`, `groupes_saison`, `groupes_saison_membres` |
| Compétitions du club | `compets_club`, `convocations` |
| Échanges | `coach_fils`, `coach_msgs`, `listes_diffusion`, `messages_contact`, `reponses_contact` |
| Boutique | `produits`, `stocks`, `mouvements_stock`, `commandes`, `lignes_commande`, `paniers` |
| Communication | `actus_club`, `notifications`, `abonnements`, `mails` |
| Réglages | `reglages` |

La liste complète, avec le rôle de chaque table et le fichier qui la crée, est dans la [référence technique](reference-technique.md#tables-de-la-base).

## Liens à connaître

- `nageurs.iuf` relie presque tout le domaine sportif.
- Un membre sans licence reconnue est noté `m<id>` dans les groupes et la messagerie (exemple : `m12`).
- Supprimer un compte supprime en cascade ses données liées. Les résultats FFN restent.
- Le numéro d'une actualité ou d'une notification supprimée n'est jamais redonné.

## Effacement automatique

| Donnée | Durée |
|---|---|
| Sessions et clés d'IA d'un compte inactif | 30 jours |
| Journal de sécurité | 6 mois |
| Blocage d'une adresse IP | 90 jours |
| Journal des appels d'IA de la console | 180 jours |
| Contenu d'un e-mail | Effacé dès l'envoi (trace gardée 90 jours) |
| Compteurs d'essais | 15 minutes |

Les autres durées annoncées sur la page Confidentialité ne sont pas encore automatisées : voir [Limites connues](limites.md).
