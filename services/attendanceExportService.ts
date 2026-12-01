// services/attendanceExportService.ts
// Layanan Ekspor Dokumen Absensi Santri & Absensi Guru (PDF, Word .doc, Excel .xls SpreadsheetML)
// SITA — Pondok Pesantren Darul Abror IBS

import { jsPDF } from 'jspdf';
import { Attendance, AttendanceOpenRequest, Student, TahfidzRecord, User } from '../types';
import { sanitizeFormulaInjection } from './finalRecapExportService';

const cleanSubId = (id: any): string => (id ? id.toString().split(' | ')[0].trim() : '');

function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escXml(val: unknown): string {
  const safe = sanitizeFormulaInjection(val ?? '');
  return String(safe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSlug(raw: string): string {
  return (
    String(raw || 'data')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 60) || 'data'
  );
}

function triggerBlobDownload(content: string | Blob, filename: string, mimeType?: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 250);
}

function formatStatusLabel(status?: Attendance['status'] | null): string {
  switch (status) {
    case 'present':
      return 'Hadir';
    case 'sick':
      return 'Sakit';
    case 'permission':
      return 'Izin';
    case 'alpha':
      return 'Alpha';
    default:
      return 'Belum Absen';
  }
}

function formatTodayIndo(): string {
  return new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function buildWordShell(title: string, bodyHtml: string): string {
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(title)}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 {
      size: 595.3pt 841.9pt;
      mso-page-orientation: portrait;
      margin: 36pt 36pt 36pt 36pt;
    }
    div.Section1 { page: Section1; width: 523pt; margin: 0 auto; }
    body { font-family: Calibri, Arial, sans-serif; font-size: 9.5pt; color: #0F172A; margin: 0; padding: 0; }
    p { margin: 0; padding: 0; }
    .kop-wrap { border-bottom: 2.5pt double #0F172A; padding-bottom: 8pt; margin-bottom: 12pt; text-align: center; }
    .kop-title { font-family: Georgia, 'Times New Roman', serif; font-size: 14pt; font-weight: bold; color: #064E3B; letter-spacing: 0.5pt; text-transform: uppercase; }
    .kop-sub { font-size: 10pt; font-weight: bold; color: #0F172A; margin-top: 2pt; }
    .kop-addr { font-size: 8pt; color: #475569; margin-top: 2pt; }
    .doc-title { font-size: 11.5pt; font-weight: bold; text-decoration: underline; text-transform: uppercase; text-align: center; color: #0F172A; }
    .doc-meta { font-size: 9pt; color: #334155; text-align: center; margin-top: 3pt; margin-bottom: 10pt; }
    table.data-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-top: 6pt; }
    table.data-table th { background-color: #ECFDF5; color: #064E3B; border: 0.75pt solid #334155; padding: 5pt 4pt; font-weight: bold; text-align: center; }
    table.data-table td { border: 0.5pt solid #64748B; padding: 4pt 5pt; vertical-align: middle; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .font-bold { font-weight: bold; }
    .section-subtitle { font-size: 10pt; font-weight: bold; color: #0F172A; margin-top: 14pt; margin-bottom: 4pt; }
    .note-text { font-size: 8pt; color: #475569; font-style: italic; margin-top: 6pt; }
    table.sig-table { width: 100%; border-collapse: collapse; margin-top: 24pt; font-size: 9pt; }
    table.sig-table td { border: none; text-align: center; vertical-align: top; padding: 2pt 8pt; }
  </style>
</head>
<body>
  <div class="Section1">
    <div class="kop-wrap">
      <p class="kop-title">PONPES DARUL ABROR IBS</p>
      <p class="kop-sub">Lajnah Tahfidz Al-Qur'an</p>
      <p class="kop-addr">Jl. Raya Samarang No.216, Mekarwangi, Kec. Tarogong Kaler, Kabupaten Garut, Jawa Barat 44151</p>
    </div>
    ${bodyHtml}
  </div>
</body>
</html>`;
}

function buildSpreadsheetWorkbook(worksheetsXml: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Calibri" ss:Size="13" ss:Bold="1" ss:Color="#064E3B"/>
  </Style>
  <Style ss:ID="Subtitle">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Meta">
   <Font ss:FontName="Calibri" ss:Size="9.5" ss:Italic="1" ss:Color="#334155"/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#047857" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="CellBorder">
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="CenterBorder">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="SummaryRow">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#064E3B"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#064E3B"/>
   <Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 ${worksheetsXml}
</Workbook>`;
}

// ============================================================================
// 1. EKSPOR LAPORAN ABSENSI GURU (BERKALA / BULANAN / HARIAN)
// ============================================================================
export interface TeacherAttendanceExportRow {
  id: string;
  name: string;
  phone: string;
  present: number;
  sick: number;
  permission: number;
  alpha: number;
  lateCount: number;
  percentage: number | null;
  dailyStatus?: string;
  approvalStatus?: string;
  lateReason?: string;
}

export interface LateDetailExportRow {
  teacherName: string;
  date: string;
  session: string;
  typeLabel: string;
  lateReason: string;
}

export interface DailyAttendanceLogRow {
  date: string;
  session: string;
  nisOrPhone: string;
  name: string;
  classOrRole: string;
  halaqah: string;
  statusLabel: string;
  notes: string;
}

export function downloadTeacherAttendanceWord(params: {
  title?: string;
  periodLabel: string;
  mode: 'recap' | 'daily';
  maxAttendanceNote?: string;
  rows: TeacherAttendanceExportRow[];
  lateDetails?: LateDetailExportRow[];
}): void {
  const docTitle = params.title || (params.mode === 'daily' ? 'Daftar Kehadiran Harian Guru Halaqah' : 'Laporan Kehadiran & Rekapitulasi Guru Halaqah');

  const tableHtml =
    params.mode === 'daily'
      ? `<table class="data-table">
          <thead>
            <tr>
              <th style="width:28pt;">No</th>
              <th>Nama Guru</th>
              <th style="width:85pt;">Kontak</th>
              <th style="width:70pt;">Status Kehadiran</th>
              <th style="width:70pt;">Status Acc</th>
              <th style="width:120pt;">Keterangan / Alasan</th>
            </tr>
          </thead>
          <tbody>
            ${
              params.rows.length === 0
                ? `<tr><td colspan="6" class="text-center">Tidak ada data guru.</td></tr>`
                : params.rows
                    .map(
                      (r, i) => `<tr>
                        <td class="text-center">${i + 1}</td>
                        <td class="font-bold">${escHtml(r.name)}</td>
                        <td class="text-center">${escHtml(r.phone || '-')}</td>
                        <td class="text-center font-bold">${escHtml(r.dailyStatus || 'Belum Absen')}</td>
                        <td class="text-center">${escHtml(r.approvalStatus || '-')}</td>
                        <td>${escHtml(r.lateReason || '-')}</td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>`
      : `<table class="data-table">
          <thead>
            <tr>
              <th style="width:26pt;">No</th>
              <th>Nama Guru</th>
              <th style="width:80pt;">Kontak</th>
              <th style="width:40pt;">Hadir</th>
              <th style="width:40pt;">Sakit</th>
              <th style="width:40pt;">Izin</th>
              <th style="width:40pt;">Alpha</th>
              <th style="width:52pt;">Terlambat</th>
              <th style="width:58pt;">Persentase</th>
            </tr>
          </thead>
          <tbody>
            ${
              params.rows.length === 0
                ? `<tr><td colspan="9" class="text-center">Tidak ada data guru.</td></tr>`
                : params.rows
                    .map(
                      (r, i) => `<tr>
                        <td class="text-center">${i + 1}</td>
                        <td class="font-bold">${escHtml(r.name)}</td>
                        <td class="text-center">${escHtml(r.phone || '-')}</td>
                        <td class="text-center font-bold">${r.present}</td>
                        <td class="text-center">${r.sick}</td>
                        <td class="text-center">${r.permission}</td>
                        <td class="text-center">${r.alpha}</td>
                        <td class="text-center">${r.lateCount}x</td>
                        <td class="text-center font-bold">${r.percentage !== null ? `${r.percentage}%` : '-'}</td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>`;

  const lateHtml =
    params.lateDetails && params.lateDetails.length > 0
      ? `<p class="section-subtitle">Detail Alasan Keterlambatan Mengabsen Guru</p>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:26pt;">No</th>
              <th style="width:120pt;">Nama Guru</th>
              <th style="width:68pt;">Tanggal</th>
              <th style="width:48pt;">Sesi</th>
              <th style="width:72pt;">Tipe Absen</th>
              <th>Keterangan / Alasan Terlambat</th>
            </tr>
          </thead>
          <tbody>
            ${params.lateDetails
              .map(
                (d, idx) => `<tr>
                  <td class="text-center">${idx + 1}</td>
                  <td class="font-bold">${escHtml(d.teacherName)}</td>
                  <td class="text-center">${escHtml(d.date)}</td>
                  <td class="text-center">${escHtml(d.session)}</td>
                  <td class="text-center">${escHtml(d.typeLabel)}</td>
                  <td>${escHtml(d.lateReason)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const bodyHtml = `
    <p class="doc-title">${escHtml(docTitle)}</p>
    <p class="doc-meta">${escHtml(params.periodLabel)}</p>
    ${tableHtml}
    ${params.maxAttendanceNote ? `<p class="note-text">${escHtml(params.maxAttendanceNote)}</p>` : ''}
    ${lateHtml}
    <table class="sig-table">
      <tr>
        <td style="width:55%;"></td>
        <td style="width:45%;">
          <p>Garut, ${escHtml(formatTodayIndo())}</p>
          <br/><br/><br/>
          <p class="font-bold" style="text-decoration:underline;">Kabag Tahfiz Al Qur'an</p>
          <p>Ma'had Darul Abror IBS</p>
        </td>
      </tr>
    </table>`;

  const html = buildWordShell(docTitle, bodyHtml);
  triggerBlobDownload(
    '\uFEFF' + html,
    `Absensi_Guru_${sanitizeSlug(params.periodLabel)}.doc`,
    'application/msword;charset=utf-8'
  );
}

export function downloadTeacherAttendanceExcel(params: {
  title?: string;
  periodLabel: string;
  mode: 'recap' | 'daily';
  maxAttendanceNote?: string;
  rows: TeacherAttendanceExportRow[];
  lateDetails?: LateDetailExportRow[];
  dailyLogs?: DailyAttendanceLogRow[];
}): void {
  const docTitle = params.title || (params.mode === 'daily' ? 'DAFTAR KEHADIRAN HARIAN GURU HALAQAH' : 'LAPORAN KEHADIRAN & REKAPITULASI GURU HALAQAH');

  let sheet1Rows = '';
  if (params.mode === 'daily') {
    sheet1Rows = `
      <Row ss:Index="5">
        <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Guru</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Kontak</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Status Kehadiran</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Status Acc</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Keterangan / Alasan</Data></Cell>
      </Row>
      ${params.rows
        .map(
          (r, i) => `<Row>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${i + 1}</Data></Cell>
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.name)}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.phone || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.dailyStatus || 'Belum Absen')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.approvalStatus || '-')}</Data></Cell>
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.lateReason || '-')}</Data></Cell>
          </Row>`
        )
        .join('')}`;
  } else {
    const totalPresent = params.rows.reduce((s, r) => s + r.present, 0);
    const totalSick = params.rows.reduce((s, r) => s + r.sick, 0);
    const totalPerm = params.rows.reduce((s, r) => s + r.permission, 0);
    const totalAlpha = params.rows.reduce((s, r) => s + r.alpha, 0);
    const totalLate = params.rows.reduce((s, r) => s + r.lateCount, 0);

    sheet1Rows = `
      <Row ss:Index="5">
        <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Guru</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Kontak</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Hadir</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Sakit</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Izin</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Alpha</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Terlambat (x)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Persentase (%)</Data></Cell>
      </Row>
      ${params.rows
        .map(
          (r, i) => `<Row>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${i + 1}</Data></Cell>
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.name)}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.phone || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.present}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.sick}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.permission}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.alpha}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.lateCount}</Data></Cell>
            ${
              r.percentage !== null
                ? `<Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.percentage}</Data></Cell>`
                : `<Cell ss:StyleID="CenterBorder"><Data ss:Type="String">-</Data></Cell>`
            }
          </Row>`
        )
        .join('')}
      ${
        params.rows.length > 0
          ? `<Row>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String"></Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">TOTAL KESELURUHAN</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">-</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalPresent}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalSick}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalPerm}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalAlpha}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalLate}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">-</Data></Cell>
            </Row>`
          : ''
      }`;
  }

  const sheet1Xml = `
  <Worksheet ss:Name="Rekap Absensi Guru">
   <Table>
    <Column ss:Width="35"/><Column ss:Width="190"/><Column ss:Width="105"/><Column ss:Width="65"/><Column ss:Width="65"/><Column ss:Width="65"/><Column ss:Width="65"/><Column ss:Width="85"/><Column ss:Width="90"/>
    <Row><Cell ss:StyleID="Title"><Data ss:Type="String">PONPES DARUL ABROR IBS — LAJNAH TAHFIDZ AL-QUR&apos;AN</Data></Cell></Row>
    <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">${escXml(docTitle)}</Data></Cell></Row>
    <Row><Cell ss:StyleID="Meta"><Data ss:Type="String">Periode: ${escXml(params.periodLabel)}${params.maxAttendanceNote ? ' | ' + escXml(params.maxAttendanceNote) : ''}</Data></Cell></Row>
    ${sheet1Rows}
   </Table>
  </Worksheet>`;

  const sheet2Xml =
    params.lateDetails && params.lateDetails.length > 0
      ? `
  <Worksheet ss:Name="Detail Keterlambatan">
   <Table>
    <Column ss:Width="35"/><Column ss:Width="175"/><Column ss:Width="85"/><Column ss:Width="65"/><Column ss:Width="95"/><Column ss:Width="260"/>
    <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">DETAIL ALASAN KETERLAMBATAN MENGABSEN GURU (${escXml(params.periodLabel)})</Data></Cell></Row>
    <Row ss:Index="3">
      <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Guru</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Tanggal</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Sesi</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Tipe Absen</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Keterangan / Alasan Terlambat</Data></Cell>
    </Row>
    ${params.lateDetails
      .map(
        (d, idx) => `<Row>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${idx + 1}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(d.teacherName)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(d.date)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(d.session)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(d.typeLabel)}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(d.lateReason)}</Data></Cell>
        </Row>`
      )
      .join('')}
   </Table>
  </Worksheet>`
      : '';

  const sheet3Xml =
    params.dailyLogs && params.dailyLogs.length > 0
      ? `
  <Worksheet ss:Name="Rincian Harian Guru">
   <Table>
    <Column ss:Width="35"/><Column ss:Width="85"/><Column ss:Width="65"/><Column ss:Width="185"/><Column ss:Width="105"/><Column ss:Width="85"/><Column ss:Width="210"/>
    <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">LOG RINCIAN HARIAN ABSENSI GURU (${escXml(params.periodLabel)})</Data></Cell></Row>
    <Row ss:Index="3">
      <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Tanggal</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Sesi</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Guru</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Kontak</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Catatan / Keterangan</Data></Cell>
    </Row>
    ${params.dailyLogs
      .map(
        (l, idx) => `<Row>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${idx + 1}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.date)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.session)}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(l.name)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.nisOrPhone)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.statusLabel)}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(l.notes || '-')}</Data></Cell>
        </Row>`
      )
      .join('')}
   </Table>
  </Worksheet>`
      : '';

  const xml = buildSpreadsheetWorkbook(sheet1Xml + sheet2Xml + sheet3Xml);
  triggerBlobDownload(
    '\uFEFF' + xml,
    `Absensi_Guru_${sanitizeSlug(params.periodLabel)}.xls`,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

// ============================================================================
// 2. EKSPOR LAPORAN ABSENSI SANTRI (& REKAP HAFALAN/RAPOR SANTRI)
// ============================================================================
export interface StudentAttendanceExportRow {
  id: string;
  nis: string;
  name: string;
  className: string;
  halaqah: string;
  present: number;
  sick: number;
  permission: number;
  alpha: number;
  percentage: number | null;
  dailyStatus?: string;
  // Optional hafalan fields when exporting from Capaian Hafalan tab
  sabaqCount?: number;
  sabqiCount?: number;
  manzilCount?: number;
  avgScore?: number;
  predikat?: string;
  lastAchievement?: string;
}

export function downloadStudentAttendanceWord(params: {
  title?: string;
  periodLabel: string;
  mode: 'recap' | 'daily' | 'hafalan_recap';
  teacherLabel?: string;
  filterSummary?: string;
  rows: StudentAttendanceExportRow[];
  singleStudentRecords?: TahfidzRecord[];
}): void {
  const docTitle =
    params.title ||
    (params.mode === 'daily'
      ? 'Daftar Kehadiran Harian Santri'
      : params.mode === 'hafalan_recap'
        ? 'Laporan Rekapitulasi Tahfidz & Kehadiran Santri'
        : 'Laporan Rekapitulasi Kehadiran Santri');

  let tableHtml = '';
  if (params.mode === 'daily') {
    tableHtml = `<table class="data-table">
      <thead>
        <tr>
          <th style="width:26pt;">No</th>
          <th style="width:55pt;">NIS</th>
          <th>Nama Santri</th>
          <th style="width:48pt;">Kelas</th>
          <th style="width:85pt;">Halaqah</th>
          <th style="width:78pt;">Status Kehadiran</th>
        </tr>
      </thead>
      <tbody>
        ${
          params.rows.length === 0
            ? `<tr><td colspan="6" class="text-center">Tidak ada data santri.</td></tr>`
            : params.rows
                .map(
                  (r, i) => `<tr>
                    <td class="text-center">${i + 1}</td>
                    <td class="text-center">${escHtml(r.nis || '-')}</td>
                    <td class="font-bold">${escHtml(r.name)}</td>
                    <td class="text-center">${escHtml(r.className || '-')}</td>
                    <td class="text-center">${escHtml(r.halaqah || '-')}</td>
                    <td class="text-center font-bold">${escHtml(r.dailyStatus || 'Belum Absen')}</td>
                  </tr>`
                )
                .join('')
        }
      </tbody>
    </table>`;
  } else if (params.mode === 'hafalan_recap') {
    tableHtml = `<table class="data-table">
      <thead>
        <tr>
          <th style="width:22pt;">No</th>
          <th>Nama Santri</th>
          <th style="width:36pt;">Kelas</th>
          <th style="width:38pt;">Sabaq</th>
          <th style="width:38pt;">Sabqi</th>
          <th style="width:38pt;">Manzil</th>
          <th style="width:38pt;">Nilai</th>
          <th style="width:48pt;">Predikat</th>
          <th style="width:28pt;">H</th>
          <th style="width:28pt;">S</th>
          <th style="width:28pt;">I</th>
          <th style="width:28pt;">A</th>
          <th style="width:85pt;">Hafalan Terakhir</th>
        </tr>
      </thead>
      <tbody>
        ${
          params.rows.length === 0
            ? `<tr><td colspan="13" class="text-center">Tidak ada data santri.</td></tr>`
            : params.rows
                .map(
                  (r, i) => `<tr>
                    <td class="text-center">${i + 1}</td>
                    <td class="font-bold">${escHtml(r.name)}</td>
                    <td class="text-center">${escHtml(r.className)}</td>
                    <td class="text-center">${r.sabaqCount ?? 0}x</td>
                    <td class="text-center">${r.sabqiCount ?? 0}x</td>
                    <td class="text-center">${r.manzilCount ?? 0}x</td>
                    <td class="text-center">${r.avgScore && r.avgScore > 0 ? r.avgScore.toFixed(1) : '-'}</td>
                    <td class="text-center font-bold">${escHtml(r.predikat || '-')}</td>
                    <td class="text-center font-bold">${r.present}</td>
                    <td class="text-center">${r.sick}</td>
                    <td class="text-center">${r.permission}</td>
                    <td class="text-center">${r.alpha}</td>
                    <td>${escHtml(r.lastAchievement || '-')}</td>
                  </tr>`
                )
                .join('')
        }
      </tbody>
    </table>`;
  } else {
    tableHtml = `<table class="data-table">
      <thead>
        <tr>
          <th style="width:26pt;">No</th>
          <th style="width:52pt;">NIS</th>
          <th>Nama Santri</th>
          <th style="width:45pt;">Kelas</th>
          <th style="width:78pt;">Halaqah</th>
          <th style="width:38pt;">Hadir</th>
          <th style="width:38pt;">Sakit</th>
          <th style="width:38pt;">Izin</th>
          <th style="width:38pt;">Alpha</th>
          <th style="width:56pt;">Persentase</th>
        </tr>
      </thead>
      <tbody>
        ${
          params.rows.length === 0
            ? `<tr><td colspan="10" class="text-center">Tidak ada data santri.</td></tr>`
            : params.rows
                .map(
                  (r, i) => `<tr>
                    <td class="text-center">${i + 1}</td>
                    <td class="text-center">${escHtml(r.nis || '-')}</td>
                    <td class="font-bold">${escHtml(r.name)}</td>
                    <td class="text-center">${escHtml(r.className || '-')}</td>
                    <td class="text-center">${escHtml(r.halaqah || '-')}</td>
                    <td class="text-center font-bold">${r.present}</td>
                    <td class="text-center">${r.sick}</td>
                    <td class="text-center">${r.permission}</td>
                    <td class="text-center">${r.alpha}</td>
                    <td class="text-center font-bold">${r.percentage !== null ? `${r.percentage}%` : '-'}</td>
                  </tr>`
                )
                .join('')
        }
      </tbody>
    </table>`;
  }

  const singleRecordsHtml =
    params.singleStudentRecords && params.singleStudentRecords.length > 0
      ? `<p class="section-subtitle">Riwayat Setoran Hafalan (${escHtml(params.periodLabel)})</p>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:26pt;">No</th>
              <th style="width:68pt;">Tanggal</th>
              <th style="width:58pt;">Jenis</th>
              <th>Hafalan</th>
              <th style="width:75pt;">Nilai / Predikat</th>
            </tr>
          </thead>
          <tbody>
            ${params.singleStudentRecords
              .map(
                (rec, idx) => `<tr>
                  <td class="text-center">${idx + 1}</td>
                  <td class="text-center">${escHtml(rec.date?.slice(0, 10) || '-')}</td>
                  <td class="text-center">${escHtml(rec.type)}</td>
                  <td>${escHtml(rec.ayahStart > 0 ? `${rec.surah}: ${rec.ayahStart}-${rec.ayahEnd}` : rec.surah)}${rec.notes ? ` (${escHtml(rec.notes)})` : ''}</td>
                  <td class="text-center font-bold">${escHtml(rec.grade)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const bodyHtml = `
    <p class="doc-title">${escHtml(docTitle)}</p>
    <p class="doc-meta">${escHtml(params.periodLabel)}${params.filterSummary ? ' • ' + escHtml(params.filterSummary) : ''}${params.teacherLabel ? ' • Pembimbing: ' + escHtml(params.teacherLabel) : ''}</p>
    ${tableHtml}
    ${singleRecordsHtml}
    <table class="sig-table">
      <tr>
        <td style="width:50%;">
          <p>Mengetahui,</p>
          <br/><br/><br/>
          <p class="font-bold" style="text-decoration:underline;">...................................</p>
          <p>Kabag Tahfiz Al Qur'an</p>
        </td>
        <td style="width:50%;">
          <p>Garut, ${escHtml(formatTodayIndo())}</p>
          <br/><br/><br/>
          <p class="font-bold" style="text-decoration:underline;">${escHtml(params.teacherLabel || 'Guru Halaqah')}</p>
          <p>Guru Halaqah</p>
        </td>
      </tr>
    </table>`;

  const html = buildWordShell(docTitle, bodyHtml);
  const filePrefix = params.mode === 'hafalan_recap' ? 'Laporan_Tahfidz_Absensi_Santri' : 'Absensi_Santri';
  triggerBlobDownload(
    '\uFEFF' + html,
    `${filePrefix}_${sanitizeSlug(params.periodLabel)}.doc`,
    'application/msword;charset=utf-8'
  );
}

export function downloadStudentAttendanceExcel(params: {
  title?: string;
  periodLabel: string;
  mode: 'recap' | 'daily' | 'hafalan_recap';
  teacherLabel?: string;
  filterSummary?: string;
  rows: StudentAttendanceExportRow[];
  dailyLogs?: DailyAttendanceLogRow[];
  singleStudentRecords?: TahfidzRecord[];
}): void {
  const docTitle =
    params.title ||
    (params.mode === 'daily'
      ? 'DAFTAR KEHADIRAN HARIAN SANTRI'
      : params.mode === 'hafalan_recap'
        ? 'LAPORAN REKAPITULASI TAHFIDZ & KEHADIRAN SANTRI'
        : 'LAPORAN REKAPITULASI KEHADIRAN SANTRI');

  let sheet1Rows = '';
  if (params.mode === 'daily') {
    sheet1Rows = `
      <Row ss:Index="5">
        <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">NIS</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Santri</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Kelas</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Halaqah</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Status Kehadiran</Data></Cell>
      </Row>
      ${params.rows
        .map(
          (r, i) => `<Row>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${i + 1}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.nis || '-')}</Data></Cell>
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.name)}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.className || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.halaqah || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.dailyStatus || 'Belum Absen')}</Data></Cell>
          </Row>`
        )
        .join('')}`;
  } else if (params.mode === 'hafalan_recap') {
    sheet1Rows = `
      <Row ss:Index="5">
        <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">NIS</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Santri</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Kelas</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Halaqah</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Sabaq (x)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Sabqi (x)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Manzil (x)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Rata-rata Nilai</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Predikat</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Hadir</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Sakit</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Izin</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Alpha</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Persentase Hadir (%)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Hafalan Terakhir</Data></Cell>
      </Row>
      ${params.rows
        .map(
          (r, i) => `<Row>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${i + 1}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.nis || '-')}</Data></Cell>
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.name)}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.className || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.halaqah || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.sabaqCount ?? 0}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.sabqiCount ?? 0}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.manzilCount ?? 0}</Data></Cell>
            ${
              r.avgScore && r.avgScore > 0
                ? `<Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${Number(r.avgScore.toFixed(1))}</Data></Cell>`
                : `<Cell ss:StyleID="CenterBorder"><Data ss:Type="String">-</Data></Cell>`
            }
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.predikat || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.present}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.sick}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.permission}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.alpha}</Data></Cell>
            ${
              r.percentage !== null
                ? `<Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.percentage}</Data></Cell>`
                : `<Cell ss:StyleID="CenterBorder"><Data ss:Type="String">-</Data></Cell>`
            }
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.lastAchievement || '-')}</Data></Cell>
          </Row>`
        )
        .join('')}`;
  } else {
    const totalPresent = params.rows.reduce((s, r) => s + r.present, 0);
    const totalSick = params.rows.reduce((s, r) => s + r.sick, 0);
    const totalPerm = params.rows.reduce((s, r) => s + r.permission, 0);
    const totalAlpha = params.rows.reduce((s, r) => s + r.alpha, 0);

    sheet1Rows = `
      <Row ss:Index="5">
        <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">NIS</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Santri</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Kelas</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Halaqah</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Hadir</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Sakit</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Izin</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Alpha</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Total Sesi</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Persentase (%)</Data></Cell>
      </Row>
      ${params.rows
        .map((r, i) => {
          const totalSessions = r.present + r.sick + r.permission + r.alpha;
          return `<Row>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${i + 1}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.nis || '-')}</Data></Cell>
            <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(r.name)}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.className || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(r.halaqah || '-')}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.present}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.sick}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.permission}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.alpha}</Data></Cell>
            <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${totalSessions}</Data></Cell>
            ${
              r.percentage !== null
                ? `<Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${r.percentage}</Data></Cell>`
                : `<Cell ss:StyleID="CenterBorder"><Data ss:Type="String">-</Data></Cell>`
            }
          </Row>`;
        })
        .join('')}
      ${
        params.rows.length > 0
          ? `<Row>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String"></Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">-</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">TOTAL KESELURUHAN</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">-</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">-</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalPresent}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalSick}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalPerm}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalAlpha}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="Number">${totalPresent + totalSick + totalPerm + totalAlpha}</Data></Cell>
              <Cell ss:StyleID="SummaryRow"><Data ss:Type="String">-</Data></Cell>
            </Row>`
          : ''
      }`;
  }

  const sheet1Xml = `
  <Worksheet ss:Name="Rekap Absensi Santri">
   <Table>
    <Column ss:Width="35"/><Column ss:Width="65"/><Column ss:Width="185"/><Column ss:Width="55"/><Column ss:Width="95"/><Column ss:Width="58"/><Column ss:Width="58"/><Column ss:Width="58"/><Column ss:Width="58"/><Column ss:Width="72"/><Column ss:Width="85"/>
    <Row><Cell ss:StyleID="Title"><Data ss:Type="String">PONPES DARUL ABROR IBS — LAJNAH TAHFIDZ AL-QUR&apos;AN</Data></Cell></Row>
    <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">${escXml(docTitle)}</Data></Cell></Row>
    <Row><Cell ss:StyleID="Meta"><Data ss:Type="String">Periode: ${escXml(params.periodLabel)}${params.filterSummary ? ' | ' + escXml(params.filterSummary) : ''}${params.teacherLabel ? ' | Pembimbing: ' + escXml(params.teacherLabel) : ''}</Data></Cell></Row>
    ${sheet1Rows}
   </Table>
  </Worksheet>`;

  const sheet2Xml =
    params.dailyLogs && params.dailyLogs.length > 0
      ? `
  <Worksheet ss:Name="Rincian Harian Santri">
   <Table>
    <Column ss:Width="35"/><Column ss:Width="80"/><Column ss:Width="60"/><Column ss:Width="65"/><Column ss:Width="185"/><Column ss:Width="55"/><Column ss:Width="95"/><Column ss:Width="85"/>
    <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">LOG RINCIAN HARIAN ABSENSI SANTRI (${escXml(params.periodLabel)})</Data></Cell></Row>
    <Row ss:Index="3">
      <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Tanggal</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Sesi</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">NIS</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Nama Santri</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Kelas</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Halaqah</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
    </Row>
    ${params.dailyLogs
      .map(
        (l, idx) => `<Row>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${idx + 1}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.date)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.session)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.nisOrPhone || '-')}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(l.name)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.classOrRole || '-')}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.halaqah || '-')}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(l.statusLabel)}</Data></Cell>
        </Row>`
      )
      .join('')}
   </Table>
  </Worksheet>`
      : '';

  const sheet3Xml =
    params.singleStudentRecords && params.singleStudentRecords.length > 0
      ? `
  <Worksheet ss:Name="Riwayat Setoran">
   <Table>
    <Column ss:Width="35"/><Column ss:Width="85"/><Column ss:Width="70"/><Column ss:Width="170"/><Column ss:Width="85"/><Column ss:Width="180"/>
    <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">RIWAYAT SETORAN HAFALAN (${escXml(params.periodLabel)})</Data></Cell></Row>
    <Row ss:Index="3">
      <Cell ss:StyleID="Header"><Data ss:Type="String">No</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Tanggal</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Jenis</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Surat &amp; Ayat</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Nilai / Predikat</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Catatan</Data></Cell>
    </Row>
    ${params.singleStudentRecords
      .map(
        (rec, idx) => `<Row>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${idx + 1}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(rec.date?.slice(0, 10) || '-')}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(rec.type)}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(rec.ayahStart > 0 ? `${rec.surah}: ${rec.ayahStart}-${rec.ayahEnd}` : rec.surah)}</Data></Cell>
          <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(rec.grade)}</Data></Cell>
          <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(rec.notes || '-')}</Data></Cell>
        </Row>`
      )
      .join('')}
   </Table>
  </Worksheet>`
      : '';

  const xml = buildSpreadsheetWorkbook(sheet1Xml + sheet2Xml + sheet3Xml);
  const filePrefix = params.mode === 'hafalan_recap' ? 'Laporan_Tahfidz_Absensi_Santri' : 'Absensi_Santri';
  triggerBlobDownload(
    '\uFEFF' + xml,
    `${filePrefix}_${sanitizeSlug(params.periodLabel)}.xls`,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

// ============================================================================
// 3. DIRECT EXPORT DARI HALAMAN "ABSENSI SANTRI" & "ABSENSI GURU" (PDF / WORD / EXCEL)
// ============================================================================
export function exportDirectAttendanceFromMenu(params: {
  format: 'pdf' | 'word' | 'excel';
  scope: 'daily' | 'monthly';
  type: 'student' | 'teacher';
  date: string; // YYYY-MM-DD
  session: 'pagi' | 'malam';
  user: User;
  students: Student[];
  users: User[];
  attendance: Attendance[];
  openRequests?: AttendanceOpenRequest[];
  searchQuery?: string;
}): void {
  const { format, scope, type, date, session, user, students, users, attendance, openRequests = [], searchQuery = '' } = params;
  const monthPrefix = (date || '').slice(0, 7);
  const [yStr, mStr] = monthPrefix.split('-');
  const monthDate = yStr && mStr ? new Date(Number(yStr), Number(mStr) - 1, 1) : new Date();
  const monthLabel = monthDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const periodLabel =
    scope === 'daily'
      ? `Tanggal ${date} (Sesi ${session === 'pagi' ? 'Pagi' : 'Malam'})`
      : `Bulan ${monthLabel}`;

  if (type === 'student') {
    let visibleStudents =
      user.role === 'teacher'
        ? students.filter(s => s.teacherId === user.id)
        : user.role === 'parent' && user.childId
          ? students.filter(s => s.id === user.childId)
          : students;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      visibleStudents = visibleStudents.filter(s => s.name.toLowerCase().includes(q));
    }

    const rows: StudentAttendanceExportRow[] = visibleStudents.map(st => {
      if (scope === 'daily') {
        const rec = attendance.find(
          a => cleanSubId(a.userId) === cleanSubId(st.id) && a.date === date && a.type === 'student' && a.session === session
        );
        return {
          id: st.id,
          nis: st.nis || '-',
          name: st.name,
          className: st.class || '-',
          halaqah: st.halaqah || '-',
          present: rec?.status === 'present' ? 1 : 0,
          sick: rec?.status === 'sick' ? 1 : 0,
          permission: rec?.status === 'permission' ? 1 : 0,
          alpha: rec?.status === 'alpha' ? 1 : 0,
          percentage: rec ? (rec.status === 'present' ? 100 : 0) : null,
          dailyStatus: formatStatusLabel(rec?.status)
        };
      } else {
        const stAtt = attendance.filter(
          a => cleanSubId(a.userId) === cleanSubId(st.id) && a.type === 'student' && (a.date || '').startsWith(monthPrefix)
        );
        const present = stAtt.filter(a => a.status === 'present').length;
        const sick = stAtt.filter(a => a.status === 'sick').length;
        const permission = stAtt.filter(a => a.status === 'permission').length;
        const alpha = stAtt.filter(a => a.status === 'alpha').length;
        const total = present + sick + permission + alpha;
        return {
          id: st.id,
          nis: st.nis || '-',
          name: st.name,
          className: st.class || '-',
          halaqah: st.halaqah || '-',
          present,
          sick,
          permission,
          alpha,
          percentage: total > 0 ? Math.round((present / total) * 100) : null
        };
      }
    });

    const studentMap = new Map(visibleStudents.map(s => [cleanSubId(s.id), s]));
    const dailyLogs: DailyAttendanceLogRow[] = attendance
      .filter(a => {
        if (a.type !== 'student') return false;
        if (!studentMap.has(cleanSubId(a.userId))) return false;
        return scope === 'daily' ? a.date === date && a.session === session : (a.date || '').startsWith(monthPrefix);
      })
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.session || '').localeCompare(b.session || ''))
      .map(a => {
        const st = studentMap.get(cleanSubId(a.userId));
        return {
          date: a.date,
          session: a.session === 'pagi' ? 'Pagi' : 'Malam',
          nisOrPhone: st?.nis || '-',
          name: st?.name || '-',
          classOrRole: st?.class || '-',
          halaqah: st?.halaqah || '-',
          statusLabel: formatStatusLabel(a.status),
          notes: a.lateReason || ''
        };
      });

    const teacherLabel = user.role === 'teacher' ? user.name : 'Admin / Koordinator Tahfiz';

    if (format === 'word') {
      downloadStudentAttendanceWord({
        periodLabel,
        mode: scope === 'daily' ? 'daily' : 'recap',
        teacherLabel,
        rows
      });
      return;
    }

    if (format === 'excel') {
      downloadStudentAttendanceExcel({
        periodLabel,
        mode: scope === 'daily' ? 'daily' : 'recap',
        teacherLabel,
        rows,
        dailyLogs
      });
      return;
    }

    // PDF Vector Table (jsPDF)
    generateDirectAttendancePdf({
      docTitle: scope === 'daily' ? 'DAFTAR KEHADIRAN HARIAN SANTRI' : 'LAPORAN REKAPITULASI KEHADIRAN SANTRI',
      periodLabel,
      headers:
        scope === 'daily'
          ? ['No', 'NIS', 'Nama Santri', 'Kelas', 'Halaqah', 'Status']
          : ['No', 'NIS', 'Nama Santri', 'Kelas', 'Halaqah', 'H', 'S', 'I', 'A', '%'],
      colWidths:
        scope === 'daily'
          ? [10, 22, 68, 20, 35, 31]
          : [10, 20, 62, 16, 30, 9, 9, 9, 9, 12],
      rows: rows.map((r, idx) =>
        scope === 'daily'
          ? [String(idx + 1), r.nis, r.name, r.className, r.halaqah, r.dailyStatus || 'Belum Absen']
          : [
              String(idx + 1),
              r.nis,
              r.name,
              r.className,
              r.halaqah,
              String(r.present),
              String(r.sick),
              String(r.permission),
              String(r.alpha),
              r.percentage !== null ? `${r.percentage}%` : '-'
            ]
      ),
      signerLabel: teacherLabel,
      fileName: `Absensi_Santri_${sanitizeSlug(periodLabel)}.pdf`
    });
    return;
  }

  // TEACHER ATTENDANCE
  const visibleTeachers =
    user.role === 'teacher' ? [user] : users.filter(u => u.role === 'teacher');

  const teacherRows: TeacherAttendanceExportRow[] = visibleTeachers.map(t => {
    if (scope === 'daily') {
      const rec = attendance.find(
        a => cleanSubId(a.userId) === cleanSubId(t.id) && a.date === date && a.type === 'teacher' && a.session === session
      );
      const accLabel =
        rec?.approvalStatus === 'approved'
          ? 'Disetujui'
          : rec?.approvalStatus === 'pending'
            ? 'Menunggu Acc'
            : rec?.approvalStatus === 'rejected'
              ? 'Ditolak'
              : '-';
      return {
        id: t.id,
        name: t.name,
        phone: t.phoneNumber || '-',
        present: rec?.status === 'present' ? 1 : 0,
        sick: rec?.status === 'sick' ? 1 : 0,
        permission: rec?.status === 'permission' ? 1 : 0,
        alpha: rec?.status === 'alpha' ? 1 : 0,
        lateCount: rec?.lateReason ? 1 : 0,
        percentage: rec ? (rec.status === 'present' ? 100 : 0) : null,
        dailyStatus: formatStatusLabel(rec?.status),
        approvalStatus: accLabel,
        lateReason: rec?.lateReason || '-'
      };
    } else {
      const tAtt = attendance.filter(
        a => cleanSubId(a.userId) === cleanSubId(t.id) && a.type === 'teacher' && (a.date || '').startsWith(monthPrefix)
      );
      const present = tAtt.filter(a => a.status === 'present').length;
      const sick = tAtt.filter(a => a.status === 'sick').length;
      const permission = tAtt.filter(a => a.status === 'permission').length;
      const alpha = tAtt.filter(a => a.status === 'alpha').length;
      const total = present + sick + permission + alpha;
      const lateCount = openRequests.filter(
        r => cleanSubId(r.teacherId) === cleanSubId(t.id) && r.status === 'approved' && (r.date || '').startsWith(monthPrefix)
      ).length;
      return {
        id: t.id,
        name: t.name,
        phone: t.phoneNumber || '-',
        present,
        sick,
        permission,
        alpha,
        lateCount,
        percentage: total > 0 ? Math.min(Math.round((present / 40) * 100), 100) : null
      };
    }
  });

  const teacherMap = new Map(visibleTeachers.map(t => [cleanSubId(t.id), t]));
  const dailyLogs: DailyAttendanceLogRow[] = attendance
    .filter(a => {
      if (a.type !== 'teacher') return false;
      if (!teacherMap.has(cleanSubId(a.userId))) return false;
      return scope === 'daily' ? a.date === date && a.session === session : (a.date || '').startsWith(monthPrefix);
    })
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.session || '').localeCompare(b.session || ''))
    .map(a => {
      const t = teacherMap.get(cleanSubId(a.userId));
      return {
        date: a.date,
        session: a.session === 'pagi' ? 'Pagi' : 'Malam',
        nisOrPhone: t?.phoneNumber || '-',
        name: t?.name || '-',
        classOrRole: 'Guru Halaqah',
        halaqah: '-',
        statusLabel: formatStatusLabel(a.status),
        notes: a.lateReason || ''
      };
    });

  const lateDetails: LateDetailExportRow[] = openRequests
    .filter(r => {
      if (r.status !== 'approved') return false;
      if (!teacherMap.has(cleanSubId(r.teacherId))) return false;
      return scope === 'daily' ? r.date === date : (r.date || '').startsWith(monthPrefix);
    })
    .map(r => ({
      teacherName: teacherMap.get(cleanSubId(r.teacherId))?.name || 'Guru',
      date: r.date,
      session: r.session,
      typeLabel: r.type === 'student' ? 'Absen Santri' : 'Absen Diri',
      lateReason: r.lateReason || '-'
    }));

  const maxNote =
    scope === 'monthly'
      ? '* Catatan: Persentase kehadiran dihitung berdasarkan target kehadiran maksimal (40 kali hadir per bulan).'
      : undefined;

  if (format === 'word') {
    downloadTeacherAttendanceWord({
      periodLabel,
      mode: scope === 'daily' ? 'daily' : 'recap',
      maxAttendanceNote: maxNote,
      rows: teacherRows,
      lateDetails
    });
    return;
  }

  if (format === 'excel') {
    downloadTeacherAttendanceExcel({
      periodLabel,
      mode: scope === 'daily' ? 'daily' : 'recap',
      maxAttendanceNote: maxNote,
      rows: teacherRows,
      lateDetails,
      dailyLogs
    });
    return;
  }

  generateDirectAttendancePdf({
    docTitle: scope === 'daily' ? 'DAFTAR KEHADIRAN HARIAN GURU HALAQAH' : 'LAPORAN REKAPITULASI KEHADIRAN GURU HALAQAH',
    periodLabel,
    headers:
      scope === 'daily'
        ? ['No', 'Nama Guru', 'Kontak', 'Status', 'Acc', 'Keterangan']
        : ['No', 'Nama Guru', 'Kontak', 'H', 'S', 'I', 'A', 'Telat', '%'],
    colWidths:
      scope === 'daily'
        ? [10, 58, 32, 24, 24, 38]
        : [10, 68, 34, 11, 11, 11, 11, 15, 15],
    rows: teacherRows.map((r, idx) =>
      scope === 'daily'
        ? [String(idx + 1), r.name, r.phone, r.dailyStatus || 'Belum Absen', r.approvalStatus || '-', r.lateReason || '-']
        : [
            String(idx + 1),
            r.name,
            r.phone,
            String(r.present),
            String(r.sick),
            String(r.permission),
            String(r.alpha),
            `${r.lateCount}x`,
            r.percentage !== null ? `${r.percentage}%` : '-'
          ]
    ),
    signerLabel: "Kabag Tahfiz Al Qur'an",
    fileName: `Absensi_Guru_${sanitizeSlug(periodLabel)}.pdf`
  });
}

