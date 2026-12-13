import { Prisma, TradeParty as PrismaTradeParty, PartyTradeType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { toGreySodaDTO, toPrismaPaymentTerms, ApiSodaPaymentTerms } from './grey-soda.model';
import { ApiError } from '../../utils/ApiError';
import { isValidId, toNum } from '../../utils/decimal';
import type {
  CreateGreySodaInput,
  UpdateGreySodaInput,
  CreateGreyPartyInput,
} from './grey-delivery.validation';

function round2(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

function resolveDeliveryQuantities(params: {
  deliveryStatus: 'PENDING' | 'PARTIAL' | 'DELIVERED';
  challanAmount: number;
  numberOfChallans: number;
  totalChallanAmount: number;
  deliveredChallans?: number;
  deliveredAmount?: number;
}): { deliveredChallans: number; deliveredAmount: number } {
  if (params.deliveryStatus === 'PENDING') {
    return { deliveredChallans: 0, deliveredAmount: 0 };
  }
  if (params.deliveryStatus === 'DELIVERED') {
    return {
      deliveredChallans: params.numberOfChallans,
      deliveredAmount: round2(params.totalChallanAmount),
    };
  }

  const deliveredChallans = params.deliveredChallans ?? 0;
  const deliveredAmount =
    params.deliveredAmount !== undefined
      ? round2(params.deliveredAmount)
      : round2(deliveredChallans * params.challanAmount);

  if (deliveredChallans < 0 || deliveredChallans > params.numberOfChallans) {
    throw ApiError.badRequest('Delivered challans must be between 0 and total number of challans');
  }
  if (deliveredAmount < 0 || deliveredAmount > round2(params.totalChallanAmount)) {
    throw ApiError.badRequest('Delivered meters must be between 0 and total meters');
  }
  if (deliveredChallans <= 0 && deliveredAmount <= 0) {
    throw ApiError.badRequest('Enter delivered challans or meters for partial delivery');
  }

  return { deliveredChallans, deliveredAmount };
}

function buildPartyAddress(party: PrismaTradeParty): string {
  const parts = [party.address, party.city, party.state, party.pincode]
    .map((p) => (p ? String(p).trim() : ''))
    .filter(Boolean);
  return parts.join(', ');
}

function toTradePartyDTO(p: PrismaTradeParty) {
  return {
    ...p,
    _id: p.id,
    interestRate: toNum(p.interestRate),
    openingBalance: toNum(p.openingBalance),
  };
}

export class GreyDeliveryService {
  static async getParties(factoryId: string, search?: string) {
    const where: Prisma.TradePartyWhereInput = { factoryId, isActive: true };
    if (search && search.trim()) {
      const term = search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { gstin: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
      ];
    }
    const parties = await prisma.tradeParty.findMany({
      where,
      orderBy: { name: 'asc' },
    });
    return parties.map(toTradePartyDTO);
  }

  static async createParty(
    factoryId: string,
    dto: CreateGreyPartyInput,
    userId?: string,
  ) {
    const trimmedName = dto.name.trim();
    const existing = await prisma.tradeParty.findFirst({
      where: {
        factoryId,
        name: { equals: trimmedName, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw ApiError.conflict(`Party "${trimmedName}" already exists in Party Master`);
    }

    const created = await prisma.tradeParty.create({
      data: {
        factoryId,
        name: trimmedName,
        partyType: (dto.partyType as PartyTradeType) || 'CUSTOMER',
        gstin: (dto.gstin || '').trim().toUpperCase(),
        phone: (dto.phone || '').trim(),
        address: (dto.address || '').trim(),
        city: (dto.city || '').trim(),
        state: (dto.state || 'Gujarat').trim(),
        pincode: (dto.pincode || '').trim(),
        isActive: true,
        createdBy: userId ?? null,
        updatedBy: userId ?? null,
      },
    });
    return toTradePartyDTO(created);
  }

  static async getBrokers(factoryId: string): Promise<string[]> {
    const rows = await prisma.greySoda.findMany({
      where: { factoryId, brokerName: { not: '' } },
      distinct: ['brokerName'],
      select: { brokerName: true },
    });
    return rows
      .map((r) => r.brokerName)
      .filter((b) => typeof b === 'string' && b.trim().length > 0)
      .sort((a, b) => a.localeCompare(b));
  }

  private static async generateSodaNumber(factoryId: string, sodaDate: Date): Promise<string> {
    const year = sodaDate.getFullYear();
    const prefix = `SODA-${year}-`;

    const latest = await prisma.greySoda.findFirst({
      where: { factoryId, sodaNumber: { startsWith: prefix } },
      orderBy: { sodaNumber: 'desc' },
      select: { sodaNumber: true },
    });

    let nextSeq = 1;
    if (latest?.sodaNumber) {
      const parts = latest.sodaNumber.split('-');
      const lastSeq = parseInt(parts[parts.length - 1] || '0', 10);
      if (!Number.isNaN(lastSeq) && lastSeq >= 1) {
        nextSeq = lastSeq + 1;
      }
    }

    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  private static async resolveParty(factoryId: string, partyId: string, label: string) {
    if (!isValidId(partyId)) {
      throw ApiError.badRequest(`Invalid ${label} ID`);
    }
    const party = await prisma.tradeParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) {
      throw ApiError.notFound(`${label} not found in this factory's Party Master`);
    }
    return party;
  }

  static async createSoda(
    factoryId: string,
    dto: CreateGreySodaInput,
    userId?: string,
    userName?: string,
  ) {
    const [billParty, deliveryToParty] = await Promise.all([
      this.resolveParty(factoryId, dto.billPartyId, 'Bill Party'),
      this.resolveParty(factoryId, dto.deliveryToPartyId, 'Delivery To Party'),
    ]);

    const parsedDate = new Date(dto.sodaDate);
    if (Number.isNaN(parsedDate.getTime())) {
      throw ApiError.badRequest('Invalid Soda date');
    }

    const billPartyAddress = buildPartyAddress(billParty);
    const resolvedDeliveryAddress =
      dto.deliveryAddressType === 'SAME_AS_BILL_PARTY'
        ? billPartyAddress
        : dto.deliveryAddress.trim();

    const totalChallanAmount = round2(dto.challanAmount * dto.numberOfChallans);
    const deliveryStatus = dto.deliveryStatus || 'PENDING';
    const { deliveredChallans, deliveredAmount } = resolveDeliveryQuantities({
      deliveryStatus,
      challanAmount: round2(dto.challanAmount),
      numberOfChallans: dto.numberOfChallans,
      totalChallanAmount,
      deliveredChallans: dto.deliveredChallans,
      deliveredAmount: dto.deliveredAmount,
    });
    let sodaNumber = await this.generateSodaNumber(factoryId, parsedDate);

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const created = await prisma.greySoda.create({
          data: {
            factoryId,
            sodaNumber,
            sodaDate: parsedDate,
            billPartyId: billParty.id,
            billPartyName: billParty.name,
            billPartyGST: (dto.billPartyGST || billParty.gstin || '').trim().toUpperCase(),
            billPartyAddress,
            deliveryToPartyId: deliveryToParty.id,
            deliveryToPartyName: deliveryToParty.name,
            deliveryToGST: (dto.deliveryToGST || deliveryToParty.gstin || '').trim().toUpperCase(),
            deliveryAddressType: dto.deliveryAddressType,
            deliveryAddress: resolvedDeliveryAddress,
            rate: round2(dto.rate),
            gstPercentage: round2(dto.gstPercentage),
            challanAmount: round2(dto.challanAmount),
            numberOfChallans: dto.numberOfChallans,
            totalChallanAmount,
            paymentTerms: toPrismaPaymentTerms(dto.paymentTerms as ApiSodaPaymentTerms),
            deliveryStatus,
            deliveredChallans,
            deliveredAmount,
            brokerName: (dto.brokerName || '').trim(),
            originalSodaMessage: dto.originalSodaMessage ?? '',
            createdBy: userId ?? null,
            createdByName: userName || 'System User',
            updatedBy: userId ?? null,
            updatedByName: userName || 'System User',
          },
        });
        return toGreySodaDTO(created);
      } catch (err: unknown) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && attempt === 0) {
          sodaNumber = await this.generateSodaNumber(factoryId, parsedDate);
          continue;
        }
        throw err;
      }
    }

    throw ApiError.internal('Failed to generate unique Soda number');
  }

  static async listSodas(
    factoryId: string,
    query: {
      search?: string;
      startDate?: string;
      endDate?: string;
      billPartyId?: string;
      deliveryToPartyId?: string;
      brokerName?: string;
      deliveryStatus?: 'PENDING' | 'PARTIAL' | 'DELIVERED';
      sortBy?: 'sodaDate' | 'totalChallanAmount' | 'createdAt';
      sortOrder?: 'asc' | 'desc';
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.GreySodaWhereInput = { factoryId };

    if (isValidId(query.billPartyId)) where.billPartyId = query.billPartyId;
    if (isValidId(query.deliveryToPartyId)) where.deliveryToPartyId = query.deliveryToPartyId;
    if (query.brokerName && query.brokerName.trim()) where.brokerName = query.brokerName.trim();
    if (
      query.deliveryStatus === 'PENDING' ||
      query.deliveryStatus === 'PARTIAL' ||
      query.deliveryStatus === 'DELIVERED'
    ) {
      where.deliveryStatus = query.deliveryStatus;
    }

    if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) {
        const start = new Date(query.startDate);
        if (!Number.isNaN(start.getTime())) {
          start.setHours(0, 0, 0, 0);
          dateFilter.gte = start;
        }
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        if (!Number.isNaN(end.getTime())) {
          end.setHours(23, 59, 59, 999);
          dateFilter.lte = end;
        }
      }
      where.sodaDate = dateFilter;
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.OR = [
        { sodaNumber: { contains: term, mode: 'insensitive' } },
        { billPartyName: { contains: term, mode: 'insensitive' } },
        { deliveryToPartyName: { contains: term, mode: 'insensitive' } },
        { brokerName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const allowedSortFields = ['sodaDate', 'totalChallanAmount', 'createdAt'] as const;
    const sortField = allowedSortFields.includes(query.sortBy as typeof allowedSortFields[number])
      ? (query.sortBy as typeof allowedSortFields[number])
      : 'sodaDate';
    const sortDir: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query.limit) || 25));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.greySoda.findMany({
        where,
        orderBy: [{ [sortField]: sortDir }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.greySoda.count({ where }),
    ]);

    return {
      items: items.map(toGreySodaDTO),
      pagination: {
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  static async getSodaById(factoryId: string, sodaId: string) {
    if (!isValidId(sodaId)) throw ApiError.badRequest('Invalid Soda ID');
    const soda = await prisma.greySoda.findFirst({ where: { id: sodaId, factoryId } });
    if (!soda) throw ApiError.notFound('Grey Delivery Soda record not found');
    return toGreySodaDTO(soda);
  }

  static async updateSoda(
    factoryId: string,
    sodaId: string,
    dto: UpdateGreySodaInput,
    userId?: string,
    userName?: string,
  ) {
    if (!isValidId(sodaId)) throw ApiError.badRequest('Invalid Soda ID');
    const existing = await prisma.greySoda.findFirst({ where: { id: sodaId, factoryId } });
    if (!existing) throw ApiError.notFound('Grey Delivery Soda record not found');

    const [billParty, deliveryToParty] = await Promise.all([
      this.resolveParty(factoryId, dto.billPartyId, 'Bill Party'),
      this.resolveParty(factoryId, dto.deliveryToPartyId, 'Delivery To Party'),
    ]);

    const parsedDate = new Date(dto.sodaDate);
    if (Number.isNaN(parsedDate.getTime())) throw ApiError.badRequest('Invalid Soda date');

    const billPartyAddress = buildPartyAddress(billParty);
    const resolvedDeliveryAddress =
      dto.deliveryAddressType === 'SAME_AS_BILL_PARTY'
        ? billPartyAddress
        : dto.deliveryAddress.trim();

    const totalChallanAmount = round2(dto.challanAmount * dto.numberOfChallans);
    const nextStatus = dto.deliveryStatus || existing.deliveryStatus;
    const { deliveredChallans, deliveredAmount } = resolveDeliveryQuantities({
      deliveryStatus: nextStatus,
      challanAmount: round2(dto.challanAmount),
      numberOfChallans: dto.numberOfChallans,
      totalChallanAmount,
      deliveredChallans: dto.deliveredChallans ?? existing.deliveredChallans,
      deliveredAmount: dto.deliveredAmount ?? toNum(existing.deliveredAmount),
    });

    const updated = await prisma.greySoda.update({
      where: { id: existing.id },
      data: {
        sodaDate: parsedDate,
        billPartyId: billParty.id,
        billPartyName: billParty.name,
        billPartyGST: (dto.billPartyGST || billParty.gstin || '').trim().toUpperCase(),
        billPartyAddress,
        deliveryToPartyId: deliveryToParty.id,
        deliveryToPartyName: deliveryToParty.name,
        deliveryToGST: (dto.deliveryToGST || deliveryToParty.gstin || '').trim().toUpperCase(),
        deliveryAddressType: dto.deliveryAddressType,
        deliveryAddress: resolvedDeliveryAddress,
        rate: round2(dto.rate),
        gstPercentage: round2(dto.gstPercentage),
        challanAmount: round2(dto.challanAmount),
        numberOfChallans: dto.numberOfChallans,
        totalChallanAmount,
        paymentTerms: toPrismaPaymentTerms(dto.paymentTerms as ApiSodaPaymentTerms),
        deliveryStatus: nextStatus,
        deliveredChallans,
        deliveredAmount,
        brokerName: (dto.brokerName || '').trim(),
        originalSodaMessage: dto.originalSodaMessage ?? '',
        updatedBy: userId ?? null,
        updatedByName: userName || 'System User',
      },
    });

    return toGreySodaDTO(updated);
  }

  static async updateDeliveryStatus(
    factoryId: string,
    sodaId: string,
    deliveryStatus: 'PENDING' | 'PARTIAL' | 'DELIVERED',
    deliveredChallans?: number,
    deliveredAmount?: number,
    userId?: string,
    userName?: string,
  ) {
    if (!isValidId(sodaId)) throw ApiError.badRequest('Invalid Soda ID');
    const existing = await prisma.greySoda.findFirst({ where: { id: sodaId, factoryId } });
    if (!existing) throw ApiError.notFound('Grey Delivery Soda record not found');

    const quantities = resolveDeliveryQuantities({
      deliveryStatus,
      challanAmount: toNum(existing.challanAmount),
      numberOfChallans: existing.numberOfChallans,
      totalChallanAmount: toNum(existing.totalChallanAmount),
      deliveredChallans,
      deliveredAmount,
    });

    const updated = await prisma.greySoda.update({
      where: { id: existing.id },
      data: {
        deliveryStatus,
        deliveredChallans: quantities.deliveredChallans,
        deliveredAmount: quantities.deliveredAmount,
        updatedBy: userId ?? null,
        updatedByName: userName || 'System User',
      },
    });
    return toGreySodaDTO(updated);
  }

  static async deleteSoda(factoryId: string, sodaId: string): Promise<void> {
    if (!isValidId(sodaId)) throw ApiError.badRequest('Invalid Soda ID');
    const existing = await prisma.greySoda.findFirst({ where: { id: sodaId, factoryId } });
    if (!existing) throw ApiError.notFound('Grey Delivery Soda record not found');
    await prisma.greySoda.delete({ where: { id: existing.id } });
  }
}
