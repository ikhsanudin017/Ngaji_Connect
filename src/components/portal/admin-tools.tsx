"use client";

import { useState } from "react";
import { money } from "@/lib/domain";
import type { PortalBankInfo, PortalProgram } from "@/lib/portal";
import type { AdminStudentRow, PortalDashboardPayload } from "./portal-helpers";
import { PortalModal } from "./portal-modal";

type Action = (payload: Record<string, unknown>, message?: string) => Promise<unknown>;
type ToolsProps = { data: PortalDashboardPayload; onAction: Action };
const emptyBank = { bankName: "", bankCode: "", accountNumber: "", accountHolder: "", isPrimary: false };

export function AdminFinanceOverview({ data, onAction }: ToolsProps) {
  const [bank, setBank] = useState<PortalBankInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const recap = data.admin!.financeRecap;
  return <section className="admin-section" aria-labelledby="finance-recap-title">
    <h2 id="finance-recap-title">Rekap keuangan</h2>
    <p className="text-sm text-slate-500 mb-4">Seluruh periode yang tercatat</p>
    <dl className="admin-summary">
      <div><dt>Pemasukan</dt><dd>{money(recap.overall.totalIncome)}</dd></div>
      <div><dt>Pengeluaran gaji</dt><dd>{money(recap.overall.totalPayrollExpense)}</dd></div>
      <div><dt>Saldo bersih</dt><dd>{money(recap.overall.netCashflow)}</dd></div>
    </dl>
    <div className="overflow-x-auto my-5"><table className="admin-ledger"><caption className="sr-only">Rekap pemasukan dan gaji setiap bulan</caption><thead><tr><th>Periode</th><th className="text-right">Pemasukan</th><th className="text-right">Gaji</th><th className="text-right">Saldo bersih</th></tr></thead><tbody>{recap.periods.map(r=><tr key={r.period}><th scope="row">{r.periodLabel}</th><td>{money(r.totalIncome)}</td><td>{money(r.totalPayrollExpense)}</td><td>{money(r.netCashflow)}</td></tr>)}{!recap.periods.length && <tr><td colSpan={4}>Belum ada transaksi.</td></tr>}</tbody></table></div>
    <div className="flex items-center justify-between gap-3 border-t pt-5"><h3 className="font-heading font-bold">Rekening pembayaran</h3><button className="admin-button" onClick={()=>setBank({...emptyBank})}>+ Rekening</button></div>
    <ul className="divide-y">{data.banks.map(b=><li key={b.id ?? b.accountNumber} className="py-4 flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold text-sm">{b.bankName} {b.isPrimary && <span className="text-xs theme-primary-text">· Utama</span>}</p><p className="font-mono text-sm mt-1 break-all">{b.accountNumber}</p><p className="text-xs text-slate-500 mt-1">{b.accountHolder}</p></div><div className="flex gap-2"><button className="admin-button" onClick={()=>setBank({...b})}>Edit</button><button className="admin-button text-rose-700 dark:text-rose-300" disabled={busy || data.banks.length < 2 || !b.id} onClick={async()=>{if(!confirm(`Hapus rekening ${b.bankName} ${b.accountNumber}?`))return;setBusy(true);try{await onAction({action:"delete-bank",id:b.id},"Rekening dihapus.");}catch{}finally{setBusy(false);}}}>Hapus</button></div></li>)}</ul>
    <PortalModal open={!!bank} onOpenChange={open=>{if(!open)setBank(null);}} title={bank?.id ? "Edit rekening" : "Tambah rekening"}>
      {bank && <form className="admin-form" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await onAction({action:"save-bank",...bank},"Rekening disimpan.");setBank(null);}catch{}finally{setBusy(false);}}}>
        <label>Nama bank<input required minLength={2} maxLength={100} value={bank.bankName} onChange={e=>setBank({...bank,bankName:e.target.value})}/></label>
        <label>Kode bank<input required maxLength={16} value={bank.bankCode} onChange={e=>setBank({...bank,bankCode:e.target.value})}/></label>
        <label>Nomor rekening<input required inputMode="numeric" minLength={4} maxLength={50} value={bank.accountNumber} onChange={e=>setBank({...bank,accountNumber:e.target.value})}/></label>
        <label>Atas nama<input required minLength={2} maxLength={160} value={bank.accountHolder} onChange={e=>setBank({...bank,accountHolder:e.target.value})}/></label>
        <label className="admin-checkbox"><input type="checkbox" checked={!!bank.isPrimary} onChange={e=>setBank({...bank,isPrimary:e.target.checked})}/>Rekening utama</label>
        <button disabled={busy} className="admin-button theme-primary-bg text-white">{busy ? "Menyimpan…" : "Simpan rekening"}</button>
      </form>}
    </PortalModal>
  </section>;
}

