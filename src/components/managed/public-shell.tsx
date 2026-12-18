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
          <a href="/" className={styles.footerBrand}>Compétence.CI</a>
          <nav className={styles.footerLinks} aria-label="Informations et aide">
            <a href="/comment-ca-marche">Comment ça marche</a>
            <a href="/engagements-accompagnement">Engagements</a>
            <a href="/conditions-utilisation">Conditions d’utilisation</a>
            <a href="/politique-confidentialite">Confidentialité</a>
            <a href="/client/reservations">Mes anciens cours</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
