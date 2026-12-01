import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { requireActor, checkOrigin, rateLimit } from "@/lib/auth";
import { body, errorResponse, fail } from "@/lib/errors";
import { listModule, writeCatalog, removeRecord, registerProfile } from "@/services/catalog";
import {
  createSchedule,
  changeLesson,
  resetAttendance,
  saveJournal,
  saveEvaluation,
  publishReport,
} from "@/services/academic";
import { createInvoice, recordPayment, editInvoice, editPayment, cancelInvoice, verifyPayment } from "@/services/finance";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  context: { params: Promise<{ module: string }> },
) {
  try {
    const actor = await requireActor();
    const { module } = await context.params;
    if (module.startsWith("akun-")) {
      if (actor.role !== "SUPER_ADMIN") fail(403, "Akses admin diperlukan");
      const role = (
        {
          "akun-santri": "SANTRI",
          "akun-pengajar": "PENGAJAR",
          "akun-wali": "ORANG_TUA",
        } as Record<string, string>
      )[module];
      if (!role) fail(404, "Modul tidak ditemukan");
      const rows = (
        await getDb().execute(
          sql`select id,name,username from users where role=${role} and active order by name limit 1000`,
        )
      ).rows;
      return Response.json({ rows, total: rows.length });
    }
    const params = new URL(request.url).searchParams;
    return Response.json(
      await listModule(actor, module, params, params.get("options") === "1"),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ module: string }> },
) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    await rateLimit(`write:${actor.id}`, 150, 5);
    const { module } = await context.params;
    const input = await body(request);
    if (new URL(request.url).searchParams.get("register") === "1") {
      return Response.json(await registerProfile(actor, module, input), { status: 201 });
    }
    const data =
      module === "jadwal"
        ? await createSchedule(actor, input)
        : module === "jurnal"
          ? await saveJournal(actor, input)
          : module === "evaluasi"
            ? await saveEvaluation(actor, input)
            : module === "rapor"
              ? await publishReport(actor, input)
              : module === "tagihan"
                ? await createInvoice(actor, input)
                : module === "pembayaran"
                  ? await recordPayment(actor, input)
                  : await writeCatalog(actor, module, input);
    return Response.json(data, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(
  request: Request,
  context: { params: Promise<{ module: string }> },
) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    const { module } = await context.params;
    const input = z
      .object({ id: z.uuid(), data: z.unknown() })
      .parse(await body(request));
    await rateLimit(`write:${actor.id}`, 150, 5);
    return Response.json(
      module === "rapor" ? await publishReport(actor, { ...z.record(z.string(), z.unknown()).parse(input.data), id: input.id })
      : module === "tagihan" ? await editInvoice(actor, input.id, input.data)
      : module === "pembayaran" ? await editPayment(actor, input.id, input.data)
      : module === "jurnal"
        ? await saveJournal(actor, input.data, input.id)
        : module === "evaluasi"
          ? await saveEvaluation(actor, input.data, input.id)
          : await writeCatalog(actor, module, input.data, input.id),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function DELETE(
  request: Request,
  context: { params: Promise<{ module: string }> },
) {
  try {
    checkOrigin(request);
    const actor = await requireActor();
    const { module } = await context.params;
    const input = z.object({ id: z.uuid() }).parse(await body(request));
    await rateLimit(`write:${actor.id}`, 150, 5);
    return Response.json(
      module === "absensi" ? await resetAttendance(actor, input.id)
      : module === "jadwal" ? await changeLesson(actor, { id: input.id, action: "CANCEL" })
      : module === "tagihan" ? await cancelInvoice(actor, input.id)
      : module === "pembayaran" ? await verifyPayment(actor, input.id, false)
      : await removeRecord(actor, module, input.id),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
