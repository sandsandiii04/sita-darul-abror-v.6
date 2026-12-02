// services/attendanceExportService.ts
// Layanan Ekspor Dokumen Absensi Santri & Absensi Guru (PDF, Word .doc MHTML ber-Logo, Excel .xls SpreadsheetML)
// SITA — Pondok Pesantren Darul Abror IBS

import { jsPDF } from 'jspdf';
import { LOGO_URL } from '../constants';
import { Attendance, AttendanceOpenRequest, Student, TahfidzRecord, User } from '../types';
import { sanitizeFormulaInjection } from './finalRecapExportService';

const cleanSubId = (id: any): string => (id ? id.toString().split(' | ')[0].trim() : '');

let cachedLogoDataUrl: string | null = null;

/**
 * Memuat LOGO_URL dan mengonversinya menjadi PNG Data URL (180x180, tajam untuk cetak 300 DPI)
 * agar logo tampil 100% utuh di Microsoft Word (.doc MHTML) maupun jsPDF bahkan saat dibuka offline.
 */
async function getLogoPngDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  if (typeof window === 'undefined') return null;

  return new Promise<string | null>(resolve => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timeout = window.setTimeout(() => resolve(null), 4000);

      img.onload = () => {
        window.clearTimeout(timeout);
        try {
          const size = 180;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          // Pertahankan rasio aspek logo di tengah kanvas transparan/putih
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, size, size);
          const ratio = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
          const drawW = (img.naturalWidth || size) * ratio;
          const drawH = (img.naturalHeight || size) * ratio;
          const dx = (size - drawW) / 2;
          const dy = (size - drawH) / 2;
          ctx.drawImage(img, dx, dy, drawW, drawH);
          const dataUrl = canvas.toDataURL('image/png');
          cachedLogoDataUrl = dataUrl;
          resolve(dataUrl);
        } catch {
          resolve(null);
        }
      };

      img.onerror = () => {
        window.clearTimeout(timeout);
        resolve(null);
      };

      img.src = LOGO_URL;
    } catch {
      resolve(null);
    }
  });
}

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

/**
 * Membungkus HTML + Logo PNG ke dalam format MHTML resmi Microsoft Word (.doc)
 * sehingga logo tersemat langsung di dalam file Word (tidak hilang & tidak terblokir internet)
 * dan tata letak A4 persis seperti hasil unduhan PDF SITA.
 */
