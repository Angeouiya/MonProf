import {
  BookOpen, BookOpenCheck, CalendarCheck, CircleUserRound, ClipboardCheck,
  CreditCard, Database, Eye, FileClock, FileText, GraduationCap, Handshake,
  KeyRound, MessageCircle, ReceiptText, Scale, ShieldCheck, Users,
} from "lucide-react";
import {
  MANAGED_PARENT_TERMS,
  MANAGED_TEACHER_TERMS,
  MANAGED_TERMS_VERSION,
} from "@/lib/managed-courses-core";
import { InformationDocument, type Chapter } from "./information";

const [, year, month, day, revision] = MANAGED_TERMS_VERSION.split("-");
const date = new Date(year + "-" + month + "-" + day + "T00:00:00Z");
const version = "Conditions du " + date.toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" }) + " · Version " + revision.replace(/^v/, "");
const past = <p>Pour les anciens dossiers, les conditions acceptées et les justificatifs conservés à l’époque restent applicables. Les nouvelles règles ne s’appliquent pas rétroactivement.</p>;

const privacyChapters: Chapter[] = [
  {
    id: "donnees", title: "Les informations recueillies", icon: ClipboardCheck,
    body: <>
      <p><strong>Pour demander un cours,</strong> indiquez votre nom, votre téléphone, le parcours, la matière et la classe ou la compétence professionnelle. Nous utilisons aussi le format, le lieu utile, les créneaux et l’échéancier choisis.</p>
      <p>Le formulaire de cours ne demande ni âge, ni pièce d’identité, ni photo de l’apprenant. Évitez les données médicales et les autres informations sensibles dans les champs libres.</p>
      <p><strong>Pour les professeurs,</strong> nous utilisons les coordonnées, les pièces de candidature fournies, les informations professionnelles, les compétences, les disponibilités, les accès et les éléments de rémunération. Le service accompagné ne publie pas de catalogue de profils.</p>
      <p><strong>Pour une demande d’aide,</strong> nous recueillons votre nom, votre adresse e-mail, votre message et, si vous le renseignez, votre téléphone.</p>
    </>,
  },
  {
    id: "utilisation", title: "À quoi servent ces données ?", icon: BookOpen,
    body: <>
      <p>Compétence s’en sert pour répondre à votre demande, préparer le contrat, trouver un professeur disponible, organiser les séances et assurer le suivi des règlements et des réclamations.</p>
      <p>Les informations de compte permettent de vous connecter et de récupérer votre accès. Compétence ne vend pas vos données personnelles.</p>
    </>,
  },
  {
    id: "acces", title: "Qui peut voir quoi ?", icon: Eye,
    body: <>
      <p>Les membres habilités de notre équipe ont accès aux informations nécessaires à leur travail.</p>
      <ul>
        <li>Avant d’accepter la mission, le professeur voit les besoins pédagogiques et le planning. Les coordonnées du client et le lieu précis lui sont communiqués après acceptation.</li>
        <li>Le professeur voit sa rémunération. Le prix réglé par le client, la répartition interne, les coordonnées et les commissions des partenaires restent réservés à l’équipe habilitée.</li>
        <li>Les clients accèdent aux dossiers créés avec leur compte ou rattachés par un lien privé valide. Un numéro de téléphone similaire ne suffit pas pour consulter un dossier.</li>
      </ul>
    </>,
  },
  {
    id: "liens", title: "Liens privés et notifications", icon: KeyRound,
    body: <>
      <p>Le lien privé de votre demande ouvre le récapitulatif sans connexion pendant sept jours. Conservez-le pour vous. Si le lien expire, <a href="/contact">contactez l’équipe</a> avec votre référence pour demander son remplacement.</p>
      <p>Les notifications sur l’appareil du professeur nécessitent un abonnement actif et l’autorisation du navigateur. Leur contenu peut apparaître sur l’écran verrouillé. Vous pouvez modifier l’affichage ou désactiver les alertes dans les réglages de l’appareil.</p>
      <p>Ne communiquez jamais votre mot de passe ni un lien de récupération dans un message au service client.</p>
    </>,
  },
  {
    id: "prestataires", title: "Hébergement et prestataires", icon: Database,
    body: <>
      <p>Cloudflare héberge le site. Sa base D1 enregistre les nouvelles demandes de cours et les messages de contact. Neon héberge la base PostgreSQL utilisée notamment pour les comptes et le suivi des cours.</p>
      <p>Resend intervient dans l’envoi des e-mails de récupération. Si vous activez les notifications, les services de votre navigateur ou de votre système d’exploitation participent à leur transmission.</p>
      <p>Ces prestataires peuvent traiter des données hors de Côte d’Ivoire. Les transferts sont soumis aux formalités et garanties applicables. Cette notice ne vaut pas attestation d’autorisation administrative.</p>
    </>,
  },
  {
    id: "conservation", title: "Durées de conservation", icon: FileClock,
    body: <>
      <p>Nous conservons avec le dossier les montants, les dates, les échéances, la version des conditions, les preuves d’accord et les confirmations de séance horodatées. Les écritures manuelles comportent une référence et l’identité de l’opérateur habilité.</p>
      <p>Les informations utiles au suivi, aux réclamations et aux obligations légales sont supprimées ou anonymisées lorsqu’elles ne sont plus nécessaires. L’expiration du lien privé ne supprime pas le dossier.</p>
      <p>Les livres comptables et les justificatifs concernés sont conservés dix ans, selon l’<a href="https://justice.sec.gouv.sn/wp-content/uploads/textes-reglements/OHADA/Acte-uniforme-relatif-droit-comptable-information-financiere-JAN-2017-JO.pdf#page=24">article 24 de l’acte uniforme OHADA relatif au droit comptable</a>. Certaines preuves restent nécessaires en cas de litige.</p>
    </>,
  },
  {
    id: "droits", title: "Exercer vos droits", icon: ShieldCheck,
    body: <>
      <p>Pour consulter, rectifier ou demander la suppression de vos données, vous opposer à un traitement ou exercer un autre droit, <a href="/contact?sujet=donnees">écrivez à Compétence</a>. Précisez votre demande et, si vous en avez une, votre référence.</p>
      <p>Chaque demande est examinée individuellement. Une vérification proportionnée de votre identité peut être nécessaire. Les obligations de conservation et les preuves indispensables à une procédure en cours restent applicables.</p>
      <p>Vous pouvez aussi saisir l’autorité compétente. Consultez la <a href="https://www.autoritedeprotection.ci/docs/Loi-2013-450.pdf#page=17">loi ivoirienne relative à la protection des données personnelles</a>.</p>
    </>,
  },
];

