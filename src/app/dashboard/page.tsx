import { requireActor } from "@/lib/auth";
import { PortalDashboard } from "@/components/portal/portal-dashboard";
import type { PortalDashboardPayload } from "@/components/portal/portal-helpers";
import { getPortalDashboardData } from "@/services/portal";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const actor = await requireActor();
  const initialData = (await getPortalDashboardData(actor)) as PortalDashboardPayload;
  return <PortalDashboard actor={actor} initialData={initialData} />;
}
