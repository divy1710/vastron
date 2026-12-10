import { Schema, model, Document, Types } from 'mongoose';

export type InvoiceType = 'PURCHASE' | 'SALES';
export type InvoicePaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE';
export type AttachmentCategory =
  | 'PURCHASE_BILL'
  | 'SALES_BILL'
  | 'PAYMENT_PROOF'
  | 'SUPPORTING_DOC'
  | 'OTHER';

export interface IInvoiceLineItem {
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
  yarnId?: Types.ObjectId;
  yarnName?: string;
  isYarn?: boolean;
  lotNo?: string;
  grade?: string;
  carton?: number | string;
  weight?: number;
}

export interface IInvoiceAttachment {
  _id?: Types.ObjectId;
  driveFileId?: string;
  driveViewLink?: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadDate: Date;
  category: AttachmentCategory;
  isDriveStorage?: boolean;
  localPath?: string;
  uploadedBy?: Types.ObjectId;
}

export interface IInterestCalculationHistory {
  calculatedAt: Date;
  overdueDays: number;
  principalAmount: number;
  interestRate: number; // monthly or annual
  interestAmount: number;
  notes?: string;
}

export interface IInvoice extends Document {
  _id: Types.ObjectId;
  factoryId: Types.ObjectId;
  invoiceType: InvoiceType;
  invoiceNumber: string;
  invoiceDate: Date;
  partyId?: Types.ObjectId;
  partyName: string;
  partyGstin?: string;
  partyAddress?: string;
  placeOfSupply?: string;
  dueDays: number;
  dueDate: Date;
  paymentTerms?: string;
  challanNo?: string;
  challanDate?: Date;
  orderNo?: string;
  orderDate?: Date;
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
  items: IInvoiceLineItem[];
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
  // Interest configuration and records
  interestEnabled: boolean;
  interestRate: number; // annual percentage rate (e.g. 18%)
  interestGraceDays: number;
  interestAmount: number; // interest payable (Purchase) / receivable (Sales) kept separate from grandTotal
  interestHistory: IInterestCalculationHistory[];
  attachments: IInvoiceAttachment[];
  ocrExtracted: boolean;
  ocrConfidence?: 'high' | 'medium' | 'low';
  ocrWarnings?: string[];
  internalRemarks?: string;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const lineItemSchema = new Schema<IInvoiceLineItem>(
  {
    itemName: { type: String, required: true, trim: true },
    hsnSac: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 0, default: 1 },
    unit: { type: String, trim: true, default: 'MTR' },
    rate: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, default: 0 },
    gstPercentage: { type: Number, default: 5, min: 0 },
    cgst: { type: Number, default: 0, min: 0 },
    sgst: { type: Number, default: 0, min: 0 },
    igst: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, default: 0 },
    yarnId: { type: Schema.Types.ObjectId, ref: 'Yarn', default: undefined },
    yarnName: { type: String, trim: true, default: '' },
    isYarn: { type: Boolean, default: false },
    lotNo: { type: String, trim: true, default: '' },
    grade: { type: String, trim: true, default: '' },
    carton: { type: Schema.Types.Mixed, default: '' },
    weight: { type: Number, default: 0 },
  },
  { _id: false },
);

const attachmentSchema = new Schema<IInvoiceAttachment>(
  {
    driveFileId: { type: String, trim: true, default: '' },
    driveViewLink: { type: String, trim: true, default: '' },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 0 },
    uploadDate: { type: Date, default: Date.now },
    category: {
      type: String,
      enum: ['PURCHASE_BILL', 'SALES_BILL', 'PAYMENT_PROOF', 'SUPPORTING_DOC', 'OTHER'],
      default: 'OTHER',
    },
    isDriveStorage: { type: Boolean, default: false },
    localPath: { type: String, trim: true, default: '' },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
  },
  { _id: true },
);

const interestHistorySchema = new Schema<IInterestCalculationHistory>(
  {
    calculatedAt: { type: Date, default: Date.now },
    overdueDays: { type: Number, default: 0 },
    principalAmount: { type: Number, default: 0 },
    interestRate: { type: Number, default: 0 },
    interestAmount: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false },
);

