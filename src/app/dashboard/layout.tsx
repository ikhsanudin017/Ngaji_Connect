import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.mustChangePassword) redirect("/ganti-password");
  return <>{children}</>;
}
