import { requireActor } from "@/lib/auth";
import { WeeklySchedule } from "@/components/weekly-schedule";
export default async function Page() {
  await requireActor(["SUPER_ADMIN", "PENGAJAR", "SANTRI", "ORANG_TUA"]);
  return <WeeklySchedule />;
}
