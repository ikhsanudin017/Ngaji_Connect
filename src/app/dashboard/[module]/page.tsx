import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { requireActor } from "@/lib/auth";
import { modules } from "@/lib/modules";
import { ModuleShell } from "@/components/module-shell";
import { ModulePage } from "@/components/module-page";

function suggestUsername(name: string) {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 40);
  if (base.length >= 3) return base;
  return `${base || "calon"}.santri`;
}

export default async function ModuleRoute({
  params,
  searchParams,
}: {
  params: Promise<{ module: string }>;
  searchParams: Promise<{ student_id?: string; add?: string; session_id?: string; invoice_id?: string; evaluation_id?: string; application_id?: string }>;
}) {
  const { module } = await params;
  const actor = await requireActor();
  if (
    !Object.hasOwn(modules, module) ||
    !modules[module].read.includes(actor.role)
  )
    notFound();
  const query = await searchParams;
  let applicantPreset: Record<string, unknown> = {};
  if (module === "santri" && actor.role === "SUPER_ADMIN" && query.application_id) {
    const parsedId = z.uuid().safeParse(query.application_id);
    if (parsedId.success) {
      const app = (
        await getDb().execute(
          sql`select id,name,whatsapp,email,program_interest,level,availability,notes from student_applications where id=${parsedId.data}`,
        )
      ).rows[0] as Record<string, unknown> | undefined;
      if (app) {
        const programLabels: Record<string, string> = {
          IQRA: "Iqra",
          TAHSIN: "Tahsin Al-Qur'an",
          TAHFIDZ: "Tahfidz & Murajaah",
        };
        const programText = app.program_interest
          ? (programLabels[String(app.program_interest)] ?? String(app.program_interest))
          : "";
        const noteParts = [
          app.availability ? `Waktu belajar: ${String(app.availability)}` : "",
          app.notes ? `Catatan pendaftar: ${String(app.notes)}` : "",
        ].filter(Boolean);
        applicantPreset = {
          application_id: String(app.id),
          account_name: String(app.name ?? ""),
          account_username: suggestUsername(String(app.name ?? "")),
          ...(app.email ? { account_email: String(app.email) } : {}),
          ...(app.whatsapp ? { whatsapp: String(app.whatsapp) } : {}),
          level: String(app.level || programText || "Iqra 1"),
          ...(noteParts.length ? { notes: noteParts.join(" · ") } : {}),
        };
      }
    }
  }
  const preset = {
    ...(query.student_id ? { student_id: query.student_id, student_ids: [query.student_id] } : {}),
    ...(query.session_id ? { session_id: query.session_id } : {}),
    ...(query.invoice_id ? { invoice_id: query.invoice_id } : {}),
    ...(query.evaluation_id ? { evaluation_id: query.evaluation_id } : {}),
    ...applicantPreset,
  };
  return (
    <ModuleShell>
      <ModulePage
        key={`${module}-${query.student_id ?? ""}-${query.add ?? ""}-${query.session_id ?? ""}-${query.invoice_id ?? ""}-${query.evaluation_id ?? ""}-${query.application_id ?? ""}`}
        moduleKey={module}
        actor={actor}
        studentId={query.student_id}
        openCreate={query.add === "1"}
        preset={preset}
      />
    </ModuleShell>
  );
}
