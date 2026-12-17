import { NextResponse } from "next/server";
import { getCachedLevelsWithTeacherCounts } from "@/lib/catalog-cache";
import { getLevelCategory, groupByCatalogCategory } from "@/lib/catalog-taxonomy";
import { MANAGED_CLASSES, MANAGED_PROFESSIONAL_CLASS } from "@/lib/managed-courses-core";
import { managedD1IntakeEnabled } from "@/lib/managed-d1-intake";

export async function GET() {
  const intakeMode = managedD1IntakeEnabled();
  const levels = intakeMode
    ? [...MANAGED_CLASSES, MANAGED_PROFESSIONAL_CLASS].map((name, order) => ({
        id: `catalogue-niveau-${order}`, slug: `catalogue-niveau-${order}`, name, order, _count: { teachers: 0 },
      }))
    : await getCachedLevelsWithTeacherCounts();
  const items = levels.map((l) => ({
    id: l.id,
    name: l.name,
    slug: l.slug,
    order: l.order,
    category: getLevelCategory(l.name, l.order),
    teachersCount: l._count.teachers,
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
