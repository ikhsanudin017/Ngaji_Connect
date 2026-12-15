"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
  selectedProgramId,
  onProgramChange,
}: {
  portalData: PublicPortalData;
  selectedProgramId?: string;
  onProgramChange?: (id: string) => void;
}) {
  const brand = portalData.settings.name || "Ngaji Connect";
  const domainSlug = getBrandDomainSlug(brand);
  const programs = portalData.programs;

  const [name, setName] = useState("");
  const [gender, setGender] = useState<UiGender>("Putra");
  const [ageCategory, setAgeCategory] = useState("Anak / Pelajar");
  const [learningMode, setLearningMode] = useState<"Online" | "Offline">("Online");
  const [programId, setProgramId] = useState(programs[0]?.id ?? "");
  const effectiveProgramId = selectedProgramId ?? programId;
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
        <div className="theme-primary-bg text-white p-6 sm:p-8">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Pendaftaran Santri &amp; Wali Murid — {brand}
          </span>
          <h2 className="font-heading font-extrabold text-2xl sm:text-3xl mt-1">
            Buat Akun Santri (Email &amp; Password Otomatis)
          </h2>
          <p className="text-xs sm:text-sm text-white/90 mt-1.5 max-w-2xl">
            Cukup isi <strong>Nama Lengkap</strong> dan <strong>Jenis Kelamin</strong>, sistem langsung membuatkan{" "}
            <strong>
              Email <code>@{domainSlug}</code>
            </strong>{" "}
            dan <strong>Password</strong> secara otomatis, lalu mengarahkan ke <strong>Grup WA Putra/Putri</strong>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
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

          <div className="p-4 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-800 grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="font-bold text-amber-950 dark:text-amber-200 block">
                Email Otomatis ({brand}):
              </span>
              <span className="font-mono font-bold theme-primary-text text-sm break-all">
                {previewIdentity}
              </span>
            </div>
            <div>
              <span className="font-bold text-amber-950 dark:text-amber-200 block">
                Password Masuk (Min. 5 Karakter):
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm">
                {customPassword.trim() ? "Sesuai isian Anda" : "Dibuat otomatis saat klik daftar"}
              </span>
            </div>
          </div>

          <div
            className={
              gender === "Putra"
                ? "bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-2xl px-4 py-3 text-xs font-medium text-sky-900 dark:text-sky-200"
                : "bg-pink-50 dark:bg-pink-950/50 border border-pink-200 dark:border-pink-800 rounded-2xl px-4 py-3 text-xs font-medium text-pink-900 dark:text-pink-200"
            }
          >
            {gender === "Putra" ? (
              <>
                Santri <strong>Putra</strong> akan langsung diarahkan ke{" "}
                <strong>Grup WhatsApp Santri Putra</strong> dan menunggu Admin memasangkan dengan{" "}
                <strong>Ustadz</strong>.
              </>
            ) : (
              <>
                Santri <strong>Putri</strong> akan langsung diarahkan ke{" "}
                <strong>Grup WhatsApp Santri Putri</strong> dan menunggu Admin memasangkan dengan{" "}
                <strong>Ustadzah</strong>.
              </>
            )}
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
                onChange={(e) => {
                  setProgramId(e.target.value);
                  onProgramChange?.(e.target.value);
                }}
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
              Password Akun Pilihan Sendiri (Opsional — Min. 5 Karakter)
            </label>
            <PasswordInput
              id="pub-custom-pass"
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              value={customPassword}
              onChange={(e) => setCustomPassword(e.target.value)}
              placeholder="Kosongkan agar dibuat otomatis oleh sistem"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Iuran bulanan dibayarkan melalui transfer{" "}
              <strong>{portalData.bsi.bankName}</strong> (No. Rek {portalData.bsi.accountNumber}).
            </p>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm shadow-md transition disabled:opacity-60"
            >
              {busy ? "Memproses…" : "Buat Akun Otomatis & Gabung Grup WA →"}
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
  const [selectedProgramId, setSelectedProgramId] = useState(programs[0]?.id ?? "");

  function chooseProgram(id: string) {
    setSelectedProgramId(id);
    document
      .getElementById("form-buat-akun-santri")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden hero-gradient pt-12 pb-16 sm:pt-16 sm:pb-24 border-b border-stone-200/80 dark:border-slate-800">
        <div className="absolute inset-0 islamic-pattern pointer-events-none" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-amber-200 dark:border-amber-800/70 px-4 py-1.5 rounded-full shadow-2xs mb-6">
              <span className="font-arabic text-base theme-accent-text font-bold" lang="ar" dir="rtl">
                اقْرَأْ
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emeraldDeep dark:bg-amber-400" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {brand} • Putra &amp; Putri Terpisah • Rapor Otomatis
              </span>
            </div>

            <h1 className="font-heading font-extrabold text-3xl sm:text-5xl text-slate-900 dark:text-white leading-tight tracking-tight mb-5">
              Pendampingan Ngaji Privat{" "}
              <span className="theme-primary-text">Online &amp; Offline</span> di{" "}
              <span className="theme-accent-text">{brand}</span>
            </h1>

            <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-8 max-w-2xl mx-auto">
              Bimbingan personal untuk umum (anak, remaja/mahasiswa, hingga dewasa/pekerja). Setiap
              pertemuan otomatis terekap menjadi <strong>Rapor Nilai Akhir Orang Tua</strong>, lengkap
              dengan email &amp; password otomatis <code>@{domainSlug}</code>, grup WA Putra/Putri
              terpisah, dan iuran <strong>Bank BSI</strong>.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 mb-10">
              <a
                href="#form-buat-akun-santri"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 theme-primary-bg hover:opacity-95 text-white font-heading font-bold px-6 py-4 rounded-2xl shadow-soft-xl transition"
              >
                <span>Buat Akun Santri Baru</span>
                <span>↓</span>
              </a>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-stone-300 dark:border-slate-700 font-heading font-bold px-6 py-4 rounded-2xl shadow-2xs transition"
              >
                <span>Masuk Portal Santri / Wali</span>
                <span>→</span>
              </Link>
              <Link
                href="/login-pengajar"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-goldSoft hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-heading font-bold px-6 py-4 rounded-2xl shadow-2xs transition"
              >
                <span>Masuk Portal Pengajar (Ustadz/Ustadzah)</span>
                <span>→</span>
              </Link>
            </div>

            {/* 4 Value Pillars */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-left">
              <div className="glass-card p-4 rounded-2xl border border-stone-200/90 dark:border-slate-800 shadow-2xs">
                <span className="w-8 h-8 rounded-xl theme-soft-badge border flex items-center justify-center font-bold text-sm mb-2">
                  01
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Akun &amp; Email Otomatis
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                  Email @{domainSlug} &amp; password dibuat otomatis
                </span>
              </div>
              <div className="glass-card p-4 rounded-2xl border border-stone-200/90 dark:border-slate-800 shadow-2xs">
                <span className="w-8 h-8 rounded-xl bg-goldSoft dark:bg-amber-950/70 text-goldAccent dark:text-amber-300 flex items-center justify-center font-bold text-sm mb-2">
                  02
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Rapor Otomatis
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                  Nilai pertemuan otomatis terhitung jadi nilai akhir
                </span>
              </div>
              <div className="glass-card p-4 rounded-2xl border border-stone-200/90 dark:border-slate-800 shadow-2xs">
                <span className="w-8 h-8 rounded-xl theme-soft-badge border flex items-center justify-center font-bold text-sm mb-2">
                  03
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Pengingat WA Bulanan
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                  Awal bulan ke grup Putra/Putri &amp; WA pribadi
                </span>
              </div>
              <div className="glass-card p-4 rounded-2xl border border-stone-200/90 dark:border-slate-800 shadow-2xs">
                <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold text-sm mb-2">
                  04
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Khusus Bank BSI
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                  Rek. {bsi.accountNumber} + upload bukti transfer
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mode Belajar Comparison: Online vs Offline */}
      <section className="py-12 bg-sandCard/60 dark:bg-slate-900/60 border-b border-stone-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-2xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="px-3 py-1 rounded-full text-xs font-bold theme-soft-badge border">
                  Mode 01 • Daring
                </span>
                <span className="text-xs font-bold theme-primary-text">
                  Google Meet • Zoom • VC WA
                </span>
              </div>
              <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-2">
                Ngaji Privat Online
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Cocok untuk jadwal fleksibel, luar kota, pelajar/mahasiswa, maupun pekerja. Link
                ruang kelas otomatis tersedia di portal santri &amp; pengajar setelah penempatan
                oleh Admin.
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 shadow-2xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-goldSoft dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                  Mode 02 • Tatap Muka
                </span>
                <span className="text-xs font-bold theme-accent-text">Pendampingan Langsung</span>
              </div>
              <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-2">
                Ngaji Privat Offline
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Cocok untuk pendampingan tatap muka langsung di rumah atau lokasi disepakati area{" "}
                <strong>{portalData.settings.areaOffline}</strong>, tetap dengan pemisahan gender
                (Putra dengan Ustadz, Putri dengan Ustadzah).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Programs Showcase */}
      <section
        id="program"
        className="py-16 bg-white dark:bg-slate-900 border-b border-stone-200/80 dark:border-slate-800"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest theme-accent-text">
              Pilihan Program &amp; Rubrik Penilaian
            </span>
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white mt-1.5">
              4 Program Ngaji Privat (Online &amp; Offline)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
              Setiap program memiliki rubrik penilaian khusus yang direkap otomatis menjadi rapor
              perkembangan santri.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {programs.map((prog, idx) => (
              <div
                key={prog.id}
                className="group bg-sandWarm dark:bg-slate-950/70 hover:bg-white dark:hover:bg-slate-900 rounded-3xl p-6 border border-stone-200 dark:border-slate-800 hover:shadow-soft-xl transition duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-extrabold px-3 py-1 rounded-full theme-soft-badge border">
                      Program 0{idx + 1}
                    </span>
                    <span className="font-arabic text-xl theme-accent-text">۞</span>
                  </div>
                  <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-2">
                    {prog.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                    {prog.description}
                  </p>

                  <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl p-3.5 border border-stone-200/80 dark:border-slate-800 mb-5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                      Indikator Penilaian:
                    </span>
                    <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-200 font-medium">
                      {prog.indicators.map((ind) => (
                        <li key={ind} className="flex items-start gap-1.5">
                          <span className="theme-primary-text font-bold">•</span>
                          <span>{ind}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Iuran Bulanan</span>
                    <span className="font-heading font-extrabold text-sm theme-primary-text">
                      {money(prog.monthlyFee)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => chooseProgram(prog.id)}
                    className="px-3.5 py-2 rounded-xl theme-primary-bg hover:opacity-90 text-white text-xs font-bold transition"
                  >
                    Pilih →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Embedded Create Santri Account Form */}
      <section id="form-buat-akun-santri" className="py-16 relative islamic-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <SantriAutoRegisterCard
            portalData={portalData}
            selectedProgramId={selectedProgramId}
            onProgramChange={setSelectedProgramId}
          />
        </div>
      </section>
    </>
  );
}
