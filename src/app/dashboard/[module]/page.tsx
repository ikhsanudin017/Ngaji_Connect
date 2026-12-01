import { notFound } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { modules } from "@/lib/modules";
import { ModulePage } from "@/components/module-page";
export default async function ModuleRoute({
  params,
  searchParams,
}: {
  params: Promise<{ module: string }>;
  searchParams: Promise<{ student_id?: string; add?: string; session_id?: string; invoice_id?: string; evaluation_id?: string }>;
}) {
  const { module } = await params;
  const actor = await requireActor();
  if (
    !Object.hasOwn(modules, module) ||
    !modules[module].read.includes(actor.role)
  )
    notFound();
  const query = await searchParams;
  const preset = {
    ...(query.student_id ? { student_id: query.student_id, student_ids: [query.student_id] } : {}),
    ...(query.session_id ? { session_id: query.session_id } : {}),
    ...(query.invoice_id ? { invoice_id: query.invoice_id } : {}),
    ...(query.evaluation_id ? { evaluation_id: query.evaluation_id } : {}),
  };
  return (
    <ModulePage
      key={`${module}-${query.student_id ?? ""}-${query.add ?? ""}-${query.session_id ?? ""}-${query.invoice_id ?? ""}-${query.evaluation_id ?? ""}`}
      moduleKey={module}
      actor={actor}
      studentId={query.student_id}
      openCreate={query.add === "1"}
      preset={preset}
    />
  );
}
