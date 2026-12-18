"use client";

import Link from "next/link";
import type { PaymentStatus } from "@prisma/client";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ExternalLink,
  Filter,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { ClientEmptyState, ClientRecordCard, ClientSurface } from "@/components/shared/client-page-primitives";
import { ProfessorImage } from "@/components/shared/professor-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatDateTime, timeAgo } from "@/lib/format";
import { notificationChannelLabel, notificationTypeLabel, priorityLabel } from "@/lib/platform-labels";
import { ClientNotificationActions } from "./actions-client";

type ClientNotification = {
  id: string;
  title: string;
  message: string;
  type: string;
  channel: string;
  status: string;
  priority: string;
  read: boolean;
  link: string | null;
  actionLabel: string | null;
  bookingId: string | null;
  createdAt: string;
  sentAt: string | null;
  readAt: string | null;
  confirmedAt: string | null;
};

type NotificationBooking = {
  id: string;
  reference: string;
  subjectName: string;
  levelName: string;
  startDate: string | null;
  scheduledDate: string | null;
  scheduledTime: string | null;
  preferredTime: string | null;
  paymentStatus: PaymentStatus;
  teacher: {
    id: string;
    fullName: string;
    professionalName: string | null;
    photoUrl: string | null;
    badgeVerified: boolean;
  };
};

type FilterKey = "all" | "unread" | "urgent" | "booking" | "payment" | "teacher" | "dispute";

const filterOptions: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Toutes" },
  { key: "unread", label: "Non lues" },
  { key: "urgent", label: "Urgentes" },
  { key: "booking", label: "Réservations" },
  { key: "payment", label: "Paiements" },
  { key: "teacher", label: "Professeur" },
  { key: "dispute", label: "Litiges" },
];

const statusLabel: Record<string, string> = {
  CREATED: "Créée",
  SENT: "Envoyée",
  FAILED: "Échouée",
  SEEN: "Vue",
  CONFIRMED: "Confirmée",
  EXPIRED: "Expirée",
  RELAUNCHED: "Relancée",
};

const clientPaymentStatusLabel: Record<string, string> = {
  FAILED: "Paiement à finaliser",
  RECEIVED: "Paiement reçu",
  BLOCKED: "Paiement sécurisé",
  VALIDATED: "Cours validé",
  TO_PAY_TEACHER: "Traitement service client",
  TEACHER_PAID: "Cours clôturé",
  DISPUTED: "Litige en cours",
  REFUND_PENDING: "Remboursement en traitement",
  PARTIAL_REFUND_PENDING: "Remboursement partiel en traitement",
  REFUNDED: "Remboursé",
  PARTIALLY_REFUNDED: "Remboursement partiel",
  RETAINED: "Frais appliqués",
};

const paymentTypes = new Set(["PAYMENT_PENDING", "PAYMENT_RECEIVED", "BLOCKED_FUNDS", "FUNDS_BLOCKED", "PAYMENT_TO_RELEASE", "REFUND"]);
const teacherTypes = new Set(["TEACHER_ASSIGNED", "TEACHER_REPLACED", "REPLACEMENT"]);
const bookingTypes = new Set(["NEW_BOOKING", "BOOKING_CONFIRMED", "REMINDER", "COURSE_CONFIRMATION"]);
const disputeTypes = new Set(["DISPUTE", "DISPUTE_OPENED"]);

