import { filterSubjectsForJourney } from "./catalog-journey";
import { COURSE_CATALOG } from "./course-catalog";
import { MANAGED_PROFESSIONAL_CLASS } from "./managed-courses-core";
import {
  isManagedSchoolSubject,
  managedSchoolSubjectNames,
  managedSchoolSubjectOptions,
  type ManagedSchoolSubject,
} from "./managed-school-subjects";

const professionalSubjectNames = filterSubjectsForJourney(
  COURSE_CATALOG.filter((course) => course.actif).map((course) => ({
    name: course.matiere_ou_competence,
  })),
  "professionnel",
).map(({ name }) => name);
const professionalSubjects = new Set(professionalSubjectNames.map((name) => name.toLowerCase()));
const professionalProgramme = `professionnel:${MANAGED_PROFESSIONAL_CLASS}`;

export const managedSubjectWhere = {
  name: {
    in: [...new Set([...managedSchoolSubjectNames, ...professionalSubjectNames])],
    mode: "insensitive" as const,
  },
};

export function isManagedSubject(name: string, journey: string, className: string) {
  if (journey === "professionnel")
    return className === MANAGED_PROFESSIONAL_CLASS && professionalSubjects.has(name.toLowerCase());
  return isManagedSchoolSubject(name, journey, className);
}

export function managedSubjectOptions(rows: { id: string; name: string }[]): ManagedSchoolSubject[] {
  const subjects = new Map(managedSchoolSubjectOptions(rows).map((subject) => [subject.id, subject]));
  for (const row of rows) {
    if (!professionalSubjects.has(row.name.toLowerCase())) continue;
    const subject = subjects.get(row.id);
    if (subject) subject.programmes.push(professionalProgramme);
    else subjects.set(row.id, { ...row, label: row.name, kind: "SUBJECT", programmes: [professionalProgramme] });
  }
  return [...subjects.values()].sort((first, second) => first.label.localeCompare(second.label, "fr"));
}
