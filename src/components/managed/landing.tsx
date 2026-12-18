import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, Clock3, MessageCircle, ShieldCheck } from "lucide-react";
import { PublicIntro } from "./public-intro";
import { ManagedPublicShell } from "./public-shell";
import { ManagedCountryFlag } from "./country-flag";
import { MANAGED_CLASSES, MANAGED_LEVEL_INCREMENT, MANAGED_SESSION_PRICES, managedPriceLabel } from "@/lib/managed-pricing";
import styles from "./managed-public.module.css";

const professionalPath = "/demande-cours?systeme=professionnel";
const professionalPrice = managedPriceLabel("professionnel");
const sessionCounts = [1, 4, 8] as const;

export function ManagedLanding() {
  return (
    <ManagedPublicShell home>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1>Cours particuliers et <span>formations professionnelles.</span></h1>
          <p className={styles.intro}>Notre équipe trouve le professeur qui vous convient et organise vos cours à domicile ou en ligne.</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryButton} href="/demande-cours">Demander un cours<ArrowRight size={17} aria-hidden="true" /></a>
            <a className={styles.secondaryButton} href="/tarifs">Voir les tarifs</a>
          </div>
          <p className={styles.quietNote}><Check size={15} aria-hidden="true" />Sans compte ni paiement en ligne</p>
        </div>
        <div className={styles.heroPhoto} aria-hidden="true" />
      </section>
      <section className={styles.journeySection} aria-labelledby="home-journeys">
        <h2 id="home-journeys">Choisissez votre parcours</h2>
        <div className={styles.journeys}>
          <a className={styles.journey} href="/demande-cours?systeme=ivoirien">
            <span className={styles.flag}><ManagedCountryFlag journey="ivoirien" /></span>
            <span><strong>Système ivoirien</strong><small>{managedPriceLabel("ivoirien")} · 2 h</small></span>
            <ArrowRight size={17} aria-hidden="true" />
          </a>
          <a className={styles.journey} href="/demande-cours?systeme=francais">
            <span className={styles.flag}><ManagedCountryFlag journey="francais" /></span>
            <span><strong>Système français</strong><small>{managedPriceLabel("francais")} · 2 h</small></span>
            <ArrowRight size={17} aria-hidden="true" />
          </a>
          <a className={`${styles.journey} ${styles.professionalJourney}`} href={professionalPath}>
            <span className={styles.flag}><BriefcaseBusiness size={20} aria-hidden="true" /></span>
            <span><strong>Professionnel</strong><small>{professionalPrice} · séance de 2 h</small></span>
            <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>
      </section>
      <section className={styles.serviceStrip} aria-label="Votre accompagnement">
        {[
          { icon: ShieldCheck, title: "Un professeur adapté", text: "Choisi avec vous, par notre équipe." },
          { icon: CalendarDays, title: "Vos disponibilités", text: "Des séances de 2 h, à votre rythme." },
          { icon: MessageCircle, title: "Une équipe à votre écoute", text: "Un contact pour tout organiser." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className={styles.serviceItem}>
            <span className={styles.serviceIcon}><Icon size={20} strokeWidth={1.5} aria-hidden="true" /></span>
            <div><h2>{title}</h2><p>{text}</p></div>
          </div>
        ))}
      </section>
    </ManagedPublicShell>
  );
}

export function ManagedTariffs() {
  return (
    <ManagedPublicShell>
      <PublicIntro title="Tarifs des cours et formations">Chaque séance dure 2 h. De la 6e à la Terminale, le prix par séance augmente de {MANAGED_LEVEL_INCREMENT.toLocaleString("fr-FR")} F CFA à chaque niveau.</PublicIntro>
      <div className={styles.tariffGrid}>
        {(["ivoirien", "francais"] as const).map((journey) => (
          <section className={styles.tariffCard} key={journey}>
            <h2><span className={styles.flag}><ManagedCountryFlag journey={journey} /></span>Système {journey === "ivoirien" ? "ivoirien" : "français"}<span className={styles.currency}>F CFA</span></h2>
            <table>
              <caption className="sr-only">Tarifs en F CFA — système {journey === "ivoirien" ? "ivoirien" : "français"}</caption>
              <thead>
                <tr>
                  <th scope="col">Classe</th>
                  {sessionCounts.map((count) => (
                    <th key={count} scope="col">{count} {count === 1 ? "séance" : "séances"}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{MANAGED_CLASSES.map((level, index) => (
                <tr key={level}>
                  <th scope="row">{level}</th>
                  {sessionCounts.map((count) => (
                    <td key={count}>{(MANAGED_SESSION_PRICES[journey][index] * count).toLocaleString("fr-FR")}</td>
                  ))}
                </tr>
              ))}</tbody>
            </table>
          </section>
        ))}
        <section className={`${styles.tariffCard} ${styles.professionalTariff}`}>
          <div>
            <h2><span className={styles.flag}><BriefcaseBusiness size={20} aria-hidden="true" /></span>Professionnel</h2>
            <p><strong>{professionalPrice}</strong> par séance de 2 h</p>
          </div>
          <a className={styles.textLink} href={professionalPath}>Demander une formation<ArrowRight size={17} aria-hidden="true" /></a>
        </section>
      </div>
      <p className={styles.tariffNote}>Montants en F CFA. Règlement auprès de Compétence selon l'échéancier accepté. Pour le primaire ou une demande particulière, <a href="/contact">contactez-nous</a>.</p>
      <div className="text-center"><a className={styles.primaryButton} href="/demande-cours">Demander un cours<ArrowRight size={17} aria-hidden="true" /></a></div>
      <p className={styles.quietNote}><Clock3 size={14} aria-hidden="true" />Tout supplément doit être accepté avant engagement.</p>
    </ManagedPublicShell>
  );
}
