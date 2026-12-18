import { notFound } from "next/navigation";
import { getManagedPublicSubjects } from "@/lib/managed-subject-catalog";
import { managedCoursesEnabled } from "@/lib/managed-courses-core";
import { PublicIntro } from "@/components/managed/public-intro";
import { ManagedPublicShell } from "@/components/managed/public-shell";
import { ManagedRequestForm } from "@/components/managed/request-form";
import { managedSubjectOptions } from "@/lib/managed-subjects";
import { parseTeacherJourney } from "@/lib/teacher-journeys";
import styles from "@/components/managed/managed-public.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demander un cours", description: "Demandez un cours à domicile ou en ligne en Côte d’Ivoire. Choisissez une matière ou une compétence, vos créneaux et le contact à joindre." };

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
        <PublicIntro title="Demander un cours">Précisez votre besoin, vos créneaux et vos coordonnées. Aucun paiement en ligne n’est demandé.</PublicIntro>
        <ManagedRequestForm
          subjects={subjects}
          initialJourney={parseTeacherJourney(params.systeme) ?? "ivoirien"}
        />
      </div>
    </ManagedPublicShell>
  );
}
