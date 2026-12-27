import fs from 'fs';
import crypto from 'crypto';
import {
  Prisma,
  TradeParty as PrismaTradeParty,
  Invoice as PrismaInvoice,
  InvoiceLineItem as PrismaInvoiceLineItem,
  InvoiceAttachment as PrismaInvoiceAttachment,
  Payment as PrismaPayment,
  PaymentAttachment as PrismaPaymentAttachment,
  PartyTradeType,
  InvoiceType,
  InvoicePaymentStatus,
  PaymentType,
  PaymentMode,
  AttachmentCategory,
  OcrConfidence,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import AdmZip from 'adm-zip';
import { googleDriveService } from './google-drive.service';
import { neonStorageService } from '../storage/storage.service';
import { isValidId, toNum } from '../../utils/decimal';

export interface IInvoiceLineItemInput {
  itemName: string;
  hsnSac?: string;
  description?: string;
  quantity: number;
  unit: string;
  rate: number;
  discount: number;
  taxableAmount?: number;
  gstPercentage: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  totalAmount?: number;
  yarnId?: string;
  yarnName?: string;
  isYarn?: boolean;
  lotNo?: string;
  grade?: string;
  carton?: number | string;
  weight?: number;
}

export interface IInvoiceAttachmentInput {
  driveFileId?: string;
  driveViewLink?: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadDate?: Date;
  category?: AttachmentCategory;
  isDriveStorage?: boolean;
  localPath?: string;
  storedFileId?: string;
  objectKey?: string;
  storageProvider?: string;
  uploadedBy?: string;
}

export interface CreateInvoiceDto {
  invoiceType: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string | Date;
  challanNo?: string;
  challanDate?: string | Date;
  orderNo?: string;
  orderDate?: string | Date;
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
  partyId?: string;
  partyName: string;
  partyGstin?: string;
  partyAddress?: string;
  placeOfSupply?: string;
  dueDays?: number;
  paymentTerms?: string;
  items?: IInvoiceLineItemInput[];
  grandTotal?: number;
  otherCharges?: number;
  roundOff?: number;
  internalRemarks?: string;
  attachments?: IInvoiceAttachmentInput[];
  ocrExtracted?: boolean;
  ocrConfidence?: OcrConfidence;
}

export interface RecordPaymentDto {
  invoiceId?: string;
  invoiceIds?: string[];
  paymentDate: string | Date;
  amount: number;
  paymentMode: PaymentMode;
  bankName?: string;
  transactionRef?: string;
  chequeNumber?: string;
  remarks?: string;
  proofAttachments?: IInvoiceAttachmentInput[];
}

function toTradePartyDTO(p: PrismaTradeParty) {
  return {
    ...p,
    _id: p.id,
    interestRate: toNum(p.interestRate),
    openingBalance: toNum(p.openingBalance),
  };
}

function toInvoiceDTO(
  inv: PrismaInvoice & {
    items?: PrismaInvoiceLineItem[];
    attachments?: PrismaInvoiceAttachment[];
    payments?: Array<PrismaPayment & { proofAttachments?: PrismaPaymentAttachment[] }>;
  },
) {
  const now = new Date();
  const outstanding = toNum(inv.outstandingAmount);
  let status = inv.status;
  let overdueDays = inv.overdueDays;
  if (outstanding > 0 && now > inv.dueDate) {
    overdueDays = Math.ceil((now.getTime() - inv.dueDate.getTime()) / 86400000);
    if (status !== 'PAID') status = 'OVERDUE';
  } else {
    overdueDays = 0;
  }

  return {
    ...inv,
    _id: inv.id,
    freight: toNum(inv.freight),
    subtotal: toNum(inv.subtotal),
    totalDiscount: toNum(inv.totalDiscount),
    taxableAmount: toNum(inv.taxableAmount),
    cgstTotal: toNum(inv.cgstTotal),
    sgstTotal: toNum(inv.sgstTotal),
    igstTotal: toNum(inv.igstTotal),
    otherCharges: toNum(inv.otherCharges),
    roundOff: toNum(inv.roundOff),
    grandTotal: toNum(inv.grandTotal),
    paidAmount: toNum(inv.paidAmount),
    outstandingAmount: outstanding,
    interestRate: toNum(inv.interestRate),
    interestAmount: toNum(inv.interestAmount),
    overdueDays,
    status,
    interestHistory: Array.isArray(inv.interestHistory) ? inv.interestHistory : [],
    items: (inv.items || []).map((it) => ({
      ...it,
      _id: it.id,
      quantity: toNum(it.quantity),
      rate: toNum(it.rate),
      discount: toNum(it.discount),
      taxableAmount: toNum(it.taxableAmount),
      gstPercentage: toNum(it.gstPercentage),
      cgst: toNum(it.cgst),
      sgst: toNum(it.sgst),
      igst: toNum(it.igst),
      totalAmount: toNum(it.totalAmount),
      weight: toNum(it.weight),
    })),
    attachments: (inv.attachments || []).map((a) => ({
      ...a,
      _id: a.id,
    })),
    payments: (inv.payments || []).map((p) => ({
      ...p,
      _id: p.id,
      amount: toNum(p.amount),
      proofAttachments: (p.proofAttachments || []).map((pa) => ({
        ...pa,
        _id: pa.id,
      })),
    })),
  };
}

function toPaymentDTO(
  p: PrismaPayment & {
    proofAttachments?: PrismaPaymentAttachment[];
    invoice?: {
      id: string;
      invoiceNumber: string;
      invoiceType: InvoiceType;
      partyName: string;
      grandTotal: Prisma.Decimal | number;
      outstandingAmount: Prisma.Decimal | number;
    } | null;
  },
) {
  return {
    ...p,
    _id: p.id,
    amount: toNum(p.amount),
    invoiceId: p.invoice
      ? {
          _id: p.invoice.id,
          id: p.invoice.id,
          invoiceNumber: p.invoice.invoiceNumber,
          invoiceType: p.invoice.invoiceType,
          partyName: p.invoice.partyName,
          grandTotal: toNum(p.invoice.grandTotal),
          outstandingAmount: toNum(p.invoice.outstandingAmount),
        }
      : p.invoiceId,
    proofAttachments: (p.proofAttachments || []).map((a) => ({
      ...a,
      _id: a.id,
    })),
  };
}

export class SalesPurchaseService {
  // ───────────────────────────────────────────────────────────────────────────
  // PARTY MASTER METHODS
  // ───────────────────────────────────────────────────────────────────────────

  public async getParties(
    factoryId: string,
    params: { search?: string; partyType?: PartyTradeType; isActive?: boolean },
  ) {
    const where: Prisma.TradePartyWhereInput = { factoryId };
    if (params.isActive !== undefined) where.isActive = params.isActive;

    const andConditions: Prisma.TradePartyWhereInput[] = [];
    if (params.partyType) {
      andConditions.push({ OR: [{ partyType: params.partyType }, { partyType: 'BOTH' }] });
    }
    if (params.search) {
      const q = params.search.trim();
      andConditions.push({
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { gstin: { contains: q, mode: 'insensitive' } },
          { contactPerson: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
        ],
      });
    }
    if (andConditions.length > 0) where.AND = andConditions;

    const parties = await prisma.tradeParty.findMany({
      where,
      orderBy: { name: 'asc' },
    });
    return parties.map(toTradePartyDTO);
  }

  public async getPartyById(factoryId: string, partyId: string) {
    if (!isValidId(partyId)) throw ApiError.badRequest('Invalid Party ID.');
    const party = await prisma.tradeParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw ApiError.notFound('Party not found in your factory.');
    return toTradePartyDTO(party);
  }

  public async createParty(
    factoryId: string,
    data: Partial<{
      name: string;
      partyType: PartyTradeType;
      gstin: string;
      panNumber: string;
      contactPerson: string;
      phone: string;
      email: string;
      address: string;
      city: string;
      state: string;
      placeOfSupply: string;
      pincode: string;
      defaultPurchaseDueDays: number;
      defaultSalesDueDays: number;
      interestRate: number;
      openingBalance: number;
      openingBalanceType: 'DEBIT' | 'CREDIT';
      notes: string;
      isActive: boolean;
    }>,
    userId?: string,
  ) {
    const name = data.name?.trim();
    if (!name) throw ApiError.badRequest('Party name is required.');

    const existing = await prisma.tradeParty.findFirst({
      where: { factoryId, name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      throw ApiError.badRequest(`A party named "${name}" already exists in your factory.`);
    }

    const party = await prisma.tradeParty.create({
      data: {
        factoryId,
        name,
        partyType: data.partyType || 'BOTH',
        gstin: data.gstin?.trim().toUpperCase() || '',
        panNumber: data.panNumber?.trim().toUpperCase() || '',
        contactPerson: data.contactPerson?.trim() || '',
        phone: data.phone?.trim() || '',
        email: data.email?.trim().toLowerCase() || '',
        address: data.address?.trim() || '',
        city: data.city?.trim() || '',
        state: data.state?.trim() || 'Gujarat',
        placeOfSupply: data.placeOfSupply?.trim() || '24-Gujarat',
        pincode: data.pincode?.trim() || '',
        defaultPurchaseDueDays: data.defaultPurchaseDueDays ?? 19,
        defaultSalesDueDays: data.defaultSalesDueDays ?? 45,
        interestRate: data.interestRate ?? 0,
        openingBalance: data.openingBalance ?? 0,
        openingBalanceType: data.openingBalanceType || 'CREDIT',
        notes: data.notes?.trim() || '',
        isActive: data.isActive !== undefined ? data.isActive : true,
        createdBy: userId ?? null,
        updatedBy: userId ?? null,
      },
    });
    return toTradePartyDTO(party);
  }

  public async updateParty(
    factoryId: string,
    partyId: string,
    data: Partial<{
      name: string;
      partyType: PartyTradeType;
      gstin: string;
      panNumber: string;
      contactPerson: string;
      phone: string;
      email: string;
      address: string;
      city: string;
      state: string;
      placeOfSupply: string;
      pincode: string;
      defaultPurchaseDueDays: number;
      defaultSalesDueDays: number;
      interestRate: number;
      openingBalance: number;
      openingBalanceType: 'DEBIT' | 'CREDIT';
      notes: string;
      isActive: boolean;
    }>,
    userId?: string,
  ) {
    const party = await this.getPartyById(factoryId, partyId);
    const updateData: Prisma.TradePartyUpdateInput = { updatedBy: userId ?? null };

    if (data.name && data.name.trim().toLowerCase() !== party.name.toLowerCase()) {
      const existing = await prisma.tradeParty.findFirst({
        where: {
          factoryId,
          id: { not: party.id },
          name: { equals: data.name.trim(), mode: 'insensitive' },
        },
      });
      if (existing) {
        throw ApiError.badRequest(`Another party named "${data.name}" already exists.`);
      }
      updateData.name = data.name.trim();
    }

    if (data.partyType) updateData.partyType = data.partyType;
    if (data.gstin !== undefined) updateData.gstin = data.gstin.trim().toUpperCase();
    if (data.panNumber !== undefined) updateData.panNumber = data.panNumber.trim().toUpperCase();
    if (data.contactPerson !== undefined) updateData.contactPerson = data.contactPerson.trim();
    if (data.phone !== undefined) updateData.phone = data.phone.trim();
    if (data.email !== undefined) updateData.email = data.email.trim().toLowerCase();
    if (data.address !== undefined) updateData.address = data.address.trim();
    if (data.city !== undefined) updateData.city = data.city.trim();
    if (data.state !== undefined) updateData.state = data.state.trim();
    if (data.placeOfSupply !== undefined) updateData.placeOfSupply = data.placeOfSupply.trim();
    if (data.pincode !== undefined) updateData.pincode = data.pincode.trim();
    if (data.defaultPurchaseDueDays !== undefined) updateData.defaultPurchaseDueDays = Number(data.defaultPurchaseDueDays);
    if (data.defaultSalesDueDays !== undefined) updateData.defaultSalesDueDays = Number(data.defaultSalesDueDays);
    if (data.interestRate !== undefined) updateData.interestRate = Number(data.interestRate);
    if (data.openingBalance !== undefined) updateData.openingBalance = Number(data.openingBalance);
    if (data.openingBalanceType !== undefined) updateData.openingBalanceType = data.openingBalanceType;
    if (data.notes !== undefined) updateData.notes = data.notes.trim();
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const updated = await prisma.tradeParty.update({ where: { id: party.id }, data: updateData });
    return toTradePartyDTO(updated);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // INVOICE CRUD & BALANCE CALCULATIONS
  // ───────────────────────────────────────────────────────────────────────────

  public async createInvoice(
    factoryId: string,
    dto: CreateInvoiceDto,
    userId?: string,
  ) {
    const invNumber = dto.invoiceNumber?.trim();
    const partyName = dto.partyName?.trim();

    if (!invNumber) throw ApiError.badRequest('Invoice number is required.');
    if (!partyName) throw ApiError.badRequest('Party name is required.');
    if (!dto.invoiceDate) throw ApiError.badRequest('Invoice date is required.');

    const existing = await prisma.invoice.findFirst({
      where: {
        factoryId,
        invoiceType: dto.invoiceType,
        invoiceNumber: { equals: invNumber, mode: 'insensitive' },
        partyName: { equals: partyName, mode: 'insensitive' },
        isActive: true,
      },
    });
    if (existing) {
      throw ApiError.badRequest(
        `Invoice #${invNumber} already exists for party "${partyName}". Duplicate invoices are not allowed.`,
      );
    }

    let partyId: string | null = null;
    if (dto.partyId && isValidId(dto.partyId)) {
      partyId = dto.partyId;
    } else {
      const party = await prisma.tradeParty.findFirst({
        where: { factoryId, name: { equals: partyName, mode: 'insensitive' } },
      });
      if (party) partyId = party.id;
    }

    let dueDays = dto.dueDays;
    if (dueDays === undefined || dueDays === null) {
      if (partyId) {
        const p = await prisma.tradeParty.findUnique({ where: { id: partyId } });
        if (p) {
          dueDays = dto.invoiceType === 'PURCHASE' ? p.defaultPurchaseDueDays : p.defaultSalesDueDays;
        }
      }
      if (dueDays === undefined) {
        dueDays = dto.invoiceType === 'PURCHASE' ? 19 : 45;
      }
    }

    const invDate = new Date(dto.invoiceDate);
    const dueDate = new Date(invDate.getTime() + dueDays * 86400000);

    let taxableAmount = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let totalDiscount = 0;

    const validatedItems = (dto.items || []).map((it) => {
      const qty = Number(it.quantity || 0);
      const rate = Number(it.rate || 0);
      const disc = Number(it.discount || 0);
      const itemTaxable = Math.max(0, Math.round((qty * rate - disc) * 100) / 100);
      const gstPct = Number(it.gstPercentage || 0);

      const isIgst = Boolean(it.igst && it.igst > 0);
      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      if (isIgst) {
        igst = Math.round(((itemTaxable * gstPct) / 100) * 100) / 100;
      } else {
        cgst = Math.round(((itemTaxable * (gstPct / 2)) / 100) * 100) / 100;
        sgst = Math.round(((itemTaxable * (gstPct / 2)) / 100) * 100) / 100;
      }

      const lineTotal = Math.round((itemTaxable + cgst + sgst + igst) * 100) / 100;
      taxableAmount += itemTaxable;
      cgstTotal += cgst;
      sgstTotal += sgst;
      igstTotal += igst;
      totalDiscount += disc;

      return {
        itemName: it.itemName.trim(),
        hsnSac: it.hsnSac?.trim() || '',
        description: it.description?.trim() || '',
        quantity: qty,
        unit: it.unit?.trim() || 'MTR',
        rate,
        discount: disc,
        taxableAmount: itemTaxable,
        gstPercentage: gstPct,
        cgst,
        sgst,
        igst,
        totalAmount: lineTotal,
        yarnId: it.yarnId || null,
        yarnName: it.yarnName?.trim() || '',
        isYarn: Boolean(it.isYarn),
        lotNo: it.lotNo?.trim() || '',
        grade: it.grade?.trim() || '',
        carton: it.carton !== undefined && it.carton !== null ? String(it.carton) : '',
        weight: Number(it.weight || 0),
      };
    });

    const freight = Number(dto.freight || 0);
    const otherCharges = Number(dto.otherCharges || 0);
    const roundOff = Number(dto.roundOff || 0);
    const subtotal = taxableAmount + totalDiscount;
    const computedTotal =
      Math.round((taxableAmount + cgstTotal + sgstTotal + igstTotal + freight + otherCharges + roundOff) * 100) / 100;
    const grandTotal = dto.grandTotal !== undefined && dto.grandTotal !== null ? Number(dto.grandTotal) : computedTotal;

    const outstandingAmount = grandTotal;
    const now = new Date();
    const isOverdue = now > dueDate && outstandingAmount > 0;
    const overdueDays = isOverdue ? Math.ceil((now.getTime() - dueDate.getTime()) / 86400000) : 0;
    const status: InvoicePaymentStatus = isOverdue ? 'OVERDUE' : 'UNPAID';

    const attachmentsCreate = (dto.attachments || []).map((a) => ({
      driveFileId: a.driveFileId || '',
      driveViewLink: a.driveViewLink || '',
      originalName: a.originalName,
      mimeType: a.mimeType,
      size: a.size,
      uploadDate: a.uploadDate || new Date(),
      category: a.category || 'OTHER',
      isDriveStorage: Boolean(a.isDriveStorage),
      localPath: a.localPath || '',
      storedFileId: a.storedFileId || null,
      objectKey: a.objectKey || '',
      storageProvider: a.storageProvider || 'legacy',
      uploadedBy: a.uploadedBy || userId || null,
    }));

    const invoice = await prisma.invoice.create({
      data: {
        factoryId,
        invoiceType: dto.invoiceType,
        invoiceNumber: invNumber,
        invoiceDate: invDate,
        partyId,
        partyName,
        partyGstin: dto.partyGstin?.trim().toUpperCase() || '',
        partyAddress: dto.partyAddress?.trim() || '',
        placeOfSupply: dto.placeOfSupply?.trim() || '24-Gujarat',
        dueDays,
        dueDate,
        paymentTerms: dto.paymentTerms || `Net ${dueDays} Days`,
        challanNo: dto.challanNo?.trim() || '',
        challanDate: dto.challanDate ? new Date(dto.challanDate) : null,
        orderNo: dto.orderNo?.trim() || '',
        orderDate: dto.orderDate ? new Date(dto.orderDate) : null,
        freight,
        buyerName: dto.buyerName?.trim() || '',
        buyerGstin: dto.buyerGstin?.trim() || '',
        buyerAddress: dto.buyerAddress?.trim() || '',
        consigneeName: dto.consigneeName?.trim() || '',
        consigneeGstin: dto.consigneeGstin?.trim() || '',
        consigneeAddress: dto.consigneeAddress?.trim() || '',
        issuerName: dto.issuerName?.trim() || '',
        issuerGstin: dto.issuerGstin?.trim() || '',
        issuerAddress: dto.issuerAddress?.trim() || '',
        subtotal,
        totalDiscount,
        taxableAmount,
        cgstTotal,
        sgstTotal,
        igstTotal,
        otherCharges,
        roundOff,
        grandTotal,
        paidAmount: 0,
        outstandingAmount,
        status,
        overdueDays,
        ocrExtracted: Boolean(dto.ocrExtracted),
        ocrConfidence: dto.ocrConfidence ?? null,
        internalRemarks: dto.internalRemarks?.trim() || '',
        createdBy: userId ?? null,
        updatedBy: userId ?? null,
        items: { create: validatedItems },
        attachments: { create: attachmentsCreate },
      },
      include: { items: true, attachments: true },
    });

    return toInvoiceDTO(invoice);
  }

  public async getInvoices(
    factoryId: string,
    params: {
      invoiceType?: InvoiceType;
      status?: InvoicePaymentStatus;
      partyId?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      isOverdue?: boolean;
    },
  ) {
    const where: Prisma.InvoiceWhereInput = { factoryId, isActive: true };
    if (params.invoiceType) where.invoiceType = params.invoiceType;
    if (params.status) where.status = params.status;
    if (params.partyId && isValidId(params.partyId)) where.partyId = params.partyId;

    if (params.startDate || params.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (params.startDate) dateFilter.gte = new Date(params.startDate);
      if (params.endDate) dateFilter.lte = new Date(params.endDate);
      where.invoiceDate = dateFilter;
    }

    if (params.search) {
      const q = params.search.trim();
      where.OR = [
        { invoiceNumber: { contains: q, mode: 'insensitive' } },
        { partyName: { contains: q, mode: 'insensitive' } },
        { partyGstin: { contains: q, mode: 'insensitive' } },
        { items: { some: { itemName: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        items: true,
        attachments: true,
        payments: {
          orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
          include: { proofAttachments: true },
        },
      },
    });

    return invoices.map(toInvoiceDTO);
  }

  public async getInvoiceById(factoryId: string, invoiceId: string) {
    if (!isValidId(invoiceId)) throw ApiError.badRequest('Invalid Invoice ID.');
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, factoryId, isActive: true },
      include: { items: true, attachments: true },
    });
    if (!invoice) throw ApiError.notFound('Invoice not found in your factory.');

    const payments = await prisma.payment.findMany({
      where: { invoiceId: invoice.id, factoryId },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      include: { proofAttachments: true },
    });

    return {
      invoice: toInvoiceDTO(invoice),
      payments: payments.map(toPaymentDTO),
    };
  }

  public async updateInvoice(
    factoryId: string,
    invoiceId: string,
    dto: Partial<CreateInvoiceDto>,
    userId?: string,
  ) {
    const existing = await prisma.invoice.findFirst({
      where: { id: invoiceId, factoryId, isActive: true },
      include: { items: true, attachments: true },
    });
    if (!existing) throw ApiError.notFound('Invoice not found in your factory.');

    let invoiceDate = existing.invoiceDate;
    let dueDays = existing.dueDays;
    let dueDate = existing.dueDate;
    let paymentTerms = existing.paymentTerms;

    if (dto.invoiceDate) {
      invoiceDate = new Date(dto.invoiceDate);
      dueDate = new Date(invoiceDate.getTime() + dueDays * 86400000);
    }
    if (dto.dueDays !== undefined) {
      dueDays = Number(dto.dueDays);
      dueDate = new Date(invoiceDate.getTime() + dueDays * 86400000);
      paymentTerms = `Net ${dueDays} Days`;
    }

    let taxableAmount = toNum(existing.taxableAmount);
    let cgstTotal = toNum(existing.cgstTotal);
    let sgstTotal = toNum(existing.sgstTotal);
    let igstTotal = toNum(existing.igstTotal);
    let totalDiscount = toNum(existing.totalDiscount);
    let subtotal = toNum(existing.subtotal);

    let newItemsData: Array<{
      itemName: string;
      hsnSac: string;
      description: string;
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
    }> | undefined;

    if (dto.items) {
      taxableAmount = 0;
      cgstTotal = 0;
      sgstTotal = 0;
      igstTotal = 0;
      totalDiscount = 0;

      newItemsData = dto.items.map((it) => {
        const qty = Number(it.quantity || 0);
        const rate = Number(it.rate || 0);
        const disc = Number(it.discount || 0);
        const itemTaxable = Math.max(0, Math.round((qty * rate - disc) * 100) / 100);
        const gstPct = Number(it.gstPercentage || 0);

        const isIgst = Boolean(it.igst && it.igst > 0);
        let cgst = 0;
        let sgst = 0;
        let igst = 0;

        if (isIgst) {
          igst = Math.round(((itemTaxable * gstPct) / 100) * 100) / 100;
        } else {
          cgst = Math.round(((itemTaxable * (gstPct / 2)) / 100) * 100) / 100;
          sgst = Math.round(((itemTaxable * (gstPct / 2)) / 100) * 100) / 100;
        }

        const lineTotal = Math.round((itemTaxable + cgst + sgst + igst) * 100) / 100;
        taxableAmount += itemTaxable;
        cgstTotal += cgst;
        sgstTotal += sgst;
        igstTotal += igst;
        totalDiscount += disc;

        return {
          itemName: it.itemName.trim(),
          hsnSac: it.hsnSac?.trim() || '',
          description: it.description?.trim() || '',
          quantity: qty,
          unit: it.unit?.trim() || 'MTR',
          rate,
          discount: disc,
          taxableAmount: itemTaxable,
          gstPercentage: gstPct,
          cgst,
          sgst,
          igst,
          totalAmount: lineTotal,
        };
      });

      subtotal = taxableAmount + totalDiscount;
    }

    const otherCharges = dto.otherCharges !== undefined ? Number(dto.otherCharges) : toNum(existing.otherCharges);
    const roundOff = dto.roundOff !== undefined ? Number(dto.roundOff) : toNum(existing.roundOff);
    const computedGrandTotal =
      Math.round((taxableAmount + cgstTotal + sgstTotal + igstTotal + otherCharges + roundOff) * 100) / 100;
    const grandTotal =
      dto.grandTotal !== undefined && dto.grandTotal !== null && String(dto.grandTotal) !== ''
        ? Number(dto.grandTotal)
        : computedGrandTotal;
    const paidAmount = toNum(existing.paidAmount);
    const outstandingAmount = Math.max(0, Math.round((grandTotal - paidAmount) * 100) / 100);

    const paymentCount = await prisma.payment.count({
      where: { invoiceId: existing.id, factoryId },
    });

    const now = new Date();
    let status: InvoicePaymentStatus = 'UNPAID';
    let overdueDays = 0;
    if (outstandingAmount <= 0 && (grandTotal > 0 || paidAmount > 0 || paymentCount > 0)) {
      status = 'PAID';
    } else if (outstandingAmount > 0 && now > dueDate) {
      status = 'OVERDUE';
      overdueDays = Math.ceil((now.getTime() - dueDate.getTime()) / 86400000);
    } else if (paidAmount > 0) {
      status = 'PARTIALLY_PAID';
    }

    const oldNeonAttachments = dto.attachments
      ? await prisma.invoiceAttachment.findMany({
          where: { invoiceId: existing.id, storageProvider: 'neon_s3' },
          select: { storedFileId: true, objectKey: true },
        })
      : [];

    const updated = await prisma.$transaction(async (tx) => {
      if (newItemsData) {
        await tx.invoiceLineItem.deleteMany({ where: { invoiceId: existing.id } });
      }
      if (dto.attachments) {
        await tx.invoiceAttachment.deleteMany({ where: { invoiceId: existing.id } });
      }

      return tx.invoice.update({
        where: { id: existing.id },
        data: {
          ...(dto.invoiceNumber && { invoiceNumber: dto.invoiceNumber.trim() }),
          invoiceDate,
          dueDays,
          dueDate,
          paymentTerms,
          ...(dto.partyName && { partyName: dto.partyName.trim() }),
          ...(dto.partyId && { partyId: dto.partyId }),
          ...(dto.partyGstin !== undefined && { partyGstin: dto.partyGstin.trim().toUpperCase() }),
          ...(dto.partyAddress !== undefined && { partyAddress: dto.partyAddress.trim() }),
          ...(dto.placeOfSupply !== undefined && { placeOfSupply: dto.placeOfSupply.trim() }),
          ...(dto.challanNo !== undefined && { challanNo: dto.challanNo.trim() }),
          ...(dto.challanDate !== undefined && {
            challanDate: dto.challanDate ? new Date(dto.challanDate) : null,
          }),
          ...(dto.internalRemarks !== undefined && { internalRemarks: dto.internalRemarks.trim() }),
          taxableAmount,
          cgstTotal,
          sgstTotal,
          igstTotal,
          totalDiscount,
          subtotal,
          otherCharges,
          roundOff,
          grandTotal,
          outstandingAmount,
          status,
          overdueDays,
          updatedBy: userId ?? null,
          ...(newItemsData && { items: { create: newItemsData } }),
          ...(dto.attachments && {
            attachments: {
              create: dto.attachments.map((a) => ({
                driveFileId: a.driveFileId || '',
                driveViewLink: a.driveViewLink || '',
                originalName: a.originalName,
                mimeType: a.mimeType,
                size: a.size,
                uploadDate: a.uploadDate || new Date(),
                category: a.category || 'OTHER',
                isDriveStorage: Boolean(a.isDriveStorage),
                localPath: a.localPath || '',
                storedFileId: a.storedFileId || null,
                objectKey: a.objectKey || '',
                storageProvider: a.storageProvider || 'legacy',
                uploadedBy: a.uploadedBy || userId || null,
              })),
            },
          }),
        },
        include: { items: true, attachments: true },
      });
    });

    // Clean up replaced Neon Object Storage files (never delete legacy Drive/local files)
    for (const old of oldNeonAttachments) {
      if (old.objectKey) {
        await neonStorageService.deleteFile(old.objectKey).catch(() => {});
      }
      if (old.storedFileId) {
        await prisma.storedFile.delete({ where: { id: old.storedFileId } }).catch(() => {});
      }
    }

    return toInvoiceDTO(updated);
  }

  public async deleteInvoice(factoryId: string, invoiceId: string): Promise<boolean> {
    const { invoice, payments } = await this.getInvoiceById(factoryId, invoiceId);
    if (payments.length > 0) {
      throw ApiError.badRequest(
        'Cannot delete invoice with recorded payments. Please remove payment entries first.',
      );
    }
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { isActive: false },
    });
    return true;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // PAYMENT MANAGEMENT
  // ───────────────────────────────────────────────────────────────────────────

  public async recordPayment(
    factoryId: string,
    dto: RecordPaymentDto,
    userId?: string,
  ) {
    const targetIds = Array.from(
      new Set(
        [
          ...(Array.isArray(dto.invoiceIds) ? dto.invoiceIds : []),
          ...(dto.invoiceId ? [dto.invoiceId] : []),
        ]
          .map((id) => String(id).trim())
          .filter(Boolean),
      ),
    );
    if (targetIds.length === 0) {
      throw ApiError.badRequest('At least one bill must be selected.');
    }

    const payAmount = Number(dto.amount || 0);
    if (Number.isNaN(payAmount) || payAmount < 0) {
      throw ApiError.badRequest('Payment amount cannot be negative.');
    }

    const invoicesToPay: Array<ReturnType<typeof toInvoiceDTO>> = [];
    for (const id of targetIds) {
      const { invoice } = await this.getInvoiceById(factoryId, id);
      if (invoice.grandTotal > 0 && invoice.outstandingAmount <= 0) {
        throw ApiError.badRequest(`Invoice ${invoice.invoiceNumber} is already fully settled.`);
      }
      invoicesToPay.push(invoice);
    }

    const result = await prisma.$transaction(async (tx) => {
      const createdPayments: Array<ReturnType<typeof toPaymentDTO>> = [];
      const updatedInvoices: Array<ReturnType<typeof toInvoiceDTO>> = [];

      for (const invoice of invoicesToPay) {
        const paymentType: PaymentType =
          invoice.invoiceType === 'PURCHASE' ? 'PAYMENT_MADE' : 'PAYMENT_RECEIVED';

        const payment = await tx.payment.create({
          data: {
            factoryId,
            invoiceId: invoice.id,
            partyId: invoice.partyId ?? null,
            paymentType,
            paymentDate: new Date(dto.paymentDate),
            amount: payAmount,
            paymentMode: dto.paymentMode || 'RTGS',
            bankName: dto.bankName?.trim() || '',
            transactionRef: dto.transactionRef?.trim() || '',
            chequeNumber: dto.chequeNumber?.trim() || '',
            remarks: dto.remarks?.trim() || '',
            createdBy: userId ?? null,
            updatedBy: userId ?? null,
            proofAttachments: {
              create: (dto.proofAttachments || []).map((a) => ({
                driveFileId: a.driveFileId || '',
                driveViewLink: a.driveViewLink || '',
                originalName: a.originalName,
                mimeType: a.mimeType,
                size: a.size,
                uploadDate: a.uploadDate || new Date(),
                category: a.category || 'PAYMENT_PROOF',
                isDriveStorage: Boolean(a.isDriveStorage),
                localPath: a.localPath || '',
                storedFileId: a.storedFileId || null,
                objectKey: a.objectKey || '',
                storageProvider: a.storageProvider || 'legacy',
                uploadedBy: a.uploadedBy || userId || null,
              })),
            },
          },
          include: { proofAttachments: true },
        });

        const allPayments = await tx.payment.findMany({
          where: { invoiceId: invoice.id, factoryId },
        });
        const totalPaid = Math.round(allPayments.reduce((sum, p) => sum + toNum(p.amount), 0) * 100) / 100;
        const outstandingAmount = Math.max(0, Math.round((invoice.grandTotal - totalPaid) * 100) / 100);

        const now = new Date();
        let status: InvoicePaymentStatus = 'UNPAID';
        let overdueDays = 0;
        if (outstandingAmount <= 0) {
          status = 'PAID';
        } else if (now > invoice.dueDate) {
          status = 'OVERDUE';
          overdueDays = Math.ceil((now.getTime() - invoice.dueDate.getTime()) / 86400000);
        } else if (totalPaid > 0) {
          status = 'PARTIALLY_PAID';
        }

        const updatedInvoice = await tx.invoice.update({
          where: { id: invoice.id },
          data: { paidAmount: totalPaid, outstandingAmount, status, overdueDays },
          include: { items: true, attachments: true },
        });

        createdPayments.push(toPaymentDTO(payment));
        updatedInvoices.push(toInvoiceDTO(updatedInvoice));
      }

      return {
        payment: createdPayments[0],
        payments: createdPayments,
        invoice: updatedInvoices[0],
        invoices: updatedInvoices,
      };
    });

    return result;
  }

  public async getPayments(
    factoryId: string,
    params: {
      invoiceId?: string;
      partyId?: string;
      paymentType?: PaymentType;
      paymentMode?: PaymentMode;
      startDate?: string;
      endDate?: string;
    },
  ) {
    const where: Prisma.PaymentWhereInput = { factoryId };
    if (params.invoiceId && isValidId(params.invoiceId)) where.invoiceId = params.invoiceId;
    if (params.partyId && isValidId(params.partyId)) where.partyId = params.partyId;
    if (params.paymentType) where.paymentType = params.paymentType;
    if (params.paymentMode) where.paymentMode = params.paymentMode;
    if (params.startDate || params.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (params.startDate) dateFilter.gte = new Date(params.startDate);
      if (params.endDate) dateFilter.lte = new Date(params.endDate);
      where.paymentDate = dateFilter;
    }

    const payments = await prisma.payment.findMany({
      where,
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceType: true,
            partyName: true,
            grandTotal: true,
            outstandingAmount: true,
          },
        },
        proofAttachments: true,
      },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
    });

    return payments.map(toPaymentDTO);
  }

  public async deletePayment(factoryId: string, paymentId: string) {
    if (!isValidId(paymentId)) throw ApiError.badRequest('Invalid Payment ID.');
    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, factoryId },
      include: { proofAttachments: true },
    });
    if (!payment) throw ApiError.notFound('Payment record not found.');

    const updatedInvoice = await prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: payment.id } });

      const invoice = await tx.invoice.findFirst({
        where: { id: payment.invoiceId, factoryId, isActive: true },
      });
      if (!invoice) throw ApiError.notFound('Invoice not found.');

      const remainingPayments = await tx.payment.findMany({
        where: { invoiceId: invoice.id, factoryId },
      });
      const totalPaid =
        Math.round(remainingPayments.reduce((sum, p) => sum + toNum(p.amount), 0) * 100) / 100;
      const grandTotal = toNum(invoice.grandTotal);
      const outstandingAmount = Math.max(0, Math.round((grandTotal - totalPaid) * 100) / 100);

      const now = new Date();
      let status: InvoicePaymentStatus = 'UNPAID';
      let overdueDays = 0;
      if (outstandingAmount <= 0) {
        status = 'PAID';
      } else if (now > invoice.dueDate) {
        status = 'OVERDUE';
        overdueDays = Math.ceil((now.getTime() - invoice.dueDate.getTime()) / 86400000);
      } else if (totalPaid > 0) {
        status = 'PARTIALLY_PAID';
      }

      return tx.invoice.update({
        where: { id: invoice.id },
        data: { paidAmount: totalPaid, outstandingAmount, status, overdueDays },
        include: { items: true, attachments: true },
      });
    });

    for (const att of payment.proofAttachments) {
      if (att.storageProvider === 'neon_s3') {
        if (att.objectKey) {
          const remainingRefs = await prisma.paymentAttachment.count({
            where: { objectKey: att.objectKey },
          });
          if (remainingRefs === 0) {
            await neonStorageService.deleteFile(att.objectKey).catch(() => {});
          }
        }
        if (att.storedFileId) {
          const remainingStoredRefs = await prisma.paymentAttachment.count({
            where: { storedFileId: att.storedFileId },
          });
          if (remainingStoredRefs === 0) {
            await prisma.storedFile.delete({ where: { id: att.storedFileId } }).catch(() => {});
          }
        }
      }
    }

    return { invoice: toInvoiceDTO(updatedInvoice) };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // INTEREST CALCULATION
  // ───────────────────────────────────────────────────────────────────────────

  public async calculateInterest(
    factoryId: string,
    invoiceId: string,
    params: { interestRate?: number; graceDays?: number; notes?: string },
  ) {
    const { invoice } = await this.getInvoiceById(factoryId, invoiceId);

    if (invoice.outstandingAmount <= 0) {
      throw ApiError.badRequest('Cannot calculate interest on fully settled invoices.');
    }

    const now = new Date();
    if (now <= invoice.dueDate) {
      throw ApiError.badRequest('Invoice is not yet overdue. Interest applies only to overdue balances.');
    }

    const graceDays = params.graceDays ?? invoice.interestGraceDays ?? 0;
    const totalOverdueDays = Math.ceil((now.getTime() - invoice.dueDate.getTime()) / 86400000);
    const chargeableDays = Math.max(0, totalOverdueDays - graceDays);

    if (chargeableDays <= 0) {
      throw ApiError.badRequest(`Within grace period of ${graceDays} days. No interest is payable.`);
    }

    const annualRate = params.interestRate ?? invoice.interestRate ?? 18;
    const dailyRate = annualRate / 100 / 365;
    const interestAmount = Math.round(invoice.outstandingAmount * dailyRate * chargeableDays * 100) / 100;

    const history = Array.isArray(invoice.interestHistory) ? [...invoice.interestHistory] : [];
    history.push({
      calculatedAt: now.toISOString(),
      overdueDays: totalOverdueDays,
      principalAmount: invoice.outstandingAmount,
      interestRate: annualRate,
      interestAmount,
      notes: params.notes || `Calculated for ${chargeableDays} overdue days at ${annualRate}% p.a.`,
    });

    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        interestEnabled: true,
        interestRate: annualRate,
        interestGraceDays: graceDays,
        interestAmount,
        interestHistory: history as unknown as Prisma.InputJsonValue,
      },
      include: { items: true, attachments: true },
    });

    return toInvoiceDTO(updated);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // OUTSTANDING DASHBOARD & ADVANCED REPORTING
  // ───────────────────────────────────────────────────────────────────────────

  public async getOutstandingSummary(factoryId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [invoices, paymentsThisMonth] = await Promise.all([
      prisma.invoice.findMany({
        where: { factoryId, isActive: true },
        select: {
          invoiceType: true,
          grandTotal: true,
          outstandingAmount: true,
          dueDate: true,
        },
      }),
      prisma.payment.findMany({
        where: { factoryId, paymentDate: { gte: startOfMonth } },
        select: { paymentType: true, amount: true },
      }),
    ]);

    let totalPurchaseAmount = 0;
    let totalSalesAmount = 0;
    let purchaseOutstanding = 0;
    let salesOutstanding = 0;
    let overduePayables = 0;
    let overdueReceivables = 0;

    for (const inv of invoices) {
      const grand = toNum(inv.grandTotal);
      const out = toNum(inv.outstandingAmount);
      if (inv.invoiceType === 'PURCHASE') {
        totalPurchaseAmount += grand;
        purchaseOutstanding += out;
        if (out > 0 && now > inv.dueDate) overduePayables += out;
      } else {
        totalSalesAmount += grand;
        salesOutstanding += out;
        if (out > 0 && now > inv.dueDate) overdueReceivables += out;
      }
    }

    let paymentsMadeThisMonth = 0;
    let paymentsReceivedThisMonth = 0;
    for (const p of paymentsThisMonth) {
      const amt = toNum(p.amount);
      if (p.paymentType === 'PAYMENT_MADE') paymentsMadeThisMonth += amt;
      else paymentsReceivedThisMonth += amt;
    }

    return {
      totalPurchaseAmount: Math.round(totalPurchaseAmount * 100) / 100,
      totalSalesAmount: Math.round(totalSalesAmount * 100) / 100,
      purchaseOutstanding: Math.round(purchaseOutstanding * 100) / 100,
      salesOutstanding: Math.round(salesOutstanding * 100) / 100,
      overduePayables: Math.round(overduePayables * 100) / 100,
      overdueReceivables: Math.round(overdueReceivables * 100) / 100,
      paymentsMadeThisMonth: Math.round(paymentsMadeThisMonth * 100) / 100,
      paymentsReceivedThisMonth: Math.round(paymentsReceivedThisMonth * 100) / 100,
    };
  }

  public async getOutstandingReports(
    factoryId: string,
    params: {
      reportType: 'PURCHASE' | 'SALES' | 'COMBINED' | 'PARTY_WISE' | 'AGEING';
      partyId?: string;
      startDate?: string;
      endDate?: string;
      status?: string;
    },
  ) {
    const where: Prisma.InvoiceWhereInput = {
      factoryId,
      isActive: true,
      outstandingAmount: { gt: 0 },
    };

    if (params.partyId && isValidId(params.partyId)) where.partyId = params.partyId;
    if (params.startDate || params.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (params.startDate) dateFilter.gte = new Date(params.startDate);
      if (params.endDate) dateFilter.lte = new Date(params.endDate);
      where.invoiceDate = dateFilter;
    }

    const now = new Date();
    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: { dueDate: 'asc' },
    });

    const mapped = invoices.map((inv) => {
      const isOverdue = now > inv.dueDate;
      const overdueDays = isOverdue ? Math.ceil((now.getTime() - inv.dueDate.getTime()) / 86400000) : 0;
      return {
        _id: inv.id,
        id: inv.id,
        invoiceType: inv.invoiceType,
        partyName: inv.partyName,
        partyGstin: inv.partyGstin,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        dueDays: inv.dueDays,
        dueDate: inv.dueDate,
        grandTotal: toNum(inv.grandTotal),
        paidAmount: toNum(inv.paidAmount),
        outstandingAmount: toNum(inv.outstandingAmount),
        overdueDays,
        status: inv.status,
        interestAmount: toNum(inv.interestAmount),
      };
    });

    if (params.reportType === 'PURCHASE') {
      const purchaseList = mapped.filter((i) => i.invoiceType === 'PURCHASE');
      const totalOutstanding = purchaseList.reduce((acc, i) => acc + i.outstandingAmount, 0);
      const totalOverdue = purchaseList
        .filter((i) => i.overdueDays > 0)
        .reduce((acc, i) => acc + i.outstandingAmount, 0);
      return {
        reportType: 'PURCHASE',
        invoices: purchaseList,
        totalOutstanding: Math.round(totalOutstanding * 100) / 100,
        totalOverdue: Math.round(totalOverdue * 100) / 100,
      };
    }

    if (params.reportType === 'SALES') {
      const salesList = mapped.filter((i) => i.invoiceType === 'SALES');
      const totalOutstanding = salesList.reduce((acc, i) => acc + i.outstandingAmount, 0);
      const totalOverdue = salesList
        .filter((i) => i.overdueDays > 0)
        .reduce((acc, i) => acc + i.outstandingAmount, 0);
      return {
        reportType: 'SALES',
        invoices: salesList,
        totalOutstanding: Math.round(totalOutstanding * 100) / 100,
        totalOverdue: Math.round(totalOverdue * 100) / 100,
      };
    }

    if (params.reportType === 'COMBINED') {
      const payables = mapped.filter((i) => i.invoiceType === 'PURCHASE');
      const receivables = mapped.filter((i) => i.invoiceType === 'SALES');
      const totalPayables = payables.reduce((acc, i) => acc + i.outstandingAmount, 0);
      const totalReceivables = receivables.reduce((acc, i) => acc + i.outstandingAmount, 0);
      const netPosition = totalReceivables - totalPayables;
      return {
        reportType: 'COMBINED',
        payables,
        receivables,
        totalPayables: Math.round(totalPayables * 100) / 100,
        totalReceivables: Math.round(totalReceivables * 100) / 100,
        netPosition: Math.round(netPosition * 100) / 100,
      };
    }

    if (params.reportType === 'AGEING') {
      const categories = {
        notYetDue: { count: 0, amount: 0, invoices: [] as typeof mapped },
        overdue1to30: { count: 0, amount: 0, invoices: [] as typeof mapped },
        overdue31to60: { count: 0, amount: 0, invoices: [] as typeof mapped },
        overdue61to90: { count: 0, amount: 0, invoices: [] as typeof mapped },
        overdueAbove90: { count: 0, amount: 0, invoices: [] as typeof mapped },
      };

      for (const inv of mapped) {
        if (inv.overdueDays === 0) {
          categories.notYetDue.count++;
          categories.notYetDue.amount += inv.outstandingAmount;
          categories.notYetDue.invoices.push(inv);
        } else if (inv.overdueDays <= 30) {
          categories.overdue1to30.count++;
          categories.overdue1to30.amount += inv.outstandingAmount;
          categories.overdue1to30.invoices.push(inv);
        } else if (inv.overdueDays <= 60) {
          categories.overdue31to60.count++;
          categories.overdue31to60.amount += inv.outstandingAmount;
          categories.overdue31to60.invoices.push(inv);
        } else if (inv.overdueDays <= 90) {
          categories.overdue61to90.count++;
          categories.overdue61to90.amount += inv.outstandingAmount;
          categories.overdue61to90.invoices.push(inv);
        } else {
          categories.overdueAbove90.count++;
          categories.overdueAbove90.amount += inv.outstandingAmount;
          categories.overdueAbove90.invoices.push(inv);
        }
      }

      const totalAgeingAmount = mapped.reduce((acc, i) => acc + i.outstandingAmount, 0);
      return {
        reportType: 'AGEING',
        categories,
        totalAgeingAmount: Math.round(totalAgeingAmount * 100) / 100,
      };
    }

    const partyGroups: Record<
      string,
      { partyName: string; totalOutstanding: number; totalOverdue: number; invoices: typeof mapped }
    > = {};
    for (const inv of mapped) {
      if (!partyGroups[inv.partyName]) {
        partyGroups[inv.partyName] = {
          partyName: inv.partyName,
          totalOutstanding: 0,
          totalOverdue: 0,
          invoices: [],
        };
      }
      partyGroups[inv.partyName]!.totalOutstanding += inv.outstandingAmount;
      if (inv.overdueDays > 0) partyGroups[inv.partyName]!.totalOverdue += inv.outstandingAmount;
      partyGroups[inv.partyName]!.invoices.push(inv);
    }

    return {
      reportType: 'PARTY_WISE',
      parties: Object.values(partyGroups),
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // PARTY LEDGER
  // ───────────────────────────────────────────────────────────────────────────

  public async getPartyLedger(
    factoryId: string,
    partyId: string,
    params: { startDate?: string; endDate?: string },
  ) {
    const party = await this.getPartyById(factoryId, partyId);

    const dateFilter: Prisma.DateTimeFilter = {};
    if (params.startDate) dateFilter.gte = new Date(params.startDate);
    if (params.endDate) dateFilter.lte = new Date(params.endDate);
    const hasDateFilter = Boolean(params.startDate || params.endDate);

    const invoices = await prisma.invoice.findMany({
      where: {
        factoryId,
        isActive: true,
        OR: [{ partyId: party.id }, { partyName: { equals: party.name, mode: 'insensitive' } }],
        ...(hasDateFilter && { invoiceDate: dateFilter }),
      },
      orderBy: { invoiceDate: 'asc' },
    });

    const payments = await prisma.payment.findMany({
      where: {
        factoryId,
        OR: [{ partyId: party.id }, { invoiceId: { in: invoices.map((i) => i.id) } }],
        ...(hasDateFilter && { paymentDate: dateFilter }),
      },
      orderBy: { paymentDate: 'asc' },
    });

    interface RawEvent {
      date: Date;
      type: 'PURCHASE' | 'SALES' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'PAYMENT_MADE' | 'PAYMENT_RECEIVED';
      ref: string;
      desc: string;
      amount: number;
    }

    const events: RawEvent[] = [];
    for (const inv of invoices) {
      events.push({
        date: inv.invoiceDate,
        type: inv.invoiceType,
        ref: inv.invoiceNumber,
        desc: `${inv.invoiceType.replace('_', ' ')} #${inv.invoiceNumber}`,
        amount: toNum(inv.grandTotal),
      });
    }
    for (const p of payments) {
      events.push({
        date: p.paymentDate,
        type: p.paymentType,
        ref: p.transactionRef || p.chequeNumber || 'PAYMENT',
        desc: `${p.paymentType === 'PAYMENT_MADE' ? 'Payment to Party' : 'Receipt from Party'} via ${p.paymentMode}`,
        amount: toNum(p.amount),
      });
    }

    events.sort((a, b) => a.date.getTime() - b.date.getTime());

    let runningBalance = party.openingBalance || 0;
    if (party.openingBalanceType === 'CREDIT') runningBalance = -runningBalance;

    let totalDebit = 0;
    let totalCredit = 0;

    const entries = events.map((ev) => {
      let debit = 0;
      let credit = 0;
      if (ev.type === 'SALES') {
        debit = ev.amount;
        runningBalance += debit;
        totalDebit += debit;
      } else if (ev.type === 'PAYMENT_RECEIVED') {
        credit = ev.amount;
        runningBalance -= credit;
        totalCredit += credit;
      } else if (ev.type === 'PURCHASE') {
        credit = ev.amount;
        runningBalance -= credit;
        totalCredit += credit;
      } else if (ev.type === 'PAYMENT_MADE') {
        debit = ev.amount;
        runningBalance += debit;
        totalDebit += debit;
      }

      return {
        date: ev.date,
        transactionType: ev.type,
        referenceNo: ev.ref,
        description: ev.desc,
        debit: Math.round(debit * 100) / 100,
        credit: Math.round(credit * 100) / 100,
        runningBalance: Math.round(runningBalance * 100) / 100,
      };
    });

    return {
      party,
      openingBalance: party.openingBalance || 0,
      closingBalance: Math.round(runningBalance * 100) / 100,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      entries,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // GOOGLE DRIVE CLOUD STATUS & DIAGNOSTICS
  // ───────────────────────────────────────────────────────────────────────────

  public async getGoogleDriveStatus(): Promise<{
    configured: boolean;
    storageMode: 'GOOGLE_DRIVE' | 'LOCAL_FACTORY_STORAGE';
    authMode: 'oauth' | 'service_account';
    accountEmail?: string;
    rootFolderId?: string;
  }> {
    const isConfigured = googleDriveService.isConfigured();
    const authMode = googleDriveService.authMode;
    return {
      configured: isConfigured,
      storageMode: isConfigured ? 'GOOGLE_DRIVE' : 'LOCAL_FACTORY_STORAGE',
      authMode,
      accountEmail:
        authMode === 'oauth'
          ? 'Google Account (OAuth 2.0)'
          : process.env['GOOGLE_DRIVE_CLIENT_EMAIL'] || process.env['GOOGLE_SERVICE_ACCOUNT_EMAIL'],
      rootFolderId: process.env['GOOGLE_DRIVE_FOLDER_ID'] || process.env['GOOGLE_FOLDER_ID'],
    };
  }

  public async testGoogleDriveConnection() {
    return googleDriveService.testConnection();
  }

  public async migrateLocalFiles(dryRun: boolean = false) {
    const isConfigured = googleDriveService.isConfigured();
    if (!dryRun) {
      if (!isConfigured) {
        throw ApiError.badRequest('Google Drive is not configured in environment variables.');
      }
      const testRes = await googleDriveService.testConnection();
      if (!testRes.authSuccess || !testRes.uploadCapable) {
        throw ApiError.badRequest(
          `Google Drive upload check failed: ${testRes.error || 'Authentication error'}`,
        );
      }
    }

    const allInvoices = await prisma.invoice.findMany({
      where: { attachments: { some: {} } },
      include: { attachments: true },
    });

    let totalLocalPdfs = 0;
    let readyForMigration = 0;
    let alreadyMigrated = 0;
    let missingLocalFiles = 0;
    let duplicateMatches = 0;
    let failed = 0;
    const errors: Array<{ invoiceNumber: string; error: string }> = [];

    for (const inv of allInvoices) {
      const attachment = inv.attachments[0];
      if (!attachment) continue;

      const isDrive =
        attachment.isDriveStorage === true &&
        Boolean(attachment.driveFileId && !attachment.driveFileId.startsWith('local_'));

      if (isDrive) {
        alreadyMigrated++;
        continue;
      }

      let localFilePath = attachment.localPath;
      if (!localFilePath || !fs.existsSync(localFilePath)) {
        const searchName = attachment.driveFileId
          ? attachment.driveFileId.replace(/^local_/, '')
          : attachment.originalName;
        const found = (googleDriveService as unknown as { findLocalFile: (n: string) => string | null }).findLocalFile(searchName);
        if (found && fs.existsSync(found)) {
          localFilePath = found;
        } else {
          const fallback = (googleDriveService as unknown as { findLocalFile: (n: string) => string | null }).findLocalFile(attachment.originalName);
          if (fallback && fs.existsSync(fallback)) localFilePath = fallback;
        }
      }

      if (!localFilePath || !fs.existsSync(localFilePath)) {
        missingLocalFiles++;
        failed++;
        errors.push({ invoiceNumber: inv.invoiceNumber, error: 'Local file not found on disk' });
        continue;
      }

      totalLocalPdfs++;
      let buffer: Buffer;
      let sha256: string;
      try {
        buffer = fs.readFileSync(localFilePath);
        sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      } catch (readErr: unknown) {
        failed++;
        errors.push({
          invoiceNumber: inv.invoiceNumber,
          error: `File read failed: ${readErr instanceof Error ? readErr.message : String(readErr)}`,
        });
        continue;
      }

      if (isConfigured) {
        try {
          const existing = await googleDriveService.findDriveFileByInvoice({
            invoiceId: inv.id,
            factoryId: inv.factoryId,
            sha256,
            fileSize: buffer.length,
          });
          if (existing) {
            duplicateMatches++;
            if (!dryRun) {
              await prisma.invoiceAttachment.update({
                where: { id: attachment.id },
                data: {
                  driveFileId: existing.fileId,
                  driveViewLink: existing.webViewLink || '',
                  isDriveStorage: true,
                  localPath: localFilePath,
                },
              });
            }
            continue;
          }
        } catch {
          // Ignore search error
        }
      }

      if (dryRun) {
        readyForMigration++;
        continue;
      }

      let factoryName = 'Default_Factory';
      const factory = await prisma.factory.findUnique({
        where: { id: inv.factoryId },
        select: { name: true },
      });
      if (factory?.name) factoryName = factory.name;

      const category = inv.invoiceType === 'SALES' ? 'Sales_Bills' : 'Purchase_Bills';
      const date = inv.invoiceDate ? new Date(inv.invoiceDate) : new Date();

      try {
        const uploadRes = await googleDriveService.uploadFile({
          buffer,
          fileName: attachment.originalName,
          mimeType: attachment.mimeType || 'application/pdf',
          factoryName,
          category,
          date,
          invoiceId: inv.id,
          factoryId: inv.factoryId,
        });

        if (!uploadRes.isDriveStorage || uploadRes.fileId.startsWith('local_')) {
          failed++;
          errors.push({ invoiceNumber: inv.invoiceNumber, error: 'Drive upload returned local storage fallback' });
          continue;
        }

        await prisma.invoiceAttachment.update({
          where: { id: attachment.id },
          data: {
            driveFileId: uploadRes.fileId,
            driveViewLink: uploadRes.webViewLink || '',
            isDriveStorage: true,
            localPath: localFilePath,
          },
        });
        readyForMigration++;
      } catch (err: unknown) {
        failed++;
        errors.push({
          invoiceNumber: inv.invoiceNumber,
          error: err instanceof Error ? err.message : 'Unknown upload error',
        });
      }
    }

    return {
      dryRun,
      totalInvoices: allInvoices.length,
      totalLocalPdfs,
      readyForMigration,
      alreadyMigrated,
      missingLocalFiles,
      duplicateMatches,
      failed,
      errors,
    };
  }

  // ───────────────────────────────────────────────────────────────────────────
  // BILL REGISTER REPORT (WITH PRESIGNED URLS) & BULK PDF ZIP EXTRACTION
  // ───────────────────────────────────────────────────────────────────────────

  public async getRegisterReport(
    factoryId: string,
    params: {
      startDate?: string;
      endDate?: string;
      invoiceType?: InvoiceType;
      apiBaseUrl?: string;
    },
  ) {
    const where: Prisma.InvoiceWhereInput = { factoryId, isActive: true };
    if (params.invoiceType) where.invoiceType = params.invoiceType;
    if (params.startDate || params.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (params.startDate) dateFilter.gte = new Date(params.startDate);
      if (params.endDate) {
        const end = new Date(params.endDate);
        end.setUTCHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.invoiceDate = dateFilter;
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        attachments: true,
        payments: {
          orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
          include: { proofAttachments: true },
        },
      },
    });

    const rows = await Promise.all(
      invoices.map(async (inv) => {
        const billAtt = inv.attachments[0] || null;
        let billPdfUrl = '';
        if (billAtt) {
          if (billAtt.storageProvider === 'neon_s3' && billAtt.objectKey) {
            billPdfUrl = await neonStorageService
              .getPresignedViewUrl(billAtt.objectKey, billAtt.originalName, billAtt.mimeType, 3600)
              .catch(() => '');
          } else if (billAtt.driveViewLink) {
            billPdfUrl = billAtt.driveViewLink;
          } else if (billAtt.driveFileId && params.apiBaseUrl) {
            billPdfUrl = `${params.apiBaseUrl}/sales-purchase/files/${encodeURIComponent(billAtt.driveFileId)}/stream`;
          }
        }

        const latestPayment = inv.payments[0] || null;
        const isPaid = inv.status === 'PAID' || inv.payments.length > 0;
        const chequeAtt = latestPayment?.proofAttachments?.[0] || null;
        let chequePhotoUrl = '';
        if (chequeAtt) {
          if (chequeAtt.storageProvider === 'neon_s3' && chequeAtt.objectKey) {
            chequePhotoUrl = await neonStorageService
              .getPresignedViewUrl(chequeAtt.objectKey, chequeAtt.originalName, chequeAtt.mimeType, 3600)
              .catch(() => '');
          } else if (chequeAtt.driveViewLink) {
            chequePhotoUrl = chequeAtt.driveViewLink;
          } else if (chequeAtt.driveFileId && params.apiBaseUrl) {
            chequePhotoUrl = `${params.apiBaseUrl}/sales-purchase/files/${encodeURIComponent(chequeAtt.driveFileId)}/stream`;
          }
        }

        return {
          id: inv.id,
          invoiceType: inv.invoiceType,
          invoiceNumber: inv.invoiceNumber,
          invoiceDate: inv.invoiceDate,
          partyName: inv.partyName,
          billFileName: billAtt?.originalName || '',
          billPdfUrl,
          paidStatus: isPaid ? 'PAID' : 'NOT PAID',
          paidDate: isPaid && latestPayment ? latestPayment.paymentDate : null,
          chequeNumber: latestPayment?.chequeNumber || '',
          chequePhotoName: chequeAtt?.originalName || '',
          chequePhotoUrl,
        };
      }),
    );

    return rows;
  }

  public async buildBillsZip(
    factoryId: string,
    params: {
      startDate?: string;
      endDate?: string;
      invoiceType?: InvoiceType;
    },
  ): Promise<{ zipBuffer: Buffer; fileCount: number }> {
    const where: Prisma.InvoiceWhereInput = { factoryId, isActive: true };
    if (params.invoiceType) where.invoiceType = params.invoiceType;
    if (params.startDate || params.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (params.startDate) dateFilter.gte = new Date(params.startDate);
      if (params.endDate) {
        const end = new Date(params.endDate);
        end.setUTCHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.invoiceDate = dateFilter;
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: [{ invoiceDate: 'asc' }, { invoiceNumber: 'asc' }],
      include: { attachments: true },
    });

    const zip = new AdmZip();
    let fileCount = 0;
    const usedNames = new Set<string>();

    for (const inv of invoices) {
      const att = inv.attachments[0];
      if (!att) continue;

      let buffer: Buffer | null = null;
      try {
        if (att.storageProvider === 'neon_s3' && att.objectKey) {
          buffer = await neonStorageService.getFileBuffer(att.objectKey);
        } else if (att.driveFileId || att.localPath) {
          const res = await googleDriveService.getFileStreamOrBuffer(att.driveFileId, att.localPath);
          buffer = res.buffer;
        }
      } catch {
        // Skip unreadable attachment without failing the whole zip
        continue;
      }

      if (!buffer) continue;

      const safeInvNo = inv.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeParty = inv.partyName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeOrig = att.originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const prefix = `${safeInvNo}_${safeParty}_`;
      const baseEntry = safeOrig.toLowerCase().startsWith(prefix.toLowerCase())
        ? safeOrig
        : `${prefix}${safeOrig}`;
      let entryName = `${inv.invoiceType}/${baseEntry}`;
      if (usedNames.has(entryName)) {
        entryName = `${inv.invoiceType}/${fileCount + 1}_${baseEntry}`;
      }
      usedNames.add(entryName);

      zip.addFile(entryName, buffer);
      fileCount++;
    }

    if (fileCount === 0) {
      throw ApiError.notFound('No bill PDFs found for the selected date range.');
    }

    return {
      zipBuffer: zip.toBuffer(),
      fileCount,
    };
  }
}

export const salesPurchaseService = new SalesPurchaseService();
