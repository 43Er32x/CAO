---
ordre: 18
titre: "Référence technique"
resume: "Liste générée depuis le code : fichiers, pages, tables, variables, outils MCP."
---

# Référence technique

Page générée par `scripts/generer-doc.mjs` : ne pas la modifier à la main. Pour changer une description, modifier le commentaire en tête du fichier concerné, ou les listes du script.

## Pages et routes

| Adresse | Fichier | Rôle |
|---|---|---|
| `/404` | `src/pages/404.astro` | Page introuvable. |
| `/a-sec` | `src/pages/a-sec.astro` | Ancienne adresse : renvoie vers /preparation. |
| `/activites/<slug>` | `src/pages/activites/[slug].astro` | Détail d'une activité. |
| `/activites` | `src/pages/activites/index.astro` | Liste des activités. |
| `/actualites` | `src/pages/actualites.astro` | Actualités : vie du club et résultats. |
| `/actualites/club/<id>` | `src/pages/actualites/club/[id].astro` | Une actualité « Vie du club » : texte complet et galerie photos. |
| `/actualites/flux.xml` | `src/pages/actualites/flux.xml.ts` | Flux RSS des actualités du club : résultats des compétitions (automatiques) et nouvelles du club. |
| `/actualites/image/<fichier>` | `src/pages/actualites/image/[fichier].ts` | Images des actualités « Vie du club » (déposées depuis la console). En .jpg : la même image, pour les e-mails. |
| `/actualites/resultats/<idcpt>` | `src/pages/actualites/resultats/[idcpt].astro` | Résultats du club à une compétition. |
| `/actualites/resultats/<idcpt>/visuel.png` | `src/pages/actualites/resultats/[idcpt]/visuel.png.ts` | Image à partager d'une compétition. |
| `/api/abonnement` | `src/pages/api/abonnement.ts` | Abonnement aux notifications : POST { abonnement, themes } pour s'abonner, DELETE { endpoint } pour se désabonner, PUT { endpoint } pour lire ses thèmes. |
| `/api/centre` | `src/pages/api/centre.ts` | Centre de notifications : GET → { dernier, vu, items } selon les thèmes du compte connecté (?n=1 : sans la liste). POST { vu } : marque comme lu jusqu'à cet id, côté serveur (synchronisé entre les appareils du compte). |
| `/api/panier` | `src/pages/api/panier.ts` | Panier synchronisé entre les appareils du compte : GET → { maj, lignes }, PUT { maj, lignes } (le plus récent gagne). |
| `/api/passkey` | `src/pages/api/passkey.ts` | Passkeys, en JSON : { action: "options-connexion" \| "connexion" \| "options-ajout" \| "ajout", reponse?, nom? }. Connexion : sans compte (passkey seule) ou en étape « mfa » (second facteur après le mot de passe). Ajout : compte connecté, ou étape « config » (premier facteur imposé après le mot de passe). |
| `/api/preferences` | `src/pages/api/preferences.ts` | Préférences d'affichage du compte connecté (thèmes de fête). |
| `/api/rappels` | `src/pages/api/rappels.ts` | Rappels de préparation physique d'un appareil : POST { abonnement, reglages, langue } enregistre, POST { essai } envoie un essai, PUT { endpoint } lit, DELETE { endpoint } arrête. |
| `/boutique/commande/<ref>` | `src/pages/boutique/commande/[ref].astro` | Suivi d'une commande et QR code de retrait. |
| `/boutique/commande/<ref>/paiement` | `src/pages/boutique/commande/[ref]/paiement.astro` | Page de paiement d'une commande de la boutique. En démonstration : imitation d'une page de paiement sécurisée (carte de test), aucune donnée bancaire n'est conservée ni transmise ; seuls les 4 derniers chiffres sont notés. En production, cette étape est remplacée par la redirection vers le prestataire (HelloAsso). |
| `/boutique/commander` | `src/pages/boutique/commander.ts` | Transforme le panier en commande. |
| `/boutique/image/<fichier>` | `src/pages/boutique/image/[fichier].ts` | Photos des articles de la boutique (envoyées depuis la console). En .jpg : la même image, pour les e-mails. |
| `/boutique` | `src/pages/boutique/index.astro` | Boutique : articles et panier. |
| `/brasse` | `src/pages/brasse.astro` | Ancienne adresse : renvoie vers /nages/brasse. |
| `/calendrier` | `src/pages/calendrier.astro` | Calendrier des compétitions. |
| `/club` | `src/pages/club.astro` | Présentation du club. |
| `/competition` | `src/pages/competition.astro` | Natation course : chiffres, classements et résultats du club. |
| `/competition/records` | `src/pages/competition/records.astro` | Tableau des records du CAO : par sexe, bassin, toutes catégories ou par âge (chronos FFN nagés sous les couleurs du club). |
| `/compte/agenda.ics` | `src/pages/compte/agenda.ics.ts` | Abonnement iCal de Mon espace : convocations (hors absences) et qualifications FFN des nageurs du compte. Accès par jeton secret. |
| `/compte/commandes` | `src/pages/compte/commandes.astro` | Commandes du compte. |
| `/compte/confirmation` | `src/pages/compte/confirmation.astro` | Code de secours utilisé : confirmation par un code à 6 chiffres envoyé à l'adresse e-mail du compte. |
| `/compte/deconnexion` | `src/pages/compte/deconnexion.ts` | Ferme la session. |
| `/compte` | `src/pages/compte/index.astro` | Connexion et création de compte. |
| `/compte/inscriptions` | `src/pages/compte/inscriptions.astro` | Inscriptions du compte. |
| `/compte/ma-fiche` | `src/pages/compte/ma-fiche.ts` | Raccourci « Ma fiche » : le profil public du nageur lié au compte, sinon l'onglet pour lier sa fiche. |
| `/compte/messages` | `src/pages/compte/messages.astro` | Ancienne adresse : les messages sont dans l'onglet « Messages » de Mon espace. |
| `/compte/nageur/<iuf>` | `src/pages/compte/nageur/[iuf].astro` | Détail d'un nageur dans Mon espace. |
| `/compte/nageurs` | `src/pages/compte/nageurs.astro` | Mon espace : fiche, nageurs, agenda, messages, notifications, compte. |
| `/compte/securite` | `src/pages/compte/securite.astro` | Sécurité du compte. Deux usages : - étape « config » (mot de passe correct, aucun second facteur) : configuration obligatoire d'une passkey ou d'une appli ; - compte connecté : passkeys, appli d'authentification, codes de secours, comptes Google / Apple / Microsoft / Facebook reliés. |
| `/compte/sso/<fournisseur>` | `src/pages/compte/sso/[fournisseur].ts` | Démarre une connexion SSO (?retour=/chemin ; ?lier=1 pour relier ce fournisseur au compte connecté). |
| `/compte/sso/<fournisseur>/retour` | `src/pages/compte/sso/[fournisseur]/retour.ts` | Retour du fournisseur SSO (GET, ou POST pour Apple). Identité déjà connue : connexion. Mode « lier » : rattachement au compte connecté. Email déjà utilisé : rattachement automatique seulement si le fournisseur garantit l'adresse (Google, Apple), sinon il faut se connecter puis relier depuis « Sécurité ». Sinon : création du compte, sans mot de passe. |
| `/compte/verification` | `src/pages/compte/verification.astro` | Second facteur après le mot de passe (étape « mfa ») : passkey, code d'appli, ou code de secours. |
| `/conditions` | `src/pages/conditions.astro` | Conditions d'utilisation et de vente. |
| `/confidentialite` | `src/pages/confidentialite.astro` | Politique de confidentialité. |
| `/console/acces` | `src/pages/console/acces.astro` | Console : qui peut entrer dans la console (responsables, entraîneurs). |
| `/console/actus` | `src/pages/console/actus.astro` | Console : actualités « Vie du club » (création, édition, suppression, images, notification aux abonnés). |
| `/console/assistant` | `src/pages/console/assistant.astro` | Console : clés MCP « console » (assistant IA avec les outils entraîneur / responsable) et journal de leurs appels. |
| `/console/bienvenue` | `src/pages/console/bienvenue.astro` | Première visite d'un entraîneur dans la console : prénom et nom (crée sa fiche ou reprend celle qui existe à son nom). |
| `/console/boutique` | `src/pages/console/boutique.astro` | Console boutique · commandes : paiement, annulation, retrait par code. |
| `/console/boutique/articles` | `src/pages/console/boutique/articles.astro` | Console boutique · articles et stock : créer, modifier, mettre en vente, suivre le stock par taille. |
| `/console/boutique/precommandes` | `src/pages/console/boutique/precommandes.astro` | Console boutique · précommandes : qui a précommandé quoi, ce qu'il reste à recevoir, export CSV. |
| `/console/boutique/precommandes.csv` | `src/pages/console/boutique/precommandes.csv.ts` | Export des précommandes, avec les filtres de l'onglet (?article=&statut=). |
| `/console/boutique/retrait/<ref>` | `src/pages/console/boutique/retrait/[ref].astro` | Remise d'une commande au comptoir : page ouverte en scannant le QR code du client (appareil photo du téléphone). Responsable connecté + jeton du QR valide : la commande prête est remise aussitôt (statut « retirée », stock physique retiré). Commande à régler sur place : bouton « Encaissé et remis ». |
| `/console/boutique/ventes` | `src/pages/console/boutique/ventes.astro` | Tableau de bord des ventes (recettes) de la boutique (commandes payées, prêtes ou retirées). |
| `/console/competitions` | `src/pages/console/competitions.astro` | Console : compétitions du club et convocations (sélection des nageurs, épreuves, envoi, suivi des réponses). |
| `/console/creneaux` | `src/pages/console/creneaux.astro` | Console : groupes d'inscription et leurs créneaux (jour, horaires, bassin, entraîneur attitré par créneau). Deux vues : par activité (édition) et planning de la semaine (lecture, repérage des créneaux sans entraîneur). |
| `/console/documentation.md` | `src/pages/console/documentation.md.ts` | Téléchargement de la documentation en Markdown : tout en un fichier, ou une page (?page=securite). |
| `/console/documentation/<page…>` | `src/pages/console/documentation/[...page].astro` | Console : documentation du site (docs/*.md), lisible en ligne et téléchargeable pour un assistant IA. |
| `/console/entraineurs` | `src/pages/console/entraineurs.astro` | Console : groupes d'entraînement par saison (un entraîneur par groupe) et entraîneurs du club. Un nageur est dans un seul groupe par saison ; les groupes d'une saison peuvent être repris pour la suivante. |
| `/console/export.csv` | `src/pages/console/export.csv.ts` | Export CSV des inscriptions d'une saison. |
| `/console` | `src/pages/console/index.astro` | Console du club : tableau de bord (ce qui attend une action, derniers événements). |
| `/console/inscriptions` | `src/pages/console/inscriptions.astro` | Console : inscriptions, groupes, places, tarifs et liste d'attente. |
| `/console/liaisons` | `src/pages/console/liaisons.astro` | Console : vérification des liaisons fiche ↔ compte, demandes de retrait. |
| `/console/messagerie` | `src/pages/console/messagerie.astro` | Console : messagerie des entraîneurs avec leurs nageurs (un nageur, un groupe ou une liste de diffusion perso). |
| `/console/messages` | `src/pages/console/messages.astro` | Console : messages reçus via le formulaire de contact, en deux colonnes (liste / échange) avec réponse sur le site. |
| `/console/notifications` | `src/pages/console/notifications.astro` | Console : abonnés aux notifications et envoi manuel d'une actu du club. |
| `/console/securite` | `src/pages/console/securite.astro` | Console : journal de sécurité regroupé par adresse IP, blocage et déblocage (responsables). |
| `/console/tests` | `src/pages/console/tests.astro` | Console : tests de niveau à valider par l'entraîneur du groupe (les responsables voient tout). |
| `/console/theme` | `src/pages/console/theme.astro` | Console : thème festif du site (Noël, Halloween…), automatique selon le calendrier ou choisi à la main. |
| `/console/verifier/<jeton>` | `src/pages/console/verifier/[jeton].astro` | Vérification sur place : un responsable scanne le QR code présenté par le nageur ou son parent, contrôle l'identité et valide. |
| `/consultation-limitee` | `src/pages/consultation-limitee.astro` | Affichée par le middleware quand la limite de fiches nageurs est atteinte (statut 429). |
| `/contact` | `src/pages/contact.astro` | Questions fréquentes et formulaire de contact. |
| `/crawl` | `src/pages/crawl.astro` | Ancienne adresse : renvoie vers /nages/crawl. |
| `/desabonnement` | `src/pages/desabonnement.astro` | Désabonnement depuis un e-mail, sans connexion (lien signé). L'ouverture du lien ne désabonne pas : les messageries l'ouvrent parfois toutes seules. Le bouton, ou le « Se désabonner » de la messagerie (POST en un clic), le fait. |
| `/` | `src/pages/index.astro` | Accueil. |
| `/inscription` | `src/pages/inscription.astro` | Inscription en ligne : nageur, groupe, dossier. |
| `/inscription/<ref>` | `src/pages/inscription/[ref].astro` | Suivi d'un dossier d'inscription. |
| `/inscription/<ref>/paiement` | `src/pages/inscription/[ref]/paiement.astro` | Page de paiement de l'inscription. En démonstration : imitation d'une page de paiement sécurisée (carte de test), aucune donnée bancaire n'est conservée ni transmise ; seuls les 4 derniers chiffres sont notés. En production, cette étape est remplacée par la redirection vers le prestataire (HelloAsso). |
| `/inscriptions` | `src/pages/inscriptions.astro` | Informations pratiques sur les inscriptions. |
| `/mcp` | `src/pages/mcp/index.ts` | Point d'accès MCP unique : https://cao.getyourunicorn.com/mcp Authentification par clé API (créée dans Mon espace → Assistant IA) : - en-tête « Authorization: Bearer cao_… » (recommandé) ou « X-API-Key: cao_… » ; - à défaut, paramètre « ?cle=cao_… » pour les applis qui ne permettent pas d'ajouter un en-tête. |
| `/mentions-legales` | `src/pages/mentions-legales.astro` | Mentions légales. |
| `/nages/brasse` | `src/pages/nages/brasse.astro` | La brasse expliquée : simulateur de nage, analyse de ta vidéo, cadence, durée de glisse, coulée, défauts, exercices et test A / B / C à faire au bassin (saisie et version imprimable). |
| `/nages/coulees` | `src/pages/nages/coulees.astro` | Les coulées expliquées dans les quatre nages : simulateur du mur à la reprise de nage, profondeur, moment d'agir, règles par nage, exercices et sécurité. |
| `/nages/crawl` | `src/pages/nages/crawl.astro` | Le crawl expliqué : simulateur de nage, phases, défauts, résistance de l'eau, course fréquence × amplitude, éducatifs et sources. |
| `/nages/dos` | `src/pages/nages/dos.astro` | Le dos expliqué : simulateur aux deux bras alternés, six temps du cycle, axe d'entrée des mains, roulis, relais entre les bras, cadence et test au bassin. |
| `/nages` | `src/pages/nages/index.astro` | Les 4 nages : présentation, comparaison du frein et du rendement et accès aux quatre pages. |
| `/nages/papillon` | `src/pages/nages/papillon.astro` | Le papillon expliqué : simulateur aux deux battements, six temps du cycle, seuil de cadence, variations de vitesse, repères vidéo et test au bassin. |
| `/nages/regles` | `src/pages/nages/regles.astro` | Les règles de course expliquées : départ, quatre nages, virages, arrivées, 4 nages, relais, tenue et réclamations, avec un quiz. Source : règlement FFN / World Aquatics 2026. |
| `/nages/virages` | `src/pages/nages/virages.astro` | Les virages expliqués : culbute de crawl et de dos, virage à deux mains en papillon et en brasse, transitions du 4 nages, poids des virages et mesure en vidéo. |
| `/nageurs/<iuf>` | `src/pages/nageurs/[iuf].astro` | Fiche publique d'un nageur. |
| `/nageurs/<iuf>/visuel.png` | `src/pages/nageurs/[iuf]/visuel.png.ts` | Image à partager d'un nageur. |
| `/nageurs/badges` | `src/pages/nageurs/badges.astro` | Explication des badges. |
| `/nageurs/comparer` | `src/pages/nageurs/comparer.astro` | Comparateur de nageurs. |
| `/nageurs` | `src/pages/nageurs/index.astro` | Liste et recherche des nageurs. |
| `/nageurs/photo/<fichier>` | `src/pages/nageurs/photo/[fichier].ts` | Photo de profil d'un nageur majeur dont la fiche est liée à son compte (et non masquée). |
| `/notifications` | `src/pages/notifications.astro` | Centre de notifications : les dernières notifications du club selon les thèmes choisis (non lues mises en avant). |
| `/partenaires` | `src/pages/partenaires.astro` | Partenaires du club. |
| `/preparation/apnee` | `src/pages/preparation/apnee.astro` | Apnée douce à sec : règles de sécurité d'abord, puis minuteur selon l'âge (aucune apnée avant 12 ans). |
| `/preparation` | `src/pages/preparation/index.astro` | Accueil de la préparation physique : quatre portes vers le renforcement, le souffle, l'apnée, les rappels et la course. Les anciens liens (?seance=, ?souffle=) sont renvoyés vers la bonne page. |
| `/preparation/rappels` | `src/pages/preparation/rappels.astro` | Rappels de la semaine (renforcement, souffle, apnée) et routine de 8 minutes avant une course. |
| `/preparation/renforcement` | `src/pages/preparation/renforcement.astro` | Renforcement à sec : exercices animés, quatre règles, séance prête ou sur mesure avec chrono et carnet, plan sur 12 semaines et études. |
| `/preparation/souffle` | `src/pages/preparation/souffle.astro` | Souffle : minuteur de respiration sans blocage (se calmer, souffle long) et exercices sans minuteur, à tout âge. |

Les pages publiques existent aussi en anglais sous `/en`.

## Règles métier

| Fichier | Rôle |
|---|---|
| `src/lib/actus-club.mjs` | Actualités « Vie du club » gérées depuis la console (création, édition, suppression, images). Les 4 actus historiques (src/data/club.ts) sont reprises en base au premier lancement. Images : converties en WebP (1600 px max) dans &lt;dossier de la base>/actus, servies par /actualites/image/&lt;fichier>. |
| `src/lib/actus.mjs` | Actualités générées automatiquement à partir des résultats FFN du club (tables competitions / courses). |
| `src/lib/auth.mjs` | Comptes, mots de passe, sessions, second facteur, codes de secours, droits, limites d'essais, contrôle de l'origine. |
| `src/lib/boutique.mjs` | Boutique du club : produits, commandes (retrait à la permanence), paiement (démo par défaut, comme les inscriptions). |
| `src/lib/calendrier.mjs` | Calendrier fédéral FFN (natation course) : championnats et grands meetings à venir, avec les qualifiés du CAO quand on les connaît. |
| `src/lib/chronos.mjs` | Historique complet des chronos (table chronos) : tri des épreuves, records successifs, comparaisons. |
| `src/lib/classements.mjs` | Classement National des Clubs (natation course) publié par la FFN : rang du CA Orsay en Essonne, en Île-de-France et en France. Une ligne par saison et par niveau. Trois pages par saison ; la FFN les marque « provisoires » puis « définitives ». |
| `src/lib/comiti.mjs` | Import des groupes publiés sur cao.comiti-sport.fr (section Natation) : seul point de départ des groupes du site. |
| `src/lib/console.mjs` | Rôle dans la console, liste des accès et compteurs « à traiter ». |
| `src/lib/contact.mjs` | Messages envoyés via le formulaire de contact (plus d'adresse e-mail affichée sur le site). |
| `src/lib/convocations.mjs` | Compétitions du club et convocations : l'entraîneur crée la compétition, convoque des nageurs (avec leurs épreuves), les familles confirment ou déclinent depuis Mon espace. Agenda perso (avec abonnement iCal) et rappel la veille. |
| `src/lib/creneaux.mjs` | Créneaux des groupes d'inscription : jour, horaires, bassin, entraîneur attitré (un par créneau). Le texte « creneau » du groupe (affiché à l'inscription) est recalculé à partir de ses créneaux. Contient aussi le planning officiel 2026-2027 du club, importable une fois depuis la console. |
| `src/lib/db.mjs` | Ouverture de la base SQLite, tables FFN et comptes, enregistrement des fiches et des compétitions. |
| `src/lib/documentation.ts` | Documentation du site (docs/*.md), intégrée au moment de la construction : page de la console, téléchargement et outil MCP. |
| `src/lib/entrainements.mjs` | Horaires d'entraînement d'un compte (Mon espace → Agenda) : groupes de la saison en cours où ses nageurs sont inscrits (inscription payée ou à payer) ou placés par le club, avec les créneaux tenus dans Console → Groupes & créneaux. |
| `src/lib/entraineurs.mjs` | Fiche d'un entraîneur (nom, groupes, créneaux) reliée au compte qui a l'accès « entraîneur » à la console. L'accès se donne dans Console → Accès ; à sa première visite, l'entraîneur donne son prénom et son nom, ce qui crée sa fiche ou reprend celle qui porte déjà ce nom (avec ses groupes et ses créneaux). |
| `src/lib/etoiles.mjs` | Nageurs de référence de l'équipe de France, pour le comparateur (données publiques de l'extranat FFN). |
| `src/lib/fetes.mjs` | Thèmes festifs du site (Noël, Halloween…) : décor léger pour tout le monde (bandeau, logo, animation discrète). Réglage dans la console : automatique selon le calendrier, un thème choisi (jusqu'à une date), ou aucun. |
| `src/lib/ffn.mjs` | Lecture des pages publiques de l'extranat FFN (ffn.extranat.fr) pour les nageurs du CA Orsay (structure 514). Requêtes espacées, identifiées, une fois par jour au plus par nageur (voir scripts/sync-ffn.mjs). |
| `src/lib/fiches-inscrits.mjs` | Fiche nageur d'un inscrit, vue depuis la console : - déjà au CAO → lien vers sa fiche ; - licence FFN connue mais pas encore en base → lecture précise de son historique FFN (25 et 50 m) et création d'une fiche « hors CAO » : consultable par son adresse pour les analyses, mais absente des listes du club (Cette saison, Anciens, MCP). |
| `src/lib/groupes-saison.mjs` | Groupes d'entraînement par saison : un groupe = une saison, un nom, un entraîneur (un seul), un créneau facultatif, des nageurs. Un nageur est dans un seul groupe par saison (l'ajouter ailleurs le déplace). Saison = année de fin (2027 pour 2026-2027). |
| `src/lib/i18n-messages.ts` | Traduction anglaise des textes venus du code commun (src/lib) : messages d'erreur, statuts, jours, échéances, montants, articles d'exemple. Les modules de src/lib restent en français (console, notifications) ; les pages passent leurs messages par traduireMessage(). Utilisable côté serveur et dans le navigateur (aucune dépendance). |
| `src/lib/i18n.ts` | Traduction FR / EN du site public. Les mêmes pages servent les deux langues : /en/club rend la page /club en anglais (voir src/middleware.ts, qui pose Astro.locals.langue et préfixe les liens internes en /en). Usage dans une page : const t = traducteur(langueDe(Astro)); puis {t("Bonjour", "Hello")}. |
| `src/lib/identite.mjs` | Identité du nageur : son ID FFN (IUF), quel que soit le compte qui l'inscrit et paie. - membre = le profil saisi par le payeur ; seule sa licence le relie à une fiche FFN (jamais le nom) ; - payeur = compte qui inscrit un nageur sans être lié à sa fiche. Le nageur est placé tout de suite dans son groupe, mais le payeur ne reçoit ses messages et convocations qu'une fois confirmé (par le nageur, ou par le club s'il… |
| `src/lib/image-mail.mjs` | Photo du site convertie en JPEG pour les e-mails (le WebP n'est pas lu par toutes les messageries). |
| `src/lib/inscriptions.mjs` | Inscriptions au club, sans Comiti : groupes, membres de la famille, dossier (santé, autorisations), paiement, liste d'attente, console du club. Mode démonstration par défaut (CAO_INSCRIPTIONS=demo) : aucun paiement réel. |
| `src/lib/instagram.mjs` | Fil Instagram du club pour la section « Suivez-nous ! » de l'accueil. Instagram n'autorise pas la lecture d'un compte sans l'accord de son propriétaire : le club relie son compte une fois à un service de flux, puis on renseigne l'une de ces variables d'environnement (service cao-site) : - CAO_INSTAGRAM_FLUX : URL d'un flux JSON (Behold.so, gratuit : https://feeds.behold.so/XXXX). Rendu natif, dans le style du site.… |
| `src/lib/journal-auth.mjs` | Journal de sécurité : connexions réussies et refusées, gardé 6 mois, visible des responsables (Console → Sécurité). Jamais de mot de passe, de code ni d'adresse e-mail saisie : seulement le compte visé s'il existe, l'adresse IP et la nature de l'échec. Une adresse qui accumule les échecs est bloquée 90 jours (voir verifierBlocage) ; un responsable peut la débloquer. |
| `src/lib/liaisons.mjs` | Liaison d'une fiche nageur à un compte (le nageur lui-même ou un parent), avec vérification : depuis « Mon espace », le nageur demande sa fiche et présente un QR code que son entraîneur scanne pour valider. |
| `src/lib/mail-modele.mjs` | Modèle unique des e-mails, aux couleurs du site : tableaux et styles en ligne (seuls compris par toutes les messageries), avec une version texte équivalente. Tout contenu passe par x() : rien n'est inséré tel quel dans le HTML. |
| `src/lib/mail.mjs` | Envoi d'e-mails sans dépendance : client SMTP minimal (TLS direct sur 465, ou STARTTLS sur 587), AUTH PLAIN. Configuration : CAO_SMTP_URL = smtps://utilisateur:motdepasse@smtp.exemple.fr:465 (ou smtp://…:587), CAO_MAIL_FROM = "CAO Natation &lt;no-reply@…>". Développement : CAO_MAIL_FICHIER = chemin d'un fichier où les e-mails sont ajoutés au lieu d'être envoyés. |
| `src/lib/mails.mjs` | Notifications et newsletter par e-mail, pour les comptes dont l'adresse est vérifiée. - Newsletter (résultats, records, nageurs suivis, vie du club, boutique) : seulement si le compte l'a demandée, en résumé le lundi à 18 h ou dès que ça arrive ; - Suivi personnel (inscriptions, commandes, convocations, messages) : actif au départ, désactivable ; - Sécurité du compte : toujours envoyé. Tout passe par une file (table… |
| `src/lib/mcp-console.mjs` | Outils MCP de la console (entraîneurs et responsables), en lecture seule. Accessibles seulement avec une clé « console » créée dans la console (donc derrière le second facteur), envoyée en en-tête, non expirée, et si le compte a toujours son rôle et son second facteur au moment de l'appel. Chaque appel est journalisé (mcp_journal) et visible dans Console → Assistant IA. |
| `src/lib/mcp.mjs` | Serveur MCP du CAO (Model Context Protocol, transport HTTP « streamable », sans état, réponses JSON). Adresse unique /mcp ; chaque compte crée dans Mon espace des clés API (cao_…) envoyées en « Authorization: Bearer ». L'IA peut alors lire les temps FFN du nageur lié au compte, de ses nageurs suivis, et comparer avec d'autres nageurs. Lecture seule : données publiques de l'extranat FFN, fiches masquées exclues (sauf… |
| `src/lib/messagerie.mjs` | Messagerie entraîneurs ↔ nageurs, toujours à deux : l'entraîneur et UN compte. - coach_fils.compte_id NULL : conversation avec le nageur (compte lié à sa fiche), illisible par le compte qui a payé ; - coach_fils.compte_id = X : conversation avec le compte X qui gère son inscription, illisible par le nageur. Les envois de groupe (groupe de la saison ou liste perso) arrivent dans les deux ; les réponses restent… |
| `src/lib/nageur.ts` | Petites aides d'affichage des nageurs (noms FFN : « NOM Prénom »). |
| `src/lib/notifs-actus.mjs` | Annonce d'une actu « Vie du club » (application et e-mail) : une seule fois par actu. |
| `src/lib/notifs-boutique.mjs` | Notifications de la boutique : - « Mes commandes » (personnel) : chaque statut d'une commande, envoyé au compte qui a commandé ; - « Boutique du club » (au choix) : nouvel article, article de retour en stock. |
| `src/lib/notifs-dossier.mjs` | Notifications « Mes inscriptions » : chaque étape du dossier d'inscription, envoyée au compte qui a inscrit (push sur ses appareils abonnés au thème, et toujours visible dans son centre de notifications). |
| `src/lib/notifs-perso.mjs` | Notifications personnelles (thème « suivis ») : pour chaque nageur suivi (★) ou lié au compte d'un abonné, - ses nouveaux records perso (chrono récent plus rapide que tous ses chronos précédents sur l'épreuve et le bassin) ; - les badges nouvellement débloqués sur sa fiche (saisons au CAO, record du CAO, qualifié, comme une star, jackpot, pile poil, le retour). Lancé après la synchro FFN de la nuit. Un nageur vu… |
| `src/lib/notifs-securite.mjs` | Alertes de sécurité du compte : envoyées à tous les appareils abonnés du compte (sans réglage possible) et toujours visibles dans son centre de notifications. |
| `src/lib/notifs.mjs` | Abonnement aux actualités par notifications (Web Push, sans service tiers ni adresse e-mail). Les clés VAPID sont créées au premier besoin et gardées dans la base. |
| `src/lib/objectifs.mjs` | Objectifs personnels : un temps cible sur une épreuve et un bassin, suivi avec les chronos FFN. Fixés par le nageur ou un parent (fiche liée) ; notification quand une compétition fait tomber l'objectif. |
| `src/lib/passkeys.mjs` | Passkeys (WebAuthn) : ajout à un compte, connexion sans mot de passe, ou second facteur après le mot de passe. |
| `src/lib/payeurs.mjs` | Confirmation des payeurs : le nageur s'il a un compte, sinon l'entraîneur de son groupe ; un responsable dans tous les cas. |
| `src/lib/precommandes.mjs` | Précommandes de la boutique : liste et récapitulatif de la console, export CSV (mêmes filtres). |
| `src/lib/rappels.mjs` | Rappels de la page « Préparation physique » : souffle, apnée douce et deux séances de renforcement par semaine. Chaque appareil garde ses propres rappels (jours et heures de Paris), sans compte. L'envoi passe par Web Push, une fois par jour et par rappel. Ils n'entrent pas dans le centre de notifications : un rappel de la veille n'a plus d'intérêt. |
| `src/lib/relais-ffn.mjs` | Relais de l'actualité fédérale : articles de ffnatation.fr (natation, eau libre, fédération) et calendrier des compétitions diffusées en direct sur liveffn.com (tous niveaux, toute la France). Lecture de pages publiques : en cas d'échec on garde la dernière version connue, sinon la section se masque. |
| `src/lib/relais.mjs` | Relais du CAO : équipes (épreuve, phase, place, temps) et relayeurs dans l'ordre, avec le temps de chacun. Lus sur l'extranat : page des résultats du club (liste des relais) puis page de chaque épreuve (composition, temps par relayeur). |
| `src/lib/sso.mjs` | Connexion par Google, Apple, Microsoft et Facebook (OAuth 2.0 / OpenID Connect, flux « code » avec state, PKCE et nonce). Un fournisseur n'apparaît que si ses identifiants sont définis dans l'environnement : CAO_GOOGLE_ID, CAO_GOOGLE_SECRET · CAO_MICROSOFT_ID, CAO_MICROSOFT_SECRET · CAO_FACEBOOK_ID, CAO_FACEBOOK_SECRET CAO_APPLE_ID (Services ID), CAO_APPLE_EQUIPE (Team ID), CAO_APPLE_CLE_ID (Key ID), CAO_APPLE_CLE… |
| `src/lib/tests-niveau.mjs` | Tests de niveau : seul l'entraîneur attitré d'un créneau du groupe valide le niveau d'un inscrit (les responsables peuvent le faire à sa place). Validé → l'inscription passe « à payer » ; orienté → elle change de groupe (test du nouvel entraîneur si le groupe en demande un, sinon à payer) ; refusé → annulée, avec un mot. |
| `src/lib/visuel.mjs` | Visuels de résultats à partager (PNG), aux dimensions d'Instagram. |

## Composants

| Fichier | Rôle |
|---|---|
| `src/components/Abonnement.astro` | Carte d'abonnement aux actualités : notifications push (thèmes au choix) + flux RSS. |
| `src/components/AbonnementMail.astro` | Choix des e-mails du compte : newsletter (sur demande) et suivi personnel. Enregistré par /compte/nageurs (action mail-prefs). |
| `src/components/AppliMobile.astro` | Interface mobile façon application : barre d'onglets en bas + menu en feuille (tuiles), à la place du burger plein écran. |
| `src/components/AuteurReponse.astro` | Pastille de la console : qui a répondu (compte du nageur, d'un parent, ou qui gère l'inscription) |
| `src/components/Bienvenue.astro` | Popup de bienvenue (première visite) + visite guidée pas à pas, passable à tout moment. Relançable depuis le pied de page (bouton [data-guide-ouvrir]) ou avec ?guide=1. |
| `src/components/BoutonsSSO.astro` | Boutons « Continuer avec Google / Apple / Microsoft / Facebook » (seulement les fournisseurs configurés). |
| `src/components/CarteActivite.astro` | Carte d'une activité du club. |
| `src/components/ChoixMannequin.astro` | Choix du mannequin des simulateurs : homme, femme ou enfant. Le choix reste sur l'appareil. Logique : src/scripts/choix-mannequin.ts. |
| `src/components/ChoixTemps.astro` | Choix d'un temps cible sans rien taper : épreuve et bassin en boutons, gros chrono à flèches, curseur et propositions calculées sur le record perso. |
| `src/components/Confirmation.astro` | Fenêtre de confirmation du site, à la place de celle du navigateur. Pour un formulaire ou un bouton : data-confirmer="Question ? Précision." (facultatif : data-confirmer-oui="Texte du bouton"). Depuis un script : await window.caoConfirmer("Question ?", { oui, danger }). |
| `src/components/Eau.astro` | Fond animé : lumière sous l'eau (caustiques) en WebGL, avec repli en dégradé CSS. De temps en temps, un nageur passe en coulée. |
| `src/components/Essentiel.astro` | Version simple d'une nage : quatre points à retenir, trois exercices, puis l'accès à la version complète. |
| `src/components/Etudes.astro` | Études citées en bas des pages /preparation : une ligne par sujet, avec les liens DOI. Le texte placé dans la balise s'affiche en note. |
| `src/components/FicheFFN.astro` | Relier un profil inscrit à sa fiche FFN : proposition du même nom, ou numéro de licence à saisir / corriger |
| `src/components/GlisseEnPlus.astro` | « 0,20 s de glisse en plus, ça rapporte ? » (brasse) : ralentissement après le ciseau selon trois résistances. Calculs : src/scripts/video-brasse.ts. |
| `src/components/Guide.astro` | Moteur de visite guidée pas à pas (site et console) : bulle, projecteur sur l'élément, ouverture du menu sur téléphone. La page fournit la fenêtre d'accueil (dialog [data-guide-accueil]), les illustrations (template[data-illu]) et les étapes. |
| `src/components/Infobulle.astro` | Infobulles soignées pour les badges : remplace l'infobulle native (title) par une bulle stylée, avec jauge de rareté. |
| `src/components/LabelFFN.astro` | Label fédéral FFN obtenu par le club (niveau Bronze). Rendu maison aux couleurs du site, sans reprendre le visuel officiel. |
| `src/components/MesMessages.astro` | Mes échanges avec le club, intégrés à l'onglet « Messages » de Mon espace (?msg=ID ouvre une conversation). |
| `src/components/MesureAxe.astro` | Axe d'entrée des mains (dos, crawl) : écarts mesurés sur une vidéo, convertis en centimètres. Calculs : src/scripts/mesure-axe.ts. |
| `src/components/MonAgenda.astro` | Mon espace → Agenda : horaires d'entraînement des groupes de la saison, convocations aux compétitions (réponse présent/absent), qualifications FFN, abonnement iCal. |
| `src/components/NavNages.astro` | Passage d'une page à l'autre, en haut des pages /nages : les quatre nages, les coulées, les virages et les règles. |
| `src/components/NavPrepa.astro` | Passage d'une page à l'autre, en haut des pages /preparation : renforcement, souffle, apnée, rappels et course. |
| `src/components/Niveau.astro` | Choix entre la version simple (par défaut) et la version complète des pages /nages. Le contenu avancé porte la classe « expert ». Logique : src/scripts/niveau.ts. |
| `src/components/Objectifs.astro` | Fiche nageur : objectifs avec jauge, visibles par tous. Réservés aux comptes liés (gere) : fixer, retirer, convocations, objectifs restés privés. |
| `src/components/OngletsBoutique.astro` | Onglets de la console boutique : commandes & stock / tableau de bord des ventes |
| `src/components/Optimum.astro` | Bouton du réglage de référence des simulateurs /nages, phrase de résultat et méthode de calcul. Logique : src/scripts/optimum.ts. |
| `src/components/Partage.astro` | Partage d'un résultat : réseaux, lien, et visuel (téléchargeable ou partagé directement depuis un téléphone). |
| `src/components/Progression.astro` | Progression d'un nageur depuis son tout premier chrono FFN : une courbe par épreuve et bassin, au choix, sur 1 an, 5 ans ou depuis le début. Points = toutes les courses ; ligne = record personnel à date. |
| `src/components/Rappels.astro` | Rappels de préparation physique : souffle, apnée douce et deux séances différentes par semaine, au bon moment de la journée. Calculs et envoi : src/scripts/rappels.ts. |
| `src/components/RelaisBras.astro` | Relais entre les bras (dos, crawl) : délai entre deux appuis lu sur une vidéo. Calculs : src/scripts/relais.ts. |
| `src/components/SeuilCadence.astro` | Section « Accélérer les bras suffit-il ? » : deux essais cadence × distance par cycle. Calculs : src/scripts/cadence.ts. |
| `src/components/TestBassin.astro` | Test à faire au bassin : trois variantes, neuf essais, médianes et verdict, version imprimable. Calculs : src/scripts/test-bassin.ts. |
| `src/components/Tete.astro` | En-tête de page : surtitre, titre et introduction. |
| `src/components/Validation.astro` | Champ manquant ou mal rempli : message du site à côté du champ, à la place de la bulle du navigateur. Rien à ajouter aux formulaires. Facultatif sur un champ : data-erreur="Message précis" (sinon le title est utilisé pour un format imposé). |
| `src/components/VideoBrasse.astro` | Section « Ta vidéo » de la brasse : trois instants à vérifier, délai entre pieds joints et mains, ouverture des mains. Calculs : src/scripts/video-brasse.ts. |
| `src/components/VisiteConsole.astro` | Visite guidée de la console, selon le rôle : proposée à la première visite, relançable depuis le menu (bouton [data-guide-ouvrir]) ou avec ?guide=1. |
| `src/components/VisuelProduit.astro` | Illustrations vectorielles des articles d'exemple (ou photo envoyée par le club). |

## Gabarits

| Fichier | Rôle |
|---|---|
| `src/layouts/Base.astro` | Gabarit commun du site : en-tête, menus, pied de page, thème, métadonnées. |
| `src/layouts/Console.astro` | Console du club : menu latéral (sections selon le rôle, pastilles « à traiter »), contenu de la page à droite. |
| `src/layouts/Legal.astro` | Gabarit des pages légales. |

## Contenus

| Fichier | Rôle |
|---|---|
| `src/data/club.ts` | Contenus repris du site actuel www.cao-natation.com (décembre 2026). |
| `src/data/communes-idf.json` | Communes d'Île-de-France, pour situer les compétitions. |
| `src/data/vacances.ts` | Vacances scolaires et date du jour à Paris. |

## Scripts du navigateur

| Fichier | Rôle |
|---|---|
| `src/scripts/apnee.ts` | Page « Apnée douce » : minuteur de blocages courts, plafonné selon l'âge. L'âge et la case « quelqu'un est à côté de moi » sont obligatoires. |
| `src/scripts/brasse.ts` | Simulateurs de la page « La brasse » : nageur articulé (profil, dessus et derrière), vitesse dans le cycle, durée de glisse à puissance égale, coulée. Repères : x vers l'avant, y vers l'extérieur, z vers le haut, en mètres, bassin à l'origine. Le geste est dessiné à partir de positions clés. Modèle pédagogique : m·dv/dt = bras + jambes − K(t)·v², où K(t) suit la surface vue de face (buste relevé, cuisses, bras… |
| `src/scripts/cadence.ts` | Seuil de cadence (papillon, dos, crawl, brasse) : quelle distance par cycle garder pour aller plus vite en tournant plus vite. |
| `src/scripts/choix-mannequin.ts` | Boutons « Homme, Femme, Enfant » : change le mannequin de toutes les toiles de la page et garde le choix sur l'appareil. |
| `src/scripts/corps.ts` | Silhouette de profil commune aux simulateurs de coulée et de virage : articulations en mètres, dessin du plus loin au plus proche. |
| `src/scripts/coulees.ts` | Simulateur de la page « Les coulées » : de la poussée au mur (ou de l'entrée dans l'eau) jusqu'aux 15 m, dans les quatre nages. Modèle : M·dv/dt = −K·v² en glisse ; K dépend de la profondeur (Tor et al.) et de la position. Ondulations : 2,5·(Kréf·vk² − K·v²), vk baissant de 1,5 % par ondulation : l'ondulation devient alors utile sous 1,29 × vk, soit environ 2,1 m/s pour vk = 1,60 m/s, des nageurs nationaux (Lyttle… |
| `src/scripts/courbe.ts` | Petit traceur de courbes de chronos en SVG (plus haut = plus rapide), partagé par la progression et le comparateur. |
| `src/scripts/crawl.ts` | Simulateurs de la page « Le crawl » : nageur articulé (profil et face), vitesse dans le cycle, résistance de l'eau, course fréquence × amplitude. Repères : x vers l'avant, y vers le haut, en mètres, épaule à l'origine. Un cycle = un coup de bras droit + un coup de bras gauche. Modèle pédagogique : gestes dessinés à partir de positions clés, vitesse calculée par m·dv/dt = propulsion − K·v². |
| `src/scripts/dos.ts` | Simulateurs de la page « Le dos » : nageur articulé (profil, dessus, face), relais entre les bras, perte de vitesse entre deux appuis. Repères : x vers l'avant, y sur le côté, z vers le haut, en mètres ; surface de l'eau à z = 0. Un cycle = deux mouvements de bras. Durées de référence (cycle de 1,80 s) : entrée 0, début de traction 0,30, fin de poussée 1,00, sortie 1,20, bras à la verticale 1,50. L'autre bras a un… |
| `src/scripts/exos.ts` | Exercices à sec : postures de chaque exercice, défauts à éviter et dessin du mannequin, de profil ou de face. Utilisé par preparation.ts et seance.ts. |
| `src/scripts/mannequin.ts` | Mannequin commun aux simulateurs /nages : membres galbés, mains, pieds, buste, tête de profil ou de face, avec volume et contour. Tout est en mètres, y vers le haut. « sens » : +1 ventre vers le fond (nageur vers la droite), -1 sur le dos, valeurs intermédiaires quand le corps vrille. Le jaune est réservé à ce qui propulse : le bonnet est celui du club, en silicone noir avec le logo argenté. |
| `src/scripts/mesure-axe.ts` | Axe d'entrée des mains, lu sur une vidéo du dessus (dos, crawl). |
| `src/scripts/minuteur.ts` | Minuteur de respiration : un cercle qui grandit et rétrécit, un bouton et des messages lus à voix haute. Utilisé par souffle.ts et apnee.ts ; aucun temps n'est enregistré. |
| `src/scripts/nage.ts` | Outils communs aux simulateurs de nage (crawl et brasse) : textes FR / EN, toiles, interpolation des gestes, dessin du corps et de l'eau, boutons à choix. |
| `src/scripts/nageur-eau.ts` | Nageur en ondulation du fond d'eau (Eau.astro) : le mannequin des pages /nages, dessiné sur une petite toile que l'eau animée utilise comme texture. |
| `src/scripts/niveau.ts` | Version simple ou complète des pages /nages. Le choix reste sur l'appareil ; un lien direct vers une partie avancée ouvre la version complète. |
| `src/scripts/optimum.ts` | Réglage de référence des simulateurs : cherche les réglages les plus efficaces, les pose, donne la plage que le modèle ne départage pas et dit ce que coûte un autre réglage. Limite des nages à bras complets : pendant la poussée, la main ne peut reculer par rapport au corps que d'une longueur donnée par le bras. Elle recule de la vitesse du corps, plus une part du dérapage dans l'eau. |
| `src/scripts/papillon.ts` | Simulateurs de la page « Le papillon » : nageur articulé (profil et dessus), deux battements par cycle, variations de vitesse, repères vidéo. Repères : x vers l'avant, y vers l'extérieur, z vers le haut, en mètres ; surface de l'eau à z = 0. Le geste est dessiné à partir de positions clés. Durées de référence (cycle de 1,50 s) : entrée 0, appui 0,30, traction 0,45, poussée 0,75, sortie 1,10. Battements vers le bas :… |
| `src/scripts/passkey.ts` | Passkeys côté navigateur : dialogue avec /api/passkey. |
| `src/scripts/preparation.ts` | Page « Préparation physique » : choix et démonstration des exercices, avec le geste juste ou l'erreur à éviter. |
| `src/scripts/profil.ts` | Profil de préparation physique (âge, but, matériel, temps), gardé sur l'appareil et partagé entre les pages renforcement et rappels ; noms des séances A et B de chaque but. |
| `src/scripts/rappels.ts` | Rappels de préparation physique : place les exercices dans la semaine selon les jours de piscine et l'heure du coucher, puis abonne l'appareil ou crée un fichier d'agenda. |
| `src/scripts/regles.ts` | Quiz de la page « Les règles de course » : une réponse par situation, la règle s'affiche, puis le score. |
| `src/scripts/relais.ts` | Relais entre les deux bras, lu sur une vidéo de profil (dos, crawl). |
| `src/scripts/seance.ts` | Séances de la page « Préparation physique » : trois séances prêtes ou sur mesure, chrono qui enchaîne efforts et repos, carnet gardé sur l'appareil. |
| `src/scripts/souffle.ts` | Page « Souffle » : deux exercices de respiration sans blocage. |
| `src/scripts/test-bassin.ts` | Test à trois variantes au bassin (brasse, papillon) : neuf passages, médianes, verdict. La saisie reste sur l'appareil. |
| `src/scripts/video-brasse.ts` | Page « La brasse » : délai entre pieds joints et ouverture des mains, écart des mains lu sur une photo, et gain de 0,20 s de glisse en plus. |
| `src/scripts/virages.ts` | Simulateur de la page « Les virages » : culbute de crawl, culbute de dos, virages à deux mains de papillon et de brasse, de profil. Le mur est à x = 0, le nageur arrive de la gauche. Angles en degrés, 0 vers le mur, 90 vers le haut. Pendant l'appui, les pieds restent fixés au mur. Les gestes sont des positions clés dessinées à la main, pas des mesures. |

## Middleware

| Fichier | Rôle |
|---|---|
| `src/middleware.ts` | Contrôles appliqués à chaque requête : adresses bloquées, limite des fiches nageurs, accès à la console, langue, cache. |

## Scripts du serveur

| Fichier | Rôle |
|---|---|
| `scripts/captures-faq.cjs` | Images d'exemple de la FAQ (public/faq/*.webp) : captures du site avec un compte, des nageurs et des commandes FICTIFS, sur une base jetable. À relancer après un changement d'interface : pnpm build && node scripts/captures-faq.cjs /chemin/vers/chrome |
| `scripts/configurer-mail.mjs` | Branche l'envoi d'e-mails du site : demande la boîte et son mot de passe (jamais affiché), envoie un e-mail d'essai, et seulement s'il part, enregistre dans /etc/cao/sso.env puis relance le site. Usage : sudo /opt/node-24/bin/node scripts/configurer-mail.mjs |
| `scripts/deployer.sh` | Construit, teste et met en ligne. Au moindre échec, rien n'est publié. |
| `scripts/generer-doc.mjs` | Génère docs/reference-technique.md depuis le code : fichiers, pages, tables, variables, outils MCP, dépendances. S'arrête en erreur si une brique n'est pas décrite ou si un lien de la documentation est cassé (lancé par deployer.sh). Description d'un fichier : son commentaire d'en-tête, sinon la liste DESC ci-dessous. |
| `scripts/mise-a-jour.html` | Page d'attente servie par nginx quand le site est arrêté, le temps d'une mise en ligne. Elle se recharge seule. |
| `scripts/relire-classements.mjs` | Rattrapage du Classement National des Clubs, saison par saison depuis 2010-2011 (5 s entre deux requêtes, relançable). |
| `scripts/relire-competitions.mjs` | Relit les résultats du club pour toutes les compétitions connues (rattrapage : records personnels, bassin). 2,5 s entre deux requêtes. |
| `scripts/relire-relais.mjs` | Rattrapage pour les compétitions déjà connues (les plus récentes d'abord), 2,5 s entre deux requêtes, relançable : relais (composition, temps de chaque relayeur) et disqualifications / forfaits / abandons. |
| `scripts/sync-ffn.mjs` | Mise à jour quotidienne depuis l'extranat FFN (timer systemd cao-ffn), pour le CA Orsay (structure 514) : 1. annuaire qualificatif du club (saison en cours et précédente) : premiers nageurs connus ; 2. de proche en proche : historique complet de chaque nageur (toutes ses courses, tous clubs) puis résultats du club à chaque compétition qu'il a disputée sous les couleurs du CAO, ce qui fait découvrir les autres… |
| `scripts/test-acces.mjs` | Tests d'accès : base neuve et temporaire, comptes fictifs, vrai serveur construit (pnpm build d'abord). Vérifie qui voit et modifie quoi : visiteur, deux familles, deux entraîneurs, responsable, rôles sans second facteur, clés MCP. Usage : node scripts/test-acces.mjs (code de sortie 1 au moindre échec) |
| `scripts/test-anglais.mjs` | Contrôle de la version anglaise : ouvre chaque page publique et privée sous /en (visiteur, membre et parent fictifs, base jetable) et relève les textes restés en français. Un contenu écrit par le club ou la FFN, volontairement en français, porte lang="fr". Usage : pnpm build && node scripts/test-anglais.mjs [début d'adresse]. Dernière ligne : JSON, lue par test-acces.mjs. |
| `scripts/test-mails.mjs` | Contrôles des e-mails (newsletter, notifications, désabonnement), sur une base neuve et sans rien envoyer. Lancé par test-acces.mjs. |

## Tables de la base

| Table | Contenu | Créée dans |
|---|---|---|
| `abonnements` | Appareils abonnés aux notifications et thèmes choisis | `src/lib/notifs.mjs` |
| `acces_console` | Rôles donnés dans la console | `src/lib/auth.mjs` |
| `actus_club` | Actualités « Vie du club » | `src/lib/actus-club.mjs` |
| `badges_notifies` | Badges déjà annoncés | `src/lib/notifs-perso.mjs` |
| `chronos` | Historique complet des temps FFN | `src/lib/db.mjs` |
| `classements_club` | Rang du club par saison et par niveau | `src/lib/classements.mjs` |
| `coach_fils` | Conversations entraîneur et compte | `src/lib/messagerie.mjs` |
| `coach_fils_v2` | Table de passage, utilisée une fois pour séparer les anciennes conversations | `src/lib/messagerie.mjs` |
| `coach_msgs` | Messages de ces conversations | `src/lib/messagerie.mjs` |
| `codes_secours` | Empreintes des codes de secours | `src/lib/auth.mjs` |
| `commandes` | Commandes de la boutique | `src/lib/boutique.mjs` |
| `competitions` | Compétitions FFN connues | `src/lib/db.mjs` |
| `compets_club` | Compétitions créées par les entraîneurs | `src/lib/convocations.mjs` |
| `comptes` | Comptes du site et préférences | `src/lib/db.mjs` |
| `convocations` | Nageurs convoqués et réponses | `src/lib/convocations.mjs` |
| `courses` | Courses du club à chaque compétition | `src/lib/db.mjs` |
| `creneaux` | Horaires des groupes d'inscription | `src/lib/creneaux.mjs` |
| `demandes_retrait` | Demandes de masquage d'une fiche | `src/lib/liaisons.mjs` |
| `encadrements` | Ancien lien entre entraîneurs et groupes | `src/lib/db.mjs` |
| `entraineurs` | Fiches des entraîneurs | `src/lib/db.mjs` |
| `essais` | Compteurs qui limitent les essais | `src/lib/auth.mjs` |
| `etapes` | Connexions en attente du second facteur | `src/lib/auth.mjs` |
| `groupes` | Groupes proposés à l'inscription | `src/lib/inscriptions.mjs` |
| `groupes_saison` | Groupes d'entraînement d'une saison | `src/lib/groupes-saison.mjs` |
| `groupes_saison_membres` | Nageurs de ces groupes | `src/lib/groupes-saison.mjs` |
| `identites` | Comptes Google, Apple, Microsoft ou Facebook reliés | `src/lib/auth.mjs` |
| `incidents` | Disqualifications, forfaits et abandons | `src/lib/db.mjs` |
| `incidents_lus` | Compétitions dont les incidents ont été lus | `src/lib/db.mjs` |
| `inscriptions` | Dossiers d'inscription | `src/lib/inscriptions.mjs` |
| `ip_bloquees` | Adresses IP bloquées | `src/lib/journal-auth.mjs` |
| `journal_auth` | Journal de sécurité | `src/lib/journal-auth.mjs` |
| `liaisons` | Lien vérifié entre un compte et une fiche | `src/lib/liaisons.mjs` |
| `liaisons_preapprouvees` | Liens importés par CSV, en attente du compte | `src/lib/liaisons.mjs` |
| `lignes_commande` | Articles d'une commande | `src/lib/boutique.mjs` |
| `listes_diffusion` | Listes personnelles d'un entraîneur | `src/lib/messagerie.mjs` |
| `listes_diffusion_membres` | Nageurs de ces listes | `src/lib/messagerie.mjs` |
| `mails` | File d'envoi et trace des e-mails | `src/lib/mails.mjs` |
| `mcp_jetons` | Empreintes des clés d'assistant IA | `src/lib/mcp.mjs` |
| `mcp_journal` | Appels d'IA aux outils de la console | `src/lib/mcp-console.mjs` |
| `membres` | Personnes inscrites par un compte | `src/lib/inscriptions.mjs` |
| `messages_contact` | Messages du formulaire de contact | `src/lib/contact.mjs` |
| `mouvements_stock` | Historique du stock | `src/lib/boutique.mjs` |
| `nageurs` | Fiches FFN | `src/lib/db.mjs` |
| `notifications` | Notifications envoyées ou affichées | `src/lib/notifs.mjs` |
| `objectifs` | Temps visés | `src/lib/objectifs.mjs` |
| `paniers` | Panier enregistré d'un compte | `src/pages/api/panier.ts` |
| `passkeys` | Clés publiques des passkeys | `src/lib/auth.mjs` |
| `payeurs` | Comptes qui ont inscrit un nageur, à confirmer | `src/lib/identite.mjs` |
| `perfs` | Meilleures performances FFN | `src/lib/db.mjs` |
| `produits` | Articles de la boutique | `src/lib/boutique.mjs` |
| `profils` | Compléments publics d'une fiche : photo, bio, liens | `src/lib/liaisons.mjs` |
| `progres` | Records personnels battus | `src/lib/db.mjs` |
| `qualifs` | Qualifications publiées par la FFN | `src/lib/db.mjs` |
| `rappels` | Rappels d'exercices choisis par un appareil : adresse de notification, jours et heures | `src/lib/rappels.mjs` |
| `records_notifies` | Records du club déjà annoncés | `src/lib/notifs.mjs` |
| `reglages` | Réglages du site et marqueurs internes | `src/lib/actus-club.mjs` |
| `relais` | Relais du club | `src/lib/relais.mjs` |
| `relais_lus` | Compétitions dont les relais ont été lus | `src/lib/relais.mjs` |
| `relais_membres` | Nageurs et temps d'un relais | `src/lib/relais.mjs` |
| `reponses_contact` | Réponses aux messages de contact | `src/lib/contact.mjs` |
| `sessions` | Appareils connectés (empreinte du jeton) | `src/lib/db.mjs` |
| `stocks` | Stock physique par taille ou couleur | `src/lib/boutique.mjs` |
| `suivis` | Nageurs suivis par un compte | `src/lib/db.mjs` |
| `synchros` | Journal des synchronisations FFN | `src/lib/db.mjs` |

## Variables d'environnement

Les valeurs ne figurent jamais ici.

| Variable | Rôle |
|---|---|
| `CAO_ADMINS` | Adresses des responsables fixés sur le serveur |
| `CAO_APPLE_CLE` | Secret : clé Apple .p8 |
| `CAO_APPLE_CLE_ID` | Connexion Apple (Key ID) |
| `CAO_APPLE_EQUIPE` | Connexion Apple (Team ID) |
| `CAO_APPLE_ID` | Connexion Apple (Services ID) |
| `CAO_CLE_MFA` | Secret : chiffre les applications de codes et les codes de secours |
| `CAO_DB` | Chemin de la base |
| `CAO_ENV_FICHIER` | Fichier modifié par configurer-mail.mjs |
| `CAO_FACEBOOK_ID` | Connexion Facebook |
| `CAO_FACEBOOK_SECRET` | Secret : connexion Facebook |
| `CAO_GOOGLE_ID` | Connexion Google |
| `CAO_GOOGLE_SECRET` | Secret : connexion Google |
| `CAO_INSCRIPTIONS` | Paiement : demo (par défaut) ou reel |
| `CAO_INSTAGRAM_FLUX` | Flux Instagram de l'accueil |
| `CAO_INSTAGRAM_WIDGET` | Widget Instagram de l'accueil |
| `CAO_MAIL_FICHIER` | Développement et tests : écrit les e-mails dans un fichier |
| `CAO_MAIL_FROM` | Expéditeur des e-mails |
| `CAO_MAX_COMPETS` | Compétitions lues par passage |
| `CAO_MAX_REQUETES` | Requêtes FFN par nuit (600) |
| `CAO_MICROSOFT_ID` | Connexion Microsoft |
| `CAO_MICROSOFT_SECRET` | Secret : connexion Microsoft |
| `CAO_PAUSE_MS` | Pause entre deux requêtes FFN |
| `CAO_SMTP_URL` | Secret : boîte d'envoi des e-mails |
| `CAO_URL` | Adresse publique du site |

## Outils MCP

| Outil | Accès | Rôle |
|---|---|---|
| `faq_club` | Tous | Questions fréquentes du CAO Natation (CA Orsay) : inscriptions, paiement, certificat médical, tests de niveau, activités et âges, contact et permanence, fonctionnement du site. Sans recherche : toutes les questions. |
| `infos_club` | Tous | Infos pratiques du CAO Natation : contact, permanence, calendrier de la saison (inscriptions, tests, reprise) et liste des activités avec leur public. |
| `mon_profil` | Tous | Profil de l'utilisateur connecté : sa fiche nageur liée (si elle existe) et les nageurs qu'il suit sur le site du CAO Natation (CA Orsay). |
| `chercher_nageur` | Tous | Cherche un nageur par son nom parmi les nageurs du CAO (actuels et anciens) et les nageurs de référence. Renvoie l'IUF à utiliser dans les autres outils. |
| `meilleurs_temps` | Tous | Records personnels (meilleur temps par épreuve et bassin) d'un nageur, avec date, lieu, âge et points FFN. |
| `historique_courses` | Tous | Courses d'un nageur (compétitions FFN), filtrables par épreuve, bassin et date. Indique les records personnels battus. |
| `relais` | Tous | Relais FFN d'un nageur avec le CAO : épreuve, compétition, place, temps de l'équipe, ordre et temps de chaque relayeur (temps de passage officiels ; départ lancé à partir du 2e relayeur). |
| `progression` | Tous | Progression d'un nageur sur une épreuve : meilleur temps de chaque saison (septembre à août) et écart avec la saison précédente. |
| `comparer_nageurs` | Tous | Compare les meilleurs temps de deux nageurs épreuve par épreuve (écart en secondes). Option : à âge égal (temps réalisés jusqu'à un âge donné). |
| `records_du_club` | Tous | Records du CAO (CA Orsay Natation) par épreuve, absolus ou pour un âge donné. |
| `console_resume` | Console | Console du club : ce qui attend une action (fiches à valider, tests de niveau, messages non lus, compétitions à venir ; pour un responsable aussi inscriptions, messages de contact, commandes boutique). |
| `mes_groupes` | Console | Groupes d'entraînement de la saison avec leurs nageurs (nom, année, IUF). Entraîneur : ses groupes ; responsable : tous, filtrables par nom de groupe. |
| `progres_recents` | Console | Records personnels battus récemment par les nageurs (entraîneur : ses groupes ; responsable : tout le club), avec le gain. |
| `tests_de_niveau` | Console | Candidats en attente d'un test de niveau (entraîneur : ses groupes ; responsable : tous). |
| `competitions_club` | Console | Compétitions organisées par le club (convocations) : à venir avec les réponses, ou le détail d'une compétition (nageurs convoqués, présent/absent/en attente, épreuves, commentaires). |
| `ma_messagerie` | Console | Messagerie entraîneur ↔ familles : mes conversations (non lus en premier), ou les messages d'une conversation avec un nageur (IUF). Lecture seule : ne marque rien comme lu. |
| `fiches_a_valider` | Console | Demandes de liaison compte ↔ fiche nageur en attente de validation (nageur lui-même ou parent). |
| `inscriptions_club` | Responsable | Inscriptions d'une saison : résumé par statut et liste filtrable (statut, groupe, nom). Sans coordonnées d'urgence. |
| `remplissage_groupes` | Responsable | Remplissage des groupes d'inscription : places, inscrits (à payer, payés, test), liste d'attente, tarif. |
| `messages_contact` | Responsable | Messages reçus par le formulaire de contact : non traités (par défaut) ou tous, ou un échange complet par son id. |
| `boutique_commandes` | Responsable | Commandes de la boutique : liste filtrable par statut, ou détail d'une commande par sa référence (articles, paiement, remise, mouvements de stock liés). |
| `boutique_stock` | Responsable | Stock de la boutique par article et taille (en main, réservé, disponible) et derniers mouvements de stock avec leur auteur (filtrables par article ou personne). |
| `acces_console` | Responsable | Qui a accès à la console (responsables, entraîneurs) et si chacun a activé son second facteur. |
| `documentation_site` | Responsable | Documentation du site : fonctionnement, administration, architecture, données, sécurité, exploitation, limites. Sans argument : liste des pages ; page : texte complet ; recherche : passages qui contiennent ces mots. |

## Dépendances

| Paquet | Version |
|---|---|
| `@astrojs/node` | ^11.2.2 |
| `@fontsource-variable/bricolage-grotesque` | ^5.3.2 |
| `@fontsource-variable/inter` | ^5.3.2 |
| `@fontsource-variable/jetbrains-mono` | ^5.3.1 |
| `@fontsource/barlow-condensed` | ^5.3.1 |
| `@simplewebauthn/browser` | ^14.2.0 |
| `@simplewebauthn/server` | ^14.2.1 |
| `astro` | ^7.5.3 |
| `qrcode` | ^1.5.4 |
| `sharp` | ^0.35.6 |
| `web-push` | ^3.6.7 |
