import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import {
  parseStudentImport,
  studentImportColumns,
} from "../../src/lib/import-students";
async function workbook(row: unknown[]) {
  const w = new ExcelJS.Workbook(),
    s = w.addWorksheet("Santri");
  s.addRow(studentImportColumns);
  s.addRow(row);
  return Buffer.from(await w.xlsx.writeBuffer());
}
const row: unknown[] = [
  "Santri uji",
  "uji.santri",
  "",
  "password-sementara-unik",
  "LAKI_LAKI",
  "Wali",
  "081234567890",
  "2026-12-01",
  "",
  "Iqra",
  100000,
];
describe("import Excel dan CSV", () => {
  it("membaca workbook tanpa menjalankan formula", async () => {
    const data = await parseStudentImport(await workbook(row), "xlsx");
    expect(data[0].username).toBe("uji.santri");
    expect(data[0].monthly_fee).toBe("100000");
  });
  it("menolak formula Excel", async () => {
    const changed = [...row];
    changed[0] = { formula: 'HYPERLINK("https://evil.example")' };
    await expect(
      parseStudentImport(await workbook(changed), "xlsx"),
    ).rejects.toThrow(/formula/);
  });
  it("menolak arsip yang bukan workbook", async () => {
    await expect(
      parseStudentImport(Buffer.from("not-a-zip"), "xlsx"),
    ).rejects.toThrow(/tidak valid/);
  });
  it("menolak ukuran dekompresi ZIP yang dipalsukan", async () => {
    const archive = await workbook(row);
    for (let offset = 0; offset < archive.length - 46; offset++) {
      if (archive.readUInt32LE(offset) !== 0x02014b50) continue;
      const name = archive
        .subarray(offset + 46, offset + 46 + archive.readUInt16LE(offset + 28))
        .toString();
      if (name === "xl/worksheets/sheet1.xml") {
        archive.writeUInt32LE(1, offset + 24);
        break;
      }
    }
    await expect(parseStudentImport(archive, "xlsx")).rejects.toThrow(
      /tidak valid/,
    );
  });
  it("memeriksa header dan ukuran CSV", async () => {
    await expect(
      parseStudentImport(Buffer.from("name,username\nSantri,abc"), "csv"),
    ).rejects.toThrow(/Kolom wajib/);
    await expect(
      parseStudentImport(Buffer.alloc(524289), "csv"),
    ).rejects.toThrow(/maksimal/);
  });
});