async function downloadWordDocumentWithLogo(title: string, bodyHtml: string, fileName: string): Promise<void> {
  const logoDataUrl = await getLogoPngDataUrl();
  const hasEmbeddedLogo = Boolean(logoDataUrl && logoDataUrl.startsWith('data:image/png;base64,'));
  const mhtmlLogoLocation = 'http://sita.darulabror.local/assets/logo.png';
  const imgSrc = hasEmbeddedLogo ? mhtmlLogoLocation : LOGO_URL;

  const htmlContent = `<html xmlns:v="urn:schemas-microsoft-com:vml"
xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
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
      margin: 36pt 38pt 36pt 38pt;
      mso-header-margin: 18pt;
      mso-footer-margin: 18pt;
    }
    div.Section1 { page: Section1; width: 519pt; margin: 0 auto; }
    body { font-family: Arial, Calibri, sans-serif; font-size: 9.5pt; color: #1F2937; margin: 0; padding: 0; background: #FFFFFF; }
    p { margin: 0; padding: 0; mso-para-margin-top: 0pt; mso-para-margin-bottom: 0pt; }
    table.kop-table { width: 519pt; table-layout: fixed; border-collapse: collapse; margin: 0 auto 14pt auto; }
    table.kop-table td { border: none; border-bottom: 3pt double #1F2937; vertical-align: middle; padding: 0 0 10pt 0; }
    .kop-title { font-family: Arial, Helvetica, sans-serif; font-size: 16pt; font-weight: bold; color: #064E3B; letter-spacing: 1.5pt; text-transform: uppercase; line-height: 1.2; }
    .kop-sub { font-size: 9.5pt; font-weight: bold; color: #1F2937; letter-spacing: 0.3pt; margin-top: 2pt; line-height: 1.25; }
    .kop-addr { font-size: 7.5pt; color: #6B7280; margin-top: 2pt; line-height: 1.25; }
    .doc-header { text-align: center; margin-bottom: 14pt; }
    .doc-title { font-size: 11.5pt; font-weight: bold; text-decoration: underline; text-transform: uppercase; color: #111827; line-height: 1.3; }
    .doc-period { font-size: 9pt; font-weight: bold; color: #374151; margin-top: 3pt; }
    .doc-submeta { font-size: 8pt; color: #4B5563; margin-top: 2pt; }
    table.data-table { width: 519pt; table-layout: fixed; border-collapse: collapse; font-size: 9pt; margin-top: 6pt; }
    table.data-table th { background-color: #F3F4F6; color: #374151; border: 0.75pt solid #D1D5DB; padding: 6.5pt 5pt; font-weight: bold; text-align: center; vertical-align: middle; }
    table.data-table td { border: 0.75pt solid #D1D5DB; padding: 6pt 5pt; vertical-align: middle; color: #1F2937; word-wrap: break-word; }
    .th-hadir { background-color: #F0FDF4 !important; color: #15803D !important; }
    .td-hadir { background-color: #F0FDF4; color: #15803D; font-weight: bold; text-align: center; }
    .th-sakit { background-color: #FFFBEB !important; color: #B45309 !important; }
    .td-sakit { background-color: #FFFBEB; color: #B45309; text-align: center; }
    .th-izin { background-color: #F0F9FF !important; color: #0369A1 !important; }
    .td-izin { background-color: #F0F9FF; color: #0369A1; text-align: center; }
    .th-alpha { background-color: #FFF1F2 !important; color: #BE123C !important; }
    .td-alpha { background-color: #FFF1F2; color: #BE123C; text-align: center; }
    .th-late { background-color: #FFFBEB !important; color: #B45309 !important; }
    .td-late { background-color: #FFFBEB; color: #B45309; font-weight: bold; text-align: center; }
    .th-pct { color: #4338CA !important; font-weight: bold; }
    .td-pct { background-color: #EEF2FF; color: #4338CA; font-weight: bold; text-align: center; }
    .text-center { text-align: center; }
    .text-left { text-align: left; }
    .font-bold { font-weight: bold; }
    .section-subtitle { font-size: 9.5pt; font-weight: bold; color: #1F2937; margin-top: 14pt; margin-bottom: 4pt; }
    .note-text { font-size: 8pt; color: #6B7280; font-style: italic; margin-top: 6pt; }
    table.sig-table { width: 519pt; table-layout: fixed; border-collapse: collapse; margin-top: 32pt; font-size: 9.5pt; page-break-inside: avoid; }
    table.sig-table td { border: none; text-align: center; vertical-align: top; padding: 2pt 8pt; }
    .sig-city { font-size: 9.5pt; color: #4B5563; }
    .sig-role { font-size: 9.5pt; font-weight: bold; color: #1F2937; }
    .sig-sub { font-size: 8.5pt; font-weight: bold; color: #6B7280; margin-top: 2pt; }
  </style>
</head>
<body>
  <div class="Section1">
    <table class="kop-table">
      <tr>
        <td style="width:58pt;text-align:left;">
          <img src="${imgSrc}" width="56" height="56" style="width:42pt;height:42pt;" alt="Logo Darul Abror" />
        </td>
        <td style="width:403pt;text-align:center;padding-left:6pt;padding-right:6pt;">
          <p class="kop-title">PONPES DARUL ABROR IBS</p>
          <p class="kop-sub">Lajnah Tahfidz Al-Qur&#39;an</p>
          <p class="kop-addr">Jl. Raya Samarang No.216, Mekarwangi, Kec. Tarogong Kaler, Kabupaten Garut, Jawa Barat 44151</p>
        </td>
        <td style="width:58pt;">&nbsp;</td>
      </tr>
    </table>
    ${bodyHtml}
  </div>
</body>
</html>`;

  if (hasEmbeddedLogo && logoDataUrl) {
    const base64Data = logoDataUrl.split(',')[1] || '';
    const wrappedBase64 = base64Data.replace(/(.{76})/g, '$1\r\n');
    const boundary = '----=_NextPart_SITA_DarulAbror_Doc_Boundary';

    const mhtml = [
      'MIME-Version: 1.0',
      `Content-Type: multipart/related; boundary="${boundary}"; type="text/html"`,
      '',
      `--${boundary}`,
      'Content-Location: http://sita.darulabror.local/document.htm',
      'Content-Transfer-Encoding: quoted-printable',
      'Content-Type: text/html; charset="utf-8"',
      '',
      encodeQuotedPrintableUtf8(htmlContent),
      '',
      `--${boundary}`,
      `Content-Location: ${mhtmlLogoLocation}`,
      'Content-Transfer-Encoding: base64',
      'Content-Type: image/png',
      '',
      wrappedBase64,
      '',
      `--${boundary}--`,
      ''
    ].join('\r\n');

    triggerBlobDownload(mhtml, fileName, 'application/msword;charset=utf-8');
    return;
  }

  triggerBlobDownload('\uFEFF' + htmlContent, fileName, 'application/msword;charset=utf-8');
}

