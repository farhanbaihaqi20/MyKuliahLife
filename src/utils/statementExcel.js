import { getLocalDateString } from './formatters';

const IDR_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';
const PCT_FMT = '0.0%';

const ACCOUNT_TYPE_LABELS = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
  other: 'Lainnya'
};

const safeText = (val) => {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) return `'${str}`;
  return str;
};

const BORDER_LIGHT = {
  top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
};

const BORDER_HEADER_BOTTOM = {
  bottom: { style: 'medium', color: { argb: 'FF1665D8' } }
};

const FONT_FAMILY = 'Calibri';

const fillSolid = (argb) => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb }
});

const makeVisualBar = (ratio, maxLen = 14) => {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = clamped > 0 ? Math.max(1, Math.round(clamped * maxLen)) : 0;
  return '█'.repeat(filled) + '░'.repeat(Math.max(0, maxLen - filled));
};

const formatDateShort = (dateStr) => {
  const norm = getLocalDateString(dateStr);
  if (!norm) return '-';
  const [y, m, d] = norm.split('-').map(Number);
  if (!y || !m || !d) return norm;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[m - 1]} ${y}`;
};

/**
 * Generates and downloads a polished, multi-sheet Excel (.xlsx) financial statement
 * using dynamic import of ExcelJS so the initial app bundle stays slim.
 */
export async function exportStatementExcel({
  statementId,
  printTimestamp,
  periodLabel,
  profile = {},
  accounts = [],
  selectedAccount = null,
  summary,
  transactions = [],
  isTypeFiltered = false
}) {
  const ExcelMod = await import('exceljs');
  const ExcelJS = ExcelMod.default || ExcelMod;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'MyKuliahLife Financial OS';
  wb.created = new Date();
  wb.modified = new Date();
  wb.properties.date1904 = false;

  // ==========================================================================
  // SHEET 1: RINGKASAN EKSEKUTIF
  // ==========================================================================
  const wsSum = wb.addWorksheet('Ringkasan', {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  wsSum.columns = [
    { width: 4 },   // A spacer
    { width: 28 },  // B label / account / category
    { width: 16 },  // C type / count
    { width: 22 },  // D number / value
    { width: 14 },  // E status / pct
    { width: 22 },  // F visual bar / note
    { width: 4 }    // G spacer
  ];

  // Top Royal Blue Banner
  wsSum.mergeCells('B2:F2');
  const bannerTitle = wsSum.getCell('B2');
  bannerTitle.value = 'MYKULIAHLIFE — E-STATEMENT KEUANGAN';
  bannerTitle.font = { name: FONT_FAMILY, size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  bannerTitle.fill = fillSolid('FF1665D8');
  bannerTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsSum.getRow(2).height = 34;

  wsSum.mergeCells('B3:F3');
  const bannerSub = wsSum.getCell('B3');
  bannerSub.value = safeText(`Periode: ${periodLabel}  •  Ref: ${statementId}  •  Dicetak: ${printTimestamp}`);
  bannerSub.font = { name: FONT_FAMILY, size: 9.5, color: { argb: 'FFDBEAFE' } };
  bannerSub.fill = fillSolid('FF1254B7');
  bannerSub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsSum.getRow(3).height = 20;

  wsSum.getRow(4).height = 10;

  // Section 1: Informasi Pemilik
  const addSectionTitle = (ws, rowIdx, text) => {
    ws.mergeCells(`B${rowIdx}:F${rowIdx}`);
    const c = ws.getCell(`B${rowIdx}`);
    c.value = text;
    c.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
    c.border = BORDER_HEADER_BOTTOM;
    c.alignment = { vertical: 'middle' };
    ws.getRow(rowIdx).height = 22;
  };

  addSectionTitle(wsSum, 5, 'INFORMASI PEMILIK & DOKUMEN');

  const ownerRows = [
    ['Nama Pemilik', safeText(profile.fullName || 'Mahasiswa'), 'Cakupan Rekening', safeText(selectedAccount ? selectedAccount.name : `Semua Rekening (${accounts.length} akun)`)],
    ['Institusi', safeText(profile.university || '-'), 'Program Studi', safeText(`${profile.major || '-'}${profile.semester ? ` · Sem. ${profile.semester}` : ''}`)],
    ['Email / Penyimpanan', safeText(profile.email || 'Penyimpanan Lokal'), 'Mata Uang', 'IDR (Rupiah)']
  ];

  let r = 6;
  ownerRows.forEach(([k1, v1, k2, v2]) => {
    const row = wsSum.getRow(r);
    row.height = 20;
    wsSum.getCell(`B${r}`).value = k1;
    wsSum.getCell(`B${r}`).font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FF64748B' } };
    wsSum.getCell(`B${r}`).fill = fillSolid('FFF8FAFC');
    wsSum.getCell(`B${r}`).border = BORDER_LIGHT;
    wsSum.getCell(`B${r}`).alignment = { vertical: 'middle', indent: 1 };

    wsSum.getCell(`C${r}`).value = v1;
    wsSum.getCell(`C${r}`).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: 'FF0F172A' } };
    wsSum.getCell(`C${r}`).border = BORDER_LIGHT;
    wsSum.getCell(`C${r}`).alignment = { vertical: 'middle', indent: 1, wrapText: true };

    wsSum.getCell(`D${r}`).value = k2;
    wsSum.getCell(`D${r}`).font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FF64748B' } };
    wsSum.getCell(`D${r}`).fill = fillSolid('FFF8FAFC');
    wsSum.getCell(`D${r}`).border = BORDER_LIGHT;
    wsSum.getCell(`D${r}`).alignment = { vertical: 'middle', indent: 1 };

    wsSum.mergeCells(`E${r}:F${r}`);
    wsSum.getCell(`E${r}`).value = v2;
    wsSum.getCell(`E${r}`).font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: 'FF0F172A' } };
    wsSum.getCell(`E${r}`).border = BORDER_LIGHT;
    wsSum.getCell(`F${r}`).border = BORDER_LIGHT;
    wsSum.getCell(`E${r}`).alignment = { vertical: 'middle', indent: 1, wrapText: true };
    r += 1;
  });

  wsSum.getRow(r).height = 12;
  r += 1;

  // Section 2: Ringkasan Arus Kas (with live Excel formulas!)
  addSectionTitle(wsSum, r, 'RINGKASAN ARUS KAS (IDR)');
  r += 1;

  const cashflowHeaderRow = r;
  wsSum.mergeCells(`B${r}:C${r}`);
  wsSum.getCell(`B${r}`).value = 'Metrik';
  wsSum.getCell(`D${r}`).value = 'Nominal (IDR)';
  wsSum.mergeCells(`E${r}:F${r}`);
  wsSum.getCell(`E${r}`).value = 'Keterangan';
  ['B', 'C', 'D', 'E', 'F'].forEach((col) => {
    const cell = wsSum.getCell(`${col}${r}`);
    cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FF475569' } };
    cell.fill = fillSolid('FFF1F5F9');
    cell.border = BORDER_LIGHT;
    cell.alignment = { vertical: 'middle', horizontal: col === 'D' ? 'right' : 'left', indent: col === 'D' ? 0 : 1 };
  });
  wsSum.getRow(cashflowHeaderRow).height = 22;
  r += 1;

  const rowBegin = r;
  const rowIn = r + 1;
  const rowOut = r + 2;
  const rowNet = r + 3;
  const rowEnd = r + 4;

  const kpiDefs = [
    { row: rowBegin, label: 'Saldo Awal Periode', val: Number(summary.beginningBalance) || 0, color: 'FF0F172A', bg: 'FFFFFFFF', note: 'Posisi pembukaan periode' },
    { row: rowIn, label: 'Total Pemasukan (Kredit)', val: Number(summary.totalInflow) || 0, color: 'FF047857', bg: 'FFFFFFFF', note: 'Total arus masuk' },
    { row: rowOut, label: 'Total Pengeluaran (Debit)', val: Number(summary.totalOutflow) || 0, color: 'FFB91C1C', bg: 'FFFFFFFF', note: 'Total arus keluar' },
    {
      row: rowNet,
      label: 'Arus Kas Bersih',
      formula: { formula: `D${rowIn}-D${rowOut}`, result: Number(summary.netCashflow) || 0 },
      color: summary.netCashflow > 0 ? 'FF047857' : summary.netCashflow < 0 ? 'FFB91C1C' : 'FF0F172A',
      bg: 'FFF8FAFC',
      note: summary.netCashflow > 0 ? 'Surplus' : summary.netCashflow < 0 ? 'Defisit' : 'Seimbang'
    },
    {
      row: rowEnd,
      label: 'Saldo Akhir Periode',
      formula: { formula: `D${rowBegin}+D${rowNet}`, result: Number(summary.endingBalance) || 0 },
      color: 'FF1665D8',
      bg: 'FFEFF6FF',
      note: `${summary.fullPeriodCount || 0} mutasi pada periode`
    }
  ];

  kpiDefs.forEach((k) => {
    wsSum.mergeCells(`B${k.row}:C${k.row}`);
    wsSum.getCell(`B${k.row}`).value = k.label;
    wsSum.getCell(`B${k.row}`).font = { name: FONT_FAMILY, size: 10, bold: k.row === rowEnd || k.row === rowNet, color: { argb: 'FF0F172A' } };
    wsSum.getCell(`B${k.row}`).alignment = { vertical: 'middle', indent: 1 };

    const valCell = wsSum.getCell(`D${k.row}`);
    valCell.value = k.formula ? k.formula : k.val;
    valCell.numFmt = IDR_FMT;
    valCell.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: k.color } };
    valCell.alignment = { vertical: 'middle', horizontal: 'right' };

    wsSum.mergeCells(`E${k.row}:F${k.row}`);
    wsSum.getCell(`E${k.row}`).value = k.note;
    wsSum.getCell(`E${k.row}`).font = { name: FONT_FAMILY, size: 9.5, color: { argb: 'FF64748B' } };
    wsSum.getCell(`E${k.row}`).alignment = { vertical: 'middle', indent: 1 };

    ['B', 'C', 'D', 'E', 'F'].forEach((col) => {
      const c = wsSum.getCell(`${col}${k.row}`);
      c.fill = fillSolid(k.bg);
      c.border = BORDER_LIGHT;
    });
    wsSum.getRow(k.row).height = k.row === rowEnd ? 26 : 22;
  });

  r = rowEnd + 2;

  // Section 3: Posisi Saldo per Rekening (if consolidated)
  if (!selectedAccount && accounts.length > 0) {
    addSectionTitle(wsSum, r, 'POSISI SALDO PER REKENING');
    r += 1;

    const accHeader = ['Rekening', 'Tipe', 'Saldo (IDR)', 'Status', 'Nomor Rekening'];
    ['B', 'C', 'D', 'E', 'F'].forEach((col, i) => {
      const cell = wsSum.getCell(`${col}${r}`);
      cell.value = accHeader[i];
      cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FF475569' } };
      cell.fill = fillSolid('FFF1F5F9');
      cell.border = BORDER_LIGHT;
      cell.alignment = { vertical: 'middle', horizontal: col === 'D' ? 'right' : col === 'E' ? 'center' : 'left', indent: col === 'D' || col === 'E' ? 0 : 1 };
    });
    wsSum.getRow(r).height = 22;
    r += 1;

    const accStartRow = r;
    accounts.forEach((acc, idx) => {
      const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
      const bal = Number(acc.balance) || 0;
      wsSum.getCell(`B${r}`).value = safeText(acc.name);
      wsSum.getCell(`C${r}`).value = ACCOUNT_TYPE_LABELS[String(acc.type || 'bank').toLowerCase()] || 'Lainnya';
      wsSum.getCell(`D${r}`).value = bal;
      wsSum.getCell(`D${r}`).numFmt = IDR_FMT;
      wsSum.getCell(`E${r}`).value = acc.isPrimary ? 'Utama' : 'Aktif';
      wsSum.getCell(`F${r}`).value = safeText(acc.accountNumber || '-');

      ['B', 'C', 'D', 'E', 'F'].forEach((col) => {
        const c = wsSum.getCell(`${col}${r}`);
        c.fill = fillSolid(bg);
        c.border = BORDER_LIGHT;
        c.font = {
          name: FONT_FAMILY,
          size: 9.5,
          bold: col === 'B' || col === 'D',
          color: { argb: col === 'E' && acc.isPrimary ? 'FF1665D8' : col === 'C' || col === 'F' ? 'FF475569' : 'FF0F172A' }
        };
        c.alignment = { vertical: 'middle', horizontal: col === 'D' ? 'right' : col === 'E' ? 'center' : 'left', indent: col === 'D' || col === 'E' ? 0 : 1 };
      });
      wsSum.getRow(r).height = 21;
      r += 1;
    });

    const totalAccBal = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
    wsSum.mergeCells(`B${r}:C${r}`);
    wsSum.getCell(`B${r}`).value = `TOTAL (${accounts.length} rekening)`;
    wsSum.getCell(`D${r}`).value = { formula: `SUM(D${accStartRow}:D${r - 1})`, result: totalAccBal };
    wsSum.getCell(`D${r}`).numFmt = IDR_FMT;
    wsSum.mergeCells(`E${r}:F${r}`);
    wsSum.getCell(`E${r}`).value = '';
    ['B', 'C', 'D', 'E', 'F'].forEach((col) => {
      const c = wsSum.getCell(`${col}${r}`);
      c.fill = fillSolid('FFEFF6FF');
      c.border = BORDER_LIGHT;
      c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: col === 'D' ? 'FF1665D8' : 'FF0F172A' } };
      c.alignment = { vertical: 'middle', horizontal: col === 'D' ? 'right' : 'left', indent: col === 'D' ? 0 : 1 };
    });
    wsSum.getRow(r).height = 24;
    r += 2;
  }

  // Section 4: Pengeluaran per Kategori (with in-cell visual bar!)
  const expenseMap = new Map();
  transactions.forEach((tx) => {
    if (tx.delta < 0) {
      const key = tx.category || 'Lainnya';
      const prev = expenseMap.get(key) || { count: 0, total: 0 };
      expenseMap.set(key, { count: prev.count + 1, total: prev.total + (Number(tx.amount) || 0) });
    }
  });
  const catRows = [...expenseMap.entries()].sort((a, b) => b[1].total - a[1].total);
  const grandOut = catRows.reduce((s, [, v]) => s + v.total, 0);

  if (catRows.length > 0) {
    addSectionTitle(wsSum, r, 'PENGELUARAN PER KATEGORI');
    r += 1;

    const catHeaders = ['Kategori', 'Frekuensi', 'Total (IDR)', 'Porsi', 'Visual'];
    ['B', 'C', 'D', 'E', 'F'].forEach((col, i) => {
      const cell = wsSum.getCell(`${col}${r}`);
      cell.value = catHeaders[i];
      cell.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FF475569' } };
      cell.fill = fillSolid('FFF1F5F9');
      cell.border = BORDER_LIGHT;
      cell.alignment = { vertical: 'middle', horizontal: col === 'D' ? 'right' : col === 'C' || col === 'E' ? 'center' : 'left', indent: col === 'B' || col === 'F' ? 1 : 0 };
    });
    wsSum.getRow(r).height = 22;
    r += 1;

    catRows.forEach(([catName, info], idx) => {
      const bg = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
      const share = grandOut > 0 ? info.total / grandOut : 0;
      wsSum.getCell(`B${r}`).value = safeText(catName);
      wsSum.getCell(`C${r}`).value = info.count;
      wsSum.getCell(`D${r}`).value = info.total;
      wsSum.getCell(`D${r}`).numFmt = IDR_FMT;
      wsSum.getCell(`E${r}`).value = share;
      wsSum.getCell(`E${r}`).numFmt = PCT_FMT;
      wsSum.getCell(`F${r}`).value = makeVisualBar(share);

      ['B', 'C', 'D', 'E', 'F'].forEach((col) => {
        const c = wsSum.getCell(`${col}${r}`);
        c.fill = fillSolid(bg);
        c.border = BORDER_LIGHT;
        c.font = {
          name: col === 'F' ? 'Consolas' : FONT_FAMILY,
          size: col === 'F' ? 9 : 9.5,
          bold: col === 'B' || col === 'D',
          color: { argb: col === 'F' ? 'FF1665D8' : col === 'D' ? 'FFB91C1C' : 'FF0F172A' }
        };
        c.alignment = { vertical: 'middle', horizontal: col === 'D' ? 'right' : col === 'C' || col === 'E' ? 'center' : 'left', indent: col === 'B' || col === 'F' ? 1 : 0 };
      });
      wsSum.getRow(r).height = 21;
      r += 1;
    });
  }

  wsSum.getRow(r).height = 10;
  wsSum.mergeCells(`B${r + 1}:F${r + 1}`);
  const footCell = wsSum.getCell(`B${r + 1}`);
  footCell.value = 'Dokumen ini dihasilkan otomatis oleh MyKuliahLife berdasarkan catatan pembukuan pengguna.';
  footCell.font = { name: FONT_FAMILY, size: 9, italic: true, color: { argb: 'FF64748B' } };
  footCell.alignment = { vertical: 'middle' };

  // ==========================================================================
  // SHEET 2: MUTASI TRANSAKSI (Filterable Table with Formulas)
  // ==========================================================================
  const wsTx = wb.addWorksheet('Mutasi Transaksi', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  wsTx.columns = [
    { key: 'no', width: 6 },
    { key: 'date', width: 14 },
    { key: 'title', width: 30 },
    { key: 'note', width: 24 },
    { key: 'category', width: 20 },
    { key: 'account', width: 22 },
    { key: 'kind', width: 12 },
    { key: 'amount', width: 18 },
    { key: 'balance', width: 20 }
  ];

  wsTx.mergeCells('A1:I1');
  const txTitle = wsTx.getCell('A1');
  txTitle.value = `RINCIAN MUTASI TRANSAKSI — ${periodLabel.toUpperCase()}`;
  txTitle.font = { name: FONT_FAMILY, size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  txTitle.fill = fillSolid('FF1665D8');
  txTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsTx.getRow(1).height = 30;

  wsTx.mergeCells('A2:I2');
  const txSub = wsTx.getCell('A2');
  txSub.value = safeText(
    `${profile.fullName || 'Mahasiswa'}  •  ${selectedAccount ? selectedAccount.name : `Semua Rekening (${accounts.length} akun)`}  •  ${isTypeFiltered ? `Terfilter (${transactions.length} dari ${summary.fullPeriodCount})` : `${transactions.length} mutasi`}  •  Ref: ${statementId}`
  );
  txSub.font = { name: FONT_FAMILY, size: 9.5, color: { argb: 'FF475569' } };
  txSub.fill = fillSolid('FFF8FAFC');
  txSub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsTx.getRow(2).height = 20;

  wsTx.getRow(3).height = 8;

  const headers = ['No', 'Tanggal', 'Uraian', 'Catatan', 'Kategori', 'Rekening', 'Jenis', 'Nominal (IDR)', 'Saldo Berjalan (IDR)'];
  const headerRow = wsTx.getRow(4);
  headerRow.height = 25;
  headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = fillSolid('FF0F172A');
    c.border = BORDER_LIGHT;
    c.alignment = {
      vertical: 'middle',
      horizontal: i === 0 || i === 6 ? 'center' : i >= 7 ? 'right' : 'left'
    };
  });

  const txStartRow = 5;
  transactions.forEach((tx, idx) => {
    const rn = txStartRow + idx;
    const isTransfer = tx.type === 'transfer';
    const isIn = tx.delta > 0;
    const isOut = tx.delta < 0;
    const srcLabel = tx.accountDisplayName || tx.accountName || '-';
    const dstLabel = tx.toAccountDisplayName || tx.toAccountName || 'Akun Lain';
    const isFromSelected = Boolean(selectedAccount && tx.accountId && String(tx.accountId) === String(selectedAccount.id));
    const title = isTransfer
      ? selectedAccount
        ? isFromSelected
          ? `Transfer ke ${dstLabel}`
          : `Transfer dari ${srcLabel}`
        : `${srcLabel} → ${dstLabel}`
      : tx.merchant || tx.category || 'Transaksi';
    const accountCol = isTransfer && (tx.toAccountId || tx.toAccountName)
      ? `${srcLabel} → ${dstLabel}`
      : srcLabel;
    const kindLabel = isIn ? 'Kredit' : isOut ? 'Debit' : 'Transfer';
    const zebra = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

    const row = wsTx.getRow(rn);
    row.height = 21;
    row.getCell(1).value = tx.rowNumber || idx + 1;
    row.getCell(2).value = formatDateShort(tx.date);
    row.getCell(3).value = safeText(title);
    row.getCell(4).value = safeText(tx.note && tx.note.trim() !== title.trim() ? tx.note : '');
    row.getCell(5).value = safeText(tx.category || (isTransfer ? 'Transfer' : 'Lainnya'));
    row.getCell(6).value = safeText(accountCol);
    row.getCell(7).value = kindLabel;
    row.getCell(8).value = isOut ? -(Number(tx.amount) || 0) : Number(tx.amount) || 0;
    row.getCell(8).numFmt = IDR_FMT;
    row.getCell(9).value = Number(tx.runningBalance) || 0;
    row.getCell(9).numFmt = IDR_FMT;

    for (let col = 1; col <= 9; col += 1) {
      const c = row.getCell(col);
      c.border = BORDER_LIGHT;
      c.fill = fillSolid(
        col === 7
          ? isIn ? 'FFECFDF5' : isOut ? 'FFFEF2F2' : 'FFEFF6FF'
          : zebra
      );
      c.font = {
        name: FONT_FAMILY,
        size: 9.5,
        bold: col === 3 || col === 7 || col === 8 || col === 9,
        color: {
          argb:
            col === 7 || col === 8
              ? isIn ? 'FF047857' : isOut ? 'FFB91C1C' : 'FF1665D8'
              : col === 1 || col === 4
              ? 'FF64748B'
              : 'FF0F172A'
        }
      };
      c.alignment = {
        vertical: 'middle',
        horizontal: col === 1 || col === 7 ? 'center' : col >= 8 ? 'right' : 'left',
        wrapText: col === 3 || col === 4
      };
    }
  });

  const txEndRow = Math.max(txStartRow, txStartRow + transactions.length - 1);
  wsTx.autoFilter = {
    from: 'A4',
    to: `I${txEndRow}`
  };

  if (transactions.length > 0) {
    const sumRowIdx = txEndRow + 1;
    wsTx.mergeCells(`A${sumRowIdx}:G${sumRowIdx}`);
    const lbl = wsTx.getCell(`A${sumRowIdx}`);
    lbl.value = `TOTAL PERIODE (${transactions.length} baris ditampilkan)`;
    lbl.font = { name: FONT_FAMILY, size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
    lbl.alignment = { vertical: 'middle', horizontal: 'right' };

    const totalNet = transactions.reduce((s, t) => s + (Number(t.delta) || 0), 0);
    const amtSum = wsTx.getCell(`H${sumRowIdx}`);
    amtSum.value = { formula: `SUMIFS(H${txStartRow}:H${txEndRow},G${txStartRow}:G${txEndRow},"<>Transfer")`, result: totalNet };
    amtSum.numFmt = IDR_FMT;
    amtSum.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: totalNet >= 0 ? 'FF047857' : 'FFB91C1C' } };
    amtSum.alignment = { vertical: 'middle', horizontal: 'right' };

    const balEnd = wsTx.getCell(`I${sumRowIdx}`);
    balEnd.value = Number(summary.endingBalance) || 0;
    balEnd.numFmt = IDR_FMT;
    balEnd.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: 'FF1665D8' } };
    balEnd.alignment = { vertical: 'middle', horizontal: 'right' };

    for (let col = 1; col <= 9; col += 1) {
      const c = wsTx.getCell(sumRowIdx, col);
      c.fill = fillSolid('FFEFF6FF');
      c.border = BORDER_LIGHT;
    }
    wsTx.getRow(sumRowIdx).height = 24;
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = (profile.fullName || 'Mahasiswa').replace(/[^a-zA-Z0-9]/g, '_');
  link.download = `E-Statement_MyKuliahLife_${safeName}_${getLocalDateString(new Date())}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
