/** Contenus repris du site actuel www.cao-natation.com (décembre 2026). */

export const CLUB = {
  nom: "CA Orsay Natation",
  court: "CAO Natation",
  email: "contact@cao-natation.com",
  comiti: "https://cao.comiti-sport.fr/activites/school",
  siteOfficiel: "https://www.cao-natation.com",
  reseaux: [
    { nom: "Instagram", url: "https://www.instagram.com/caorsaynatation/" },
    { nom: "TikTok", url: "https://www.tiktok.com/@caorsaynatation" },
    { nom: "Facebook", url: "https://www.facebook.com/caonatation.orsay" },
    { nom: "LinkedIn", url: "https://www.linkedin.com/company/club-athl%C3%A9tique-d-orsay-natation/" },
    { nom: "X", url: "https://twitter.com/CAONatation" },
  ],
  chiffres: [
    { valeur: "1968", libelle: "création de la section natation" },
    { valeur: "800+", libelle: "adhérents chaque saison" },
    { valeur: "10", libelle: "entraîneurs diplômés" },
    { valeur: "4", libelle: "disciplines, de 3 à 80 ans" },
  ],
  permanence: "Lundi et vendredi, 18 h – 20 h (hors vacances scolaires)",
  permanenceLieu: "Local du CAO, 1er étage de la piscine d'Orsay, bureau de la section natation",
  permanenceEn: "Monday and Friday, 6 – 8 pm (except school holidays)",
  permanenceLieuEn: "CAO office, 1st floor of the Orsay swimming pool, swimming section office",
};

export type Activite = {
  slug: string;
  nom: string;
  accroche: string;
  public: string;
  ages: ("tout-petits" | "enfants" | "ados" | "adultes")[];
  envies: ("decouvrir" | "apprendre" | "progresser" | "competition" | "forme" | "equipe")[];
  couleur: string;
  emoji: string;
  infos: string[];
  texte: string[];
  test?: boolean;
};

export const ACTIVITES: Activite[] = [
  {
    slug: "jardin-aquatique",
    nom: "Jardin aquatique",
    accroche: "Les premiers plongeons, en jouant.",
    public: "De la petite section au CE1",
    ages: ["tout-petits"],
    envies: ["decouvrir"],
    couleur: "var(--c-soleil)",
    emoji: "🐣",
    infos: ["Séances de 30 min (petits) ou 45 min (grands)", "Bassin d'apprentissage", "Groupes de 15 enfants avec un éducateur"],
    texte: [
      "Avant 6 ans, pas de nages codifiées : les séances sont exclusivement ludiques. Les enfants découvrent la flottabilité, prennent confiance, puis gagnent en autonomie (immersion, respiration, déplacements).",
      "Trois cycles pour arriver à une vraie aisance dans l'eau, qui facilitera ensuite l'apprentissage de la natation. Les groupes sont faits par année de naissance.",
    ],
  },
  {
    slug: "ecole-de-natation",
    nom: "École de natation",
    accroche: "Apprendre les 4 nages, en sécurité.",
    public: "Enfants, après le jardin aquatique",
    ages: ["enfants"],
    envies: ["apprendre", "progresser"],
    couleur: "var(--c-lagon)",
    emoji: "🟡",
    infos: ["Groupes Initiation Jaune 1 et 2", "Groupe Pré-compétition", "1 à 2 séances par semaine"],
    texte: [
      "L'école suit le cahier des charges de l'École de Natation Française en trois étapes : le Savoir-Nager en Sécurité, le Pass'sports de l'eau, puis le Pass'compétition.",
      "Les séances mêlent exercices ludiques et techniques, encadrées par des éducateurs sportifs. Objectif des bonnets jaunes : réussir le Savoir-Nager en Sécurité.",
    ],
    test: true,
  },
  {
    slug: "natation-course",
    nom: "Natation course",
    accroche: "Le chrono, l'équipe, les compétitions FFN.",
    public: "Nageurs de 8 ans et plus",
    ages: ["enfants", "ados", "adultes"],
    envies: ["competition", "progresser"],
    couleur: "var(--c-ocean)",
    emoji: "🏁",
    infos: ["Pré-avenir & Avenir, Benjamin, Junior/Senior, Master", "Stages et compétitions", "Triathlètes bienvenus (niveau requis)"],
    texte: [
      "Pour les nageurs qui veulent se mesurer aux compétitions de la Fédération Française de Natation, à tous les niveaux.",
      "L'entrée dans un groupe compétition est décidée par les entraîneurs : assiduité, régularité, investissement et objectifs sportifs.",
    ],
    test: true,
  },
  {
    slug: "natation-artistique",
    nom: "Natation artistique",
    accroche: "Danse, propulsion, ballets : l'eau comme scène.",
    public: "Enfants passés par l'ENF ou l'Initiation",
    ages: ["enfants", "ados", "adultes"],
    envies: ["apprendre", "progresser", "competition"],
    couleur: "var(--c-corail)",
    emoji: "✨",
    infos: ["7 niveaux, de Loisir à Juniors/Séniors", "Grand bassin", "Épreuves FFN : danse, propulsion, technique, ballet"],
    texte: [
      "Dans les groupes Loisir et Poussines, on découvre les bases de la natation artistique tout en devenant parfaitement à l'aise dans l'eau.",
      "Les groupes Avenirs et Juniors/Séniors accueillent celles et ceux qui ont déjà une ou plusieurs saisons de pratique.",
    ],
    test: true,
  },
  {
    slug: "natation-loisir",
    nom: "Natation loisir",
    accroche: "Nager en groupe, à son rythme, dans la bonne humeur.",
    public: "Jeunes (2 à 3 nages) et adultes dès 18 ans",
    ages: ["enfants", "ados", "adultes"],
    envies: ["progresser", "forme"],
    couleur: "var(--c-lagon)",
    emoji: "🌊",
    infos: ["Adultes : savoir nager 50 m, deux nages", "Grand bassin 25 m ou 50 m", "Jeunes : 1 séance par semaine"],
    texte: [
      "Pour se maintenir en forme ou se perfectionner sur les 4 nages, avec un éducateur qui adapte la séance au niveau de chacun.",
      "Côté jeunes, les groupes Avenir et Jeune Loisir misent sur la polyvalence, en bassin de 25 m ou de 50 m.",
    ],
  },
  {
    slug: "adultes-debutants",
    nom: "Adultes débutants",
    accroche: "Il n'est jamais trop tard pour apprendre.",
    public: "Adultes qui ne savent pas nager, aquaphobes",
    ages: ["adultes"],
    envies: ["apprendre", "decouvrir"],
    couleur: "var(--c-soleil)",
    emoji: "🤝",
    infos: ["Le mardi, 18 h 30 – 19 h 15", "Groupes de 10 personnes", "Ambiance bienveillante"],
    texte: ["Un cours collectif pour apprendre à nager à l'âge adulte, en petit groupe, sans jugement et à son rythme."],
  },
  {
    slug: "aquaform",
    nom: "Aquaform",
    accroche: "Le sport dans l'eau, sans savoir nager vite.",
    public: "Adultes",
    ages: ["adultes"],
    envies: ["forme"],
    couleur: "var(--c-corail)",
    emoji: "💪",
    infos: ["Aquatonic : ludique et sportif", "Aqua-training : circuit de 3 à 4 postes", "Vélo, élastiques, haltères, frites"],
    texte: [
      "Aquatonic : remise en forme, raffermissement, endurance et coordination, en déplacement ou sur place.",
      "Aqua-training : une activité hyper complète en circuit, pour une bonne forme physique et le cœur qui travaille.",
    ],
  },
  {
    slug: "water-polo",
    nom: "Water-polo",
    accroche: "Le sport d'équipe le plus intense de la piscine.",
    public: "Adultes dès 18 ans, tous horizons",
    ages: ["adultes"],
    envies: ["equipe", "competition"],
    couleur: "var(--c-ocean)",
    emoji: "🤽",
    infos: ["Mardi et samedi", "Entraînements et matchs", "Au club depuis plus de 30 ans"],
    texte: [
      "Anciens nageurs, débutants qui reviennent à la piscine, joueurs confirmés : un groupe enthousiaste qui veut faire connaître le water-polo, dans la bonne humeur et avec l'envie de progresser.",
      "Piscine intérieure ou extérieure selon les séances, avec parfois des déplacements en covoiturage.",
    ],
  },
];

