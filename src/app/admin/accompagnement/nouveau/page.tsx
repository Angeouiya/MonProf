import { PageHeader } from "@/components/shared/page-header";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { managedCoursesEnabled } from "@/lib/managed-courses-core";
import { ManagedRequestForm } from "@/components/managed/request-form";
import { managedSubjectWhere, managedSubjectOptions } from "@/lib/managed-subjects";
export const metadata = { title: "Nouvelle demande" };

export default async function ManagedNewAdminPage() {
  await requireAdmin("BOOKINGS_MANAGE");
  if (!managedCoursesEnabled()) notFound();
  const subjects = managedSubjectOptions(await db.subject.findMany({
    where: managedSubjectWhere,
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  }));
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Nouvelle demande" description="Enregistrez les coordonnées du client et les séances convenues par téléphone." backHref="/admin/accompagnement" />
      <ManagedRequestForm subjects={subjects} admin />
    </section>
  );
}
