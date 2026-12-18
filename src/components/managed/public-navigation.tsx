"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronDown, CircleHelp, LifeBuoy, GraduationCap, Menu, MessageCircle, UserRound, WalletCards } from "lucide-react";
import styles from "./managed-public.module.css";

const links = [
  { href: "/demande-cours", label: "Demander un cours", icon: BookOpen },
  { href: "/tarifs", label: "Tarifs", icon: WalletCards },
  { href: "/comment-ca-marche", label: "Comment ça marche", icon: CircleHelp },
  { href: "/aide", label: "Aide", icon: LifeBuoy },
  { href: "/contact", label: "Contact", icon: MessageCircle },
];

function AccountMenu() {
  return (
    <details name="managed-navigation" className={styles.accountMenu}>
      <summary className={styles.account}><UserRound size={17} aria-hidden="true" />Mon espace<ChevronDown size={15} aria-hidden="true" /></summary>
      <nav aria-label="Choisir un espace">
        <a href="/client"><UserRound size={18} aria-hidden="true" />Espace client</a>
        <a href="/professeur"><GraduationCap size={18} aria-hidden="true" />Espace professeur</a>
      </nav>
    </details>
  );
}

export function PublicNavigation() {
  const path = usePathname();
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function close(event: Event) {
      const open = group.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (!open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        open.querySelector("summary")?.focus();
      } else if (event.target instanceof Node && open.contains(event.target)) return;
      open.open = false;
    }
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, []);
  const items = links.map(({ href, label, icon: Icon }) => (
    <a key={href} href={href} aria-current={path === href ? "page" : undefined}>
      <Icon size={17} aria-hidden="true" />{label}
    </a>
  ));
  return (
    <div ref={group}>
      <nav aria-label="Navigation principale" className={styles.desktopNav}>{items}<AccountMenu /></nav>
      <div className={styles.mobileActions}>
        <AccountMenu />
        <details name="managed-navigation" className={styles.mobileMenu}>
          <summary className={styles.iconButton} aria-label="Ouvrir le menu"><Menu size={20} aria-hidden="true" /></summary>
          <nav aria-label="Navigation principale">{items}</nav>
        </details>
      </div>
    </div>
  );
}
