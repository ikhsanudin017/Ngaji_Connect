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
      <section className="py-8 sm:py-12 min-h-[75vh] bg-slate-50/60 dark:bg-slate-950">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="text-center mb-6 sm:mb-7">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-stone-300 transition mb-3.5"
          >
            <span>← Kembali ke Beranda</span>
          </Link>
          <span className="block text-[11px] font-bold uppercase tracking-widest theme-primary-text mb-1">
            Pendaftaran santri
          </span>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight leading-tight">
            Mulai belajar mengaji
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-md mx-auto leading-relaxed">
            Pilih program dan jadwal. Untuk kelas tatap muka, siapkan alamat rumah agar pengajar mudah menemukan lokasi Anda.
          </p>
        </div>

        <SantriAutoRegisterCard portalData={portalData} initialProgramId={initialProgramId} />
        </div>
      </section>
    </PortalShell>
  );
}
