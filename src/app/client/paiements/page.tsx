import { managedCoursesEnabled } from "@/lib/managed-courses-core";
import { formatQuantity } from "@/lib/format";
import Link from "next/link";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  CLIENT_COMMAND_CENTERS_ENABLED,
  ClientCompactFacts,
  ClientInfoPill,
  ClientPageHeader,
  ClientProcessTracker,
  ClientRecordStatusLine,
  ClientSurface,
} from "@/components/shared/client-page-primitives";
import { Money } from "@/components/shared/money";
import { ProfessorImage } from "@/components/shared/professor-image";
import { JekoHostedCheckoutPreview } from "@/components/shared/jeko-hosted-checkout-preview";
import { PaymentMethodLogo } from "@/components/shared/payment-method-logo";
import { Button } from "@/components/ui/button";
import { formatFCFA, formatFCFAShort, formatDate } from "@/lib/format";
import { ACTIVE_PAYMENT_METHODS } from "@/lib/payment-methods";
import { ExternalLink, ShieldCheck, Search, LockKeyhole, CalendarCheck, Clock3, CheckCircle2 } from "lucide-react";
import { hasVerifiedPayDunyaClientPayment } from "@/lib/payment-security";
import { CLIENT_PAYMENT_PAGE_SIZE, getClientPaymentLedgerPage } from "@/lib/client-payment-ledger";
import { clientPaymentChannelLabel } from "@/lib/client-payment-display";
import { PaymentHistoryClient, type ClientPaymentHistoryItem } from "./payment-history-client";

export const dynamic = "force-dynamic";

export const metadata = { title: "Mes paiements" };

