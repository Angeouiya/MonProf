import { RecoveryPanel } from "@/components/auth/recovery-panel";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata = { title: "Mot de passe oublié", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <RecoveryPanel title="Mot de passe oublié" description="Indiquez l’adresse email ou le numéro de téléphone de votre compte client.">
      <ForgotPasswordForm />
    </RecoveryPanel>
  );
}
