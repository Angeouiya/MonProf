import { formatQuantity } from "@/lib/format";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageHeader, EmptyState } from "@/components/shared/page-header";
import { TeacherStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { AlertTriangle, ImageIcon, Plus, MoreHorizontal, Eye, Pencil, Ban, Bell, GraduationCap, ClipboardList, Wallet } from "lucide-react";
import Link from "next/link";
import { ProfesseursListClient } from "./list-client";
import { ProfessorImage } from "@/components/shared/professor-image";
import { ProfessorTrustBadges } from "@/components/shared/professor-trust-badges";
import { computeTeacherQualityScore } from "@/lib/teacher-operations";
import { getReviewReputationPrismaWhere, isOpenReputationReview } from "@/lib/review-reputation";
import { getTeacherDisplayRating } from "@/lib/teacher-display-rating";
import {
  TEACHER_JOURNEYS,
  TEACHER_JOURNEY_CONFIG,
  teacherSupportsJourney,
  type TeacherJourneyEligibility,
} from "@/lib/teacher-journeys";
import { teacherNeedsPreciseLevelReview } from "@/lib/teacher-precise-levels";

export const dynamic = "force-dynamic";
const TEACHERS_PER_PAGE = 30;

export const metadata = { title: "Professeurs" };

export default async function AdminProfesseursPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; subject?: string; commune?: string; badge?: string; photo?: string; page?: string }>;
}) {
  const admin = await requireAdmin("TEACHERS_VIEW");
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 100);
  const status = sp.status && sp.status !== "all" ? sp.status : undefined;
  const subject = sp.subject && sp.subject !== "all" ? sp.subject : undefined;
  const commune = sp.commune && sp.commune !== "all" ? sp.commune : undefined;
  const badge = sp.badge && sp.badge !== "all" ? sp.badge : undefined;
  const photo = sp.photo && sp.photo !== "all" ? sp.photo : undefined;
  const page = sp.page && /^[1-9]\d{0,4}$/.test(sp.page) ? Number(sp.page) : 1;

  const where: any = {};
  const andFilters: any[] = [];
  if (q) {
    where.OR = [
      { fullName: { contains: q } },
      { professionalName: { contains: q } },
      { email: { contains: q } },
      { phone: { contains: q } },
      { jobTitle: { contains: q } },
    ];
  }
  if (status) where.status = status;
  if (subject) where.subjects = { some: { subject: { slug: subject } } };
  if (commune) where.zones = { some: { commune: { name: commune } } };
  if (badge === "verified") where.badgeVerified = true;
  if (badge === "recommended") where.badgeRecommended = true;
  if (badge === "new") where.badgeNew = true;
  if (badge === "popular") where.badgePopular = true;
  if (badge === "premium") where.badgePremium = true;
  if (badge === "featured") where.featured = true;
  if (photo === "missing") {
    andFilters.push({ OR: [{ photoUrl: null }, { photoUrl: "" }] });
  }
  if (photo === "with-photo") {
    andFilters.push({ AND: [{ photoUrl: { not: null } }, { photoUrl: { not: "" } }] });
  }
  if (andFilters.length) where.AND = andFilters;

  const [teachers, totalFilteredTeachers, subjects, communes, photoStatsRows] = await db.$transaction([
  db.teacher.findMany({
    where,
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * TEACHERS_PER_PAGE,
    take: TEACHERS_PER_PAGE,
    include: {
      subjects: { include: { subject: true } },
      levels: { select: { level: { select: { name: true } } } },
      preciseLevels: { select: { journey: true, className: true, subjectId: true } },
      zones: { include: { commune: true } },
      bookings: {
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { status: true, paymentStatus: true },
      },
      tasks: { orderBy: { createdAt: "desc" }, take: 50 },
      reviews: {
        where: getReviewReputationPrismaWhere(),
        select: { id: true, rating: true, comment: true, adminStatus: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      warnings: { orderBy: { createdAt: "desc" }, take: 50 },
      sanctions: { orderBy: { createdAt: "desc" }, take: 50 },
      oldReplacements: { orderBy: { createdAt: "desc" }, take: 50 },
      _count: { select: { bookings: true, reviews: true } },
    },
  }),
  db.teacher.count({ where }),
  db.subject.findMany({ orderBy: { name: "asc" } }),
  db.commune.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  db.$queryRaw<Array<{
    totalTeachersCount: number;
    missingPhotoCount: number;
    activeMissingPhotoCount: number;
  }>>`
    SELECT
      COUNT(*)::int AS "totalTeachersCount",
      COUNT(*) FILTER (
        WHERE "photoUrl" IS NULL OR "photoUrl" = ''
      )::int AS "missingPhotoCount",
      COUNT(*) FILTER (
        WHERE "status" = 'ACTIVE'
          AND ("photoUrl" IS NULL OR "photoUrl" = '')
      )::int AS "activeMissingPhotoCount"
    FROM competence."Teacher"
  `,
  ]);
  const [photoStats] = photoStatsRows;
  const totalTeachersCount = photoStats?.totalTeachersCount ?? 0;
  const missingPhotoCount = photoStats?.missingPhotoCount ?? 0;
  const activeMissingPhotoCount = photoStats?.activeMissingPhotoCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFilteredTeachers / TEACHERS_PER_PAGE));
  const pageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    for (const key of ["q", "status", "subject", "commune", "badge", "photo"] as const) {
      const value = sp[key];
      if (value && value !== "all") params.set(key, value);
    }
    params.set("page", String(targetPage));
    return `/admin/professeurs?${params.toString()}`;
  };

  // Compute totals per teacher
  const teacherIds = teachers.map((t) => t.id);
  const realizedAgg = teacherIds.length
    ? await db.booking.groupBy({
        by: ["teacherId"],
        where: { teacherId: { in: teacherIds }, status: { in: ["COURSE_DONE","PENDING_CLIENT_VALIDATION","VALIDATED_BY_CLIENT","PAYMENT_TO_RELEASE","TEACHER_PAID"] } },
        _count: { _all: true },
      })
    : [];
  const realizedMap = new Map(realizedAgg.map((r) => [r.teacherId, r._count._all]));
  const teacherRows = teachers.map((t) => {
    const primary = t.subjects.find((s) => s.isPrimary)?.subject ?? t.subjects[0]?.subject;
    const communeName = (t.zones[0]?.commune as any)?.name ?? t.commune ?? "—";
    const displayName = t.professionalName || t.fullName;
    const hasPhoto = Boolean(t.photoUrl?.trim());
    const realized = realizedMap.get(t.id) ?? 0;
    const lateTasks = t.tasks.filter((task) => task.status === "LATE").length;
    const criticalTasks = t.tasks.filter((task) => task.priority === "CRITICAL" && !["DONE", "CANCELLED"].includes(task.status)).length;
    const incidents = lateTasks + criticalTasks + t.warnings.length + t.sanctions.length + t.oldReplacements.length;
    const reputationAlerts = t.reviews.filter(isOpenReputationReview).length;
    const score = computeTeacherQualityScore({
      rating: t.rating,
      bookings: t.bookings,
      warnings: t.warnings,
      sanctions: t.sanctions,
      replacements: t.oldReplacements,
    });
    const displayRating = getTeacherDisplayRating(t);
    const visibleRating = displayRating.average;
    const ratingSource = displayRating.sourceLabel;
    const needsClassReview = teacherNeedsPreciseLevelReview(t);
    return {
      teacher: t,
      primary,
      communeName,
      displayName,
      hasPhoto,
      realized,
      lateTasks,
      criticalTasks,
      incidents: incidents + reputationAlerts,
      reputationAlerts,
      score,
      visibleRating,
      ratingSource,
      needsClassReview,
    };
  });

  const schoolProfilesToReview = teacherRows.filter((row) => row.needsClassReview).length;

  return (
    <div className="space-y-5">
      <PageHeader title="Professeurs" description={`${formatQuantity(totalFilteredTeachers, "professeur")} · page ${page}/${totalPages}`} rootPage>
        {admin.adminPermissions?.includes("TEACHERS_MANAGE") && (
          <Button asChild>
            <Link href="/admin/professeurs/nouveau">
              <Plus className="mr-2 h-4 w-4" /> Ajouter
            </Link>
          </Button>
        )}
      </PageHeader>

      {schoolProfilesToReview > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          {formatQuantity(schoolProfilesToReview, "profil")} à vérifier par matière et par classe avant une mission scolaire.
          Les anciennes matières et classes indépendantes ne créent pas d’habilitation V2 automatique.
        </p>
      )}

      <ProfesseursListClient
        filters={{ q: q ?? "", status: status ?? "", subject: subject ?? "", commune: commune ?? "", badge: badge ?? "", photo: photo ?? "" }}
        subjects={subjects.map((s) => ({ id: s.id, name: s.name, slug: s.slug }))}
        communes={communes.map((c) => ({ id: c.id, name: c.name }))}
      />

      <Card className={missingPhotoCount > 0 ? "border-amber-100 bg-amber-50/80" : "border-blue-100 bg-blue-50/65"}>
        <CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex gap-3">
            <span className={missingPhotoCount > 0 ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-amber-700" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700"}>
              {missingPhotoCount > 0 ? <AlertTriangle className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
            </span>
            <div>
              <p className={missingPhotoCount > 0 ? "text-sm font-black text-amber-950" : "text-sm font-black text-blue-950"}>
                Contrôle photos professeurs
              </p>
              <p className={missingPhotoCount > 0 ? "mt-1 text-sm text-amber-950/75" : "mt-1 text-sm text-blue-950/75"}>
                {missingPhotoCount > 0
                  ? `${formatQuantity(missingPhotoCount, "profil")} sans photo valide sur ${totalTeachersCount}. Ajoutez une photo pour rendre chaque profil actif visible.`
                  : `Une photo est enregistrée pour chaque profil.`}
              </p>
              {activeMissingPhotoCount > 0 && (
                <p className="mt-2 text-xs font-bold text-red-700">
                  {formatQuantity(activeMissingPhotoCount, "profil actif", "profils actifs")} à compléter ou à désactiver.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild variant={missingPhotoCount > 0 ? "default" : "outline"} className="rounded-lg">
              <Link href="/admin/professeurs?photo=missing">
                <ImageIcon className="mr-1.5 h-4 w-4" />
                Voir sans photo
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-lg bg-white">
              <Link href="/admin/professeurs/nouveau">
                <Plus className="mr-1.5 h-4 w-4" />
                Ajouter avec photo
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {teachers.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Aucun professeur"
          description={totalFilteredTeachers > 0 ? "Aucun professeur sur cette page. Revenez à la page précédente." : "Aucun professeur ne correspond à vos filtres."}
          action={<Button asChild><Link href="/admin/professeurs/nouveau"><Plus className="mr-2 h-4 w-4" /> Ajouter un professeur</Link></Button>}
        />
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {teacherRows.map(({ teacher: t, primary, communeName, displayName, hasPhoto, realized, lateTasks, criticalTasks, incidents, reputationAlerts, score, visibleRating, ratingSource, needsClassReview }) => {

              return (
                <Card key={t.id} className="border-violet-100 bg-white">
                  <CardContent className="space-y-4 p-4">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <ProfessorImage
                          photoUrl={t.photoUrl}
                          name={displayName}
                          size="md"
                          shape="circle"
                          verified={t.badgeVerified}
                        />
                        <div className="min-w-0">
                          <Link href={`/admin/professeurs/${t.id}`} className="inline-flex min-h-10 max-w-full items-center truncate text-sm font-bold text-foreground">
                            {displayName}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">{t.jobTitle}</p>
                          <p className="mt-1 truncate text-xs text-muted-foreground">{primary?.name ?? "—"} · {communeName}</p>
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0 rounded-lg" aria-label="Actions sur ce professeur" title="Actions sur ce professeur">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/admin/professeurs/${t.id}`}><Eye className="mr-2 h-4 w-4" /> Voir</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/admin/professeurs/${t.id}/modifier`}><Pencil className="mr-2 h-4 w-4" /> Modifier</Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <Link href={`/admin/professeurs/${t.id}?tab=operationnel&action=notify`}><Bell className="mr-2 h-4 w-4" /> Notifier pour un cours</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild className="text-red-600">
                            <Link href={`/admin/professeurs/${t.id}?tab=operationnel&action=suspend`}><Ban className="mr-2 h-4 w-4" /> Suspendre</Link>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <ProfessorTrustBadges
                        verified={t.badgeVerified}
                        recommended={t.badgeRecommended}
                        premium={t.badgePremium}
                        popular={t.badgePopular}
                        isNew={t.badgeNew}
                        size="sm"
                      />
                      {t.featured && <Badge variant="outline" className="border-violet-200 bg-violet-50 text-violet-800">Mis en avant</Badge>}
                      {!hasPhoto && <Badge variant="outline" className="border-red-200 bg-red-50 text-red-800">Photo manquante</Badge>}
                      {needsClassReview && <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-950">Matière × classe à valider</Badge>}
                      {reputationAlerts > 0 && (
                        <Badge variant="outline" className="border-red-200 bg-red-50 text-red-800">
                          Risque réputation · {reputationAlerts}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <TeacherStatusBadge status={t.status} />
                      <Badge variant="outline" className="border-violet-100 bg-white text-violet-800">
                        {visibleRating > 0 ? `Note ${visibleRating.toFixed(1)}/5` : "Nouveau"} · {ratingSource}
                      </Badge>
                      <Badge variant="outline" className={score >= 75 ? "border-blue-100 bg-blue-50 text-blue-800" : score >= 60 ? "border-amber-100 bg-amber-50 text-amber-800" : "border-red-100 bg-red-50 text-red-800"}>
                        Score qualité {score}/100
                      </Badge>
                      {incidents > 0 && (
                        <Badge variant="outline" className="border-red-100 bg-red-50 text-red-800">
                          {formatQuantity(incidents, "alerte")}
                        </Badge>
                      )}
                    </div>

                    <TeacherJourneyPills teacher={t} />

                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-lg border border-violet-100 bg-white px-3 py-2">
                        <p className="text-[11px] font-medium text-muted-foreground">Cours réalisés</p>
                        <p className="mt-1 text-lg font-black tabular-nums text-foreground">{realized}</p>
                      </div>
                      <div className="rounded-lg border border-violet-100 bg-white px-3 py-2">
                        <p className="text-[11px] font-medium text-muted-foreground">Réservations</p>
                        <p className="mt-1 text-lg font-black tabular-nums text-foreground">{t._count.bookings}</p>
                      </div>
                      <div className="rounded-lg border border-violet-100 bg-white px-3 py-2">
                        <p className="text-[11px] font-medium text-muted-foreground">Avis</p>
                        <p className="mt-1 text-lg font-black tabular-nums text-foreground">{t._count.reviews}</p>
                      </div>
                      <div className="rounded-lg border border-red-100 bg-red-50/55 px-3 py-2">
                        <p className="text-[11px] font-medium text-red-900/70">Tâches urgentes</p>
                        <p className="mt-1 text-lg font-black tabular-nums text-red-950">{criticalTasks + lateTasks}</p>
                      </div>
                      <div className="rounded-lg border border-violet-100 bg-violet-50/55 px-3 py-2">
                        <p className="text-[11px] font-medium text-violet-900/70">Discipline</p>
                        <p className="mt-1 text-lg font-black tabular-nums text-violet-950">{t.warnings.length + t.sanctions.length}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Button asChild className="h-11 rounded-lg">
                        <Link href={`/admin/professeurs/${t.id}`}><Eye className="mr-1.5 h-4 w-4" /> Fiche</Link>
                      </Button>
                      <Button asChild variant="outline" className="h-11 rounded-lg">
                        <Link href={`/admin/professeurs/${t.id}?tab=operationnel&action=notify`}><Bell className="mr-1.5 h-4 w-4" /> Notifier</Link>
                      </Button>
                      <Button asChild variant="outline" className="h-11 rounded-lg">
                        <Link href={`/admin/professeurs/${t.id}?tab=cours`}><ClipboardList className="mr-1.5 h-4 w-4" /> Mission</Link>
                      </Button>
                      <Button asChild variant="outline" className="h-11 rounded-lg">
                        <Link href={`/admin/professeurs/${t.id}?tab=paiements`}><Wallet className="mr-1.5 h-4 w-4" /> Comptabilité</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="hidden md:block">
            <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Professeur</TableHead>
                  <TableHead className="hidden md:table-cell">Spécialité</TableHead>
                  <TableHead className="hidden lg:table-cell">Commune</TableHead>
                  <TableHead className="hidden sm:table-cell">Note</TableHead>
                  <TableHead className="hidden xl:table-cell">Score qualité</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="hidden xl:table-cell text-right">Alertes</TableHead>
                  <TableHead className="hidden md:table-cell text-right">Cours réalisés</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teacherRows.map(({ teacher: t, primary, communeName, hasPhoto, realized, criticalTasks, lateTasks, incidents, reputationAlerts, score, visibleRating, ratingSource, needsClassReview }) => {
                  return (
                    <TableRow key={t.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ProfessorImage
                            photoUrl={t.photoUrl}
                            name={t.professionalName || t.fullName}
                            size="sm"
                            shape="circle"
                            verified={t.badgeVerified}
                          />
                          <div className="min-w-0">
                            <Link href={`/admin/professeurs/${t.id}`} className="inline-flex min-h-10 max-w-full items-center truncate text-sm font-medium text-foreground hover:text-primary">
                              {t.professionalName || t.fullName}
                            </Link>
                            <p className="text-xs text-muted-foreground truncate">{t.jobTitle}</p>
                            <TeacherJourneyPills teacher={t} compact />
                            <ProfessorTrustBadges
                              verified={t.badgeVerified}
                              recommended={t.badgeRecommended}
                              premium={t.badgePremium}
                              popular={t.badgePopular}
                              isNew={t.badgeNew}
                              size="sm"
                              maxSecondary={1}
                              className="mt-1"
                            />
                            {!hasPhoto && <Badge variant="outline" className="mt-1 border-red-200 bg-red-50 text-red-800">Photo manquante</Badge>}
                            {needsClassReview && <Badge variant="outline" className="mt-1 border-amber-200 bg-amber-50 text-amber-950">Matière × classe à valider</Badge>}
                            {reputationAlerts > 0 && (
                              <Badge variant="outline" className="mt-1 border-red-200 bg-red-50 text-red-800">
                                Risque réputation · {reputationAlerts}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm">{primary?.name ?? "—"}</span>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{communeName}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-medium">{visibleRating > 0 ? `Note ${visibleRating.toFixed(1)}/5` : "Nouveau"}</span>
                          <span className="text-xs text-muted-foreground">{ratingSource}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <Badge variant="outline" className={score >= 75 ? "border-blue-100 bg-blue-50 text-blue-800" : score >= 60 ? "border-amber-100 bg-amber-50 text-amber-800" : "border-red-100 bg-red-50 text-red-800"}>
                          {score}/100
                        </Badge>
                      </TableCell>
                      <TableCell><TeacherStatusBadge status={t.status} /></TableCell>
                      <TableCell className="hidden xl:table-cell text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span className={incidents > 0 ? "text-sm font-bold text-red-700" : "text-sm text-muted-foreground"}>{incidents}</span>
                          {(criticalTasks + lateTasks) > 0 && <span className="text-[11px] text-red-700">{formatQuantity(criticalTasks + lateTasks, "urgente")}</span>}
                          {reputationAlerts > 0 && <span className="text-[11px] font-bold text-red-700">réputation {reputationAlerts}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-right text-sm tabular-nums">{realized}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-10 w-10" aria-label="Actions sur ce professeur" title="Actions sur ce professeur">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/professeurs/${t.id}`}><Eye className="mr-2 h-4 w-4" /> Voir</Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/professeurs/${t.id}/modifier`}><Pencil className="mr-2 h-4 w-4" /> Modifier</Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/professeurs/${t.id}?tab=operationnel&action=notify`}><Bell className="mr-2 h-4 w-4" /> Notifier pour un cours</Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/professeurs/${t.id}?tab=cours`}><ClipboardList className="mr-2 h-4 w-4" /> Message mission</Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/professeurs/${t.id}?tab=paiements`}><Wallet className="mr-2 h-4 w-4" /> Comptabilité</Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="text-red-600">
                              <Link href={`/admin/professeurs/${t.id}?tab=operationnel&action=suspend`}><Ban className="mr-2 h-4 w-4" /> Suspendre</Link>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </CardContent>
          </Card>
        </>
      )}
      {totalFilteredTeachers > TEACHERS_PER_PAGE && (
        <nav aria-label="Pages des professeurs" className="flex items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-sm">
          <span className="font-medium text-[#34445A]">Page {page} sur {totalPages} · {formatQuantity(totalFilteredTeachers, "résultat")}</span>
          <div className="flex gap-2">
            {page > 1 && <Button asChild variant="outline" size="sm"><Link href={pageHref(page - 1)}>Précédent</Link></Button>}
            {page < totalPages && <Button asChild variant="outline" size="sm"><Link href={pageHref(page + 1)}>Suivant</Link></Button>}
          </div>
        </nav>
      )}
    </div>
  );
}

function TeacherJourneyPills({
  teacher,
  compact = false,
}: {
  teacher: TeacherJourneyEligibility;
  compact?: boolean;
}) {
  const authorizedCount = TEACHER_JOURNEYS.filter((journey) => teacherSupportsJourney(teacher, journey)).length;

  return (
    <div
      className={compact ? "mt-1 flex flex-wrap gap-1.5" : "rounded-xl border border-slate-100 bg-slate-50/70 p-3"}
      data-admin-teacher-row-journeys
      data-authorized-count={authorizedCount}
      aria-label="Systèmes autorisés du professeur"
    >
      {!compact && (
        <p className="mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
          Systèmes autorisés
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {TEACHER_JOURNEYS.map((journey) => {
          const active = teacherSupportsJourney(teacher, journey);
          const config = TEACHER_JOURNEY_CONFIG[journey];

          return (
            <Badge
              key={journey}
              variant="outline"
              className={
                active
                  ? "border-[#111B4D]/15 bg-white text-[#111B4D]"
                  : "border-slate-200 bg-slate-100 text-slate-500"
              }
              data-admin-teacher-row-journey={journey}
              data-state={active ? "authorized" : "locked"}
            >
              {active ? config.shortLabel : `${config.shortLabel} verrouillé`}
            </Badge>
          );
        })}
      </div>
    </div>
  );
}