export const AGES = [
  { id: "tout-petits", libelle: "3 – 6 ans" },
  { id: "enfants", libelle: "6 – 11 ans" },
  { id: "ados", libelle: "12 – 17 ans" },
  { id: "adultes", libelle: "Adulte" },
] as const;

export const ENVIES = [
  { id: "decouvrir", libelle: "Découvrir l'eau" },
  { id: "apprendre", libelle: "Apprendre à nager" },
  { id: "progresser", libelle: "Progresser" },
  { id: "competition", libelle: "La compétition" },
  { id: "forme", libelle: "Garder la forme" },
  { id: "equipe", libelle: "Un sport d'équipe" },
] as const;

export const CALENDRIER = [
  { date: "Lundi 6 juillet", titre: "Ouverture des réinscriptions", texte: "Pour les adhérents de la saison précédente, en tenant compte des réaffectations." },
  { date: "Lundi 3 août", titre: "Nouvelles inscriptions", texte: "Ouvertes à tous, sur ce site, dans la limite des places." },
  { date: "Début septembre", titre: "Tests de niveau", texte: "Obligatoires pour l'Initiation, la Pré-compétition, la compétition et la natation artistique." },
  { date: "Dimanche 6 septembre", titre: "Journée des associations", texte: "On vous répond sur place (aucune inscription ni règlement ce jour-là)." },
  { date: "Lundi 14 septembre", titre: "Reprise des entraînements", texte: "Bonne saison à toutes et à tous !" },
];

