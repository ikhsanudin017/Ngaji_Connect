"use client";

import { useState } from "react";
import { Button } from "./ui/button";

export function ApplicationForm() {
  const [state, setState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  return (
    <form
      className="application-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setState("sending");
        setMessage("");
        const form = event.currentTarget;
        const formData = new FormData(form);
        const data = {
          ...Object.fromEntries(formData.entries()),
          consent: formData.has("consent"),
        };
        try {
          const response = await fetch("/api/applications", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(data),
          });
          const result = (await response.json()) as { error?: string };
          if (!response.ok) throw new Error(result.error || "Pendaftaran belum berhasil dikirim.");
          form.reset();
          setState("success");
          setMessage("Data sudah diterima. Admin akan meninjau pendaftaran Anda dan mengirimkan username, password sementara, serta link masuk melalui WhatsApp.");
        } catch (error) {
          setState("error");
          setMessage(error instanceof Error ? error.message : "Pendaftaran belum berhasil dikirim.");
        }
      }}
    >
      <div className="application-form-grid">
        <label>
          Nama calon santri
          <input name="name" required autoComplete="name" maxLength={160} />
        </label>
        <label>
          WhatsApp
          <input name="whatsapp" required inputMode="tel" autoComplete="tel" placeholder="08… atau +628…" />
        </label>
        <label>
          Email <span>(opsional)</span>
          <input name="email" type="email" autoComplete="email" />
        </label>
        <label>
          Program yang diminati
          <select name="program_interest" defaultValue="">
            <option value="">Pilih jika sudah tahu</option>
            <option value="IQRA">Iqra</option>
            <option value="TAHSIN">Tahsin Al-Qur’an</option>
            <option value="TAHFIDZ">Tahfidz & Murajaah</option>
          </select>
        </label>
        <label>
          Kemampuan saat ini <span>(opsional)</span>
          <input name="level" placeholder="Contoh: baru mulai membaca" maxLength={100} />
        </label>
        <label>
          Waktu belajar yang diinginkan <span>(opsional)</span>
          <input name="availability" placeholder="Contoh: malam hari, Senin–Kamis" maxLength={500} />
        </label>
        <label className="full">
          Catatan <span>(opsional)</span>
          <textarea name="notes" rows={3} placeholder="Hal yang perlu kami ketahui sebelum menghubungi Anda" maxLength={1000} />
        </label>
      </div>
      <label className="application-consent">
        <input name="consent" type="checkbox" required />
        <span>Saya setuju dihubungi pengelola terkait pendaftaran ini.</span>
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="application-honeypot" aria-hidden="true" />
      <div className="application-submit">
        <Button type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Mengirim…" : "Kirim pendaftaran"}
        </Button>
        <p className={state === "error" ? "form-error" : state === "success" ? "form-success" : ""} role={state === "idle" || state === "sending" ? undefined : "status"}>
          {message}
        </p>
      </div>
    </form>
  );
}
