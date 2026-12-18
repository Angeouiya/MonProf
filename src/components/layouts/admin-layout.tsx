"use client";

import { formatQuantity } from "@/lib/format";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarRange,
  Wallet,
  ShieldAlert,
  Tag,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  BookOpen,
  Banknote,
  Lock,
  MessageSquare,
  MapPin,
  ChevronRight,
  Home,
  Activity,
  ClipboardList,
  AlertTriangle,
  RefreshCw,
  UserRoundCog,
  Handshake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ImportantActionConfirm } from "@/components/shared/important-action-confirm";
import { WebPushRealtime } from "@/components/shared/web-push-realtime";
import { cn } from "@/lib/utils";
import { secureSignOut } from "@/lib/client-sign-out";
import type { AdminPermission } from "@/lib/admin-permissions";
import {
  ADMIN_ROLE_LABELS,
  hasAdminPermission,
  normalizeAdminRole,
} from "@/lib/admin-permissions";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  hideInList?: boolean;
  permission: AdminPermission;
};

type AdminNotificationSummary = {
  total: number;
  urgent: number;
  teacher: number;
  payment: number;
};

const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "Essentiel",
    items: [
      {
        href: "/admin",
        label: "Accueil",
        icon: LayoutDashboard,
        exact: true,
        permission: "DASHBOARD_VIEW",
      },
      {
        href: "/admin/centre-operationnel",
        label: "Opérations",
        icon: Activity,
        permission: "OPERATIONS_MANAGE",
      },
      {
        href: "/admin/reservations",
        label: "Réservations",
        icon: CalendarRange,
        permission: "BOOKINGS_VIEW",
      },
    ],
  },
  {
    title: "Personnes",
    items: [
      {
        href: "/admin/professeurs",
        label: "Professeurs",
        icon: GraduationCap,
        permission: "TEACHERS_VIEW",
      },
      {
        href: "/admin/professeurs/nouveau",
        label: "Ajouter professeur",
        icon: BookOpen,
        hideInList: true,
        permission: "TEACHERS_MANAGE",
      },
      {
        href: "/admin/clients",
        label: "Clients",
        icon: Users,
        permission: "CLIENTS_VIEW",
      },
    ],
  },
  {
    title: "Argent & support",
    items: [
      {
        href: "/admin/paiements",
        label: "Finances",
        icon: Wallet,
        permission: "FINANCE_VIEW",
      },
      {
        href: "/admin/partenariats",
        label: "Partenariats",
        icon: Handshake,
        permission: "FINANCE_VIEW",
      },
      {
        href: "/admin/marketplace",
        label: "Missions et portefeuilles",
        icon: ClipboardList,
        permission: "FINANCE_VIEW",
      },
      {
        href: "/admin/messages",
        label: "Messages",
        icon: MessageSquare,
        permission: "COMMUNICATIONS_VIEW",
      },
      {
        href: "/admin/communication",
        label: "Communication",
        icon: Bell,
        permission: "COMMUNICATIONS_VIEW",
      },
      {
        href: "/admin/parametres",
        label: "Réglages",
        icon: Settings,
        permission: "SETTINGS_MANAGE",
      },
      {
        href: "/admin/mon-compte",
        label: "Mon compte",
        icon: UserRoundCog,
        permission: "DASHBOARD_VIEW",
      },
    ],
  },
];

const secondaryNavItems: NavItem[] = [
  {
    href: "/admin/suivi-professeurs",
    label: "Suivi professeurs",
    icon: ClipboardList,
    permission: "TEACHERS_VIEW",
  },
  {
    href: "/admin/fonds-bloques",
    label: "Fonds bloqués",
    icon: Lock,
    permission: "FINANCE_VIEW",
  },
  {
    href: "/admin/remboursements",
    label: "Remboursements",
    icon: RefreshCw,
    permission: "FINANCE_VIEW",
  },
  {
    href: "/admin/paiements-a-liberer",
    label: "Paiements à libérer",
    icon: Banknote,
    permission: "FINANCE_VIEW",
  },
  {
    href: "/admin/professeurs-a-payer",
    label: "Professeurs à payer",
    icon: Banknote,
    permission: "FINANCE_VIEW",
  },
  {
    href: "/admin/litiges",
    label: "Litiges",
    icon: ShieldAlert,
    permission: "DISPUTES_MANAGE",
  },
  {
    href: "/admin/avis",
    label: "Avis et notes",
    icon: MessageSquare,
    permission: "REVIEWS_MANAGE",
  },
  {
    href: "/admin/matieres",
    label: "Matières",
    icon: Tag,
    permission: "CATALOG_MANAGE",
  },
  {
    href: "/admin/niveaux",
    label: "Niveaux",
    icon: BookOpen,
    permission: "CATALOG_MANAGE",
  },
  {
    href: "/admin/communes",
    label: "Communes et quartiers",
    icon: MapPin,
    permission: "CATALOG_MANAGE",
  },
  {
    href: "/admin/equipe",
    label: "Équipe admin",
    icon: UserRoundCog,
    permission: "TEAM_MANAGE",
  },
];

