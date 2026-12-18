import { InscriptionForm } from "@/components/auth/inscription-form";
import { getSafeInternalReturnPath } from "@/lib/safe-return-path";

export const metadata = { title: "Créer un compte client", robots: { index: false, follow: false } };

export default async function InscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;

  return <InscriptionForm returnTo={getSafeInternalReturnPath(from)} />;
}