function generateDirectAttendancePdf(params: {
  docTitle: string;
  periodLabel: string;
  headers: string[];
  colWidths: number[];
  rows: string[][];
  signerLabel: string;
  fileName: string;
}): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const marginX = 12;
  let y = 16;

  const drawHeader = (isFirstPage: boolean) => {
    if (isFirstPage) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('PONPES DARUL ABROR IBS', 105, y, { align: 'center' });
      y += 5.5;
      pdf.setFontSize(10);
      pdf.text("Lajnah Tahfidz Al-Qur'an", 105, y, { align: 'center' });
      y += 4.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text('Jl. Raya Samarang No.216, Mekarwangi, Kec. Tarogong Kaler, Kabupaten Garut, Jawa Barat 44151', 105, y, { align: 'center' });
      y += 3.5;
      pdf.setLineWidth(0.6);
      pdf.line(marginX, y, 210 - marginX, y);
      y += 7;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(params.docTitle, 105, y, { align: 'center' });
      y += 5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text(params.periodLabel, 105, y, { align: 'center' });
      y += 6;
    }

    // Table Header
    pdf.setFillColor(236, 253, 245);
    pdf.setDrawColor(71, 85, 105);
    pdf.setLineWidth(0.25);
    let x = marginX;
    const hHeight = 7.5;
    params.headers.forEach((h, i) => {
      const w = params.colWidths[i];
      pdf.rect(x, y, w, hHeight, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.text(h, x + w / 2, y + 5, { align: 'center' });
      x += w;
    });
    y += hHeight;
  };

  drawHeader(true);

  const rowHeight = 6.8;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);

  if (params.rows.length === 0) {
    const totalW = params.colWidths.reduce((a, b) => a + b, 0);
    pdf.rect(marginX, y, totalW, rowHeight);
    pdf.text('Tidak ada data.', 105, y + 4.5, { align: 'center' });
    y += rowHeight;
  } else {
    for (const row of params.rows) {
      if (y + rowHeight > 276) {
        pdf.addPage('a4', 'p');
        y = 15;
        drawHeader(false);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
      }
      let x = marginX;
      row.forEach((cell, i) => {
        const w = params.colWidths[i];
        pdf.rect(x, y, w, rowHeight);
        const text = String(cell ?? '-');
        const truncated = text.length > Math.floor(w / 1.85) ? text.slice(0, Math.max(4, Math.floor(w / 1.85) - 1)) + '…' : text;
        const isLeftAlign = i === 1 && params.headers[1]?.startsWith('Nama') || (i === 2 && params.headers[2]?.startsWith('Nama')) || params.headers[i] === 'Keterangan';
        if (isLeftAlign) {
          pdf.text(truncated, x + 1.8, y + 4.5);
        } else {
          pdf.text(truncated, x + w / 2, y + 4.5, { align: 'center' });
        }
        x += w;
      });
      y += rowHeight;
    }
  }

  if (y + 32 > 282) {
    pdf.addPage('a4', 'p');
    y = 20;
  } else {
    y += 10;
  }

  pdf.setFontSize(8.5);
  pdf.text(`Garut, ${formatTodayIndo()}`, 165, y, { align: 'center' });
  y += 16;
  pdf.setFont('helvetica', 'bold');
  pdf.text(params.signerLabel, 165, y, { align: 'center' });
  y += 4.5;
  pdf.setFont('helvetica', 'normal');
  pdf.text("Ma'had Darul Abror IBS", 165, y, { align: 'center' });

  pdf.save(params.fileName);
}
