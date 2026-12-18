import { formatQuantity } from "@/lib/format";
import Link from "next/link";
import { Handshake, CheckCircle2, Clock3, XCircle, WalletCards } from "lucide-react";
import { PartnerReferralStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageHeader, EmptyState } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatFCFA } from "@/lib/format";
import { buildPartnerReferralSharePath, getPartnerPromotionWindow, normalizePartnerReferralPhone } from "@/lib/partner-referrals";
import { PartnerReferralActionsClient } from "./partner-referral-actions-client";
import { PartnerReferralGroupActionsClient } from "./partner-referral-group-actions-client";

const STATUS_LABELS: Record<PartnerReferralStatus, string> = {
  DECLARED: "Déclarée",
  PAYMENT_CONFIRMED: "Paiement confirmé",
  PAYABLE: "À payer",
  PAID: "Payée",
  REJECTED: "Rejetée",
  EXPIRED: "Expirée",
};

const STATUS_CLASSES: Record<PartnerReferralStatus, string> = {
  DECLARED: "border-blue-200 bg-blue-50 text-blue-800",
  PAYMENT_CONFIRMED: "border-indigo-200 bg-indigo-50 text-indigo-800",
  PAYABLE: "border-amber-200 bg-amber-50 text-amber-800",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-800",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
  EXPIRED: "border-slate-200 bg-slate-50 text-slate-700",
};

const LEAD_STATUS_LABELS: Record<string, string> = {
  DECLARED: "Pré-déclarée",
  MATCHED: "Rattachée",
  EXPIRED: "Expirée",
  REJECTED: "Rejetée",
};

const LEAD_STATUS_CLASSES: Record<string, string> = {
  DECLARED: "border-blue-200 bg-blue-50 text-blue-800",
  MATCHED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  EXPIRED: "border-slate-200 bg-slate-50 text-slate-700",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
};

export const metadata = { title: "Partenariats" };

