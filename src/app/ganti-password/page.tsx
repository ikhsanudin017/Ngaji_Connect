import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { PasswordForm } from "@/components/password-form";
export default async function ChangePassword() {
  if (!(await getActor())) redirect("/login");
  return (
    <main className="setup-page">
      <Brand />
      <h1>Amankan akun Anda</h1>
      <p>
        Ganti password sementara sebelum melanjutkan. Semua sesi akan diakhiri
        setelah perubahan.
      </p>
      <div className="profile-card">
        <PasswordForm />
      </div>
    </main>
  );
}
