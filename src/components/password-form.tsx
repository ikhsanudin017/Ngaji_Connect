"use client";
import { useId, useState } from "react";
import { Button } from "./ui/button";
import { PasswordInput } from "./ui/password-input";
export function PasswordForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const oldId = useId();
  const newId = useId();
  const confirmId = useId();
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const data = new FormData(e.currentTarget);
        if (data.get("new_password") !== data.get("confirm")) {
          setError("Konfirmasi password tidak cocok");
          setBusy(false);
          return;
        }
        try {
          const r = await fetch("/api/auth/password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(data)),
          });
          const j = await r.json();
          if (!r.ok) throw new Error(j.error);
          window.location.assign("/login");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Gagal menyimpan");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="field">
        <label htmlFor={oldId}>Password saat ini</label>
        <PasswordInput
          id={oldId}
          name="old_password"
          autoComplete="current-password"
          required
        />
      </div>
      <div className="field">
        <label htmlFor={newId}>Password baru</label>
        <PasswordInput
          id={newId}
          name="new_password"
          aria-describedby="password-hint"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={72}
        />
        <small id="password-hint">
          Minimal 12 karakter. Gunakan frasa yang unik dan sulit ditebak.
        </small>
      </div>
      <div className="field">
        <label htmlFor={confirmId}>Ulangi password baru</label>
        <PasswordInput
          id={confirmId}
          name="confirm"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={72}
        />
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Menyimpan…" : "Ganti password & masuk kembali"}
      </Button>
    </form>
  );
}
