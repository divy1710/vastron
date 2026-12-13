import autoTable from 'jspdf-autotable';
import type {
  FabricQualityAnalyticsData,
  FabricQualityItem,
} from '../../types/analytics.types';
import {
  createBasePdfReport,
  drawMetricCards,
  drawSectionHeading,
  embedChartImage,
  applyPdfPageNumbersAndFooters,
  type MetricCardItem,
} from './pdfHelpers';

export interface FabricQualityPdfOptions {
  data: FabricQualityAnalyticsData;
  tableItems: FabricQualityItem[];
  chartImage?: string | null;
  startDate: string;
  endDate: string;
  shift: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
}

export function exportFabricQualityPdf({
  data,
  tableItems,
  chartImage,
  startDate,
  endDate,
  shift,
  factoryName,
  factoryLogo,
  factoryTimezone,
}: FabricQualityPdfOptions): void {
  const { doc, pageWidth, pageHeight, startContentY } = createBasePdfReport({
    title: 'Fabric Quality Production Report',
    factoryName,
    factoryLogo,
    factoryTimezone,
    startDate,
    endDate,
    shift,
    orientation: 'portrait',
  });

  let curY = startContentY;

  // 1. Metric Cards
  const cards: MetricCardItem[] = [
    {
      label: 'Total Production',
      value: `${data.grandTotalProduction.toLocaleString('en-IN')} m`,
      subtext: 'Across all fabric qualities',
    },
    {
      label: 'Qualities Produced',
      value: `${data.fabricsCount}`,
      subtext: 'Distinct fabrics active',
    },
    {
      label: 'Top Producing Quality',
      value: data.topFabric ? data.topFabric.fabricName : 'None',
      subtext: data.topFabric
        ? `${data.topFabric.totalProductionMeters.toLocaleString('en-IN')} m (${data.topFabric.percentageShare.toFixed(1)}% of total)`
        : 'No records',
    },
    {
      label: 'Total Shift Entries',
      value: `${data.fabrics.reduce((acc, i) => acc + i.entriesCount, 0)}`,
      subtext: 'Entries across all sheets',
    },
  ];

  curY = drawMetricCards(doc, curY, cards, pageWidth, 4);

  // 2. Embedded Distribution Chart
  if (chartImage) {
    curY = embedChartImage(
      doc,
      curY + 3,
      chartImage,
      'Fabric Quality Production Volume Distribution',
      pageWidth,
      pageHeight,
    );
  }

  // 3. Fabric Production Table (All Individual Fabrics)
  const itemsToRender = tableItems && tableItems.length > 0 ? tableItems : data.fabrics;

  if (itemsToRender.length > 0) {
    if (curY + 30 > pageHeight - 20) {
      doc.addPage();
      curY = 15;
    }

    curY = drawSectionHeading(doc, 'Fabric Quality Performance Table', curY);

    const tableRows = itemsToRender.map((item) => [
      item.fabricName,
      item.fabricCode || '—',
      `${item.totalProductionMeters.toFixed(1)} m`,
      `${item.percentageShare.toFixed(1)}%`,
      item.entriesCount.toString(),
      `${item.avgProductionPerEntry.toFixed(1)} m`,
    ]);

    autoTable(doc, {
      startY: curY,
      head: [
        [
          'Fabric Quality Name',
          'Fabric Code',
          'Total Meters',
          'Production Share',
          'Entries',
          'Avg / Entry',
        ],
      ],
      body: tableRows,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59], // slate-800
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.5,
        halign: 'center',
        cellPadding: 3,
      },
      styles: {
        fontSize: 9.5,
        cellPadding: 2.8,
        halign: 'center',
        valign: 'middle',
        textColor: [24, 20, 18],
      },
      columnStyles: {
        0: { cellWidth: 58, fontStyle: 'bold', halign: 'center' },
        1: { cellWidth: 26, halign: 'center' },
        2: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 20, halign: 'center' },
        5: { cellWidth: 26, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });
  }

  // 4. Page Numbers & Footers
  applyPdfPageNumbersAndFooters(doc);

  // 5. Save PDF
  const filename = `Fabric_Quality_Report_${startDate}_to_${endDate}_${shift}.pdf`;
  doc.save(filename);
}
