"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { Actor } from "@/lib/domain";
import { api } from "@/lib/client";
import { PortalShell } from "./portal-shell";
import type { PortalDashboardPayload } from "./portal-helpers";
import { AdminPortal } from "./admin-portal";
import { PengajarPortal } from "./pengajar-portal";
import { SantriPortal } from "./santri-portal";

export function PortalDashboard({
  actor,
  initialData,
}: {
  actor: Actor;
  initialData: PortalDashboardPayload;
}) {
  const [data, setData] = useState<PortalDashboardPayload>(initialData);

  const refresh = useCallback(async () => {
    const next = (await api("/api/portal/dashboard")) as PortalDashboardPayload;
    setData(next);
  }, []);

  function toggleDarkModeFromChild() {
    const isDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("ngaji_connect_color_scheme", isDark ? "dark" : "light");
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event("nc-scheme-change"));
    toast.success(isDark ? "Mode Gelap aktif" : "Mode Terang aktif");
  }

  return (
    <PortalShell settings={data.settings} actor={actor}>
      {data.admin ? (
        <AdminPortal
          data={data}
          onRefresh={refresh}
          onToggleDark={toggleDarkModeFromChild}
        />
      ) : data.pengajar ? (
        <PengajarPortal data={data} onRefresh={refresh} />
      ) : data.santri ? (
        <SantriPortal data={data} onRefresh={refresh} />
      ) : (
        <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-slate-600 dark:text-slate-300">
          Profil portal tidak ditemukan. Hubungi administrator lembaga.
        </div>
      )}
    </PortalShell>
  );
}
