import Link from "next/link";
import { getActor } from "@/lib/auth";
import { SantriAutoRegisterCard } from "@/components/portal/landing-portal";
import { PortalShell } from "@/components/portal/portal-shell";
import { getPublicPortalData } from "@/services/portal";

export const dynamic = "force-dynamic";

export default async function RegistrationPage() {
  const [portalData, actor] = await Promise.all([
    getPublicPortalData(),
    process.env.DATABASE_URL ? getActor() : Promise.resolve(null),
  ]);
  return (
    <PortalShell settings={portalData.settings} actor={actor}>
      <section className="py-12 islamic-pattern min-h-[75vh]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider theme-accent-text">
                Pendaftaran Online &amp; Offline
              </span>
              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white mt-0.5">
                Daftar &amp; Buat Akun Santri Otomatis
              </h1>
            </div>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-bold hover:opacity-90"
            >
              ← Kembali ke Beranda
            </Link>
          </div>
          <SantriAutoRegisterCard portalData={portalData} />
        </div>
      </section>
    </PortalShell>
  );
}