const termsChapters: Chapter[] = [
  {
    id: "service", title: "Le service Compétence", icon: BookOpenCheck,
    body: <>
      <p>Compétence organise des cours particuliers et des formations professionnelles, à domicile ou en ligne. Vous décrivez votre besoin et vos disponibilités. L’équipe vérifie votre demande et recherche un professeur compatible.</p>
      <p>Une demande peut être déposée <a href="/demande-cours">sans compte</a>. Le récépissé confirme que nous avons reçu la demande. L’organisation des cours reste soumise à la vérification de Compétence et à l’acceptation d’un professeur.</p>
    </>,
  },
  {
    id: "espaces", title: "Compte et accès privé", icon: CircleUserRound,
    body: <>
      <p>Dans <a href="/client">l’espace client</a>, vous consultez vos cours et les dossiers liés à votre compte. Dans <a href="/professeur">l’espace professeur</a>, vous consultez vos missions et leur rémunération.</p>
      <p>Gardez vos identifiants et le lien privé de votre demande confidentiels. Si vous perdez votre accès, consultez le <a href="/aide#connexion">guide de connexion</a>. La <a href="/politique-confidentialite">politique de confidentialité</a> décrit les informations recueillies et vos droits.</p>
    </>,
  },
  {
    id: "accord", title: "Accord et modifications", icon: Handshake,
    body: <>
      <p>Avant d’envoyer la demande, le client vérifie les dates, le tarif et les modalités de règlement. Les <a href="/engagements-accompagnement">engagements du client et du professeur</a> détaillent les conditions applicables aux séances.</p>
      <p>Une demande saisie par l’équipe ne vaut pas accord du client. Le client accepte lui-même le récapitulatif dans le formulaire ou par le lien privé. Tout changement de tarif ou de séances exige son nouvel accord. Un tarif révisé remplace le précédent pour la nouvelle proposition après acceptation.</p>
      <p>Le professeur accepte ses séances et ses engagements dans son espace. La date, la version et les termes acceptés sont conservés avec le dossier. Le lien et la case d’accord ne certifient pas l’identité du signataire et ne constituent pas une signature électronique qualifiée.</p>
    </>,
  },
  {
    id: "reglement", title: "Tarifs et règlements", icon: CreditCard,
    body: <>
      <p>Chaque séance dure deux heures. Le prix total dépend du <a href="/tarifs">tarif par séance</a> et du nombre de séances convenues. Il n’y a pas de renouvellement automatique. Le formulaire ne demande aucun paiement en ligne.</p>
      <p>Le client règle Compétence selon l’échéancier accepté. Toute négociation donne lieu à une nouvelle proposition. La base initiale et les révisions restent enregistrées. Compétence consigne les montants réellement reçus. Un enregistrement manuel ne constitue pas une vérification automatique par une banque ou un service de paiement mobile.</p>
      <p>Le professeur accepte sa rémunération avant la mission, sans accès aux répartitions internes. Elle devient payable après encaissement du montant correspondant et validation de la séance réalisée. Compétence effectue et consigne les règlements aux professeurs séparément, de façon manuelle.</p>
    </>,
  },
  {
    id: "reclamations", title: "Reports et réclamations", icon: MessageCircle,
    body: <>
      <p>Pour signaler une absence, demander un report ou un remplacement, <a href="/contact?sujet=seance">contactez le service client</a> avec la référence et la date du cours. Signalez toute contestation concernant une séance ou un reçu avant validation ou paiement.</p>
      <p>Le lien privé permet également de transmettre une demande d’annulation ou une réclamation. L’équipe examine le dossier avec les parties. Les <a href="/engagements-accompagnement#client">engagements du client</a> précisent le traitement des séances non effectuées et des éventuels remboursements.</p>
    </>,
  },
  {
    id: "anciens-dossiers", title: "Anciens dossiers", icon: FileText,
    body: <>{past}<p>Les données, dettes, rémunérations et recharges antérieures ne sont pas converties automatiquement. Vous pouvez retrouver vos <a href="/client/reservations">anciennes réservations</a> après connexion.</p></>,
  },
  {
    id: "recours", title: "Droit applicable et recours", icon: Scale,
    body: <p>Le droit ivoirien des contrats, des transactions électroniques et des données personnelles s’applique, ainsi que les règles OHADA pertinentes. Les droits impératifs des parties restent préservés. En cas de différend, Compétence privilégie une solution amiable et un examen humain du dossier. Les recours devant les autorités et juridictions compétentes restent ouverts.</p>,
  },
];

