import { BrandLogo } from "@/components/shared/brand-logo";
import { BackButton } from "@/components/shared/back-button";
import { PublicNavigation } from "./public-navigation";
import styles from "./managed-public.module.css";

export function ManagedPublicShell({
  children,
  home = false,
}: {
  children: React.ReactNode;
  home?: boolean;
}) {
  return (
    <div className={styles.shell} data-public-site>
      <a className="sr-only focus:not-sr-only" href="#contenu">Aller au contenu</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <a href="/" className={styles.brand} aria-label="Compétence — Accueil">
            <BrandLogo size="sm" priority />
          </a>
          <PublicNavigation />
        </div>
      </header>
      <main id="contenu" className={styles.main}>
        {!home && <div className={styles.returnRow}><BackButton fallbackHref="/" /></div>}
        {children}
      </main>
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div>
            <a href="/" className={styles.footerBrand} aria-label="Compétence — Accueil"><BrandLogo size="sm" /></a>
            <p>Cours particuliers et formations professionnelles en Côte d’Ivoire.</p>
          </div>
          <nav className={styles.footerLinks} aria-label="Cours et formations">
            <strong>Vos cours</strong>
            <a href="/demande-cours">Demander un cours</a>
            <a href="/tarifs">Tarifs</a>
            <a href="/client/reservations">Mes anciens cours</a>
          </nav>
          <nav className={styles.footerLinks} aria-label="Informations et aide">
            <strong>Accompagnement</strong>
            <a href="/comment-ca-marche">Comment ça marche</a>
            <a href="/aide">Centre d’aide</a>
            <a href="/contact">Contact</a>
          </nav>
          <nav className={styles.footerLinks} aria-label="Documents et confidentialité">
            <strong>Documents</strong>
            <a href="/conditions-utilisation">Conditions générales d’utilisation</a>
            <a href="/politique-confidentialite">Politique de confidentialité</a>
            <a href="/engagements-accompagnement">Engagements</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
