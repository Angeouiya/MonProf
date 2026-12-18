"use client";

import { formatQuantity } from "@/lib/format";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BookOpenCheck,
  CalendarClock,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ImportantActionConfirm } from "@/components/shared/important-action-confirm";
import { ProfessorImage } from "@/components/shared/professor-image";
import { WebPushRealtime } from "@/components/shared/web-push-realtime";
import { secureSignOut } from "@/lib/client-sign-out";
import { cn } from "@/lib/utils";
import workspace from "@/components/managed/workspace.module.css";

type ProfessorNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

const navGroups: Array<{ label: string; items: ProfessorNavItem[] }> = [
  {
    label: "Accueil",
    items: [
      { href: "/professeur", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: "Opérations professeur",
    items: [
      { href: "/professeur/missions", label: "Missions", icon: BookOpenCheck },
      { href: "/professeur/disponibilites", label: "Disponibilités", icon: CalendarClock },
      { href: "/professeur/paiements", label: "Paiements", icon: CreditCard },
      { href: "/professeur/messages", label: "Service client", icon: MessageSquareText },
      { href: "/professeur/avis", label: "Avis et qualité", icon: MessageSquareText },
      { href: "/professeur/profil", label: "Profil & mini-CV", icon: User },
    ],
  },
  {
    label: "Suivi",
    items: [
      { href: "/professeur/notifications", label: "Notifications", icon: Bell },
      { href: "/professeur/parametres", label: "Paramètres", icon: Settings },
    ],
  },
];

const mobileNavItems: ProfessorNavItem[] = [
  { href: "/professeur", label: "Accueil", icon: LayoutDashboard, exact: true },
  { href: "/professeur/missions", label: "Missions", icon: BookOpenCheck },
  { href: "/professeur/disponibilites", label: "Dispos", icon: CalendarClock },
  { href: "/professeur/paiements", label: "Paiements", icon: CreditCard },
];
const marketplaceNavGroups: Array<{ label: string; items: ProfessorNavItem[] }> = [
  { label: "Enseigner", items: [
    { href: "/professeur/marche", label: "Missions", icon: BookOpenCheck },
    { href: "/professeur/portefeuille", label: "Portefeuille", icon: CreditCard },
    { href: "/professeur/missions", label: "Anciennes missions", icon: ClipboardList },
    { href: "/professeur/disponibilites", label: "Disponibilités", icon: CalendarClock },
  ] },
  { label: "Compte", items: [
    { href: "/professeur/notifications", label: "Notifications", icon: Bell },
    { href: "/professeur/messages", label: "Service client", icon: MessageSquareText },
    { href: "/professeur/profil", label: "Profil", icon: User },
    { href: "/professeur/parametres", label: "Paramètres", icon: Settings },
  ] },
];
const marketplaceMobileNavItems: ProfessorNavItem[] = [
  { href: "/professeur/marche", label: "Missions", icon: BookOpenCheck },
  { href: "/professeur/portefeuille", label: "Solde", icon: CreditCard },
  { href: "/professeur/disponibilites", label: "Dispos", icon: CalendarClock },
  { href: "/professeur/profil", label: "Profil", icon: User },
];
const managedNavItems: ProfessorNavItem[] = [
  { href: "/professeur/accompagnement", label: "Missions", icon: BookOpenCheck },
  { href: "/professeur/disponibilites", label: "Planning", icon: CalendarClock },
  { href: "/professeur/messages", label: "Messages", icon: MessageSquareText },
  { href: "/professeur/profil", label: "Profil", icon: User },
];

export function ProfessorLayout({
  children,
  teacherName,
  photoUrl,
  notificationCount = 0,
  missionCount = 0,
  taskCount = 0,
  messageCount = 0,
  marketplaceV2 = false,
  managedMode = false,
}: {
  children: React.ReactNode;
  teacherName: string;
  photoUrl?: string | null;
  notificationCount?: number;
  missionCount?: number;
  taskCount?: number;
  messageCount?: number;
  marketplaceV2?: boolean;
  managedMode?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (item: ProfessorNavItem) => (
    item.exact ? pathname === item.href : pathname?.startsWith(item.href)
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (managedMode) return <div data-managed-professor-shell className={workspace.profShell}>
    <header className={workspace.profHeader}>
      <Link href="/professeur/accompagnement" className="flex min-w-0 items-center" aria-label="Compétence · mes missions"><BrandLogo size="sm" /></Link>
      <nav className={workspace.desktopNav} aria-label="Navigation professeur ordinateur">{managedNavItems.map((item) => <Link key={item.href} href={item.href} prefetch={false} aria-current={isActive(item) ? "page" : undefined} className="inline-flex"><item.icon size={16} aria-hidden="true" />{item.label}</Link>)}</nav>
      <div className="flex items-center gap-2"><Link href="/professeur/notifications" className="relative flex h-11 w-11 items-center justify-center rounded-xl border" aria-label={`Notifications : ${notificationCount} non lues`}><Bell className="h-5 w-5" />{notificationCount > 0 && <span className="absolute -right-1 -top-1 rounded-full border bg-white px-1 text-xs">{notificationCount > 99 ? "99+" : notificationCount}</span>}</Link>
        <ImportantActionConfirm title="Vous déconnecter ?" description="Vos missions, vos messages et vos paiements resteront accessibles à votre prochaine connexion." confirmLabel="Me déconnecter" onConfirm={() => secureSignOut("/professeur/connexion")} trigger={<Button variant="outline" aria-label="Déconnexion professeur" className="h-11 w-11 bg-white text-slate-900"><LogOut className="h-5 w-5" /></Button>} />
      </div>
    </header>
    <main data-professor-content><WebPushRealtime initialNotificationCount={notificationCount} />{children}</main>
    <footer className="mx-auto flex max-w-6xl flex-wrap gap-5 border-t p-5 text-sm text-slate-700"><Link className="underline" href="/aide#professeurs">Centre d’aide</Link><Link className="underline" href="/conditions-utilisation">Conditions d’utilisation</Link><Link className="underline" href="/politique-confidentialite">Confidentialité</Link><Link className="underline" href="/engagements-accompagnement">Engagements</Link><Link className="underline" href="/professeur/missions">Anciennes missions</Link><Link className="underline" href="/professeur/paiements">Anciens paiements</Link></footer>
    <nav aria-label="Navigation professeur" className={workspace.mobileNav}>{managedNavItems.map((item) => <Link key={item.href} aria-current={isActive(item) ? "page" : undefined} href={item.href} prefetch={false}><item.icon /><span>{item.label}</span></Link>)}</nav>
  </div>;
  return (
    <div data-professor-layout data-mobile-menu-open={open ? "true" : "false"} className="professor-shell flex min-h-screen flex-col bg-white text-[#111827] antialiased">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-white" />
      <header data-professor-topbar className="app-topbar fixed inset-x-0 top-0 z-[70] flex min-h-18 items-center justify-between border-b border-[#E6EAF3] bg-white px-4 py-2 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E1E7F2] bg-white text-[#111827] transition hover:border-[#111B4D] lg:hidden"
            aria-label="Menu professeur"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/professeur" prefetch={false} className="flex min-h-11 items-center gap-2 rounded-lg px-1.5">
            <BrandLogo size="sm" priority />
          </Link>
          <span className="hidden rounded-lg border border-[#E3E8F2] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#111B4D] md:inline-flex">
            Espace professeur
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="relative h-11 w-11 rounded-lg text-[#111B4D] hover:bg-white sm:hidden" aria-label="Notifications professeur">
            <Link href="/professeur/notifications" prefetch={false}>
              <Bell className="h-5 w-5" />
              {!!notificationCount && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111B4D] px-1 text-xs font-semibold text-white">
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </Link>
          </Button>
          <Button asChild variant="outline" className="relative hidden min-h-11 rounded-lg border-[#D7DEE9] bg-white px-4 text-[#111B4D] sm:inline-flex">
            <Link href="/professeur/notifications" prefetch={false}>
              <Bell className="h-4 w-4" />
              Notifications
              {!!notificationCount && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111B4D] px-1 text-xs font-semibold text-white">
                  {notificationCount > 99 ? "99+" : notificationCount}
                </span>
              )}
            </Link>
          </Button>
          <Button asChild variant="ghost" className="hidden min-h-11 rounded-lg bg-white px-4 text-[#111B4D] sm:inline-flex">
            <Link href="/" prefetch={false}>Site public</Link>
          </Button>
          <ImportantActionConfirm
            title="Quitter l'espace professeur ?"
            description="Avant de sortir, vérifiez que vos missions, confirmations et messages au service client sont bien terminés."
            badge="Déconnexion professeur"
            danger={missionCount > 0 || taskCount > 0}
            notices={[
              missionCount > 0 ? `${formatQuantity(missionCount, "mission")} à vérifier.` : "Aucune mission urgente.",
              taskCount > 0 ? `${formatQuantity(taskCount, "tâche")} à traiter.` : "Les tâches terminées restent dans votre historique.",
              "Confirmez, refusez ou proposez un nouveau créneau avant de vous déconnecter si une mission est en attente.",
            ]}
            confirmLabel="Me déconnecter"
            cancelLabel="Continuer mes missions"
            onConfirm={() => secureSignOut("/professeur/connexion")}
            trigger={
              <Button
                variant="ghost"
                title="Déconnexion"
                className="hidden h-11 w-11 rounded-lg text-[#111B4D] hover:bg-white sm:inline-flex"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            }
          />
        </div>
      </header>
      <div className="app-topbar-spacer" aria-hidden="true" />

      <div className="flex flex-1">
        <aside data-professor-sidebar className="app-sidebar-below-topbar fixed left-0 z-30 hidden w-72 shrink-0 overflow-hidden border-r border-[#E6EAF3] bg-white lg:block">
          <SidebarContent
            teacherName={teacherName}
            photoUrl={photoUrl}
            isActive={isActive}
            notificationCount={notificationCount}
            missionCount={missionCount}
            taskCount={taskCount}
            messageCount={messageCount}
            marketplaceV2={marketplaceV2}
          />
        </aside>

        {open && (
          <div data-professor-mobile-layer className="app-topbar-offset fixed inset-x-0 bottom-0 z-[80] overflow-hidden lg:hidden">
            <div className="absolute inset-0 bg-[#111827]" onClick={() => setOpen(false)} />
            <aside data-professor-mobile-drawer className="professor-mobile-drawer absolute left-0 top-0 flex h-full w-[19rem] max-w-[88%] flex-col overflow-hidden border-r border-[#E6EAF3] bg-white">
              <div className="flex min-h-18 items-center justify-between border-b border-[#E6EAF3] px-4 py-2">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E1E7F2]"
                  aria-label="Fermer le menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SidebarContent
                teacherName={teacherName}
                photoUrl={photoUrl}
                isActive={isActive}
                notificationCount={notificationCount}
                missionCount={missionCount}
                taskCount={taskCount}
                messageCount={messageCount}
                marketplaceV2={marketplaceV2}
                onNavigate={() => setOpen(false)}
              />
            </aside>
          </div>
        )}

        <main data-professor-main className="professor-main-with-mobile-nav min-w-0 flex-1 overflow-x-hidden pb-24 lg:ml-72 lg:pb-0">
          <div data-professor-content className="mx-auto w-full max-w-7xl px-3 py-5 min-[380px]:px-4 sm:px-6 lg:px-8 lg:py-8">
            <WebPushRealtime initialNotificationCount={notificationCount} />
            {children}
          </div>
        </main>
      </div>

      {!open && <MobileBottomNav pathname={pathname} notificationCount={notificationCount} messageCount={messageCount} marketplaceV2={marketplaceV2} />}
    </div>
  );
}

function SidebarContent({
  teacherName,
  photoUrl,
  isActive,
  notificationCount,
  missionCount,
  taskCount,
  messageCount,
  onNavigate,
  marketplaceV2 = false,
}: {
  teacherName: string;
  photoUrl?: string | null;
  isActive: (item: ProfessorNavItem) => boolean;
  notificationCount: number;
  missionCount: number;
  taskCount: number;
  messageCount: number;
  onNavigate?: () => void;
  marketplaceV2?: boolean;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav data-professor-sidebar-nav className="professor-sidebar-main-nav min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
        <p className="px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Plateforme professeur
        </p>
        <div className="mb-3 rounded-lg border border-[#E6EAF3] bg-white p-3">
          <div className="flex items-center gap-3">
            <ProfessorImage photoUrl={photoUrl} name={teacherName} size="md" verified />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#111827]">{teacherName}</p>
              <p className="text-xs font-semibold text-[#64748B]">Accès opérationnel</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <MiniCounter label="Missions" value={missionCount} />
            <MiniCounter label="Tâches" value={taskCount} />
            <MiniCounter label="Messages" value={messageCount} />
          </div>
          <div className="mt-3 grid gap-1.5">
            <SidebarSignal
              href="/professeur/missions"
              label="Confirmer missions"
              value={missionCount}
              active={missionCount > 0}
              onNavigate={onNavigate}
            />
            <SidebarSignal
              href="/professeur/missions"
              label="Tâches ouvertes"
              value={taskCount}
              active={taskCount > 0}
              onNavigate={onNavigate}
            />
            <SidebarSignal
              href="/professeur/messages"
              label="Service client"
              value={messageCount}
              active={messageCount > 0}
              onNavigate={onNavigate}
            />
          </div>
        </div>

        {(marketplaceV2 ? marketplaceNavGroups : navGroups).map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={onNavigate}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
                    active ? "bg-[#111B4D] text-white" : "bg-white text-[#475569] hover:bg-white hover:text-[#111B4D]",
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                  {item.href === "/professeur/messages" && !!messageCount && (
                    <span className={cn(
                      "ml-auto rounded-md px-2 py-0.5 text-xs font-semibold",
                      active ? "bg-white text-[#111B4D]" : "bg-white text-[#111B4D] ring-1 ring-[#E3E8F2]",
                    )}>
                      {messageCount > 99 ? "99+" : messageCount}
                    </span>
                  )}
                  {item.href === "/professeur/notifications" && !!notificationCount && (
                    <span className={cn(
                      "ml-auto rounded-md px-2 py-0.5 text-xs font-semibold",
                      active ? "bg-white text-[#111B4D]" : "bg-white text-[#111B4D] ring-1 ring-[#E3E8F2]",
                    )}>
                      {notificationCount > 99 ? "99+" : notificationCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-[#E6EAF3] p-3">
        <div data-professor-connected-legal-links className="mb-3 rounded-lg border border-[#E6EAF3] bg-white p-3 text-[11px] font-semibold leading-5 text-[#64748B]">
          <p className="text-[#111827]">Cadre Compétence</p>
          <p className="mt-1">L'accès professeur suppose l'acceptation des règles présentées pendant l'enrôlement avec le service client.</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            <Link href="/conditions-utilisation" prefetch={false} className="text-[#111B4D] hover:underline" onClick={onNavigate}>
              CGU
            </Link>
            <Link href="/politique-confidentialite" prefetch={false} className="text-[#111B4D] hover:underline" onClick={onNavigate}>
              Confidentialité
            </Link>
          </div>
        </div>
        <ImportantActionConfirm
          title="Quitter l'espace professeur ?"
          description="Vos missions et messages restent suivis par le service client. Vérifiez les actions en attente avant de sortir."
          badge="Déconnexion professeur"
          danger={missionCount > 0 || taskCount > 0}
          notices={[
            missionCount > 0 ? `${formatQuantity(missionCount, "mission")} à vérifier.` : "Aucune mission urgente.",
            taskCount > 0 ? `${formatQuantity(taskCount, "tâche")} à traiter.` : "Les tâches terminées restent dans votre historique.",
            messageCount > 0 ? `${formatQuantity(messageCount, "message")} du service client à lire.` : "Vous pourrez reprendre vos échanges à la prochaine connexion.",
          ]}
          confirmLabel="Me déconnecter"
          cancelLabel="Rester connecté"
          onConfirm={() => secureSignOut("/professeur/connexion")}
          trigger={
            <Button
              variant="outline"
              className="w-full rounded-lg border-[#D7DEE9] bg-white text-[#111B4D]"
            >
              <LogOut className="h-4 w-4" />
              Déconnexion
            </Button>
          }
        />
      </div>
    </div>
  );
}

function MobileBottomNav({
  pathname,
  notificationCount,
  messageCount,
  marketplaceV2 = false,
}: {
  pathname: string | null;
  notificationCount: number;
  messageCount: number;
  marketplaceV2?: boolean;
}) {
  return (
    <nav
      data-professor-mobile-nav
      className="professor-mobile-nav fixed inset-x-0 z-40 border-t border-[#E1E7F2] bg-white px-2 py-2 lg:hidden"
      style={{ bottom: "0px" }}
      aria-label="Navigation professeur mobile"
    >
      <div className="grid grid-cols-4 gap-1">
        {(marketplaceV2 ? marketplaceMobileNavItems : mobileNavItems).map((item) => {
          const active = item.exact ? pathname === item.href : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={cn(
                "relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold transition-colors",
                active ? "bg-[#111B4D] text-white" : "bg-white text-[#64748B] hover:bg-white hover:text-[#111B4D]",
              )}
              aria-current={active ? "page" : undefined}
            >
              <item.icon className="h-4 w-4" />
              <span className="max-w-full truncate">{item.label}</span>
              {item.href === "/professeur/messages" && !!messageCount && (
                <span
                  className={cn(
                    "absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-xs font-semibold",
                    active ? "bg-white text-[#111B4D]" : "bg-[#111B4D] text-white",
                  )}
                >
                  {messageCount > 9 ? "9+" : messageCount}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function MiniCounter({ label, value }: { label: string; value: number }) {
  return (
    <div data-professor-mini-counter className="rounded-lg border border-[#E6EAF3] bg-white px-2 py-2">
      <p className="text-sm font-semibold text-[#111B4D]">{value > 99 ? "99+" : value}</p>
      <p className="truncate text-[10px] font-semibold text-[#64748B]">{label}</p>
    </div>
  );
}

function SidebarSignal({
  href,
  label,
  value,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  value: number;
  active?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      data-professor-sidebar-signal
      href={href}
      prefetch={false}
      onClick={onNavigate}
      className={cn(
        "flex min-h-10 items-center justify-between rounded-lg border px-2.5 text-xs font-semibold transition-colors",
        active
          ? "border-[#111B4D] bg-[#111B4D] text-white"
          : "border-[#E6EAF3] bg-white text-[#475569] hover:border-[#111B4D] hover:text-[#111B4D]",
      )}
    >
      <span className="truncate">{label}</span>
      <span className={cn(
        "ml-2 rounded-lg px-1.5 py-0.5 text-[11px] font-bold",
        active ? "bg-white text-[#111B4D]" : "bg-white text-[#111B4D] ring-1 ring-[#E6EAF3]",
      )}>
        {value > 99 ? "99+" : value}
      </span>
    </Link>
  );
}
