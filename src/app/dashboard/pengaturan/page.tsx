import { notFound } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { ModuleShell } from "@/components/module-shell";
import { SettingsForm } from "@/components/settings-form";
export default async function Settings() {
  if ((await requireActor()).role !== "SUPER_ADMIN") notFound();
  return (
    <ModuleShell>
      <SettingsForm />
    </ModuleShell>
  );
}
