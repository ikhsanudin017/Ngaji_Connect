"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from "motion/react";
import { toast } from "sonner";
import type { Actor } from "@/lib/domain";
import {
  getThemeCssVariables,
  LOGO_PRESETS,
  normalizeWaDigits,
  type PortalOrgSettings,
} from "@/lib/portal";
import { api } from "@/lib/client";
import { PasswordInput } from "../ui/password-input";
import { PortalModal } from "./portal-modal";

const SCHEME_KEY = "ngaji_connect_color_scheme";

function subscribeScheme(onStoreChange: () => void) {
  window.addEventListener("nc-scheme-change", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener("nc-scheme-change", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getSchemeSnapshot() {
  try {
    return localStorage.getItem(SCHEME_KEY) === "dark";
  } catch {
    return false;
  }
}

function getSchemeServerSnapshot() {
  return false;
}

export function PortalShell({
  settings,
  actor,
  children,
}: {
  settings: PortalOrgSettings;
  actor: Actor | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const dark = useSyncExternalStore(subscribeScheme, getSchemeSnapshot, getSchemeServerSnapshot);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminIdentifier, setAdminIdentifier] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminError, setAdminError] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);

  const [changePwOpen, setChangePwOpen] = useState(false);
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  // Sync dynamic CSS variables for selected theme onto both <html> and wrapper
  useEffect(() => {
    const vars = getThemeCssVariables(settings.themeId);
    const rootStyle = document.documentElement.style;
    for (const [key, value] of Object.entries(vars)) {
      rootStyle.setProperty(key, value);
    }
  }, [settings.themeId]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggleDarkMode = useCallback(() => {
    const next = !dark;
    try {
      localStorage.setItem(SCHEME_KEY, next ? "dark" : "light");
    } catch {
      // ignore
    }
    document.documentElement.classList.toggle("dark", next);
    window.dispatchEvent(new Event("nc-scheme-change"));
    toast.success(next ? "Mode Gelap aktif" : "Mode Terang aktif");
  }, [dark]);

  const openAdminAccess = useCallback(() => {
    if (actor && (actor.role === "SUPER_ADMIN" || actor.role === "BENDAHARA")) {
      router.push("/dashboard");
      return;
    }
    setAdminError("");
    setAdminModalOpen(true);
  }, [actor, router]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey && e.altKey && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        openAdminAccess();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openAdminAccess]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAdminBusy(true);
    setAdminError("");
    try {
      await api("/api/portal/login", "POST", {
        identifier: adminIdentifier.trim(),
        password: adminPassword,
        portal: "admin",
        remember: true,
      });
      setAdminModalOpen(false);
      setAdminPassword("");
      toast.success("Autentikasi Admin berhasil!");
      window.location.assign("/dashboard");
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : "Email/username atau password Admin tidak valid.");
    } finally {
      setAdminBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await api("/api/auth/logout", "POST", {});
    } catch {
      // ignore
    }
    toast.success("Sesi ditutup. Anda telah keluar dari portal.");
    window.location.assign("/");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError("");
    if (newPw !== confirmPw) {
      setPwError("Konfirmasi password baru tidak cocok.");
      return;
    }
    setPwBusy(true);
    try {
      await api("/api/auth/password", "POST", {
        old_password: oldPw,
        new_password: newPw,
      });
      toast.success("Password berhasil diperbarui. Silakan masuk kembali.");
      setChangePwOpen(false);
      setOldPw("");
      setNewPw("");
      setConfirmPw("");
      window.location.assign(actor?.role === "PENGAJAR" ? "/login-pengajar" : "/login");
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Gagal mengganti password.");
    } finally {
      setPwBusy(false);
    }
  }

  const brand = settings.name || "Ngaji Connect";
  const tagline = settings.tagline || "Privat Online & Offline • Terukur & Amanah";
  const logoCfg = settings.logoConfig;
  const logoPreset =
    LOGO_PRESETS[(logoCfg.presetId as keyof typeof LOGO_PRESETS) || "nun_emerald"] ??
    LOGO_PRESETS.nun_emerald;

  const roleBadge = !actor
    ? null
    : actor.role === "SUPER_ADMIN" || actor.role === "BENDAHARA"
      ? "Admin"
      : actor.role === "PENGAJAR"
        ? "Pengajar"
        : "Santri";

  const waDigits = normalizeWaDigits(settings.whatsapp) || "6285236774235";
  const themeVars = getThemeCssVariables(settings.themeId);
  const { scrollYProgress } = useScroll();
  const scrollProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <MotionConfig reducedMotion="user">
    <div
      className="portal-root font-sans antialiased min-h-screen flex flex-col"
      style={themeVars as React.CSSProperties}
    >
      <a className="skip-link" href="#content">
        Lewati ke konten
      </a>

      {/* Sticky Global Header + Scroll Progress Hairline */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-stone-200/80 dark:border-slate-800 shadow-2xs no-print">
        <motion.div
          style={{
            scaleX: scrollProgress,
            background: "linear-gradient(90deg, var(--nc-primary), var(--nc-accent))",
          }}
          className="absolute inset-x-0 bottom-0 h-[2px] origin-left pointer-events-none"
          aria-hidden="true"
        />
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between min-h-[64px] sm:min-h-[76px] gap-1.5 sm:gap-2 py-2">
            <Link
              href="/"
              className="flex items-center gap-1.5 sm:gap-3 min-w-0 group"
              title="Kembali ke Beranda"
            >
              {logoCfg.showLogo !== false && (
                logoCfg.mode === "custom" && logoCfg.customDataUrl ? (
                  <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center shadow-md border border-stone-200 dark:border-slate-700 shrink-0 overflow-hidden p-1 transition group-hover:scale-105">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoCfg.customDataUrl}
                      alt={`Logo ${brand}`}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                ) : (
                  <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-2xl theme-primary-bg flex items-center justify-center text-amber-200 shadow-md border border-black/15 shrink-0 overflow-hidden transition group-hover:scale-105">
                    <span
                      className={
                        logoPreset.isArabic
                          ? "font-arabic text-lg sm:text-2xl leading-none pt-0.5 sm:pt-1"
                          : "font-heading font-extrabold text-xs sm:text-sm tracking-tight leading-none"
                      }
                    >
                      {logoPreset.glyph}
                    </span>
                  </div>
                )
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-heading font-extrabold text-[14px] sm:text-xl theme-primary-text tracking-tight leading-none whitespace-nowrap">
                    {brand}
                  </span>
                  {roleBadge && (
                    <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-goldSoft dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shrink-0">
                      {roleBadge}
                    </span>
                  )}
                </div>
                <span className="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-xs">
                  {tagline}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Ganti Mode Terang atau Gelap"
                aria-pressed={dark}
                title={dark ? "Pindah ke Mode Terang" : "Pindah ke Mode Gelap"}
                className={`group relative inline-flex items-center ${
                  dark
                    ? "justify-end bg-gradient-to-r from-slate-900 via-emeraldDeep/90 to-slate-800 border-amber-500/40"
                    : "justify-start bg-gradient-to-r from-amber-100/95 via-amber-50 to-sky-100/90 border-amber-300/90"
                } w-[60px] sm:w-[74px] h-[36px] sm:h-[42px] p-1 rounded-full border shadow-inner transition-colors duration-300 overflow-hidden shrink-0`}
              >
                {/* Ambient Celestial Track Detail */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-between px-2"
                >
                  <motion.svg
                    width="11"
                    height="11"
                    viewBox="0 0 16 16"
                    fill="none"
                    animate={{
                      opacity: dark ? 0.85 : 0.2,
                      scale: dark ? 1 : 0.65,
                    }}
                    transition={{ duration: 0.25 }}
                    className={dark ? "text-amber-300" : "text-amber-500"}
                  >
                    <path
                      d="M8 1.5L9.4 6.6L14.5 8L9.4 9.4L8 14.5L6.6 9.4L1.5 8L6.6 6.6L8 1.5Z"
                      fill="currentColor"
                    />
                  </motion.svg>
                  <motion.svg
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    animate={{
                      opacity: dark ? 0.18 : 0.55,
                      scale: dark ? 0.7 : 0.95,
                    }}
                    transition={{ duration: 0.25 }}
                    className={dark ? "text-slate-400" : "text-slate-500"}
                  >
                    <path
                      d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </motion.svg>
                </span>

                {/* Spring Celestial Orb */}
                <motion.span
                  layout
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className={`relative z-10 inline-flex items-center justify-center w-7 h-7 sm:w-[34px] sm:h-[34px] rounded-full shadow-sm ${
                    dark
                      ? "bg-slate-950 text-amber-300 ring-1 ring-amber-400/50"
                      : "bg-gradient-to-br from-amber-400 to-amber-500 text-white ring-1 ring-amber-300"
                  }`}
                  aria-hidden="true"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {dark ? (
                      <motion.svg
                        key="crescent"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                        animate={{ opacity: 1, rotate: 0, scale: 1 }}
                        exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <path
                          d="M20.4 13.4A8.2 8.2 0 1 1 10.6 3.6a6.4 6.4 0 0 0 9.8 9.8Z"
                          fill="currentColor"
                        />
                        <path
                          d="M17.5 4.5L18.2 6.3L20 7L18.2 7.7L17.5 9.5L16.8 7.7L15 7L16.8 6.3L17.5 4.5Z"
                          fill="currentColor"
                        />
                      </motion.svg>
                    ) : (
                      <motion.svg
                        key="sun"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                        animate={{ opacity: 1, rotate: 0, scale: 1 }}
                        exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="transition-transform duration-300 group-hover:rotate-45"
                      >
                        <circle cx="12" cy="12" r="4.2" fill="currentColor" />
                        <path
                          d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </motion.svg>
                    )}
                  </AnimatePresence>
                </motion.span>
              </button>

              {!actor ? (
                <>
                  <Link
                    href="/login-pengajar"
                    className="inline-flex items-center justify-center min-h-[38px] sm:min-h-[42px] bg-goldSoft hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs sm:text-sm font-bold px-2 sm:px-4 py-2 rounded-xl transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Pengajar</span>
                    <span className="hidden sm:inline">Portal Pengajar</span>
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center min-h-[38px] sm:min-h-[42px] theme-primary-bg hover:opacity-95 text-white text-xs sm:text-sm font-bold px-2 sm:px-4 py-2 rounded-xl shadow-sm transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Santri</span>
                    <span className="hidden sm:inline">Portal Santri</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/"
                    className="hidden md:inline-flex items-center min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition"
                  >
                    Beranda
                  </Link>
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center min-h-[40px] sm:min-h-[42px] theme-soft-badge hover:opacity-90 text-xs sm:text-sm font-bold px-2.5 sm:px-3 py-2 rounded-xl border transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Dashboard</span>
                    <span className="hidden sm:inline">Dashboard Saya</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setPwError("");
                      setChangePwOpen(true);
                    }}
                    className="hidden sm:inline-flex items-center min-h-[42px] px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-stone-200 dark:border-slate-700 transition"
                  >
                    Ganti Password
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center min-h-[42px] bg-rose-50 hover:bg-rose-600 dark:bg-rose-950/60 dark:hover:bg-rose-700 text-rose-700 dark:text-rose-200 hover:text-white text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 transition"
                  >
                    Keluar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main id="content" className="flex-1">
        {children}
      </main>

      {/* Bismillah Footer + Discreet Admin Key Trigger */}
      <footer className="theme-primary-bg text-emerald-100 mt-auto border-t border-black/15 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-6 text-xs">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="font-arabic text-lg sm:text-xl text-amber-300 leading-none" lang="ar" dir="rtl">
              بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
            </span>
            <span className="h-4 w-px bg-white/25" aria-hidden="true" />
            <span className="font-heading font-bold text-white text-sm tracking-tight whitespace-nowrap">
              {brand}
            </span>
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-3 sm:gap-5">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noreferrer"
                className="text-amber-300 hover:text-amber-200 hover:underline underline-offset-4 font-semibold transition"
              >
                Hubungi Pengelola
              </a>
              <span className="text-white/25" aria-hidden="true">
                •
              </span>
              <button
                type="button"
                onClick={toggleDarkMode}
                className="text-white/80 hover:text-white font-medium transition"
              >
                Mode Gelap / Terang
              </button>
              {actor && (
                <>
                  <span className="sm:hidden text-white/25" aria-hidden="true">
                    •
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPwError("");
                      setChangePwOpen(true);
                    }}
                    className="sm:hidden text-white/85 hover:text-white font-medium transition"
                  >
                    Ganti Password
                  </button>
                </>
              )}
            </div>

            <span className="hidden sm:block h-4 w-px bg-white/20" aria-hidden="true" />

            <div className="w-full sm:w-auto pt-3 sm:pt-0 border-t border-white/10 sm:border-0 flex items-center justify-between sm:justify-end gap-3">
              <span className="text-white/75 select-none whitespace-nowrap">
                &copy; {new Date().getFullYear()} {brand}
              </span>
              <button
                type="button"
                id="discreet-admin-key-btn"
                onClick={openAdminAccess}
                title="Akses Admin"
                aria-label="Akses Admin"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-white/55 hover:text-amber-200 hover:bg-white/10 focus-visible:text-white focus-visible:bg-white/15 transition shrink-0"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="7.5" cy="15.5" r="5.5" />
                  <path d="m21 2-9.6 9.6" />
                  <path d="m15.5 7.5 3 3L22 7l-3-3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Admin Login Modal */}
      <PortalModal
        open={adminModalOpen}
        onOpenChange={setAdminModalOpen}
        title="Masuk Admin"
      >
        <form onSubmit={handleAdminLogin} className="space-y-4 text-sm">
          <div>
            <label
              htmlFor="adm-modal-identifier"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Username atau Email Admin *
            </label>
            <input
              id="adm-modal-identifier"
              type="text"
              required
              autoComplete="username"
              value={adminIdentifier}
              onChange={(e) => setAdminIdentifier(e.target.value)}
              placeholder="Contoh: admin atau email admin"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="adm-modal-pass"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password Admin *
            </label>
            <PasswordInput
              id="adm-modal-pass"
              required
              autoComplete="current-password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Masukkan password admin"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm focus:outline-none"
            />
          </div>
          {adminError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {adminError}
            </p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdminModalOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={adminBusy}
              className="px-6 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs sm:text-sm shadow-sm disabled:opacity-60"
            >
              {adminBusy ? "Memeriksa…" : "Masuk Dashboard Admin →"}
            </button>
          </div>
        </form>
      </PortalModal>

      {/* Voluntary Change Password Modal (Min 5 chars, synced to Admin) */}
      <PortalModal
        open={changePwOpen}
        onOpenChange={setChangePwOpen}
        title="Ubah Password Akun"
      >
        <form onSubmit={handleChangePassword} className="space-y-4 text-sm">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Minimal 5 karakter. Setelah disimpan, silakan masuk kembali.
          </p>
          <div>
            <label
              htmlFor="portal-old-pw"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password Saat Ini *
            </label>
            <PasswordInput
              id="portal-old-pw"
              required
              autoComplete="current-password"
              value={oldPw}
              onChange={(e) => setOldPw(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="portal-new-pw"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password Baru (Min. 5 karakter) *
            </label>
            <PasswordInput
              id="portal-new-pw"
              required
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="portal-confirm-pw"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Ulangi Password Baru *
            </label>
            <PasswordInput
              id="portal-confirm-pw"
              required
              minLength={5}
              maxLength={72}
              autoComplete="new-password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>
          {pwError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {pwError}
            </p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setChangePwOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={pwBusy}
              className="px-5 py-2.5 rounded-xl theme-primary-bg text-white font-heading font-bold text-xs sm:text-sm"
            >
              {pwBusy ? "Menyimpan…" : "Simpan Password Baru"}
            </button>
          </div>
        </form>
      </PortalModal>
    </div>
    </MotionConfig>
  );
}
