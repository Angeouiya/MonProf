import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = { title: "Aide" };

export default function SupportRedirectPage() {
  redirect("/client/service-client");
}
