"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, Printer, Search } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { fleetApi } from "@/app/carfleet/lib/fleet-api";
import type {
  MonthlyReportResponse,
  Vehicle,
} from "@/app/carfleet/types/admin-fleet";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateOnly, formatKm, formatRupiah } from "./FleetBadges";

interface ReportsTabProps {
  vehicles: Vehicle[];
}

interface ExtendedVehicle extends Vehicle {
  etollNumber?: string | null;
  etollCardNumber?: string | null;
  tollCardNumber?: string | null;
  cardNumber?: string | null;
}

interface ExtendedReportRow {
  id: string;
  code?: string;
  recordType: "TRIP" | "MAINTENANCE" | string;
  date: string;
  startAt?: string | null;
  endAt?: string | null;
  returnedAt?: string | null;
  actualReturnAt?: string | null;
  vehicleId?: string | null;
  vehicleName: string;
  plateNumber: string;
  title: string;
  destination?: string | null;
  purpose?: string | null;
  picOrDriver: string;
  picName?: string | null;
  borrowerName?: string | null;
  divisi?: string | null;
  department?: string | null;
  passengerCount?: number | null;
  totalPassengers?: number | null;
  distanceKm: number;
  startKm?: number | null;
  endKm?: number | null;
  fuelCost: number;
  endFuelBar?: number | null;
  currentFuelBar?: number | null;
  etollCost: number;
  remainingEtoll?: number | null;
  maintenanceCost: number;
  totalCost: number;
  status: string;
  returnCondition?: string | null;
  cleanliness?: string | null;
  vehicleCondition?: string | null;
}

interface FormattedExcelRow {
  no: number;
  tanggal: string;
  waktuPeminjaman: string;
  namaPeminjam: string;
  divisi: string;
  totalOrang: string;
  lokasiTujuan: string;
  keperluan: string;
  waktuPengembalian: string;
  km: string | number;
  kebersihan: string;
  kondisiMobil: string;
  isiBbm: string;
  sisaBbm: string;
  isiEtoll: string;
  sisaEtoll: string;
  vehicleName: string;
  plateNumber: string;
  vehicleId: string;
  recordType: string;
}

const TYPE_LABELS: Record<string, string> = {
  ALL: "Semua (Trip & Servis)",
  TRIP: "Perjalanan (Trip)",
  MAINTENANCE: "Maintenance / Servis",
};

const BULAN_ID = [
  "JANUARI",
  "FEBRUARI",
  "MARET",
  "APRIL",
  "MEI",
  "JUNI",
  "JULI",
  "AGUSTUS",
  "SEPTEMBER",
  "OKTOBER",
  "NOVEMBER",
  "DESEMBER",
];

const EXCEL_HEADERS = [
  "No",
  "Tanggal",
  "Waktu Peminjaman",
  "Nama Lengkap Peminjam",
  "Divisi",
  "Total Orang",
  "Lokasi Tujuan",
  "Keperluan",
  "Waktu Pengembalian",
  "KM",
  "Kebersihan",
  "Kondisi Mobil",
  "Isi BBM",
  "Sisa BBM",
  "Isi E-toll",
  "Sisa E-toll",
];

function getCurrentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthTitle(month: string): string {
  if (!month || month === "ALL") {
    return "PEMINJAMAN MOBIL SEMUA PERIODE";
  }
  const [yearStr, monthStr] = month.split("-");
  const monthIdx = Number(monthStr) - 1;
  const monthName = BULAN_ID[monthIdx] ?? monthStr;
  return `PEMINJAMAN MOBIL ${monthName} ${yearStr}`;
}

function formatVehicleSubtitle(vehicle?: ExtendedVehicle | null): string {
  if (!vehicle) return "SEMUA ARMADA OPERASIONAL";
  const tollCard =
    vehicle.etollNumber ||
    vehicle.etollCardNumber ||
    vehicle.tollCardNumber ||
    vehicle.cardNumber ||
    "";
  return `${vehicle.name.toUpperCase()} (${vehicle.plateNumber.toUpperCase()})${
    tollCard ? ` Tol: ${tollCard}` : ""
  }`;
}

