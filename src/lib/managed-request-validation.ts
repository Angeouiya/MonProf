import { ManagedCourseError } from "./managed-course-error";
import { managedPrice, managedRequestSchema, managedSlots } from "./managed-courses-core";

export function validateManagedRequest(raw: unknown, enteredByAdmin = false) {
  const input = managedRequestSchema.parse(raw);
  if (!enteredByAdmin && !input.accepted) {
    throw new ManagedCourseError("Acceptez les conditions et le récapitulatif.", 400);
  }
  if (input.courseFormat === "HOME" && !input.commune) {
    throw new ManagedCourseError("La commune du cours est requise.", 400);
  }
  const phone = input.phone.replace(/\s/g, "").replace(/^\+225/, "");
  if (!/^(01|05|07)\d{8}$/.test(phone)) {
    throw new ManagedCourseError("Numéro mobile ivoirien invalide.", 400);
  }
  let slots: ReturnType<typeof managedSlots>;
  try {
    slots = managedSlots(input);
  } catch (error) {
    throw new ManagedCourseError(error instanceof Error ? error.message : "Dates invalides.", 400);
  }
  const price = managedPrice(input.journey, input.className, slots.length);
  if (input.quotedTotal !== price.total) {
    throw new ManagedCourseError("Le tarif a changé. Actualisez le récapitulatif avant d’accepter.");
  }
  return { input, phone, slots, price };
}
