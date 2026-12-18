"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  MapPin,
  ShieldCheck,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { money } from "@/lib/domain";
import { api } from "@/lib/client";
import {
  formatWeekdaysLabel,
  isAllowedMapsUrl,
  normalizeWaDigits,
  type PublicPortalData,
  type UiGender,
  WEEKDAY_OPTIONS,
} from "@/lib/portal";
import { PasswordInput } from "../ui/password-input";
import { PortalModal } from "./portal-modal";
import { copyTextWithToast } from "./portal-helpers";
import {
  KineticEyebrowTicker,
  KineticHeadingLine,
  KineticRotatingWord,
  KineticSectionHeading,
  LandingMotionStage,
  LearningJourneyMotion,
} from "./landing-motion-stage";

type CreatedSantriState = {
  name: string;
  gender: UiGender;
  email: string;
  username: string;
  password: string;
  programName: string;
  learningMode?: string;
  meetingsPerWeek?: number;
  waGroupUrl: string;
  registrationWaMessage?: string;
  waDispatch?: {
    sent: boolean;
    provider: string;
    waUrl: string;
    error?: string;
  };
};

export function SantriAutoRegisterCard({
  portalData,
  initialProgramId,
}: {
  portalData: PublicPortalData;
  initialProgramId?: string;
}) {
  const brand = portalData.settings.name || "Ngaji Connect";
  const programs = portalData.programs;
  const banks = portalData.banks && portalData.banks.length > 0 ? portalData.banks : [portalData.bsi];

  const [name, setName] = useState("");
  const [gender, setGender] = useState<UiGender>("Putra");
  const [personalEmail, setPersonalEmail] = useState("");
  const [ageCategory, setAgeCategory] = useState("Anak / Pelajar");
  const [programId, setProgramId] = useState(initialProgramId || programs[0]?.id || "");
  const effectiveProgram = programs.find((p) => p.id === programId) ?? programs[0];
  const effectiveProgramId = effectiveProgram?.id || "";
  const allowedMethods =
    effectiveProgram?.learningMethods && effectiveProgram.learningMethods.length > 0
      ? effectiveProgram.learningMethods
      : ["Online", "Offline"];

  const [learningMode, setLearningMode] = useState<string>("Online");
  const effectiveLearningMode = allowedMethods.includes(learningMode)
    ? learningMode
    : allowedMethods[0];

  const [onlinePlatform, setOnlinePlatform] = useState("Google Meet");
  const [whatsapp, setWhatsapp] = useState("");
  const [domicile, setDomicile] = useState("");
  const [homeAddress, setHomeAddress] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [meetingsPerWeek, setMeetingsPerWeek] = useState<number>(2);
  const [scheduleDays, setScheduleDays] = useState<number[]>([1, 4]);
  const [scheduleTime, setScheduleTime] = useState("16:00");
  const [scheduleNote, setScheduleNote] = useState("");
  const [customPassword, setCustomPassword] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedSantriState | null>(null);

  const computedSchedulePreference = useMemo(() => {
    const dayStr = formatWeekdaysLabel(scheduleDays);
    const base = dayStr
      ? `${dayStr}, ${scheduleTime || "16:00"} WIB (${meetingsPerWeek}x/minggu)`
      : `${meetingsPerWeek}x/minggu (${scheduleTime || "16:00"} WIB)`;
    return scheduleNote.trim() ? `${base} — ${scheduleNote.trim()}` : base;
  }, [scheduleDays, scheduleTime, meetingsPerWeek, scheduleNote]);

  function toggleWeekday(dayVal: number) {
    setScheduleDays((prev) => {
      const exists = prev.includes(dayVal);
      const next = exists ? prev.filter((d) => d !== dayVal) : [...prev, dayVal].sort((a, b) => a - b);
      if (next.length > 0) {
        setMeetingsPerWeek(next.length);
      }
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (effectiveLearningMode === "Offline" && mapsUrl.trim() && !isAllowedMapsUrl(mapsUrl.trim())) {
      setError("Gunakan tautan Google Maps dari menu Bagikan (https://).");
      document.getElementById("pub-maps-url")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = (await api("/api/portal/register-santri", "POST", {
        name: name.trim(),
        gender,
        email: personalEmail.trim() || undefined,
        ageCategory,
        learningMode: effectiveLearningMode,
        programId: effectiveProgramId,
        onlinePlatform: effectiveLearningMode === "Online" ? onlinePlatform : "",
        whatsapp: whatsapp.trim(),
        domicile: domicile.trim(),
        homeAddress: effectiveLearningMode === "Offline" ? homeAddress.trim() : "",
        mapsUrl: effectiveLearningMode === "Offline" ? mapsUrl.trim() : "",
        meetingsPerWeek,
        scheduleDays,
        scheduleTime: scheduleTime || "16:00",
        schedulePreference: computedSchedulePreference,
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

  const fallbackWaUrl = created
    ? created.waDispatch?.waUrl ||
      `https://wa.me/${normalizeWaDigits(whatsapp)}?text=${encodeURIComponent(created.registrationWaMessage || "")}`
    : "";

  return (
    <>
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden">
        {/* Clean Card Header Banner */}
        <div className="px-5 py-5 sm:px-8 sm:py-6 border-b border-stone-200 dark:border-slate-800">
          <h2 className="font-heading font-bold text-lg sm:text-xl text-slate-900 dark:text-white">Formulir pendaftaran santri</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">Isi data santri, pilih cara belajar, lalu tentukan jadwal yang diinginkan.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-6">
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

          {/* 01. Data Santri */}
          <fieldset className="space-y-4">
            <legend className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider theme-primary-text">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-md theme-soft-badge border text-[11px] tabular-nums">
                01
              </span>
              <span>Data Santri</span>
            </legend>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pub-nama"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pub-gender"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Jenis Kelamin Santri *
                </label>
                <select
                  id="pub-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as UiGender)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-semibold focus:outline-none"
                >
                  <option value="Putra">Putra (Dibimbing Ustadz)</option>
                  <option value="Putri">Putri (Dibimbing Ustadzah)</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pub-usia"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Kategori Usia *
                </label>
                <select
                  id="pub-usia"
                  value={ageCategory}
                  onChange={(e) => setAgeCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                >
                  <option value="Anak / Pelajar">Anak / Pelajar</option>
                  <option value="Remaja / Mahasiswa">Remaja / Mahasiswa</option>
                  <option value="Dewasa / Pekerja">Dewasa / Pekerja</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pub-domisili"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Kota / Kecamatan Domisili *
                </label>
                <input
                  id="pub-domisili"
                  type="text"
                  required
                  value={domicile}
                  onChange={(e) => setDomicile(e.target.value)}
                  placeholder="Contoh: Sleman, Yogyakarta"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>
            </div>
          </fieldset>

          {/* 02. Program & Jadwal Belajar */}
          <fieldset className="pt-5 border-t border-stone-200/80 dark:border-slate-800 space-y-4">
            <legend className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider theme-primary-text">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-md theme-soft-badge border text-[11px] tabular-nums">
                02
              </span>
              <span>Program &amp; Jadwal Belajar</span>
            </legend>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pub-program"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Program Pilihan *
                </label>
                <select
                  id="pub-program"
                  value={effectiveProgramId}
                  onChange={(e) => setProgramId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-semibold"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({money(p.monthlyFee)}/bln)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pub-mode"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Metode Belajar *
                </label>
                <select
                  id="pub-mode"
                  value={effectiveLearningMode}
                  onChange={(e) => setLearningMode(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm font-semibold"
                >
                  {allowedMethods.map((m) => (
                    <option key={m} value={m}>
                      {m === "Online"
                        ? "Online (Daring)"
                        : m === "Offline"
                          ? "Offline (Tatap Muka)"
                          : m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {effectiveLearningMode === "Online" && (
              <div className="bg-teal-50/75 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700 rounded-2xl p-4">
                <label
                  htmlFor="pub-platform"
                  className="block text-xs font-bold text-teal-900 dark:text-teal-200 mb-1.5"
                >
                  Platform Kelas Online Pilihan *
                </label>
                <select
                  id="pub-platform"
                  value={onlinePlatform}
                  onChange={(e) => setOnlinePlatform(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-slate-700 text-sm font-medium"
                >
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom Meeting</option>
                  <option value="WhatsApp Video Call">WhatsApp Video Call</option>
                </select>
              </div>
            )}

            {effectiveLearningMode === "Offline" && (
              <div className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/50 dark:bg-slate-800/50 p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Lokasi belajar tatap muka</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Alamat ini membantu ustadz atau ustadzah menemukan rumah Anda.</p>
                </div>
                <div>
                  <label htmlFor="pub-alamat-rumah" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Alamat rumah lengkap *</label>
                  <textarea
                    id="pub-alamat-rumah"
                    autoComplete="street-address"
                    required
                    minLength={10}
                    maxLength={500}
                    rows={3}
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota/kabupaten"
                    className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label htmlFor="pub-maps-url" className="block text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Tautan Google Maps <span className="font-normal text-slate-500">(opsional)</span></label>
                  <input
                    id="pub-maps-url"
                    type="url"
                    maxLength={1000}
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/..."
                    aria-describedby="pub-maps-help"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <p id="pub-maps-help" className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">Buka titik rumah di Google Maps, pilih Bagikan, lalu salin tautannya. Jika kosong, alamat tertulis tetap bisa dibuka di Maps.</p>
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-bold theme-primary-text">
                  Frekuensi &amp; Jadwal Belajar per Minggu
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Untuk pengingat otomatis WhatsApp
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="pub-freq"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Pertemuan / Minggu *
                  </label>
                  <select
                    id="pub-freq"
                    value={meetingsPerWeek}
                    onChange={(e) => setMeetingsPerWeek(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <option key={n} value={n}>
                        {n}x Pertemuan / Minggu
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pub-time"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Jam Pilihan (WIB) *
                  </label>
                  <input
                    id="pub-time"
                    type="time"
                    required
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs font-bold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pub-jadwal-note"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Catatan Jadwal (Opsional)
                  </label>
                  <input
                    id="pub-jadwal-note"
                    type="text"
                    value={scheduleNote}
                    onChange={(e) => setScheduleNote(e.target.value)}
                    placeholder="Misal: Ba'da Ashar"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Pilih Hari Belajar:
                </span>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {WEEKDAY_OPTIONS.map((w) => {
                    const active = scheduleDays.includes(w.value);
                    return (
                      <button
                        key={w.value}
                        type="button"
                        onClick={() => toggleWeekday(w.value)}
                        className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs font-bold border transition text-center ${
                          active
                            ? "theme-primary-bg text-white border-transparent shadow-2xs"
                            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-stone-300 dark:border-slate-700 hover:border-stone-400"
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-2">
                  Ringkasan jadwal: <strong>{computedSchedulePreference}</strong>
                </p>
              </div>
            </div>
          </fieldset>

          {/* 03. Kontak WhatsApp & Akun Login */}
          <fieldset className="pt-5 border-t border-stone-200/80 dark:border-slate-800 space-y-4">
            <legend className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider theme-primary-text">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-md theme-soft-badge border text-[11px] tabular-nums">
                03
              </span>
              <span>Kontak WhatsApp &amp; Akun Login</span>
            </legend>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="pub-hp"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="pub-email-pribadi"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Email Pribadi (Opsional)
                </label>
                <input
                  id="pub-email-pribadi"
                  type="email"
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                  placeholder="rayyan.wali@gmail.com"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="pub-custom-pass"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Password Sendiri (Opsional)
                </label>
                <PasswordInput
                  id="pub-custom-pass"
                  minLength={5}
                  maxLength={72}
                  autoComplete="new-password"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Min. 5 karakter"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          {/* Submit Footer */}
          <div className="pt-4 border-t border-stone-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rekening resmi iuran:{" "}
              <strong className="text-slate-700 dark:text-slate-200">
                {banks.map((b) => b.bankName).join(" / ")}
              </strong>
            </p>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm shadow-sm transition disabled:opacity-60"
            >
              <span>{busy ? "Memproses…" : "Buat Akun & Kirim Rincian WA"}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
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
            {created.waDispatch?.sent ? (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                ✓ Data pendaftaran &amp; kredensial akun telah dikirim otomatis ke WhatsApp Anda!
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>Kirim bukti data pendaftaran &amp; akun ke WhatsApp Anda sekarang:</span>
                <a
                  href={fallbackWaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs text-center shrink-0"
                >
                  Kirim Rincian ke WA ↗
                </a>
              </div>
            )}

            <div className="p-4 rounded-2xl theme-soft-badge border">
              <p className="font-bold text-base">Ahlan wa Sahlan, {created.name}!</p>
              <p className="text-xs mt-1 leading-relaxed">
                Akun santri di <strong>{brand}</strong> telah dibuat untuk program{" "}
                <strong>{created.programName}</strong> ({created.meetingsPerWeek ?? 2}x/minggu).
                Simpan kredensial login Anda berikut ini:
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
  const programs = portalData.programs;
  const areaOffline =
    portalData.settings.areaOffline ||
    "Yogyakarta, Klaten, Prambanan & Sekitarnya";
  const [activeMode, setActiveMode] = useState<"online" | "offline">("online");
  const [hoveredProgramId, setHoveredProgramId] = useState<string | null>(null);

  return (
    <>
      {/* 1. Asymmetric 12-Column Editorial Hero with Kinetic Typography */}
      <section className="relative overflow-hidden hero-gradient pt-7 pb-10 sm:pt-13 sm:pb-16 border-b border-stone-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid lg:grid-cols-12 gap-7 lg:gap-12 items-center">
            <div className="lg:col-span-7 text-center lg:text-left">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="inline-flex items-center justify-center lg:justify-start gap-2.5 mb-3.5"
              >
                <span
                  className="font-arabic text-2xl sm:text-3xl theme-accent-text font-bold leading-relaxed py-0.5"
                  lang="ar"
                  dir="rtl"
                >
                  اقْرَأْ
                </span>
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                  className="h-px w-7 bg-amber-600/50 dark:bg-amber-400/50 origin-left"
                  aria-hidden="true"
                />
                <KineticEyebrowTicker
                  phrases={[
                    "Ngaji Privat Putra & Putri Terpisah",
                    "Jadwal Fleksibel Online & Tatap Muka",
                    "Rapor Perkembangan Otomatis PDF & Excel",
                  ]}
                />
              </motion.div>

              <h1 className="font-heading font-extrabold text-[1.85rem] sm:text-4xl lg:text-[3.05rem] text-slate-900 dark:text-white leading-[1.15] tracking-[-0.025em]">
                <KineticHeadingLine delay={0.04}>
                  Ngaji Privat
                </KineticHeadingLine>
                <KineticHeadingLine delay={0.1}>
                  <span className="theme-primary-text relative inline-block">
                    Online &amp; Offline
                    <motion.span
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.55, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-0 right-0 -bottom-1 h-[3px] rounded-full bg-amber-400/90 origin-left"
                      aria-hidden="true"
                    />
                  </span>
                </KineticHeadingLine>
                <KineticHeadingLine delay={0.16}>
                  <span>yang </span>
                  <KineticRotatingWord
                    words={["Terukur.", "Terpantau.", "Personal."]}
                    intervalMs={3000}
                    className="theme-accent-text"
                  />
                </KineticHeadingLine>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mt-4 max-w-[46ch] mx-auto lg:mx-0"
              >
                Bimbingan personal untuk anak hingga dewasa di{" "}
                <strong className="text-slate-900 dark:text-white">{brand}</strong>.
                Pantau progres bacaan, rapor otomatis, dan jadwal belajar di satu tempat.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col sm:flex-row sm:items-center justify-center lg:justify-start gap-2.5 sm:gap-3 mt-6"
              >
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                  <Link
                    href="/daftar"
                    className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm px-6 py-3.5 rounded-xl shadow-sm transition"
                  >
                    <span>Daftar Santri Sekarang</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </motion.div>

                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                  <a
                    href="#program"
                    className="w-full sm:w-auto inline-flex items-center justify-center bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-stone-300 dark:border-slate-700 font-heading font-bold text-sm px-5 py-3.5 rounded-xl transition"
                  >
                    Lihat Program &amp; Biaya
                  </a>
                </motion.div>
              </motion.div>
            </div>

            <div className="lg:col-span-5">
              <LandingMotionStage portalData={portalData} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Compact 3-Step Learning Journey */}
      <LearningJourneyMotion />

      {/* 3. Interactive Learning Mode Switcher (Online vs Offline) */}
      <section className="py-9 sm:py-14 bg-sandCard/55 dark:bg-slate-900/50 border-b border-stone-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <KineticSectionHeading
                eyebrow="Metode Pendampingan"
                title="Belajar Nyaman, Daring atau Tatap Muka"
                subtitle="Sesuaikan metode belajar dengan rutinitas keluarga, tetap terpantau rapi di portal."
              />

              <div
                className="inline-grid grid-cols-2 p-1 rounded-xl bg-white dark:bg-slate-950 border border-stone-200 dark:border-slate-800 mt-5 w-full sm:w-auto"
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
                      className={`relative px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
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
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 p-5 sm:p-6"
                  >
                    <div className="flex items-center gap-3 pb-3.5 border-b border-stone-200/80 dark:border-slate-800">
                      <span className="w-10 h-10 rounded-xl theme-soft-badge border flex items-center justify-center shrink-0">
                        <Video className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                          Ngaji Privat Online
                        </h3>
                        <span className="text-xs font-semibold theme-primary-text">
                          Google Meet • Zoom • WhatsApp Video Call
                        </span>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-3.5">
                      Fleksibel dari mana saja (2x, 3x, dst. per minggu). Tautan kelas langsung tersedia di dashboard santri &amp; pengajar.
                    </p>
                    <ul className="mt-3.5 grid sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 theme-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Tautan kelas otomatis di dashboard</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 theme-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Evaluasi langsung masuk ke rapor</span>
                      </li>
                    </ul>
                  </motion.div>
                ) : (
                  <motion.div
                    key="offline"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 p-5 sm:p-6"
                  >
                    <div className="flex items-center gap-3 pb-3.5 border-b border-stone-200/80 dark:border-slate-800">
                      <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                          Ngaji Privat Offline
                        </h3>
                        <span className="text-xs font-semibold theme-accent-text">
                          Tatap Muka Langsung
                        </span>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-3.5">
                      Guru datang ke rumah pada area{" "}
                      <strong className="text-slate-900 dark:text-white">{areaOffline}</strong>, tetap terpisah Putra dengan Ustadz dan Putri dengan Ustadzah.
                    </p>
                    <ul className="mt-3.5 grid sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                      <li className="flex items-start gap-2">
                        <ShieldCheck className="w-4 h-4 theme-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Jadwal sesuai kesepakatan bersama</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 theme-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Kehadiran &amp; capaian tetap tercatat digital</span>
                      </li>
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Editorial Curriculum Ledger (#program) */}
      <section
        id="program"
        className="py-9 sm:py-14 bg-white dark:bg-slate-900 border-b border-stone-200/80 dark:border-slate-800 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6 sm:mb-8">
            <KineticSectionHeading
              eyebrow="Kurikulum & Biaya"
              title="Program Ngaji Privat"
              subtitle="Pilih program sesuai kebutuhan, lengkap dengan rubrik penilaian otomatis."
            />
          </div>

          <div
            className="space-y-3 sm:space-y-0 sm:border-t sm:border-b sm:border-stone-200 sm:dark:border-slate-800 sm:divide-y sm:divide-stone-200 sm:dark:divide-slate-800"
            onMouseLeave={() => setHoveredProgramId(null)}
          >
            {programs.map((prog, idx) => {
              const isHighlighted = hoveredProgramId === prog.id;
              const methods =
                prog.learningMethods && prog.learningMethods.length > 0
                  ? prog.learningMethods
                  : ["Online", "Offline"];
              return (
                <motion.div
                  key={prog.id}
                  initial={{ opacity: 0.94, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.04, 0.2),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onMouseEnter={() => setHoveredProgramId(prog.id)}
                  onFocus={() => setHoveredProgramId(prog.id)}
                  className="relative p-4 sm:py-5 sm:px-5 rounded-2xl bg-sandWarm/60 sm:bg-transparent dark:bg-slate-800/40 sm:dark:bg-transparent border border-stone-200/85 sm:border-0 dark:border-slate-800"
                >
                  {isHighlighted && (
                    <motion.div
                      layoutId="program-ledger-hover"
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      className="hidden sm:block absolute inset-0 rounded-2xl bg-sandWarm/95 dark:bg-slate-800/65 pointer-events-none"
                    />
                  )}

                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-6 items-start lg:items-center">
                    {/* Program Number + Methods inline on mobile */}
                    <div className="lg:col-span-2 flex items-center justify-between lg:block gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider theme-primary-text tabular-nums block">
                        Program {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="flex flex-wrap gap-1 lg:mt-1.5">
                        {methods.map((m) => (
                          <span
                            key={m}
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-stone-200 dark:border-slate-700"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Clear Title -> Description Hierarchy */}
                    <div className="lg:col-span-3">
                      <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                        {prog.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {prog.description}
                      </p>
                    </div>

                    {/* 3 Assessment Indicators */}
                    <ul className="lg:col-span-4 space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-medium">
                      {prog.indicators.map((ind) => (
                        <li key={ind} className="flex items-start gap-2">
                          <Check
                            className="w-4 h-4 theme-primary-text shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{ind}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Fee + Action Button */}
                    <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-stone-200/80 dark:border-slate-800">
                      <div className="lg:text-right">
                        <span className="font-heading font-extrabold text-base sm:text-lg theme-primary-text tabular-nums">
                          {money(prog.monthlyFee)}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          / bulan
                        </span>
                      </div>
                      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Link
                          href={`/daftar?program=${encodeURIComponent(prog.id)}`}
                          className="group/btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white text-xs sm:text-sm font-bold transition whitespace-nowrap"
                        >
                          <span>Pilih</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </motion.div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Clean Closing CTA Band */}
      <section className="bg-sandWarm dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-13 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-xl">
            <KineticSectionHeading
              title={`Siap Mulai Mengaji Bersama ${brand}?`}
              subtitle="Daftar online dalam 1 menit. Akun santri dan tautan grup WA langsung aktif otomatis."
            />
          </div>
          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="shrink-0">
            <Link
              href="/daftar"
              className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm px-6 py-3.5 rounded-xl shadow-sm transition whitespace-nowrap"
            >
              <span>Daftar Santri Sekarang</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </motion.div>
        </div>
      </section>
    </>
  );
}
