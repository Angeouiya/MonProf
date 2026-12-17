import { NextResponse } from "next/server";
import { getCachedCommunesWithTeacherCounts } from "@/lib/catalog-cache";
import { ABIDJAN_COMMUNES, COTE_DIVOIRE_CITY_OPTIONS, buildQuartierOptions, normalizeLocationName } from "@/lib/ivory-coast-locations";
import { managedD1IntakeEnabled } from "@/lib/managed-d1-intake";

export async function GET() {
  if (managedD1IntakeEnabled()) {
    const abidjan = new Set<string>(ABIDJAN_COMMUNES);
    const names = [...new Set([...ABIDJAN_COMMUNES, ...COTE_DIVOIRE_CITY_OPTIONS])];
    return NextResponse.json({
      teacherCountsAvailable: false,
      items: names.map((name) => ({
        id: normalizeLocationName(name), name, zone: abidjan.has(name) ? "Abidjan" : null,
        transportClass: abidjan.has(name) ? "GRAND_ABIDJAN" : "INTERIOR", transportFeeOverride: null,
        quarters: buildQuartierOptions(name).map(({ value, label }) => ({ id: value, slug: value, name: label, aliases: null })),
        teachersCount: 0,
      })),
    });
  }
  const communes = await getCachedCommunesWithTeacherCounts();
  return NextResponse.json({
    items: communes.map((commune) => ({
      id: commune.id,
      name: commune.name,
      zone: commune.zone,
      transportClass: commune.transportClass,
      transportFeeOverride: commune.transportFeeOverride,
      quarters: commune.quarters,
      teachersCount: commune._count.teachers,
    })),
  });
}