/** Image d'exemple d'une réponse : public/faq/<nom>.webp, fabriquée par scripts/captures-faq.cjs (données fictives) */
export type ImageFaq = { nom: string; l: number; h: number; alt: string; altEn: string };
export type QR = { q: string; r: string; img?: ImageFaq[] };
/** FAQ par thème : page Contact, page Inscriptions (thème « inscriptions ») et serveur MCP. Réponses tirées du site actuel du club. */
export const FAQ_THEMES: { id: string; titre: string; emoji: string; questions: QR[] }[] = [
  { id: "inscriptions", titre: "Inscriptions et paiement", emoji: "📝", questions: [
    { q: "Comment s'inscrire ?", r: "Uniquement en ligne, sur la page Inscription de ce site : un compte famille, le groupe, le dossier, le paiement. Si le groupe est complet, la liste d'attente est automatique." },
    { q: "Quand ouvrent les inscriptions ?", r: "Réinscriptions des adhérents de la saison précédente à partir du lundi 6 juillet, nouvelles inscriptions ouvertes à tous à partir du lundi 3 août, dans la limite des places. Reprise des entraînements le lundi 14 septembre." },
    { q: "Ma place est-elle garantie si j'étais déjà au club ?", r: "Non : les places sont limitées. Une fois un groupe complet, la place n'est plus garantie, même pour les anciens adhérents. Inscrivez-vous dès l'ouverture." },
    { q: "Faut-il passer un test de niveau ?", r: "Oui pour l'Initiation, la Pré-compétition, la compétition et la natation artistique : test obligatoire début septembre." },
    { q: "Faut-il un certificat médical ?", r: "Le questionnaire de santé fait partie de l'inscription en ligne. Si une réponse est positive, un certificat médical de moins de 6 mois est nécessaire." },
    { q: "Quels documents fournir ?", r: "Questionnaire de santé, autorisation de droit à l'image et, pour les mineurs, autorisation parentale : tout se remplit pendant l'inscription en ligne." },
    { q: "Comment payer ?", r: "Par carte bancaire en une ou trois fois pendant l'inscription, ou à la permanence. -10 % dès la 2e inscription de la même famille." },
    { q: "Chèques CE, ANCV, coupons sport ?", r: "Les chèques ANCV et coupons sport ne sont plus acceptés depuis janvier 2024. Pour un chèque CE, choisissez « autre moyen de règlement » et venez à la permanence (chèque de caution du même montant en attendant)." },
    { q: "J'ai besoin d'une attestation pour mon CE", r: "L'attestation d'adhésion se télécharge depuis « Mes inscriptions », dès le paiement validé." },
    { q: "Je veux changer de groupe", r: "Vérifiez d'abord les places disponibles sur la page Inscription et l'accord des entraîneurs, puis écrivez au club." },
    { q: "Peut-on s'inscrire à la journée des associations ?", r: "Non : on vous répond sur place, mais aucune inscription ni aucun règlement ne se fait ce jour-là." },
  ] },
  { id: "activites", titre: "Activités et niveaux", emoji: "🏊", questions: [
    { q: "À partir de quel âge ?", r: "Dès la petite section avec le jardin aquatique (séances ludiques de 30 ou 45 min, groupes par année de naissance). Le club accueille de 3 à 80 ans." },
    { q: "Mon enfant ne sait pas nager, quel groupe ?", r: "Avant 6 ans : le jardin aquatique. Ensuite : l'école de natation (groupes Initiation Jaune), qui vise d'abord le Savoir-Nager en Sécurité." },
    { q: "Comment entrer dans un groupe compétition ?", r: "La natation course accueille les nageurs de 8 ans et plus. L'entrée dans un groupe compétition est décidée par les entraîneurs : assiduité, régularité, investissement et objectifs sportifs. Test de niveau obligatoire en septembre." },
    { q: "Je suis adulte et je ne sais pas nager", r: "Le groupe Adultes débutants est fait pour vous : le mardi de 18 h 30 à 19 h 15, groupes de 10 personnes, ambiance bienveillante, aquaphobes bienvenus." },
    { q: "Quel niveau pour la natation loisir adulte ?", r: "Dès 18 ans, il faut savoir nager 50 m dans deux nages. Les séances se font en grand bassin (25 ou 50 m) avec un éducateur qui adapte au niveau de chacun." },
    { q: "Il y a des activités sans savoir nager vite ?", r: "Oui : l'Aquaform pour les adultes (Aquatonic, ludique et sportif, et Aqua-training en circuit), avec vélo, élastiques, haltères et frites." },
    { q: "Je suis triathlète, je peux m'entraîner au club ?", r: "Oui, les triathlètes sont bienvenus en natation course, avec un niveau requis (test en septembre)." },
    { q: "Le club fait-il du water-polo ?", r: "Oui, depuis plus de 30 ans : pour les adultes dès 18 ans, tous niveaux, le mardi et le samedi (entraînements et matchs)." },
    { q: "Et la natation artistique ?", r: "7 niveaux, de Loisir à Juniors/Séniors, en grand bassin. Elle s'adresse aux enfants passés par l'École de natation ou l'Initiation. Test de niveau en septembre." },
  ] },
  { id: "club", titre: "Contacter le club", emoji: "💬", questions: [
    { q: "Peut-on appeler le club ?", r: "Non, le club n'a pas de téléphone. Écrivez-nous avec le formulaire de la page Contact (en indiquant votre e-mail pour la réponse) ou passez à la permanence." },
    { q: "Où et quand est la permanence ?", r: "Lundi et vendredi, de 18 h à 20 h (hors vacances scolaires), au local du CAO : 1er étage de la piscine d'Orsay, bureau de la section natation." },
    { q: "Pourquoi le club ne répond pas tout de suite ?", r: "Le CAO Natation est une association loi 1901 gérée par une dizaine de bénévoles qui travaillent à côté. La boîte mail est fermée pendant les vacances scolaires : réponse sous 7 jours en période d'inscription." },
  ] },
  { id: "compte", titre: "Ton compte et la sécurité", emoji: "🔐", questions: [
    { q: "Comment créer mon compte ?", img: [{ nom: "creer-compte", l: 350, h: 475, alt: "Page de création de compte : bouton Google ou e-mail et mot de passe", altEn: "Account creation page: Google button or email and password" }], r: "Clique sur « Mon espace » puis « Créer un compte » : avec Google, ou avec ton e-mail et un mot de passe. Seule ton adresse e-mail est demandée. Tu peux ensuite ajouter une passkey (empreinte, visage ou code du téléphone) pour te connecter sans rien taper. Un seul compte suffit pour toute la famille." },
    { q: "À quoi sert Mon espace ?", img: [{ nom: "mon-espace", l: 378, h: 189, alt: "Les onglets de Mon espace", altEn: "The tabs in My account" }], r: "Tout y est rangé par onglets : ta fiche nageur, les nageurs que tu suis, tes inscriptions, tes commandes, ton agenda, tes messages, tes notifications, l'assistant IA et les réglages du compte. Une pastille signale ce qui attend une action de ta part." },
    { q: "Pourquoi me demande-t-on un code en plus du mot de passe ?", r: "Un mot de passe seul peut être deviné ou volé. Avec un mot de passe, un second facteur est donc obligatoire : une passkey ou le code d'une appli comme Google Authenticator. Le plus simple est de te connecter directement avec une passkey : il n'y a plus rien à taper." },
    { q: "J'ai oublié mon mot de passe", r: "Connecte-toi avec ta passkey ou ton compte Google relié, puis change-le dans Mon espace → Compte → Sécurité. Si tu n'as aucun de ces moyens, écris au club depuis la page Contact avec l'e-mail du compte : un responsable vérifiera ton identité." },
    { q: "J'ai perdu mon téléphone, comment me connecter ?", r: "Sur la page de connexion, ouvre « Appareil perdu ? Code de secours » et utilise un des codes reçus quand tu as activé ta passkey ou ton appli. Chaque code ne sert qu'une fois. Ensuite, retire l'appareil perdu dans Mon espace → Compte → Sécurité et ajoute le nouveau." },
    { q: "Comment déconnecter un ancien appareil ?", img: [{ nom: "appareils", l: 350, h: 769, alt: "Liste des appareils connectés, avec un bouton Déconnecter pour chacun", altEn: "List of signed-in devices, each with a sign-out button" }], r: "Mon espace → Compte → « Appareils et clés d'accès » : tu y vois tout ce qui a accès à ton compte et tu supprimes ce que tu ne reconnais pas, après avoir confirmé ton identité. Sans connexion au site pendant 30 jours, les appareils sont déconnectés et les clés supprimées automatiquement." },
    { q: "Je paie l'inscription, mais le nageur a son propre compte", r: "Pas de problème : à l'inscription, indique sa licence FFN (IUF). Le nageur entre tout de suite dans son groupe et retrouve ses horaires et ses convocations dans son propre compte. Il reçoit une notification pour confirmer que tu es bien un proche ; tu reçois alors toi aussi ses convocations et les messages envoyés à tout son groupe, et tu peux écrire à son entraîneur (Mon espace → Messages). Ses discussions avec l'entraîneur restent privées : tu ne les vois pas, et il ne voit pas les tiennes. Il est aussi ajouté à « Mes nageurs ». S'il n'a pas de compte, c'est son entraîneur ou le club qui confirme." },
    { q: "Comment supprimer mon compte ?", r: "Mon espace → Compte → « Supprimer mon compte », puis confirme avec ton second facteur si tu en as un. Ton compte, ta liste de suivi et la liaison de ta fiche sont effacés immédiatement." },
  ] },
  { id: "nageurs", titre: "Nageurs, temps et résultats", emoji: "📈", questions: [
    { q: "D'où viennent les temps et les résultats ?", r: "De l'extranat de la Fédération Française de Natation (données publiques). Ils sont mis à jour automatiquement chaque nuit, vers 6 h." },
    { q: "Comment lier ma fiche nageur à mon compte ?", img: [{ nom: "lier-fiche", l: 325, h: 514, alt: "QR code à montrer à l'entraîneur pour valider la fiche", altEn: "QR code to show the coach to confirm the profile" }], r: "Mon espace → Ma fiche : cherche ta fiche, clique sur « C'est moi », puis montre le QR code à ton entraîneur, qui le scanne pour valider." },
    { q: "Comment suivre les résultats de mon enfant ?", r: "Mon espace → Suivis : ajoute-le avec son nom ou son numéro de licence (IUF). Ses records battus apparaissent dans ton fil. Active aussi le thème de notifications « Mes nageurs suivis » pour être prévenu de ses records personnels et de ses nouveaux badges." },
    { q: "Peut-on comparer deux nageurs ?", img: [{ nom: "comparer", l: 520, h: 294, alt: "Tableau comparant les temps de deux nageurs, épreuve par épreuve", altEn: "Table comparing two swimmers' times, event by event" }], r: "Oui : page Nageurs → « Comparer ». Choisis deux nageurs du CAO, ou un nageur du club face aux stars de l'équipe de France, et compare leurs temps au même âge." },
    { q: "À quoi servent les objectifs ?", img: [{ nom: "objectif", l: 303, h: 196, alt: "Carte d'un objectif avec sa jauge de progression", altEn: "A goal card with its progress gauge" }], r: "Sur la fiche liée à ton compte, fixe un temps à battre sur une épreuve, un seul à la fois : choisis la nage, puis règle le temps avec les flèches, le curseur ou une des propositions calculées sur ton record. Tu peux changer le temps visé quand tu veux. La jauge avance à chaque compétition et tu es prévenu quand il est atteint. Il est visible par tous sur la fiche du nageur ; seuls le nageur et ses parents peuvent le fixer ou le retirer." },
    { q: "Comment gagne-t-on des badges ?", r: "Ils sont attribués automatiquement d'après les résultats FFN : record du CAO, fidélité au club, qualification aux championnats, chrono insolite… La page Nageurs → Badges explique chaque règle et sa rareté." },
    { q: "Où voir les records, les médailles et le classement du club ?", r: "Sur la page Compétition : classement FFN du club en Essonne, en Île-de-France et en France, médailles année par année et nageurs qualifiés. Les records du CAO, individuels et en relais, ont leur propre page, « Records du club »." },
    { q: "Pourquoi le nombre de nageurs est-il différent de celui de la FFN ?", r: "Le classement FFN compte les compétiteurs engagés en natation course de janvier à décembre. La page Nageurs y ajoute ceux qui ne font que des compétitions Maîtres : le total peut donc être un peu plus élevé." },
    { q: "Puis-je ajouter une photo, une bio, mon Strava ?", r: "Oui, une fois ta fiche liée et si tu es majeur : photo, bio courte, liens Strava et Instagram. Pour protéger les mineurs, leur fiche n'est pas personnalisable." },
    { q: "Je ne veux pas que ma fiche apparaisse", r: "Si ta fiche est liée à ton compte : Mon espace → Ma fiche → « Masquer ma fiche » (tu peux aussi la délier de ton compte). Sinon, « Demander le retrait de cette fiche » en bas de la fiche : le club la masque après vérification. Les données restent publiques sur le site de la FFN." },
    { q: "Les fiches des nageurs apparaissent-elles dans Google ?", r: "Nous demandons aux moteurs de recherche et aux robots de ne pas les référencer. Les résultats, eux, sont déjà publiés par la FFN sur son propre site : ils peuvent donc être trouvés là-bas." },
    { q: "Pourquoi le site me dit que j'ai consulté trop de fiches ?", r: "Pour empêcher la copie automatique des données, on peut ouvrir 30 fiches différentes par heure. Celles que tu as déjà ouvertes restent accessibles, et le message t'indique quand tu pourras en ouvrir une nouvelle. Sur un réseau partagé (piscine, école), connecte-toi pour avoir ta propre limite." },
  ] },
  { id: "agenda", titre: "Convocations, agenda et messages", emoji: "📅", questions: [
    { q: "Où voir mes horaires d'entraînement ?", r: "Dans Mon espace → Agenda : jour, horaires et bassin de chaque séance de ton groupe cette saison, ou de ceux de tes enfants. Le bloc apparaît dès que tu es inscrit dans un groupe, ou quand le club t'y a placé et que ta fiche est liée à ton compte." },
    { q: "Comment répondre à une convocation ?", img: [{ nom: "convocation", l: 313, h: 460, alt: "Convocation à une compétition, avec les boutons Présent et Absent", altEn: "Competition call-up with present and absent buttons" }], r: "Tu reçois une notification avec la date, la piscine, l'heure de rendez-vous et les épreuves. Dans Mon espace → Agenda, réponds « Présent » ou « Absent », avec un petit mot si besoin : l'entraîneur est prévenu. Un rappel arrive la veille, à partir de 17 h." },
    { q: "Comment ajouter les compétitions à mon agenda ?", img: [{ nom: "lien-agenda", l: 313, h: 337, alt: "Bouton Créer mon lien d'agenda", altEn: "Button to create the calendar link" }], r: "Mon espace → Agenda → « Créer mon lien d'agenda », puis abonne ton iPhone, Google Agenda ou Outlook. Les convocations s'y ajoutent et se mettent à jour toutes seules. Ce lien est personnel : tu peux le remplacer ou le supprimer à tout moment." },
    { q: "Comment lire les messages des entraîneurs et du club ?", img: [{ nom: "messages", l: 313, h: 649, alt: "Conversation avec un entraîneur et zone de réponse", altEn: "Conversation with a coach and reply box" }], r: "Dans Mon espace → Messages, avec une notification à chaque nouveau message. Tu réponds au même endroit. Si tu étais connecté en écrivant depuis la page Contact, la réponse du club arrive là aussi." },
    { q: "Je n'ai pas de convocation, est-ce normal ?", r: "Les convocations sont envoyées par les entraîneurs aux comptes reliés à la fiche du nageur. Vérifie dans Mon espace → Ma fiche que la fiche est bien liée et validée. Si c'est le cas, demande à ton entraîneur." },
  ] },
  { id: "boutique", titre: "Boutique du club", emoji: "🛍️", questions: [
    { q: "Comment commander un article ?", img: [{ nom: "commander", l: 350, h: 660, alt: "Bonnet bleu choisi par sa pastille, avec le stock de cette couleur", altEn: "Blue cap picked by its swatch, with the stock for that colour" }], r: "Dans la Boutique, choisis la taille ou la couleur, ajoute au panier puis valide avec ton compte. Le stock affiché est celui de la couleur ou de la taille choisie. Quand tu es connecté, ton panier te suit d'un appareil à l'autre." },
    { q: "Comment payer ma commande ?", r: "Par carte en ligne, ou à la permanence. Les articles te sont réservés 7 jours : tu reçois un rappel 2 jours avant la fin, puis la commande non réglée est annulée automatiquement." },
    { q: "Comment retirer ma commande ?", img: [{ nom: "retrait", l: 350, h: 486, alt: "QR code et code de retrait à 6 chiffres d'une commande prête", altEn: "QR code and 6-digit collection code of an order that is ready" }], r: "Quand elle est prête, tu reçois une notification. Viens à la permanence avec le QR code de ta commande, ou son code de retrait à 6 chiffres : ils sont dans Mon espace → Commandes." },
    { q: "Comment fonctionne une précommande ?", img: [{ nom: "precommande", l: 350, h: 710, alt: "Bonnet orange épuisé : le bouton devient Précommander", altEn: "Orange cap out of stock: the button becomes Pre-order" }], r: "Quand un article ouvert à la précommande n'est plus en stock, le bouton devient « Précommander ». Tu recevras une notification dès que ta commande sera disponible au retrait. Si elle n'est pas encore réglée à ce moment-là, tu paies par carte ou sur place. Une précommande non réglée est annulée au bout de 7 jours, même si le stock n'est pas arrivé." },
    { q: "Puis-je annuler une commande ?", r: "Oui, tant qu'elle n'est pas réglée : ouvre-la dans Mon espace → Commandes, puis « Annuler la commande ». Si elle est déjà payée, écris au club depuis la page Contact." },
  ] },
  { id: "site", titre: "Le site, l'appli et les notifications", emoji: "📱", questions: [
    { q: "Comment installer le site comme une application sur mon téléphone ?", img: [{ nom: "installer-iphone", l: 362, h: 311, alt: "Sur iPhone dans Safari : Partager, Sur l'écran d'accueil, Ajouter", altEn: "On iPhone in Safari: Share, Add to Home Screen, Add" }, { nom: "installer-android", l: 362, h: 311, alt: "Sur Android dans Chrome : menu, Installer l'application, Installer", altEn: "On Android in Chrome: menu, Install app, Install" }], r: "Pas besoin de store : le site s'installe directement. Sur iPhone : ouvre le site dans Safari, touche le bouton Partager (le carré avec une flèche), puis « Sur l'écran d'accueil » et « Ajouter ». Sur Android : ouvre le site dans Chrome, touche le menu ⋮ puis « Installer l'application » (ou « Ajouter à l'écran d'accueil »). L'icône CAO apparaît sur ton écran d'accueil : le site s'ouvre en plein écran, avec la barre de navigation en bas, comme une vraie appli. Il se met à jour tout seul." },
    { q: "Comment configurer les notifications du club ?", img: [{ nom: "notifications", l: 313, h: 780, alt: "Choix des thèmes et bouton Activer les notifications", altEn: "Topic choices and the button to turn on notifications" }], r: "1. Connecte-toi, puis va dans Mon espace → Notifications. 2. Sur iPhone, installe d'abord le site sur ton écran d'accueil (voir la question au-dessus) et ouvre-le depuis l'icône : Apple l'exige (iOS 16.4 ou plus récent). Sur Android et sur ordinateur, ton navigateur suffit. 3. Choisis tes thèmes : résultats du CAO, records du CAO, nageurs suivis, inscriptions, commandes, boutique, vie du club. 4. Touche « Activer les notifications » et accepte la demande. À refaire sur chaque appareil ; tes choix, eux, suivent ton compte. Les convocations, les messages et les alertes de sécurité sont toujours envoyés aux appareils activés." },
    { q: "Comment recevoir la newsletter et les notifications par e-mail ?", r: "Mon espace → Notifications → « Reçois aussi tout par e-mail ». Coche ce qui t'intéresse (résultats, records, nageurs suivis, vie du club, boutique) et choisis : un résumé le lundi soir, ou un e-mail dès que ça arrive. Ton adresse doit être vérifiée (Mon espace → Compte). Tes inscriptions, commandes, convocations et messages arrivent aussi par e-mail, sauf si tu les décoches. Pour arrêter, touche « Se désabonner » en bas de l'e-mail." },
    { q: "Je ne reçois pas les notifications sur mon téléphone", r: "Vérifie qu'elles sont activées sur cet appareil dans Mon espace → Notifications, et autorisées dans les réglages du téléphone. Sur iPhone, ouvre le site depuis l'icône de l'écran d'accueil, pas depuis Safari. Dans tous les cas, tu retrouves tout dans la cloche du site." },
    { q: "Puis-je poser des questions à une IA sur mes temps ?", r: "Oui : Mon espace → Assistant IA. Crée une clé API et ajoute le serveur MCP du club à ton assistant (Claude, ChatGPT, Le Chat, Cursor…)." },
    { q: "Le site existe-t-il en anglais ?", r: "Oui, pour les pages publiques : touche « EN » en haut de la page, ou dans le menu sur téléphone. « FR » te ramène au français." },
    { q: "Comment enlever les décorations de fête ?", r: "Dans la fenêtre de vœux, choisis « Ne plus afficher les thèmes de fête ». Avec un compte, le réglage est aussi dans Mon espace → Compte → Préférences." },
    { q: "Comment revoir la visite guidée ?", r: "Clique sur « Visite guidée » tout en bas de chaque page." },
    { q: "Ce site est-il le site officiel du club ?", r: "Non : c'est une proposition de refonte non officielle. Le site officiel reste www.cao-natation.com." },
  ] },
];
/** Thème inscriptions (page Inscriptions) */
export const FAQ = FAQ_THEMES[0].questions;

