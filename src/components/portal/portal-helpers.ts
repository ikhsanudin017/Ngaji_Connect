"use client";

import { toast } from "sonner";
import type {
  PortalBsiInfo,
  PortalOrgSettings,
  PortalProgram,
  SessionEvaluationItem,
  UiGender,
} from "@/lib/portal";

export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 800,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const type = file.type === "image/png" && maxWidth <= 360 ? "image/png" : "image/jpeg";
        resolve(canvas.toDataURL(type, quality));
      };
      img.onerror = () => reject(new Error("Gagal membaca gambar"));
      img.src = String(evt.target?.result ?? "");
    };
    reader.onerror = () => reject(new Error("Gagal membuka file"));
    reader.readAsDataURL(file);
  });
}

export async function copyTextWithToast(text: string, message = "Teks berhasil disalin!") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      toast.success(message);
    } catch {
      toast.error("Gagal menyalin otomatis. Silakan salin manual.");
    }
  }
}

export type AutoEvalSummary = {
  hasSessions: boolean;
  totalSesi: number;
  totalHadir: number;
  rataIndikator: [number, number, number];
  skorAkhir: number;
  predikat: { label: string; badgeClass: string };
  materiTerakhir: string;
  catatanTerakhir: string;
  pemetaanAwal: { capaianAwal: string; skorAwal: number } | null;
  indikatorLabels: string[];
};

export type AdminStudentRow = {
  id: string;
  userId: string;
  studentCode: string;
  name: string;
  username: string;
  email: string;
  currentPassword: string | null;
  gender: UiGender;
  guardianName: string;
  whatsapp: string;
  ageCategory: string;
  learningMode: string;
  onlinePlatform: string;
  learningLink: string;
  schedulePreference: string;
  domicile: string;
  programId: string;
  programName: string;
  monthlyFee: number;
  teacherId: string;
  initialAchievement: string;
  initialScore: number | null;
  autoEval: AutoEvalSummary;
};

export type AdminTeacherRow = {
  id: string;
  userId: string;
  teacherCode: string;
  name: string;
  username: string;
  email: string;
  currentPassword: string | null;
  gender: UiGender;
  whatsapp: string;
  domicile: string;
  registrationSource: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  binaanCount: number;
  binaanNames: string[];
  salary: {
    status: string;
    statusLabel: string;
    paidDate: string;
    bonusAmount: number;
    ratePerStudent: number;
    baseSalary: number;
    totalSalary: number;
    adminNote: string;
    proofFileName: string;
    proofDataUrl: string;
    proofUploadedAt: string;
  };
};

export type PortalInvoiceRow = {
  id: string;
  number: string;
  studentId?: string;
  studentName?: string;
  studentGender?: UiGender;
  studentWhatsapp?: string;
  guardianName?: string;
  programName?: string;
  learningMode?: string;
  period: string;
  periodLabel: string;
  amount: number;
  status: string;
  uiStatus: string;
  statusLabel: string;
  bankName?: string;
  senderName: string;
  proofFileName: string;
  proofDataUrl: string;
  proofUploadedAt: string;
  paymentNote: string;
  adminNote: string;
  lastReminderSentAt?: string;
};

export type PortalDashboardPayload = {
  role: "SUPER_ADMIN" | "BENDAHARA" | "PENGAJAR" | "SANTRI" | "ORANG_TUA";
  actorName: string;
  currentPeriod: string;
  currentPeriodLabel: string;
  configured: boolean;
  settings: PortalOrgSettings;
  bsi: PortalBsiInfo;
  programs: PortalProgram[];
  admin?: {
    canEditSettings: boolean;
    students: AdminStudentRow[];
    teachers: AdminTeacherRow[];
    invoices: PortalInvoiceRow[];
    invites: {
      id: string;
      inviteCode: string;
      label: string;
      genderTarget: UiGender;
    }[];
    reminderLogs: {
      id: string;
      date: string;
      kind: string;
      target: string;
      summary: string;
    }[];
  };
  pengajar?: {
    id: string;
    teacherCode: string;
    name: string;
    username: string;
    email: string;
    gender: UiGender;
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
    waGroupPengajar: string;
    waGroupSantri: string;
    salary: {
      status: string;
      statusLabel: string;
      paidDate: string;
      ratePerStudent: number;
      binaanCount: number;
      bonusAmount: number;
      totalSalary: number;
      adminNote: string;
      proofFileName: string;
      proofDataUrl: string;
      proofUploadedAt: string;
    };
    students: {
      id: string;
      name: string;
      gender: UiGender;
      learningMode: string;
      onlinePlatform: string;
      learningLink: string;
      schedulePreference: string;
      domicile: string;
      programId: string;
      programName: string;
      indicators: string[];
      initialAchievement: string;
      initialScore: number | null;
      autoEval: AutoEvalSummary;
    }[];
    evaluations: SessionEvaluationItem[];
  };
  santri?: {
    id: string;
    studentCode: string;
    name: string;
    username: string;
    email: string;
    gender: UiGender;
    guardianName: string;
    programId: string;
    programName: string;
    learningMode: string;
    onlinePlatform: string;
    learningLink: string;
    schedulePreference: string;
    teacherName: string;
    waGroupUrl: string;
    autoEval: AutoEvalSummary;
    evaluations: SessionEvaluationItem[];
    invoices: PortalInvoiceRow[];
  };
};
