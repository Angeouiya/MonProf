import { NextResponse } from "next/server";
import { getCachedSubjectsWithTeacherCounts } from "@/lib/catalog-cache";
import { getSubjectCategory, groupByCatalogCategory } from "@/lib/catalog-taxonomy";
import { managedD1IntakeEnabled, managedD1Subjects } from "@/lib/managed-d1-intake";

export async function GET() {
  const intakeMode = managedD1IntakeEnabled();
  const subjects = intakeMode
    ? managedD1Subjects().map((subject) => ({ ...subject, slug: subject.id, icon: null, _count: { teachers: 0 } }))
    : await getCachedSubjectsWithTeacherCounts();
  const items = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    icon: s.icon,
    category: getSubjectCategory(s.name, s.icon),
    teachersCount: s._count.teachers,
  }));
  return NextResponse.json({
    ...(intakeMode && { teacherCountsAvailable: false }),
    items,
    groups: groupByCatalogCategory(items, (item) => item.category).map((group) => ({
      category: group.category,
      items: group.items,
      count: group.items.length,
      teachersCount: group.items.reduce((sum, item) => sum + item.teachersCount, 0),
    })),
  });
}
