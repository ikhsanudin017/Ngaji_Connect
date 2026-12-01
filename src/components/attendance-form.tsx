"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button } from "./ui/button";
type Attendance = {
  student_id: string;
  name: string;
  status: string;
  notes: string | null;
};
export function AttendanceForm({
  sessionId,
  onSaved,
}: {
  sessionId: string;
  onSaved: () => void;
}) {
  const [rows, setRows] = useState<Attendance[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api(`/api/lessons/${sessionId}`)
      .then((j) => setRows(j.rows))
      .catch((e) => setError(e.message));
  }, [sessionId]);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await api(`/api/lessons/${sessionId}`, "POST", {
            records: rows.map(({ student_id, status, notes }) => ({
              student_id,
              status,
              notes,
            })),
          });
          onSaved();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Gagal menyimpan");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="mt-5 space-y-5">
        {rows.map((r, i) => (
          <div
            key={r.student_id}
            className="rounded-xl border border-slate-200 p-4"
          >
            <h3 className="text-base mb-3">{r.name}</h3>
            <div className="form-grid mt-0">
              <label className="field">
                <span>Status kehadiran</span>
                <select
                  value={r.status}
                  onChange={(e) =>
                    setRows((old) =>
                      old.map((row, j) =>
                        j === i ? { ...row, status: e.target.value } : row,
                      ),
                    )
                  }
                >
                  {[
                    "HADIR",
                    "TERLAMBAT",
                    "IZIN",
                    "SAKIT",
                    "ALFA",
                    "BELUM_DIABSEN",
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Catatan</span>
                <input
                  value={r.notes ?? ""}
                  maxLength={1000}
                  onChange={(e) =>
                    setRows((old) =>
                      old.map((row, j) =>
                        j === i ? { ...row, notes: e.target.value } : row,
                      ),
                    )
                  }
                />
              </label>
            </div>
          </div>
        ))}
      </div>
      {error && (
        <p className="form-error mt-5" role="alert">
          {error}
        </p>
      )}
      <div className="form-footer">
        <Button disabled={!rows.length || busy} type="submit">
          {busy ? "Menyimpan…" : "Simpan absensi"}
        </Button>
      </div>
    </form>
  );
}
