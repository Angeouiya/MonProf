import { HelpQuestions } from "@/components/managed/help-questions";
import { InformationHeader, SupportPrompt } from "@/components/managed/information";
import { ManagedPublicShell } from "@/components/managed/public-shell";
import { MANAGED_PROFESSIONAL_SESSION_PRICE } from "@/lib/managed-courses-core";
import { formatFCFA } from "@/lib/format";

export const metadata = {
  title: "Centre d’aide",
  description: "Demander un cours, modifier une séance, retrouver un accès ou suivre un règlement sur Compétence.",
};

export default function HelpPage() {
  return (
    <ManagedPublicShell>
      <InformationHeader kind="help" title="Centre d’aide"
        intro="Trouvez une réponse sur vos cours, vos règlements ou votre accès à Compétence." />
      <HelpQuestions price={formatFCFA(MANAGED_PROFESSIONAL_SESSION_PRICE)} />
      <SupportPrompt help />
    </ManagedPublicShell>
  );
}
