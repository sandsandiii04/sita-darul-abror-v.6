// services/ukjExportService.ts
// Layanan Ekspor Data Nilai UKJ (PDF Landscape, Word .doc MHTML ber-Logo, Excel .xls SpreadsheetML)
// SITA — Pondok Pesantren Darul Abror IBS

import { jsPDF } from 'jspdf';
import { LOGO_URL } from '../constants';
import { Student, UkjColumn, UkjScore } from '../types';
import { sanitizeFormulaInjection } from './finalRecapExportService';

let cachedLogoDataUrl: string | null = null;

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
          if (!ctx) return resolve(null);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, size, size);
          const ratio = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
          const w = (img.naturalWidth || size) * ratio;
          const h = (img.naturalHeight || size) * ratio;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          cachedLogoDataUrl = canvas.toDataURL('image/png');
          resolve(cachedLogoDataUrl);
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
  return String(sanitizeFormulaInjection(val ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSlug(raw: string): string {
  return (
    String(raw || 'UKJ')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 60) || 'UKJ'
  );
}

function triggerBlobDownload(content: string | Blob, filename: string, mimeType: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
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

function formatScoreVal(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function formatAvgVal(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '-';
  return val.toFixed(2);
}

export interface UkjExportParams {
  filterLabel: string;
  students: Student[];
  columns: UkjColumn[];
  scoreLookup: Map<string, UkjScore>; // key: `${studentId}_${columnId}`
}

function computeRowStats(studentId: string, columns: UkjColumn[], scoreLookup: Map<string, UkjScore>) {
  let sum = 0;
  let count = 0;
  for (const col of columns) {
    const sc = scoreLookup.get(`${studentId}_${col.id}`);
    if (sc && !Number.isNaN(Number(sc.score))) {
      sum += Number(sc.score);
      count++;
    }
  }
  return {
    juzCount: count,
    average: count > 0 ? sum / count : null
  };
}

export function downloadUkjExcel(params: UkjExportParams): void {
  const { filterLabel, students, columns, scoreLookup } = params;

  const colDefs = [
    '<Column ss:Width="34"/>',
    '<Column ss:Width="65"/>',
    '<Column ss:Width="185"/>',
    '<Column ss:Width="52"/>',
    '<Column ss:Width="90"/>',
    ...columns.map(() => '<Column ss:Width="52"/>'),
    '<Column ss:Width="58"/>',
    '<Column ss:Width="70"/>'
  ].join('');

  const headerCells = [
    'No',
    'NIS',
    'Nama Santri',
    'Kelas',
    'Halaqah',
    ...columns.map(c => c.label),
    'Jml Juz',
    'Rata-rata'
  ]
    .map(h => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escXml(h)}</Data></Cell>`)
    .join('');

  const dataRows = students
    .map((st, idx) => {
      const stats = computeRowStats(st.id, columns, scoreLookup);
      const scoreCells = columns
        .map(col => {
          const sc = scoreLookup.get(`${st.id}_${col.id}`);
          if (!sc || Number.isNaN(Number(sc.score))) {
            return `<Cell ss:StyleID="CenterBorder"><Data ss:Type="String"></Data></Cell>`;
          }
          return `<Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${Number(sc.score)}</Data></Cell>`;
        })
        .join('');

      const avgCell =
        stats.average !== null
          ? `<Cell ss:StyleID="AvgCell"><Data ss:Type="Number">${Number(stats.average.toFixed(2))}</Data></Cell>`
          : `<Cell ss:StyleID="CenterBorder"><Data ss:Type="String">-</Data></Cell>`;

      return `<Row>
        <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${idx + 1}</Data></Cell>
        <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(st.nis || '-')}</Data></Cell>
        <Cell ss:StyleID="CellBorder"><Data ss:Type="String">${escXml(st.name)}</Data></Cell>
        <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(st.class || '-')}</Data></Cell>
        <Cell ss:StyleID="CenterBorder"><Data ss:Type="String">${escXml(st.halaqah || '-')}</Data></Cell>
        ${scoreCells}
        <Cell ss:StyleID="CenterBorder"><Data ss:Type="Number">${stats.juzCount}</Data></Cell>
        ${avgCell}
      </Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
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
  <Style ss:ID="Title"><Font ss:FontName="Calibri" ss:Size="13" ss:Bold="1" ss:Color="#064E3B"/></Style>
  <Style ss:ID="Subtitle"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F172A"/></Style>
  <Style ss:ID="Meta"><Font ss:FontName="Calibri" ss:Size="9.5" ss:Italic="1" ss:Color="#475569"/></Style>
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
  <Style ss:ID="AvgCell">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#065F46"/>
   <Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Rekap Nilai UKJ">
  <Table>
   ${colDefs}
   <Row><Cell ss:StyleID="Title"><Data ss:Type="String">PONPES DARUL ABROR IBS — LAJNAH TAHFIDZ AL-QUR&apos;AN</Data></Cell></Row>
   <Row><Cell ss:StyleID="Subtitle"><Data ss:Type="String">REKAPITULASI DATA NILAI UKJ (UJIAN KENAIKAN JUZ)</Data></Cell></Row>
   <Row><Cell ss:StyleID="Meta"><Data ss:Type="String">Cakupan: ${escXml(filterLabel)} | Total Santri: ${students.length}</Data></Cell></Row>
   <Row ss:Index="5">${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;

  triggerBlobDownload(
    '\uFEFF' + xml,
    `Data_Nilai_UKJ_${sanitizeSlug(filterLabel)}.xls`,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

export async function downloadUkjWord(params: UkjExportParams): Promise<void> {
  const { filterLabel, students, columns, scoreLookup } = params;
  const logoDataUrl = await getLogoPngDataUrl();
  const hasLogo = Boolean(logoDataUrl && logoDataUrl.startsWith('data:image/png;base64,'));
  const logoLoc = 'http://sita.darulabror.local/assets/logo.png';
  const imgSrc = hasLogo ? logoLoc : LOGO_URL;
  const todayStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const thCols = columns.map(c => `<th style="font-size:7pt;">${escHtml(c.label)}</th>`).join('');
  const bodyRows =
    students.length === 0
      ? `<tr><td colspan="${columns.length + 5}" style="text-align:center;">Tidak ada data santri.</td></tr>`
      : students
          .map((st, idx) => {
            const stats = computeRowStats(st.id, columns, scoreLookup);
            const tds = columns
              .map(c => {
                const sc = scoreLookup.get(`${st.id}_${c.id}`);
                return `<td style="text-align:center;font-size:7pt;">${escHtml(formatScoreVal(sc?.score))}</td>`;
              })
              .join('');
            return `<tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td style="font-weight:bold;">${escHtml(st.name)}</td>
              <td style="text-align:center;">${escHtml(st.class || '-')}</td>
              ${tds}
              <td style="text-align:center;font-weight:bold;">${stats.juzCount}</td>
              <td style="text-align:center;font-weight:bold;background:#ECFDF5;color:#065F46;">${formatAvgVal(stats.average)}</td>
            </tr>`;
          })
          .join('');

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
  <title>Rekap Data Nilai UKJ</title>
  <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
  <style>
    @page Section1 {
      size: 841.9pt 595.3pt;
      mso-page-orientation: landscape;
      margin: 28pt 28pt 28pt 28pt;
    }
    div.Section1 { page: Section1; width: 785pt; margin: 0 auto; }
    body { font-family: Arial, Calibri, sans-serif; font-size: 8pt; color: #1F2937; margin: 0; }
    p { margin: 0; }
    table.kop { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
    table.kop td { border: none; border-bottom: 2.5pt double #1F2937; padding-bottom: 6pt; vertical-align: middle; }
    table.grid { width: 100%; border-collapse: collapse; font-size: 7.5pt; margin-top: 6pt; }
    table.grid th { background: #F3F4F6; color: #1F2937; border: 0.6pt solid #9CA3AF; padding: 4pt 2pt; text-align: center; font-weight: bold; }
    table.grid td { border: 0.5pt solid #D1D5DB; padding: 3.5pt 3pt; vertical-align: middle; }
  </style>
</head>
<body>
  <div class="Section1">
    <table class="kop">
      <tr>
        <td style="width:55pt;"><img src="${imgSrc}" width="48" height="48" style="width:38pt;height:38pt;" alt="Logo" /></td>
        <td style="text-align:center;">
          <p style="font-size:14pt;font-weight:bold;color:#064E3B;letter-spacing:1pt;">PONPES DARUL ABROR IBS</p>
          <p style="font-size:9pt;font-weight:bold;color:#1F2937;">Lajnah Tahfidz Al-Qur&#39;an</p>
          <p style="font-size:7pt;color:#6B7280;">Jl. Raya Samarang No.216, Mekarwangi, Kec. Tarogong Kaler, Kabupaten Garut, Jawa Barat 44151</p>
        </td>
        <td style="width:55pt;">&nbsp;</td>
      </tr>
    </table>
    <div style="text-align:center;margin-bottom:8pt;">
      <p style="font-size:11pt;font-weight:bold;text-decoration:underline;">REKAPITULASI DATA NILAI UKJ</p>
      <p style="font-size:8.5pt;color:#374151;margin-top:2pt;">${escHtml(filterLabel)} &bull; Total Santri: ${students.length}</p>
    </div>
    <table class="grid">
      <thead>
        <tr>
          <th style="width:22pt;">No</th>
          <th style="width:125pt;text-align:left;">Nama Santri</th>
          <th style="width:30pt;">Kls</th>
          ${thCols}
          <th style="width:28pt;">Juz</th>
          <th style="width:36pt;background:#ECFDF5;color:#065F46;">Rata2</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-top:18pt;">
      <tr>
        <td style="width:72%;border:none;">&nbsp;</td>
        <td style="width:28%;border:none;text-align:center;font-size:8.5pt;">
          <p>Garut, ${escHtml(todayStr)}</p>
          <p style="line-height:30pt;">&nbsp;</p>
          <p style="font-weight:bold;">Kabag Tahfiz Al Qur&#39;an</p>
          <p style="font-size:7.5pt;color:#6B7280;">Ma&#39;had Darul Abror IBS</p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  if (hasLogo && logoDataUrl) {
    const base64Data = (logoDataUrl.split(',')[1] || '').replace(/(.{76})/g, '$1\r\n');
    const boundary = '----=_NextPart_SITA_UKJ_Doc_Boundary';
    const mhtml = [
      'MIME-Version: 1.0',
      `Content-Type: multipart/related; boundary="${boundary}"; type="text/html"`,
      '',
      `--${boundary}`,
      'Content-Location: http://sita.darulabror.local/ukj.htm',
      'Content-Transfer-Encoding: base64',
      'Content-Type: text/html; charset="utf-8"',
      '',
      btoa(unescape(encodeURIComponent(html))).replace(/(.{76})/g, '$1\r\n'),
      '',
      `--${boundary}`,
      `Content-Location: ${logoLoc}`,
      'Content-Transfer-Encoding: base64',
      'Content-Type: image/png',
      '',
      base64Data,
      '',
      `--${boundary}--`,
      ''
    ].join('\r\n');
    triggerBlobDownload(mhtml, `Data_Nilai_UKJ_${sanitizeSlug(filterLabel)}.doc`, 'application/msword;charset=utf-8');
    return;
  }

  triggerBlobDownload('\uFEFF' + html, `Data_Nilai_UKJ_${sanitizeSlug(filterLabel)}.doc`, 'application/msword;charset=utf-8');
}

export async function downloadUkjPdf(params: UkjExportParams): Promise<void> {
  const { filterLabel, students, columns, scoreLookup } = params;
  const logoDataUrl = await getLogoPngDataUrl();
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 10;
  const usableW = 297 - marginX * 2; // 277mm

  const fixedNoW = 8;
  const fixedNameW = 46;
  const fixedClassW = 11;
  const fixedJuzW = 10;
  const fixedAvgW = 13;
  const remainingW = usableW - (fixedNoW + fixedNameW + fixedClassW + fixedJuzW + fixedAvgW);
  const perColW = columns.length > 0 ? Math.max(7.5, remainingW / columns.length) : 12;

  let y = 12;

  const drawHeader = (isFirst: boolean) => {
    if (isFirst) {
      if (logoDataUrl) {
        try {
          pdf.addImage(logoDataUrl, 'PNG', marginX + 2, y - 1, 15, 15);
        } catch {}
      }
      pdf.setTextColor(6, 78, 59);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('PONPES DARUL ABROR IBS', 148.5, y + 4, { align: 'center' });
      pdf.setTextColor(31, 41, 55);
      pdf.setFontSize(9);
      pdf.text("Lajnah Tahfidz Al-Qur'an", 148.5, y + 8.5, { align: 'center' });
      pdf.setTextColor(107, 114, 128);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.text('Jl. Raya Samarang No.216, Mekarwangi, Kec. Tarogong Kaler, Kabupaten Garut, Jawa Barat 44151', 148.5, y + 12.5, { align: 'center' });

      y += 15.5;
      pdf.setDrawColor(31, 41, 55);
      pdf.setLineWidth(0.6);
      pdf.line(marginX, y, 297 - marginX, y);
      y += 6;
      pdf.setTextColor(17, 24, 39);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.text('REKAPITULASI DATA NILAI UKJ', 148.5, y, { align: 'center' });
      y += 4.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.2);
      pdf.text(`${filterLabel} • Total Santri: ${students.length}`, 148.5, y, { align: 'center' });
      y += 4.5;
    }

    const headers = ['No', 'Nama Santri', 'Kls', ...columns.map(c => c.label.replace(/^Juz\s+/i, 'J')), 'Juz', 'Rata2'];
    const widths = [fixedNoW, fixedNameW, fixedClassW, ...columns.map(() => perColW), fixedJuzW, fixedAvgW];

    let x = marginX;
    const hH = 7;
    pdf.setDrawColor(156, 163, 175);
    pdf.setLineWidth(0.2);
    headers.forEach((h, i) => {
      const w = widths[i];
      pdf.setFillColor(i === headers.length - 1 ? 236 : 243, i === headers.length - 1 ? 253 : 244, i === headers.length - 1 ? 245 : 246);
      pdf.rect(x, y, w, hH, 'FD');
      pdf.setTextColor(31, 41, 55);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.8);
      pdf.text(h, x + w / 2, y + 4.5, { align: 'center' });
      x += w;
    });
    y += hH;
  };

  drawHeader(true);

  const rowH = 5.8;
  const widths = [fixedNoW, fixedNameW, fixedClassW, ...columns.map(() => perColW), fixedJuzW, fixedAvgW];

  students.forEach((st, idx) => {
    if (y + rowH > 195) {
      pdf.addPage('a4', 'l');
      y = 12;
      drawHeader(false);
    }
    const stats = computeRowStats(st.id, columns, scoreLookup);
    const cells = [
      String(idx + 1),
      st.name,
      st.class || '-',
      ...columns.map(c => formatScoreVal(scoreLookup.get(`${st.id}_${c.id}`)?.score)),
      String(stats.juzCount),
      formatAvgVal(stats.average)
    ];

    let x = marginX;
    cells.forEach((val, i) => {
      const w = widths[i];
      if (i === cells.length - 1) pdf.setFillColor(236, 253, 245);
      else pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(209, 213, 219);
      pdf.rect(x, y, w, rowH, 'FD');
      pdf.setTextColor(i === cells.length - 1 ? 6 : 31, i === cells.length - 1 ? 95 : 41, i === cells.length - 1 ? 70 : 55);
      pdf.setFont('helvetica', i === cells.length - 1 ? 'bold' : 'normal');
      pdf.setFontSize(6.6);
      const txt = i === 1 && val.length > 27 ? val.slice(0, 26) + '…' : val;
      if (i === 1) {
        pdf.text(txt, x + 1.2, y + 3.9);
      } else {
        pdf.text(txt, x + w / 2, y + 3.9, { align: 'center' });
      }
      x += w;
    });
    y += rowH;
  });

  pdf.save(`Data_Nilai_UKJ_${sanitizeSlug(filterLabel)}.pdf`);
}
