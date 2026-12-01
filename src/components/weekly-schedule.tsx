"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { api } from "@/lib/client";
import { jakartaDate, dateLabel, timeLabel } from "@/lib/domain";
import { Button } from "./ui/button";
type Lesson = {
  id: string;
  starts_at: string;
  ends_at: string;
  program_name: string;
  teacher_name: string;
  meeting_url: string;
  status: string;
};
function shift(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000)
    .toISOString()
    .slice(0, 10);
}
function monday(date: string) {
  return shift(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
}
export function WeeklySchedule() {
  const [week, setWeek] = useState(() => monday(jakartaDate())),
    [lessons, setLessons] = useState<Lesson[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api(
      `/api/data/jadwal?options=1&from=${shift(week, -1)}&to=${shift(week, 6)}`,
    )
      .then((data) => {
        if (live) {
          setLessons(data.rows);
          setLoading(false);
          setError(
            data.total > data.rows.length
              ? "Hasil melebihi batas tampilan. Gunakan daftar dengan filter pengajar untuk cakupan lebih kecil."
              : "",
          );
        }
      })
      .catch((e) => {
        if (live) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      live = false;
    };
  }, [week]);
  const changeWeek = (next: string) => {
    setLoading(true);
    setWeek(next);
  };
  const days = Array.from({ length: 7 }, (_, i) => shift(week, i));
  const active = lessons.filter(
    (l) => !["DIBATALKAN", "DIJADWALKAN_ULANG"].includes(l.status),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Jadwal mingguan</h1>
          <p>
            {dateLabel(week)} – {dateLabel(days[6])} · WIB
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/jadwal">Daftar & pengelolaan</Link>
        </Button>
      </div>
      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <Button
          variant="outline"
          aria-label="Minggu sebelumnya"
          onClick={() => changeWeek(shift(week, -7))}
        >
          <ChevronLeft size={16} />
        </Button>
        <label className="field">
          <span>Pilih minggu</span>
          <input
            type="date"
            value={week}
            onChange={(e) => {
              if (e.target.value) changeWeek(monday(e.target.value));
            }}
          />
        </label>
        <Button
          variant="outline"
          aria-label="Minggu berikutnya"
          onClick={() => changeWeek(shift(week, 7))}
        >
          <ChevronRight size={16} />
        </Button>
        <Button
          variant="ghost"
          onClick={() => changeWeek(monday(jakartaDate()))}
        >
          Minggu ini
        </Button>
      </div>
      {error && (
        <p className="status-error mb-4" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <div className="skeleton h-72" />
      ) : (
        <div className="weekly-calendar card">
          {days.map((day) => {
            const start = Date.parse(`${day}T00:00:00+07:00`),
              end = start + 86400000;
            const entries = active
              .filter(
                (l) =>
                  Date.parse(l.starts_at) < end &&
                  Date.parse(l.ends_at) > start,
              )
              .sort(
                (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
              );
            return (
              <section className="week-day" key={day}>
                <h2 className={day === jakartaDate() ? "week-today" : ""}>
                  {new Date(start).toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                    timeZone: "Asia/Jakarta",
                  })}
                </h2>
                <div className="week-events">
                  {entries.length ? (
                    entries.map((l) => (
                      <article className="week-event" key={l.id}>
                        <div className="font-semibold text-cyan-800 text-sm">
                          {timeLabel(l.starts_at)}–{timeLabel(l.ends_at)} WIB
                        </div>
                        <h3 className="font-semibold mt-2">{l.program_name}</h3>
                        <p className="text-sm text-slate-500 mt-1">
                          {l.teacher_name}
                        </p>
                        <p className="text-sm text-slate-500 mt-2">
                          {l.status.replaceAll("_", " ")}
                        </p>
                        {l.status === "TERJADWAL" && (
                          <a
                            href={l.meeting_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex gap-1 items-center mt-3 text-sm font-semibold text-cyan-700"
                          >
                            Gabung <ExternalLink size={12} />
                          </a>
                        )}
                      </article>
                    ))
                  ) : (
                    <p className="text-sm text-slate-600 p-4">
                      Tidak ada pertemuan
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