export default async function PaiementsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await getSessionUser();
  if (!user) return null;
  const params = await searchParams;
  const pageNumber = Math.max(1, Math.min(10000, Number.parseInt(params.page ?? "1", 10) || 1));

  const [ledger, pendingPaymentBookings] = await Promise.all([
    getClientPaymentLedgerPage(user.id, pageNumber),
    db.booking.findMany({
      where: {
        clientId: user.id,
        status: "PENDING_PAYMENT",
        paymentStatus: "FAILED",
        isQuoteOnly: false,
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        reference: true,
        subjectName: true,
        levelName: true,
        startDate: true,
        scheduledDate: true,
        totalClientPays: true,
        totalPrice: true,
        courseAmount: true,
        transportFee: true,
        paymentServiceFeeAmount: true,
        paymentProvider: true,
        paymentMethod: true,
        paydunyaCheckoutUrl: true,
        teacher: { select: { fullName: true, professionalName: true, photoUrl: true, badgeVerified: true } },
      },
    }),
  ]);
  const rawTransactions = ledger.ids.length ? await db.transaction.findMany({
    where: { id: { in: ledger.ids } },
    include: {
      rescheduleRequest: {
        select: {
          paymentProvider: true,
          feeAmount: true,
          paymentServiceFeeAmount: true,
          totalToPay: true,
        },
      },
      booking: {
        select: {
          id: true, reference: true, subjectName: true, levelName: true, schoolProgram: true,
          startDate: true, scheduledDate: true, paymentStatus: true, totalClientPays: true, totalPrice: true,
          courseAmount: true, transportFee: true, paymentServiceFeeAmount: true,
          paydunyaStatus: true, paydunyaVerifiedAt: true,
          paymentProvider: true, providerPaymentStatus: true, paymentVerifiedAt: true,
          transactions: {
            where: { type: "CLIENT_PAYMENT" },
            select: { type: true, status: true, amount: true },
          },
          teacher: { select: { id: true, fullName: true, professionalName: true, photoUrl: true, badgeVerified: true } },
        },
      },
    },
  }) : [];
  const transactionOrder = new Map(ledger.ids.map((id, index) => [id, index]));
  const transactions = rawTransactions
    .filter((transaction) => hasVerifiedPayDunyaClientPayment(transaction.booking))
    .sort((a, b) => (transactionOrder.get(a.id) ?? 0) - (transactionOrder.get(b.id) ?? 0));

  const totalDepense = ledger.totalSpent;
  const fondsBloques = ledger.totalBlocked;
  const totalRembourse = ledger.totalRefunded;
  const lastSecureTransactionSource = transactions[0] ?? null;
  const lastSecureTransaction = lastSecureTransactionSource
    ? {
        ...lastSecureTransactionSource,
        effectivePaymentProvider: transactionPaymentProvider(lastSecureTransactionSource),
      }
    : null;
  const priorityPendingBooking = pendingPaymentBookings[0] ?? null;
  const paymentHistory: ClientPaymentHistoryItem[] = transactions.map((transaction) => ({
    id: transaction.id,
    reference: transaction.reference,
    type: transaction.type,
    status: transaction.status,
    amount: transaction.amount,
    method: transaction.method,
    createdAt: transaction.createdAt.toISOString(),
    paymentProvider: transactionPaymentProvider(transaction),
    booking: {
      id: transaction.booking.id,
      reference: transaction.booking.reference,
      subjectName: transaction.booking.subjectName,
      levelName: transaction.booking.levelName,
      startDate: transaction.booking.startDate?.toISOString() ?? null,
      scheduledDate: transaction.booking.scheduledDate?.toISOString() ?? null,
      courseAmount: transaction.type === "RESCHEDULE_FEE"
        ? transaction.rescheduleRequest?.feeAmount ?? transaction.amount
        : transaction.booking.courseAmount,
      transportFee: transaction.type === "RESCHEDULE_FEE" ? 0 : transaction.booking.transportFee,
      paymentServiceFeeAmount: transaction.type === "RESCHEDULE_FEE"
        ? transaction.rescheduleRequest?.paymentServiceFeeAmount ?? 0
        : transaction.booking.paymentServiceFeeAmount,
      totalClientPays: transaction.type === "RESCHEDULE_FEE"
        ? transaction.rescheduleRequest?.totalToPay ?? transaction.amount
        : transaction.booking.totalClientPays,
      paymentProvider: transaction.booking.paymentProvider ?? (transaction.booking.paydunyaVerifiedAt ? "PAYDUNYA" : "JEKO"),
      teacher: {
        fullName: transaction.booking.teacher.fullName,
        professionalName: transaction.booking.teacher.professionalName,
        photoUrl: transaction.booking.teacher.photoUrl,
        badgeVerified: transaction.booking.teacher.badgeVerified,
      },
    },
  }));

  return (
    <div className="space-y-5">
      <ClientPageHeader
        eyebrow="Paiements"
        title={managedCoursesEnabled() ? "Anciens paiements" : "Paiements"}
        description={managedCoursesEnabled() ? "Historique des réservations réglées en ligne. Les nouveaux cours sont réglés auprès de Compétence selon votre échéancier." : undefined}
        showBack={false}
      />

      {(pageNumber === 1 || priorityPendingBooking) && (
        <PaymentMobilePriorityCard
          totalDepense={totalDepense}
          fondsBloques={fondsBloques}
          totalRembourse={totalRembourse}
          pendingCount={pendingPaymentBookings.length}
          priorityPendingBooking={priorityPendingBooking}
          lastSecureTransaction={lastSecureTransaction}
        />
      )}

      {CLIENT_COMMAND_CENTERS_ENABLED && (
      <div className="max-md:hidden">
        <PaymentCommandCenter
          totalDepense={totalDepense}
          fondsBloques={fondsBloques}
          totalRembourse={totalRembourse}
          pendingCount={pendingPaymentBookings.length}
          priorityPendingBooking={priorityPendingBooking}
          lastSecureTransaction={lastSecureTransaction}
        />
      </div>
      )}

      {pendingPaymentBookings.length > 0 && (
        <PendingPaymentsPanel bookings={pendingPaymentBookings} />
      )}

      {ledger.totalCount === 0 && pendingPaymentBookings.length === 0 ? (
        <PaymentEmptyState />
      ) : ledger.totalCount > 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-[#52627A]">Historique vérifié · page {pageNumber} sur {Math.ceil(ledger.totalCount / CLIENT_PAYMENT_PAGE_SIZE)}. La recherche filtre cette page.</p>
          <PaymentHistoryClient transactions={paymentHistory} />
          {ledger.totalCount > CLIENT_PAYMENT_PAGE_SIZE && (
            <nav className="flex items-center justify-between gap-3 text-sm font-semibold text-[#111B4D]" aria-label="Pages des paiements">
              {pageNumber > 1 ? <Link href={`/client/paiements?page=${pageNumber - 1}`}>Précédent</Link> : <span />}
              <span>Page {pageNumber}</span>
              {pageNumber * CLIENT_PAYMENT_PAGE_SIZE < ledger.totalCount ? <Link href={`/client/paiements?page=${pageNumber + 1}`}>Suivant</Link> : <span />}
            </nav>
          )}
        </div>
      ) : (
        <ClientSurface compact className="p-4">
          <div className="flex min-w-0 flex-col gap-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Historique vérifié</p>
              <h2 className="mt-1 text-base font-semibold leading-6 text-[#111827]">Aucun paiement serveur confirmé</h2>
              <p className="mt-1 text-sm font-medium leading-6 text-[#52627A]">
                Vos demandes ci-dessus restent en brouillon jusqu'à la confirmation serveur du prestataire de paiement.
              </p>
            </div>
            <Button asChild variant="outline" className="min-h-11 rounded-lg border-[#CAD7F2] bg-white text-[#111B4D] hover:border-[#111B4D] hover:bg-white">
              <Link href="/client/reservations">Voir mes réservations</Link>
            </Button>
          </div>
        </ClientSurface>
      )}
    </div>
  );
}

