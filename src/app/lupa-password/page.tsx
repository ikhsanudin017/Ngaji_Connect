import Link from "next/link";
import { getActor } from "@/lib/auth";
import { PortalShell } from "@/components/portal/portal-shell";
import { normalizeWaDigits } from "@/lib/portal";
import { getPublicPortalData } from "@/services/portal";

export const dynamic = "force-dynamic";

export default async function ForgotPage() {
  const [portalData, actor] = await Promise.all([
    getPublicPortalData(),
    process.env.DATABASE_URL ? getActor() : Promise.resolve(null),
  ]);
  const waDigits = normalizeWaDigits(portalData.settings.whatsapp) || "6285236774235";

  return (
    <PortalShell settings={portalData.settings} actor={actor}>
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-soft-xl space-y-4">
          <span className="px-3 py-1 rounded-full text-[11px] font-bold theme-soft-badge border">
            Bantuan Akses Akun
          </span>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white">
            Pulihkan Akses Akun
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Hubungi administrator lembaga untuk verifikasi identitas dan melihat atau mengatur
            ulang password akun Anda melalui WhatsApp.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Jangan bagikan password melalui formulir umum atau kepada orang lain.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noreferrer"
              className="px-5 py-3 rounded-xl theme-primary-bg text-white text-xs sm:text-sm font-bold shadow-sm"
            >
              Hubungi Admin via WhatsApp ↗
            </a>
            <Link
              href="/login"
              className="px-5 py-3 rounded-xl bg-stone-100 dark:bg-slate-800 text-xs sm:text-sm font-semibold"
            >
              Kembali ke Login
            </Link>
          </div>
        </div>
      </div>
    </PortalShell>
  );
}