/**
 * Encode UTF-8 string ke Quoted-Printable MHTML agar karakter Arab/Indonesia tampil murni di semua versi MS Word.
 */
function encodeQuotedPrintableUtf8(str: string): string {
  const utf8Bytes = new TextEncoder().encode(str);
  let out = '';
  let lineLen = 0;

  const pushChunk = (chunk: string) => {
    if (lineLen + chunk.length > 73) {
      out += '=\r\n';
      lineLen = 0;
    }
    out += chunk;
    lineLen += chunk.length;
  };

  for (let i = 0; i < utf8Bytes.length; i++) {
    const b = utf8Bytes[i];
    if (b === 13 && utf8Bytes[i + 1] === 10) {
      out += '\r\n';
      lineLen = 0;
      i++;
      continue;
    }
    if (b === 10) {
      out += '\r\n';
      lineLen = 0;
      continue;
    }
    if ((b >= 33 && b <= 60) || (b >= 62 && b <= 126) || b === 9 || b === 32) {
      // Hindari spasi/tab tepat di ujung baris tanpa encoding
      if ((b === 32 || b === 9) && (i + 1 >= utf8Bytes.length || utf8Bytes[i + 1] === 10 || utf8Bytes[i + 1] === 13)) {
        pushChunk('=' + b.toString(16).toUpperCase().padStart(2, '0'));
      } else {
        pushChunk(String.fromCharCode(b));
      }
    } else {
      pushChunk('=' + b.toString(16).toUpperCase().padStart(2, '0'));
    }
  }
  return out;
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
// 1. EKSPOR LAPORAN ABSENSI GURU (PERSIS LAYOUT PDF + LOGO)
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

export async function downloadTeacherAttendanceWord(params: {
  title?: string;
  periodLabel: string;
  mode: 'recap' | 'daily';
  maxAttendanceNote?: string;
  rows: TeacherAttendanceExportRow[];
  lateDetails?: LateDetailExportRow[];
}): Promise<void> {
  const docTitle =
    params.title ||
    (params.mode === 'daily'
      ? 'Daftar Kehadiran Harian Guru Halaqah'
      : 'Laporan Kehadiran & Rekapitulasi Guru Halaqah');

  // Persis seperti tampilan PDF di ReportsView (8 kolom pada mode rekap, warna aksen lembut per status)
  const tableHtml =
    params.mode === 'daily'
      ? `<table class="data-table">
          <thead>
            <tr>
              <th style="width:28pt;">No</th>
              <th style="text-align:left;">Nama Guru</th>
              <th style="width:82pt;">Kontak</th>
              <th style="width:74pt;" class="th-hadir">Status Kehadiran</th>
              <th style="width:68pt;">Status Acc</th>
              <th style="width:118pt;text-align:left;">Keterangan / Alasan</th>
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
              <th style="width:30pt;">No</th>
              <th style="text-align:left;">Nama Guru</th>
              <th style="width:46pt;" class="th-hadir">Hadir</th>
              <th style="width:46pt;" class="th-sakit">Sakit</th>
              <th style="width:46pt;" class="th-izin">Izin</th>
              <th style="width:46pt;" class="th-alpha">Alpha</th>
              <th style="width:58pt;" class="th-late">Terlambat</th>
              <th style="width:66pt;" class="th-pct">Persentase</th>
            </tr>
          </thead>
          <tbody>
            ${
              params.rows.length === 0
                ? `<tr><td colspan="8" class="text-center">Tidak ada data guru.</td></tr>`
                : params.rows
                    .map(
                      (r, i) => `<tr>
                        <td class="text-center">${i + 1}</td>
                        <td class="font-bold">${escHtml(r.name)}</td>
                        <td class="td-hadir">${r.present}</td>
                        <td class="td-sakit">${r.sick}</td>
                        <td class="td-izin">${r.permission}</td>
                        <td class="td-alpha">${r.alpha}</td>
                        <td class="td-late">${r.lateCount}x</td>
                        <td class="td-pct">${r.percentage !== null ? `${r.percentage}%` : '-'}</td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>`;

  const bodyHtml = `
    <div class="doc-header">
      <p class="doc-title">${escHtml(docTitle)}</p>
      <p class="doc-period">${escHtml(params.periodLabel)}</p>
    </div>
    ${tableHtml}
    ${params.maxAttendanceNote ? `<p class="note-text">${escHtml(params.maxAttendanceNote)}</p>` : ''}
    <table class="sig-table">
      <tr>
        <td style="width:58%;">&nbsp;</td>
        <td style="width:42%;">
          <p class="sig-city">Garut, ${escHtml(formatTodayIndo())}</p>
          <p style="margin:0;line-height:36pt;font-size:1pt;">&nbsp;</p>
          <p class="sig-role">Kabag Tahfiz Al Qur&#39;an</p>
          <p class="sig-sub">Ma&#39;had Darul Abror IBS</p>
        </td>
      </tr>
    </table>`;

  await downloadWordDocumentWithLogo(
    docTitle,
    bodyHtml,
    `Laporan_Absensi_Guru_${sanitizeSlug(params.periodLabel)}.doc`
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
  const docTitle =
    params.title ||
    (params.mode === 'daily'
      ? 'DAFTAR KEHADIRAN HARIAN GURU HALAQAH'
      : 'LAPORAN KEHADIRAN & REKAPITULASI GURU HALAQAH');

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
    `Laporan_Absensi_Guru_${sanitizeSlug(params.periodLabel)}.xls`,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

// ============================================================================
// 2. EKSPOR LAPORAN ABSENSI SANTRI (PERSIS LAYOUT PDF + LOGO)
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
  sabaqCount?: number;
  sabqiCount?: number;
  manzilCount?: number;
  avgScore?: number;
  predikat?: string;
  lastAchievement?: string;
}

export async function downloadStudentAttendanceWord(params: {
  title?: string;
  periodLabel: string;
  mode: 'recap' | 'daily' | 'hafalan_recap';
  teacherLabel?: string;
  filterSummary?: string;
  rows: StudentAttendanceExportRow[];
  singleStudentRecords?: TahfidzRecord[];
}): Promise<void> {
  const docTitle =
    params.title ||
    (params.mode === 'daily'
      ? 'Daftar Kehadiran Harian Santri'
      : params.mode === 'hafalan_recap'
        ? 'Laporan Rekapitulasi Tahfidz Santri'
        : 'Laporan Rekapitulasi Kehadiran Santri');

  let tableHtml = '';
  if (params.mode === 'daily') {
    tableHtml = `<table class="data-table">
      <thead>
        <tr>
          <th style="width:28pt;">No</th>
          <th style="width:54pt;">NIS</th>
          <th style="text-align:left;">Nama Santri</th>
          <th style="width:48pt;">Kelas</th>
          <th style="width:86pt;">Halaqah</th>
          <th style="width:82pt;" class="th-hadir">Status Kehadiran</th>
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
    // Persis 9 kolom seperti PDF Laporan Rekapitulasi Tahfidz Santri di ReportsView
    tableHtml = `<table class="data-table">
      <thead>
        <tr>
          <th style="width:26pt;">No</th>
          <th style="text-align:left;">Nama Santri</th>
          <th style="width:40pt;">Kelas</th>
          <th style="width:52pt;" class="th-hadir">Sabaq (Ziyadah)</th>
          <th style="width:52pt;" class="th-izin">Sabqi (Murojaah)</th>
          <th style="width:48pt;" class="th-sakit">Manzil (Juz)</th>
          <th style="width:48pt;">Rata-rata Nilai</th>
          <th style="width:52pt;" class="th-pct">Predikat</th>
          <th style="width:92pt;text-align:left;">Hafalan Terakhir</th>
        </tr>
      </thead>
      <tbody>
        ${
          params.rows.length === 0
            ? `<tr><td colspan="9" class="text-center">Tidak ada data santri.</td></tr>`
            : params.rows
                .map(
                  (r, i) => `<tr>
                    <td class="text-center">${i + 1}</td>
                    <td class="font-bold">${escHtml(r.name)}</td>
                    <td class="text-center">${escHtml(r.className)}</td>
                    <td class="td-hadir">${r.sabaqCount ?? 0}x</td>
                    <td class="td-izin font-bold">${r.sabqiCount ?? 0}x</td>
                    <td class="td-sakit font-bold">${r.manzilCount ?? 0}x</td>
                    <td class="text-center">${r.avgScore && r.avgScore > 0 ? r.avgScore.toFixed(1) : '-'}</td>
                    <td class="td-pct">${escHtml(r.predikat || '-')}</td>
                    <td>${escHtml(r.lastAchievement || '-')}</td>
                  </tr>`
                )
                .join('')
        }
      </tbody>
    </table>`;
  } else {
    // Persis 8 kolom seperti PDF Laporan Rekapitulasi Kehadiran Santri di ReportsView
    tableHtml = `<table class="data-table">
      <thead>
        <tr>
          <th style="width:30pt;">No</th>
          <th style="text-align:left;">Nama Santri</th>
          <th style="width:48pt;">Kelas</th>
          <th style="width:48pt;" class="th-hadir">Hadir</th>
          <th style="width:48pt;" class="th-sakit">Sakit</th>
          <th style="width:48pt;" class="th-izin">Izin</th>
          <th style="width:48pt;" class="th-alpha">Alpha</th>
          <th style="width:66pt;" class="th-pct">Persentase</th>
        </tr>
      </thead>
      <tbody>
        ${
          params.rows.length === 0
            ? `<tr><td colspan="8" class="text-center">Tidak ada data santri.</td></tr>`
            : params.rows
                .map(
                  (r, i) => `<tr>
                    <td class="text-center">${i + 1}</td>
                    <td class="font-bold">${escHtml(r.name)}</td>
                    <td class="text-center">${escHtml(r.className || '-')}</td>
                    <td class="td-hadir">${r.present}</td>
                    <td class="td-sakit">${r.sick}</td>
                    <td class="td-izin">${r.permission}</td>
                    <td class="td-alpha">${r.alpha}</td>
                    <td class="td-pct">${r.percentage !== null ? `${r.percentage}%` : '-'}</td>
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
              <th style="text-align:left;">Hafalan</th>
              <th style="width:75pt;">Predikat</th>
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

  // Blok tanda tangan persis seperti PDF ReportsView:
  // - Laporan Absen Santri: 1 kolom kanan (Kabag Tahfiz Al Qur'an — Ma'had Darul Abror IBS)
  // - Capaian Hafalan: 2 kolom (Mengetahui Kabag Tahfiz + Guru Halaqah)
  const signatureHtml =
    params.mode === 'hafalan_recap'
      ? `<table class="sig-table">
          <tr>
            <td style="width:50%;">
              <p class="sig-city">Mengetahui,</p>
              <p style="margin:0;line-height:42pt;font-size:1pt;">&nbsp;</p>
              <p class="sig-role" style="text-decoration:underline;">...................................</p>
              <p class="sig-sub">Kabag Tahfiz Al Qur&#39;an</p>
            </td>
            <td style="width:50%;">
              <p class="sig-city">Garut, ${escHtml(formatTodayIndo())}</p>
              <p style="margin:0;line-height:42pt;font-size:1pt;">&nbsp;</p>
              <p class="sig-role" style="text-decoration:underline;">${escHtml(params.teacherLabel || 'Guru Halaqah')}</p>
              <p class="sig-sub">Guru Halaqah</p>
            </td>
          </tr>
        </table>`
      : `<table class="sig-table">
          <tr>
            <td style="width:58%;">&nbsp;</td>
            <td style="width:42%;">
              <p class="sig-city">Garut, ${escHtml(formatTodayIndo())}</p>
              <p style="margin:0;line-height:36pt;font-size:1pt;">&nbsp;</p>
              <p class="sig-role">Kabag Tahfiz Al Qur&#39;an</p>
              <p class="sig-sub">Ma&#39;had Darul Abror IBS</p>
            </td>
          </tr>
        </table>`;

  const bodyHtml = `
    <div class="doc-header">
      <p class="doc-title">${escHtml(docTitle)}</p>
      <p class="doc-period">${escHtml(params.periodLabel)}</p>
      ${
        params.teacherLabel || params.filterSummary
          ? `<p class="doc-submeta">${params.teacherLabel ? `Ustadz/Halaqah: ${escHtml(params.teacherLabel)}` : ''}${params.teacherLabel && params.filterSummary ? ' &bull; ' : ''}${params.filterSummary ? escHtml(params.filterSummary) : ''}</p>`
          : ''
      }
    </div>
    ${tableHtml}
    ${singleRecordsHtml}
    ${signatureHtml}`;

  const filePrefix = params.mode === 'hafalan_recap' ? 'Laporan_Tahfidz_Santri' : 'Laporan_Absensi_Santri';
  await downloadWordDocumentWithLogo(docTitle, bodyHtml, `${filePrefix}_${sanitizeSlug(params.periodLabel)}.doc`);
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
  const filePrefix = params.mode === 'hafalan_recap' ? 'Laporan_Tahfidz_Santri' : 'Laporan_Absensi_Santri';
  triggerBlobDownload(
    '\uFEFF' + xml,
    `${filePrefix}_${sanitizeSlug(params.periodLabel)}.xls`,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

// ============================================================================
// 3. DIRECT EXPORT DARI MENU "ABSENSI SANTRI" & "ABSENSI GURU" (PDF / WORD / EXCEL)
// ============================================================================
export async function exportDirectAttendanceFromMenu(params: {
  format: 'pdf' | 'word' | 'excel';
  scope: 'daily' | 'monthly';
  type: 'student' | 'teacher';
  date: string;
  session: 'pagi' | 'malam';
  user: User;
  students: Student[];
  users: User[];
  attendance: Attendance[];
  openRequests?: AttendanceOpenRequest[];
  searchQuery?: string;
}): Promise<void> {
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

    const teacherLabel = user.role === 'teacher' ? user.name : 'Semua Halaqah';

    if (format === 'word') {
      await downloadStudentAttendanceWord({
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

    const logoDataUrl = await getLogoPngDataUrl();
    generateDirectAttendancePdf({
      logoDataUrl,
      docTitle: scope === 'daily' ? 'DAFTAR KEHADIRAN HARIAN SANTRI' : 'LAPORAN REKAPITULASI KEHADIRAN SANTRI',
      periodLabel,
      subMeta: `Ustadz/Halaqah: ${teacherLabel}`,
      headers:
        scope === 'daily'
          ? ['No', 'NIS', 'Nama Santri', 'Kelas', 'Halaqah', 'Status']
          : ['No', 'Nama Santri', 'Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Persentase'],
      colWidths:
        scope === 'daily'
          ? [10, 22, 68, 20, 35, 31]
          : [11, 75, 20, 15, 15, 15, 15, 20],
      rows: rows.map((r, idx) =>
        scope === 'daily'
          ? [String(idx + 1), r.nis, r.name, r.className, r.halaqah, r.dailyStatus || 'Belum Absen']
          : [
              String(idx + 1),
              r.name,
              r.className,
              String(r.present),
              String(r.sick),
              String(r.permission),
              String(r.alpha),
              r.percentage !== null ? `${r.percentage}%` : '-'
            ]
      ),
      signerLabel: "Kabag Tahfiz Al Qur'an",
      fileName: `Laporan_Absensi_Santri_${sanitizeSlug(periodLabel)}.pdf`
    });
    return;
  }

  // TEACHER ATTENDANCE
  const visibleTeachers = user.role === 'teacher' ? [user] : users.filter(u => u.role === 'teacher');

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
        r => cleanSubId(r.teacherId) === cleanSubId(t.id) && r.status === 'approved' && (aStartsWith(r.date, monthPrefix))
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
      ? '* Catatan: Persentase kehadiran dihitung berdasarkan target kehadiran maksimal (40 kali hadir per bulan). Kehadiran di atas target dihitung 100%.'
      : undefined;

  if (format === 'word') {
    await downloadTeacherAttendanceWord({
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

  const logoDataUrl = await getLogoPngDataUrl();
  generateDirectAttendancePdf({
    logoDataUrl,
    docTitle: scope === 'daily' ? 'DAFTAR KEHADIRAN HARIAN GURU HALAQAH' : 'LAPORAN KEHADIRAN & REKAPITULASI GURU HALAQAH',
    periodLabel,
    footnote: maxNote,
    headers:
      scope === 'daily'
        ? ['No', 'Nama Guru', 'Kontak', 'Status', 'Acc', 'Keterangan']
        : ['No', 'Nama Guru', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Terlambat', 'Persentase'],
    colWidths:
      scope === 'daily'
        ? [10, 58, 32, 24, 24, 38]
        : [11, 77, 15, 15, 15, 15, 18, 20],
    rows: teacherRows.map((r, idx) =>
      scope === 'daily'
        ? [String(idx + 1), r.name, r.phone, r.dailyStatus || 'Belum Absen', r.approvalStatus || '-', r.lateReason || '-']
        : [
            String(idx + 1),
            r.name,
            String(r.present),
            String(r.sick),
            String(r.permission),
            String(r.alpha),
            `${r.lateCount}x`,
            r.percentage !== null ? `${r.percentage}%` : '-'
          ]
    ),
    signerLabel: "Kabag Tahfiz Al Qur'an",
    fileName: `Laporan_Absensi_Guru_${sanitizeSlug(periodLabel)}.pdf`
  });
}

function aStartsWith(val: string | undefined, prefix: string): boolean {
  return Boolean(val && val.startsWith(prefix));
}

function generateDirectAttendancePdf(params: {
  logoDataUrl?: string | null;
  docTitle: string;
  periodLabel: string;
  subMeta?: string;
  footnote?: string;
  headers: string[];
  colWidths: number[];
  rows: string[][];
  signerLabel: string;
  fileName: string;
}): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const marginX = 12;
  let y = 14;

  const drawHeader = (isFirstPage: boolean) => {
    if (isFirstPage) {
      if (params.logoDataUrl) {
        try {
          pdf.addImage(params.logoDataUrl, 'PNG', marginX + 2, y - 2, 18, 18);
        } catch {}
      }
      pdf.setTextColor(6, 78, 59);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      pdf.text('PONPES DARUL ABROR IBS', 105, y + 4, { align: 'center' });

      pdf.setTextColor(31, 41, 55);
      pdf.setFontSize(9.5);
      pdf.text("Lajnah Tahfidz Al-Qur'an", 105, y + 9, { align: 'center' });

      pdf.setTextColor(107, 114, 128);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.text('Jl. Raya Samarang No.216, Mekarwangi, Kec. Tarogong Kaler, Kabupaten Garut, Jawa Barat 44151', 105, y + 13.5, { align: 'center' });

      y += 18;
      pdf.setDrawColor(31, 41, 55);
      pdf.setLineWidth(0.7);
      pdf.line(marginX, y, 210 - marginX, y);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, y + 1, 210 - marginX, y + 1);
      y += 8;

      pdf.setTextColor(17, 24, 39);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(params.docTitle, 105, y, { align: 'center' });
      const titleWidth = pdf.getTextWidth(params.docTitle);
      pdf.setLineWidth(0.35);
      pdf.line(105 - titleWidth / 2, y + 1, 105 + titleWidth / 2, y + 1);

      y += 5;
      pdf.setTextColor(55, 65, 81);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.8);
      pdf.text(params.periodLabel, 105, y, { align: 'center' });

      if (params.subMeta) {
        y += 4.2;
        pdf.setFontSize(8);
        pdf.setTextColor(107, 114, 128);
        pdf.text(params.subMeta, 105, y, { align: 'center' });
      }
      y += 6;
    }

    // Table Header
    pdf.setDrawColor(209, 213, 219);
    pdf.setLineWidth(0.25);
    let x = marginX;
    const hHeight = 8;
    params.headers.forEach((h, i) => {
      const w = params.colWidths[i];
      if (h === 'Hadir') pdf.setFillColor(240, 253, 244);
      else if (h === 'Sakit' || h === 'Terlambat') pdf.setFillColor(255, 251, 235);
      else if (h === 'Izin') pdf.setFillColor(240, 249, 255);
      else if (h === 'Alpha') pdf.setFillColor(255, 241, 242);
      else pdf.setFillColor(243, 244, 246);

      pdf.rect(x, y, w, hHeight, 'FD');
      pdf.setTextColor(31, 41, 55);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.text(h, x + w / 2, y + 5.2, { align: 'center' });
      x += w;
    });
    y += hHeight;
  };

  drawHeader(true);

  const rowHeight = 7;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);

  if (params.rows.length === 0) {
    const totalW = params.colWidths.reduce((a, b) => a + b, 0);
    pdf.rect(marginX, y, totalW, rowHeight);
    pdf.text('Tidak ada data.', 105, y + 4.6, { align: 'center' });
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
        const colName = params.headers[i];
        if (colName === 'Hadir') pdf.setFillColor(240, 253, 244);
        else if (colName === 'Sakit' || colName === 'Terlambat') pdf.setFillColor(255, 251, 235);
        else if (colName === 'Izin') pdf.setFillColor(240, 249, 255);
        else if (colName === 'Alpha') pdf.setFillColor(255, 241, 242);
        else if (colName === 'Persentase') pdf.setFillColor(238, 242, 255);
        else pdf.setFillColor(255, 255, 255);

        pdf.setDrawColor(209, 213, 219);
        pdf.rect(x, y, w, rowHeight, 'FD');
        pdf.setTextColor(31, 41, 55);

        const text = String(cell ?? '-');
        const truncated = text.length > Math.floor(w / 1.85) ? text.slice(0, Math.max(4, Math.floor(w / 1.85) - 1)) + '…' : text;
        const isLeftAlign = colName?.startsWith('Nama') || colName === 'Keterangan';
        if (colName === 'Hadir' || colName === 'Persentase' || colName === 'Terlambat' || colName?.startsWith('Nama')) {
          pdf.setFont('helvetica', colName?.startsWith('Nama') ? 'normal' : 'bold');
        } else {
          pdf.setFont('helvetica', 'normal');
        }

        if (isLeftAlign) {
          pdf.text(truncated, x + 2, y + 4.6);
        } else {
          pdf.text(truncated, x + w / 2, y + 4.6, { align: 'center' });
        }
        x += w;
      });
      y += rowHeight;
    }
  }

  if (params.footnote) {
    y += 4.5;
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(7.2);
    pdf.setTextColor(107, 114, 128);
    pdf.text(params.footnote, marginX, y);
  }

  if (y + 32 > 282) {
    pdf.addPage('a4', 'p');
    y = 20;
  } else {
    y += 12;
  }

  pdf.setTextColor(75, 85, 99);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  pdf.text(`Garut, ${formatTodayIndo()}`, 162, y, { align: 'center' });
  y += 16;
  pdf.setTextColor(31, 41, 55);
  pdf.setFont('helvetica', 'bold');
  pdf.text(params.signerLabel, 162, y, { align: 'center' });
  y += 4.5;
  pdf.setTextColor(107, 114, 128);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text("Ma'had Darul Abror IBS", 162, y, { align: 'center' });

  pdf.save(params.fileName);
}
