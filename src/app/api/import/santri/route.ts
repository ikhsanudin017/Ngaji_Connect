import { z } from "zod";
import { getDb } from "@/db";
import {
  checkOrigin,
  requireActor,
  hashPassword,
  encryptPassword,
  audit,
  rateLimit,
} from "@/lib/auth";
import { errorResponse, fail } from "@/lib/errors";
import { userSchema, studentSchema } from "@/lib/validation";
import { insertRow } from "@/lib/sql";
import { parseStudentImport } from "@/lib/import-students";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const actor = await requireActor(["SUPER_ADMIN"]);
    await rateLimit(`import:${actor.id}`, 3, 15);
    if (Number(request.headers.get("content-length") ?? 0) > 2 * 1024 * 1024)
      fail(413, "Berkas maksimal 2 MB");
    const format = request.headers
      .get("content-type")
      ?.includes("spreadsheetml")
      ? "xlsx"
      : "csv";
    const parsed = await parseStudentImport(
      Buffer.from(await request.arrayBuffer()),
      format,
    );
    const rows = parsed.map((r, i) => {
      try {
        const account = userSchema.parse({
          name: r.name,
          username: r.username,
          email: r.email || null,
          password: r.temporary_password,
          role: "SANTRI",
          active: true,
        });
        const profile = studentSchema.parse({
          user_id: crypto.randomUUID(),
          gender: r.gender,
          guardian_name: r.guardian_name || null,
          whatsapp: r.whatsapp || null,
          start_date: r.start_date,
          end_date: r.end_date || null,
          level: r.level,
          monthly_fee: Number(r.monthly_fee),
          status: "AKTIF",
        });
        return { account, profile };
      } catch (e) {
        if (e instanceof z.ZodError)
          fail(
            400,
            `Baris ${i + 2}: ${e.issues.map((x) => x.message).join(", ")}`,
          );
        throw e;
      }
    });
    const hashes = await Promise.all(
      rows.map((r) => hashPassword(r.account.password)),
    );
    await getDb().transaction(async (tx) => {
      for (const [i, row] of rows.entries()) {
        const { password, ...account } = row.account;
        const user = await insertRow(tx, "users", {
          ...account,
          password_hash: hashes[i],
          password_encrypted: encryptPassword(password),
          must_change_password: false,
        });
        await insertRow(tx, "student_profiles", {
          ...row.profile,
          user_id: user.id,
          student_code: `NC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        });
      }
      await audit(
        tx,
        actor.id,
        "STUDENTS_IMPORTED",
        "student_profiles",
        undefined,
        { count: rows.length },
      );
    });
    return Response.json({ count: rows.length });
  } catch (error) {
    return errorResponse(error);
  }
}