export const ACTUALITES = [
  { date: "2026-07-17", titre: "Réinscriptions saison 2026/2027 : c'est parti !", texte: "Réinscriptions dès le 6 juillet, nouvelles inscriptions dès le 3 août, reprise le 14 septembre. Places limitées : inscrivez-vous dès l'ouverture." },
  { date: "2026-03-29", titre: "Fête du club le vendredi 12 juin", texte: "Save the date ! Les informations arrivent bientôt." },
  { date: "2026-03-29", titre: "Ouverture de la natation loisir adulte débutant", texte: "Un nouveau créneau pour apprendre à nager à l'âge adulte, à réserver en ligne." },
  { date: "2025-09-27", titre: "Dîner de gala : 100 ans du CAO", texte: "Le Club Athlétique d'Orsay a fêté son centenaire. Merci à toutes celles et ceux qui font vivre le club." },
];

/** Partenaires institutionnels et équipementier (logos dans public/partenaires). */
export const PARTENAIRES_OFFICIELS = [
  { nom: "Ville d'Orsay", role: "Partenaire institutionnel", logo: "/partenaires/ville-orsay.svg", url: "https://www.mairie-orsay.fr/" },
  { nom: "Département de l'Essonne", role: "Partenaire institutionnel", logo: "/partenaires/essonne.svg", url: "https://www.essonne.fr/" },
  { nom: "Fédération Française de Natation", role: "Fédération", logo: "/partenaires/ffn.svg", url: "https://www.ffnatation.fr/" },
  { nom: "Fédération Française de Triathlon", role: "Fédération", logo: "/partenaires/fftri.svg", url: "https://www.fftri.com/" },
  { nom: "Le Coq Sportif", role: "Équipementier", logo: "/partenaires/le-coq-sportif.svg", url: "https://www.lecoqsportif.com/" },
];

