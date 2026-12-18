import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ENTRY_COOKIE, validEntry } from "@/lib/admin-entry";
import { getSessionUser } from "@/lib/session";

export const metadata = { title: "Connexion privée", robots: { index: false, follow: false } };

export default async function PrivateSignIn({ children }: { children: React.ReactNode }) {
  if (!validEntry((await cookies()).get(ENTRY_COOKIE)?.value)) notFound();
  const user = await getSessionUser();
  if (user && user.role !== "ADMIN") notFound();
  return children;
}
