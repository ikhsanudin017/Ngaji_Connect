"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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
    label: "UTAMA",
    items: [
      ["", "Beranda", LayoutDashboard],
      ["santri", "Data santri", Users],
      ["pengajar", "Pengajar", UserRound],
      ["wali", "Orang tua & wali", Heart],
    ],
  },
  {
    label: "PEMBELAJARAN",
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
    label: "ADMINISTRASI",
    items: [
      ["tagihan", "Tagihan SPP", Wallet],
      ["pembayaran", "Pembayaran", CreditCard],
      ["rekening", "Rekening", CreditCard],
      ["program", "Program belajar", BookOpen],
      ["paket", "Paket mengaji", Layers],
      ["kelas", "Kelas", School],
      ["relasi-wali", "Hubungan wali", Link2],
      ["relasi-pengajar", "Santri binaan", Link2],
      ["anggota-kelas", "Anggota kelas", Users],
      ["pengajar-kelas", "Pengajar kelas", UserRound],
      ["hari-libur", "Hari libur", CalendarOff],
    ],
  },
  {
    label: "PENGELOLAAN",
    items: [
      ["pengguna", "Pengguna & akses", Shield],
      ["template", "Template WhatsApp", MessageCircle],
      ["notifikasi", "Log notifikasi", MessageCircle],
      ["audit", "Audit aktivitas", Shield],
      ["otomatisasi", "Log otomatisasi", ClipboardCheck],
    ],
  },
] as const;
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
  const moduleKey = pathname.split("/")[2] ?? "";
  const title =
    modules[moduleKey]?.title ??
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
      <a href="#main" className="skip-link">
        Lewati ke konten
      </a>
      <button
        aria-label="Tutup navigasi"
        className={`mobile-overlay ${open ? "open" : ""}`}
        onClick={() => setOpen(false)}
      />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Brand name={organization} logo={logo} />
        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {groups.map((group) => {
            const items = group.items.filter(
              ([key]) => !key || modules[key]?.read.includes(actor.role),
            );
            return items.length ? (
              <div key={group.label}>
                <p className="nav-heading">{group.label}</p>
                {items.map(([key, label, Icon]) => (
                  <Link
                    className={`nav-link ${moduleKey === key ? "active" : ""}`}
                    key={key}
                    href={`/dashboard${key ? `/${key}` : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            ) : null;
          })}
        </nav>
        <div className="sidebar-bottom">
          {actor.role === "SUPER_ADMIN" && (
            <Link
              className={`nav-link ${moduleKey === "pengaturan" ? "active" : ""}`}
              href="/dashboard/pengaturan"
              onClick={() => setOpen(false)}
            >
              <Settings />
              Pengaturan lembaga
            </Link>
          )}
          <Link
            className={`nav-link ${moduleKey === "profil" ? "active" : ""}`}
            href="/dashboard/profil"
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
      <div className="main-shell">
        <header className="topbar">
          <Button
            className="mobile-toggle"
            variant="ghost"
            size="icon"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </Button>
          <div className="breadcrumb">
            <span>Ruang belajar</span>
            <ChevronRight size={14} />
            <b>{title}</b>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">
              <CalendarDays size={15} />
              {dateLabel(new Date())}
            </span>
            <Link href="/dashboard/profil" className="user-pill">
              <span className="avatar">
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
        <main id="main" className="dashboard-main">
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Navigasi cepat">
        {mobile.map(([key, label, Icon]) => (
          <Link
            key={key}
            href={`/dashboard${key ? `/${key}` : ""}`}
            className={moduleKey === key ? "active" : ""}
          >
            <Icon />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
