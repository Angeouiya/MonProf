import type { ReactNode } from "react";
import { ArrowRight, BookOpenCheck, CalendarDays, Headphones, LifeBuoy, MessageCircle, NotebookPen, ShieldCheck, type LucideIcon } from "lucide-react";
import { ManagedPublicShell } from "./public-shell";
import { SectionIndex } from "./section-index";
import styles from "./information.module.css";

const illustrations = {
  terms: BookOpenCheck, privacy: ShieldCheck, commitments: NotebookPen, help: LifeBuoy,
  guide: CalendarDays, contact: MessageCircle,
};

export function InformationHeader({ kind, title, intro, children }: {
  kind: keyof typeof illustrations;
  title: string;
  intro: string;
  children?: ReactNode;
}) {
  const Icon = illustrations[kind];
  return (
    <header className={styles.hero}>
      <div>
        <h1>{title}</h1>
        <p>{intro}</p>
        {children}
      </div>
      <div className={styles.art} aria-hidden="true">
        <span><Icon strokeWidth={1.45} /></span>
      </div>
    </header>
  );
}

export function SupportPrompt({ help = false }: { help?: boolean }) {
  return (
    <aside className={styles.prompt}>
      <Headphones aria-hidden="true" />
      <div>
        <h2>{help ? "Besoin d’une réponse personnelle ?" : "Une question sur votre situation ?"}</h2>
        <p>{help ? "Si vous avez une référence de demande, indiquez-la dans votre message." : "Consultez les réponses du centre d’aide ou contactez notre équipe."}</p>
      </div>
      <div className={styles.actions}>
        {!help && <a href="/aide">Centre d’aide</a>}
        <a className={styles.primary} href="/contact">Nous contacter <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
    </aside>
  );
}

export type Chapter = { id: string; title: string; icon: LucideIcon; body: ReactNode };

export function InformationDocument({ kind, title, intro, chapters, version, children }: {
  kind: "terms" | "privacy" | "commitments";
  title: string;
  intro: string;
  chapters: Chapter[];
  version: string;
  children?: ReactNode;
}) {
  return (
    <ManagedPublicShell>
      <article className={styles.document}>
        <InformationHeader kind={kind} title={title} intro={intro}>
          <p className={styles.date} data-version>{version}</p>
        </InformationHeader>
        <div className={styles.columns}>
          <SectionIndex items={chapters.map(({ id, title }) => ({ id, title }))} />
          <div className={styles.chapters}>
            {chapters.map(({ id, title, icon: Icon, body }) => (
              <section key={id} id={id} tabIndex={-1} aria-labelledby={id + "-titre"}>
                <h2 id={id + "-titre"}><span><Icon aria-hidden="true" size={21} /></span>{title}</h2>
                {body}
              </section>
            ))}
            {children}
            <a className={styles.topLink} href="#contenu">Retour en haut ↑</a>
          </div>
        </div>
      </article>
      <SupportPrompt />
    </ManagedPublicShell>
  );
}
