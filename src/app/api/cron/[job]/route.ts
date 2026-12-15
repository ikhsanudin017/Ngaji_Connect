import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { validSecret } from "@/lib/auth";
import { errorResponse, fail } from "@/lib/errors";
import { jakartaDate } from "@/lib/domain";
import { generateInvoices, markOverdue } from "@/services/finance";
import { queueReminders, processQueue } from "@/services/notifications";
import { runDailyScheduleReminders } from "@/services/portal";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ job: string }> },
) {
  try {
    if (
      !validSecret(
        request.headers.get("authorization")?.startsWith("Bearer ")
          ? request.headers.get("authorization")!.slice(7)
          : null,
        process.env.CRON_SECRET,
      )
    )
      fail(401, "Tidak diizinkan");
    const { job } = await context.params;
    if (!["daily", "notifications", "schedule-reminders"].includes(job))
      fail(404, "Cron tidak ditemukan");
    let summary: Record<string, unknown> = {};
    try {
      if (job === "daily") {
        summary.invoices = await generateInvoices(jakartaDate().slice(0, 7));
        await markOverdue(getDb());
        summary.reminders = await queueReminders();
        summary.scheduleReminders = await runDailyScheduleReminders();
        await getDb().execute(
          sql`delete from auth_sessions where expires_at<now()`,
        );
        await getDb().execute(
          sql`delete from login_limits where reset_at<now()-interval '1 day'`,
        );
      } else if (job === "schedule-reminders") {
        summary = await runDailyScheduleReminders();
      } else {
        summary = await processQueue();
      }
      await getDb().execute(
        sql`insert into automation_runs(kind,success,summary) values(${job},true,${JSON.stringify(summary)}::jsonb)`,
      );
      return Response.json(summary);
    } catch (e) {
      await getDb().execute(
        sql`insert into automation_runs(kind,success,summary) values(${job},false,'{"error":"RUN_FAILED"}'::jsonb)`,
      );
      throw e;
    }
  } catch (error) {
    return errorResponse(error);
  }
}