function formatExcelTime(dateStr?: string | null): string {
  if (!dateStr) return "-";
  // Jika string hanya berisi tanggal tanpa jam (YYYY-MM-DD), kembalikan "-"
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatExcelDateDay(dateStr: string, monthFilter: string): string {
  if (!dateStr) return "-";
  if (monthFilter === "ALL") {
    return formatDateOnly(dateStr);
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return String(d.getDate());
}

function parseConditionFields(
  rawCondition?: string | null,
  explicitCleanliness?: string | null,
  explicitCondition?: string | null,
): { kebersihan: string; kondisiMobil: string } {
  if (explicitCleanliness || explicitCondition) {
    return {
      kebersihan: explicitCleanliness?.trim() || "-",
      kondisiMobil: explicitCondition?.trim() || "-",
    };
  }

  const text = (rawCondition ?? "").trim();
  if (!text) {
    return { kebersihan: "-", kondisiMobil: "-" };
  }

  let kebersihan = "-";
  if (/kotor|berantakan|bau|sampah/i.test(text)) {
    kebersihan = "Kotor";
  } else if (/bersih|rapi|wangi/i.test(text)) {
    kebersihan = "Bersih";
  }

  let kondisiMobil = "-";
  if (/rusak|baret|penyok|mogok|lecet|pecah|bocor|kendala/i.test(text)) {
    kondisiMobil = text;
  } else if (/baik|aman|normal|bagus|mulus|tidak ada kerusakan/i.test(text)) {
    kondisiMobil = "Baik";
  } else {
    kondisiMobil = text;
  }

  return { kebersihan, kondisiMobil };
}

/* ============================================================================
 * GENERATOR FILE EXCEL (.XLSX) MURNI TANPA DEPENDENSI EKSTERNAL
 * Menghasilkan file Office Open XML (.xlsx) asli dengan Merge Cell, Border,
 * Font Bold, Alignment, dan Lebar Kolom otomatis.
 * ========================================================================== */
interface ExcelSheetData {
  sheetName: string;
  titleRow1: string;
  titleRow2: string;
  rows: FormattedExcelRow[];
}

function escapeXml(value: string): string {
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetName(name: string, usedNames: Set<string>): string {
  const cleaned = name
    .replace(/[\\/?*[\]:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 31);
  const base = cleaned || "Laporan";
  let candidate = base;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function colIndexToLetter(index: number): string {
  let result = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function buildWorksheetXml(sheet: ExcelSheetData): string {
  const colWidths = [
    5, // A: No
    9, // B: Tanggal
    18, // C: Waktu Peminjaman
    24, // D: Nama Lengkap Peminjam
    12, // E: Divisi
    13, // F: Total Orang
    22, // G: Lokasi Tujuan
    38, // H: Keperluan
    19, // I: Waktu Pengembalian
    13, // J: KM
    13, // K: Kebersihan
    15, // L: Kondisi Mobil
    15, // M: Isi BBM
    12, // N: Sisa BBM
    15, // O: Isi E-toll
    16, // P: Sisa E-toll
  ];

  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
    )
    .join("");

  const makeStringCell = (
    colIdx: number,
    rowNum: number,
    val: string,
    styleId: number,
  ) => {
    const ref = `${colIndexToLetter(colIdx)}${rowNum}`;
    return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t>${escapeXml(val)}</t></is></c>`;
  };

  const makeNumberCell = (
    colIdx: number,
    rowNum: number,
    val: number,
    styleId: number,
  ) => {
    const ref = `${colIndexToLetter(colIdx)}${rowNum}`;
    return `<c r="${ref}" s="${styleId}"><v>${val}</v></c>`;
  };

  // Row 1: Judul Utama (A1:P1)
  const row1Cells = Array.from({ length: 16 }, (_, c) =>
    makeStringCell(c, 1, c === 0 ? sheet.titleRow1 : "", 1),
  ).join("");

  // Row 2: Subjudul Armada (A2:P2)
  const row2Cells = Array.from({ length: 16 }, (_, c) =>
    makeStringCell(c, 2, c === 0 ? sheet.titleRow2 : "", 1),
  ).join("");

  // Row 3: Header Kolom
  const row3Cells = EXCEL_HEADERS.map((h, c) =>
    makeStringCell(c, 3, h, 2),
  ).join("");

  // Baris Data (mulai dari baris 4)
  const dataRowsXml = sheet.rows
    .map((r, idx) => {
      const rowNum = idx + 4;
      const cells: string[] = [
        makeNumberCell(0, rowNum, r.no, 3), // No (center)
        /^\d+$/.test(r.tanggal)
          ? makeNumberCell(1, rowNum, Number(r.tanggal), 3)
          : makeStringCell(1, rowNum, r.tanggal, 3), // Tanggal (center)
        makeStringCell(2, rowNum, r.waktuPeminjaman, 3), // Waktu Peminjaman (center)
        makeStringCell(3, rowNum, r.namaPeminjam, 4), // Nama Lengkap Peminjam (left)
        makeStringCell(4, rowNum, r.divisi, 3), // Divisi (center)
        /^\d+$/.test(r.totalOrang)
          ? makeNumberCell(5, rowNum, Number(r.totalOrang), 3)
          : makeStringCell(5, rowNum, r.totalOrang, 3), // Total Orang (center)
        makeStringCell(6, rowNum, r.lokasiTujuan, 4), // Lokasi Tujuan (left)
        makeStringCell(7, rowNum, r.keperluan, 4), // Keperluan (left)
        makeStringCell(8, rowNum, r.waktuPengembalian, 3), // Waktu Pengembalian (center)
        typeof r.km === "number"
          ? makeNumberCell(9, rowNum, r.km, 3)
          : makeStringCell(9, rowNum, r.km, 3), // KM (center)
        makeStringCell(10, rowNum, r.kebersihan, 3), // Kebersihan (center)
        makeStringCell(11, rowNum, r.kondisiMobil, 3), // Kondisi Mobil (center)
        makeStringCell(12, rowNum, r.isiBbm, 3), // Isi BBM (center)
        makeStringCell(13, rowNum, r.sisaBbm, 3), // Sisa BBM (center)
        makeStringCell(14, rowNum, r.isiEtoll, 3), // Isi E-toll (center)
        makeStringCell(15, rowNum, r.sisaEtoll, 3), // Sisa E-toll (center)
      ];
      return `<row r="${rowNum}" ht="20" customHeight="1">${cells.join("")}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0"/>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${colsXml}</cols>
  <sheetData>
    <row r="1" ht="22" customHeight="1">${row1Cells}</row>
    <row r="2" ht="22" customHeight="1">${row2Cells}</row>
    <row r="3" ht="28" customHeight="1">${row3Cells}</row>
    ${dataRowsXml}
  </sheetData>
  <mergeCells count="2">
    <mergeCell ref="A1:P1"/>
    <mergeCell ref="A2:P2"/>
  </mergeCells>
  <pageSetup paperSize="9" orientation="landscape"/>
</worksheet>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createXlsxBlob(sheets: ExcelSheetData[]): Blob {
  const encoder = new TextEncoder();
  const usedNames = new Set<string>();
  const normalizedSheets = sheets.map((s) => ({
    ...s,
    sheetName: sanitizeSheetName(s.sheetName, usedNames),
  }));

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${normalizedSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join("\n  ")}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${normalizedSheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
      )
      .join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${normalizedSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
    )
    .join("\n  ")}
  <Relationship Id="rId${normalizedSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font>
      <sz val="10"/>
      <color rgb="FF000000"/>
      <name val="Calibri"/>
    </font>
    <font>
      <b/>
      <sz val="11"/>
      <color rgb="FF000000"/>
      <name val="Calibri"/>
    </font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FFF8FAFC"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF000000"/></left>
      <right style="thin"><color rgb="FF000000"/></right>
      <top style="thin"><color rgb="FF000000"/></top>
      <bottom style="thin"><color rgb="FF000000"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <!-- 1: Title & Subtitle Banner (Bold, Center, Border) -->
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <!-- 2: Table Header (Bold, Center, Wrap, Fill, Border) -->
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 3: Data Cell Center -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 4: Data Cell Left -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
  </cellXfs>
</styleSheet>`;

  const files: Array<{ name: string; content: Uint8Array }> = [
    { name: "[Content_Types].xml", content: encoder.encode(contentTypesXml) },
    { name: "_rels/.rels", content: encoder.encode(rootRelsXml) },
    { name: "xl/workbook.xml", content: encoder.encode(workbookXml) },
    {
      name: "xl/_rels/workbook.xml.rels",
      content: encoder.encode(workbookRelsXml),
    },
    { name: "xl/styles.xml", content: encoder.encode(stylesXml) },
    ...normalizedSheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      content: encoder.encode(buildWorksheetXml(s)),
    })),
  ];

  // Susun arsip ZIP (STORE) sesuai spesifikasi PKWARE
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = file.content;
    const checksum = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lView = new DataView(localHeader.buffer);
    lView.setUint32(0, 0x04034b50, true);
    lView.setUint16(4, 20, true);
    lView.setUint16(6, 0x0800, true);
    lView.setUint16(8, 0, true);
    lView.setUint16(10, 0, true);
    lView.setUint16(12, 0x0021, true);
    lView.setUint32(14, checksum, true);
    lView.setUint32(18, data.length, true);
    lView.setUint32(22, data.length, true);
    lView.setUint16(26, nameBytes.length, true);
    lView.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cView = new DataView(centralHeader.buffer);
    cView.setUint32(0, 0x02014b50, true);
    cView.setUint16(4, 20, true);
    cView.setUint16(6, 20, true);
    cView.setUint16(8, 0x0800, true);
    cView.setUint16(10, 0, true);
    cView.setUint16(12, 0, true);
    cView.setUint16(14, 0x0021, true);
    cView.setUint32(16, checksum, true);
    cView.setUint32(20, data.length, true);
    cView.setUint32(24, data.length, true);
    cView.setUint16(28, nameBytes.length, true);
    cView.setUint16(30, 0, true);
    cView.setUint16(32, 0, true);
    cView.setUint16(34, 0, true);
    cView.setUint16(36, 0, true);
    cView.setUint32(38, 0, true);
    cView.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralDirSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const eView = new DataView(eocd.buffer);
  eView.setUint32(0, 0x06054b50, true);
  eView.setUint16(4, 0, true);
  eView.setUint16(6, 0, true);
  eView.setUint16(8, files.length, true);
  eView.setUint16(10, files.length, true);
  eView.setUint32(12, centralDirSize, true);
  eView.setUint32(16, offset, true);
  eView.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((part) => new Uint8Array(part)),
    ...centralParts.map((part) => new Uint8Array(part)),
    new Uint8Array(eocd),
  ];

  return new Blob(blobParts, {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/* ============================================================================
 * KOMPONEN UTAMA TAB LAPORAN BULANAN
 * ========================================================================== */
export function ReportsTab({ vehicles }: ReportsTabProps) {
  const [month, setMonth] = useState<string>(getCurrentYearMonth());
  const [vehicleId, setVehicleId] = useState<string>("ALL");
  const [type, setType] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  const [report, setReport] = useState<MonthlyReportResponse | null>(null);
  const [bookingMap, setBookingMap] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [loading, setLoading] = useState(true);

  const safeVehicles = useMemo(
    () => (Array.isArray(vehicles) ? (vehicles as ExtendedVehicle[]) : []),
    [vehicles],
  );
  const selectedVehicle = safeVehicles.find((v) => v.id === vehicleId);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const apiWithOptionalBookings = fleetApi as typeof fleetApi & {
        getBookings?: (
          params?: Record<string, unknown>,
        ) => Promise<unknown>;
      };

      const [data, bookingsRes] = await Promise.all([
        fleetApi.getMonthlyReport({
          month,
          vehicleId,
          type,
          search,
        }),
        typeof apiWithOptionalBookings.getBookings === "function"
          ? apiWithOptionalBookings.getBookings().catch(() => null)
          : Promise.resolve(null),
      ]);

      if (bookingsRes) {
        const list = Array.isArray(bookingsRes)
          ? bookingsRes
          : Array.isArray((bookingsRes as { data?: unknown[] }).data)
            ? (bookingsRes as { data: unknown[] }).data
            : [];
        const map: Record<string, Record<string, unknown>> = {};
        for (const item of list) {
          if (item && typeof item === "object") {
            const rec = item as Record<string, unknown>;
            if (typeof rec.id === "string") map[rec.id] = rec;
            if (typeof rec.code === "string") map[rec.code] = rec;
          }
        }
        setBookingMap(map);
      }

      setReport(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat laporan bulanan.",
      );
    } finally {
      setLoading(false);
    }
  }, [month, vehicleId, type, search]);

  useEffect(() => {
    const timer = setTimeout(loadReport, 250);
    return () => clearTimeout(timer);
  }, [loadReport]);

  const formattedRows = useMemo<FormattedExcelRow[]>(() => {
    if (!report || !Array.isArray(report.rows)) return [];

    return report.rows.map((rawRow, index) => {
      const row = rawRow as unknown as ExtendedReportRow;
      const detail =
        row.recordType === "TRIP" ? (bookingMap[row.id] ?? {}) : {};

      const startAt =
        row.startAt ?? (detail.startAt as string | undefined) ?? row.date;
      const returnAt =
        row.actualReturnAt ??
        row.returnedAt ??
        row.endAt ??
        (detail.actualReturnAt as string | undefined) ??
        (detail.returnedAt as string | undefined) ??
        (detail.endAt as string | undefined) ??
        null;

      const namaPeminjam =
        row.picName ??
        row.borrowerName ??
        (detail.picName as string | undefined) ??
        row.picOrDriver ??
        "-";

      const divisi =
        row.divisi ??
        row.department ??
        (detail.divisi as string | undefined) ??
        "-";

      const rawPassengers =
        row.passengerCount ??
        row.totalPassengers ??
        (detail.passengerCount as number | undefined) ??
        null;

      const lokasiTujuan =
        row.destination ??
        (detail.destination as string | undefined) ??
        (row.recordType === "MAINTENANCE" ? "Maintenance / Bengkel" : row.title) ??
        "-";

      const keperluan =
        row.purpose ??
        (detail.purpose as string | undefined) ??
        row.title ??
        "-";

      const rawEndKm =
        row.endKm ?? (detail.endKm as number | undefined) ?? null;
      let kmValue: string | number = "-";
      if (rawEndKm !== null && rawEndKm !== undefined && Number(rawEndKm) > 0) {
        kmValue = Number(rawEndKm);
      } else if (row.distanceKm > 0) {
        kmValue = Number(row.distanceKm);
      } else if (row.recordType === "TRIP" && row.status === "COMPLETED") {
        kmValue = "Tidak foto";
      }

      const rawCondition =
        row.returnCondition ??
        (detail.returnCondition as string | undefined) ??
        null;
      const { kebersihan, kondisiMobil } = parseConditionFields(
        rawCondition,
        row.cleanliness,
        row.vehicleCondition,
      );

      const rawEndFuelBar =
        row.endFuelBar ??
        row.currentFuelBar ??
        (detail.endFuelBar as number | undefined) ??
        (detail.currentFuelBar as number | undefined) ??
        null;

      const rawRemainingEtoll =
        row.remainingEtoll ??
        (detail.remainingEtoll as number | undefined) ??
        null;

      const matchedVehicle = safeVehicles.find(
        (v) =>
          v.id === row.vehicleId ||
          v.plateNumber.toLowerCase() === row.plateNumber.toLowerCase(),
      );

      return {
        no: index + 1,
        tanggal: formatExcelDateDay(startAt || row.date, month),
        waktuPeminjaman: formatExcelTime(startAt),
        namaPeminjam: String(namaPeminjam || "-"),
        divisi: String(divisi || "-"),
        totalOrang:
          rawPassengers !== null && rawPassengers !== undefined
            ? String(rawPassengers)
            : "-",
        lokasiTujuan: String(lokasiTujuan || "-"),
        keperluan: String(keperluan || "-"),
        waktuPengembalian: formatExcelTime(returnAt),
        km: kmValue,
        kebersihan,
        kondisiMobil,
        isiBbm: row.fuelCost > 0 ? formatRupiah(row.fuelCost) : "-",
        sisaBbm:
          rawEndFuelBar !== null && rawEndFuelBar !== undefined
            ? `${rawEndFuelBar} Bar`
            : "-",
        isiEtoll: row.etollCost > 0 ? formatRupiah(row.etollCost) : "-",
        sisaEtoll:
          rawRemainingEtoll !== null && rawRemainingEtoll !== undefined
            ? formatRupiah(rawRemainingEtoll)
            : "-",
        vehicleName: row.vehicleName,
        plateNumber: row.plateNumber,
        vehicleId: row.vehicleId ?? matchedVehicle?.id ?? row.plateNumber,
        recordType: row.recordType,
      };
    });
  }, [report, bookingMap, month, safeVehicles]);

  const tableTitleRow1 = useMemo(() => formatMonthTitle(month), [month]);
  const tableTitleRow2 = useMemo(
    () => formatVehicleSubtitle(selectedVehicle),
    [selectedVehicle],
  );

  const handleExportExcel = () => {
    if (!report || formattedRows.length === 0) {
      toast.warning("Tidak ada baris laporan untuk diekspor.");
      return;
    }

    const sheets: ExcelSheetData[] = [];

    if (vehicleId !== "ALL" && selectedVehicle) {
      sheets.push({
        sheetName: selectedVehicle.plateNumber || selectedVehicle.name,
        titleRow1: tableTitleRow1,
        titleRow2: formatVehicleSubtitle(selectedVehicle),
        rows: formattedRows.map((r, idx) => ({ ...r, no: idx + 1 })),
      });
    } else {
      // Kelompokkan per armada sehingga setiap unit memiliki sheet dengan format header yang sama persis
      const groupedByVehicle = new Map<string, FormattedExcelRow[]>();
      for (const r of formattedRows) {
        const key = r.plateNumber || r.vehicleName || "Armada";
        const list = groupedByVehicle.get(key) ?? [];
        list.push(r);
        groupedByVehicle.set(key, list);
      }

      for (const [plate, vehicleRows] of groupedByVehicle.entries()) {
        const matchedVehicle = safeVehicles.find(
          (v) => v.plateNumber.toLowerCase() === plate.toLowerCase(),
        );
        const fallbackVehicle: ExtendedVehicle = matchedVehicle ?? {
          id: plate,
          name: vehicleRows[0]?.vehicleName || plate,
          plateNumber: plate,
          type: "MOBIL",
          capacity: 0,
          currentKm: 0,
          maxFuelBar: 8,
          currentFuelBar: 0,
          etollBalance: 0,
          activeStatus: "ACTIVE",
          activityStatus: "AVAILABLE",
        };

        sheets.push({
          sheetName: plate,
          titleRow1: tableTitleRow1,
          titleRow2: formatVehicleSubtitle(fallbackVehicle),
          rows: vehicleRows.map((r, idx) => ({ ...r, no: idx + 1 })),
        });
      }

      if (sheets.length > 1) {
        sheets.unshift({
          sheetName: "Semua Armada",
          titleRow1: tableTitleRow1,
          titleRow2: "SEMUA ARMADA OPERASIONAL",
          rows: formattedRows.map((r, idx) => ({
            ...r,
            no: idx + 1,
            keperluan: `${r.keperluan} [${r.vehicleName} - ${r.plateNumber}]`,
          })),
        });
      }
    }

    const blob = createXlsxBlob(sheets);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const plateSlug = selectedVehicle
      ? `-${selectedVehicle.plateNumber.replace(/\s+/g, "-")}`
      : "";
    a.href = url;
    a.download = `Laporan-Peminjaman-Mobil-${month || "Semua"}${plateSlug}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Laporan Excel (.xlsx) berhasil diunduh.");
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <Card className="rounded-2xl border-slate-200 shadow-xs print:hidden">
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Periode Bulan
            </label>
            <Input
              type="month"
              value={month === "ALL" ? "" : month}
              onChange={(e) => setMonth(e.target.value || "ALL")}
              className="rounded-xl text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Armada
            </label>
            <Select
              value={vehicleId}
              onValueChange={(v) => setVehicleId(v ?? "ALL")}
            >
              <SelectTrigger className="w-full rounded-xl text-xs">
                <SelectValue placeholder="Semua Armada">
                  {vehicleId === "ALL"
                    ? "Semua Armada"
                    : selectedVehicle
                      ? `${selectedVehicle.name} (${selectedVehicle.plateNumber})`
                      : "Semua Armada"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Armada</SelectItem>
                {safeVehicles.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({v.plateNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Jenis Aktivitas
            </label>
            <Select value={type} onValueChange={(v) => setType(v ?? "ALL")}>
              <SelectTrigger className="w-full rounded-xl text-xs">
                <SelectValue>
                  {TYPE_LABELS[type] ?? "Semua (Trip & Servis)"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua (Trip &amp; Servis)</SelectItem>
                <SelectItem value="TRIP">Perjalanan (Trip)</SelectItem>
                <SelectItem value="MAINTENANCE">
                  Maintenance / Servis
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Pencarian
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tujuan / perbaikan..."
                className="rounded-xl pl-8 text-xs"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <Button
              size="sm"
              onClick={handleExportExcel}
              className="flex-1 rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Export Excel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="rounded-xl border-slate-200 text-xs"
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" /> Cetak
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading || !report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* Ringkasan KPI Laporan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Jarak Tempuh</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatKm(report.summary.totalDistanceKm)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {report.summary.totalTrips} perjalanan selesai
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Biaya BBM &amp; E-Toll</p>
                <p className="mt-1 text-xl font-extrabold text-indigo-700">
                  {formatRupiah(
                    report.summary.totalFuelCost +
                      report.summary.totalEtollCost,
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  BBM {formatRupiah(report.summary.totalFuelCost)} • E-Toll{" "}
                  {formatRupiah(report.summary.totalEtollCost)}
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Biaya Maintenance</p>
                <p className="mt-1 text-xl font-extrabold text-rose-600">
                  {formatRupiah(report.summary.totalMaintenanceCost)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {report.summary.totalMaintenances} catatan servis/pajak
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Pengeluaran</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700">
                  {formatRupiah(report.summary.grandTotalCost)}
                </p>
                <p className="text-[11px] text-slate-400">Periode: {month}</p>
              </CardContent>
            </Card>
          </div>

          {/* Grafik KM & Biaya per Armada */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 print:hidden">
            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold">
                  Jarak Tempuh per Armada (KM)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byVehicle}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="plateNumber" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="totalKm"
                      name="Total KM"
                      fill="#4f46e5"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200 shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold">
                  Komposisi Biaya Operasional per Armada (Rp)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byVehicle}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="plateNumber" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(v) => formatRupiah(Number(v ?? 0))}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="fuelCost"
                      name="BBM"
                      stackId="a"
                      fill="#2563eb"
                    />
                    <Bar
                      dataKey="etollCost"
                      name="E-Toll"
                      stackId="a"
                      fill="#0ea5e9"
                    />
                    <Bar
                      dataKey="maintenanceCost"
                      name="Maintenance"
                      stackId="a"
                      fill="#e11d48"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Tabel Laporan Format Excel */}
          <Card className="overflow-hidden rounded-2xl border-slate-300 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1380px] border-collapse text-xs text-slate-900">
                <thead>
                  {/* Baris 1: Judul Utama Laporan */}
                  <tr>
                    <th
                      colSpan={16}
                      className="border border-slate-400 bg-white px-3 py-2 text-center text-sm font-extrabold tracking-wide text-slate-900 uppercase"
                    >
                      {tableTitleRow1}
                    </th>
                  </tr>
                  {/* Baris 2: Identitas Armada */}
                  <tr>
                    <th
                      colSpan={16}
                      className="border border-slate-400 bg-white px-3 py-2 text-center text-xs font-extrabold tracking-wide text-slate-900 uppercase"
                    >
                      {tableTitleRow2}
                    </th>
                  </tr>
                  {/* Baris 3: 16 Kolom Header Sesuai Template Excel */}
                  <tr className="bg-slate-50 text-center font-bold text-slate-900">
                    <th className="w-10 border border-slate-400 px-2 py-2.5">
                      No
                    </th>
                    <th className="w-16 border border-slate-400 px-2 py-2.5">
                      Tanggal
                    </th>
                    <th className="w-28 border border-slate-400 px-2 py-2.5">
                      Waktu Peminjaman
                    </th>
                    <th className="min-w-[165px] border border-slate-400 px-3 py-2.5">
                      Nama Lengkap Peminjam
                    </th>
                    <th className="w-20 border border-slate-400 px-2 py-2.5">
                      Divisi
                    </th>
                    <th className="w-20 border border-slate-400 px-2 py-2.5">
                      Total Orang
                    </th>
                    <th className="min-w-[140px] border border-slate-400 px-3 py-2.5">
                      Lokasi Tujuan
                    </th>
                    <th className="min-w-[240px] border border-slate-400 px-3 py-2.5">
                      Keperluan
                    </th>
                    <th className="w-28 border border-slate-400 px-2 py-2.5">
                      Waktu Pengembalian
                    </th>
                    <th className="w-24 border border-slate-400 px-2 py-2.5">
                      KM
                    </th>
                    <th className="w-24 border border-slate-400 px-2 py-2.5">
                      Kebersihan
                    </th>
                    <th className="w-28 border border-slate-400 px-2 py-2.5">
                      Kondisi Mobil
                    </th>
                    <th className="w-24 border border-slate-400 px-2 py-2.5">
                      Isi BBM
                    </th>
                    <th className="w-20 border border-slate-400 px-2 py-2.5">
                      Sisa BBM
                    </th>
                    <th className="w-24 border border-slate-400 px-2 py-2.5">
                      Isi E-toll
                    </th>
                    <th className="w-28 border border-slate-400 px-2 py-2.5">
                      Sisa E-toll
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {formattedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={16}
                        className="border border-slate-300 px-4 py-10 text-center text-slate-400"
                      >
                        Tidak ada data peminjaman pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    formattedRows.map((row) => (
                      <tr
                        key={`${row.recordType}-${row.no}-${row.waktuPeminjaman}`}
                        className="hover:bg-slate-50/80"
                      >
                        <td className="border border-slate-300 px-2 py-2 text-center font-medium">
                          {row.no}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.tanggal}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.waktuPeminjaman}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-left font-medium text-slate-900">
                          <div>{row.namaPeminjam}</div>
                          {vehicleId === "ALL" && (
                            <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                              {row.vehicleName} ({row.plateNumber})
                            </div>
                          )}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.divisi}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.totalOrang}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-left">
                          {row.lokasiTujuan}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-left">
                          {row.keperluan}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.waktuPengembalian}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.km}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.kebersihan}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center">
                          {row.kondisiMobil}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.isiBbm}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.sisaBbm}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.isiEtoll}
                        </td>
                        <td className="border border-slate-300 px-2 py-2 text-center whitespace-nowrap">
                          {row.sisaEtoll}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}