export const PARTENAIRES = [
  { nom: "Primoscrib", texte: "Traduction certifiée et interprétariat dans plus de 60 langues.", avantage: "−10 % sur les frais de prestation" },
  { nom: "Andy Coiff", texte: "Salon de coiffure, 7 rue Charles de Gaulle à Orsay.", avantage: "−10 % sur les prestations" },
  { nom: "Smoon Lingerie", texte: "Culottes et maillots de bain menstruels sans couture.", avantage: "−20 % avec le code CAORSAY" },
];


/* ------------------------------------------------------------------------------------------------
 * Version anglaise (site /en). Les exports ci-dessus restent en français et inchangés (MCP, formulaires…) ;
 * les fonctions « …De(langue) » renvoient les mêmes données traduites quand langue === "en".
 * ---------------------------------------------------------------------------------------------- */
type LangueDonnees = "fr" | "en" | string;
const enAnglais = (langue: LangueDonnees) => langue === "en";

const ACTIVITES_EN: Record<string, Pick<Activite, "nom" | "accroche" | "public" | "infos" | "texte">> = {
  "jardin-aquatique": {
    nom: "Water discovery",
    accroche: "First splashes, through play.",
    public: "From age 3 to 7 (nursery to Year 3)",
    infos: ["30-min (younger) or 45-min (older) sessions", "Learner pool", "Groups of 15 children with one instructor"],
    texte: [
      "Before age 6, there are no formal strokes: sessions are entirely play-based. Children discover buoyancy, build confidence, then become more independent (going under, breathing, moving through the water).",
      "Three stages to become truly at ease in the water, which makes learning to swim much easier later on. Groups are organised by year of birth.",
    ],
  },
  "ecole-de-natation": {
    nom: "Swimming school",
    accroche: "Learn the four strokes, safely.",
    public: "Children, after water discovery",
    infos: ["Yellow Initiation groups 1 and 2", "Pre-competition group", "1 or 2 sessions a week"],
    texte: [
      "The school follows the French Swimming School (ENF) programme in three stages: Savoir-Nager en Sécurité (safe swimming), Pass'sports de l'eau, then Pass'compétition.",
      "Sessions mix fun and technical drills, led by qualified sports instructors. The goal for the yellow caps: passing the Savoir-Nager en Sécurité.",
    ],
  },
  "natation-course": {
    nom: "Competitive swimming",
    accroche: "The clock, the team, FFN swim meets.",
    public: "Swimmers aged 8 and over",
    infos: ["Pre-Avenir & Avenir, Benjamin, Junior/Senior, Masters", "Training camps and competitions", "Triathletes welcome (minimum level required)"],
    texte: [
      "For swimmers who want to race in French Swimming Federation (FFN) competitions, at every level.",
      "Coaches decide who joins a competitive group, based on attendance, consistency, commitment and sporting goals.",
    ],
  },
  "natation-artistique": {
    nom: "Artistic swimming",
    accroche: "Dance, propulsion, routines: the water as your stage.",
    public: "Children who have done the ENF or Initiation",
    infos: ["7 levels, from Leisure to Juniors/Seniors", "Main pool", "FFN events: dance, propulsion, technical, routine"],
    texte: [
      "In the Leisure and Poussines groups, swimmers learn the basics of artistic swimming while becoming completely at ease in the water.",
      "The Avenirs and Juniors/Seniors groups are for those who already have one or more seasons of experience.",
    ],
  },
  "natation-loisir": {
    nom: "Leisure swimming",
    accroche: "Swim as a group, at your own pace, in good spirits.",
    public: "Young swimmers (2 to 3 strokes) and adults from 18",
    infos: ["Adults: able to swim 50 m in two strokes", "Main pool, 25 m or 50 m", "Young swimmers: 1 session a week"],
    texte: [
      "To stay fit or polish all four strokes, with an instructor who adapts each session to everyone's level.",
      "For young swimmers, the Avenir and Jeune Loisir groups focus on all-round skills, in a 25 m or 50 m pool.",
    ],
  },
  "adultes-debutants": {
    nom: "Adult beginners",
    accroche: "It's never too late to learn.",
    public: "Adults who can't swim, people afraid of water",
    infos: ["Tuesdays, 6:30 – 7:15 pm", "Groups of 10", "Friendly, supportive atmosphere"],
    texte: ["A group class to learn to swim as an adult, in a small group, without judgement and at your own pace."],
  },
  aquaform: {
    nom: "Aquaform",
    accroche: "Exercise in the water, no need to swim fast.",
    public: "Adults",
    infos: ["Aquatonic: fun and sporty", "Aqua-training: a circuit of 3 to 4 stations", "Bikes, resistance bands, dumbbells, pool noodles"],
    texte: [
      "Aquatonic: get fit, tone up, build endurance and coordination, moving or on the spot.",
      "Aqua-training: a full-body circuit workout to get in shape and get your heart pumping.",
    ],
  },
  "water-polo": {
    nom: "Water polo",
    accroche: "The most intense team sport in the pool.",
    public: "Adults from 18, all backgrounds",
    infos: ["Tuesdays and Saturdays", "Training and matches", "At the club for over 30 years"],
    texte: [
      "Former swimmers, beginners returning to the pool, experienced players: an enthusiastic group keen to share their love of water polo, in good spirits and eager to improve.",
      "Indoor or outdoor pool depending on the session, sometimes with car-shared trips to away matches.",
    ],
  },
};
/** Une activité dans la langue voulue (même slug, mêmes filtres, mêmes couleurs) */
export const activiteDe = (a: Activite, langue: LangueDonnees = "fr"): Activite => (enAnglais(langue) && ACTIVITES_EN[a.slug] ? { ...a, ...ACTIVITES_EN[a.slug] } : a);
export const activitesDe = (langue: LangueDonnees = "fr"): Activite[] => ACTIVITES.map((a) => activiteDe(a, langue));

