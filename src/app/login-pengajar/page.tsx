import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
import { PengajarLoginView } from "@/components/portal/portal-auth-views";
import { PortalShell } from "@/components/portal/portal-shell";
import { getBrandDomainSlug } from "@/lib/portal";
import { getPublicPortalData } from "@/services/portal";

export const dynamic = "force-dynamic";

export default async function LoginPengajarPage() {
  if (process.env.DATABASE_URL && (await getActor())) redirect("/dashboard");
  const portalData = await getPublicPortalData();
  const domainSlug = getBrandDomainSlug(portalData.settings.name);

  return (
    <PortalShell settings={portalData.settings} actor={null}>
      <PengajarLoginView domainSlug={domainSlug} configured={portalData.configured} />
    </PortalShell>
  );
}
