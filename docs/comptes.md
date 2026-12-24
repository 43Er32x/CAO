---
ordre: 6
titre: "Comptes et connexion"
resume: "Création de compte, moyens de connexion, second facteur, récupération et clés."
---

# Comptes et connexion

## Moyens de connexion

| Moyen | Second facteur demandé | État |
|---|---|---|
| Passkey | Non : l'appareil vérifie déjà la personne | Actif |
| Google | Oui si le compte en a un ; la console l'exige toujours | Actif |
| E-mail et mot de passe | Oui, toujours | Actif |
| Apple, Microsoft, Facebook | Comme Google | Codés, inactifs sans identifiants |

Le mot de passe fait au moins 10 caractères. Il n'ouvre pas de session : il ouvre une étape de 10 minutes, pendant laquelle il faut présenter le second facteur, ou le configurer si le compte n'en a pas.

## Second facteur et secours

- Une ou plusieurs passkeys, ou une application de codes à 6 chiffres. Un code d'application ne sert qu'une fois.
- 10 codes de secours à usage unique, affichés une seule fois. Après un code de secours, un code envoyé par e-mail est encore demandé.
- Il n'existe pas de lien « mot de passe oublié ». Une passkey ou un compte Google relié permet d'entrer ; sinon la personne contacte le club.

## Adresse vérifiée

Google et Apple prouvent l'adresse. Autrement, un code valable 30 minutes est envoyé depuis Mon espace → Compte. L'adresse vérifiée est nécessaire pour recevoir un accès à la console et des e-mails de notification.

## Sessions

Une session dure 30 jours. Le navigateur garde un jeton aléatoire ; la base n'en garde que l'empreinte. Mon espace → Sécurité liste les appareils et permet de les déconnecter. Changer de mot de passe déconnecte les autres appareils et révoque les clés console.

Modifier la sécurité du compte demande de présenter de nouveau le second facteur ; ce déverrouillage dure 5 minutes.

## Fiche nageur liée

Le nageur demande sa fiche, le club vérifie son identité, puis valide. Le club peut aussi importer un fichier CSV « e-mail ; IUF » de liaisons pré-approuvées : elles s'appliquent quand le compte existe avec une adresse vérifiée.

## Supprimer un compte

Mon espace → Compte → Supprimer mon compte, avec confirmation d'identité. La suppression est immédiate et définitive.
