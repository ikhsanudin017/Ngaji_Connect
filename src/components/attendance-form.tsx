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
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api(`/api/lessons/${sessionId}`)
      .then((j) => setRows(j.rows))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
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
      <div className="attendance-roster">
        {loading && <p role="status">Memuat daftar santri…</p>}
        {!loading && !rows.length && !error && (
          <p>Belum ada santri pada pertemuan ini.</p>
        )}
        {rows.map((r, i) => (
          <div key={r.student_id} className="attendance-row">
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
        <Button disabled={loading || !rows.length || busy} type="submit">
          {busy ? "Menyimpan…" : "Simpan absensi"}
        </Button>
      </div>
    </form>
  );
}
