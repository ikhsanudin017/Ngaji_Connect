import { redirect } from "next/navigation";
import Link from "next/link";
import { getActor } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { AuthForm } from "@/components/auth-form";
export const dynamic = "force-dynamic";
export default async function Login() {
  if (process.env.DATABASE_URL && (await getActor())) redirect("/dashboard");
  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link href="/">
          <Brand />
        </Link>
        <div>
          <h1>
            Langkah kecil hari ini.
            <br />
            <em>
              Kebaikan untuk
              <br />
              masa depan.
            </em>
          </h1>
          <p>
            Ruang belajar yang menghubungkan santri, pengajar, dan keluarga
            dalam perjalanan bersama Al-Qur’an.
          </p>
        </div>
        <small>Belajar dengan hati. Bertumbuh setiap hari.</small>
      </section>
      <section className="auth-form-side">
        <AuthForm
          configured={Boolean(
            process.env.DATABASE_URL && process.env.AUTH_SECRET,
          )}
        />
      </section>
    </main>
  );
}
