import { notFound } from "next/navigation";
import { getManagedPublicSubjects } from "@/lib/managed-subject-catalog";
import { managedCoursesEnabled } from "@/lib/managed-courses-core";
import { ManagedPublicShell } from "@/components/managed/public-shell";
import { ManagedRequestForm } from "@/components/managed/request-form";
import { managedSubjectOptions } from "@/lib/managed-subjects";
import { parseTeacherJourney } from "@/lib/teacher-journeys";
import styles from "@/components/managed/managed-public.module.css";

export const dynamic = "force-dynamic";
export default async function ManagedCoursePage({
  searchParams,
}: {
  searchParams: Promise<{ systeme?: string }>;
}) {
  if (!managedCoursesEnabled()) notFound();
  const [params, rows] = await Promise.all([
    searchParams,
    getManagedPublicSubjects(),
  ]);
  const subjects = managedSubjectOptions(rows);
  return (
    <ManagedPublicShell>
      <div className={styles.requestPage}>
        <header className={styles.pageHeader}>
          <h1>Demander un cours</h1>
          <p>Choisissez le cours, vos disponibilités et le contact à joindre.</p>
        </header>
        <ManagedRequestForm
          subjects={subjects}
          initialJourney={parseTeacherJourney(params.systeme) ?? "ivoirien"}
        />
      </div>
    </ManagedPublicShell>
  );
}