const connectedLegalLinks = [
  { href: "/conditions-utilisation", label: "CGU" },
  { href: "/politique-confidentialite", label: "Confidentialité" },
];

const mobileNavPriorityHrefs = [
  "/admin",
  "/admin/centre-operationnel",
  "/admin/reservations",
  "/admin/paiements",
  "/admin/partenariats",
  "/admin/communication",
  "/admin/professeurs",
  "/admin/clients",
] as const;

function adminNavigation(managedMode: boolean) {
  if (!managedMode)
    return { sections: navSections, secondary: secondaryNavItems };
  const sections: { title: string; items: NavItem[] }[] = [
    {
      title: "Accompagnement",
      items: [
        {
          href: "/admin/accompagnement",
          label: "Demandes",
          icon: CalendarRange,
          permission: "BOOKINGS_VIEW",
        },
        ...navSections[1].items,
      ],
    },
    {
      title: "Gestion",
      items: [
        {
          href: "/admin/accompagnement/comptabilite",
          label: "Comptabilité",
          icon: Wallet,
          permission: "FINANCE_VIEW",
        },
        {
          href: "/admin/accompagnement/partenaires",
          label: "Partenaires",
          icon: Handshake,
          permission: "FINANCE_VIEW",
        },
        ...navSections[2].items.filter((item) =>
          ["/admin/communication", "/admin/parametres"].includes(item.href),
        ),
      ],
    },
  ];
  const history = navSections
    .flatMap((section) => section.items)
    .filter((item) =>
      [
        "/admin/reservations",
        "/admin/paiements",
        "/admin/marketplace",
        "/admin/centre-operationnel",
      ].includes(item.href),
    )
    .map((item) => ({ ...item, label: `Historique · ${item.label}` }));
  const additional = navSections[2].items
    .filter((item) =>
      ["/admin/messages", "/admin/partenariats", "/admin/mon-compte"].includes(
        item.href,
      ),
    )
    .map((item) =>
      item.href === "/admin/partenariats"
        ? { ...item, label: "Partenariats historiques" }
        : item,
    );
  return {
    sections,
    secondary: [...additional, ...history, ...secondaryNavItems],
  };
}

function buildAdminMobileNavItems(
  permissions: AdminPermission[],
  managedMode = false,
) {
  const availableItems = adminNavigation(managedMode)
    .sections.flatMap((section) => section.items)
    .filter(
      (item) =>
        !item.hideInList && hasAdminPermission(permissions, item.permission),
    );
  const priority: readonly string[] = managedMode
    ? [
        "/admin/accompagnement",
        "/admin/professeurs",
        "/admin/accompagnement/comptabilite",
        "/admin/communication",
        "/admin/clients",
      ]
    : mobileNavPriorityHrefs;
  const priorityItems = priority
    .map((href) => availableItems.find((item) => item.href === href))
    .filter((item): item is NavItem => Boolean(item));
  const fallbackItems = availableItems.filter(
    (item) => !priorityItems.some((priority) => priority.href === item.href),
  );
  return [...priorityItems, ...fallbackItems].slice(0, 4);
}

