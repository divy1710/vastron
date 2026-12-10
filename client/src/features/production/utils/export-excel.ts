import * as XLSX from 'xlsx';
import type { ProductionSheet } from '../types/production.types';
import { formatFriendlyDate, getShiftTimingText } from './production-calc';

interface ExportExcelOptions {
  sheet: ProductionSheet;
  factoryName: string;
  language?: 'en' | 'gu';
}

export function exportProductionSheetExcel({ sheet, factoryName, language = 'en' }: ExportExcelOptions): void {
  const wb = XLSX.utils.book_new();
  const isGu = language === 'gu';

  // Prepare data array for worksheet
  const rows: any[][] = [];

  // Title & Metadata
  rows.push([`VASTRON — ${factoryName.toUpperCase()}`]);
  rows.push(['Software by Shree Brahmanikrupa Textile']);
  rows.push([isGu ? 'શિફ્ટ ઉત્પાદન અને કાર્યક્ષમતા અહેવાલ' : 'SHIFT PRODUCTION & EFFICIENCY REPORT']);
  rows.push([]);
  rows.push([
    isGu ? 'ઉત્પાદન તારીખ:' : 'Production Date:',
    formatFriendlyDate(sheet.productionDate),
  ]);
  rows.push([
    isGu ? 'શિફ્ટ:' : 'Shift:',
    isGu
      ? `${sheet.shift === 'DAY' ? 'દિવસ શિફ્ટ (DAY)' : 'રાત્રિ શિફ્ટ (NIGHT)'} (${getShiftTimingText(sheet.shift)})`
      : `${sheet.shift} SHIFT (${getShiftTimingText(sheet.shift)})`,
  ]);
  rows.push([
    isGu ? 'સ્થિતિ:' : 'Status:',
    isGu
      ? (sheet.status === 'COMPLETED' ? 'પૂર્ણ અને લૉક કરેલ' : 'ડ્રાફ્ટ')
      : sheet.status,
  ]);
  rows.push([
    isGu ? 'રિપોર્ટ બનાવ્યા સમય:' : 'Generated At:',
    new Date().toLocaleString(isGu ? 'gu-IN' : 'en-IN'),
  ]);
  rows.push([]);

  // Table Headers
  const headers = isGu
    ? [
        'મશીન નંબર',
        'ફેબ્રિક ગુણવત્તા',
        'ફેબ્રિક કોડ',
        'લૂમ સ્થિતિ',
        'RPM',
        'PPI',
        'મોડ',
        'કાર્યક્ષમતા (%)',
        'વાસ્તવિક ઉત્પાદન (મીટર)',
        'સૈદ્ધાંતિક ઉત્પાદન (મીટર)',
        'નોંધ',
      ]
    : [
        'Machine No.',
        'Fabric Quality',
        'Fabric Code',
        'Loom Status',
        'RPM',
        'PPI',
        'Mode',
        'Efficiency (%)',
        'Production (Meters)',
        'Theoretical (Meters)',
        'Notes',
      ];
  rows.push(headers);

  // Table Rows
  for (const entry of sheet.entries) {
    let statusText = entry.machineStatusSnapshot as string;
    if (isGu) {
      if (entry.machineStatusSnapshot === 'RUNNING') statusText = 'ચાલુ (Running)';
      else if (entry.machineStatusSnapshot === 'STOPPED') statusText = 'બંધ (Stopped)';
      else if (entry.machineStatusSnapshot === 'MAINTENANCE') statusText = 'મેન્ટેનન્સ (Maint.)';
    }

    rows.push([
      entry.machineNumberSnapshot,
      entry.fabricNameSnapshot,
      entry.fabricCodeSnapshot || '',
      statusText,
      entry.rpmSnapshot,
      entry.ppiSnapshot,
      isGu
        ? (entry.efficiencyMode === 'AUTO' ? 'ઓટો (AUTO)' : 'મેન્યુઅલ (MANUAL)')
        : entry.efficiencyMode,
      entry.efficiencyPercent !== null ? entry.efficiencyPercent : '',
      entry.actualProductionMeters,
      entry.theoreticalProductionMeters !== null ? entry.theoreticalProductionMeters : '',
      entry.notes || '',
    ]);
  }

  // Summary Totals
  rows.push([]);
  rows.push([isGu ? 'સારાંશ સરવાળો' : 'SUMMARY TOTALS']);
  rows.push([
    isGu ? 'કુલ ઉત્પાદન (મીટર):' : 'Total Production (Meters):',
    sheet.totalProductionMeters,
  ]);
  rows.push([
    isGu ? 'સરેરાશ કાર્યક્ષમતા (%):' : 'Average Efficiency (%):',
    sheet.averageEfficiency !== null ? sheet.averageEfficiency : 'N/A',
  ]);
  rows.push([
    isGu ? 'ચાલુ મશીનો:' : 'Running Machines:',
    sheet.runningMachineCount,
  ]);
  rows.push([
    isGu ? 'બંધ મશીનો:' : 'Stopped Machines:',
    sheet.stoppedMachineCount,
  ]);
  rows.push([
    isGu ? 'મેન્ટેનન્સ મશીનો:' : 'Maintenance Machines:',
    sheet.maintenanceMachineCount,
  ]);
  rows.push([
    isGu ? 'કુલ લૂમ્સ:' : 'Total Looms Recorded:',
    sheet.entries.length,
  ]);
  rows.push([]);

  // Production Sheet Remarks / Shift Log
  rows.push([
    isGu ? 'પ્રોડક્શન શીટ નોંધો / શિફ્ટ લોગ:' : 'Production Sheet Remarks / Shift Log:',
    sheet.notes && sheet.notes.trim() ? sheet.notes.trim() : (isGu ? 'કોઈ નોંધ નથી' : 'No remarks recorded.'),
  ]);
  rows.push([]);
  rows.push(['VASTRON — Textile Manufacturing Management | Software by Shree Brahmanikrupa Textile']);

  // Create sheet
  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Set column widths
  ws['!cols'] = [
    { wch: 14 },
    { wch: 26 },
    { wch: 16 },
    { wch: 16 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
    { wch: 35 },
  ];

  // Append sheet and save
  const sheetName = `${sheet.shift}_${sheet.productionDate}`.substring(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const filename = isGu
    ? `Production_GU_${sheet.shift}_${sheet.productionDate}.xlsx`
    : `Production_${sheet.shift}_${sheet.productionDate}.xlsx`;
  XLSX.writeFile(wb, filename);
}
