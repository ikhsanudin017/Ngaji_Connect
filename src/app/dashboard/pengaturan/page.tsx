import { notFound } from "next/navigation";
import { requireActor } from "@/lib/auth";
import { SettingsForm } from "@/components/settings-form";
export default async function Settings() {
  if ((await requireActor()).role !== "SUPER_ADMIN") notFound();
  return <SettingsForm />;
}