export default async function AdminPartenariatsPage({
  searchParams,
}: {
  searchParams?: Promise<{ status?: string }>;
}) {
  await requireAdmin("FINANCE_VIEW");
  const params = await searchParams;
  const selectedStatus = isPartnerReferralStatus(params?.status) ? params.status : undefined;
  const where = selectedStatus ? { status: selectedStatus } : {};

  const [items, counts, sums, leads, partnerProfilesCount, activeAttributions] = await Promise.all([
    db.partnerReferral.findMany({
      where,
      orderBy: [{ status: "asc" }, { declaredAt: "desc" }],
      take: 80,
      include: {
        client: { select: { id: true, name: true, phone: true, email: true } },
        teacher: { select: { id: true, fullName: true, professionalName: true } },
        booking: {
          select: {
            id: true,
            reference: true,
            subjectName: true,
            levelName: true,
            courseCategory: true,
            schoolSystem: true,
            status: true,
            paymentStatus: true,
            courseAmount: true,
            transportFee: true,
            paymentServiceFeeAmount: true,
            totalClientPays: true,
          },
        },
      },
    }),
    db.partnerReferral.groupBy({
      by: ["status"],
      _count: { _all: true },
      _sum: { commissionAmount: true },
    }),
    db.partnerReferral.aggregate({
      _sum: { courseAmount: true, commissionAmount: true },
      _count: { _all: true },
    }),
    db.partnerReferralLead.findMany({
      orderBy: [{ status: "asc" }, { declaredAt: "desc" }],
      take: 40,
    }),
    db.partnerProfile.count({ where: { status: "ACTIVE" } }),
    db.clientPartnerAttribution.findMany({
      where: { status: { in: ["PENDING", "ACTIVE"] } },
      include: {
        client: { select: { id: true, name: true, phone: true, email: true } },
        partnerProfile: true,
        _count: { select: { referrals: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 60,
    }),
  ]);

  const countsByStatus = new Map(counts.map((item) => [item.status, item]));
  const payableAmount = countsByStatus.get("PAYABLE")?._sum.commissionAmount ?? 0;
  const paidAmount = countsByStatus.get("PAID")?._sum.commissionAmount ?? 0;
  const { startsAt, endsAt } = getPartnerPromotionWindow();
  const groupedReferrals = buildPartnerReferralGroups(items);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Partenariats"
        description="Attribution client sur six mois : 10 % au partenaire sur chaque paiement Jèko éligible, 10 % au client sur son premier cours, sans réduire le professeur."
        rootPage
      >
        <Button asChild variant="outline">
          <Link href="/partenariat">Voir la page publique</Link>
        </Button>
      </PageHeader>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard icon={Handshake} label="Partenaires actifs" value={`${partnerProfilesCount}`} detail={`${formatQuantity(activeAttributions.length, "attribution")} client`} />
        <MetricCard icon={Handshake} label="Paiements attribués" value={`${sums._count._all}`} detail={`Campagne ${formatDate(startsAt)} → ${formatDate(endsAt)}`} />
        <MetricCard icon={WalletCards} label="Commissions totales" value={formatFCFA(sums._sum.commissionAmount ?? 0)} detail="10 % du montant cours uniquement" />
        <MetricCard icon={Clock3} label="À payer" value={formatFCFA(payableAmount)} detail={`${formatQuantity(countsByStatus.get("PAYABLE")?._count._all ?? 0, "dossier")}`} />
        <MetricCard icon={CheckCircle2} label="Déjà payé" value={formatFCFA(paidAmount)} detail={`${formatQuantity(countsByStatus.get("PAID")?._count._all ?? 0, "dépôt")}`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Clients rattachés pendant six mois</CardTitle>
          <p className="text-sm font-medium leading-6 text-[#64748B]">Une ligne par client. Tous ses paiements éligibles créent ensuite une commission dans le lot du même numéro partenaire.</p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 lg:grid-cols-2">
            {activeAttributions.map((attribution) => (
              <div key={attribution.id} className="rounded-2xl border border-[#E3E8F2] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-black text-[#111827]">{attribution.client.name}</p>
                    <p className="mt-1 text-xs font-semibold text-[#64748B]">{attribution.client.phone || attribution.client.email || "Contact à compléter"}</p>
                  </div>
                  <Badge variant="outline" className={attribution.status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}>{attribution.status === "ACTIVE" ? "6 mois actifs" : "Premier paiement attendu"}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <InfoBlock label="Partenaire" value={attribution.partnerProfile.promoterName} detail={attribution.partnerProfile.promoterPhone} />
                  <InfoBlock label="Paiements liés" value={`${attribution._count.referrals}`} detail={attribution.endsAt ? `Jusqu'au ${formatDate(attribution.endsAt)}` : "Démarre au paiement Jèko"} />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pré-déclarations apporteurs</CardTitle>
          <p className="text-sm font-medium leading-6 text-[#64748B]">
            Ces dossiers viennent du formulaire mobile. Le code partenaire affiché au client est permanent ; l’attribution de six mois démarre au premier paiement Jèko confirmé.
          </p>
        </CardHeader>
        <CardContent>
          {leads.length === 0 ? (
            <EmptyState
              icon={Handshake}
              title="Aucune pré-déclaration"
              description="Les liens créés par les apporteurs apparaîtront ici avant d’être rattachés à une réservation."
            />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {leads.map((lead) => (
                <div key={lead.id} className="rounded-2xl border border-[#E3E8F2] bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">Code</p>
                      <Link href={buildPartnerReferralSharePath(lead.code, lead.requestedJourney)} className="mt-1 inline-flex text-lg font-black text-[#111B4D] hover:underline">
                        {lead.code}
                      </Link>
                    </div>
                    <Badge variant="outline" className={LEAD_STATUS_CLASSES[lead.status] ?? "border-slate-200 bg-slate-50 text-slate-700"}>
                      {LEAD_STATUS_LABELS[lead.status] ?? lead.status}
                    </Badge>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <InfoBlock label="Apporteur" value={lead.promoterName} detail={lead.promoterPhone} />
                    <InfoBlock label="Client annoncé" value={lead.expectedClientName || "Non renseigné"} detail={lead.expectedClientPhone || lead.requestedJourney || "—"} />
                  </div>
                  <p className="mt-3 text-xs font-medium leading-5 text-[#64748B]">
                    Déclaré le {formatDate(lead.declaredAt)} · valable jusqu’au {formatDate(lead.promotionEndsAt)}
                    {lead.matchedBookingId ? ` · réservation rattachée ${lead.matchedBookingId}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-2">
          <CardTitle className="text-base">Lots comptables par numéro partenaire</CardTitle>
          <p className="text-sm font-medium leading-6 text-[#64748B]">
            Les commissions du même numéro sont regroupées pour faciliter le dépôt et la comptabilité. Ouvrez un lot pour voir chaque client et chaque réservation.
          </p>
        </CardHeader>
        <CardContent>
          {groupedReferrals.length === 0 ? (
            <EmptyState
              icon={WalletCards}
              title="Aucun lot partenaire"
              description="Les lots apparaîtront dès qu'une commission possède un numéro apporteur."
            />
          ) : (
            <div className="grid gap-3" data-partner-referral-grouped-ledger>
              {groupedReferrals.map((group) => (
                <details key={group.key} className="rounded-2xl border border-[#E3E8F2] bg-white p-4">
                  <summary className="cursor-pointer list-none marker:hidden">
                    <div className="flex flex-col gap-4 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">Numéro partenaire</p>
                        <p className="mt-1 text-lg font-black text-[#111B4D]">{group.phoneLabel}</p>
                        <p className="mt-1 text-xs font-semibold leading-5 text-[#64748B]">
                          {group.names.join(", ") || "Nom non renseigné"} · {formatQuantity(group.clientCount, "client")} · {formatQuantity(group.items.length, "dossier")}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 min-[520px]:grid-cols-4">
                        <GroupMetric label="Dû" value={group.payableAmount} strong />
                        <GroupMetric label="Payé" value={group.paidAmount} />
                        <GroupMetric label="Rejeté/expiré" value={group.closedAmount} muted />
                        <GroupMetric label="Total" value={group.totalAmount} />
                      </div>
                      <PartnerReferralGroupActionsClient
                        promoterPhone={group.phone}
                        promoterNames={group.names}
                        payableCount={group.payableCount}
                        payableAmount={group.payableAmount}
                      />
                    </div>
                  </summary>
                  <div className="mt-4 overflow-x-auto border-t border-[#E6EAF3] pt-4">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Client</TableHead>
                          <TableHead>Réservation</TableHead>
                          <TableHead>Formation</TableHead>
                          <TableHead>Commission</TableHead>
                          <TableHead>Statut</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {group.items.map((item) => (
                          <TableRow key={item.id} className="align-top">
                            <TableCell className="min-w-48">
                              <p className="font-semibold text-[#111827]">{item.client.name}</p>
                              <p className="text-xs text-[#64748B]">{item.client.phone || item.client.email || "Contact non renseigné"}</p>
                            </TableCell>
                            <TableCell className="min-w-44">
                              <Link href={`/admin/reservations/${item.booking.id}`} className="font-semibold text-[#111B4D] hover:underline">
                                {item.booking.reference}
                              </Link>
                              <p className="mt-1 text-xs text-[#64748B]">{formatDate(item.declaredAt)}</p>
                            </TableCell>
                            <TableCell className="min-w-56">
                              <p className="font-semibold text-[#111827]">{item.booking.subjectName}</p>
                              <p className="text-xs text-[#64748B]">{item.booking.levelName} · {journeyLabel(item.booking.schoolSystem, item.booking.courseCategory)}</p>
                            </TableCell>
                            <TableCell className="min-w-40">
                              <AmountLine label="Cours" value={item.courseAmount} />
                              <AmountLine label={`${item.commissionRate} %`} value={item.commissionAmount} strong />
                            </TableCell>
                            <TableCell className="min-w-44">
                              <Badge variant="outline" className={STATUS_CLASSES[item.status]}>
                                {STATUS_LABELS[item.status]}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </details>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between">
            <CardTitle className="text-base">Registre des commissions</CardTitle>
            <div className="flex flex-wrap gap-2">
              <FilterLink label="Tous" href="/admin/partenariats" active={!selectedStatus} />
              {Object.values(PartnerReferralStatus).map((status) => (
                <FilterLink key={status} label={STATUS_LABELS[status]} href={`/admin/partenariats?status=${status}`} active={selectedStatus === status} />
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <EmptyState
              icon={XCircle}
              title="Aucune déclaration"
              description="Les commissions apparaîtront ici dès qu’un client déclare un apporteur au moment de réserver."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dossier</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Apporteur</TableHead>
                    <TableHead>Formation</TableHead>
                    <TableHead>Montants</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id} className="align-top">
                      <TableCell className="min-w-44">
                        <Link href={`/admin/reservations/${item.booking.id}`} className="font-semibold text-[#111B4D] hover:underline">
                          {item.booking.reference}
                        </Link>
                        <p className="mt-1 text-xs font-medium text-[#64748B]">Déclaré le {formatDate(item.declaredAt)}</p>
                        <p className="mt-1 text-xs font-medium text-[#64748B]">Promo valable jusqu’au {formatDate(item.promotionEndsAt)}</p>
                      </TableCell>
                      <TableCell className="min-w-48">
                        <p className="font-semibold text-[#111827]">{item.client.name}</p>
                        <p className="text-xs text-[#64748B]">{item.client.phone || item.client.email || "Contact non renseigné"}</p>
                      </TableCell>
                      <TableCell className="min-w-52">
                        <p className="font-semibold text-[#111827]">{item.promoterName}</p>
                        <p className="text-xs text-[#64748B]">{item.promoterPhone || "Téléphone non renseigné"}</p>
                        {item.promoterIdentityName && <p className="mt-1 text-xs font-semibold text-emerald-700">Pièce : {item.promoterIdentityName}</p>}
                      </TableCell>
                      <TableCell className="min-w-56">
                        <p className="font-semibold text-[#111827]">{item.booking.subjectName}</p>
                        <p className="text-xs text-[#64748B]">{item.booking.levelName} · {journeyLabel(item.booking.schoolSystem, item.booking.courseCategory)}</p>
                        <p className="text-xs text-[#64748B]">Prof : {item.teacher?.professionalName || item.teacher?.fullName || "—"}</p>
                      </TableCell>
                      <TableCell className="min-w-52">
                        <AmountLine label="Cours" value={item.courseAmount} />
                        <AmountLine label="Transport exclu" value={item.booking.transportFee} muted />
                        <AmountLine label="Frais service exclus" value={item.booking.paymentServiceFeeAmount} muted />
                        <AmountLine label={`Commission ${item.commissionRate} %`} value={item.commissionAmount} strong />
                      </TableCell>
                      <TableCell className="min-w-44">
                        <Badge variant="outline" className={STATUS_CLASSES[item.status]}>
                          {STATUS_LABELS[item.status]}
                        </Badge>
                        <p className="mt-2 text-xs text-[#64748B]">Paiement : {item.booking.paymentStatus}</p>
                        <p className="text-xs text-[#64748B]">Réservation : {item.booking.status}</p>
                      </TableCell>
                      <TableCell className="min-w-[24rem]">
                        <PartnerReferralActionsClient referralId={item.id} status={item.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, detail }: { icon: any; label: string; value: string; detail: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#111B4D] text-white">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{label}</p>
          <p className="mt-1 truncate text-xl font-semibold text-[#111827]">{value}</p>
          <p className="mt-0.5 text-xs font-medium text-[#64748B]">{detail}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function FilterLink({ label, href, active }: { label: string; href: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={active
        ? "inline-flex min-h-9 items-center rounded-lg border border-[#111B4D] bg-[#111B4D] px-3 text-xs font-semibold text-white"
        : "inline-flex min-h-9 items-center rounded-lg border border-[#DDE6F7] bg-white px-3 text-xs font-semibold text-[#111827]"}
    >
      {label}
    </Link>
  );
}

function AmountLine({ label, value, strong = false, muted = false }: { label: string; value: number; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 text-xs ${strong ? "font-bold text-[#111B4D]" : muted ? "font-medium text-[#64748B]" : "font-semibold text-[#111827]"}`}>
      <span>{label}</span>
      <span className="tabular-nums">{formatFCFA(value)}</span>
    </div>
  );
}

function GroupMetric({ label, value, strong = false, muted = false }: { label: string; value: number; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`min-w-28 rounded-xl border px-3 py-2 text-right ${strong ? "border-[#111B4D] bg-[#EEF2FF]" : "border-[#E3E8F2] bg-white"}`}>
      <p className={`text-[10px] font-black uppercase tracking-wide ${muted ? "text-[#94A3B8]" : "text-[#64748B]"}`}>{label}</p>
      <p className={`mt-1 whitespace-nowrap text-sm font-black ${strong ? "text-[#111B4D]" : muted ? "text-[#64748B]" : "text-[#111827]"}`}>{formatFCFA(value)}</p>
    </div>
  );
}

function InfoBlock({ label, value, detail }: { label: string; value: string; detail?: string | null }) {
  return (
    <div className="min-w-0 rounded-xl border border-[#EEF2F7] bg-[#F8FAFC] p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B]">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-[#111827]">{value}</p>
      {detail && <p className="mt-0.5 truncate text-xs font-medium text-[#64748B]">{detail}</p>}
    </div>
  );
}

type PartnerReferralItem = {
  id: string;
  clientId: string;
  promoterName: string;
  promoterPhone: string | null;
  status: PartnerReferralStatus;
  courseAmount: number;
  commissionRate: number;
  commissionAmount: number;
  declaredAt: Date;
  client: { id: string; name: string; phone: string | null; email: string | null };
  teacher: { id: string; fullName: string; professionalName: string | null } | null;
  booking: {
    id: string;
    reference: string;
    subjectName: string;
    levelName: string;
    courseCategory: string | null;
    schoolSystem: string | null;
    status: string;
    paymentStatus: string;
    courseAmount: number;
    transportFee: number;
    paymentServiceFeeAmount: number;
    totalClientPays: number;
  };
};

function buildPartnerReferralGroups(items: PartnerReferralItem[]) {
  const groups = new Map<string, {
    key: string;
    phone: string | null;
    phoneLabel: string;
    names: string[];
    clientIds: Set<string>;
    items: PartnerReferralItem[];
    totalAmount: number;
    payableAmount: number;
    payableCount: number;
    paidAmount: number;
    closedAmount: number;
  }>();

  for (const item of items) {
    const phone = normalizePartnerReferralPhone(item.promoterPhone);
    const key = phone || `sans-numero:${item.promoterName}`;
    const group = groups.get(key) ?? {
      key,
      phone,
      phoneLabel: phone || "Numéro non renseigné",
      names: [],
      clientIds: new Set<string>(),
      items: [],
      totalAmount: 0,
      payableAmount: 0,
      payableCount: 0,
      paidAmount: 0,
      closedAmount: 0,
    };
    if (item.promoterName && !group.names.includes(item.promoterName)) group.names.push(item.promoterName);
    group.clientIds.add(item.clientId);
    group.items.push(item);
    group.totalAmount += Math.max(0, item.commissionAmount);
    if (item.status === "PAYABLE") {
      group.payableAmount += Math.max(0, item.commissionAmount);
      group.payableCount += 1;
    } else if (item.status === "PAID") {
      group.paidAmount += Math.max(0, item.commissionAmount);
    } else if (item.status === "REJECTED" || item.status === "EXPIRED") {
      group.closedAmount += Math.max(0, item.commissionAmount);
    }
    groups.set(key, group);
  }

  return Array.from(groups.values())
    .map((group) => ({ ...group, clientCount: group.clientIds.size }))
    .sort((a, b) => b.payableAmount - a.payableAmount || b.totalAmount - a.totalAmount || a.phoneLabel.localeCompare(b.phoneLabel, "fr"));
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function journeyLabel(schoolSystem: string | null, courseCategory: string | null) {
  if (["formation_professionnelle", "apprentissage_metier", "enseignement_superieur", "langues_communication"].includes(courseCategory || "")) return "Professionnel";
  if (schoolSystem === "francais") return "Système français";
  if (schoolSystem === "ivoirien") return "Système ivoirien";
  return "Parcours";
}

function isPartnerReferralStatus(value: unknown): value is PartnerReferralStatus {
  return typeof value === "string" && Object.values(PartnerReferralStatus).includes(value as PartnerReferralStatus);
}
