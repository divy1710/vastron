/**
 * Centralized Brand Configuration for VASTRON
 * Software by Shree Brahmanikrupa Textile
 *
 * Designed for both Airjet and Waterjet Loom Industries.
 */

export const BRAND = {
  name: 'VASTRON',
  shortName: 'VASTRON',
  fullName: 'VASTRON — Textile Manufacturing Management',
  description: 'Textile Manufacturing Management Software',
  category: 'Textile Manufacturing Management',
  tagline: 'Software by Shree Brahmanikrupa Textile',
  owner: 'Shree Brahmanikrupa Textile',
  supportedLoomTypes: ['Airjet', 'Waterjet', 'Other'] as const,
  metaDescription:
    'VASTRON is a comprehensive textile manufacturing management platform for Airjet and Waterjet weaving industries.',
  footer: {
    primary: 'VASTRON',
    secondary: 'Textile Manufacturing Management',
    credit: 'Software by Shree Brahmanikrupa Textile',
  },
  copyrightNotice: 'Software by Shree Brahmanikrupa Textile',
  reports: {
    pdfHeader: 'VASTRON',
    pdfSubheader: 'Textile Manufacturing Management',
    pdfFooter: 'Software by Shree Brahmanikrupa Textile',
    excelHeader: 'VASTRON — Textile Manufacturing Management',
    excelFooter: 'Software by Shree Brahmanikrupa Textile',
  },
} as const;

export type SupportedLoomType = (typeof BRAND.supportedLoomTypes)[number];

