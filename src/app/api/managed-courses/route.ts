import { createManagedDossier } from "@/lib/managed-courses";
import { getSessionUser } from "@/lib/session";
import { createD1ManagedRequest, managedD1IntakeEnabled } from "@/lib/managed-d1-intake";
import {
  managedBody,
  managedError,
  managedGuard,
  managedResponse,
} from "@/lib/managed-courses-http";
export async function POST(request: Request) {
  try {
    managedGuard(request, true);
    const body = await managedBody(request);
    if (managedD1IntakeEnabled()) return managedResponse(await createD1ManagedRequest(body));
    const client = await getSessionUser();
    const result = await createManagedDossier(
      body,
      undefined,
      client?.role === "CLIENT" && !client.passwordMustChange
        ? client.id
        : undefined,
    );
    // No public dossier ID, phone lookup or personal details exposed.
    return managedResponse({
      reference: result.reference,
      path: "path" in result ? result.path : undefined,
    });
  } catch (error) {
    return managedError(error);
  }
}