const AGES_EN: Record<string, string> = { "tout-petits": "Ages 3 – 6", enfants: "Ages 6 – 11", ados: "Ages 12 – 17", adultes: "Adult" };
export const agesDe = (langue: LangueDonnees = "fr"): { id: string; libelle: string }[] => AGES.map((a) => ({ id: a.id, libelle: enAnglais(langue) ? AGES_EN[a.id] ?? a.libelle : a.libelle }));

const ENVIES_EN: Record<string, string> = { decouvrir: "Discover the water", apprendre: "Learn to swim", progresser: "Improve", competition: "Competition", forme: "Stay fit", equipe: "A team sport" };
export const enviesDe = (langue: LangueDonnees = "fr"): { id: string; libelle: string }[] => ENVIES.map((e) => ({ id: e.id, libelle: enAnglais(langue) ? ENVIES_EN[e.id] ?? e.libelle : e.libelle }));

const CALENDRIER_EN = [
  { date: "Monday 6 July", titre: "Re-registration opens", texte: "For last season's members, taking group reassignments into account." },
  { date: "Monday 3 August", titre: "New registrations", texte: "Open to everyone, on this site, while places last." },
  { date: "Early September", titre: "Level tests", texte: "Compulsory for Initiation, Pre-competition, competitive swimming and artistic swimming." },
  { date: "Sunday 6 September", titre: "Clubs and associations fair", texte: "We'll answer your questions there (no registration or payment that day)." },
  { date: "Monday 14 September", titre: "Training resumes", texte: "Have a great season, everyone!" },
];
export const calendrierDe = (langue: LangueDonnees = "fr") => (enAnglais(langue) ? CALENDRIER.map((c, i) => ({ ...c, ...(CALENDRIER_EN[i] ?? {}) })) : CALENDRIER);

