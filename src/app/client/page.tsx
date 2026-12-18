import Link from "next/link";
import { managedCoursesEnabled } from "@/lib/managed-courses-core";
import { redirect } from "next/navigation";
import { marketplaceEnabled } from "@/lib/marketplace-core";
import { Suspense } from "react";
import { BookingStatus, type Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  ClientInfoPill,
  ClientMetricStrip,
  ClientPageHeader,
  ClientRecordCard,
  ClientSectionTitle,
  ClientSurface,
} from "@/components/shared/client-page-primitives";
import { Money } from "@/components/shared/money";
import { ProfessorImage } from "@/components/shared/professor-image";
import { JourneySwitcher } from "@/components/shared/journey-switcher";
import { Button } from "@/components/ui/button";
import { WebPushControl } from "@/components/shared/web-push-control";
import { formatDate } from "@/lib/format";
import { verifiedClientPaymentBookingWhere } from "@/lib/payment-security";
import {
  CalendarCheck,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Search,
  ShieldCheck,
  BookOpen,
  Bell,
  Gift,
  Handshake,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CLIENT_DELETED_DRAFT_REASON } from "@/lib/booking-draft-deletion";
import { getClientLoyaltyOverview } from "@/lib/loyalty-program";
import { CUSTOMER_PROMOTIONS_CLOSED } from "@/lib/customer-promotions";

export const dynamic = "force-dynamic";

const CLIENT_BOOKING_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Brouillon non réservé",
  PAID: "Paiement reçu",
  PENDING_ADMIN_VALIDATION: "Validation service client",
  CONFIRMED: "Confirmé",
  ASSIGNED: "Professeur attribué",
  IN_PROGRESS: "En cours",
  COURSE_DONE: "Cours terminé",
  PENDING_CLIENT_VALIDATION: "À confirmer",
  PAYMENT_TO_RELEASE: "Paiement à libérer",
  VALIDATED_BY_CLIENT: "Validé",
  TEACHER_PAID: "Clôturé",
  CANCELLED: "Annulé",
};

const CLIENT_JOURNEY_HREFS = {
  ivoirien: "/client/rechercher?journey=ivoirien",
  francais: "/client/rechercher?journey=francais",
  professionnel: "/client/rechercher?journey=professionnel",
} as const;

const UPCOMING_BOOKING_STATUSES: BookingStatus[] = [
  "PAID",
  "PENDING_ADMIN_VALIDATION",
  "CONFIRMED",
  "ASSIGNED",
  "IN_PROGRESS",
  "PAYMENT_TO_RELEASE",
];
const NEXT_COURSE_STATUSES: BookingStatus[] = [
  "PENDING_ADMIN_VALIDATION",
  "PAID",
  "CONFIRMED",
  "ASSIGNED",
  "IN_PROGRESS",
];
const COMPLETED_BOOKING_STATUSES: BookingStatus[] = [
  "TEACHER_PAID",
  "VALIDATED_BY_CLIENT",
];

const dashboardTeacherSelect = {
  id: true,
  fullName: true,
  professionalName: true,
  photoUrl: true,
  jobTitle: true,
  commune: true,
  badgeVerified: true,
} as const;

const dashboardBookingSelect = {
  id: true,
  reference: true,
  status: true,
  subjectName: true,
  levelName: true,
  scheduledDate: true,
  startDate: true,
  scheduledTime: true,
  preferredTime: true,
  courseFormat: true,
  totalClientPays: true,
  totalPrice: true,
  courseDoneAt: true,
  createdAt: true,
  updatedAt: true,
  teacher: { select: dashboardTeacherSelect },
} as const;

export const metadata = { title: "Mon espace client" };

