import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
import { publicOrganization } from "@/services/settings";
import { AppShell } from "@/components/app-shell";
export const dynamic = "force-dynamic";
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.mustChangePassword) redirect("/ganti-password");
  const organization = await publicOrganization();
  return (
    <AppShell
      actor={actor}
      organization={String(organization.name)}
      logo={organization.logo_url ? String(organization.logo_url) : null}
    >
      {children}
    </AppShell>
  );
}