/** FAQ anglaise : mêmes thèmes, mêmes questions, dans le même ordre que FAQ_THEMES */
const FAQ_THEMES_EN: Record<string, { titre: string; questions: QR[] }> = {
  inscriptions: { titre: "Registration and payment", questions: [
    { q: "How do I register?", r: "Online only, on this site's Registration page: a family account, the group, the forms, the payment. If the group is full, you're automatically put on the waiting list." },
    { q: "When does registration open?", r: "Re-registration for last season's members from Monday 6 July, new registrations open to everyone from Monday 3 August, while places last. Training resumes on Monday 14 September." },
    { q: "Is my place guaranteed if I was already at the club?", r: "No: places are limited. Once a group is full, places are no longer guaranteed, even for returning members. Register as soon as it opens." },
    { q: "Do I need to take a level test?", r: "Yes for Initiation, Pre-competition, competitive swimming and artistic swimming: a compulsory test in early September." },
    { q: "Do I need a medical certificate?", r: "The health questionnaire is part of the online registration. If you answer yes to any question, you'll need a medical certificate less than 6 months old." },
    { q: "Which documents do I need to provide?", r: "Health questionnaire, image rights consent and, for minors, parental consent: everything is filled in during online registration." },
    { q: "How do I pay?", r: "By card in one or three instalments during registration, or at the office hours. 10% off from the second registration in the same family." },
    { q: "Works council vouchers, ANCV cheques, sports coupons?", r: "ANCV cheques and sports coupons have not been accepted since January 2024. For a works council (CE) cheque, choose \"other payment method\" and come to the office hours (with a deposit cheque for the same amount in the meantime)." },
    { q: "I need a certificate for my works council", r: "You can download your membership certificate from \"My registrations\" as soon as your payment is confirmed." },
    { q: "I want to change groups", r: "First check available places on the Registration page and get the coaches' approval, then write to the club." },
    { q: "Can I register at the associations fair?", r: "No: we'll answer your questions there, but no registration or payment takes place that day." },
  ] },
  activites: { titre: "Activities and levels", questions: [
    { q: "From what age?", r: "From age 3 with water discovery (fun 30- or 45-minute sessions, groups by year of birth). The club welcomes swimmers aged 3 to 80." },
    { q: "My child can't swim: which group?", r: "Under 6: water discovery. After that: the swimming school (Yellow Initiation groups), which first aims for the Savoir-Nager en Sécurité (safe swimming) certificate." },
    { q: "How do I join a competitive group?", r: "Competitive swimming is for swimmers aged 8 and over. Coaches decide who joins a competitive group, based on attendance, consistency, commitment and sporting goals. Compulsory level test in September." },
    { q: "I'm an adult and I can't swim", r: "The Adult beginners group is made for you: Tuesdays from 6:30 to 7:15 pm, groups of 10, a supportive atmosphere, and people afraid of water are welcome." },
    { q: "What level do I need for adult leisure swimming?", r: "From age 18, you need to be able to swim 50 m in two strokes. Sessions take place in the main pool (25 or 50 m) with an instructor who adapts to everyone's level." },
    { q: "Are there activities if I can't swim fast?", r: "Yes: Aquaform for adults (Aquatonic, fun and sporty, and Aqua-training as a circuit), with bikes, resistance bands, dumbbells and pool noodles." },
    { q: "I'm a triathlete: can I train at the club?", r: "Yes, triathletes are welcome in competitive swimming, with a minimum level required (test in September)." },
    { q: "Does the club do water polo?", r: "Yes, for over 30 years: for adults from 18, all levels, on Tuesdays and Saturdays (training and matches)." },
    { q: "What about artistic swimming?", r: "7 levels, from Leisure to Juniors/Seniors, in the main pool. It's for children who have been through the swimming school or Initiation. Level test in September." },
  ] },
  club: { titre: "Contacting the club", questions: [
    { q: "Can I phone the club?", r: "No, the club has no phone. Write to us using the form on the Contact page (with your email address so we can reply) or drop by during office hours." },
    { q: "Where and when are the office hours?", r: "Monday and Friday, 6 to 8 pm (except school holidays), at the CAO office: 1st floor of the Orsay swimming pool, swimming section office." },
    { q: "Why doesn't the club reply straight away?", r: "CAO Natation is a non-profit association run by around ten volunteers who also have jobs. The mailbox is closed during school holidays: replies within 7 days during the registration period." },
  ] },
  compte: { titre: "Your account and security", questions: [
    { q: "How do I create an account?", r: "Click \"My account\" then create one: with Google, or with your email and a password. Only your email address is required. You can then add a passkey (fingerprint, face or phone code) to sign in without typing anything. One account is enough for the whole family." },
    { q: "What is My account for?", r: "Everything is sorted into tabs: your swimmer profile, the swimmers you follow, your registrations, orders, calendar, messages, notifications, the AI assistant and account settings. A badge flags anything that needs your attention." },
    { q: "Why am I asked for a code as well as my password?", r: "A password alone can be guessed or stolen. With a password, a second factor is therefore required: a passkey or a code from an app such as Google Authenticator. The simplest option is to sign in directly with a passkey: nothing to type." },
    { q: "I forgot my password", r: "Sign in with your passkey or linked Google account, then change it in My account → Account → Security. If you have neither, write to the club from the Contact page with the account's email address: a club official will check your identity." },
    { q: "I lost my phone: how do I sign in?", r: "On the sign-in page, open the backup code option for lost devices and use one of the codes you were given when you set up your passkey or app. Each code works only once. Then remove the lost device in My account → Account → Security and add the new one." },
    { q: "How do I sign out an old device?", r: "My account → Account → devices and access keys: you can see everything that has access to your account and remove what you don't recognise, after confirming your identity. After 30 days without signing in to the site, devices are signed out and keys deleted automatically." },
    { q: "I'm paying, but the swimmer has their own account", r: "No problem: when registering, enter their FFN licence number (IUF). The swimmer joins their group straight away and finds their training times and call-ups in their own account. They get a notification to confirm that you're a relative; you then receive their call-ups and group messages too, and can write to their coach (My account → Messages). Their conversations with the coach stay private: you can't see them, and they can't see yours. They're also added to the swimmers you follow. If they have no account, their coach or the club confirms." },
    { q: "How do I delete my account?", r: "My account → Account → delete my account, then confirm with your second factor if you have one. Your account, your follow list and the link to your profile are erased immediately." },
  ] },
  nageurs: { titre: "Swimmers, times and results", questions: [
    { q: "Where do the times and results come from?", r: "From the French Swimming Federation's extranat (public data). They're updated automatically every night, around 6 am." },
    { q: "How do I link my swimmer profile to my account?", r: "My account → My profile: find your profile, click \"That's me\", then show the QR code to your coach, who scans it to confirm." },
    { q: "How do I follow my child's results?", r: "My account → Following: add them by name or licence number (IUF). New personal bests appear in your feed. Also turn on the \"My followed swimmers\" notification topic to hear about their personal bests and new badges." },
    { q: "Can I compare two swimmers?", r: "Yes: Swimmers page → \"Compare\". Pick two CAO swimmers, or a club swimmer against the stars of the French team, and compare their times at the same age." },
    { q: "What are goals for?", r: "On the profile linked to your account, set a time to beat in one event, one goal at a time. The gauge moves with every competition and you're notified when you reach it. Everyone can see it on the swimmer's profile; only the swimmer and their parents can set or remove it." },
    { q: "How do you earn badges?", r: "They're awarded automatically from FFN results: CAO record, club loyalty, championship qualification, unusual times… The Swimmers → Badges page explains each rule and how rare it is." },
    { q: "Where are the club's records, medals and ranking?", r: "On the Competition page: the club's FFN ranking in Essonne, Île-de-France and France, medals year by year and qualified swimmers. CAO records, individual and relay, have their own page, \"Club records\"." },
    { q: "Why is the number of swimmers different from the FFN's?", r: "The FFN ranking counts competitors entered in competitive swimming from January to December. The Swimmers page also counts those who only enter Masters competitions, so the total can be slightly higher." },
    { q: "Can I add a photo, a bio, my Strava?", r: "Yes, once your profile is linked and if you are 18 or over: photo, short bio, Strava and Instagram links. To protect minors, their profiles cannot be customised." },
    { q: "I don't want my profile to appear", r: "If your profile is linked to your account: My account → My profile → \"Hide my profile\" (you can also unlink it from your account). Otherwise, use \"Request removal of this profile\" at the bottom of the profile: the club hides it after checking. The data remains public on the FFN website." },
    { q: "Do swimmer profiles show up in Google?", r: "We ask search engines and bots not to list them. The results themselves are already published by the FFN on its own website, so they can be found there." },
    { q: "Why does the site say I've viewed too many profiles?", r: "To prevent automated copying of the data, you can open 30 different profiles per hour. Those you've already opened stay available, and the message tells you when you can open a new one. On a shared network (pool, school), sign in to get your own limit." },
  ] },
  agenda: { titre: "Call-ups, calendar and messages", questions: [
    { q: "Where can I see my training times?", r: "In My account → Calendar: the day, times and pool of each session for your group this season, or your children's groups. The block appears once you're registered in a group, or once the club has placed you in one and your profile is linked to your account." },
    { q: "How do I answer a call-up?", r: "You get a notification with the date, pool, meeting time and events. In My account → Calendar, answer present or absent, with a note if needed: the coach is told. A reminder arrives the day before, from 5 pm." },
    { q: "How do I add competitions to my calendar?", r: "My account → Calendar → create your calendar link, then subscribe from your iPhone, Google Calendar or Outlook. Call-ups are added and updated automatically. The link is personal: you can replace or delete it at any time." },
    { q: "Where do I read messages from coaches and the club?", r: "In My account → Messages, with a notification for each new message. You reply in the same place. If you were signed in when you wrote from the Contact page, the club's reply arrives there too." },
    { q: "I have no call-up: is that normal?", r: "Call-ups are sent by coaches to the accounts linked to the swimmer's profile. Check in My account → My profile that the profile is linked and confirmed. If it is, ask your coach." },
  ] },
  boutique: { titre: "Club shop", questions: [
    { q: "How do I order an item?", r: "In the Shop, pick the size or colour, add it to your basket and confirm with your account. The stock shown is for the size or colour you picked. When you're signed in, your basket follows you from one device to another." },
    { q: "How do I pay for my order?", r: "By card online, or at the office hours. Items are held for 7 days: you get a reminder 2 days before the end, then unpaid orders are cancelled automatically." },
    { q: "How do I collect my order?", r: "You get a notification when it's ready. Come to the office hours with your order's QR code, or its 6-digit collection code: both are in My account → Orders." },
    { q: "How do pre-orders work?", r: "When an item open to pre-orders is out of stock, the button becomes \"Pre-order\". You'll get a notification as soon as your order is ready to collect. If it isn't paid by then, pay by card or on site. Unpaid pre-orders are cancelled after 7 days, even if the stock hasn't arrived." },
    { q: "Can I cancel an order?", r: "Yes, as long as it isn't paid: open it in My account → Orders and cancel it. If it's already paid, write to the club from the Contact page." },
  ] },
  site: { titre: "The site, the app and notifications", questions: [
    { q: "How do I install the site as an app on my phone?", r: "No app store needed: the site installs directly. On iPhone: open the site in Safari, tap the Share button (the square with an arrow), then \"Add to Home Screen\" and \"Add\". On Android: open the site in Chrome, tap the ⋮ menu then \"Install app\" (or \"Add to Home screen\"). The CAO icon appears on your home screen: the site opens full screen, with the navigation bar at the bottom, like a real app. It updates itself." },
    { q: "How do I set up club notifications?", r: "1. Sign in, then go to My account → Notifications. 2. On iPhone, first install the site on your home screen (see the question above) and open it from the icon: Apple requires it (iOS 16.4 or later). On Android and on a computer, your browser is enough. 3. Pick your topics: CAO results, CAO records, followed swimmers, registrations, orders, shop, club life. 4. Tap \"Turn on notifications\" and accept the prompt. Repeat on each device; your choices follow your account. Call-ups, messages and security alerts are always sent to the devices you've turned on." },
    { q: "How do I get the newsletter and notifications by e-mail?", r: "My account → Notifications → \"Get it all by e-mail too\". Tick what you like (results, records, followed swimmers, club life, shop) and choose a summary on Monday evening or an e-mail as it happens. Your address must be verified (My account → Account). Registrations, orders, call-ups and messages also arrive by e-mail unless you untick them. To stop, tap the unsubscribe link at the bottom of any e-mail." },
    { q: "I'm not getting notifications on my phone", r: "Check that they're turned on for this device in My account → Notifications, and allowed in your phone's settings. On iPhone, open the site from the home screen icon, not from Safari. Either way, you'll find everything under the bell on the site." },
    { q: "Can I ask an AI about my times?", r: "Yes: My account → AI assistant. Create an API key and add the club's MCP server to your assistant (Claude, ChatGPT, Le Chat, Cursor…)." },
    { q: "Is the site available in French?", r: "Yes, the site is in French by default: tap \"FR\" at the top of the page, or in the menu on a phone. \"EN\" brings you back to English on the public pages." },
    { q: "How do I remove the holiday decorations?", r: "In the greeting window, choose \"Don't show holiday themes\". With an account, the setting is also in My account → Account → Preferences." },
    { q: "How do I replay the guided tour?", r: "Click \"Guided tour\" at the very bottom of any page." },
    { q: "Is this the club's official website?", r: "No: it's an unofficial redesign proposal. The official website is still www.cao-natation.com." },
  ] },
};
export const faqThemesDe = (langue: LangueDonnees = "fr"): typeof FAQ_THEMES =>
  enAnglais(langue)
    ? FAQ_THEMES.map((t) => {
        const en = FAQ_THEMES_EN[t.id];
        return en ? { ...t, titre: en.titre, questions: t.questions.map((f, i) => ({ ...(en.questions[i] ?? f), img: f.img })) } : t;
      })
    : FAQ_THEMES;
