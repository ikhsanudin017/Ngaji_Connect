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
    [error, setError] = useState(""),
    [failed, setFailed] = useState(false),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    api(
      `/api/data/jadwal?options=1&from=${shift(week, -1)}&to=${shift(week, 6)}`,
    )
      .then((data) => {
        if (live) {
          setLessons(data.rows);
          setFailed(false);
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
          setLessons([]);
          setFailed(true);
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      live = false;
    };
  }, [week, revision]);
  const startLoading = () => {
    setLoading(true);
    setError("");
    setFailed(false);
  };
  const changeWeek = (next: string) => {
    if (next === week) return;
    startLoading();
    setWeek(next);
  };
  const retry = () => {
    startLoading();
    setRevision((value) => value + 1);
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
      <div className="week-toolbar" role="group" aria-label="Navigasi minggu">
        <div className="week-toolbar-date">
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
        </div>
        <div className="week-toolbar-actions">
        <Button
          variant="outline"
          aria-label="Minggu sebelumnya"
          onClick={() => changeWeek(shift(week, -7))}
        >
          <ChevronLeft size={16} />
        </Button>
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
          disabled={week === monday(jakartaDate())}
        >
          Minggu ini
        </Button>
        </div>
      </div>
      {error && (
        <div className="status-error mb-4" role="alert">
          <p>{error}</p>
          {failed && <Button variant="outline" onClick={retry}>Coba lagi</Button>}
        </div>
      )}
      {loading ? (
        <div role="status" aria-label="Memuat jadwal mingguan">
          <div className="skeleton large" aria-hidden="true" />
        </div>
      ) : failed ? null : (
        <div className="weekly-calendar card" aria-label="Agenda mingguan">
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
            const today = day === jakartaDate();
            return (
              <section className="week-day" key={day}>
                <h2 className={today ? "week-today" : ""}>
                  <span>
                  {new Date(start).toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                    timeZone: "Asia/Jakarta",
                  })}
                  </span>
                  {today && <small>Hari ini</small>}
                </h2>
                <div className="week-events">
                  {entries.length ? (
                    entries.map((l) => (
                      <article className={`week-event ${l.status === "TERJADWAL" ? "week-event-upcoming" : ""}`} key={l.id}>
                        <div className="week-event-time">
                          {timeLabel(l.starts_at)}–{timeLabel(l.ends_at)} WIB
                        </div>
                        <h3 className="week-event-title">{l.program_name}</h3>
                        <p className="week-event-teacher">
                          {l.teacher_name}
                        </p>
                        <p className="week-event-status">
                          {l.status.replaceAll("_", " ")}
                        </p>
                        {l.status === "TERJADWAL" && (
                          <a
                            href={l.meeting_url}
                            target="_blank"
                            rel="noreferrer"
                            className="week-event-join"
                          >
                            Gabung <ExternalLink size={12} />
                          </a>
                        )}
                      </article>
                    ))
                  ) : (
                    <p className="week-empty">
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
