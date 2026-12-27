export type InvoiceType = 'PURCHASE' | 'SALES' | 'CREDIT_NOTE' | 'DEBIT_NOTE';
export type InvoicePaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE';
export type PartyTradeType = 'SUPPLIER' | 'CUSTOMER' | 'BOTH';
export type PaymentMode = 'RTGS' | 'NEFT' | 'IMPS' | 'CHEQUE' | 'UPI' | 'CASH' | 'OTHER';
export type PaymentType = 'PAYMENT_MADE' | 'PAYMENT_RECEIVED';

export interface InvoiceLineItem {
  itemName: string;
  hsnSac?: string;
  description?: string;
  quantity: number;
  unit: string;
  rate: number;
  discount: number;
  taxableAmount: number;
  gstPercentage: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  yarnId?: string;
  yarnName?: string;
  isYarn?: boolean;
  yarnSpec?: string;
  suggestedYarnId?: string;
  suggestedYarnName?: string;
  yarnMatchStatus?: 'EXACT' | 'SUGGESTED' | 'NOT_FOUND' | 'NOT_YARN';
  lotNo?: string;
  grade?: string;
  carton?: number | string;
  weight?: number;
}

export interface InvoiceAttachment {
  _id?: string;
  driveFileId?: string;
  driveViewLink?: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadDate: string | Date;
  category: 'PURCHASE_BILL' | 'SALES_BILL' | 'PAYMENT_PROOF' | 'SUPPORTING_DOC' | 'OTHER';
  isDriveStorage?: boolean;
  localPath?: string;
  storedFileId?: string;
  objectKey?: string;
  storageProvider?: string;
}

export interface TradeParty {
  _id: string;
  name: string;
  partyType: PartyTradeType;
  gstin?: string;
  panNumber?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  placeOfSupply?: string;
  pincode?: string;
  defaultPurchaseDueDays: number;
  defaultSalesDueDays: number;
  interestRate?: number;
  openingBalance?: number;
  openingBalanceType?: 'DEBIT' | 'CREDIT';
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InterestHistoryItem {
  calculatedAt: string;
  overdueDays: number;
  principalAmount: number;
  interestRate: number;
  interestAmount: number;
  notes?: string;
}

export interface Invoice {
  _id: string;
  factoryId: string;
  invoiceType: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string;
  partyId?: TradeParty | string;
  partyName: string;
  partyGstin?: string;
  partyAddress?: string;
  placeOfSupply?: string;
  dueDays: number;
  dueDate: string;
  paymentTerms?: string;
  challanNo?: string;
  challanDate?: string;
  orderNo?: string;
  orderDate?: string;
  freight?: number;
  buyerName?: string;
  buyerGstin?: string;
  buyerAddress?: string;
  consigneeName?: string;
  consigneeGstin?: string;
  consigneeAddress?: string;
  issuerName?: string;
  issuerGstin?: string;
  issuerAddress?: string;
  items: InvoiceLineItem[];
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  otherCharges: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  outstandingAmount: number;
  status: InvoicePaymentStatus;
  overdueDays: number;
  interestEnabled?: boolean;
  interestRate?: number;
  interestGraceDays?: number;
  interestAmount?: number;
  interestHistory?: InterestHistoryItem[];
  attachments: InvoiceAttachment[];
  payments?: Payment[];
  ocrExtracted?: boolean;
  ocrConfidence?: 'high' | 'medium' | 'low';
  ocrWarnings?: string[];
  internalRemarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  _id: string;
  factoryId: string;
  invoiceId: {
    _id: string;
    invoiceNumber: string;
    invoiceType: InvoiceType;
    partyName: string;
    grandTotal: number;
    outstandingAmount: number;
  } | string;
  partyId?: TradeParty | string;
  paymentType: PaymentType;
  paymentDate: string;
  amount: number;
  paymentMode: PaymentMode;
  bankName?: string;
  transactionRef?: string;
  chequeNumber?: string;
  proofAttachments: InvoiceAttachment[];
  remarks?: string;
  createdAt: string;
}

export interface ExtractedPartyInfo {
  name: string;
  gstin: string;
  address: string;
  state?: string;
  stateCode?: string;
  pan?: string;
  contactNumber?: string;
  email?: string;
}

export interface ExtractedInvoiceData {
  invoiceType: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string;
  challanNo?: string;
  challanDate?: string;
  orderNo?: string;
  orderDate?: string;
  issuer?: ExtractedPartyInfo;
  buyer?: ExtractedPartyInfo;
  consignee?: ExtractedPartyInfo;
  isFactoryBuyer?: boolean;
  partyName: string;
  partyGstin: string;
  partyAddress: string;
  placeOfSupply: string;
  dueDays: number;
  paymentTerms: string;
  items: InvoiceLineItem[];
  subtotal: number;
  freight?: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  otherCharges: number;
  roundOff: number;
  grandTotal: number;
  confidence: 'high' | 'medium' | 'low';
  fieldConfidences: Record<string, 'high' | 'medium' | 'low'>;
  warnings: string[];
  extractionMethod: 'AI_GEMINI' | 'HEURISTIC_OCR';
}

export interface OcrUploadResponse {
  extracted: ExtractedInvoiceData;
  attachment: InvoiceAttachment;
  duplicateCheck: {
    isDuplicate: boolean;
    existingInvoiceId?: string;
    message?: string;
  };
  matchedParty?: TradeParty;
  partyMatchStatus?: 'EXACT_GSTIN' | 'EXACT_NAME' | 'SIMILAR_NAME' | 'NOT_FOUND';
}

export interface OutstandingSummary {
  totalPurchaseAmount: number;
  totalSalesAmount: number;
  purchaseOutstanding: number;
  salesOutstanding: number;
  overduePayables: number;
  overdueReceivables: number;
  paymentsMadeThisMonth: number;
  paymentsReceivedThisMonth: number;
}

export interface LedgerEntry {
  date: string;
  transactionType: 'PURCHASE' | 'SALES' | 'PAYMENT_MADE' | 'PAYMENT_RECEIVED' | 'OPENING';
  referenceNo: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface PartyLedgerResult {
  party: TradeParty;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  entries: LedgerEntry[];
}

export interface GoogleDriveStatus {
  configured: boolean;
  storageMode: 'GOOGLE_DRIVE' | 'LOCAL_FACTORY_STORAGE';
  clientEmail?: string;
  rootFolderId?: string;
}

export interface GoogleDriveTestResult {
  configured: boolean;
  authSuccess: boolean;
  rootFolderReachable: boolean;
  serviceEmail?: string;
  rootFolderId?: string;
  error?: string;
}