export function ClientNotificationCenter({
  managedMode = false,
  notifications,
  bookings,
}: {
  managedMode?: boolean;
  notifications: ClientNotification[];
  bookings: NotificationBooking[];
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const bookingsById = useMemo(() => new Map(bookings.map((booking) => [booking.id, booking])), [bookings]);
  const counts = useMemo(() => {
    const unread = notifications.filter((notification) => !notification.read).length;
    const urgent = notifications.filter((notification) => ["URGENT", "CRITICAL"].includes(notification.priority) && !notification.read).length;
    const payments = notifications.filter((notification) => paymentTypes.has(notification.type)).length;
    const teachers = notifications.filter((notification) => teacherTypes.has(notification.type)).length;
    const booking = notifications.filter((notification) => Boolean(notification.bookingId) || bookingTypes.has(notification.type)).length;
    const dispute = notifications.filter((notification) => disputeTypes.has(notification.type)).length;
    return { unread, urgent, payments, teachers, booking, dispute };
  }, [notifications]);
  const filterCounts: Record<FilterKey, number> = {
    all: notifications.length,
    unread: counts.unread,
    urgent: counts.urgent,
    booking: counts.booking,
    payment: counts.payments,
    teacher: counts.teachers,
    dispute: counts.dispute,
  };
  const priorityNotification = useMemo(() => {
    return (
      notifications.find((notification) => !notification.read && ["CRITICAL", "URGENT"].includes(notification.priority)) ??
      notifications.find((notification) => !notification.read) ??
      notifications[0] ??
      null
    );
  }, [notifications]);
  const filteredNotifications = useMemo(() => {
    const normalizedQuery = normalize(query);
    return notifications.filter((notification) => {
      const booking = notification.bookingId ? bookingsById.get(notification.bookingId) ?? null : null;
      const teacherName = booking?.teacher.professionalName || booking?.teacher.fullName || "";
      const searchable = [
        notification.title,
        notification.message,
        notification.type,
        notificationTypeLabel(notification.type),
        notification.priority,
        priorityLabel(notification.priority),
        notification.status,
        statusLabel[notification.status] ?? notification.status,
        notificationChannelLabel(notification.channel),
        booking?.reference,
        booking?.subjectName,
        booking?.levelName,
        teacherName,
        booking ? formatClientPaymentStatus(booking.paymentStatus) : "",
      ].filter(Boolean).join(" ");

      const matchesQuery = !normalizedQuery || normalize(searchable).includes(normalizedQuery);
      const matchesFilter =
        filter === "all" ||
        (filter === "unread" && !notification.read) ||
        (filter === "urgent" && ["URGENT", "CRITICAL"].includes(notification.priority)) ||
        (filter === "booking" && (Boolean(notification.bookingId) || bookingTypes.has(notification.type))) ||
        (filter === "payment" && paymentTypes.has(notification.type)) ||
        (filter === "teacher" && teacherTypes.has(notification.type)) ||
        (filter === "dispute" && disputeTypes.has(notification.type));

      return matchesQuery && matchesFilter;
    });
  }, [bookingsById, filter, notifications, query]);
  const groupedNotifications = useMemo(() => groupNotificationsByDate(filteredNotifications), [filteredNotifications]);
  const activeFilterLabel = filterOptions.find((option) => option.key === filter)?.label ?? "Toutes";
  const hasQuery = query.trim().length > 0;
  const hasActiveRefinement = hasQuery || filter !== "all";

  return (
    <div className="space-y-4">
      <PriorityNotificationCard
        notification={priorityNotification}
        booking={priorityNotification?.bookingId ? bookingsById.get(priorityNotification.bookingId) ?? null : null}
      />

      <ClientSurface compact className="space-y-3 rounded-lg border border-[#DDE3EE] p-2.5 min-[640px]:p-3.5" data-client-notification-filterbar>
          <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_auto_auto] lg:items-center">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher une alerte"
                className="h-12 rounded-lg border-[#D8DEE9] bg-white pl-9 pr-10 text-sm font-medium focus:border-[#111B4D] focus:ring-[#111B4D]"
                data-client-notification-search
              />
              {hasQuery && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#64748B] transition hover:bg-white hover:text-[#111B4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111B4D]"
                  aria-label="Effacer la recherche"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            <div className="flex min-h-11 items-center gap-2 rounded-lg border border-[#E3E8F2] bg-white px-3 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              <Filter className="h-4 w-4" />
              <span className="min-w-0 truncate">{activeFilterLabel}</span>
              <span className="shrink-0 text-[#111B4D]">{filteredNotifications.length}</span>
            </div>
            {hasActiveRefinement && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
                className="min-h-11 w-full rounded-lg text-xs lg:w-auto"
              >
                <X className="mr-1.5 h-3.5 w-3.5" />
                Réinitialiser
              </Button>
            )}
          </div>
          <div
            data-client-notification-filter-rail
            className="-mx-1 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-1 pb-0.5 min-[900px]:mx-0 min-[900px]:grid min-[900px]:grid-cols-7 min-[900px]:overflow-visible min-[900px]:px-0 min-[900px]:pb-0"
            aria-label="Filtres notifications"
          >
            {filterOptions.map((option) => (
              <Button
                key={option.key}
                type="button"
                size="sm"
                variant={filter === option.key ? "default" : "outline"}
                onClick={() => setFilter(option.key)}
                aria-pressed={filter === option.key}
                className="min-h-11 min-w-[8rem] shrink-0 snap-start justify-center rounded-lg px-2 text-xs min-[900px]:min-w-0 sm:px-3"
              >
                <span className="min-w-0 truncate">{option.label}</span>
                <span className={filter === option.key ? "shrink-0 rounded-md bg-white px-1.5 py-0.5 text-xs text-[#111B4D]" : "shrink-0 rounded-md border border-[#E3E8F2] bg-white px-1.5 py-0.5 text-xs text-[#64748B]"}>
                  {filterCounts[option.key]}
                </span>
              </Button>
            ))}
          </div>
      </ClientSurface>

      {notifications.length === 0 ? (
        <ClientEmptyState
          icon={Bell}
          title="Aucune notification"
          description="Les confirmations de cours, les paiements et les messages du service client apparaîtront ici."
          action={
            <Button asChild size="sm" className="min-h-11 rounded-lg">
              <Link href={managedMode ? "/demande-cours" : "/client/rechercher"}>{managedMode ? "Demander un cours" : "Trouver un professeur"} <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          }
        />
      ) : filteredNotifications.length === 0 ? (
        <ClientEmptyState icon={Search} title="Aucun résultat" description="Essayez un autre filtre ou une autre recherche." compact />
      ) : (
        <div className="space-y-4" aria-live="polite" data-client-notification-results>
          {groupedNotifications.map((group) => (
            <section key={group.key} data-client-notification-group className="space-y-2.5">
              <div className="flex min-h-9 items-center justify-between gap-3 border-b border-[#E3E8F2] bg-white pb-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{group.label}</h2>
                <span className="rounded-lg border border-[#D8DEE9] bg-white px-2.5 py-1 text-xs font-semibold text-[#111B4D]">
                  {formatCount(group.items.length, "message")}
                </span>
              </div>
              <div className="space-y-2.5">
                {group.items.map((notification) => (
                  <NotificationCard
                    key={notification.id}
                    notification={notification}
                    booking={notification.bookingId ? bookingsById.get(notification.bookingId) ?? null : null}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationCard({
  notification,
  booking,
}: {
  notification: ClientNotification;
  booking: NotificationBooking | null;
}) {
  const teacherName = booking?.teacher.professionalName || booking?.teacher.fullName || "Professeur Compétence";
  const href = notification.link || (booking ? `/client/reservations/${booking.id}` : null);
  const actionLabel = notification.actionLabel || (booking ? "Voir réservation" : "Ouvrir");
  const showPriorityLabel = ["URGENT", "CRITICAL", "IMPORTANT"].includes(notification.priority);

  return (
    <ClientRecordCard
      data-client-notification-card
      className={`overflow-hidden rounded-lg ${
        notification.read
          ? "border-[#E3E8F2] bg-white"
          : "border-[#111B4D] bg-white"
      }`}
    >
      <div className="relative grid gap-3 p-3 min-[720px]:grid-cols-[minmax(0,1fr)_12rem] min-[720px]:items-start sm:p-4">
        {!notification.read && <span className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#111B4D] sm:inset-y-4" />}
        <div className="flex min-w-0 gap-3 pl-1">
          {booking ? (
            <ProfessorImage
              photoUrl={booking.teacher.photoUrl}
              name={teacherName}
              size={44}
              shape="circle"
              verified={booking.teacher.badgeVerified}
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#DDE6F7] bg-white text-[#111B4D]">
              <Bell className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {!notification.read && <span className="h-2.5 w-2.5 rounded-full bg-[#111B4D]" aria-label="Notification non lue" />}
              <h2 className="min-w-0 text-sm font-semibold leading-5 text-[#111827]">{notification.title}</h2>
              {!notification.read && <span className="text-xs font-semibold text-[#111B4D]">Nouveau</span>}
              {showPriorityLabel && <span className="text-xs font-semibold text-[#111B4D]">{priorityLabel(notification.priority)}</span>}
            </div>
            <p className="mt-1 break-words text-xs font-semibold leading-5 text-[#64748B]">
              {notificationTypeLabel(notification.type)} · {notificationChannelLabel(notification.channel)} · {statusLabel[notification.status] ?? notification.status}
            </p>
            <p className="mt-2 line-clamp-3 whitespace-pre-line break-words text-sm leading-5 text-[#475569] sm:leading-6">{notification.message}</p>
            {booking && <BookingNotificationPreview booking={booking} teacherName={teacherName} />}
            <p className="mt-2 break-words text-xs font-medium leading-5 text-[#64748B]">
              {formatDateTime(notification.createdAt)} · {timeAgo(notification.createdAt)}
              {notification.readAt ? ` · lu le ${formatDateTime(notification.readAt)}` : ""}
              {notification.confirmedAt ? ` · confirmé le ${formatDateTime(notification.confirmedAt)}` : ""}
            </p>
          </div>
        </div>

        <div className="grid min-w-0 shrink-0 grid-cols-1 gap-2 min-[460px]:grid-cols-2 min-[720px]:grid-cols-1">
          {href && (
            <Button asChild variant={notification.read ? "outline" : "default"} size="sm" className="min-h-11 w-full rounded-lg">
              <Link href={href}>{actionLabel} <ExternalLink className="ml-1.5 h-3.5 w-3.5" /></Link>
            </Button>
          )}
          <ClientNotificationActions mode="row" id={notification.id} read={notification.read} status={notification.status} />
        </div>
      </div>
    </ClientRecordCard>
  );
}

function PriorityNotificationCard({
  notification,
  booking,
}: {
  notification: ClientNotification | null;
  booking: NotificationBooking | null;
}) {
  if (!notification) {
    return (
      <div className="rounded-lg border border-[#E3E8F2] bg-white p-4 max-md:hidden" data-client-notification-priority-card>
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white text-[#111B4D] ring-1 ring-[#DDE6F7]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111827]">Tout est à jour</p>
            <p className="mt-1 text-sm leading-6 text-[#64748B]">
              Vous n'avez aucune notification active. Les confirmations, paiements et messages importants apparaîtront ici.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const urgent = ["URGENT", "CRITICAL"].includes(notification.priority);
  const teacherName = booking?.teacher.professionalName || booking?.teacher.fullName || "Professeur Compétence";
  const href = notification.link || (booking ? `/client/reservations/${booking.id}` : null);

  return (
    <div className={`overflow-hidden rounded-lg border p-3 sm:p-4 ${
      urgent ? "border-[#111B4D] bg-white" : "border-[#DDE6F7] bg-white"
    } max-md:hidden`} data-client-notification-priority-card>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
            urgent ? "bg-[#111B4D] text-white" : "bg-[#111B4D] text-white"
          }`}>
            {urgent ? <AlertTriangle className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              {urgent ? "À traiter en priorité" : notification.read ? "Dernière information" : "Nouvelle information"}
            </p>
            <h2 className="mt-1 line-clamp-2 break-words text-base font-semibold tracking-normal text-[#111827] sm:text-lg">{notification.title}</h2>
            <p className="mt-1 line-clamp-2 break-words text-sm leading-5 text-[#64748B] sm:leading-6">{notification.message}</p>
            <div className="mt-2 flex flex-col gap-1 text-xs font-semibold text-[#111B4D] min-[520px]:flex-row min-[520px]:flex-wrap min-[520px]:items-center min-[520px]:gap-x-3">
              <span>Priorité : {priorityLabel(notification.priority)}</span>
              <span>Type : {notificationTypeLabel(notification.type)}</span>
              {booking && <span className="break-words">Réservation : {booking.reference} - {teacherName}</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2 lg:min-w-56">
          {href && (
            <Button asChild size="sm" className="h-11 w-full rounded-lg">
              <Link href={href}>
                {notification.actionLabel || "Ouvrir le dossier"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
          <p className="line-clamp-1 text-xs font-semibold leading-5 text-[#64748B] lg:text-right">
            {formatDateTime(notification.createdAt)} · {timeAgo(notification.createdAt)}
          </p>
        </div>
      </div>
    </div>
  );
}

function BookingNotificationPreview({ booking, teacherName }: { booking: NotificationBooking; teacherName: string }) {
  const dateLabel = booking.scheduledDate
    ? formatDate(booking.scheduledDate)
    : booking.startDate
      ? `${formatDate(booking.startDate)} (souhaitée)`
      : null;
  const timeLabel = booking.scheduledTime || booking.preferredTime || "Créneau à confirmer";

  return (
    <div className="mt-2 rounded-lg border border-[#E3E8F2] bg-white p-2.5 sm:mt-3 sm:p-3">
      <div className="flex flex-col gap-2 min-[520px]:flex-row min-[520px]:items-start min-[520px]:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{booking.reference}</p>
          <p className="mt-1 break-words text-sm font-semibold text-[#111827]">{booking.subjectName} · {booking.levelName}</p>
        </div>
        <p className="w-fit shrink-0 rounded-lg border border-[#D8DEE9] bg-white px-2 py-1 text-xs font-semibold text-[#111B4D]">{formatClientPaymentStatus(booking.paymentStatus)}</p>
      </div>
      <div className="mt-2 grid gap-2 text-xs font-semibold text-[#475569] min-[420px]:grid-cols-2">
        <p className="break-words rounded-lg border border-[#E3E8F2] bg-white px-3 py-1.5">{teacherName}</p>
        <p className="break-words rounded-lg border border-[#E3E8F2] bg-white px-3 py-1.5">{dateLabel ? `${dateLabel} · ${timeLabel}` : timeLabel}</p>
      </div>
      {booking.teacher.badgeVerified && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#111B4D]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Professeur vérifié
        </p>
      )}
    </div>
  );
}

function formatCount(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function groupNotificationsByDate(notifications: ClientNotification[]) {
  const groups: Array<{ key: string; label: string; items: ClientNotification[] }> = [];

  for (const notification of notifications) {
    const date = new Date(notification.createdAt);
    const key = Number.isNaN(date.getTime()) ? "unknown" : date.toISOString().slice(0, 10);
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = {
        key,
        label: getNotificationDateLabel(date),
        items: [],
      };
      groups.push(group);
    }
    group.items.push(notification);
  }

  return groups;
}

function getNotificationDateLabel(date: Date) {
  if (Number.isNaN(date.getTime())) return "Date à confirmer";
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (isSameCalendarDay(date, today)) return "Aujourd'hui";
  if (isSameCalendarDay(date, yesterday)) return "Hier";
  return formatDate(date);
}

function isSameCalendarDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
}

function formatClientPaymentStatus(status: string) {
  return clientPaymentStatusLabel[status] ?? "Suivi paiement";
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
