export interface LegalSection {
  title: string;
  content: string;
}

export interface LegalDocument {
  slug: string;
  title: string;
  category: string;
  description: string;
  sections: LegalSection[];
}

export const LEGAL_DOCUMENTS: LegalDocument[] = [
  {
    slug: "droits-auteur",
    title: "Droits d’auteur",
    category: "Droits et licences",
    description:
      "Comprendre et protéger les droits attachés aux œuvres musicales.",
    sections: [
      {
        title: "Protection des créations",
        content:
          "Les auteurs, compositeurs et paroliers disposent de droits sur leurs créations conformément aux législations applicables. La publication sur Ködörö Music ne constitue pas un transfert automatique de propriété intellectuelle.",
      },
      {
        title: "Droits moraux",
        content:
          "Le respect de la paternité et de l’intégrité des œuvres constitue un principe essentiel. Les crédits artistiques doivent identifier correctement les contributeurs.",
      },
      {
        title: "Droits patrimoniaux",
        content:
          "La reproduction, la diffusion, la mise à disposition et les autres formes d’exploitation nécessitent les autorisations applicables.",
      },
      {
        title: "Justificatifs",
        content:
          "Le futur processus de publication prévoit la collecte de déclarations de titularité, de mandats, de contrats et d’autorisations.",
      },
    ],
  },
  {
    slug: "droits-voisins",
    title: "Droits voisins",
    category: "Droits et licences",
    description:
      "Reconnaître les droits des artistes-interprètes et producteurs.",
    sections: [
      {
        title: "Artistes-interprètes",
        content:
          "Les droits attachés aux interprétations doivent être distingués des droits portant sur la composition musicale.",
      },
      {
        title: "Producteurs de phonogrammes",
        content:
          "L’exploitation d’un enregistrement nécessite la prise en compte des droits du producteur et des autres titulaires concernés.",
      },
      {
        title: "Autorisations",
        content:
          "Les autorisations relatives à l’œuvre et à son enregistrement devront être vérifiées séparément lorsque cela est nécessaire.",
      },
    ],
  },
  {
    slug: "propriete-intellectuelle",
    title: "Propriété intellectuelle",
    category: "Droits et licences",
    description:
      "Respecter les créations musicales, visuelles et numériques.",
    sections: [
      {
        title: "Contenus protégés",
        content:
          "Les œuvres, enregistrements, photographies, illustrations, marques et autres contenus peuvent faire l’objet de droits distincts.",
      },
      {
        title: "Utilisation des contenus",
        content:
          "La présence d’un contenu sur la plateforme ne signifie pas qu’il peut être librement reproduit ou commercialisé.",
      },
    ],
  },
  {
    slug: "licences",
    title: "Licences musicales",
    category: "Droits et licences",
    description:
      "Définir les conditions d’exploitation des œuvres.",
    sections: [
      {
        title: "Périmètre des licences",
        content:
          "Chaque licence devra préciser les droits concernés, les usages autorisés, les territoires, la durée et les conditions financières.",
      },
      {
        title: "Streaming et téléchargement",
        content:
          "Une autorisation de streaming ne constitue pas nécessairement une autorisation de téléchargement, de redistribution ou d’utilisation commerciale.",
      },
      {
        title: "Synchronisation",
        content:
          "L’utilisation musicale dans un film, une publicité ou une production audiovisuelle peut nécessiter des autorisations spécifiques.",
      },
    ],
  },
  {
    slug: "protection-oeuvres",
    title: "Protection des œuvres",
    category: "Droits et licences",
    description:
      "Présentation des futurs mécanismes de protection.",
    sections: [
      {
        title: "Traçabilité",
        content:
          "La plateforme prévoit des dossiers de publication, des justificatifs et un historique des autorisations.",
      },
      {
        title: "Limites",
        content:
          "Ködörö Music ne constitue pas un organisme officiel de certification ou d’enregistrement des droits.",
      },
    ],
  },
  {
    slug: "commercialisation",
    title: "Politique de commercialisation",
    category: "Commercialisation",
    description:
      "Principes envisagés pour la valorisation économique des œuvres.",
    sections: [
      {
        title: "Modes de commercialisation",
        content:
          "Le modèle envisagé comprend le streaming, les abonnements, les ventes de singles et d’albums ainsi que certaines licences professionnelles.",
      },
      {
        title: "Conditions préalables",
        content:
          "Aucune exploitation commerciale ne devra être activée sans les autorisations nécessaires et les conditions contractuelles applicables.",
      },
      {
        title: "Prix et transparence",
        content:
          "Les prix, devises, commissions, taxes et éventuels frais devront être présentés avant la confirmation d’une transaction.",
      },
      {
        title: "Droits de l’acheteur",
        content:
          "L’achat d’un morceau ne transfère pas automatiquement les droits d’auteur ou les droits voisins. Les usages permis dépendent de la licence applicable.",
      },
    ],
  },
  {
    slug: "distribution",
    title: "Distribution musicale",
    category: "Commercialisation",
    description:
      "Organisation future de la publication et de la diffusion musicale.",
    sections: [
      {
        title: "Dossier de publication",
        content:
          "Chaque publication devra identifier l’œuvre, l’enregistrement, les contributeurs et les titulaires de droits.",
      },
      {
        title: "Territoires",
        content:
          "La diffusion devra respecter les restrictions géographiques et temporelles prévues par les autorisations.",
      },
      {
        title: "Validation",
        content:
          "Un processus de vérification des dossiers est prévu avant l’activation de la diffusion commerciale.",
      },
    ],
  },
  {
    slug: "contrats-artistes",
    title: "Contrats artistes et producteurs",
    category: "Commercialisation",
    description:
      "Présentation du futur cadre contractuel.",
    sections: [
      {
        title: "Relation contractuelle",
        content:
          "Les futurs contrats devront identifier les parties, les droits accordés, les obligations, la durée et les conditions de résiliation.",
      },
      {
        title: "Propriété des œuvres",
        content:
          "Le modèle envisagé privilégie les licences d’exploitation définies contractuellement plutôt qu’une cession générale des droits.",
      },
      {
        title: "Acceptation",
        content:
          "Les versions contractuelles acceptées devront être enregistrées de manière traçable.",
      },
    ],
  },
  {
    slug: "royalties",
    title: "Royalties et commissions",
    category: "Commercialisation",
    description:
      "Principes envisagés de rémunération des ayants droit.",
    sections: [
      {
        title: "Répartition des revenus",
        content:
          "Les revenus devront être répartis selon les licences, contrats et règles applicables aux différents titulaires de droits.",
      },
      {
        title: "Commissions",
        content:
          "Aucun taux de commission définitif n’est actuellement annoncé.",
      },
      {
        title: "Transparence",
        content:
          "Des relevés détaillés et des mécanismes de rapprochement comptable sont prévus.",
      },
    ],
  },
  {
    slug: "paiements",
    title: "Paiements et reversements",
    category: "Commercialisation",
    description:
      "Présentation du futur fonctionnement de Music Pay.",
    sections: [
      {
        title: "Moyens de paiement",
        content:
          "Les paiements mobiles et bancaires sont envisagés via des prestataires habilités, selon les pays disponibles.",
      },
      {
        title: "Reversements",
        content:
          "Les futurs reversements seront soumis aux contrôles nécessaires, aux contrats applicables et à la confirmation des transactions.",
      },
      {
        title: "État actuel",
        content:
          "Cette version de démonstration ne traite aucun paiement réel.",
      },
    ],
  },
  {
    slug: "remboursements",
    title: "Politique de remboursement",
    category: "Commercialisation",
    description:
      "Information préalable sur le futur traitement des remboursements.",
    sections: [
      {
        title: "Politique en préparation",
        content:
          "Les conditions de remboursement devront tenir compte des droits des consommateurs, des contenus numériques et des moyens de paiement applicables.",
      },
      {
        title: "État actuel",
        content:
          "Aucune procédure commerciale de remboursement n’est encore opérationnelle.",
      },
    ],
  },
  {
    slug: "cgu",
    title: "Conditions générales d’utilisation",
    category: "Informations légales",
    description:
      "Informations provisoires relatives à la version de démonstration.",
    sections: [
      {
        title: "Nature du service",
        content:
          "Ködörö Music est actuellement une plateforme en développement présentant des interfaces et fonctionnalités de démonstration.",
      },
      {
        title: "Utilisation responsable",
        content:
          "Les utilisateurs sont invités à respecter les droits des tiers et à ne pas détourner les fonctionnalités de la plateforme.",
      },
      {
        title: "Conditions définitives",
        content:
          "Les conditions contractuelles définitives seront publiées après validation juridique et identification de l’exploitant.",
      },
    ],
  },
  {
    slug: "cgv",
    title: "Conditions générales de vente",
    category: "Informations légales",
    description:
      "Cadre commercial en cours de préparation.",
    sections: [
      {
        title: "Absence de vente réelle",
        content:
          "Les prix et simulateurs présents dans cette démonstration ne constituent pas des offres commerciales opérationnelles.",
      },
      {
        title: "Futures conditions de vente",
        content:
          "Les conditions définitives préciseront notamment les prix, les modalités de paiement, les licences acquises et les droits des consommateurs.",
      },
    ],
  },
  {
    slug: "confidentialite",
    title: "Politique de confidentialité",
    category: "Informations légales",
    description:
      "Informations provisoires sur les données de la démonstration.",
    sections: [
      {
        title: "Historique et favoris",
        content:
          "Les favoris sont enregistrés localement à la suite d’une action volontaire de l’utilisateur. Ils sont indépendants du consentement relatif à l’historique musical. La conservation des nouveaux titres dans l’historique musical est activée uniquement lorsque l’utilisateur l’autorise.",
      },
      {
        title: "Contrôle des données locales",
        content:
          "L’historique et les favoris peuvent être supprimés séparément depuis leurs pages respectives dans la bibliothèque. Le stockage du site peut également être effacé depuis les paramètres du navigateur.",
      },
      {
        title: "Ressources externes",
        content:
          "Les contenus audio et certaines illustrations proviennent de services externes. Le navigateur ou le serveur peut effectuer des requêtes vers ces services.",
      },
      {
        title: "Politique définitive",
        content:
          "L’identité du responsable du traitement, les finalités, les bases juridiques, les destinataires et les durées de conservation devront être précisés avant le lancement.",
      },
    ],
  },
  {
    slug: "mentions-legales",
    title: "Mentions légales",
    category: "Informations légales",
    description:
      "Informations relatives à l’édition de la plateforme.",
    sections: [
      {
        title: "Nom du projet",
        content: "KÖDÖRÖ MUSIC.",
      },
      {
        title: "Statut",
        content: "Projet numérique musical en développement.",
      },
      {
        title: "Exploitant et hébergement",
        content:
          "Les coordonnées légales de l’exploitant, les informations d’immatriculation et les références de l’hébergeur seront renseignées avant le lancement officiel.",
      },
    ],
  },
  {
    slug: "cookies",
    title: "Politique des cookies",
    category: "Informations légales",
    description:
      "Informations sur les technologies de stockage du navigateur.",
    sections: [
      {
        title: "Stockage local",
        content:
          "Le stockage local permet notamment de conserver certaines préférences, les favoris et l’historique musical.",
      },
      {
        title: "Technologies facultatives",
        content:
          "Le gestionnaire de confidentialité contrôle actuellement la conservation de l’historique musical. Les services de mesure d’audience et de personnalisation publicitaire ne sont pas encore activés.",
      },
      {
        title: "Gestion des préférences",
        content:
          "L’utilisateur peut modifier ses préférences depuis le pied de page. Le refus de l’historique désactive sa conservation et déclenche une tentative de suppression des anciennes entrées locales. Les données locales peuvent également être effacées depuis le navigateur.",
      },
    ],
  },
  {
    slug: "litiges",
    title: "Règlement des litiges",
    category: "Informations légales",
    description:
      "Présentation du futur dispositif de traitement des réclamations.",
    sections: [
      {
        title: "Réclamations",
        content:
          "Un mécanisme de réception et de traitement des réclamations est prévu.",
      },
      {
        title: "Droit applicable",
        content:
          "Les modalités définitives seront déterminées en fonction de l’exploitant, des territoires et des dispositions impératives applicables.",
      },
    ],
  },
  {
    slug: "signalement",
    title: "Signalement de contrefaçon",
    category: "Droits et licences",
    description:
      "Préparation du dispositif de signalement des violations de droits.",
    sections: [
      {
        title: "Informations nécessaires",
        content:
          "Un signalement devra permettre d’identifier le contenu concerné, les droits invoqués, le demandeur et les justificatifs utiles.",
      },
      {
        title: "Traitement",
        content:
          "Un processus d’examen, de retrait éventuel et de contestation est prévu.",
      },
      {
        title: "Disponibilité",
        content:
          "Le canal officiel de réception des signalements n’est pas encore opérationnel.",
      },
    ],
  },
  {
    slug: "patrimoine",
    title: "Protection du patrimoine culturel",
    category: "Droits et licences",
    description:
      "Préserver les expressions musicales et culturelles africaines.",
    sections: [
      {
        title: "Respect des communautés",
        content:
          "La valorisation des expressions culturelles traditionnelles devra respecter les règles applicables, les communautés concernées et les autorisations nécessaires.",
      },
      {
        title: "Numérisation",
        content:
          "La numérisation des archives n’autorise pas automatiquement leur diffusion publique ou leur exploitation commerciale.",
      },
    ],
  },
  {
    slug: "intelligence-artificielle",
    title: "Politique d’intelligence artificielle",
    category: "Informations légales",
    description:
      "Principes envisagés pour Ködörö Intelligence.",
    sections: [
      {
        title: "Utilisation responsable",
        content:
          "Les futurs systèmes intelligents pourront contribuer à la recherche, aux recommandations et à l’analyse des données musicales.",
      },
      {
        title: "Protection des œuvres",
        content:
          "L’utilisation des œuvres et enregistrements pour l’entraînement de modèles devra reposer sur les droits et autorisations nécessaires.",
      },
      {
        title: "Gouvernance des données",
        content:
          "La transmission de données à des partenaires technologiques devra respecter les exigences de sécurité, de confidentialité et de gouvernance applicables.",
      },
      {
        title: "Partenariats",
        content:
          "Aucun partenariat externe d’intelligence artificielle n’est actuellement présenté comme conclu.",
      },
    ],
  },
  {
    slug: "a-propos",
    title: "À propos de Ködörö Music",
    category: "À propos et assistance",
    description:
      "Un écosystème numérique au service de la musique africaine.",
    sections: [
      {
        title: "Notre vision",
        content:
          "Valoriser les talents africains, faciliter la découverte musicale et contribuer à la préservation du patrimoine culturel.",
      },
      {
        title: "Les sept pôles",
        content:
          "Music Streaming, Artist Studio, Music Business, Music Pay, Music Academy, Music Live et Music Heritage.",
      },
      {
        title: "Développement",
        content:
          "La plateforme est actuellement en phase de développement de son premier produit fonctionnel.",
      },
    ],
  },
  {
    slug: "aide",
    title: "Aide et questions fréquentes",
    category: "À propos et assistance",
    description:
      "Comprendre les fonctionnalités disponibles.",
    sections: [
      {
        title: "Comment écouter un morceau ?",
        content:
          "Sélectionnez un titre depuis le catalogue ou l’accueil et utilisez le lecteur audio global.",
      },
      {
        title: "Où retrouver mon historique ?",
        content:
          "Accédez à Ma bibliothèque, puis Écoutés récemment.",
      },
      {
        title: "Puis-je acheter une œuvre ?",
        content:
          "Les transactions commerciales réelles ne sont pas encore activées.",
      },
      {
        title: "Puis-je publier ma musique ?",
        content:
          "Artist Studio présente le futur parcours de publication. Le service complet est en développement.",
      },
    ],
  },
  {
    slug: "contact",
    title: "Contact",
    category: "À propos et assistance",
    description:
      "Futur espace de communication avec l’équipe.",
    sections: [
      {
        title: "Assistance et demandes professionnelles",
        content:
          "Les coordonnées officielles et le formulaire de contact seront publiés avant l’ouverture du service.",
      },
    ],
  },
  {
    slug: "partenariats",
    title: "Partenariats",
    category: "À propos et assistance",
    description:
      "Développer un écosystème musical et culturel collaboratif.",
    sections: [
      {
        title: "Collaborations envisagées",
        content:
          "Ködörö Music souhaite développer des collaborations avec les artistes, producteurs, institutions culturelles et entreprises technologiques.",
      },
      {
        title: "État du programme",
        content:
          "Le programme de partenariat est en préparation. Aucun partenariat non confirmé n’est annoncé.",
      },
    ],
  },
];

export const LEGAL_CATEGORIES = [
  "Droits et licences",
  "Commercialisation",
  "Informations légales",
  "À propos et assistance",
];

export function getLegalDocument(slug: string) {
  return LEGAL_DOCUMENTS.find(
    document => document.slug === slug
  );
}
