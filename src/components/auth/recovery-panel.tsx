import { LockKeyhole } from "lucide-react";
import { PrivateAccessShell } from "@/components/managed/private-access-shell";

export function RecoveryPanel({ title, description, children }: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <PrivateAccessShell>
      <section data-auth-page>
        <div data-private-login-layout>
          <div className="mb-5 text-center">
            <div data-auth-icon aria-hidden="true"><LockKeyhole /></div>
            <h1 className="mt-4 text-2xl sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          </div>
          <div data-auth-surface>{children}</div>
        </div>
      </section>
    </PrivateAccessShell>
  );
}