const invoiceSchema = new Schema<IInvoice>(
  {
    factoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Factory',
      required: [true, 'Factory ID is required'],
      index: true,
    },
    invoiceType: {
      type: String,
      enum: ['PURCHASE', 'SALES'],
      required: [true, 'Invoice type is required'],
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: [true, 'Invoice number is required'],
      trim: true,
      maxlength: [100, 'Invoice number cannot exceed 100 characters'],
    },
    invoiceDate: {
      type: Date,
      required: [true, 'Invoice date is required'],
      index: true,
    },
    partyId: {
      type: Schema.Types.ObjectId,
      ref: 'TradeParty',
      index: true,
      default: undefined,
    },
    partyName: {
      type: String,
      required: [true, 'Party name is required'],
      trim: true,
      maxlength: [150, 'Party name cannot exceed 150 characters'],
    },
    partyGstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    partyAddress: {
      type: String,
      trim: true,
      default: '',
    },
    placeOfSupply: {
      type: String,
      trim: true,
      default: '24-Gujarat',
    },
    dueDays: {
      type: Number,
      required: [true, 'Due days is required'],
      min: [0, 'Due days cannot be negative'],
      default: 19,
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
      index: true,
    },
    paymentTerms: {
      type: String,
      trim: true,
      default: '',
    },
    challanNo: { type: String, trim: true, default: '' },
    challanDate: { type: Date, default: undefined },
    orderNo: { type: String, trim: true, default: '' },
    orderDate: { type: Date, default: undefined },
    freight: { type: Number, default: 0, min: 0 },
    buyerName: { type: String, trim: true, default: '' },
    buyerGstin: { type: String, trim: true, default: '' },
    buyerAddress: { type: String, trim: true, default: '' },
    consigneeName: { type: String, trim: true, default: '' },
    consigneeGstin: { type: String, trim: true, default: '' },
    consigneeAddress: { type: String, trim: true, default: '' },
    issuerName: { type: String, trim: true, default: '' },
    issuerGstin: { type: String, trim: true, default: '' },
    issuerAddress: { type: String, trim: true, default: '' },
    items: {
      type: [lineItemSchema],
      default: [],
    },
    subtotal: {
      type: Number,
      required: true,
      default: 0,
    },
    totalDiscount: {
      type: Number,
      default: 0,
    },
    taxableAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    cgstTotal: {
      type: Number,
      default: 0,
    },
    sgstTotal: {
      type: Number,
      default: 0,
    },
    igstTotal: {
      type: Number,
      default: 0,
    },
    otherCharges: {
      type: Number,
      default: 0,
    },
    roundOff: {
      type: Number,
      default: 0,
    },
    grandTotal: {
      type: Number,
      default: 0,
      min: [0, 'Grand total cannot be negative'],
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, 'Paid amount cannot be negative'],
    },
    outstandingAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'],
      default: 'UNPAID',
      index: true,
    },
    overdueDays: {
      type: Number,
      default: 0,
      min: [0, 'Overdue days cannot be negative'],
    },
    interestEnabled: {
      type: Boolean,
      default: false,
    },
    interestRate: {
      type: Number,
      default: 0,
      min: [0, 'Interest rate cannot be negative'],
    },
    interestGraceDays: {
      type: Number,
      default: 0,
      min: [0, 'Grace days cannot be negative'],
    },
    interestAmount: {
      type: Number,
      default: 0,
      min: [0, 'Interest amount cannot be negative'],
    },
    interestHistory: {
      type: [interestHistorySchema],
      default: [],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    ocrExtracted: {
      type: Boolean,
      default: false,
    },
    ocrConfidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: undefined,
    },
    ocrWarnings: {
      type: [String],
      default: [],
    },
    internalRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for duplicate detection, fast lookups and reporting
invoiceSchema.index(
  { factoryId: 1, invoiceType: 1, partyName: 1, invoiceNumber: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);
invoiceSchema.index({ factoryId: 1, invoiceType: 1, status: 1 });
invoiceSchema.index({ factoryId: 1, invoiceType: 1, dueDate: 1 });
invoiceSchema.index({ factoryId: 1, invoiceType: 1, invoiceDate: 1 });

export const Invoice = model<IInvoice>('Invoice', invoiceSchema);

