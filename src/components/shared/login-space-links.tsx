import Link from "next/link";
import { GraduationCap, UserRound } from "lucide-react";

const spaces = [
  { role: "CLIENT", href: "/connexion", label: "Client", icon: UserRound },
  { role: "TEACHER", href: "/professeur/connexion", label: "Professeur", icon: GraduationCap },
] as const;

export function LoginSpaceLinks({ active }: { active: (typeof spaces)[number]["role"] }) {
  return (
    <nav aria-label="Choisir un espace de connexion" data-login-spaces>
      {spaces.map(({ role, href, label, icon: Icon }) => (
        <Link key={role} href={href} prefetch={false} aria-current={active === role ? "page" : undefined}>
          <Icon size={16} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
