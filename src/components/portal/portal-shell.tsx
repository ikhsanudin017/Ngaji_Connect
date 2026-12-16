"use client";

import Link from "next/link";
import { AlertCircle, ArrowRight, KeyRound, LockKeyhole, MessageCircle, Moon, ShieldCheck, Sun, UserCheck } from "lucide-react";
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

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [accountWhatsapp, setAccountWhatsapp] = useState("");
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [accountError, setAccountError] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);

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

  function openAccountModal() {
    setAccountError("");
    setAccountEmail("");
    setAccountWhatsapp("");
    setOldPw("");
    setNewPw("");
    setConfirmPw("");
    setAccountModalOpen(true);
  }

  async function handleUpdateAccount(e: React.FormEvent) {
    e.preventDefault();
    setAccountError("");

    const cleanEmail = accountEmail.trim();
    const cleanWa = accountWhatsapp.trim();
    const cleanNewPw = newPw.trim();

    if (!cleanEmail && !cleanWa && !cleanNewPw) {
      setAccountError("Isi minimal satu perubahan: Email Pribadi baru, No. WhatsApp, atau Password baru.");
      return;
    }
    if (cleanNewPw && cleanNewPw !== confirmPw.trim()) {
      setAccountError("Konfirmasi password baru tidak cocok.");
      return;
    }
    if ((cleanEmail || cleanNewPw) && !oldPw.trim()) {
      setAccountError("Masukkan password saat ini untuk verifikasi perubahan email atau password.");
      return;
    }

    setAccountBusy(true);
    try {
      const res = (await api("/api/portal/action", "POST", {
        action: "update-own-account",
        currentPassword: oldPw,
        email: cleanEmail || undefined,
        whatsapp: cleanWa || undefined,
        newPassword: cleanNewPw || undefined,
      })) as { ok: boolean; passwordChanged?: boolean; email?: string | null };

      setAccountModalOpen(false);
      if (res.passwordChanged) {
        toast.success("Password & akun berhasil diperbarui. Silakan masuk kembali.");
        await api("/api/auth/logout", "POST", {}).catch(() => undefined);
        window.location.assign(actor?.role === "PENGAJAR" ? "/login-pengajar" : "/login");
      } else {
        toast.success(
          res.email
            ? `Email login pribadi diperbarui menjadi ${res.email}!`
            : "Data akun berhasil diperbarui!",
        );
        window.location.reload();
      }
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : "Gagal memperbarui data akun.");
    } finally {
      setAccountBusy(false);
    }
  }

  const brand = settings.name || "Ngaji Connect";
  const tagline = settings.tagline || "Privat Online & Offline • Terukur & Amanah";
  const logoCfg = settings.logoConfig;
  const activeLogoSrc =
    logoCfg.mode === "custom" &&
    logoCfg.customDataUrl &&
    logoCfg.customDataUrl.includes("nc_logo_v2")
      ? logoCfg.customDataUrl
      : "/logo-terbaru.png";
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

  useEffect(() => {
    /* sync-browser-favicon */
    const links = document.querySelectorAll('link[rel*="icon"]');
    if (links.length > 0) {
      links.forEach((el) => {
        if (el.getAttribute("href") !== activeLogoSrc) {
          el.setAttribute("href", activeLogoSrc);
        }
      });
    } else {
      const link = document.createElement("link");
      link.setAttribute("rel", "icon");
      link.setAttribute("type", "image/png");
      link.setAttribute("href", activeLogoSrc);
      document.head.appendChild(link);
    }
  }, [activeLogoSrc]);
  const { scrollYProgress } = useScroll();
  const scrollProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <MotionConfig reducedMotion="user">
    <div
      className="portal-root font-sans antialiased min-h-screen flex flex-col overflow-x-clip"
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
          <div className="flex items-center justify-between min-h-[62px] sm:min-h-[76px] gap-2 sm:gap-3 py-2">
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 pr-1 group"
              title={`${brand} — Kembali ke Beranda`}
            >
              {logoCfg.showLogo !== false && (
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center shadow-sm border border-stone-200 dark:border-slate-700 shrink-0 overflow-hidden p-0.5 sm:p-1 transition group-hover:scale-105">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeLogoSrc}
                    alt={`Logo ${brand}`}
                    className="w-full h-full object-contain rounded-lg sm:rounded-xl"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-heading font-extrabold text-[12.5px] sm:text-lg lg:text-xl theme-primary-text tracking-tight leading-[1.15] line-clamp-2 sm:line-clamp-1 sm:truncate">
                    {brand}
                  </span>
                  {roleBadge && (
                    <span className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-goldSoft dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shrink-0">
                      {roleBadge}
                    </span>
                  )}
                </div>
                <span className="hidden md:block text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-xs">
                  {tagline}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <motion.button
                type="button"
                onClick={toggleDarkMode}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                aria-label="Ganti Mode Terang atau Gelap"
                aria-pressed={dark}
                title={dark ? "Pindah ke Mode Terang" : "Pindah ke Mode Gelap"}
                className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-stone-100/90 hover:bg-stone-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 border border-stone-200/90 dark:border-slate-700 transition shrink-0"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {dark ? (
                    <motion.span
                      key="sun"
                      initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                      transition={{ duration: 0.18 }}
                      className="inline-flex"
                    >
                      <Sun className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="moon"
                      initial={{ opacity: 0, rotate: 45, scale: 0.7 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: -45, scale: 0.7 }}
                      transition={{ duration: 0.18 }}
                      className="inline-flex"
                    >
                      <Moon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              {!actor ? (
                <>
                  <Link
                    href="/login-pengajar"
                    className="inline-flex items-center justify-center min-h-[34px] sm:min-h-[40px] bg-goldSoft hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-[11px] sm:text-sm font-bold px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Pengajar</span>
                    <span className="hidden sm:inline">Portal Pengajar</span>
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center min-h-[34px] sm:min-h-[40px] theme-primary-bg hover:opacity-95 text-white text-[11px] sm:text-sm font-bold px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl shadow-sm transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Santri</span>
                    <span className="hidden sm:inline">Portal Santri</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/"
                    className="hidden md:inline-flex items-center min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition"
                  >
                    Beranda
                  </Link>
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center min-h-[34px] sm:min-h-[40px] theme-soft-badge hover:opacity-90 text-[11px] sm:text-sm font-bold px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border transition whitespace-nowrap"
                  >
                    <span className="sm:hidden">Dashboard</span>
                    <span className="hidden sm:inline">Dashboard Saya</span>
                  </Link>
                  <button
                    type="button"
                    onClick={openAccountModal}
                    className="hidden sm:inline-flex items-center min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-stone-200 dark:border-slate-700 transition whitespace-nowrap"
                  >
                    Akun &amp; Email
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center min-h-[34px] sm:min-h-[40px] bg-rose-50 hover:bg-rose-600 dark:bg-rose-950/60 dark:hover:bg-rose-700 text-rose-700 dark:text-rose-200 hover:text-white text-[11px] sm:text-sm font-semibold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-rose-200 dark:border-rose-800 transition whitespace-nowrap"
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

      {/* Bismillah Footer + Discreet Admin Key Trigger (Clean Mobile & Desktop Alignment) */}
      <footer className="portal-footer theme-primary-bg text-emerald-50 mt-auto border-t border-white/10 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="font-arabic text-base sm:text-lg text-amber-300 leading-none py-0 truncate"
                lang="ar"
                dir="rtl"
              >
                بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
              </span>
              <span className="hidden sm:inline text-white/25" aria-hidden="true">
                •
              </span>
              <span className="hidden sm:inline font-heading font-bold text-white text-sm tracking-tight truncate">
                {brand}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-amber-200 hover:text-white text-xs font-semibold border border-white/15 transition whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hubungi Pengelola</span>
              </a>
              {actor && (
                <button
                  type="button"
                  onClick={openAccountModal}
                  className="sm:hidden px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/95 text-xs font-semibold border border-white/15 transition"
                >
                  Akun
                </button>
              )}
            </div>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-3 text-[11px] sm:text-xs text-white/75">
            <span className="select-none truncate">
              &copy; {new Date().getFullYear()} {brand}
            </span>
            <button
              type="button"
              id="discreet-admin-key-btn"
              onClick={openAdminAccess}
              title="Akses Admin"
              aria-label="Akses Admin"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-white/60 hover:text-amber-200 hover:bg-white/10 transition shrink-0"
            >
              <LockKeyhole className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>

      {/* Admin Login Modal */}
      <PortalModal
        open={adminModalOpen}
        onOpenChange={(open) => {
          setAdminModalOpen(open);
          if (!open) setAdminError("");
        }}
        title="Masuk Portal Admin"
      >
        <div className="space-y-5">
          {/* Kartu Identitas Lembaga & Role Pengelola */}
          <div className="rounded-2xl bg-sandWarm dark:bg-slate-800/75 border border-stone-200/90 dark:border-slate-700/80 p-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 flex items-center justify-center p-1.5 shrink-0 shadow-2xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={typeof activeLogoSrc !== "undefined" ? activeLogoSrc : "/logo-terbaru.png"}
                alt={`Logo ${brand}`}
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold theme-soft-badge border mb-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Akses Administrator &amp; Bendahara</span>
              </div>
              <p className="font-heading font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {brand}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                Kelola santri, pengajar, verifikasi iuran, dan pengaturan lembaga.
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-login-identifier"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                <UserCheck className="w-3.5 h-3.5 theme-primary-text" aria-hidden="true" />
                <span>Username atau Email Admin</span>
              </label>
              <input
                id="admin-login-identifier"
                type="text"
                required
                autoFocus
                autoComplete="username"
                value={adminIdentifier}
                onChange={(e) => setAdminIdentifier(e.target.value)}
                placeholder="Masukkan username atau email admin"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800/90 border border-stone-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 theme-primary-text" aria-hidden="true" />
                <span>Password Admin</span>
              </label>
              <PasswordInput
                id="admin-login-password"
                required
                autoComplete="current-password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Masukkan password admin"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800/90 border border-stone-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {adminError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-300" aria-hidden="true" />
                <span>{adminError}</span>
              </div>
            )}

            <div className="pt-3 border-t border-stone-200/80 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setAdminModalOpen(false);
                  setAdminError("");
                }}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={adminBusy}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl theme-primary-bg hover:opacity-95 text-white font-heading font-bold text-xs sm:text-sm shadow-sm transition disabled:opacity-60"
              >
                <span>{adminBusy ? "Memverifikasi…" : "Masuk Dashboard Admin"}</span>
                {!adminBusy && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </form>
        </div>
      </PortalModal>

      {/* Account Settings Modal: Ganti Email Pribadi di HP, No. WA, & Password */}
      <PortalModal
        open={accountModalOpen}
        onOpenChange={setAccountModalOpen}
        title="Pengaturan Akun — Email Pribadi & Password"
      >
        <form onSubmit={handleUpdateAccount} className="space-y-4 text-sm">
          <div className="p-3.5 rounded-2xl theme-soft-badge border text-xs leading-relaxed">
            Anda dapat mengganti <strong>Email Login</strong> ke <strong>email pribadi di HP</strong> (seperti Gmail/Yahoo) agar lebih mudah diingat, memperbarui nomor WhatsApp, maupun mengganti password.
          </div>

          <div>
            <label
              htmlFor="portal-acc-email"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
            >
              Email Pribadi Baru (Opsional)
            </label>
            <input
              id="portal-acc-email"
              type="email"
              autoComplete="email"
              value={accountEmail}
              onChange={(e) => setAccountEmail(e.target.value)}
              placeholder="Contoh: nama.anda@gmail.com"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="portal-acc-wa"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
            >
              Nomor WhatsApp Baru (Opsional)
            </label>
            <input
              id="portal-acc-wa"
              type="tel"
              value={accountWhatsapp}
              onChange={(e) => setAccountWhatsapp(e.target.value)}
              placeholder="Contoh: 0852-xxxx-xxxx"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-slate-800 space-y-3">
            <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
              Ubah Password (Kosongkan jika hanya mengganti email / WA)
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="portal-new-pw"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Password Baru (Min. 5 karakter)
                </label>
                <PasswordInput
                  id="portal-new-pw"
                  minLength={5}
                  maxLength={72}
                  autoComplete="new-password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="Password baru"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="portal-confirm-pw"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Ulangi Password Baru
                </label>
                <PasswordInput
                  id="portal-confirm-pw"
                  minLength={5}
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Ketik ulang password baru"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="portal-old-pw"
              className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300 mb-1"
            >
              Password Saat Ini (Wajib untuk ganti email / password) *
            </label>
            <PasswordInput
              id="portal-old-pw"
              autoComplete="current-password"
              value={oldPw}
              onChange={(e) => setOldPw(e.target.value)}
              placeholder="Masukkan password Anda saat ini"
              className="w-full px-4 py-3 rounded-xl bg-sandWarm dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-sm"
            />
          </div>

          {accountError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {accountError}
            </p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={accountBusy}
              className="px-5 py-2.5 rounded-xl theme-primary-bg text-white font-heading font-bold text-xs sm:text-sm"
            >
              {accountBusy ? "Menyimpan…" : "Simpan Perubahan Akun"}
            </button>
          </div>
        </form>
      </PortalModal>
    </div>
    </MotionConfig>
  );
}
