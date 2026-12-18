import styles from "./managed-public.module.css";

export function PublicIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <header className={styles.pageHeader}>
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}
