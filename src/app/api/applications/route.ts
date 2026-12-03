import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { audit, checkOrigin, rateLimit } from "@/lib/auth";
import { body, errorResponse, fail } from "@/lib/errors";
import { phoneSchema } from "@/lib/domain";

export const runtime = "nodejs";

const applicationSchema = z.object({
  name: z.string().trim().min(2).max(160),
  whatsapp: phoneSchema,
  email: z.preprocess(
    (value) => (value === "" ? null : value),
    z.email().max(254).nullable().optional(),
  ),
  program_interest: z.string().trim().max(100).nullable().optional(),
  level: z.string().trim().max(100).nullable().optional(),
  availability: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  consent: z.literal(true),
  website: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    await rateLimit(`application:${forwarded || "unknown"}`, 5, 15);
    const input = applicationSchema.parse(await body(request));
    if (input.website) return Response.json({ ok: true }, { status: 201 });
    const result = await getDb().transaction(async (tx) => {
      const row = (
        await tx.execute(sql`
          insert into student_applications
            (name,whatsapp,email,program_interest,level,availability,notes)
          values
            (${input.name},${input.whatsapp},${input.email ?? null},${input.program_interest ?? null},
             ${input.level ?? null},${input.availability ?? null},${input.notes ?? null})
          returning id
        `)
      ).rows[0];
      if (!row) fail(500, "Pendaftaran belum dapat disimpan");
      await audit(tx, null, "APPLICATION_CREATED", "student_applications", String(row.id));
      return row;
    });
    return Response.json({ ok: true, id: result.id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
