import type { Prisma } from "@prisma/client";
import { normalizeAccountEmail, normalizeLoginPhone } from "@/lib/account-phone";

export function teacherIdentifier(value?: string | null) {
  const input = value?.trim();
  if (!input || input.length > 254) return null;
  if (input.includes("@")) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input) ? normalizeAccountEmail(input) : null;
  }
  return /^[+\d().\s-]+$/.test(input) ? normalizeLoginPhone(input) : null;
}

// A portal phone is a dedicated, unique login. If there is no direct match,
// accept only an unambiguous contact. Never try another record after bcrypt.
export async function findTeacherLoginId(
  db: Pick<Prisma.TransactionClient, "$queryRaw">,
  value?: string | null,
) {
  const identifier = teacherIdentifier(value);
  if (!identifier) return null;
  const byEmail = identifier.includes("@");
  const matches = byEmail
    ? await db.$queryRaw<{ id: string }[]>`
        SELECT id FROM competence."Teacher"
        WHERE lower(regexp_replace(btrim(email), '^: +', '')) = ${identifier} LIMIT 2`
    : await db.$queryRaw<{ id: string }[]>`
        WITH direct AS (
          SELECT id FROM competence."Teacher" WHERE "portalPhone" = ${identifier}
        )
        SELECT id FROM direct
        UNION ALL
        SELECT id FROM competence."Teacher"
        WHERE NOT EXISTS (SELECT 1 FROM direct)
          AND regexp_replace(phone, '[^0-9]', '', 'g') IN (
            ${identifier.slice(1)}, ${"00" + identifier.slice(1)},
            ${/^\+225\d{10}$/.test(identifier) ? identifier.slice(4) : identifier.slice(1)}
          )
        LIMIT 2`;
  return matches.length === 1 ? matches[0].id : null;
}
