"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarCheck,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  WalletCards,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/shared/back-button";
import { BrandLogo } from "@/components/shared/brand-logo";
import type { TeacherJourney } from "@/lib/teacher-journeys";
import { cn } from "@/lib/utils";

const navLinks = [
  { href: "/professeurs", label: "Trouver un professeur" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/contact", label: "Contact" },
];

const legacyTrustSignals = [
  { icon: ShieldCheck, label: "Professeurs vérifiés" },
  { icon: CalendarCheck, label: "Séances de 2h" },
  { icon: WalletCards, label: "Paiement sécurisé" },
];

const marketplaceTrustSignals = [
  { icon: ShieldCheck, label: "Professeurs vérifiés" },
  { icon: CalendarCheck, label: "Cours dès 1h" },
  { icon: WalletCards, label: "Règlement direct au professeur" },
];

const neutralTrustSignals = [
  { icon: ShieldCheck, label: "Professeurs vérifiés" },
  { icon: CalendarCheck, label: "Cours en ligne ou à domicile" },
  { icon: WalletCards, label: "Prix annoncé avant confirmation" },
];

const mobileNavBase = [
  { href: "/", label: "Accueil", icon: Home, exact: true },
  { href: "/professeurs", label: "Profs", icon: Search },
  { href: "/tarifs", label: "Tarifs", icon: WalletCards },
];

const publicRootPaths = new Set([
  "/",
  "/professeurs",
  "/tarifs",
  "/partenariat",
  "/contact",
]);

type PublicSessionRole = "CLIENT" | "ADMIN" | "TEACHER";

const sessionDestinations: Record<
  PublicSessionRole,
  { href: string; label: string; navLabel: string }
> = {
  CLIENT: { href: "/client", label: "Mon espace", navLabel: "Espace" },
  ADMIN: {
    href: "/admin",
    label: "Service client",
    navLabel: "Service client",
  },
  TEACHER: { href: "/professeur", label: "Mon espace", navLabel: "Espace" },
};

export function PublicLayout({
  children,
  backFallbackHref = "/",
  activeJourney,
  marketplaceMode,
}: {
  children: React.ReactNode;
  backFallbackHref?: string;
  activeJourney?: TeacherJourney | "";
  marketplaceMode?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const hideGlobalBookingAction = isPublicTeacherDetail(pathname);
  const hideMobileNav = shouldHidePublicMobileNav(pathname);
  const hideFooter = shouldHidePublicFooter(pathname);
  const professorListHref = marketplaceMode
    ? buildMarketplaceJourneyHref(activeJourney)
    : buildPublicJourneyHref("/professeurs", activeJourney);
  const tariffsHref = buildPublicJourneyHref("/tarifs", activeJourney);
  const trustSignals =
    marketplaceMode === true
      ? marketplaceTrustSignals
      : marketplaceMode === false
        ? legacyTrustSignals
        : neutralTrustSignals;
  const journeyAwareNavLinks = navLinks
    .filter((link) => !marketplaceMode || link.href !== "/partenariat")
    .map((link) => ({
      ...link,
      href:
        marketplaceMode && link.href === "/professeurs"
          ? professorListHref
          : buildPublicJourneyHref(link.href, activeJourney),
      baseHref: link.href,
    }));
  const [sessionRole, setSessionRole] = useState<PublicSessionRole | null>(
    null,
  );

  useEffect(() => {
    if (hideFooter) return;
    const controller = new AbortController();
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void readPublicSessionRole(controller.signal)
        .then((role) => {
          if (!cancelled) setSessionRole(role);
        })
        .catch(() => undefined);
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [hideFooter]);
  const sessionDestination = sessionRole
    ? sessionDestinations[sessionRole]
    : null;
  const isAuthenticated = sessionDestination !== null;

  return (
    <div
      className={cn(
        "public-shell flex min-h-screen flex-col bg-white",
        hideMobileNav
          ? "public-shell--mobile-nav-hidden"
          : "public-shell--mobile-nav-visible",
      )}
      data-public-mobile-menu-open={mobileOpen ? "true" : "false"}
    >
      <header data-public-topbar className="app-topbar fixed inset-x-0 top-0 z-[70] w-full border-b border-[#E3E8F2] bg-white">
        <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <Link
            href="/"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-1.5 transition hover:bg-white"
            onClick={() => setMobileOpen(false)}
          >
            <BrandLogo priority />
          </Link>

          <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
            {journeyAwareNavLinks.map((link) => (
              <Link
                key={link.baseHref}
                href={link.href}
                prefetch={false}
                aria-current={pathname?.startsWith(link.baseHref) ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold transition-colors",
                  pathname?.startsWith(link.baseHref)
                    ? "border border-[#C4D5EB] bg-[#EAF2FC] text-[#17395E]"
                    : "bg-white text-[#475569] hover:bg-[#F2F6FB] hover:text-[#17395E]",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {sessionDestination && (
              <Button
                asChild
                variant="outline"
                className="min-h-11 rounded-lg border-[#CAD7F2] bg-white px-4 text-[#111B4D] hover:border-[#111B4D] hover:bg-white"
              >
                <Link href={sessionDestination.href} prefetch={false}>
                  <LayoutDashboard className="mr-1.5 h-4 w-4" />{" "}
                  {sessionDestination.label}
                </Link>
              </Button>
            )}
            {!isAuthenticated && (
              <Button
                asChild
                variant="ghost"
                className="min-h-11 rounded-lg px-4 text-[#111827] hover:bg-white hover:text-[#111B4D]"
              >
                <Link href="/connexion" prefetch={false}>
                  Connexion
                </Link>
              </Button>
            )}
            {!isAuthenticated && !hideGlobalBookingAction && (
              <Button
                asChild
                className="min-h-11 rounded-lg bg-[#111B4D] px-5 text-white hover:bg-[#1E2A78]"
              >
                <Link href={professorListHref} prefetch={false}>
                  Réserver
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>

          <button
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#CAD7F2] bg-white text-[#111B4D] transition hover:border-[#111B4D] hover:bg-white lg:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Fermer le menu"
            className="app-topbar-offset fixed inset-x-0 bottom-0 z-50 bg-[#111827]/25 backdrop-blur-[1px] lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className="fixed inset-x-0 z-[60] overflow-y-auto border-b border-[#E3E8F2] bg-white shadow-[0_18px_40px_rgba(17,24,39,0.14)] lg:hidden"
            style={{
              top: "var(--app-topbar-height)",
              maxHeight: "calc(100dvh - var(--app-topbar-height))",
            }}
          >
            <nav className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4">
              <Link
                href={professorListHref}
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-14 items-center justify-between rounded-lg border border-[#CAD7F2] bg-[#111B4D] px-4 text-sm font-semibold text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  Trouver un professeur
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {journeyAwareNavLinks
                .filter((link) => link.baseHref !== "/professeurs")
                .map((link) => (
                  <Link
                    key={link.baseHref}
                    href={link.href}
                    prefetch={false}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "inline-flex min-h-12 items-center rounded-lg px-4 text-sm font-semibold transition",
                      pathname?.startsWith(link.baseHref)
                        ? "border border-[#DDE6F7] bg-white text-[#111B4D]"
                        : "bg-white text-[#475569] hover:bg-white hover:text-[#111B4D]",
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              <div className="mt-2 grid grid-cols-1 gap-2 rounded-lg border border-[#E3E8F2] bg-white p-3 min-[430px]:grid-cols-3">
                {trustSignals.map((signal) => {
                  const Icon = signal.icon;
                  return (
                    <div
                      key={signal.label}
                      className="flex min-h-11 items-center gap-2 rounded-lg bg-white px-3 text-xs font-semibold text-[#111B4D]"
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{signal.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-col gap-2 border-t border-[#E3E8F2] pt-3">
                {sessionDestination && (
                  <Button
                    asChild
                    variant="outline"
                    className="min-h-12 w-full rounded-lg border-[#CAD7F2] bg-white text-[#111B4D] hover:border-[#111B4D] hover:bg-white"
                  >
                    <Link
                      href={sessionDestination.href}
                      prefetch={false}
                      onClick={() => setMobileOpen(false)}
                    >
                      <LayoutDashboard className="mr-1.5 h-4 w-4" />{" "}
                      {sessionDestination.label}
                    </Link>
                  </Button>
                )}
                {!isAuthenticated && (
                  <>
                    <Button
                      asChild
                      variant="outline"
                      className="min-h-12 w-full rounded-lg border-[#CAD7F2] bg-white text-[#111B4D] hover:border-[#111B4D] hover:bg-white"
                    >
                      <Link
                        href="/connexion"
                        prefetch={false}
                        onClick={() => setMobileOpen(false)}
                      >
                        Connexion
                      </Link>
                    </Button>
                    <Button
                      asChild
                      className="min-h-12 w-full rounded-lg bg-[#111B4D] text-white hover:bg-[#1E2A78]"
                    >
                      <Link
                        href={professorListHref}
                        prefetch={false}
                        onClick={() => setMobileOpen(false)}
                      >
                        Réserver une séance
                        <ArrowRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </nav>
          </div>
        </>
      )}
      <div className="app-topbar-spacer" aria-hidden="true" />

      {shouldShowPublicBack(pathname) && (
        <div className="border-b border-[#E3E8F2] bg-white">
          <div className="mx-auto flex max-w-7xl px-4 py-2 sm:px-6 lg:px-8">
            <BackButton fallbackHref={backFallbackHref} />
          </div>
        </div>
      )}

      <main
        data-public-main
        className={cn(
          "flex-1",
          !hideMobileNav && "public-main-with-mobile-nav",
        )}
      >
        {children}
      </main>

      {!hideFooter && (
        <footer
          className={cn(
            "mt-auto hidden border-t border-[#E3E8F2] bg-white sm:block lg:pb-0",
            hideMobileNav ? "pb-0" : "pb-24",
          )}
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-7 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div>
              <BrandLogo />
              <p className="mt-2 text-xs font-medium text-[#64748B]">
                © {new Date().getFullYear()} Compétence · Cocody, Abidjan
              </p>
            </div>
            <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-[#64748B]">
              <Link
                href={tariffsHref}
                prefetch={false}
                className="min-h-10 content-center hover:text-[#111B4D]"
              >
                Tarifs
              </Link>
              <Link
                href="/contact"
                prefetch={false}
                className="min-h-10 content-center hover:text-[#111B4D]"
              >
                Aide
              </Link>
              <Link
                href="/conditions-utilisation"
                prefetch={false}
                className="min-h-10 content-center hover:text-[#111B4D]"
              >
                Conditions
              </Link>
              <Link
                href="/politique-confidentialite"
                prefetch={false}
                className="min-h-10 content-center hover:text-[#111B4D]"
              >
                Confidentialité
              </Link>
            </nav>
          </div>
        </footer>
      )}
      {!hideMobileNav && !mobileOpen && (
        <PublicMobileNav
          pathname={pathname}
          sessionRole={sessionRole}
          activeJourney={activeJourney}
          marketplaceMode={marketplaceMode}
        />
      )}
    </div>
  );
}

function shouldHidePublicMobileNav(pathname: string | null) {
  if (!pathname) return false;
  if (isPublicTeacherDetail(pathname)) return true;
  if (pathname.startsWith("/connexion")) return true;
  if (pathname.startsWith("/inscription")) return true;
  if (pathname.startsWith("/mot-de-passe-oublie")) return true;
  if (pathname.startsWith("/reinitialiser-mot-de-passe")) return true;
  return false;
}

function shouldHidePublicFooter(pathname: string | null) {
  if (!pathname) return false;
  return (
    pathname.startsWith("/connexion") ||
    pathname.startsWith("/inscription") ||
    pathname.startsWith("/mot-de-passe-oublie") ||
    pathname.startsWith("/reinitialiser-mot-de-passe")
  );
}

function PublicMobileNav({
  pathname,
  sessionRole,
  activeJourney,
  marketplaceMode,
}: {
  pathname: string | null;
  sessionRole: PublicSessionRole | null;
  activeJourney?: TeacherJourney | "";
  marketplaceMode?: boolean;
}) {
  const accountLink = sessionRole
    ? {
        href: sessionDestinations[sessionRole].href,
        label: sessionDestinations[sessionRole].navLabel,
        icon: LayoutDashboard,
      }
    : { href: "/connexion", label: "Compte", icon: GraduationCap };
  const items = [
    ...mobileNavBase.map((item) => ({
      ...item,
      href:
        marketplaceMode && item.href === "/professeurs"
          ? buildMarketplaceJourneyHref(activeJourney)
          : buildPublicJourneyHref(item.href, activeJourney),
      baseHref: item.href,
    })),
    { ...accountLink, baseHref: accountLink.href },
  ];

  return (
    <nav
      data-public-mobile-nav
      className="public-mobile-nav fixed inset-x-0 z-40 border-t border-[#E1E7F2] bg-white px-2 py-2 lg:hidden"
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      aria-label="Navigation publique mobile"
    >
      <div className="grid grid-cols-4 gap-1">
        {items.map((item) => {
          const active =
            "exact" in item && item.exact
              ? pathname === item.baseHref
              : pathname?.startsWith(item.baseHref);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[0.7rem] font-semibold transition-colors",
                active
                  ? "bg-[#111B4D] text-white"
                  : "bg-white text-[#64748B] hover:bg-white hover:text-[#111B4D]",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-full truncate leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function buildPublicJourneyHref(
  href: string,
  activeJourney?: TeacherJourney | "",
) {
  if (!activeJourney) return href;
  if (!href.startsWith("/professeurs") && !href.startsWith("/tarifs"))
    return href;

  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("journey", activeJourney);
  const serialized = params.toString();
  return serialized ? `${path}?${serialized}` : path;
}

function buildMarketplaceJourneyHref(activeJourney?: TeacherJourney | "") {
  return activeJourney ? `/trouver?journey=${activeJourney}` : "/trouver";
}

function isPublicTeacherDetail(pathname: string | null) {
  return Boolean(pathname && /^\/professeurs\/[^/]+/.test(pathname));
}

function shouldShowPublicBack(pathname: string | null) {
  return Boolean(pathname && !publicRootPaths.has(pathname));
}

async function readPublicSessionRole(
  signal: AbortSignal,
): Promise<PublicSessionRole | null> {
  const response = await fetch("/api/auth/me", { cache: "no-store", signal });
  if (!response.ok) return null;

  const payload = (await response.json()) as {
    user?: { role?: string } | null;
  };
  const role = payload.user?.role;
  return role === "CLIENT" || role === "ADMIN" || role === "TEACHER"
    ? role
    : null;
}