export default async function ClientDashboardPage() {
  if (managedCoursesEnabled()) redirect("/client/accompagnement");
  if (marketplaceEnabled()) redirect("/client/trouver");
  const user = await getSessionUser();
  if (!user) return null;

  const now = new Date();
  const visibleBookingWhere = {
    clientId: user.id,
    OR: [
      { cancellationReason: null },
      { cancellationReason: { not: CLIENT_DELETED_DRAFT_REASON } },
      { paymentStatus: { not: "FAILED" } },
    ],
  } satisfies Prisma.BookingWhereInput;
  const verifiedBookingWhere =
    verifiedClientPaymentBookingWhere(visibleBookingWhere);

  const [
    totalBookings,
    upcomingBookings,
    completedBookings,
    pendingValidation,
    nextScheduledCourse,
    nextRequestedCourse,
    recentBookings,
    blockedFunds,
  ] = await Promise.all([
    db.booking.count({ where: visibleBookingWhere }),
    db.booking.count({
      where: verifiedClientPaymentBookingWhere({
        ...visibleBookingWhere,
        status: { in: UPCOMING_BOOKING_STATUSES },
      }),
    }),
    db.booking.count({
      where: verifiedClientPaymentBookingWhere({
        ...visibleBookingWhere,
        status: { in: COMPLETED_BOOKING_STATUSES },
      }),
    }),
    db.booking.findMany({
      where: verifiedClientPaymentBookingWhere({
        ...visibleBookingWhere,
        status: "PENDING_CLIENT_VALIDATION",
      }),
      orderBy: [{ courseDoneAt: "desc" }, { updatedAt: "desc" }],
      take: 5,
      select: dashboardBookingSelect,
    }),
    db.booking.findFirst({
      where: {
        AND: [
          verifiedBookingWhere,
          { status: { in: NEXT_COURSE_STATUSES }, scheduledDate: { gte: now } },
        ],
      },
      orderBy: { scheduledDate: "asc" },
      select: dashboardBookingSelect,
    }),
    db.booking.findFirst({
      where: {
        AND: [
          verifiedBookingWhere,
          {
            status: { in: NEXT_COURSE_STATUSES },
            scheduledDate: null,
            startDate: { gte: now },
          },
        ],
      },
      orderBy: { startDate: "asc" },
      select: dashboardBookingSelect,
    }),
    db.booking.findMany({
      where: visibleBookingWhere,
      orderBy: { createdAt: "desc" },
      take: 3,
      select: dashboardBookingSelect,
    }),
    db.transaction.aggregate({
      where: {
        type: "CLIENT_PAYMENT",
        status: "BLOCKED",
        booking: { is: verifiedBookingWhere },
      },
      _sum: { amount: true },
    }),
  ]);
  const nextCourseCandidates = [
    nextScheduledCourse,
    nextRequestedCourse,
  ].filter(
    (booking): booking is NonNullable<typeof nextScheduledCourse> =>
      booking !== null,
  );
  const nextCourse =
    nextCourseCandidates.sort((a, b) =>
      compareDateAsc(
        a.scheduledDate ?? a.startDate,
        b.scheduledDate ?? b.startDate,
      ),
    )[0] ?? null;
  const nextCourseDate = nextCourse
    ? nextCourse.scheduledDate
      ? formatDate(nextCourse.scheduledDate)
      : nextCourse.startDate
        ? formatDate(nextCourse.startDate)
        : "Date à confirmer"
    : null;
  const blockedFundsAmount = blockedFunds._sum.amount ?? 0;
  const clientFirstName = getFirstName(user.name ?? "Client");
  const nextCourseTeacherName = nextCourse
    ? nextCourse.teacher.professionalName || nextCourse.teacher.fullName
    : "";
  const heroTitle = nextCourse
    ? "Votre prochain cours est prêt"
    : `Bonjour ${clientFirstName}`;

  return (
    <div className="space-y-5">
      <ClientPageHeader
        eyebrow="Espace client"
        title={heroTitle}
        showBack={false}
        description={
          nextCourse
            ? `${nextCourse.subjectName} avec ${nextCourseTeacherName} · ${nextCourseDate} · ${nextCourse.scheduledTime || nextCourse.preferredTime || "Créneau à confirmer"}`
            : "Réservez, payez via Jèko et suivez chaque cours depuis un espace clair."
        }
      />

      {!CUSTOMER_PROMOTIONS_CLOSED && (
        <Link
          href="/client/partenariat"
          prefetch={false}
          className="group flex min-h-16 items-center justify-between gap-4 rounded-xl border border-[#DDE6F7] bg-white p-4 transition hover:border-[#111B4D]"
          data-client-partnership-entry
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#111B4D] text-white">
              <Handshake className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <strong className="block text-sm font-black text-[#111827]">
                Partenariat · Gagnez 10 %
              </strong>
              <span className="mt-1 block text-xs font-semibold text-[#64748B]">
                Créez votre lien et recommandez Compétence.CI.
              </span>
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-[#111B4D] transition group-hover:translate-x-1" />
        </Link>
      )}

      <WebPushControl audienceLabel="client" />

      {!CUSTOMER_PROMOTIONS_CLOSED && (
        <Suspense fallback={<ClientLoyaltyTeaserFallback />}>
          <ClientLoyaltyTeaser clientId={user.id} now={now} />
        </Suspense>
      )}

      <nav
        aria-label="Choisir une mini-application"
        data-client-dashboard-journeys
        className="max-w-3xl"
      >
        <JourneySwitcher
          activeJourney="ivoirien"
          hrefs={CLIENT_JOURNEY_HREFS}
          size="regular"
        />
      </nav>
      <p className="text-center text-xs font-medium text-[#64748B]">
        Tarif officiel calculé selon le parcours.
      </p>

      <ClientDashboardMobileSummary
        nextCourse={nextCourse}
        pendingValidation={pendingValidation[0] ?? null}
        blockedFundsAmount={blockedFundsAmount}
        upcomingBookings={upcomingBookings}
        completedBookings={completedBookings}
      />

      <ClientMetricStrip
        className="max-md:hidden"
        metrics={[
          {
            icon: ShieldCheck,
            label: "Sécurisés",
            value: <Money amount={blockedFundsAmount} />,
          },
          {
            icon: BookOpen,
            label: "Cours",
            value: `${upcomingBookings} à venir`,
          },
          {
            icon: Bell,
            label: "Action",
            value: pendingValidation.length
              ? formatCount(pendingValidation.length, "attente")
              : "À jour",
            attention: pendingValidation.length > 0,
          },
          { icon: CheckCircle2, label: "Terminés", value: completedBookings },
        ]}
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <ClientSurface className="max-md:hidden">
          <ClientSectionTitle
            title={nextCourse ? "Dossier prioritaire" : "Démarrer"}
            description={
              nextCourse
                ? "Le cours le plus proche à suivre."
                : `${totalBookings} demande${totalBookings > 1 ? "s" : ""} dans votre historique.`
            }
            action={
              <Button asChild variant="ghost" size="sm">
                <Link href="/client/cours">
                  Tous mes cours <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </Button>
            }
          />
          <div className="mt-4">
            {nextCourse ? (
              <div className="space-y-4">
                <div className="flex items-start gap-4 rounded-lg border border-[#E3E8F2] bg-white p-3">
                  <ProfessorImage
                    photoUrl={nextCourse.teacher.photoUrl}
                    name={
                      nextCourse.teacher.professionalName ||
                      nextCourse.teacher.fullName
                    }
                    size={60}
                    shape="circle"
                    verified={nextCourse.teacher.badgeVerified}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#111827]">
                      {nextCourseTeacherName}
                    </p>
                    <p className="text-sm text-[#64748B]">
                      {nextCourse.teacher.jobTitle || "Professeur Compétence"}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#111827]">
                      {nextCourse.subjectName} · {nextCourse.levelName}
                    </p>
                  </div>
                </div>
                <div className="grid gap-2 text-sm min-[560px]:grid-cols-2">
                  <ClientInfoPill
                    label={
                      nextCourse.scheduledDate
                        ? "Date prévue"
                        : "Date souhaitée"
                    }
                    value={
                      nextCourse.scheduledDate
                        ? formatDate(nextCourse.scheduledDate)
                        : nextCourse.startDate
                          ? formatDate(nextCourse.startDate)
                          : "À planifier"
                    }
                  />
                  <ClientInfoPill
                    label="Créneau"
                    value={
                      nextCourse.scheduledTime ||
                      nextCourse.preferredTime ||
                      "—"
                    }
                  />
                  <ClientInfoPill
                    label="Format"
                    value={
                      nextCourse.courseFormat === "HOME"
                        ? "À domicile"
                        : "En ligne"
                    }
                  />
                  <ClientInfoPill
                    label="Montant"
                    value={
                      <Money
                        amount={
                          nextCourse.totalClientPays || nextCourse.totalPrice
                        }
                      />
                    }
                    strong
                  />
                </div>
                <div className="flex flex-col gap-3 min-[560px]:flex-row min-[560px]:items-center min-[560px]:justify-between">
                  <p className="text-sm font-semibold text-[#111B4D]">
                    Statut : {formatClientBookingStatus(nextCourse.status)}
                  </p>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-11 w-full rounded-lg min-[640px]:w-auto"
                  >
                    <Link href={`/client/reservations/${nextCourse.id}`}>
                      Voir détails
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <div className="rounded-lg border border-[#E3E8F2] bg-white p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
                      <CalendarCheck className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-base font-semibold leading-6 text-[#111827]">
                        Aucun cours planifié
                      </p>
                      <p className="mt-1 text-sm font-medium leading-6 text-[#64748B]">
                        Choisissez un professeur, une date et un créneau. Le
                        paiement est sécurisé et confirmé côté serveur.
                      </p>
                    </div>
                  </div>
                  {recentBookings.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {recentBookings.slice(0, 2).map((booking) => (
                        <RecentBookingLine key={booking.id} booking={booking} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </ClientSurface>

        {/* Actions requises */}
        <ClientSurface>
          <ClientSectionTitle
            title={
              <span className="flex items-center gap-2">
                {pendingValidation.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-[#111B4D]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#111B4D]" />
                )}
                {pendingValidation.length > 0 ? "Actions requises" : "À suivre"}
              </span>
            }
            description={
              pendingValidation.length > 0
                ? "Ce qui mérite votre attention maintenant."
                : "Aucune action requise."
            }
          />
          <div className="mt-4 space-y-3">
            {pendingValidation.length === 0 ? (
              <div className="rounded-lg border border-[#E3E8F2] bg-white p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      Tout est à jour
                    </p>
                    <p className="mt-1 text-xs font-medium leading-5 text-[#64748B]">
                      Les confirmations après cours apparaîtront ici.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              pendingValidation.map((b) => (
                <ClientRecordCard key={b.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <ProfessorImage
                        photoUrl={b.teacher.photoUrl}
                        name={b.teacher.professionalName || b.teacher.fullName}
                        size="sm"
                        shape="circle"
                        verified={b.teacher.badgeVerified}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#111827]">
                          {b.subjectName} • {b.levelName}
                        </p>
                        <p className="truncate text-xs text-[#64748B]">
                          {b.teacher.professionalName || b.teacher.fullName}
                        </p>
                      </div>
                    </div>
                    <p className="shrink-0 text-xs font-semibold text-[#111B4D]">
                      À confirmer
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                    <Button
                      asChild
                      size="sm"
                      className="min-h-11 rounded-lg text-xs"
                    >
                      <Link
                        href={`/client/reservations/${b.id}?action=confirm`}
                      >
                        Confirmer
                      </Link>
                    </Button>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="min-h-11 rounded-lg text-xs"
                    >
                      <Link href={`/client/reservations/${b.id}?action=report`}>
                        Signaler
                      </Link>
                    </Button>
                  </div>
                </ClientRecordCard>
              ))
            )}
          </div>
        </ClientSurface>
      </div>
    </div>
  );
}

type DashboardTeacher = {
  id: string;
  fullName: string;
  professionalName: string | null;
  photoUrl: string | null;
  badgeVerified: boolean;
  jobTitle?: string | null;
};

async function ClientLoyaltyTeaser({
  clientId,
  now,
}: {
  clientId: string;
  now: Date;
}) {
  const loyaltyOverview = await getClientLoyaltyOverview(clientId, now);
  return (
    <Link
      href="/client/cadeaux"
      prefetch={false}
      className="group flex items-center justify-between gap-4 rounded-xl border border-[#E8D7A0] bg-white p-4 transition hover:border-[#C99820]"
      data-client-gift-teaser
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF9E8] text-[#9A6A00]">
          <Gift className="h-5 w-5" />
        </span>
        <span className="min-w-0">
          <strong className="block text-sm font-black text-[#111827]">
            {loyaltyOverview.activeReward
              ? `Votre cadeau de ${loyaltyOverview.activeReward.discountRate} % est prêt`
              : loyaltyOverview.programCompleted
                ? "Votre route cadeaux est complète"
                : `Encore ${loyaltyOverview.paymentsUntilNextGift} paiement${loyaltyOverview.paymentsUntilNextGift > 1 ? "s" : ""} avant votre prochain cadeau`}
          </strong>
          <span className="mt-1 block text-xs font-semibold text-[#64748B]">
            Suivez votre route animée et vos dates d’utilisation.
          </span>
        </span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 text-[#111B4D] transition group-hover:translate-x-1" />
    </Link>
  );
}

function ClientLoyaltyTeaserFallback() {
  return (
    <div
      className="flex min-h-[76px] items-center gap-3 rounded-xl border border-[#E8D7A0] bg-white p-4"
      role="status"
      aria-label="Chargement des cadeaux"
      data-client-gift-teaser-loading
    >
      <span className="h-11 w-11 shrink-0 animate-pulse rounded-xl bg-[#FFF9E8]" />
      <span className="min-w-0 flex-1 space-y-2">
        <span className="block h-3 w-2/3 animate-pulse rounded bg-[#EEF1F6]" />
        <span className="block h-2.5 w-1/2 animate-pulse rounded bg-[#F4F6F9]" />
      </span>
    </div>
  );
}

type DashboardNextCourse = {
  id: string;
  subjectName: string;
  levelName: string;
  scheduledDate: Date | null;
  startDate: Date | null;
  scheduledTime: string | null;
  preferredTime: string;
  totalClientPays: number;
  totalPrice: number;
  teacher: DashboardTeacher;
} | null;

type DashboardPendingValidation = {
  id: string;
  subjectName: string;
  levelName: string;
  teacher: DashboardTeacher;
} | null;

function ClientDashboardMobileSummary({
  nextCourse,
  pendingValidation,
  blockedFundsAmount,
  upcomingBookings,
  completedBookings,
}: {
  nextCourse: DashboardNextCourse;
  pendingValidation: DashboardPendingValidation;
  blockedFundsAmount: number;
  upcomingBookings: number;
  completedBookings: number;
}) {
  const focusTeacher =
    pendingValidation?.teacher ?? nextCourse?.teacher ?? null;
  const focusTeacherName = focusTeacher
    ? focusTeacher.professionalName || focusTeacher.fullName
    : "";
  const isConfirmation = Boolean(pendingValidation);
  const actionHref = pendingValidation
    ? `/client/reservations/${pendingValidation.id}?action=confirm`
    : nextCourse
      ? `/client/reservations/${nextCourse.id}`
      : null;
  const actionLabel = pendingValidation ? "Confirmer" : "Dossier";
  const title = pendingValidation
    ? "Cours à confirmer"
    : nextCourse
      ? nextCourse.subjectName
      : "Aucun cours planifié";
  const hint = pendingValidation
    ? `${pendingValidation.subjectName} · ${pendingValidation.levelName} · ${focusTeacherName}`
    : nextCourse
      ? `${focusTeacherName} · ${formatDashboardCourseDate(nextCourse)} · ${nextCourse.scheduledTime || nextCourse.preferredTime || "Créneau à confirmer"}`
      : "Choisissez l'un des trois parcours ci-dessus. Le moteur calcule le reste.";

  return (
    <ClientSurface
      compact
      className="rounded-lg border border-[#DDE3EE] p-3 md:hidden"
      data-client-dashboard-mobile-summary
    >
      <div className="flex min-w-0 items-start gap-3">
        {focusTeacher ? (
          <ProfessorImage
            photoUrl={focusTeacher.photoUrl}
            name={focusTeacherName}
            size={46}
            shape="circle"
            verified={focusTeacher.badgeVerified}
          />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
            <Search className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
            {isConfirmation
              ? "Action requise"
              : nextCourse
                ? "Prochain cours"
                : "Démarrage"}
          </p>
          <h2 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-5 text-[#111827]">
            {title}
          </h2>
          <p className="mt-0.5 line-clamp-2 text-xs font-medium leading-5 text-[#64748B]">
            {hint}
          </p>
        </div>
        {actionHref && (
          <Button
            asChild
            size="sm"
            className="min-h-10 shrink-0 rounded-lg bg-[#111B4D] px-3 text-white hover:bg-[#1E2A78]"
          >
            <Link href={actionHref}>{actionLabel}</Link>
          </Button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <ClientInfoPill
          label="Fonds"
          value={formatFCFACompact(blockedFundsAmount)}
          strong={blockedFundsAmount > 0}
        />
        <ClientInfoPill
          label="À venir"
          value={upcomingBookings}
          strong={upcomingBookings > 0}
        />
        <ClientInfoPill
          label="Terminés"
          value={completedBookings}
          strong={completedBookings > 0}
        />
      </div>
    </ClientSurface>
  );
}

function formatDashboardCourseDate(course: NonNullable<DashboardNextCourse>) {
  if (course.scheduledDate) return formatDate(course.scheduledDate);
  if (course.startDate) return formatDate(course.startDate);
  return "Date à confirmer";
}

type DashboardBookingLine = {
  id: string;
  reference: string;
  status: string;
  subjectName: string;
  levelName: string;
  createdAt: Date;
  teacher: {
    fullName: string;
    professionalName: string | null;
    photoUrl: string | null;
    badgeVerified: boolean;
  };
};

function RecentBookingLine({ booking }: { booking: DashboardBookingLine }) {
  const teacherName =
    booking.teacher.professionalName || booking.teacher.fullName;
  return (
    <Link
      href={`/client/reservations/${booking.id}`}
      className="flex items-center gap-3 rounded-lg border border-[#E3E8F2] bg-white px-3 py-2 transition hover:border-[#111B4D]"
    >
      <ProfessorImage
        photoUrl={booking.teacher.photoUrl}
        name={teacherName}
        size="sm"
        shape="circle"
        verified={booking.teacher.badgeVerified}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#111827]">
          {booking.subjectName} · {booking.levelName}
        </span>
        <span className="block truncate text-xs font-medium text-[#64748B]">
          {formatClientBookingStatus(booking.status)} ·{" "}
          {formatDate(booking.createdAt)}
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B]" />
    </Link>
  );
}

function formatCount(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function compareDateAsc(
  a: Date | null | undefined,
  b: Date | null | undefined,
) {
  const left = a?.getTime() ?? Number.POSITIVE_INFINITY;
  const right = b?.getTime() ?? Number.POSITIVE_INFINITY;
  return left - right;
}

function compareDateDesc(
  a: Date | null | undefined,
  b: Date | null | undefined,
) {
  const left = a?.getTime() ?? 0;
  const right = b?.getTime() ?? 0;
  return right - left;
}

function formatClientBookingStatus(status: string) {
  return CLIENT_BOOKING_STATUS_LABELS[status] ?? "Suivi en cours";
}

function getFirstName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Client";
  const first = parts[0].toLowerCase().replace(/\./g, "");
  if (
    ["m", "mr", "mme", "mlle", "monsieur", "madame"].includes(first) &&
    parts[1]
  ) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function formatFCFACompact(amount: number) {
  return `${amount.toLocaleString("fr-FR")} F CFA`;
}
