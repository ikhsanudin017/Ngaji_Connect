"use client";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useId, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "./ui/button";
import { PasswordInput } from "./ui/password-input";
const schema = z.object({
  identifier: z.string().min(3, "Masukkan username atau email"),
  password: z.string().min(1, "Masukkan password"),
  remember: z.boolean(),
});
export function AuthForm({ configured }: { configured: boolean }) {
  const [error, setError] = useState("");
  const passwordId = useId();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { remember: false },
  });
  return (
    <div className="auth-form">
      <span className="eyebrow">Portal NgajiConnect</span>
      <h2>Assalamu’alaikum.</h2>
      <p>Masuk untuk membuka jadwal dan catatan belajar Anda.</p>
      {!configured && (
        <p className="auth-help">
          Database belum terhubung. Administrator perlu mengisi konfigurasi Neon
          dan membuat akun pertama sesuai README.
        </p>
      )}
      <form
        onSubmit={handleSubmit(async (data) => {
          setError("");
          try {
            const response = await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error);
            window.location.assign(
              result.mustChangePassword ? "/ganti-password" : "/dashboard",
            );
          } catch (e) {
            setError(e instanceof Error ? e.message : "Tidak dapat masuk");
          }
        })}
      >
        <label className="field">
          <span>Username atau email</span>
          <input
            autoComplete="username"
            placeholder="Masukkan username Anda"
            {...register("identifier")}
          />
          {errors.identifier && (
            <small className="form-error">{errors.identifier.message}</small>
          )}
        </label>
        <div className="field">
          <label htmlFor={passwordId}>Password</label>
          <PasswordInput
            id={passwordId}
            autoComplete="current-password"
            placeholder="Masukkan password"
            {...register("password")}
          />
          {errors.password && (
            <small className="form-error">{errors.password.message}</small>
          )}
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="check-field">
            <input type="checkbox" {...register("remember")} />
            Ingat saya
          </label>
          <Link href="/lupa-password" className="text-sm text-cyan-700">
            Lupa password?
          </Link>
        </div>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <Button disabled={isSubmitting || !configured} type="submit">
          {isSubmitting && <LoaderCircle size={18} className="animate-spin" />}
          Masuk ke aplikasi
        </Button>
      </form>
      <div className="auth-footer">
        Belum memiliki akun? Hubungi pengelola lembaga.
        <br />
        <Link href="/">Kembali ke beranda</Link>
      </div>
    </div>
  );
}
