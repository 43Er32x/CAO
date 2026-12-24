---
ordre: 5
titre: "Synchronisation FFN"
resume: "D'où viennent les résultats, comment ils sont mis à jour et que faire en cas de panne."
---

# Synchronisation FFN

## Source

Les résultats viennent des pages publiques de l'extranat FFN, pour la structure 514 (CA Orsay). Le site les réutilise ; il ne les produit pas. Le calendrier fédéral, les articles de ffnatation.fr et les directs de liveffn.com sont aussi lus sur des pages publiques.

## Déroulement de la nuit

Le minuteur `cao-ffn.timer` lance `scripts/sync-ffn.mjs` à 6 h, heure de Paris :

1. listes de qualifiés du club, qui font connaître de premiers nageurs ;
2. Classement National des Clubs (département, région, France) ;
3. nageurs de référence du comparateur, une fois par semaine ;
4. historique de chaque nageur : tous les jours pour les récents et les suivis, tous les 30 jours pour les anciens ;
5. résultats du club aux compétitions trouvées, ce qui fait découvrir d'autres nageurs ;
6. relais, disqualifications, forfaits et abandons ;
7. notifications : résultats, records, nageurs suivis, objectifs atteints ;
8. rappels de second facteur, purge des accès inactifs, relance des paiements.

Une requête part toutes les 2,5 secondes, 600 au plus par passage (`CAO_MAX_REQUETES`). La suite est reprise la nuit suivante.

## Règles

- Un nageur est rattaché au CAO par les courses nagées sous les couleurs du club.
- Les anciens nageurs restent en ligne : ces données sont publiques à la FFN.
- Une fiche masquée n'est plus relue.
- Les fiches sont fermées aux moteurs de recherche et aux robots.
- Un écart avec un total affiché par la FFN peut venir du mode de comptage, par exemple pour les maîtres.

## Suivre et relancer

Chaque passage laisse une ligne dans la table `synchros` : début, fin, fiches lues, erreurs, note.

```bash
systemctl list-timers cao-ffn.timer
sudo journalctl -u cao-ffn -n 50 --no-pager
sudo systemctl start cao-ffn
```

Une réponse 403 veut dire que la FFN refuse les requêtes trop rapprochées : attendre avant de relancer. Si la mise en page de la FFN change, la lecture se corrige dans `src/lib/ffn.mjs`.

Scripts de rattrapage, à lancer au besoin : `relire-competitions.mjs`, `relire-relais.mjs`, `relire-classements.mjs`.
