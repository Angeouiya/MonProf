import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { managedCoursesEnabled } from "@/lib/managed-courses-core";
import { ManagedRequestForm } from "@/components/managed/request-form";
import { managedSubjectWhere, managedSubjectOptions } from "@/lib/managed-subjects";
export default async function ManagedNewAdminPage() {
  await requireAdmin("BOOKINGS_MANAGE");
  if (!managedCoursesEnabled()) notFound();
  const subjects = managedSubjectOptions(await db.subject.findMany({
    where: managedSubjectWhere,
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  }));
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 text-slate-900 sm:p-7">
      <h1 className="text-3xl font-semibold">Demande reçue par téléphone</h1>
      <ManagedRequestForm subjects={subjects} admin />
    </main>
  );
}