function PaymentMobilePriorityCard({
  totalDepense,
  fondsBloques,
  totalRembourse,
  pendingCount,
  priorityPendingBooking,
  lastSecureTransaction,
}: PaymentCommandCenterProps) {
  const pendingBooking = priorityPendingBooking;
  const hasPending = Boolean(pendingBooking);
  const actionHref = pendingBooking
    ? `/client/reservations/${pendingBooking.id}?payment=pending`
    : lastSecureTransaction
      ? `/client/reservations/${lastSecureTransaction.booking.id}`
      : managedCoursesEnabled() ? "/demande-cours" : "/client/rechercher";
  const amountLabel = pendingBooking
    ? formatFCFA(getPendingBookingAmount(pendingBooking))
    : lastSecureTransaction
      ? formatFCFA(lastSecureTransaction.amount)
      : "Aucun paiement en attente";
  const actionLabel = pendingBooking ? "Payer via Jèko" : lastSecureTransaction ? "Voir le dossier" : managedCoursesEnabled() ? "Demander un cours" : "Réserver";
  const eyebrow = pendingBooking
    ? "À payer maintenant"
    : lastSecureTransaction
      ? "Dernier mouvement"
      : "Caisse Jèko";
  const hint = pendingBooking
    ? `${pendingBooking.reference} · Boutique Compétence sur Jèko`
    : lastSecureTransaction
      ? `${formatDate(lastSecureTransaction.createdAt)} · ${paymentProviderLabel(lastSecureTransaction.effectivePaymentProvider)} · ${clientPaymentChannelLabel(lastSecureTransaction.method)}`
      : "Jèko active la réservation uniquement après confirmation serveur.";

  return (
    <ClientSurface
      compact
      className="overflow-hidden rounded-xl border border-[#111B4D] bg-[#111B4D] p-0 text-white"
      data-client-payment-mobile-priority
      data-client-payment-app-hero
    >
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#111B4D]">
            {hasPending ? <Clock3 className="h-5 w-5" /> : fondsBloques > 0 ? <LockKeyhole className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </span>
          <p className="mt-5 text-[11px] font-black uppercase tracking-[0.18em] text-[#C7D2FE]">{eyebrow}</p>
          <h2 className="mt-2 text-3xl font-black leading-none tracking-[-0.04em] sm:text-5xl" data-client-payment-hero-amount>{amountLabel}</h2>
          <p className="mt-3 max-w-xl text-sm font-semibold leading-6 text-[#E0E7FF]">{hint}</p>
          <p className="mt-2 text-xs font-bold text-[#C7D2FE]">
            Aucun professeur n'est notifié avant confirmation serveur.
          </p>
        </div>
        <Button asChild className="min-h-12 w-full rounded-xl bg-white px-5 text-[#111B4D] hover:bg-[#EEF2FF] min-[520px]:w-auto">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-white/15 bg-white/5 p-4 sm:px-6">
        <ClientInfoPill label="Payé" value={formatFCFAShort(totalDepense)} strong={totalDepense > 0} />
        <ClientInfoPill label="Bloqué" value={formatFCFAShort(fondsBloques)} strong={fondsBloques > 0} />
        <ClientInfoPill label="Attente" value={pendingCount} strong={pendingCount > 0} />
      </div>

      <details className="border-t border-white/15 bg-white px-4 py-3 text-[#111B4D] sm:px-6">
        <summary className="cursor-pointer text-sm font-semibold">Moyens de paiement acceptés</summary>
        <div className="mt-3 flex min-w-0 gap-2 overflow-x-auto" data-client-payment-method-rail aria-label="Moyens de paiement Jèko disponibles">
          {ACTIVE_PAYMENT_METHODS.map((method) => (
            <PaymentMethodLogo key={method} method={method} className="h-10 w-28 shrink-0 rounded-lg" />
          ))}
        </div>
      </details>

      {totalRembourse > 0 && (
        <p className="border-t border-white/15 px-4 py-3 text-xs font-semibold text-[#E0E7FF] sm:px-6">
          Remboursé : {formatFCFA(totalRembourse)}
        </p>
      )}
    </ClientSurface>
  );
}

type PaymentCommandCenterProps = {
  totalDepense: number;
  fondsBloques: number;
  totalRembourse: number;
  pendingCount: number;
  priorityPendingBooking: PendingPaymentBooking | null;
  lastSecureTransaction: {
    amount: number;
    method: string | null;
    createdAt: Date;
    booking: {
      id: string;
      reference: string;
      subjectName: string;
      levelName: string;
      paymentProvider: string | null;
      paydunyaVerifiedAt: Date | null;
    };
    effectivePaymentProvider: string | null;
  } | null;
};

function PaymentCommandCenter({
  totalDepense,
  fondsBloques,
  totalRembourse,
  pendingCount,
  priorityPendingBooking,
  lastSecureTransaction,
}: PaymentCommandCenterProps) {
  const pendingBooking = priorityPendingBooking;
  const hasPending = Boolean(pendingBooking);
  const latestLabel = lastSecureTransaction
    ? `${formatDate(lastSecureTransaction.createdAt)} · ${paymentProviderLabel(lastSecureTransaction.effectivePaymentProvider)} · ${clientPaymentChannelLabel(lastSecureTransaction.method)}`
    : "Aucun mouvement confirmé";
  const actionHref = pendingBooking
    ? `/client/reservations/${pendingBooking.id}?payment=pending`
    : lastSecureTransaction
      ? `/client/reservations/${lastSecureTransaction.booking.id}`
      : managedCoursesEnabled() ? "/demande-cours" : "/client/rechercher";
  const actionLabel = pendingBooking
    ? "Payer via Jèko"
    : lastSecureTransaction
      ? "Ouvrir le dernier dossier"
      : managedCoursesEnabled() ? "Demander un cours" : "Trouver un professeur";

  return (
    <ClientSurface compact className="overflow-hidden rounded-lg border border-[#DDE3EE] p-0" data-client-payment-command-center>
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
        <div className="min-w-0 space-y-4 p-4 min-[640px]:p-5">
          <div className="flex min-w-0 gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
              {hasPending ? <Clock3 className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#111B4D]">Vue paiement</p>
              <h2 className="mt-1 text-xl font-semibold leading-tight text-[#111827]">
                {hasPending ? "Un paiement attend votre action." : "Vos paiements confirmés sont suivis."}
              </h2>
              <p className="mt-1 max-w-2xl text-sm font-medium leading-6 text-[#52627A]">
                {hasPending
                  ? "Finalisez le paiement sur Jèko pour activer la réservation. Aucun professeur n'est notifié avant la confirmation serveur."
                  : "Chaque mouvement affiché ici provient d'un paiement ou remboursement rattaché à une réservation vérifiée."}
              </p>
            </div>
          </div>

          <ClientCompactFacts
            items={[
              { label: "Montant sécurisé", value: <Money amount={fondsBloques} />, strong: fondsBloques > 0 },
              { label: "Total payé", value: <Money amount={totalDepense} />, strong: totalDepense > 0 },
              { label: "Remboursé", value: <Money amount={totalRembourse} />, strong: totalRembourse > 0 },
              { label: "Dernier suivi", value: latestLabel, strong: Boolean(lastSecureTransaction) },
            ]}
          />

          <ClientProcessTracker
            steps={[
              {
                label: paymentProviderLabel(
                  lastSecureTransaction?.effectivePaymentProvider ?? pendingBooking?.paymentProvider,
                  Boolean(!lastSecureTransaction && pendingBooking?.paydunyaCheckoutUrl),
                ),
                hint: "Paiement sur la page sécurisée du prestataire.",
                state: lastSecureTransaction ? "done" : hasPending ? "current" : "pending",
              },
              { label: "Confirmation serveur", hint: "Activation uniquement après preuve vérifiée.", state: lastSecureTransaction ? "done" : "pending" },
              { label: "Fonds sécurisés", hint: "Suivi du cours, remboursement ou clôture.", state: fondsBloques > 0 ? "current" : lastSecureTransaction ? "done" : "pending" },
            ]}
          />
        </div>

        <aside className="border-t border-[#DDE3EE] bg-white p-4 min-[640px]:p-5 lg:border-l lg:border-t-0">
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827]">Règle claire</p>
                  <p className="text-xs font-medium leading-5 text-[#64748B]">Numéro et moyen choisis uniquement sur la page Jèko sécurisée.</p>
                </div>
              </div>

              <div className="rounded-lg border border-[#D8DEE9] bg-white p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Action prioritaire</p>
                <p className="mt-1 text-base font-semibold leading-6 text-[#111827]">
                  {pendingBooking
                    ? pendingBooking.reference
                    : lastSecureTransaction
                      ? lastSecureTransaction.booking.reference
                      : "Nouvelle réservation"}
                </p>
                <p className="mt-1 text-xs font-medium leading-5 text-[#64748B]">
                  {pendingBooking
                    ? `${pendingBooking.subjectName} · ${pendingBooking.levelName}`
                    : lastSecureTransaction
                      ? `${lastSecureTransaction.booking.subjectName} · ${lastSecureTransaction.booking.levelName}`
                      : "Choisissez un professeur pour démarrer un paiement sécurisé."}
                </p>
              </div>
            </div>

            <Button asChild className="min-h-11 w-full rounded-lg bg-[#111B4D] text-white hover:bg-[#1E2A78]">
              <Link href={actionHref}>
                {actionLabel}
                <ExternalLink className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>

            <p className="text-xs font-medium leading-5 text-[#64748B]">
              {pendingCount > 0
                ? `${formatQuantity(pendingCount, "dossier")} en attente de confirmation par Jèko.`
                : "Aucun dossier en attente de paiement."}
            </p>
          </div>
        </aside>
      </div>
    </ClientSurface>
  );
}

type PendingPaymentBooking = {
  id: string;
  reference: string;
  subjectName: string;
  levelName: string;
  startDate: Date | null;
  scheduledDate: Date | null;
  totalClientPays: number;
  totalPrice: number;
  courseAmount: number;
  transportFee: number;
  paymentServiceFeeAmount: number;
  paymentProvider: string | null;
  paymentMethod: string | null;
  paydunyaCheckoutUrl: string | null;
  teacher: {
    fullName: string;
    professionalName: string | null;
    photoUrl: string | null;
    badgeVerified: boolean;
  };
};

function PendingPaymentsPanel({ bookings }: { bookings: PendingPaymentBooking[] }) {
  return (
    <ClientSurface compact className="space-y-3 p-4">
      <div className="flex min-w-0 flex-col gap-2 min-[640px]:flex-row min-[640px]:items-end min-[640px]:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#111B4D]">À finaliser</p>
          <h2 className="text-lg font-semibold leading-6 text-[#111827]">Paiements Jèko en attente</h2>
          <p className="mt-1 max-w-2xl text-sm font-medium leading-6 text-[#52627A]">
            Ces demandes ne réservent aucun créneau tant que Jèko n'a pas confirmé le paiement côté serveur.
          </p>
        </div>
        <span className="inline-flex min-h-9 items-center rounded-lg border border-[#D8DEE9] bg-white px-3 text-xs font-semibold text-[#111B4D]">
          {formatQuantity(bookings.length, "dossier")}
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {bookings.map((booking) => {
          const teacherName = booking.teacher.professionalName || booking.teacher.fullName;
          const requestedDate = booking.scheduledDate
            ? formatDate(booking.scheduledDate)
            : booking.startDate
              ? `${formatDate(booking.startDate)} demandée`
              : "Date à confirmer";
          return (
            <article key={booking.id} className="rounded-lg border border-[#DDE3EE] bg-white p-3.5">
              <div className="flex min-w-0 items-start gap-3">
                <ProfessorImage
                  photoUrl={booking.teacher.photoUrl}
                  name={teacherName}
                  size={52}
                  shape="circle"
                  verified={booking.teacher.badgeVerified}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{booking.reference}</p>
                  <h3 className="mt-0.5 break-words text-base font-semibold leading-6 text-[#111827]">
                    {booking.subjectName} · {booking.levelName}
                  </h3>
                  <p className="mt-0.5 break-words text-xs font-semibold leading-5 text-[#64748B]">{teacherName}</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#E3E8F2] pt-3">
                <span className="text-sm text-[#52627A]">{requestedDate}</span>
                <Money amount={getPendingBookingAmount(booking)} className="text-lg font-bold text-[#111827]" />
              </div>
              <Button asChild className="mt-3 min-h-11 w-full rounded-lg bg-[#111B4D] text-white hover:bg-[#1E2A78]">
                <Link href={`/client/reservations/${booking.id}?payment=pending`}>Payer via Jèko</Link>
              </Button>
              <details className="mt-3 border-t border-[#E3E8F2] pt-3">
                <summary className="cursor-pointer text-sm font-semibold text-[#111B4D]">Voir le détail du paiement</summary>
                <ClientCompactFacts
                  className="mt-3"
                  items={[
                    { label: "Date", value: requestedDate },
                    { label: "Montant", value: <Money amount={getPendingBookingAmount(booking)} />, strong: true },
                    { label: "Prestataire", value: paymentProviderLabel(booking.paymentProvider, Boolean(booking.paydunyaCheckoutUrl)), strong: true },
                    { label: "État", value: "Brouillon non réservé", strong: true },
                  ]}
                />
                <ClientBookingAmountBreakdown
                  courseAmount={booking.courseAmount}
                  transportFee={booking.transportFee}
                  serviceFeeAmount={booking.paymentServiceFeeAmount}
                  totalAmount={getPendingBookingAmount(booking)}
                />
                <JekoHostedCheckoutPreview
                  amount={getPendingBookingAmount(booking)}
                  method={booking.paymentMethod}
                  merchantName="Boutique Compétence"
                  className="mt-3 bg-[#FAFBFF]"
                />
                <ClientRecordStatusLine
                  className="mt-3"
                  label="Action attendue"
                  hint="Payez via Jèko, puis utilisez la vérification serveur sur le dossier si vous revenez sur la plateforme."
                />
              </details>
            </article>
          );
        })}
      </div>
    </ClientSurface>
  );
}

function getPendingBookingAmount(booking: Pick<PendingPaymentBooking, "totalClientPays" | "totalPrice">) {
  return Math.max(0, booking.totalClientPays || booking.totalPrice || 0);
}

function ClientBookingAmountBreakdown({
  courseAmount,
  transportFee,
  serviceFeeAmount,
  totalAmount,
}: {
  courseAmount: number;
  transportFee: number;
  serviceFeeAmount: number;
  totalAmount: number;
}) {
  return (
    <div className="mt-3 rounded-lg border border-[#C7D2FE] bg-[#F8FAFF] p-3">
      <p className="text-[10px] font-black uppercase tracking-wide text-[#111B4D]">Détail du montant</p>
      <div className="mt-2 grid grid-cols-2 gap-2 min-[520px]:grid-cols-4">
        <ClientAmountMini label="Cours" value={courseAmount} />
        <ClientAmountMini label="Transport" value={transportFee} />
        <ClientAmountMini label="Service (3 %)" value={serviceFeeAmount} />
        <ClientAmountMini label="Total à payer" value={totalAmount} strong />
      </div>
    </div>
  );
}

function ClientAmountMini({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={strong ? "rounded-lg border border-[#818CF8] bg-white px-2.5 py-2" : "rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2"}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">{label}</p>
      <Money amount={value} className={strong ? "mt-1 text-xs font-black text-[#111B4D]" : "mt-1 text-xs font-bold text-[#111827]"} />
    </div>
  );
}

function paymentProviderLabel(provider?: string | null, hasLegacyPayDunyaProof = false) {
  return provider === "PAYDUNYA" || hasLegacyPayDunyaProof ? "Paiement historique" : "Jèko";
}

function transactionPaymentProvider(transaction: {
  type: string;
  rescheduleRequest?: { paymentProvider: string | null } | null;
  booking: { paymentProvider: string | null; paydunyaVerifiedAt: Date | null };
}) {
  const bookingProvider = transaction.booking.paymentProvider
    ?? (transaction.booking.paydunyaVerifiedAt ? "PAYDUNYA" : "JEKO");
  return transaction.type === "RESCHEDULE_FEE"
    ? transaction.rescheduleRequest?.paymentProvider ?? bookingProvider
    : bookingProvider;
}

function PaymentEmptyState() {
  if (managedCoursesEnabled()) return (
    <ClientSurface compact className="space-y-3 p-5">
      <h2 className="text-lg font-semibold">Aucun ancien paiement</h2>
      <p className="text-sm leading-6 text-[#506176]">Pour une question sur le montant ou l’échéancier d’un cours, retrouvez votre récapitulatif privé ou contactez Compétence.</p>
      <Link className="inline-flex min-h-11 items-center font-semibold text-[#17395e] underline underline-offset-4" href="/aide#tarifs">Comprendre les règlements</Link>
    </ClientSurface>
  );
  return (
    <div data-client-payment-empty>
      <ClientSurface compact className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-center">
          <div className="flex min-w-0 gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#111B4D] text-white">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Paiement sécurisé</p>
              <h2 className="mt-1 text-xl font-semibold leading-tight text-[#111827]">Aucun paiement pour le moment</h2>
              <p className="mt-1 max-w-2xl text-sm font-medium leading-6 text-[#52627A]">
                Après réservation, le paiement se fait sur Jèko. Compétence vérifie le retour serveur avant d'afficher la transaction ici.
              </p>
            </div>
          </div>
          <Button asChild className="min-h-11 rounded-lg">
            <Link href="/client/rechercher">
              <Search className="mr-2 h-4 w-4" />
              Trouver un professeur
            </Link>
          </Button>
        </div>

        <div className="grid gap-2 min-[520px]:grid-cols-3">
          <ClientInfoPill label="Étape 1" value="Choisir un professeur" />
          <ClientInfoPill label="Étape 2" value="Payer via Jèko" />
          <ClientInfoPill label="Étape 3" value="Fonds sécurisés" />
        </div>

        <div className="rounded-lg border border-[#E3E8F2] bg-white p-3">
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4 text-[#111B4D]" />
            <p className="text-sm font-semibold text-[#111827]">Moyens acceptés sur Jèko</p>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 min-[560px]:grid-cols-4">
            {ACTIVE_PAYMENT_METHODS.map((method) => (
              <PaymentMethodLogo key={method} method={method} className="h-12 w-full min-w-0 rounded-lg" />
            ))}
          </div>
          <p className="mt-3 text-xs font-medium leading-5 text-[#64748B]">
            Aucun numéro de paiement n'est saisi dans votre espace client. La validation vient de la confirmation serveur Jèko.
          </p>
        </div>
      </ClientSurface>
    </div>
  );
}