export function AdminFeeModal({ student, onClose, onAction }: { student: AdminStudentRow | null; onClose:()=>void; onAction:Action }) {
  const [enabled,setEnabled]=useState(student?.customFeeEnabled ?? false);
  const [amount,setAmount]=useState(student?.monthlyFee ?? 0);
  const [note,setNote]=useState(student?.adminFeeNote ?? "");
  const [sync,setSync]=useState(true);
  const [busy,setBusy]=useState(false);
  return <PortalModal open={!!student} onOpenChange={open=>{if(!open)onClose();}} title="Iuran khusus · Admin">
    {student && <form className="admin-form" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await onAction({action:"save-student-fee",studentId:student.id,monthlyFee:amount,customFeeEnabled:enabled,adminFeeNote:note,syncCurrentInvoice:sync},"Iuran santri disimpan.");onClose();}catch{}finally{setBusy(false);}}}>
      <p className="text-sm"><strong>{student.name}</strong><br/>Tarif program: {money(student.programDefaultFee)}</p>
      <label className="admin-checkbox"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Gunakan tarif khusus</label>
      <label>Iuran bulanan (Rp)<input type="number" min={0} required disabled={!enabled} value={amount} onChange={e=>setAmount(Number(e.target.value))}/></label>
      <label>Catatan internal admin<textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <label className="admin-checkbox"><input type="checkbox" checked={sync} onChange={e=>setSync(e.target.checked)}/>Perbarui tagihan bulan ini yang belum dibayar</label>
      <button disabled={busy} className="admin-button theme-primary-bg text-white">{busy ? "Menyimpan…" : "Simpan iuran"}</button>
    </form>}
  </PortalModal>;
}

export function AdminScheduleReminders({data,onAction}:ToolsProps) {
  const [busy,setBusy]=useState(false);
  return <section className="admin-section mb-5"><div className="flex flex-wrap justify-between items-center gap-3"><h2>Jadwal hari ini</h2><button className="admin-button" disabled={busy || !data.admin!.todaySchedules.length} onClick={async()=>{setBusy(true);try{await onAction({action:"send-schedule-reminders"},"Pengingat jadwal diproses.");}catch{}finally{setBusy(false);}}}>{busy ? "Memproses…" : "Kirim pengingat jadwal"}</button></div><ul className="divide-y mt-3">{data.admin!.todaySchedules.map((s,i)=><li key={`${s.studentId}-${i}`} className="py-3"><p className="font-semibold text-sm">{s.timeLabel} · {s.studentName}</p><p className="text-xs text-slate-500 mt-1">{s.teacherName} · {s.programName} · {s.learningMode}</p><div className="flex gap-2 mt-2">{s.studentWaUrl && <a className="admin-button" href={s.studentWaUrl} target="_blank" rel="noreferrer">WA santri</a>}{s.teacherWaUrl && <a className="admin-button" href={s.teacherWaUrl} target="_blank" rel="noreferrer">WA pengajar</a>}</div></li>)}</ul>{!data.admin!.todaySchedules.length && <p className="text-sm text-slate-500 py-4">Tidak ada jadwal hari ini.</p>}</section>;
}