export function AdminLayout({
  children,
  userName,
  notificationCount = 0,
  notificationSummary,
  permissions = [],
  teamRole,
  managedMode = false,
}: {
  children: React.ReactNode;
  userName?: string | null;
  notificationCount?: number;
  notificationSummary?: AdminNotificationSummary;
  permissions?: AdminPermission[];
  teamRole?: string | null;
  managedMode?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const summary = notificationSummary ?? {
    total: notificationCount,
    urgent: 0,
    teacher: 0,
    payment: 0,
  };
  const mobileNavItems = buildAdminMobileNavItems(permissions, managedMode);

  const isActive = (href: string, exact?: boolean) => {
    if (href === "/admin/accompagnement")
      return (
        pathname?.startsWith(href) &&
        !pathname?.startsWith(`${href}/comptabilite`)
      );
    if (href === "/admin/communication") {
      return (
        pathname?.startsWith("/admin/communication") ||
        pathname?.startsWith("/admin/notifications")
      );
    }
    return exact ? pathname === href : pathname?.startsWith(href);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return (
    <div
      data-admin-layout
      data-mobile-menu-open={open ? "true" : "false"}
      className="admin-shell flex min-h-screen flex-col bg-white text-[#111827] antialiased"
    >
      <div className="pointer-events-none fixed inset-0 -z-10 bg-white" />
      <header
        data-admin-topbar
        className="app-topbar fixed inset-x-0 top-0 z-[70] flex h-14 items-center justify-between border-b border-[#E6EAF3] bg-white px-4 lg:px-6"
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E1E7F2] bg-white text-[#111827] transition hover:border-[#111B4D] lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label="Menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link
            href="/admin"
            prefetch={false}
            className="flex min-w-0 items-center gap-2"
          >
            <BrandLogo size="sm" priority />
            <span className="hidden rounded-lg border border-[#E3E8F2] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#111B4D] sm:inline-flex">
              Administration
            </span>
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationHeaderRadar summary={summary} />
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="hidden sm:inline-flex"
          >
            <Link href="/" prefetch={false}>
              <Home className="mr-1.5 h-4 w-4" /> Voir le site
            </Link>
          </Button>
          <ImportantActionConfirm
            title="Déconnecter l'administration ?"
            description="Les actions opérationnelles doivent être enregistrées avant de quitter le dashboard admin."
            badge="Sortie admin"
            danger={summary.urgent > 0}
            notices={[
              summary.urgent > 0
                ? `${formatQuantity(summary.urgent, "urgence")} dans le centre opérationnel.`
                : "Aucune urgence critique n'est signalée dans le radar actuel.",
              summary.payment > 0
                ? `${formatQuantity(summary.payment, "notification")} à traiter pour les paiements et remboursements.`
                : "Les remboursements et paiements non validés restent en attente.",
              "Sauvegardez les paiements, sanctions, remplacements, messages et remboursements avant de sortir.",
            ]}
            confirmLabel="Me déconnecter"
            cancelLabel="Rester dans l'admin"
            onConfirm={() => secureSignOut("/")}
            trigger={
              <Button variant="ghost" size="icon" title="Déconnexion">
                <LogOut className="h-5 w-5" />
              </Button>
            }
          />
        </div>
      </header>
      <div className="app-topbar-spacer" aria-hidden="true" />

      <div className="flex flex-1">
        <aside
          data-admin-sidebar
          className="app-sidebar-below-topbar fixed left-0 z-30 hidden w-72 shrink-0 overflow-hidden border-r border-[#E6EAF3] bg-white lg:block"
        >
          <SidebarContent
            userName={userName}
            isActive={isActive}
            notificationCount={summary.total}
            notificationSummary={summary}
            permissions={permissions}
            teamRole={teamRole}
            managedMode={managedMode}
          />
        </aside>

        {open && (
          <div
            data-admin-mobile-layer
            className="app-topbar-offset fixed inset-x-0 bottom-0 z-[80] overflow-hidden lg:hidden"
          >
            <div
              className="absolute inset-0 bg-[#111827]"
              onClick={() => setOpen(false)}
            />
            <aside
              data-admin-mobile-drawer
              className="admin-mobile-drawer absolute left-0 top-0 flex h-full w-[19rem] max-w-[88%] flex-col overflow-hidden border-r border-[#E6EAF3] bg-white"
            >
              <div className="flex h-14 items-center justify-between border-b border-[#E6EAF3] px-4">
                <BrandLogo size="sm" />
                <button
                  onClick={() => setOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E1E7F2] text-[#111827] transition hover:border-[#111B4D]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SidebarContent
                userName={userName}
                isActive={isActive}
                notificationCount={summary.total}
                notificationSummary={summary}
                permissions={permissions}
                teamRole={teamRole}
                managedMode={managedMode}
                onNavigate={() => setOpen(false)}
              />
            </aside>
          </div>
        )}

        <main
          data-admin-main
          className="admin-main-with-mobile-nav min-w-0 flex-1 overflow-x-hidden lg:ml-72"
        >
          <div
            data-admin-content
            className="mx-auto w-full max-w-[86rem] px-3 py-5 min-[380px]:px-4 sm:px-6 lg:px-8 lg:py-8"
          >
            <WebPushRealtime initialNotificationCount={summary.total} />
            {children}
          </div>
        </main>
      </div>
      <AdminMobileBottomNav
        items={mobileNavItems}
        isActive={isActive}
        summary={summary}
      />
    </div>
  );
}

function AdminMobileBottomNav({
  items,
  isActive,
  summary,
}: {
  items: NavItem[];
  isActive: (href: string, exact?: boolean) => boolean;
  summary: AdminNotificationSummary;
}) {
  if (items.length === 0) return null;

  const getBadge = (href: string) => {
    if (href === "/admin/centre-operationnel") return summary.urgent;
    if (href === "/admin/paiements") return summary.payment;
    if (href === "/admin/professeurs") return summary.teacher;
    return 0;
  };

  return (
    <nav
      data-admin-mobile-nav
      aria-label="Navigation admin mobile"
      className="admin-mobile-nav fixed inset-x-3 bottom-3 z-[60] rounded-[1.25rem] border border-[#D9E1EF] bg-white p-1.5 shadow-[0_18px_48px_rgba(17,24,39,0.18)] lg:hidden"
    >
      <div
        className="mx-auto grid max-w-[28rem] gap-1 rounded-[1rem] bg-white"
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item) => {
          const active = isActive(item.href, item.exact);
          const badge = getBadge(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              data-admin-mobile-item
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[4.1rem] min-w-0 flex-col items-center justify-center gap-1 rounded-[0.9rem] px-1 text-[10px] font-black leading-none transition-colors min-[370px]:text-[11px]",
                active
                  ? "bg-[#111B4D] text-white"
                  : "text-[#64748B] hover:bg-[#F7F9FC] hover:text-[#111B4D]",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl min-[370px]:h-10 min-[370px]:w-10",
                  active ? "bg-white/15" : "bg-[#F3F6FB]",
                )}
                data-admin-mobile-icon-shell
              >
                <item.icon className="h-[1.1rem] w-[1.1rem]" />
              </span>
              <span
                className="max-w-full truncate px-0.5"
                data-admin-mobile-label
              >
                {item.href === "/admin/accompagnement"
                  ? "Cours"
                  : item.href === "/admin/professeurs"
                    ? "Profs"
                    : item.href === "/admin/accompagnement/comptabilite"
                      ? "Finances"
                      : item.href === "/admin/communication"
                        ? "Alertes"
                        : item.label}
              </span>
              {badge > 0 && (
                <span className="absolute right-2 top-2 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-black leading-none text-white">
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function SidebarContent({
  userName,
  isActive,
  notificationCount,
  notificationSummary,
  onNavigate,
  permissions,
  teamRole,
  managedMode = false,
}: {
  userName?: string | null;
  isActive: (href: string, exact?: boolean) => boolean;
  notificationCount?: number;
  notificationSummary?: AdminNotificationSummary;
  onNavigate?: () => void;
  permissions: AdminPermission[];
  teamRole?: string | null;
  managedMode?: boolean;
}) {
  const summary = notificationSummary ?? {
    total: notificationCount ?? 0,
    urgent: 0,
    teacher: 0,
    payment: 0,
  };
  const navigation = adminNavigation(managedMode);
  const visibleSecondaryNavItems = navigation.secondary.filter((item) =>
    hasAdminPermission(permissions, item.permission),
  );
  const secondaryActive = visibleSecondaryNavItems.some((item) =>
    isActive(item.href, item.exact),
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav
        data-admin-sidebar-nav
        className="admin-sidebar-main-nav min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3"
      >
        {!managedMode &&
          (summary.total > 0 ||
            summary.urgent > 0 ||
            summary.teacher > 0 ||
            summary.payment > 0) && (
            <div className="rounded-lg border border-[#E6EAF3] bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Radar admin
                </p>
                <span
                  className={cn(
                    "rounded-lg border px-2 py-0.5 text-[10px] font-semibold",
                    summary.urgent > 0
                      ? "bg-red-100 text-red-700"
                      : "bg-blue-100 text-blue-800",
                  )}
                >
                  {summary.total > 99 ? "99+" : summary.total}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <RadarPill
                  href="/admin/communication?filter=urgent"
                  label="Urgent"
                  value={summary.urgent}
                  danger={summary.urgent > 0}
                  onNavigate={onNavigate}
                />
                <RadarPill
                  href="/admin/communication?filter=teacher"
                  label="Profs"
                  value={summary.teacher}
                  danger={summary.teacher > 0}
                  onNavigate={onNavigate}
                />
                <RadarPill
                  href="/admin/paiements-a-liberer"
                  label="Paiements"
                  value={summary.payment}
                  danger={summary.payment > 0}
                  onNavigate={onNavigate}
                />
              </div>
            </div>
          )}
        {navigation.sections.map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items
                .filter(
                  (i) =>
                    !i.hideInList &&
                    hasAdminPermission(permissions, i.permission),
                )
                .map((item) => {
                  const active = isActive(item.href, item.exact);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
                        active
                          ? "bg-[#111B4D] text-white"
                          : "bg-white text-[#475569] hover:text-[#111B4D]",
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                      {item.href === "/admin/communication" &&
                        !!notificationCount && (
                          <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700 ring-1 ring-red-100">
                            {notificationCount > 99 ? "99+" : notificationCount}
                          </span>
                        )}
                      {active && (
                        <ChevronRight
                          className={cn(
                            "h-4 w-4",
                            item.href === "/admin/communication" &&
                              notificationCount
                              ? ""
                              : "ml-auto",
                          )}
                        />
                      )}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
        {visibleSecondaryNavItems.length > 0 && (
          <details
            open={secondaryActive || undefined}
            className="group rounded-lg border border-[#E6EAF3] bg-white"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#475569] transition hover:text-[#111B4D]">
              <Menu className="h-4 w-4 shrink-0" />
              <span className="flex-1">Plus</span>
              <ChevronRight className="h-4 w-4 transition group-open:rotate-90" />
            </summary>
            <div className="space-y-0.5 border-t border-[#E6EAF3] p-2">
              {visibleSecondaryNavItems.map((item) => {
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={onNavigate}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                      active
                        ? "bg-[#111B4D] text-white"
                        : "bg-white text-[#64748B] hover:text-[#111B4D]",
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {active && <ChevronRight className="ml-auto h-4 w-4" />}
                  </Link>
                );
              })}
            </div>
          </details>
        )}
      </nav>
      <div className="border-t border-[#E6EAF3] p-3">
        <div className="flex items-center gap-3 rounded-lg border border-[#E6EAF3] bg-white px-3 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111B4D] text-sm font-semibold text-white">
            {(userName ?? "A")[0]?.toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#111827]">
              {userName ?? "Admin"}
            </p>
            <p className="truncate text-xs font-semibold text-[#64748B]">
              {ADMIN_ROLE_LABELS[normalizeAdminRole(teamRole)]}
            </p>
          </div>
        </div>
        <div
          data-admin-connected-legal-links
          className="mt-2 grid grid-cols-2 gap-2 rounded-lg border border-[#E6EAF3] bg-white p-2"
          aria-label="Documents légaux Compétence.CI"
        >
          {connectedLegalLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              onClick={onNavigate}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E3E8F2] bg-white px-2 text-xs font-semibold text-[#111B4D] transition hover:border-[#111B4D]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function NotificationHeaderRadar({
  summary,
}: {
  summary: AdminNotificationSummary;
}) {
  if (
    summary.total === 0 &&
    summary.urgent === 0 &&
    summary.teacher === 0 &&
    summary.payment === 0
  ) {
    return (
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="hidden sm:inline-flex"
      >
        <Link href="/admin/communication" prefetch={false}>
          <Bell className="mr-1.5 h-4 w-4" />
          Communication
        </Link>
      </Button>
    );
  }

  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className={cn(
        "hidden rounded-lg border bg-white sm:inline-flex",
        summary.urgent > 0
          ? "border-red-200 text-red-700 hover:bg-white"
          : "border-[#CAD7F2] text-[#111B4D] hover:border-[#111B4D] hover:bg-white",
      )}
    >
      <Link
        href={
          summary.urgent > 0
            ? "/admin/communication?filter=urgent"
            : "/admin/communication"
        }
        prefetch={false}
      >
        {summary.urgent > 0 ? (
          <AlertTriangle className="mr-1.5 h-4 w-4" />
        ) : (
          <Bell className="mr-1.5 h-4 w-4" />
        )}
        {summary.urgent > 0
          ? `${formatQuantity(summary.urgent, "urgente")}`
          : `${formatQuantity(summary.total, "notification")}`}
      </Link>
    </Button>
  );
}

function RadarPill({
  href,
  label,
  value,
  danger,
  onNavigate,
}: {
  href: string;
  label: string;
  value: number;
  danger?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onNavigate}
      className={cn(
        "rounded-lg border px-2 py-2 transition hover:border-[#111B4D]",
        danger
          ? "border-red-200 bg-white text-red-700"
          : "border-[#E6EAF3] bg-white text-[#475569]",
      )}
    >
      <span className="block font-black">{value > 99 ? "99+" : value}</span>
      <span className="block truncate">{label}</span>
    </Link>
  );
}
