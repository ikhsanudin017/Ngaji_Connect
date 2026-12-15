import Link from "next/link";
import { getActor } from "@/lib/auth";
import { SantriAutoRegisterCard } from "@/components/portal/landing-portal";
import { PortalShell } from "@/components/portal/portal-shell";
import { getPublicPortalData } from "@/services/portal";

export const dynamic = "force-dynamic";

export default async function RegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ program?: string }>;
}) {
  const [params, portalData, actor] = await Promise.all([
    searchParams,
    getPublicPortalData(),
    process.env.DATABASE_URL ? getActor() : Promise.resolve(null),
  ]);
  const initialProgramId = portalData.programs.find((p) => p.id === params.program)?.id;
  return (
    <PortalShell settings={portalData.settings} actor={actor}>
      <section className="py-8 sm:py-12 islamic-pattern min-h-[75vh]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
              Daftar &amp; Buat Akun Santri Otomatis
            </h1>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-stone-200 dark:border-slate-700 text-xs font-bold hover:opacity-90"
            >
              ← Kembali ke Beranda
            </Link>
          </div>
          <SantriAutoRegisterCard portalData={portalData} initialProgramId={initialProgramId} />
        </div>
      </section>
    </PortalShell>
  );
}
