"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  NotebookPen,
  ChartNoAxesCombined,
  FileCheck2,
  Wallet,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  Shield,
  MessageCircle,
  Layers,
  School,
  UserRound,
  UserPlus,
  Heart,
  Link2,
  Target,
  CalendarOff,
  ChevronRight,
  X,
} from "lucide-react";
import { type Actor, dateLabel } from "@/lib/domain";
import { modules } from "@/lib/modules";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { toast } from "sonner";
const groups = [
  {
    label: "Utama",
    items: [
      ["", "Beranda", LayoutDashboard],
      ["pendaftar", "Pendaftar santri", UserPlus],
      ["santri", "Data santri", Users],
      ["pengajar", "Pengajar", UserRound],
      ["wali", "Orang tua & wali", Heart],
    ],
  },
  {
    label: "Pembelajaran",
    items: [
      ["jadwal", "Jadwal mengaji", CalendarDays],
      ["absensi", "Kehadiran", ClipboardCheck],
      ["jurnal", "Jurnal mengaji", NotebookPen],
      ["tugas", "Target & tugas", Target],
      ["evaluasi", "Evaluasi", ChartNoAxesCombined],
      ["rapor", "Rapor digital", FileCheck2],
    ],
  },
  {
    label: "Keuangan",
    items: [
      ["tagihan", "Tagihan SPP", Wallet],
      ["pembayaran", "Pembayaran", CreditCard],
      ["rekening", "Rekening", CreditCard],
    ],
  },
  {
    label: "Program & kelas",
    items: [
      ["program", "Program belajar", BookOpen],
      ["paket", "Paket mengaji", Layers],
      ["kelas", "Kelas", School],
    ],
  },
  {
    label: "Hubungan & penugasan",
    items: [
      ["relasi-wali", "Hubungan wali", Link2],
      ["relasi-pengajar", "Santri binaan", Link2],
      ["anggota-kelas", "Anggota kelas", Users],
      ["pengajar-kelas", "Pengajar kelas", UserRound],
      ["hari-libur", "Hari libur", CalendarOff],
    ],
  },
  {
    label: "Pengelolaan",
    items: [
      ["pengguna", "Pengguna & akses", Shield],
      ["template", "Template WhatsApp", MessageCircle],
      ["notifikasi", "Log notifikasi", MessageCircle],
      ["audit", "Audit aktivitas", Shield],
      ["otomatisasi", "Log otomatisasi", ClipboardCheck],
    ],
  },
] as const;
const mobileQuery = "(max-width: 1023px)";
function subscribeViewport(callback: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
export function AppShell({
  actor,
  organization,
  logo,
  children,
}: {
  actor: Actor;
  organization: string;
  logo?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const mobileViewport = useSyncExternalStore(
    subscribeViewport,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  );
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open || !mobileViewport) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        sidebarRef.current?.querySelectorAll<HTMLElement>(
          "a[href],button:not([disabled])",
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    focusable()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const items = focusable(),
        first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      if (previous?.isConnected && previous.getClientRects().length)
        previous.focus();
    };
  }, [open, mobileViewport]);
  const moduleKey = pathname.split("/")[2] ?? "";
  const title =
    pathname === "/dashboard/jadwal/mingguan"
      ? "Jadwal mingguan"
      : modules[moduleKey]?.title ??
    (moduleKey === "pengaturan"
      ? "Pengaturan lembaga"
      : moduleKey === "profil"
        ? "Profil saya"
        : "Beranda");
  const roleLabel = {
    SUPER_ADMIN: "Administrator",
    PENGAJAR: "Pengajar",
    SANTRI: "Santri",
    ORANG_TUA: "Orang tua",
    BENDAHARA: "Bendahara",
  }[actor.role];
  const mobile =
    actor.role === "BENDAHARA"
      ? ([
          ["", "Beranda", LayoutDashboard],
          ["tagihan", "Tagihan", Wallet],
          ["pembayaran", "Pembayaran", CreditCard],
          ["profil", "Profil", UserRound],
        ] as const)
      : ([
          ["", "Beranda", LayoutDashboard],
          ["jadwal", "Jadwal", CalendarDays],
          ["jurnal", "Mengaji", BookOpen],
          ["profil", "Profil", UserRound],
        ] as const);
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link" inert={mobileViewport && open}>
        Lewati ke konten
      </a>
      <button
        aria-label="Tutup navigasi"
        tabIndex={-1}
        className={`mobile-overlay ${open ? "open" : ""}`}
        onClick={() => setOpen(false)}
      />
      <aside
        id="main-navigation"
        ref={sidebarRef}
        className={`sidebar ${open ? "open" : ""}`}
        inert={mobileViewport && !open}
        role={mobileViewport && open ? "dialog" : undefined}
        aria-modal={mobileViewport && open ? true : undefined}
        aria-label="Menu aplikasi"
      >
        <div className="sidebar-brand">
          <Brand name={organization} logo={logo} />
          <Button
            className="drawer-close"
            variant="ghost"
            size="icon"
            aria-label="Tutup menu"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </Button>
        </div>
        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {groups.map((group) => {
            const items = group.items.filter(
              ([key]) => !key || modules[key]?.read.includes(actor.role),
            );
            if (!items.length) return null;
            const links = items.map(([key, label, Icon]) => (
                  <Link
                    className={`nav-link ${moduleKey === key ? "active" : ""}`}
                    key={key}
                    href={`/dashboard${key ? `/${key}` : ""}`}
                    aria-current={moduleKey === key ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </Link>
                ));
            const advanced = ["Hubungan & penugasan", "Pengelolaan"].includes(group.label);
            return advanced ? (
              <details className="nav-advanced" key={group.label} open={items.some(([key]) => moduleKey === key) || undefined}>
                <summary className="nav-heading">{group.label}</summary>
                {links}
              </details>
            ) : <div key={group.label}><p className="nav-heading">{group.label}</p>{links}</div>;
          })}
        </nav>
        <div className="sidebar-bottom">
          {actor.role === "SUPER_ADMIN" && (
            <Link
              className={`nav-link ${moduleKey === "pengaturan" ? "active" : ""}`}
              href="/dashboard/pengaturan"
              aria-current={moduleKey === "pengaturan" ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Settings />
              Pengaturan lembaga
            </Link>
          )}
          <Link
            className={`nav-link ${moduleKey === "profil" ? "active" : ""}`}
            href="/dashboard/profil"
            aria-current={moduleKey === "profil" ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            <UserRound />
            Profil saya
          </Link>
          <button
            className="nav-link w-full"
            onClick={async () => {
              try {
                const r = await fetch("/api/auth/logout", { method: "POST" });
                if (!r.ok) throw new Error();
                window.location.assign("/login");
              } catch {
                toast.error("Tidak dapat keluar. Coba kembali.");
              }
            }}
          >
            <LogOut />
            Keluar
          </button>
        </div>
      </aside>
      <div className="main-shell" inert={mobileViewport && open}>
        <header className="topbar">
          <Button
            className="mobile-toggle"
            variant="ghost"
            size="icon"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="main-navigation"
          >
            {open ? <X /> : <Menu />}
          </Button>
          <div className="breadcrumb">
            <span>{roleLabel}</span>
            <ChevronRight size={14} />
            <b>{title}</b>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">
              <CalendarDays size={15} />
              {dateLabel(new Date())}
            </span>
            <Link
              href="/dashboard/profil"
              className="user-pill"
              aria-label={`Profil saya: ${actor.name}`}
            >
              <span className="avatar" aria-hidden="true">
                {actor.name
                  .split(" ")
                  .slice(0, 2)
                  .map((x) => x[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span>
                <b>{actor.name}</b>
                <small>{roleLabel}</small>
              </span>
            </Link>
          </div>
        </header>
        <main id="main" className="dashboard-main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <nav
        className="bottom-nav"
        aria-label="Navigasi cepat"
        inert={mobileViewport && open}
      >
        {mobile.map(([key, label, Icon]) => (
          <Link
            key={key}
            href={`/dashboard${key ? `/${key}` : ""}`}
            className={moduleKey === key ? "active" : ""}
            aria-current={moduleKey === key ? "page" : undefined}
          >
            <Icon />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
