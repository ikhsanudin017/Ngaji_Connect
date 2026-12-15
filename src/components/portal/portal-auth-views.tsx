"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import {
  BANK_PRESETS,
  buildAutoIdentity,
  getBrandDomainSlug,
  normalizeWaDigits,
  type PublicPortalData,
  type UiGender,
} from "@/lib/portal";
import { PasswordInput } from "../ui/password-input";
import { PortalModal } from "./portal-modal";
import { copyTextWithToast } from "./portal-helpers";

export function SantriLoginView({
  domainSlug,
  configured,
}: {
  domainSlug: string;
  configured: boolean;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/portal/login", "POST", {
        identifier: identifier.trim(),
        password,
        portal: "santri",
        remember,
      });
      toast.success("Ahlan wa Sahlan di Portal Santri!");
      window.location.assign("/dashboard");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Email/username atau password santri tidak valid!";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-soft-xl">
        <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-1">
          Masuk Portal Santri
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Masuk menggunakan email pribadi, email sistem, atau username santri.
        </p>

        {!configured && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
            Konfigurasi database server belum lengkap.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="snt-login-email"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email atau Username Santri / Wali *
            </label>
            <input
              id="snt-login-email"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={`nama@gmail.com atau nama@${domainSlug}`}
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="snt-login-pass"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password *
            </label>
            <PasswordInput
              id="snt-login-pass"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password akun"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span>Tetap masuk selama 30 hari</span>
          </label>
          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !configured}
            className="w-full py-3.5 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm shadow-sm transition disabled:opacity-60"
          >
            {busy ? "Memeriksa…" : "Masuk ke Portal Santri →"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-stone-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link href="/daftar" className="font-semibold text-slate-600 dark:text-slate-300 hover:underline">
            ← Buat Akun Santri
          </Link>
          <Link href="/lupa-password" className="font-semibold text-slate-500 hover:underline">
            Lupa password?
          </Link>
          <Link href="/login-pengajar" className="font-bold theme-accent-text hover:underline">
            Portal Pengajar →
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PengajarLoginView({
  domainSlug,
  configured,
}: {
  domainSlug: string;
  configured: boolean;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/portal/login", "POST", {
        identifier: identifier.trim(),
        password,
        portal: "pengajar",
        remember,
      });
      toast.success("Ahlan wa Sahlan di Portal Pengajar!");
      window.location.assign("/dashboard");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Email/username atau password pengajar tidak sesuai!";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-slate-800 shadow-soft-xl">
        <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-1">
          Masuk Portal Pengajar
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Masuk menggunakan email pribadi, email sistem, atau username Ustadz/Ustadzah.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="pgj-login-email"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email atau Username Pengajar *
            </label>
            <input
              id="pgj-login-email"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={`ustadz@gmail.com atau ustadz@${domainSlug}`}
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="pgj-login-pass"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password Pengajar *
            </label>
            <PasswordInput
              id="pgj-login-pass"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password pengajar"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span>Tetap masuk selama 30 hari</span>
          </label>
          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !configured}
            className="w-full py-3.5 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm shadow-sm transition disabled:opacity-60"
          >
            {busy ? "Memeriksa…" : "Verifikasi & Masuk Ruang Mengajar →"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-stone-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link href="/" className="font-semibold text-slate-600 dark:text-slate-300 hover:underline">
            ← Beranda
          </Link>
          <Link href="/daftar-pengajar" className="font-bold theme-primary-text hover:underline">
            Daftar Pengajar (Kode Undangan) →
          </Link>
        </div>
      </div>
    </div>
  );
}

type CreatedPengajarState = {
  name: string;
  gender: UiGender;
  email: string;
  username: string;
  password: string;
  teacherCode: string;
  waGroupPengajar: string;
  waGroupSantri: string;
  registrationWaMessage?: string;
  waDispatch?: {
    sent: boolean;
    provider: string;
    waUrl: string;
    error?: string;
  };
};

