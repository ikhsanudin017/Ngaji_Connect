"use client";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import { Button } from "./ui/button";
export function ConsentForm({
  phone,
  granted,
}: {
  phone: string;
  granted: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const f = new FormData(e.currentTarget);
        try {
          await api("/api/actions/consent", "POST", {
            phone: f.get("phone"),
            granted: f.get("granted") === "on",
          });
          toast.success("Preferensi notifikasi disimpan");
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Gagal menyimpan");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="field">
        <span>Nomor WhatsApp Anda</span>
        <input
          name="phone"
          type="tel"
          defaultValue={phone}
          placeholder="+6281234567890"
          required
        />
      </label>
      <label className="check-field">
        <input type="checkbox" name="granted" defaultChecked={granted} />
        <span>
          Saya setuju menerima pengingat belajar, tagihan, dan informasi rapor
          melalui WhatsApp pada nomor ini.
        </span>
      </label>
      <p className="text-sm text-slate-500">
        Anda dapat mencabut persetujuan kapan saja dengan menghapus centang dan
        menyimpan kembali.
      </p>
      <Button type="submit" disabled={busy}>
        {busy ? "Menyimpan…" : "Simpan preferensi"}
      </Button>
    </form>
  );
}
