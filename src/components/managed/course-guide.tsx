import { ArrowRight, CalendarDays, ClipboardList, MessagesSquare, ReceiptText } from "lucide-react";
import { ManagedPublicShell } from "./public-shell";
import { InformationHeader, SupportPrompt } from "./information";
import { MANAGED_PROFESSIONAL_SESSION_PRICE } from "@/lib/managed-courses-core";
import styles from "./managed-public.module.css";

const steps = [
  { icon: ClipboardList, title: "Décrivez votre besoin", body: "Choisissez le système ivoirien, le système français ou une formation professionnelle. Indiquez la matière ou la compétence à travailler." },
  { icon: CalendarDays, title: "Proposez vos créneaux", body: "Sélectionnez des séances de 2 h à domicile ou en ligne. Le formulaire affiche le montant selon vos choix." },
  { icon: ReceiptText, title: "Vérifiez votre demande", body: "Relisez le programme, le tarif et les modalités de règlement. Indiquez le numéro où vous joindre, puis envoyez votre demande." },
  { icon: MessagesSquare, title: "Organisez les cours avec notre équipe", body: "Conservez votre référence et le lien privé du récapitulatif. Notre équipe vous contacte pour convenir du professeur et du planning. Vous réglez Compétence selon l’échéancier accepté." },
];

export function CourseGuide() {
  return (
    <ManagedPublicShell>
      <InformationHeader kind="guide" title="Comment ça marche ?" intro="Demandez un cours en quatre étapes, sans créer de compte et sans payer en ligne." />
      <ol className={styles.guide}>
        {steps.map(({ icon: Icon, title, body }, index) => (
          <li key={title}>
            <span className={styles.flag}><Icon size={21} aria-hidden="true" /></span>
            <div><h2>{index + 1}. {title}</h2><p>{body}</p></div>
          </li>
        ))}
      </ol>
      <div className={styles.guideActions}>
        <p>Formation professionnelle · {MANAGED_PROFESSIONAL_SESSION_PRICE.toLocaleString("fr-FR")} F CFA par séance de 2 h</p>
        <a className={styles.primaryButton} href="/demande-cours">Demander un cours <ArrowRight size={17} aria-hidden="true" /></a>
        <a className={styles.secondaryButton} href="/tarifs">Voir les tarifs</a>
      </div>
      <SupportPrompt />
    </ManagedPublicShell>
  );
}
