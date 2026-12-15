import { requireActor } from "@/lib/auth";
import { publicOrganization } from "@/services/settings";
import { AppShell } from "./app-shell";

export async function ModuleShell({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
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