/** Thème inscriptions dans la langue voulue (page Inscriptions) */
export const faqDe = (langue: LangueDonnees = "fr"): QR[] => faqThemesDe(langue)[0].questions;

export const ACTUALITES_EN = [
  { titre: "Re-registration for the 2026/2027 season is open!", texte: "Re-registration from 6 July, new registrations from 3 August, training resumes on 14 September. Places are limited: register as soon as it opens." },
  { titre: "Club party on Friday 12 June", texte: "Save the date! More details coming soon." },
  { titre: "New adult beginners leisure swimming class", texte: "A new slot to learn to swim as an adult, to book online." },
  { titre: "Gala dinner: 100 years of the CAO", texte: "The Club Athlétique d'Orsay celebrated its centenary. Thank you to everyone who keeps the club alive." },
];
export const actualitesDe = (langue: LangueDonnees = "fr") => (enAnglais(langue) ? ACTUALITES.map((a, i) => ({ ...a, ...(ACTUALITES_EN[i] ?? {}) })) : ACTUALITES);

const PARTENAIRES_OFFICIELS_EN: Record<string, { nom?: string; role: string }> = {
  "Ville d'Orsay": { nom: "Town of Orsay", role: "Institutional partner" },
  "Département de l'Essonne": { nom: "Essonne Department", role: "Institutional partner" },
  "Fédération Française de Natation": { role: "Federation" },
  "Fédération Française de Triathlon": { role: "Federation" },
  "Le Coq Sportif": { role: "Kit supplier" },
};
export const partenairesOfficielsDe = (langue: LangueDonnees = "fr") => (enAnglais(langue) ? PARTENAIRES_OFFICIELS.map((p) => ({ ...p, ...(PARTENAIRES_OFFICIELS_EN[p.nom] ?? {}) })) : PARTENAIRES_OFFICIELS);

const PARTENAIRES_EN: Record<string, { texte: string; avantage: string }> = {
  Primoscrib: { texte: "Certified translation and interpreting in more than 60 languages.", avantage: "10% off service fees" },
  "Andy Coiff": { texte: "Hair salon, 7 rue Charles de Gaulle, Orsay.", avantage: "10% off all services" },
  "Smoon Lingerie": { texte: "Seamless period underwear and swimwear.", avantage: "20% off with the code CAORSAY" },
};
export const partenairesDe = (langue: LangueDonnees = "fr") => (enAnglais(langue) ? PARTENAIRES.map((p) => ({ ...p, ...(PARTENAIRES_EN[p.nom] ?? {}) })) : PARTENAIRES);

const CHIFFRES_EN = ["swimming section founded", "members every season", "qualified coaches", "disciplines, from age 3 to 80"];
/** CLUB.chiffres dans la langue voulue */
export const chiffresDe = (langue: LangueDonnees = "fr") => (enAnglais(langue) ? CLUB.chiffres.map((c, i) => ({ ...c, libelle: CHIFFRES_EN[i] ?? c.libelle })) : CLUB.chiffres);
/** Permanence (jours, lieu) dans la langue voulue */
export const permanenceDe = (langue: LangueDonnees = "fr") => (enAnglais(langue) ? { permanence: CLUB.permanenceEn, lieu: CLUB.permanenceLieuEn } : { permanence: CLUB.permanence, lieu: CLUB.permanenceLieu });
