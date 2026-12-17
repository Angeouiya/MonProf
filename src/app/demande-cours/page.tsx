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
          <p className={styles.eyebrow}>Votre prochain pas</p>
          <h1>Parlons de vos cours.</h1>
        </header>
        <ManagedRequestForm
          subjects={subjects}
          initialJourney={parseTeacherJourney(params.systeme) ?? "ivoirien"}
        />
      </div>
    </ManagedPublicShell>
  );
}