export function PengajarRegisterView({ portalData }: { portalData: PublicPortalData }) {
  const brand = portalData.settings.name || "Ngaji Connect";
  const domainSlug = getBrandDomainSlug(brand);

  const [name, setName] = useState("");
  const [gender, setGender] = useState<UiGender>("Putra");
  const [personalEmail, setPersonalEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [domicile, setDomicile] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [bankName, setBankName] = useState("Bank Syariah Indonesia (BSI)");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [customPassword, setCustomPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedPengajarState | null>(null);

  const previewEmail = useMemo(() => {
    if (personalEmail.trim()) return personalEmail.trim().toLowerCase();
    if (!name.trim()) return `pengajar@${domainSlug}`;
    return buildAutoIdentity(name, domainSlug).email;
  }, [name, domainSlug, personalEmail]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = (await api("/api/portal/register-pengajar", "POST", {
        name: name.trim(),
        gender,
        email: personalEmail.trim() || undefined,
        whatsapp: whatsapp.trim(),
        domicile: domicile.trim(),
        inviteCode: inviteCode.trim(),
        bankName: bankName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        bankAccountHolder: bankAccountHolder.trim(),
        customPassword: customPassword.trim() || undefined,
      })) as CreatedPengajarState;
      setCreated(result);
      toast.success(`Pendaftaran pengajar ${result.name} berhasil!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pendaftaran gagal. Periksa kode undangan.";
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-stone-200 dark:border-slate-800 shadow-soft-xl overflow-hidden">
          <div className="theme-primary-bg text-white p-5 sm:p-8">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">
              Daftar Ustadz / Ustadzah Baru
            </h1>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              Daftar menggunakan kode undangan dari Admin. Rincian pendaftaran &amp; akun langsung siap dikirim ke WhatsApp Anda.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4 text-sm">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-pgj-nama"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  Nama Lengkap &amp; Gelar *
                </label>
                <input
                  id="reg-pgj-nama"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Ustadz Luqman / Ustadzah Fatimah"
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-pgj-gender"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  Jenis Kelamin Pengajar *
                </label>
                <select
                  id="reg-pgj-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as UiGender)}
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-bold"
                >
                  <option value="Putra">Laki-laki — Ustadz (Membina Putra)</option>
                  <option value="Putri">Perempuan — Ustadzah (Membina Putri)</option>
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-goldSoft/80 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-amber-950 dark:text-amber-200">
                  {personalEmail.trim() ? "Email Pribadi Login:" : "Email Otomatis:"}
                </span>
                <span className="font-mono font-bold theme-primary-text ml-1">{previewEmail}</span>
              </div>
              <span className="text-slate-600 dark:text-slate-300">
                {customPassword.trim() ? "Password sesuai isian" : "Password otomatis dibuat saat submit"}
              </span>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="reg-pgj-hp"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  No. WhatsApp Aktif *
                </label>
                <input
                  id="reg-pgj-hp"
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-pgj-domisili"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  Domisili *
                </label>
                <input
                  id="reg-pgj-domisili"
                  type="text"
                  required
                  value={domicile}
                  onChange={(e) => setDomicile(e.target.value)}
                  placeholder="Contoh: Yogyakarta / Klaten"
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-pgj-kode"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  Kode Undangan Admin *
                </label>
                <input
                  id="reg-pgj-kode"
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Masukkan kode undangan"
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 font-mono font-bold uppercase"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-pgj-email-pribadi"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  Email Pribadi di HP (Opsional)
                </label>
                <input
                  id="reg-pgj-email-pribadi"
                  type="email"
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                  placeholder="Contoh: ustadz.luqman@gmail.com"
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-pgj-pass"
                  className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
                >
                  Password Pilihan Sendiri (Opsional, Min. 5 Karakter)
                </label>
                <PasswordInput
                  id="reg-pgj-pass"
                  minLength={5}
                  maxLength={72}
                  autoComplete="new-password"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Kosongkan agar dibuat otomatis"
                  className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-sandWarm dark:bg-slate-800/70 border border-stone-200 dark:border-slate-700 space-y-3">
              <span className="text-xs font-bold uppercase theme-primary-text block">
                Rekening Aktif untuk Transfer Gaji Bulanan (Semua Bank Didukung)
              </span>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="reg-pgj-bank"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Nama Bank *
                  </label>
                  <input
                    id="reg-pgj-bank"
                    type="text"
                    list="pengajar-bank-presets"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="BSI / BCA / Mandiri / BRI..."
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs"
                  />
                  <datalist id="pengajar-bank-presets">
                    {BANK_PRESETS.map((b) => (
                      <option key={b.bankCode} value={b.bankName} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label
                    htmlFor="reg-pgj-rek"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    No. Rekening *
                  </label>
                  <input
                    id="reg-pgj-rek"
                    type="text"
                    required
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="Contoh: 7123456789"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-pgj-an"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Atas Nama *
                  </label>
                  <input
                    id="reg-pgj-an"
                    type="text"
                    required
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    placeholder="Nama sesuai buku tabungan"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 text-xs"
                  />
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/login-pengajar"
                className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                ← Kembali Login Pengajar
              </Link>
              <button
                type="submit"
                disabled={busy}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-sm shadow-md transition disabled:opacity-60"
              >
                {busy ? "Memproses…" : "Buat Akun & Kirim Rincian WA →"}
              </button>
            </div>
          </form>
        </div>
      </div>

      <PortalModal
        open={Boolean(created)}
        onOpenChange={(open) => {
          if (!open && created) window.location.assign("/dashboard");
        }}
        title="Pendaftaran Pengajar Berhasil — Rincian Akun & Grup WA"
      >
        {created && (
          <div className="space-y-4 text-sm">
            {created.waDispatch?.sent ? (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                ✓ Data pendaftaran &amp; kredensial login telah dikirim otomatis ke WhatsApp Anda!
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>Simpan rincian pendaftaran Anda langsung ke chat WhatsApp:</span>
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
              <div className="mt-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs space-y-1.5">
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
                    className="px-2 py-0.5 rounded theme-soft-badge font-bold"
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
                    className="px-2 py-0.5 rounded theme-soft-badge font-bold"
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
                    className="px-2 py-0.5 rounded theme-soft-badge font-bold"
                  >
                    Salin
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300 block">
                Wajib Bergabung ke 2 Grup WA Resmi ({created.gender}):
              </span>
              <a
                href={created.waGroupPengajar}
                target="_blank"
                rel="noreferrer"
                className="block p-3.5 rounded-2xl theme-primary-bg hover:opacity-95 text-white font-bold text-xs sm:text-sm transition"
              >
                1.{" "}
                {created.gender === "Putra"
                  ? "Grup WA Khusus Pengajar Putra (Ustadz)"
                  : "Grup WA Khusus Pengajar Putri (Ustadzah)"}{" "}
                ↗
              </a>
              <a
                href={created.waGroupSantri}
                target="_blank"
                rel="noreferrer"
                className={`block p-3.5 rounded-2xl ${
                  created.gender === "Putra"
                    ? "bg-sky-700 hover:bg-sky-800"
                    : "bg-pink-700 hover:bg-pink-800"
                } text-white font-bold text-xs sm:text-sm transition`}
              >
                2.{" "}
                {created.gender === "Putra" ? "Grup WA Santri Putra" : "Grup WA Santri Putri"} ↗
              </a>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => window.location.assign("/dashboard")}
                className="px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                Masuk Dashboard Pengajar →
              </button>
            </div>
          </div>
        )}
      </PortalModal>
    </>
  );
}