const commitments: Chapter[] = [
  {
    id: "client", title: "Engagements du client", icon: ReceiptText,
    body: <ol>{MANAGED_PARENT_TERMS.map((term) => <li key={term}>{term}</li>)}</ol>,
  },
  {
    id: "professeur", title: "Engagements du professeur", icon: GraduationCap,
    body: <p>{MANAGED_TEACHER_TERMS}</p>,
  },
  {
    id: "equipe", title: "Rôle de Compétence", icon: Users,
    body: <p>Notre équipe vérifie votre demande, organise les séances avec vous et le professeur, enregistre les règlements reçus et examine les difficultés signalées par chacune des parties.</p>,
  },
  {
    id: "accord", title: "Suivi de votre accord", icon: CalendarCheck,
    body: <>
      <p>Conservez votre référence et votre lien privé. Les dates, le montant et les conditions que vous acceptez sont enregistrés avec votre dossier. Seul le client accepte une proposition préparée par l’équipe.</p>
      <p>Pour les règles relatives aux changements de tarif, aux justificatifs, aux règlements ou aux recours, consultez les <a href="/conditions-utilisation">conditions générales d’utilisation</a> et la <a href="/politique-confidentialite">politique de confidentialité</a>.</p>
      {past}
    </>,
  },
];

export function ManagedLegal({ privacy = false }: { privacy?: boolean }) {
  return privacy ? (
    <InformationDocument kind="privacy" title="Politique de confidentialité"
      intro="Quelles informations utilisons-nous pour organiser vos cours ? Découvrez qui peut les consulter et comment exercer vos droits."
      chapters={privacyChapters} version="Mise à jour du 18 décembre 2026" />
  ) : (
    <InformationDocument kind="terms" title="Conditions générales d’utilisation"
      intro="Les règles du service, de la première demande de cours au règlement des séances."
      chapters={termsChapters} version={version} />
  );
}

export function CourseCommitments() {
  return <InformationDocument kind="commitments" title="Engagements du client et du professeur"
    intro="Retrouvez les engagements associés à votre demande de cours et à l’acceptation d’une mission."
    chapters={commitments} version={version} />;
}
