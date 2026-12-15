import { getActor } from "@/lib/auth";
import { PengajarRegisterView } from "@/components/portal/portal-auth-views";
import { PortalShell } from "@/components/portal/portal-shell";
import { getPublicPortalData } from "@/services/portal";

export const dynamic = "force-dynamic";

export default async function DaftarPengajarPage() {
  const [portalData, actor] = await Promise.all([
    getPublicPortalData(),
    process.env.DATABASE_URL ? getActor() : Promise.resolve(null),
  ]);

  return (
    <PortalShell settings={portalData.settings} actor={actor}>
      <PengajarRegisterView portalData={portalData} />
    </PortalShell>
  );
}
