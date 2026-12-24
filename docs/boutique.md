---
ordre: 9
titre: "Boutique"
resume: "Articles, stock, précommandes, cycle d'une commande et retrait."
---

# Boutique

## Articles

Un article a un prix, une catégorie, une description, jusqu'à 6 photos de 8 Mo et une liste de tailles **ou** de couleurs. La première photo est la couverture : elle sert aussi dans les e-mails. Une photo peut être associée à une couleur. Seuls des fichiers sont acceptés, jamais une adresse d'image.

## Stock

| Notion | Sens |
|---|---|
| Physique | Ce que le club a en main |
| Réservé | Promis à des commandes en cours |
| Disponible | Physique moins réservé |

Chaque changement laisse une ligne dans les mouvements de stock, avec son auteur. Le stock physique ne baisse qu'à la remise. Un article sans suivi de stock reste toujours commandable.

**Précommande** : elle s'applique seulement si l'option est active et qu'il n'y a plus de stock disponible. La remise attend alors l'arrivée. L'onglet Précommandes montre ce qui reste à recevoir et s'exporte en CSV.

## Cycle d'une commande

```text
a_payer ─► payee (en attente de stock) ─► prete ─► retiree
   │
   └─► annulee (par le club, ou sans paiement après 7 jours)
```

- Prix et disponibilité sont recalculés par le serveur ; le panier du navigateur n'est jamais cru.
- Deux commandes non réglées au plus par compte.
- Relance 2 jours avant l'échéance, puis annulation et remise en vente.
- À l'arrivée du stock, les commandes payées sont servies en premier, dans l'ordre du paiement.

## Retrait

Le client présente un QR code ou un code à 6 chiffres. Ouvrir le lien ne suffit pas : un responsable connecté doit confirmer. Si le paiement était une démonstration, la console demande d'encaisser sur place.

## Ventes

L'onglet Ventes montre les recettes par mois, catégorie et moyen de paiement, les meilleures ventes et les stocks bas.
