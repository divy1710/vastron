/**
 * Centralized Brand Configuration for VASTRON
 * Software by DevoTech Solutions
 *
 * Designed for both Airjet and Waterjet Loom Industries.
 */

export const BRAND = {
  name: 'VASTRON',
  shortName: 'VASTRON',
  fullName: 'VASTRON — Textile Manufacturing Management',
  description: 'Textile Manufacturing Management Software',
  category: 'Textile Manufacturing Management',
  tagline: 'Software by DevoTech Solutions',
  owner: 'DevoTech Solutions',
  supportedLoomTypes: ['Airjet', 'Waterjet', 'Other'] as const,
  metaDescription:
    'VASTRON is a comprehensive textile manufacturing management platform for Airjet and Waterjet weaving industries.',
  footer: {
    primary: 'VASTRON',
    secondary: 'Textile Manufacturing Management',
    credit: 'Software by DevoTech Solutions',
  },
  copyrightNotice: 'Software by DevoTech Solutions',
  reports: {
    pdfHeader: 'VASTRON',
    pdfSubheader: 'Textile Manufacturing Management',
    pdfFooter: 'Software by DevoTech Solutions',
    excelHeader: 'VASTRON — Textile Manufacturing Management',
    excelFooter: 'Software by DevoTech Solutions',
  },
} as const;

export type SupportedLoomType = (typeof BRAND.supportedLoomTypes)[number];