export function AdminPayrollHistory({data,period}:{data:PortalDashboardPayload;period:string}) {
  const [all,setAll]=useState(false);
  const [proof,setProof]=useState<string | null>(null);
  const rows=data.admin!.payrollHistory.filter(p=>all || p.period===period);
  return <section className="admin-section"><div className="flex flex-wrap justify-between gap-3"><h2>Riwayat penggajian</h2><label className="admin-checkbox text-sm"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>Semua periode</label></div><div className="overflow-x-auto mt-4"><table className="admin-ledger"><thead><tr><th>Pengajar / periode</th><th>Status</th><th>Total</th><th>Bukti</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><th scope="row">{r.teacherName}<span className="block text-xs font-normal text-slate-500">{r.periodLabel}</span></th><td>{r.statusLabel}</td><td>{money(r.totalSalary)}</td><td>{r.proofDataUrl ? <button className="admin-button" onClick={()=>setProof(r.proofDataUrl)}>Lihat</button> : "—"}</td></tr>)}{!rows.length && <tr><td colSpan={4}>Belum ada penggajian pada periode ini.</td></tr>}</tbody></table></div><PortalModal open={!!proof} onOpenChange={()=>setProof(null)} title="Bukti transfer gaji">{proof && <img src={proof} alt="Bukti transfer gaji" className="w-full max-h-[65vh] object-contain"/>}</PortalModal></section>;
}

export function AdminProgramTools({programs,onAction}:{programs:PortalProgram[];onAction:Action}) {
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [name,setName]=useState("");
  const [fee,setFee]=useState(0);
  const [description,setDescription]=useState("");
  const [methods,setMethods]=useState(["Online","Offline"]);
  const [indicators,setIndicators]=useState(["Ketepatan Bacaan","Kelancaran & Adab","Capaian Target"]);
  return <section className="admin-section"><div className="flex flex-wrap items-center justify-between gap-3"><h2>Kelola program</h2><button className="admin-button" onClick={()=>setOpen(true)}>+ Program</button></div><ul className="divide-y mt-3">{programs.map(p=><li key={p.id} className="py-3 flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">{p.name}</p><p className="text-xs text-slate-500">{p.learningMethods.join(" · ")}</p></div><button className="admin-button text-rose-700 dark:text-rose-300" disabled={busy || programs.length<2} onClick={async()=>{if(!confirm(`Arsipkan program ${p.name}? Data pembelajaran tetap disimpan.`))return;setBusy(true);try{await onAction({action:"delete-program",id:p.id},"Program diarsipkan.");}catch{}finally{setBusy(false);}}}>Arsipkan</button></li>)}</ul>
    <PortalModal open={open} onOpenChange={setOpen} title="Tambah program"><form className="admin-form" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await onAction({action:"create-program",name,monthlyFee:fee,description,learningMethods:methods,indicators},"Program ditambahkan.");setOpen(false);setName("");setDescription("");}catch{}finally{setBusy(false);}}}>
      <label>Nama program<input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label>Iuran per bulan (Rp)<input type="number" min={0} required value={fee} onChange={e=>setFee(Number(e.target.value))}/></label><label>Deskripsi<textarea required minLength={2} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <fieldset><legend className="text-xs font-semibold mb-2">Metode belajar</legend><div className="flex gap-4">{["Online","Offline"].map(m=><label key={m} className="admin-checkbox"><input type="checkbox" checked={methods.includes(m)} onChange={e=>setMethods(e.target.checked ? [...methods,m] : methods.filter(v=>v!==m))}/>{m}</label>)}</div></fieldset>
      {indicators.map((v,i)=><label key={i}>Indikator {i+1}<input required maxLength={120} value={v} onChange={e=>setIndicators(indicators.map((item,n)=>n===i?e.target.value:item))}/></label>)}
      <button disabled={busy || !methods.length} className="admin-button theme-primary-bg text-white">{busy ? "Menyimpan…" : "Tambah program"}</button>
    </form></PortalModal>
  </section>;
}
