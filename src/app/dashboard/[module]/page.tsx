import { notFound } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { modules } from "@/lib/modules";
import { ModulePage } from "@/components/module-page";
export default async function ModuleRoute({
  params,
  searchParams,
}: {
  params: Promise<{ module: string }>;
  searchParams: Promise<{ student_id?: string }>;
}) {
  const { module } = await params;
  const actor = await requireActor();
  if (
    !Object.hasOwn(modules, module) ||
    !modules[module].read.includes(actor.role)
  )
    notFound();
  const query = await searchParams;
  return (
    <ModulePage
      key={`${module}-${query.student_id ?? ""}`}
      moduleKey={module}
      actor={actor}
      studentId={query.student_id}
    />
  );
}
