---
ordre: 16
titre: "Assistant IA"
resume: "Connecter une IA à la documentation et aux données du club, en lecture seule."
---

# Assistant IA

## Deux façons de donner la documentation à une IA

- **Par fichier** : Console → Documentation → « Tout télécharger (.md) », puis joindre le fichier à la conversation. L'IA n'a alors accès à aucune donnée du club.
- **Par connexion MCP** : l'IA lit la documentation et interroge le site elle-même. Un développeur peut aussi lui ouvrir le dépôt : les pages sont dans `docs/`.

## Connecter une IA à la console

1. Console → Assistant IA → créer une clé. Elle s'affiche une seule fois.
2. L'ajouter à l'assistant. Avec Claude Code :

```bash
claude mcp add --transport http cao-console https://cao.getyourunicorn.com/mcp --header "Authorization: Bearer <clé>"
```

3. Lui demander, par exemple : « Lis la documentation du site, puis explique-moi comment fonctionne la liste d'attente. »

L'assistant doit pouvoir envoyer un en-tête : une clé console placée dans l'adresse ne donne pas les outils de la console.

## Lire la documentation par MCP

L'outil `documentation_site`, réservé aux responsables, a trois usages :

| Appel | Résultat |
|---|---|
| Sans argument | Liste des pages avec leur résumé |
| `page: "securite"` | La page complète, en Markdown |
| `recherche: "liste d'attente"` | Les passages qui contiennent ces mots |

## Deux sortes de clés

| | Clé personnelle | Clé console |
|---|---|---|
| Créée dans | Mon espace | Console → Assistant IA |
| Nombre maximum | 5 | 2 |
| Durée | Jusqu'à suppression, ou 30 jours d'inactivité du compte | 90 jours, avec la même règle d'inactivité |
| Donne accès à | Temps FFN, records, questions fréquentes | La même chose, plus les outils de la console selon le rôle |

La liste des outils est dans la [référence technique](reference-technique.md#outils-mcp).

## Garanties et limites

- Aucun outil n'écrit : l'IA ne peut ni valider, ni encaisser, ni envoyer.
- 300 requêtes par quart d'heure, appels de la console journalisés pendant 180 jours.
- La clé cesse de donner accès à la console dès que le rôle ou le second facteur est retiré.
- Ce que l'IA lit est transmis à son fournisseur. Ne connecter qu'un service accepté par le club, et ne demander que le nécessaire.

## Consignes à donner à une IA qui modifie le code

1. Lire [Architecture](architecture.md), puis la page du domaine.
2. Écrire en français, dans le style des fichiers voisins.
3. Vérifier les droits côté serveur et l'origine de chaque formulaire.
4. Ne jamais afficher ni enregistrer de secret, ni de donnée réelle de membre dans un test.
5. Ajouter un test dans `scripts/test-acces.mjs` pour toute règle d'accès.
6. Mettre à jour la page de `docs/` concernée et décrire tout nouveau fichier.
7. Publier uniquement avec `scripts/deployer.sh`.
