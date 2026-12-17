import type { Prisma } from "@prisma/client";
import { parseTeacherJourney, teacherJourneyWhere } from "./teacher-journeys";

export function managedTeacherQualificationWhere(dossier: {
  journey: string;
  className: string;
  subjectId: string;
  courseFormat: string;
}): Prisma.TeacherWhereInput {
  const journey = parseTeacherJourney(dossier.journey);
  if (!journey) return { id: { in: [] } };
  const base: Prisma.TeacherWhereInput = {
    status: "ACTIVE",
    portalAccessEnabled: true,
    portalPasswordMustChange: false,
    portalPasswordHash: { not: null },
    ...teacherJourneyWhere(journey),
    ...(dossier.courseFormat === "HOME" ? { offersHome: true } : { offersOnline: true }),
  };
  if (journey === "professionnel") {
    return { ...base, subjects: { some: { subjectId: dossier.subjectId } } };
  }
  const classes = dossier.className === "Seconde"
    ? ["2nde", "Seconde"]
    : dossier.className === "Première" ? ["1ère", "Première"] : [dossier.className];
  const lycée = ["Seconde", "Première", "Terminale"].includes(dossier.className);
  return {
    ...base,
    preciseLevels: { some: {
      journey,
      subjectId: dossier.subjectId,
      OR: classes.flatMap((className) => lycée
        ? [{ className }, { className: { startsWith: `${className} ` } }]
        : [{ className }]),
    } },
  };
}

export function managedProfessorOfferWhere(
  teacherId: string,
  history: boolean,
): Prisma.ManagedCourseOfferWhereInput {
  const active: Prisma.ManagedCourseOfferWhereInput = {
    OR: [
      { status: "OFFERED" },
      {
        status: { in: ["ACCEPTED", "CANCEL_REQUESTED", "PARTIAL_CANCELLED"] },
        sessions: { some: { status: { in: ["PLANNED", "DONE"] } } },
      },
    ],
  };
  return { teacherId, ...(history ? { NOT: active } : active) };
}

export function managedCanDeclareDone(
  session: { status: string; scheduledDate: Date; scheduledTime: string },
  onHold: boolean,
  now = Date.now(),
) {
  const end =
    Date.parse(
      `${session.scheduledDate.toISOString().slice(0, 10)}T${session.scheduledTime}:00Z`,
    ) +
    120 * 60_000;
  return (
    !onHold &&
    session.status === "PLANNED" &&
    Number.isFinite(end) &&
    end <= now
  );
}

export function managedStartsInFuture(
  session: { scheduledDate: Date; scheduledTime: string },
  now = Date.now(),
) {
  return (
    Date.parse(
      `${session.scheduledDate.toISOString().slice(0, 10)}T${session.scheduledTime}:00Z`,
    ) > now
  );
}

export function managedAvailableBalance(balance: number, held: number) {
  return Math.max(0, balance - Math.max(0, held));
}
