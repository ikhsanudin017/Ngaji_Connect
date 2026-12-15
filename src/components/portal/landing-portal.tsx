"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, MapPin, ShieldCheck, Video } from "lucide-react";
import { toast } from "sonner";
import { money } from "@/lib/domain";
import { api } from "@/lib/client";
import {
  buildAutoIdentity,
  getBrandDomainSlug,
  type PublicPortalData,
  type UiGender,
} from "@/lib/portal";
import { PasswordInput } from "../ui/password-input";
import { PortalModal } from "./portal-modal";
import { copyTextWithToast } from "./portal-helpers";
import { IslamicGeometryScrollAccent, LandingMotionStage } from "./landing-motion-stage";

type CreatedSantriState = {
  name: string;
  gender: UiGender;
  email: string;
  username: string;
  password: string;
  programName: string;
  waGroupUrl: string;
};

export function SantriAutoRegisterCard({
  portalData,
  initialProgramId,
}: {
  portalData: PublicPortalData;
  initialProgramId?: string;
}) {
  const brand = portalData.settings.name || "Ngaji Connect";
  const domainSlug = getBrandDomainSlug(brand);
  const programs = portalData.programs;

  const [name, setName] = useState("");
  const [gender, setGender] = useState<UiGender>("Putra");
  const [ageCategory, setAgeCategory] = useState("Anak / Pelajar");
  const [learningMode, setLearningMode] = useState<"Online" | "Offline">("Online");
  const [programId, setProgramId] = useState(initialProgramId || programs[0]?.id || "");
  const effectiveProgramId = programId;
  const [onlinePlatform, setOnlinePlatform] = useState("Google Meet");
  const [whatsapp, setWhatsapp] = useState("");
  const [domicile, setDomicile] = useState("");
  const [schedulePreference, setSchedulePreference] = useState("");
  const [customPassword, setCustomPassword] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedSantriState | null>(null);

  const previewIdentity = useMemo(() => {
    if (!name.trim()) return `namapeserta@${domainSlug}`;
    return buildAutoIdentity(name, domainSlug).email;
  }, [name, domainSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = (await api("/api/portal/register-santri", "POST", {
        name: name.trim(),
        gender,
        ageCategory,
        learningMode,
        programId: effectiveProgramId || programs[0]?.id,
        onlinePlatform: learningMode === "Online" ? onlinePlatform : "",
        whatsapp: whatsapp.trim(),
        domicile: domicile.trim(),
        schedulePreference: schedulePreference.trim(),
        customPassword: customPassword.trim() || undefined,
        website: honeypot || undefined,
      })) as CreatedSantriState;
      setCreated(result);
      toast.success(`Alhamdulillah, akun ${result.name} berhasil dibuat!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mendaftar. Periksa kembali data Anda.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-soft-xl overflow-hidden">
        <div className="theme-primary-bg text-white p-5 sm:p-8">
          <h2 className="font-heading font-extrabold text-xl sm:text-3xl">
            Buat Akun Santri
          </h2>
          <p className="text-xs sm:text-sm text-white/90 mt-1 max-w-2xl">
            Akun login (<code>@{domainSlug}</code>) dibuat otomatis dan langsung diarahkan ke Grup WA Putra/Putri.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-4 sm:space-y-5">
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pub-nama"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Nama Lengkap Santri *
              </label>
              <input
                id="pub-nama"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Muhammad Rayyan"
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="pub-gender"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Jenis Kelamin Santri *
              </label>
              <select
                id="pub-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as UiGender)}
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-bold focus:outline-none"
              >
                <option value="Putra">Putra (Grup WA Santri Putra &amp; Ustadz)</option>
                <option value="Putri">Putri (Grup WA Santri Putri &amp; Ustadzah)</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div>
              <span className="font-bold text-amber-950 dark:text-amber-200 block">
                Pratinjau Email Akun:
              </span>
              <span className="font-mono font-bold theme-primary-text text-sm break-all">
                {previewIdentity}
              </span>
            </div>
            <span
              className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 border ${
                gender === "Putra"
                  ? "bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200"
                  : "bg-pink-50 dark:bg-pink-950/60 border-pink-200 dark:border-pink-800 text-pink-900 dark:text-pink-200"
              }`}
            >
              {gender === "Putra"
                ? "Grup WA Putra • Ustadz"
                : "Grup WA Putri • Ustadzah"}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="pub-usia"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Kategori Usia *
              </label>
              <select
                id="pub-usia"
                value={ageCategory}
                onChange={(e) => setAgeCategory(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
              >
                <option value="Anak / Pelajar">Anak / Pelajar</option>
                <option value="Remaja / Mahasiswa">Remaja / Mahasiswa</option>
                <option value="Dewasa / Pekerja">Dewasa / Pekerja</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="pub-mode"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Mode Belajar *
              </label>
              <select
                id="pub-mode"
                value={learningMode}
                onChange={(e) => setLearningMode(e.target.value as "Online" | "Offline")}
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-semibold"
              >
                <option value="Online">Online (Daring)</option>
                <option value="Offline">Offline (Tatap Muka)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="pub-program"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Program Pilihan *
              </label>
              <select
                id="pub-program"
                value={effectiveProgramId}
                onChange={(e) => setProgramId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-semibold"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({money(p.monthlyFee)}/bln)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {learningMode === "Online" && (
            <div className="bg-teal-50/80 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700 rounded-2xl p-4">
              <label
                htmlFor="pub-platform"
                className="block text-xs font-bold uppercase text-teal-900 dark:text-teal-200 mb-1.5"
              >
                Platform Kelas Online Pilihan *
              </label>
              <select
                id="pub-platform"
                value={onlinePlatform}
                onChange={(e) => setOnlinePlatform(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-slate-700 text-sm font-medium"
              >
                <option value="Google Meet">Google Meet</option>
                <option value="Zoom">Zoom Meeting</option>
                <option value="WhatsApp Video Call">WhatsApp Video Call</option>
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="pub-hp"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                No. WhatsApp Aktif *
              </label>
              <input
                id="pub-hp"
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pub-domisili"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Domisili *
              </label>
              <input
                id="pub-domisili"
                type="text"
                required
                value={domicile}
                onChange={(e) => setDomicile(e.target.value)}
                placeholder="Contoh: Klaten"
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="pub-jadwal"
                className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Preferensi Jadwal *
              </label>
              <input
                id="pub-jadwal"
                type="text"
                required
                value={schedulePreference}
                onChange={(e) => setSchedulePreference(e.target.value)}
                placeholder="Senin & Kamis 16.00"
                className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="pub-custom-pass"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password Sendiri (Opsional, min. 5 karakter)
            </label>
            <PasswordInput
              id="pub-custom-pass"
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              value={customPassword}
              onChange={(e) => setCustomPassword(e.target.value)}
              placeholder="Kosongkan untuk password otomatis"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">
              Pembayaran iuran melalui <strong>{portalData.bsi.bankName}</strong> ({portalData.bsi.accountNumber}).
            </p>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm shadow-md transition disabled:opacity-60"
            >
              {busy ? "Memproses…" : "Buat Akun Otomatis →"}
            </button>
          </div>
        </form>
      </div>

      {/* Created Account + Gender WA Group Modal */}
      <PortalModal
        open={Boolean(created)}
        onOpenChange={(open) => {
          if (!open && created) {
            window.location.assign("/dashboard");
          }
        }}
        title={
          created
            ? `Akun Otomatis Dibuat — Gabung Grup WhatsApp Santri ${created.gender}`
            : "Akun Dibuat"
        }
      >
        {created && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl theme-soft-badge border">
              <p className="font-bold text-base">Ahlan wa Sahlan, {created.name}!</p>
              <p className="text-xs mt-1 leading-relaxed">
                Akun santri di <strong>{brand}</strong> telah dibuat otomatis untuk program{" "}
                <strong>{created.programName}</strong>. Simpan kredensial login Anda berikut ini:
              </p>
              <div className="mt-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Email Login:{" "}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {created.email}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyTextWithToast(created.email, "Email disalin!")}
                    className="px-2.5 py-1 rounded theme-soft-badge font-bold shrink-0"
                  >
                    Salin
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Username:{" "}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {created.username}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyTextWithToast(created.username, "Username disalin!")}
                    className="px-2.5 py-1 rounded theme-soft-badge font-bold shrink-0"
                  >
                    Salin
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Password:{" "}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {created.password}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyTextWithToast(created.password, "Password disalin!")}
                    className="px-2.5 py-1 rounded theme-soft-badge font-bold shrink-0"
                  >
                    Salin
                  </button>
                </div>
              </div>
            </div>

            <div
              className={
                created.gender === "Putra"
                  ? "p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 border"
                  : "p-4 rounded-2xl bg-pink-50 dark:bg-pink-950/50 border-pink-200 dark:border-pink-800 border"
              }
            >
              <span
                className={`text-xs font-bold uppercase block mb-1 ${
                  created.gender === "Putra"
                    ? "text-sky-900 dark:text-sky-200"
                    : "text-pink-900 dark:text-pink-200"
                }`}
              >
                Langkah Wajib Santri {created.gender}:
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 mb-3">
                Silakan klik tombol berikut untuk langsung bergabung ke grup WhatsApp resmi Santri{" "}
                {created.gender}:
              </p>
              <a
                href={created.waGroupUrl}
                target="_blank"
                rel="noreferrer"
                className={`w-full py-3.5 px-4 rounded-xl ${
                  created.gender === "Putra"
                    ? "bg-sky-700 hover:bg-sky-800"
                    : "bg-pink-700 hover:bg-pink-800"
                } text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition`}
              >
                <span>Gabung Grup WhatsApp Santri {created.gender} ↗</span>
              </a>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => window.location.assign("/dashboard")}
                className="px-5 py-3 rounded-xl theme-primary-bg text-white text-xs sm:text-sm font-bold"
              >
                Masuk ke Dashboard Santri →
              </button>
            </div>
          </div>
        )}
      </PortalModal>
    </>
  );
}

export function LandingPortal({ portalData }: { portalData: PublicPortalData }) {
  const brand = portalData.settings.name || "Ngaji Connect";
  const domainSlug = getBrandDomainSlug(brand);
  const bsi = portalData.bsi;
  const programs = portalData.programs;
  const [activeMode, setActiveMode] = useState<"online" | "offline">("online");
  const [hoveredProgramId, setHoveredProgramId] = useState<string | null>(null);

  return (
    <>
      {/* 1. Asymmetric 12-Column Editorial Hero + Motion.dev Interactive Rapor Stage */}
      <section className="relative overflow-hidden hero-gradient pt-10 pb-14 sm:pt-16 sm:pb-20 border-b border-stone-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0.94, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 text-left"
            >
              {/* Pure typographic Arabic lead-in (zero kicker pill) */}
              <div className="flex items-center gap-3 mb-5">
                <span
                  className="font-arabic text-2xl theme-accent-text font-bold leading-none"
                  lang="ar"
                  dir="rtl"
                >
                  اقْرَأْ
                </span>
                <span className="h-px w-10 bg-amber-600/45 dark:bg-amber-400/45" aria-hidden="true" />
                <span className="text-xs font-medium tracking-wide text-slate-600 dark:text-slate-400">
                  Ngaji Privat Putra &amp; Putri Terpisah
                </span>
              </div>

              <h1 className="font-heading font-extrabold text-3xl sm:text-5xl lg:text-[3.35rem] text-slate-900 dark:text-white leading-[1.09] tracking-[-0.025em]">
                Pendampingan Ngaji Privat{" "}
                <span className="font-editorial-italic font-semibold theme-primary-text">
                  Online &amp; Offline
                </span>{" "}
                yang Terukur.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mt-5 max-w-[54ch]">
                Bimbingan personal untuk anak, remaja, hingga dewasa di{" "}
                <strong className="text-slate-900 dark:text-white">{brand}</strong>.
                Setiap pertemuan langsung terekap ke Rapor Otomatis dan administrasi iuran Bank BSI.
              </p>

              {/* Decisive Action Row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-7">
                <Link
                  href="/daftar"
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 theme-primary-bg hover:opacity-95 text-white font-heading font-bold px-6 py-3.5 rounded-xl shadow-md transition"
                >
                  <span>Buat Akun Santri Baru</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-stone-300 dark:border-slate-700 font-heading font-bold px-5 py-3.5 rounded-xl transition"
                >
                  Masuk Portal Santri / Wali
                </Link>
              </div>

              <div className="mt-4">
                <Link
                  href="/login-pengajar"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline decoration-stone-300 dark:decoration-slate-600 underline-offset-4 transition"
                >
                  <span>Masuk sebagai Pengajar (Ustadz / Ustadzah)</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Architectural Hairline Ledger (replaces 4 generic 01/02/03/04 cards) */}
              <div className="mt-9 pt-6 border-t border-stone-200/90 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Akun Siap Pakai
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400 mt-1 block">
                    Email @{domainSlug} &amp; password otomatis
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Pembina Terpisah
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400 mt-1 block">
                    Ustadz untuk Putra, Ustadzah untuk Putri
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Iuran Bank BSI
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400 mt-1 block tabular-nums">
                    Rek. {bsi.accountNumber} &amp; pengingat WA
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Interactive Motion.dev Rapor & Rubrik Stage */}
            <div className="lg:col-span-5">
              <LandingMotionStage portalData={portalData} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Learning Mode Switcher (Online vs Offline with Motion layoutId) */}
      <section className="py-14 sm:py-20 bg-sandCard/55 dark:bg-slate-900/50 border-b border-stone-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-[-0.02em] leading-snug">
                Belajar Nyaman, Daring maupun Tatap Muka
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed max-w-md">
                Pilih skema pendampingan yang paling sesuai dengan rutinitas keluarga tanpa mengurangi kerapian evaluasi.
              </p>

              <div
                className="inline-grid grid-cols-2 p-1 rounded-xl bg-white dark:bg-slate-950 border border-stone-200 dark:border-slate-800 mt-6 w-full sm:w-auto"
                role="tablist"
                aria-label="Pilih mode pendampingan ngaji"
              >
                {(
                  [
                    { id: "online", label: "Online (Daring)" },
                    { id: "offline", label: "Offline (Tatap Muka)" },
                  ] as const
                ).map((mode) => {
                  const isActive = activeMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveMode(mode.id)}
                      className={`relative px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        isActive
                          ? "text-white"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="mode-switch-pill"
                          transition={{ type: "spring", stiffness: 440, damping: 34 }}
                          className="absolute inset-0 rounded-lg theme-primary-bg"
                        />
                      )}
                      <span className="relative z-10">{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                {activeMode === "online" ? (
                  <motion.div
                    key="online"
                    initial={{ opacity: 0.75, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0.7, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 p-6 sm:p-8"
                  >
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-200/80 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl theme-soft-badge border flex items-center justify-center shrink-0">
                          <Video className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-heading font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                            Ngaji Privat Online
                          </h3>
                          <span className="text-xs font-semibold theme-primary-text">
                            Google Meet • Zoom • WhatsApp Video Call
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
                      Jadwal fleksibel dari rumah maupun luar kota. Tautan ruang kelas muncul otomatis di Portal Santri dan Portal Pengajar setelah Admin memasangkan pembimbing.
                    </p>
                    <ul className="mt-5 grid sm:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-200">
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 theme-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Tautan pertemuan otomatis tersedia di dashboard</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 theme-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Catatan &amp; nilai sesi langsung tersimpan ke rapor</span>
                      </li>
                    </ul>
                  </motion.div>
                ) : (
                  <motion.div
                    key="offline"
                    initial={{ opacity: 0.75, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0.7, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 p-6 sm:p-8"
                  >
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-200/80 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="font-heading font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                            Ngaji Privat Offline
                          </h3>
                          <span className="text-xs font-semibold theme-accent-text">
                            Tatap Muka Langsung
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
                      Pendampingan tatap muka di rumah santri atau lokasi disepakati pada area{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {portalData.settings.areaOffline}
                      </strong>
                      , tetap terjaga pembinaan Putra dengan Ustadz dan Putri dengan Ustadzah.
                    </p>
                    <ul className="mt-5 grid sm:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-200">
                      <li className="flex items-start gap-2">
                        <ShieldCheck className="w-4 h-4 theme-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Guru datang sesuai jadwal yang disepakati bersama</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 theme-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Riwayat kehadiran &amp; capaian halaman tetap digital</span>
                      </li>
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Editorial Curriculum Ledger (#program) with Motion layoutId hover rail */}
      <section
        id="program"
        className="py-14 sm:py-20 bg-white dark:bg-slate-900 border-b border-stone-200/80 dark:border-slate-800 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-heading font-extrabold text-2xl sm:text-4xl text-slate-900 dark:text-white tracking-[-0.025em]">
                4 Program Ngaji Privat
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
              Setiap program memiliki 3 indikator penilaian yang terekap otomatis menjadi rapor santri.
            </p>
          </div>

          <div
            className="border-t border-b border-stone-200 dark:border-slate-800 divide-y divide-stone-200 dark:divide-slate-800"
            onMouseLeave={() => setHoveredProgramId(null)}
          >
            {programs.map((prog, idx) => {
              const isHighlighted = hoveredProgramId === prog.id;
              return (
                <div
                  key={prog.id}
                  onMouseEnter={() => setHoveredProgramId(prog.id)}
                  onFocus={() => setHoveredProgramId(prog.id)}
                  className="relative py-6 sm:py-7 px-3 sm:px-5 rounded-2xl"
                >
                  {isHighlighted && (
                    <motion.div
                      layoutId="program-ledger-hover"
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      className="absolute inset-0 rounded-2xl bg-sandWarm/95 dark:bg-slate-800/65 pointer-events-none"
                    />
                  )}

                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start lg:items-center">
                    <div className="lg:col-span-2">
                      <span className="text-xs font-bold uppercase tracking-wider theme-primary-text tabular-nums">
                        Program 0{idx + 1}
                      </span>
                    </div>

                    <div className="lg:col-span-3">
                      <h3 className="font-heading font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white">
                        {prog.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {prog.description}
                      </p>
                    </div>

                    <ul className="lg:col-span-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-200 font-medium">
                      {prog.indicators.map((ind) => (
                        <li key={ind} className="flex items-start gap-2">
                          <Check
                            className="w-3.5 h-3.5 theme-primary-text shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{ind}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-stone-200/70 dark:border-slate-800">
                      <div className="lg:text-right">
                        <span className="font-heading font-extrabold text-base sm:text-lg theme-primary-text tabular-nums">
                          {money(prog.monthlyFee)}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          iuran / bulan
                        </span>
                      </div>
                      <Link
                        href={`/daftar?program=${encodeURIComponent(prog.id)}`}
                        className="group/btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs font-bold transition whitespace-nowrap"
                      >
                        <span>Pilih</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Full-Bleed Architectural Closing CTA Band */}
      <section className="theme-primary-bg text-white relative overflow-hidden border-t border-black/10">
        <IslamicGeometryScrollAccent
          size={280}
          className="hidden md:block absolute -right-14 -bottom-14 text-amber-300/15"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl tracking-[-0.02em]">
              Siap Mulai Mengaji Bersama {brand}?
            </h2>
            <p className="text-xs sm:text-sm text-white/85 mt-2 leading-relaxed">
              Pendaftaran santri dilakukan di halaman khusus. Akun login dan tautan Grup WA Putra/Putri langsung aktif otomatis.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Link
              href="/daftar"
              className="group inline-flex items-center justify-center gap-2 bg-white hover:bg-amber-50 text-slate-900 font-heading font-bold px-6 py-3.5 rounded-xl shadow-md transition whitespace-nowrap"
            >
              <span>Buat Akun Santri Baru</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center bg-white/10 hover:bg-white/15 text-white border border-white/25 font-heading font-bold px-5 py-3.5 rounded-xl transition whitespace-nowrap"
            >
              Masuk Portal Santri / Wali
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
