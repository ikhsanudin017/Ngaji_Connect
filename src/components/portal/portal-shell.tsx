"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from "motion/react";
import { Moon, Sun } from "lucide-react";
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
    const saved = localStorage.getItem(SCHEME_KEY);
    return (
      saved === "dark" ||
      (!saved && Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches))
    );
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
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between min-h-[64px] sm:min-h-[76px] gap-2 py-2">
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-3 min-w-0 group"
              title="Kembali ke Beranda"
            >
              {logoCfg.showLogo !== false && (
                logoCfg.mode === "custom" && logoCfg.customDataUrl ? (
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center shadow-md border border-stone-200 dark:border-slate-700 shrink-0 overflow-hidden p-1 transition group-hover:scale-105">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoCfg.customDataUrl}
                      alt={`Logo ${brand}`}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                ) : (
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl theme-primary-bg flex items-center justify-center text-amber-200 shadow-md border border-black/15 shrink-0 overflow-hidden transition group-hover:scale-105">
                    <span
                      className={
                        logoPreset.isArabic
                          ? "font-arabic text-xl sm:text-2xl leading-none pt-0.5 sm:pt-1"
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
                  <span className="font-heading font-extrabold text-[15px] sm:text-xl theme-primary-text tracking-tight leading-none whitespace-nowrap">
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
                title="Ganti Mode Terang / Gelap"
                className="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] p-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 border border-stone-200 dark:border-slate-700 transition flex items-center justify-center"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={dark ? "sun" : "moon"}
                    initial={{ opacity: 0, rotate: -30, scale: 0.8 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 30, scale: 0.8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="inline-flex items-center justify-center"
                    aria-hidden="true"
                  >
                    {dark ? (
                      <Sun className="w-4 h-4" strokeWidth={1.85} />
                    ) : (
                      <Moon className="w-4 h-4" strokeWidth={1.85} />
                    )}
                  </motion.span>
                </AnimatePresence>
              </button>

              {!actor ? (
                <>
                  <Link
                    href="/login-pengajar"
                    className="inline-flex items-center justify-center min-h-[40px] sm:min-h-[42px] bg-goldSoft hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs sm:text-sm font-bold px-2.5 sm:px-4 py-2 rounded-xl transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Pengajar</span>
                    <span className="hidden sm:inline">Portal Pengajar</span>
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center min-h-[40px] sm:min-h-[42px] theme-primary-bg hover:opacity-95 text-white text-xs sm:text-sm font-bold px-2.5 sm:px-4 py-2 rounded-xl shadow-sm transition whitespace-nowrap"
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
