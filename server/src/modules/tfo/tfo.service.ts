import {
  Prisma,
  TFOParty as PrismaTFOParty,
  TFODelivery as PrismaTFODelivery,
  TFODeliveryItem as PrismaTFODeliveryItem,
  TFOReceipt as PrismaTFOReceipt,
  TFOReceiptItem as PrismaTFOReceiptItem,
  TFOEmptyRollTransaction as PrismaTFOEmptyRollTransaction,
  TFOAuditLog as PrismaTFOAuditLog,
  TFODeliveryStatus,
  TFOEmptyRollType,
  TFORollSubType,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { isValidId, toNum, toOptNum } from '../../utils/decimal';

const round3 = (num: number): number => Math.round((num + Number.EPSILON) * 1000) / 1000;

export interface ITFODeliveryItemInput {
  yarnQuality: string;
  denier: number;
  requiredTpm: number;
  weightKg: number;
}

export interface ITFOReceiptItemInput {
  yarnQuality: string;
  denier: number;
  requiredTpm: number;
  actualTpm?: number;
  finishedRolls: number;
  weightKg: number;
}

function toPartyDTO(p: PrismaTFOParty) {
  return {
    ...p,
    _id: p.id,
    shortagePercentage: toNum(p.shortagePercentage),
  };
}

function toDeliveryDTO(
  d: PrismaTFODelivery & {
    items?: PrismaTFODeliveryItem[];
    party?: Partial<PrismaTFOParty> | null;
  },
) {
  return {
    ...d,
    _id: d.id,
    totalWeightKg: toNum(d.totalWeightKg),
    shortagePercentage: toNum(d.shortagePercentage),
    receivedWeightKg: toNum(d.receivedWeightKg),
    items: (d.items || []).map((it) => ({
      ...it,
      denier: toNum(it.denier),
      requiredTpm: toNum(it.requiredTpm),
      weightKg: toNum(it.weightKg),
    })),
    ...(d.party !== undefined && {
      partyId: d.party
        ? {
            ...d.party,
            _id: d.party.id,
            shortagePercentage:
              d.party.shortagePercentage !== undefined ? toNum(d.party.shortagePercentage) : 0,
          }
        : d.partyId,
    }),
  };
}

function toReceiptDTO(
  r: PrismaTFOReceipt & {
    items?: PrismaTFOReceiptItem[];
    party?: Partial<PrismaTFOParty> | null;
    delivery?: Partial<PrismaTFODelivery> | null;
  },
) {
  return {
    ...r,
    _id: r.id,
    totalWeightKg: toNum(r.totalWeightKg),
    items: (r.items || []).map((it) => ({
      ...it,
      denier: toNum(it.denier),
      requiredTpm: toNum(it.requiredTpm),
      actualTpm: toOptNum(it.actualTpm),
      weightKg: toNum(it.weightKg),
    })),
    ...(r.party !== undefined && {
      partyId: r.party ? { ...r.party, _id: r.party.id } : r.partyId,
    }),
    ...(r.delivery !== undefined && {
      deliveryId: r.delivery
        ? {
            ...r.delivery,
            _id: r.delivery.id,
            ...(r.delivery.totalWeightKg !== undefined && {
              totalWeightKg: toNum(r.delivery.totalWeightKg),
            }),
            ...(r.delivery.receivedWeightKg !== undefined && {
              receivedWeightKg: toNum(r.delivery.receivedWeightKg),
            }),
          }
        : r.deliveryId,
    }),
  };
}

function toRollTxnDTO(
  t: PrismaTFOEmptyRollTransaction & {
    party?: Partial<PrismaTFOParty> | null;
    delivery?: Partial<PrismaTFODelivery> | null;
    receipt?: Partial<PrismaTFOReceipt> | null;
  },
) {
  return {
    ...t,
    _id: t.id,
    ...(t.party !== undefined && { partyId: t.party ? { ...t.party, _id: t.party.id } : t.partyId }),
    ...(t.delivery !== undefined && {
      deliveryId: t.delivery ? { ...t.delivery, _id: t.delivery.id } : t.deliveryId,
    }),
    ...(t.receipt !== undefined && {
      receiptId: t.receipt ? { ...t.receipt, _id: t.receipt.id } : t.receiptId,
    }),
  };
}

function toAuditDTO(a: PrismaTFOAuditLog) {
  return { ...a, _id: a.id };
}

export class TFOService {
  // ─── Sequence Generators ────────────────────────────────────────────────────
  static async generateDeliveryNumber(factoryId: string): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prefix = `TFO-DEL-${yearMonth}`;
    const existing = await prisma.tFODelivery.findMany({
      where: { factoryId, deliveryNumber: { startsWith: `${prefix}-` } },
      select: { deliveryNumber: true },
    });

    let maxSeq = 0;
    const re = new RegExp(`^${prefix}-(\\d+)`);
    for (const item of existing) {
      const match = item.deliveryNumber.match(re);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }

    let nextSeq = maxSeq + 1;
    let candidate = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    while (await prisma.tFODelivery.findFirst({ where: { factoryId, deliveryNumber: candidate } })) {
      nextSeq++;
      candidate = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    }
    return candidate;
  }

  static async generateReceiptNumber(factoryId: string): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prefix = `TFO-REC-${yearMonth}`;
    const existing = await prisma.tFOReceipt.findMany({
      where: { factoryId, receiptNumber: { startsWith: `${prefix}-` } },
      select: { receiptNumber: true },
    });

    let maxSeq = 0;
    const re = new RegExp(`^${prefix}-(\\d+)`);
    for (const item of existing) {
      const match = item.receiptNumber.match(re);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }

    let nextSeq = maxSeq + 1;
    let candidate = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    while (await prisma.tFOReceipt.findFirst({ where: { factoryId, receiptNumber: candidate } })) {
      nextSeq++;
      candidate = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    }
    return candidate;
  }

  static async generateRollTransactionNumber(factoryId: string): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prefix = `TFO-ROLL-${yearMonth}`;
    const existing = await prisma.tFOEmptyRollTransaction.findMany({
      where: { factoryId, transactionNumber: { startsWith: `${prefix}-` } },
      select: { transactionNumber: true },
    });

    let maxSeq = 0;
    const re = new RegExp(`^${prefix}-(\\d+)`);
    for (const item of existing) {
      const match = item.transactionNumber.match(re);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }

    let nextSeq = maxSeq + 1;
    let candidate = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    while (
      await prisma.tFOEmptyRollTransaction.findFirst({
        where: { factoryId, transactionNumber: candidate },
      })
    ) {
      nextSeq++;
      candidate = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
    }
    return candidate;
  }

  // ─── Party Management ───────────────────────────────────────────────────────
  static async createParty(
    factoryId: string,
    data: {
      name: string;
      contactPerson?: string;
      phone?: string;
      address?: string;
      gstNumber?: string;
      notes?: string;
      shortagePercentage?: number;
      isActive?: boolean;
    },
    userId?: string,
  ) {
    const existing = await prisma.tFOParty.findFirst({
      where: { factoryId, name: { equals: data.name.trim(), mode: 'insensitive' } },
    });
    if (existing) {
      throw new Error(`TFO Party with name "${data.name}" already exists for this factory.`);
    }

    const party = await prisma.tFOParty.create({
      data: {
        factoryId,
        name: data.name.trim(),
        contactPerson: data.contactPerson?.trim() || '',
        phone: data.phone?.trim() || '',
        address: data.address?.trim() || '',
        gstNumber: data.gstNumber?.trim().toUpperCase() || '',
        notes: data.notes?.trim() || '',
        shortagePercentage: data.shortagePercentage ?? 0,
        isActive: data.isActive !== undefined ? data.isActive : true,
        createdBy: userId ?? null,
        updatedBy: userId ?? null,
      },
    });
    return toPartyDTO(party);
  }

  static async getParties(
    factoryId: string,
    options?: { search?: string; activeOnly?: boolean },
  ) {
    const where: Prisma.TFOPartyWhereInput = { factoryId };
    if (options?.activeOnly) where.isActive = true;
    if (options?.search) {
      const s = options.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { contactPerson: { contains: s, mode: 'insensitive' } },
        { phone: { contains: s, mode: 'insensitive' } },
        { gstNumber: { contains: s, mode: 'insensitive' } },
      ];
    }
    const parties = await prisma.tFOParty.findMany({ where, orderBy: { name: 'asc' } });
    return parties.map(toPartyDTO);
  }

  static async getPartyById(factoryId: string, partyId: string) {
    if (!isValidId(partyId)) return null;
    const p = await prisma.tFOParty.findFirst({ where: { id: partyId, factoryId } });
    return p ? toPartyDTO(p) : null;
  }

  static async updateParty(
    factoryId: string,
    partyId: string,
    data: Partial<{
      name: string;
      contactPerson: string;
      phone: string;
      address: string;
      gstNumber: string;
      notes: string;
      shortagePercentage: number;
      isActive: boolean;
    }>,
    userId?: string,
  ) {
    const party = await prisma.tFOParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw new Error('TFO Party not found');

    if (data.name && data.name.trim().toLowerCase() !== party.name.toLowerCase()) {
      const duplicate = await prisma.tFOParty.findFirst({
        where: {
          factoryId,
          id: { not: partyId },
          name: { equals: data.name.trim(), mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new Error(`Another TFO Party with name "${data.name}" already exists.`);
      }
    }

    const updated = await prisma.tFOParty.update({
      where: { id: partyId },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.contactPerson !== undefined && { contactPerson: data.contactPerson.trim() }),
        ...(data.phone !== undefined && { phone: data.phone.trim() }),
        ...(data.address !== undefined && { address: data.address.trim() }),
        ...(data.gstNumber !== undefined && { gstNumber: data.gstNumber.trim().toUpperCase() }),
        ...(data.notes !== undefined && { notes: data.notes.trim() }),
        ...(data.shortagePercentage !== undefined && { shortagePercentage: data.shortagePercentage }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        updatedBy: userId ?? null,
      },
    });
    return toPartyDTO(updated);
  }

  static async deleteParty(factoryId: string, partyId: string): Promise<void> {
    const party = await prisma.tFOParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw new Error('TFO Party not found');

    const [deliveryCount, receiptCount, rollTxnCount] = await Promise.all([
      prisma.tFODelivery.count({ where: { factoryId, partyId } }),
      prisma.tFOReceipt.count({ where: { factoryId, partyId } }),
      prisma.tFOEmptyRollTransaction.count({ where: { factoryId, partyId } }),
    ]);

    if (deliveryCount > 0 || receiptCount > 0 || rollTxnCount > 0) {
      throw new Error(
        `Cannot delete party "${party.name}". It has ${deliveryCount} deliveries, ${receiptCount} receipts, and ${rollTxnCount} roll transactions. You can deactivate the party instead.`,
      );
    }

    await prisma.tFOParty.delete({ where: { id: partyId } });
  }

  // ─── Delivery Management ────────────────────────────────────────────────────
  static async createDelivery(
    factoryId: string,
    data: {
      partyId: string;
      deliveryDate: string | Date;
      items: ITFODeliveryItemInput[];
      emptyRollsGiven?: number;
      shortagePercentage?: number;
      vehicleNumber?: string;
      challanNumber?: string;
      remarks?: string;
      attachmentUrl?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    const party = await prisma.tFOParty.findFirst({ where: { id: data.partyId, factoryId } });
    if (!party) {
      throw new Error('Selected TFO Party does not exist or does not belong to this factory');
    }

    const totalWeightKg = round3(
      data.items.reduce((sum, item) => sum + Number(item.weightKg || 0), 0),
    );
    if (totalWeightKg <= 0) {
      throw new Error('Total delivery weight must be greater than 0');
    }

    const deliveryNumber = await this.generateDeliveryNumber(factoryId);
    const emptyRollsGiven = Number(data.emptyRollsGiven || 0);
    const shortagePercentage =
      data.shortagePercentage !== undefined && data.shortagePercentage !== null
        ? Number(data.shortagePercentage)
        : toNum(party.shortagePercentage);

    const savedDelivery = await prisma.$transaction(async (tx) => {
      const created = await tx.tFODelivery.create({
        data: {
          factoryId,
          deliveryNumber,
          partyId: party.id,
          deliveryDate: new Date(data.deliveryDate),
          totalWeightKg,
          emptyRollsGiven,
          shortagePercentage,
          vehicleNumber: data.vehicleNumber || '',
          challanNumber: data.challanNumber || '',
          attachmentUrl: data.attachmentUrl || '',
          remarks: data.remarks || '',
          status: 'OPEN',
          receivedWeightKg: 0,
          receivedRolls: 0,
          createdBy: userId ?? null,
          updatedBy: userId ?? null,
          items: {
            create: data.items.map((it) => ({
              yarnQuality: it.yarnQuality.trim(),
              denier: it.denier,
              requiredTpm: it.requiredTpm,
              weightKg: it.weightKg,
            })),
          },
        },
        include: { items: true },
      });

      const dto = toDeliveryDTO(created);
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'DELIVERY',
          entityId: created.id,
          referenceNumber: deliveryNumber,
          action: 'CREATE',
          newState: dto as unknown as Prisma.InputJsonValue,
          reason: 'New yarn delivery created',
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });

      return dto;
    });

    return savedDelivery;
  }

  static async getDeliveries(
    factoryId: string,
    query: {
      partyId?: string;
      status?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.TFODeliveryWhereInput = { factoryId };
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.status && query.status !== 'ALL') where.status = query.status as TFODeliveryStatus;
    if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) dateFilter.gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.deliveryDate = dateFilter;
    }
    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { deliveryNumber: { contains: s, mode: 'insensitive' } },
        { challanNumber: { contains: s, mode: 'insensitive' } },
        { vehicleNumber: { contains: s, mode: 'insensitive' } },
        { remarks: { contains: s, mode: 'insensitive' } },
        { items: { some: { yarnQuality: { contains: s, mode: 'insensitive' } } } },
      ];
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(200, query.limit || 50);
    const skip = (page - 1) * limit;

    const [total, deliveries] = await Promise.all([
      prisma.tFODelivery.count({ where }),
      prisma.tFODelivery.findMany({
        where,
        include: {
          items: true,
          party: {
            select: {
              id: true,
              name: true,
              contactPerson: true,
              phone: true,
              address: true,
              gstNumber: true,
              shortagePercentage: true,
            },
          },
        },
        orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    const itemsWithBalance = deliveries.map((d) => {
      const dto = toDeliveryDTO(d);
      const shortagePercentage = dto.shortagePercentage ?? (d.party ? toNum(d.party.shortagePercentage) : 0);
      const allowableShortageKg = round3((dto.totalWeightKg * shortagePercentage) / 100);
      const expectedWeightKg = round3(dto.totalWeightKg - allowableShortageKg);
      const pendingWithoutShortageKg = round3(Math.max(0, dto.totalWeightKg - (dto.receivedWeightKg || 0)));
      const pendingWithShortageKg = round3(Math.max(0, expectedWeightKg - (dto.receivedWeightKg || 0)));
      return {
        ...dto,
        shortagePercentage,
        allowableShortageKg,
        pendingWithoutShortageKg,
        pendingWithShortageKg,
        pendingWeightKg: pendingWithoutShortageKg,
      };
    });

    return {
      items: itemsWithBalance,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    };
  }

  static async getDeliveryById(factoryId: string, deliveryId: string) {
    if (!isValidId(deliveryId)) throw new Error('Delivery not found');
    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: deliveryId, factoryId },
      include: {
        items: true,
        party: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            phone: true,
            address: true,
            gstNumber: true,
            shortagePercentage: true,
          },
        },
      },
    });
    if (!delivery) throw new Error('Delivery not found');

    const receipts = await prisma.tFOReceipt.findMany({
      where: { factoryId, deliveryId },
      include: { items: true },
      orderBy: [{ receiptDate: 'desc' }, { createdAt: 'desc' }],
    });

    const dto = toDeliveryDTO(delivery);
    const shortagePercentage =
      dto.shortagePercentage ?? (delivery.party ? toNum(delivery.party.shortagePercentage) : 0);
    const allowableShortageKg = round3((dto.totalWeightKg * shortagePercentage) / 100);
    const expectedWeightKg = round3(dto.totalWeightKg - allowableShortageKg);
    const pendingWithoutShortageKg = round3(Math.max(0, dto.totalWeightKg - (dto.receivedWeightKg || 0)));
    const pendingWithShortageKg = round3(Math.max(0, expectedWeightKg - (dto.receivedWeightKg || 0)));

    return {
      ...dto,
      shortagePercentage,
      allowableShortageKg,
      pendingWithoutShortageKg,
      pendingWithShortageKg,
      pendingWeightKg: pendingWithoutShortageKg,
      receipts: receipts.map(toReceiptDTO),
    };
  }

  static async updateDelivery(
    factoryId: string,
    deliveryId: string,
    data: {
      partyId?: string;
      deliveryDate?: string;
      items?: ITFODeliveryItemInput[];
      emptyRollsGiven?: number;
      vehicleNumber?: string;
      challanNumber?: string;
      remarks?: string;
      attachmentUrl?: string;
      shortagePercentage?: number;
      reason?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: deliveryId, factoryId },
      include: { items: true },
    });
    if (!delivery) throw new Error('Delivery not found');

    const previousState = toDeliveryDTO(delivery);
    const receivedWeightKg = toNum(delivery.receivedWeightKg);

    if (data.partyId && data.partyId !== delivery.partyId) {
      const receiptsCount = await prisma.tFOReceipt.count({ where: { factoryId, deliveryId: delivery.id } });
      if (receiptsCount > 0) {
        throw new Error('Cannot change party for a delivery that already has material receipts recorded.');
      }
      const newParty = await prisma.tFOParty.findFirst({ where: { id: data.partyId, factoryId } });
      if (!newParty) throw new Error('Selected TFO Party does not exist.');
    }

    let newTotalWeightKg = toNum(delivery.totalWeightKg);
    if (data.items && data.items.length > 0) {
      newTotalWeightKg = round3(data.items.reduce((sum, item) => sum + Number(item.weightKg || 0), 0));
      if (newTotalWeightKg < receivedWeightKg) {
        throw new Error(
          `Cannot reduce delivery weight to ${newTotalWeightKg} KG because ${receivedWeightKg} KG has already been received against this delivery.`,
        );
      }
    }

    const shortagePct =
      data.shortagePercentage !== undefined && data.shortagePercentage !== null
        ? Number(data.shortagePercentage)
        : toNum(delivery.shortagePercentage);
    const expectedWeight = round3(newTotalWeightKg * (1 - shortagePct / 100));

    let newStatus: TFODeliveryStatus = 'OPEN';
    if (receivedWeightKg >= expectedWeight - 0.001) newStatus = 'CLOSED';
    else if (receivedWeightKg > 0.001) newStatus = 'PARTIALLY_RECEIVED';

    const updatedDto = await prisma.$transaction(async (tx) => {
      if (data.partyId && data.partyId !== delivery.partyId) {
        await tx.tFOEmptyRollTransaction.updateMany({
          where: { factoryId, deliveryId: delivery.id },
          data: { partyId: data.partyId },
        });
      }

      if (data.items && data.items.length > 0) {
        await tx.tFODeliveryItem.deleteMany({ where: { deliveryId: delivery.id } });
      }

      const updated = await tx.tFODelivery.update({
        where: { id: delivery.id },
        data: {
          ...(data.partyId && { partyId: data.partyId }),
          ...(data.deliveryDate && { deliveryDate: new Date(data.deliveryDate) }),
          ...(data.vehicleNumber !== undefined && { vehicleNumber: data.vehicleNumber }),
          ...(data.challanNumber !== undefined && { challanNumber: data.challanNumber }),
          ...(data.remarks !== undefined && { remarks: data.remarks }),
          ...(data.attachmentUrl !== undefined && { attachmentUrl: data.attachmentUrl }),
          ...(data.emptyRollsGiven !== undefined && { emptyRollsGiven: data.emptyRollsGiven }),
          shortagePercentage: shortagePct,
          totalWeightKg: newTotalWeightKg,
          status: newStatus,
          updatedBy: userId ?? null,
          ...(data.items && data.items.length > 0 && {
            items: {
              create: data.items.map((it) => ({
                yarnQuality: it.yarnQuality.trim(),
                denier: it.denier,
                requiredTpm: it.requiredTpm,
                weightKg: it.weightKg,
              })),
            },
          }),
        },
        include: { items: true },
      });

      const dto = toDeliveryDTO(updated);
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'DELIVERY',
          entityId: delivery.id,
          referenceNumber: delivery.deliveryNumber,
          action: 'UPDATE',
          previousState: previousState as unknown as Prisma.InputJsonValue,
          newState: dto as unknown as Prisma.InputJsonValue,
          reason: data.reason || 'Delivery details updated',
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });

      return dto;
    });

    return updatedDto;
  }

  static async deleteDelivery(
    factoryId: string,
    deliveryId: string,
    reason: string,
    userId?: string,
    userName?: string,
  ): Promise<void> {
    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: deliveryId, factoryId },
      include: { items: true },
    });
    if (!delivery) throw new Error('Delivery not found');

    const receiptsCount = await prisma.tFOReceipt.count({ where: { factoryId, deliveryId: delivery.id } });
    if (receiptsCount > 0) {
      throw new Error(
        `Cannot delete delivery "${delivery.deliveryNumber}". It already has ${receiptsCount} receipt(s) recorded against it. Delete receipts first.`,
      );
    }

    const previousState = toDeliveryDTO(delivery);

    await prisma.$transaction([
      prisma.tFOEmptyRollTransaction.deleteMany({ where: { factoryId, deliveryId: delivery.id } }),
      prisma.tFODelivery.delete({ where: { id: delivery.id } }),
      prisma.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'DELIVERY',
          entityId: delivery.id,
          referenceNumber: delivery.deliveryNumber,
          action: 'DELETE',
          previousState: previousState as unknown as Prisma.InputJsonValue,
          reason,
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      }),
    ]);
  }

  // ─── Receipt Management ─────────────────────────────────────────────────────
  static async createReceipt(
    factoryId: string,
    data: {
      deliveryId: string;
      partyId: string;
      receiptDate: string | Date;
      items: ITFOReceiptItemInput[];
      emptyRollsReturned?: number;
      remarks?: string;
      attachmentUrl?: string;
      idempotencyKey?: string;
      overrideOverDelivery?: boolean;
      shortagePercentage?: number;
      adjustment?: {
        secondaryDeliveryId: string;
        primaryWeightKg: number;
        secondaryWeightKg: number;
        primaryRolls?: number;
        secondaryRolls?: number;
      };
    },
    userId?: string,
    userName?: string,
  ) {
    if (data.idempotencyKey) {
      const existing = await prisma.tFOReceipt.findFirst({
        where: { factoryId, idempotencyKey: data.idempotencyKey },
        include: { items: true },
      });
      if (existing) return toReceiptDTO(existing);
    }

    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: data.deliveryId, factoryId },
    });
    if (!delivery) throw new Error('Delivery not found or does not belong to this factory');
    if (delivery.partyId !== data.partyId) {
      throw new Error('The selected receipt party does not match the delivery party');
    }

    const effectiveShortagePct =
      data.shortagePercentage !== undefined && data.shortagePercentage !== null
        ? Number(data.shortagePercentage)
        : toNum(delivery.shortagePercentage);

    const totalWeightKg = round3(
      data.items.reduce((sum, item) => sum + Number(item.weightKg || 0), 0),
    );
    if (totalWeightKg <= 0) throw new Error('Total received weight must be greater than 0');

    const finishedRolls = data.items.reduce((sum, item) => sum + Number(item.finishedRolls || 0), 0);
    const emptyRollsReturned = Number(data.emptyRollsReturned || 0);

    if (emptyRollsReturned > 0) {
      const rollBalance = await this.getPartyRollBalance(factoryId, delivery.partyId);
      const allowableRolls = rollBalance.pendingRolls + finishedRolls;
      if (emptyRollsReturned > allowableRolls) {
        throw ApiError.badRequest(
          `Cannot return ${emptyRollsReturned} empty rolls. Only ${allowableRolls} empty rolls are pending return for this TFO party (including ${finishedRolls} rolls in this receipt).`,
        );
      }
    }

    // ─── Case A: Adjustment into Secondary Delivery ───────────────────────────
    if (data.adjustment && data.adjustment.secondaryDeliveryId) {
      const secondaryDelivery = await prisma.tFODelivery.findFirst({
        where: { id: data.adjustment.secondaryDeliveryId, factoryId },
      });
      if (!secondaryDelivery) throw ApiError.notFound('Secondary delivery reference not found');
      if (secondaryDelivery.partyId !== data.partyId) {
        throw ApiError.badRequest('Secondary delivery belongs to a different TFO party');
      }

      const primaryWeightKg = round3(data.adjustment.primaryWeightKg);
      const secondaryWeightKg = round3(data.adjustment.secondaryWeightKg);
      if (Math.abs(round3(primaryWeightKg + secondaryWeightKg) - totalWeightKg) > 0.05) {
        throw ApiError.badRequest(
          `Sum of split weights (${primaryWeightKg} + ${secondaryWeightKg} = ${round3(primaryWeightKg + secondaryWeightKg)} KG) does not match total receipt weight (${totalWeightKg} KG)`,
        );
      }

      const primaryItems: ITFOReceiptItemInput[] = [];
      const secondaryItems: ITFOReceiptItemInput[] = [];
      let pWeightSum = 0;
      let sWeightSum = 0;
      let pRollsSum = 0;
      let sRollsSum = 0;

      const targetPrimaryRolls =
        data.adjustment.primaryRolls !== undefined
          ? data.adjustment.primaryRolls
          : Math.round(finishedRolls * (primaryWeightKg / totalWeightKg));
      const targetSecondaryRolls =
        data.adjustment.secondaryRolls !== undefined
          ? data.adjustment.secondaryRolls
          : Math.max(0, finishedRolls - targetPrimaryRolls);

      for (let i = 0; i < data.items.length; i++) {
        const it = data.items[i];
        const isLast = i === data.items.length - 1;
        const itWeight = Number(it.weightKg || 0);
        const itRolls = Number(it.finishedRolls || 0);
        const ratio = totalWeightKg > 0 ? itWeight / totalWeightKg : 1 / data.items.length;

        const pWeight = isLast ? round3(primaryWeightKg - pWeightSum) : round3(primaryWeightKg * ratio);
        const sWeight = isLast ? round3(secondaryWeightKg - sWeightSum) : round3(secondaryWeightKg * ratio);
        pWeightSum = round3(pWeightSum + pWeight);
        sWeightSum = round3(sWeightSum + sWeight);

        const pRolls = isLast
          ? Math.max(0, targetPrimaryRolls - pRollsSum)
          : Math.round(itRolls * (primaryWeightKg / totalWeightKg));
        const sRolls = isLast
          ? Math.max(0, targetSecondaryRolls - sRollsSum)
          : Math.max(0, itRolls - pRolls);
        pRollsSum += pRolls;
        sRollsSum += sRolls;

        primaryItems.push({
          yarnQuality: it.yarnQuality,
          denier: it.denier,
          requiredTpm: it.requiredTpm,
          actualTpm: it.actualTpm,
          finishedRolls: pRolls,
          weightKg: Math.max(0.001, pWeight),
        });
        secondaryItems.push({
          yarnQuality: it.yarnQuality,
          denier: it.denier,
          requiredTpm: it.requiredTpm,
          actualTpm: it.actualTpm,
          finishedRolls: sRolls,
          weightKg: Math.max(0.001, sWeight),
        });
      }

      const primaryReceiptNumber = await this.generateReceiptNumber(factoryId);
      const secondaryReceiptNumber = await this.generateReceiptNumber(factoryId);
      const rollTxnNumber = emptyRollsReturned > 0 ? await this.generateRollTransactionNumber(factoryId) : null;

      return await prisma.$transaction(async (tx) => {
        const savedPrimary = await tx.tFOReceipt.create({
          data: {
            factoryId,
            receiptNumber: primaryReceiptNumber,
            deliveryId: delivery.id,
            partyId: delivery.partyId,
            receiptDate: new Date(data.receiptDate),
            totalWeightKg: primaryWeightKg,
            finishedRolls: pRollsSum,
            emptyRollsReturned,
            attachmentUrl: data.attachmentUrl || '',
            remarks:
              (data.remarks ? `${data.remarks} | ` : '') +
              `Split: ${primaryWeightKg} KG to ${delivery.deliveryNumber}, ${secondaryWeightKg} KG adjusted to ${secondaryDelivery.deliveryNumber}`,
            overrideOverDelivery: false,
            createdBy: userId ?? null,
            items: { create: primaryItems },
          },
          include: { items: true },
        });

        const pNewReceived = round3(toNum(delivery.receivedWeightKg) + primaryWeightKg);
        const pExpected = round3(toNum(delivery.totalWeightKg) * (1 - effectiveShortagePct / 100));
        await tx.tFODelivery.update({
          where: { id: delivery.id },
          data: {
            shortagePercentage: effectiveShortagePct,
            receivedWeightKg: pNewReceived,
            receivedRolls: delivery.receivedRolls + pRollsSum,
            status: pNewReceived >= pExpected - 0.001 ? 'CLOSED' : 'PARTIALLY_RECEIVED',
          },
        });

        const savedSecondary = await tx.tFOReceipt.create({
          data: {
            factoryId,
            receiptNumber: secondaryReceiptNumber === primaryReceiptNumber ? `${secondaryReceiptNumber}-B` : secondaryReceiptNumber,
            deliveryId: secondaryDelivery.id,
            partyId: secondaryDelivery.partyId,
            receiptDate: new Date(data.receiptDate),
            totalWeightKg: secondaryWeightKg,
            finishedRolls: sRollsSum,
            emptyRollsReturned: 0,
            attachmentUrl: data.attachmentUrl || '',
            remarks:
              (data.remarks ? `${data.remarks} | ` : '') +
              `Adjusted excess: ${secondaryWeightKg} KG from ${delivery.deliveryNumber} (Receipt ${primaryReceiptNumber})`,
            overrideOverDelivery: false,
            createdBy: userId ?? null,
            items: { create: secondaryItems },
          },
          include: { items: true },
        });

        const sNewReceived = round3(toNum(secondaryDelivery.receivedWeightKg) + secondaryWeightKg);
        const sExpected = round3(
          toNum(secondaryDelivery.totalWeightKg) * (1 - toNum(secondaryDelivery.shortagePercentage) / 100),
        );
        await tx.tFODelivery.update({
          where: { id: secondaryDelivery.id },
          data: {
            receivedWeightKg: sNewReceived,
            receivedRolls: secondaryDelivery.receivedRolls + sRollsSum,
            status: sNewReceived >= sExpected - 0.001 ? 'CLOSED' : 'PARTIALLY_RECEIVED',
          },
        });

        if (emptyRollsReturned > 0 && rollTxnNumber) {
          await tx.tFOEmptyRollTransaction.create({
            data: {
              factoryId,
              transactionNumber: rollTxnNumber,
              partyId: delivery.partyId,
              deliveryId: delivery.id,
              receiptId: savedPrimary.id,
              date: new Date(data.receiptDate),
              transactionType: 'RETURN',
              quantity: emptyRollsReturned,
              remarks: `Auto-recorded with split receipt ${primaryReceiptNumber}`,
              createdBy: userId ?? null,
            },
          });
        }

        const primaryDto = toReceiptDTO(savedPrimary);
        const secondaryDto = toReceiptDTO(savedSecondary);

        await tx.tFOAuditLog.createMany({
          data: [
            {
              factoryId,
              entityType: 'RECEIPT',
              entityId: savedPrimary.id,
              referenceNumber: primaryReceiptNumber,
              action: 'CREATE',
              newState: primaryDto as unknown as Prisma.InputJsonValue,
              reason: `Split material receipt recorded: ${primaryWeightKg} KG against ${delivery.deliveryNumber}, ${secondaryWeightKg} KG adjusted to ${secondaryDelivery.deliveryNumber}`,
              performedBy: userId ?? null,
              performedByName: userName || 'System User',
            },
            {
              factoryId,
              entityType: 'RECEIPT',
              entityId: savedSecondary.id,
              referenceNumber: savedSecondary.receiptNumber,
              action: 'CREATE',
              newState: secondaryDto as unknown as Prisma.InputJsonValue,
              reason: `Adjusted excess material receipt recorded: ${secondaryWeightKg} KG from ${delivery.deliveryNumber} to ${secondaryDelivery.deliveryNumber}`,
              performedBy: userId ?? null,
              performedByName: userName || 'System User',
            },
          ],
        });

        return {
          ...primaryDto,
          adjustedReceipt: secondaryDto,
        };
      });
    }

    // ─── Case B: Standard Single Delivery Receipt ─────────────────────────────
    const delTotalWeight = toNum(delivery.totalWeightKg);
    const delReceivedWeight = toNum(delivery.receivedWeightKg);
    const currentPending = round3(Math.max(0, delTotalWeight - delReceivedWeight));
    const expectedWeight = round3(delTotalWeight * (1 - effectiveShortagePct / 100));
    const currentPendingWithShortage = round3(Math.max(0, expectedWeight - delReceivedWeight));
    const isOverDelivery = totalWeightKg > currentPending + 0.001;

    if (isOverDelivery && !data.overrideOverDelivery) {
      const error = new Error(
        `Received weight (${totalWeightKg} KG) exceeds pending delivery weight (${currentPending} KG). Authorized override or adjustment in other delivery required.`,
      ) as Error & { status?: number; code?: string; details?: Record<string, unknown> };
      error.status = 400;
      error.code = 'OVER_DELIVERY_WARNING';
      error.details = {
        pendingWeightKg: currentPending,
        pendingWithShortageKg: currentPendingWithShortage,
        shortagePercentage: effectiveShortagePct,
        deliveredWeightKg: delTotalWeight,
        alreadyReceivedWeightKg: delReceivedWeight,
        requestedReceivedKg: totalWeightKg,
        excessWithoutShortageKg: round3(Math.max(0, totalWeightKg - currentPending)),
        excessWithShortageKg: round3(Math.max(0, totalWeightKg - currentPendingWithShortage)),
        partyId: delivery.partyId,
        requiresOverride: true,
      };
      throw error;
    }

    const receiptNumber = await this.generateReceiptNumber(factoryId);
    const rollTxnNumber = emptyRollsReturned > 0 ? await this.generateRollTransactionNumber(factoryId) : null;

    const savedReceiptDto = await prisma.$transaction(async (tx) => {
      const savedReceipt = await tx.tFOReceipt.create({
        data: {
          factoryId,
          receiptNumber,
          deliveryId: delivery.id,
          partyId: delivery.partyId,
          receiptDate: new Date(data.receiptDate),
          totalWeightKg,
          finishedRolls,
          emptyRollsReturned,
          attachmentUrl: data.attachmentUrl || '',
          remarks: data.remarks || '',
          idempotencyKey: data.idempotencyKey || null,
          overrideOverDelivery: data.overrideOverDelivery === true,
          createdBy: userId ?? null,
          items: {
            create: data.items.map((it) => ({
              yarnQuality: it.yarnQuality.trim(),
              denier: it.denier,
              requiredTpm: it.requiredTpm,
              actualTpm: it.actualTpm ?? null,
              finishedRolls: it.finishedRolls,
              weightKg: it.weightKg,
            })),
          },
        },
        include: { items: true },
      });

      const newReceivedWeight = round3(delReceivedWeight + totalWeightKg);
      await tx.tFODelivery.update({
        where: { id: delivery.id },
        data: {
          shortagePercentage: effectiveShortagePct,
          receivedWeightKg: newReceivedWeight,
          receivedRolls: delivery.receivedRolls + finishedRolls,
          status: newReceivedWeight >= expectedWeight - 0.001 ? 'CLOSED' : 'PARTIALLY_RECEIVED',
        },
      });

      if (emptyRollsReturned > 0 && rollTxnNumber) {
        await tx.tFOEmptyRollTransaction.create({
          data: {
            factoryId,
            transactionNumber: rollTxnNumber,
            partyId: delivery.partyId,
            deliveryId: delivery.id,
            receiptId: savedReceipt.id,
            date: new Date(data.receiptDate),
            transactionType: 'RETURN',
            quantity: emptyRollsReturned,
            remarks: `Auto-recorded with receipt ${receiptNumber}`,
            createdBy: userId ?? null,
          },
        });
      }

      const dto = toReceiptDTO(savedReceipt);
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'RECEIPT',
          entityId: savedReceipt.id,
          referenceNumber: receiptNumber,
          action: data.overrideOverDelivery ? 'OVERRIDE' : 'CREATE',
          newState: dto as unknown as Prisma.InputJsonValue,
          reason: data.overrideOverDelivery
            ? `Finished material receipt recorded with over-delivery override (${totalWeightKg} KG received against ${currentPending} KG pending)`
            : 'Finished material receipt recorded',
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });

      return dto;
    });

    return savedReceiptDto;
  }

  static async getReceipts(
    factoryId: string,
    query: {
      partyId?: string;
      deliveryId?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.TFOReceiptWhereInput = { factoryId };
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.deliveryId && isValidId(query.deliveryId)) where.deliveryId = query.deliveryId;
    if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) dateFilter.gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.receiptDate = dateFilter;
    }
    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { receiptNumber: { contains: s, mode: 'insensitive' } },
        { remarks: { contains: s, mode: 'insensitive' } },
        { items: { some: { yarnQuality: { contains: s, mode: 'insensitive' } } } },
      ];
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(200, query.limit || 50);
    const skip = (page - 1) * limit;

    const [total, receipts] = await Promise.all([
      prisma.tFOReceipt.count({ where }),
      prisma.tFOReceipt.findMany({
        where,
        include: {
          items: true,
          party: { select: { id: true, name: true, contactPerson: true, phone: true } },
          delivery: { select: { id: true, deliveryNumber: true, deliveryDate: true, totalWeightKg: true } },
        },
        orderBy: [{ receiptDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      items: receipts.map(toReceiptDTO),
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    };
  }

  static async getReceiptById(factoryId: string, receiptId: string) {
    if (!isValidId(receiptId)) throw new Error('Receipt not found');
    const receipt = await prisma.tFOReceipt.findFirst({
      where: { id: receiptId, factoryId },
      include: {
        items: true,
        party: { select: { id: true, name: true, contactPerson: true, phone: true, address: true, gstNumber: true } },
        delivery: { select: { id: true, deliveryNumber: true, deliveryDate: true, totalWeightKg: true, receivedWeightKg: true, status: true } },
      },
    });
    if (!receipt) throw new Error('Receipt not found');
    return toReceiptDTO(receipt);
  }

  static async updateReceipt(
    factoryId: string,
    receiptId: string,
    data: {
      receiptDate?: string | Date;
      items?: ITFOReceiptItemInput[];
      emptyRollsReturned?: number;
      remarks?: string;
      attachmentUrl?: string;
      shortagePercentage?: number;
      reason?: string;
      overrideOverDelivery?: boolean;
    },
    userId?: string,
    userName?: string,
  ) {
    const receipt = await prisma.tFOReceipt.findFirst({
      where: { id: receiptId, factoryId },
      include: { items: true },
    });
    if (!receipt) throw ApiError.notFound('Receipt not found');

    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: receipt.deliveryId, factoryId },
    });
    if (!delivery) throw ApiError.notFound('Delivery associated with this receipt was not found');

    const previousState = toReceiptDTO(receipt);
    const prevWeight = toNum(receipt.totalWeightKg);

    let newTotalWeightKg = prevWeight;
    let newFinishedRolls = receipt.finishedRolls;
    if (data.items && data.items.length > 0) {
      newTotalWeightKg = round3(data.items.reduce((sum, item) => sum + Number(item.weightKg || 0), 0));
      if (newTotalWeightKg <= 0) throw ApiError.badRequest('Total received weight must be greater than 0');
      newFinishedRolls = data.items.reduce((sum, item) => sum + Number(item.finishedRolls || 0), 0);
    }

    const delTotal = toNum(delivery.totalWeightKg);
    const delReceived = toNum(delivery.receivedWeightKg);
    const otherReceivedWeight = round3(Math.max(0, delReceived - prevWeight));
    const availablePending = round3(Math.max(0, delTotal - otherReceivedWeight));
    const isOverDelivery = newTotalWeightKg > availablePending + 0.001;

    if (isOverDelivery && !data.overrideOverDelivery) {
      const error = new Error(
        `Received weight (${newTotalWeightKg} KG) exceeds pending delivery weight (${availablePending} KG). Authorized override required.`,
      ) as Error & { status?: number; code?: string; details?: Record<string, unknown> };
      error.status = 400;
      error.code = 'OVER_DELIVERY_WARNING';
      error.details = {
        pendingWeightKg: availablePending,
        deliveredWeightKg: delTotal,
        alreadyReceivedWeightKg: otherReceivedWeight,
        requestedReceivedKg: newTotalWeightKg,
        requiresOverride: true,
      };
      throw error;
    }

    const newEmptyRollsReturned =
      data.emptyRollsReturned !== undefined
        ? Number(data.emptyRollsReturned || 0)
        : receipt.emptyRollsReturned;

    if (data.emptyRollsReturned !== undefined && newEmptyRollsReturned > 0) {
      const rollBalance = await this.getPartyRollBalance(factoryId, delivery.partyId);
      const allowableRolls =
        rollBalance.pendingRolls +
        (receipt.emptyRollsReturned || 0) -
        (receipt.finishedRolls || 0) +
        newFinishedRolls;
      if (newEmptyRollsReturned > allowableRolls) {
        throw ApiError.badRequest(
          `Cannot return ${newEmptyRollsReturned} empty rolls. Only ${allowableRolls} empty rolls are pending return for this TFO party.`,
        );
      }
    }

    const weightDelta = round3(newTotalWeightKg - prevWeight);
    const rollsDelta = newFinishedRolls - receipt.finishedRolls;
    const newDelReceived = round3(Math.max(0, delReceived + weightDelta));
    const newDelRolls = Math.max(0, delivery.receivedRolls + rollsDelta);
    const receiptShortagePct = toNum(delivery.shortagePercentage);
    const receiptExpectedWeight = round3(delTotal * (1 - receiptShortagePct / 100));

    let newDelStatus: TFODeliveryStatus = 'PARTIALLY_RECEIVED';
    if (newDelReceived <= 0.001) newDelStatus = 'OPEN';
    else if (newDelReceived >= receiptExpectedWeight - 0.001) newDelStatus = 'CLOSED';

    const newReceiptDate = data.receiptDate ? new Date(data.receiptDate) : receipt.receiptDate;
    const rollTxnNumber =
      newEmptyRollsReturned > 0 ? await this.generateRollTransactionNumber(factoryId) : null;

    const updatedDto = await prisma.$transaction(async (tx) => {
      if (data.items && data.items.length > 0) {
        await tx.tFOReceiptItem.deleteMany({ where: { receiptId: receipt.id } });
      }

      const updated = await tx.tFOReceipt.update({
        where: { id: receipt.id },
        data: {
          receiptDate: newReceiptDate,
          totalWeightKg: newTotalWeightKg,
          finishedRolls: newFinishedRolls,
          emptyRollsReturned: newEmptyRollsReturned,
          ...(data.remarks !== undefined && { remarks: data.remarks }),
          ...(data.attachmentUrl !== undefined && { attachmentUrl: data.attachmentUrl }),
          ...(data.overrideOverDelivery !== undefined && {
            overrideOverDelivery: data.overrideOverDelivery === true,
          }),
          ...(data.items && data.items.length > 0 && {
            items: {
              create: data.items.map((it) => ({
                yarnQuality: it.yarnQuality.trim(),
                denier: it.denier,
                requiredTpm: it.requiredTpm,
                actualTpm: it.actualTpm ?? null,
                finishedRolls: it.finishedRolls,
                weightKg: it.weightKg,
              })),
            },
          }),
        },
        include: { items: true },
      });

      await tx.tFODelivery.update({
        where: { id: delivery.id },
        data: {
          receivedWeightKg: newDelReceived,
          receivedRolls: newDelRolls,
          status: newDelStatus,
        },
      });

      const linkedRollTxn = await tx.tFOEmptyRollTransaction.findFirst({
        where: { factoryId, receiptId: receipt.id, transactionType: 'RETURN' },
      });

      if (newEmptyRollsReturned > 0) {
        if (linkedRollTxn) {
          await tx.tFOEmptyRollTransaction.update({
            where: { id: linkedRollTxn.id },
            data: { quantity: newEmptyRollsReturned, date: newReceiptDate },
          });
        } else if (rollTxnNumber) {
          await tx.tFOEmptyRollTransaction.create({
            data: {
              factoryId,
              transactionNumber: rollTxnNumber,
              partyId: delivery.partyId,
              deliveryId: delivery.id,
              receiptId: receipt.id,
              date: newReceiptDate,
              transactionType: 'RETURN',
              quantity: newEmptyRollsReturned,
              remarks: `Auto-recorded with receipt ${receipt.receiptNumber}`,
              createdBy: userId ?? null,
            },
          });
        }
      } else if (linkedRollTxn) {
        await tx.tFOEmptyRollTransaction.delete({ where: { id: linkedRollTxn.id } });
      }

      const dto = toReceiptDTO(updated);
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'RECEIPT',
          entityId: updated.id,
          referenceNumber: updated.receiptNumber,
          action: data.overrideOverDelivery ? 'OVERRIDE' : 'UPDATE',
          previousState: previousState as unknown as Prisma.InputJsonValue,
          newState: dto as unknown as Prisma.InputJsonValue,
          reason: data.reason || 'Material receipt details updated',
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });

      return dto;
    });

    return updatedDto;
  }

  static async deleteReceipt(
    factoryId: string,
    receiptId: string,
    reason: string,
    userId?: string,
    userName?: string,
  ): Promise<void> {
    const receipt = await prisma.tFOReceipt.findFirst({
      where: { id: receiptId, factoryId },
      include: { items: true },
    });
    if (!receipt) throw new Error('Receipt not found');

    const previousState = toReceiptDTO(receipt);
    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: receipt.deliveryId, factoryId },
    });

    await prisma.$transaction(async (tx) => {
      if (delivery) {
        const newDelReceived = round3(
          Math.max(0, toNum(delivery.receivedWeightKg) - toNum(receipt.totalWeightKg)),
        );
        const newDelRolls = Math.max(0, delivery.receivedRolls - receipt.finishedRolls);
        const delExpected = round3(
          toNum(delivery.totalWeightKg) * (1 - toNum(delivery.shortagePercentage) / 100),
        );

        let newStatus: TFODeliveryStatus = 'PARTIALLY_RECEIVED';
        if (newDelReceived <= 0.001) newStatus = 'OPEN';
        else if (newDelReceived >= delExpected - 0.001) newStatus = 'CLOSED';

        await tx.tFODelivery.update({
          where: { id: delivery.id },
          data: {
            receivedWeightKg: newDelReceived,
            receivedRolls: newDelRolls,
            status: newStatus,
          },
        });
      }

      await tx.tFOEmptyRollTransaction.deleteMany({ where: { factoryId, receiptId: receipt.id } });
      await tx.tFOReceipt.delete({ where: { id: receipt.id } });
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'RECEIPT',
          entityId: receipt.id,
          referenceNumber: receipt.receiptNumber,
          action: 'REVERSAL',
          previousState: previousState as unknown as Prisma.InputJsonValue,
          reason,
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });
    });
  }

  // ─── Roll Management & Balance Helpers ─────────────────────────────────────
  static async getPartyRollBalance(factoryId: string, partyId: string) {
    const [receipts, rollTxns] = await Promise.all([
      prisma.tFOReceipt.findMany({ where: { factoryId, partyId }, select: { finishedRolls: true } }),
      prisma.tFOEmptyRollTransaction.findMany({
        where: { factoryId, partyId },
        select: { transactionType: true, quantity: true },
      }),
    ]);

    const totalRollsReceived = receipts.reduce((sum, r) => sum + (r.finishedRolls || 0), 0);
    let totalRollsReturned = 0;
    let totalAdjustments = 0;

    for (const txn of rollTxns) {
      if (txn.transactionType === 'RETURN' || txn.transactionType === 'RETURNED') {
        totalRollsReturned += txn.quantity;
      } else if (txn.transactionType === 'ADJUSTMENT') {
        totalAdjustments += txn.quantity;
      }
    }

    const pendingRolls = Math.max(0, totalRollsReceived - totalRollsReturned - totalAdjustments);

    return {
      totalRollsReceived,
      totalRollsReturned,
      totalAdjustments,
      pendingRolls,
      filledRollsReceived: totalRollsReceived,
      filledRollsConsumed: totalRollsReceived,
      filledRollsRemaining: pendingRolls,
      emptyRollsGenerated: totalRollsReceived,
      emptyRollsReturned: totalRollsReturned,
      emptyRollsPendingReturn: pendingRolls,
      filledAdjustments: 0,
      emptyAdjustments: totalAdjustments,
    };
  }

  static async consumeFilledRolls(
    factoryId: string,
    data: {
      partyId: string;
      date: string | Date;
      quantity: number;
      machineNumber?: string;
      remarks?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    const party = await prisma.tFOParty.findFirst({ where: { id: data.partyId, factoryId } });
    if (!party) throw new Error('Selected TFO Party not found');
    if (data.quantity <= 0) throw new Error('Quantity must be greater than 0');

    const balance = await this.getPartyRollBalance(factoryId, party.id);
    if (data.quantity > balance.filledRollsRemaining) {
      throw ApiError.badRequest(
        `Cannot consume ${data.quantity} filled rolls. Only ${balance.filledRollsRemaining} filled rolls currently available in factory for party "${party.name}".`,
      );
    }

    const transactionNumber = await this.generateRollTransactionNumber(factoryId);
    const saved = await prisma.$transaction(async (tx) => {
      const txn = await tx.tFOEmptyRollTransaction.create({
        data: {
          factoryId,
          transactionNumber,
          partyId: party.id,
          date: new Date(data.date),
          transactionType: 'CONSUMPTION',
          quantity: data.quantity,
          machineNumber: data.machineNumber || '',
          remarks: data.remarks || '',
          createdBy: userId ?? null,
        },
      });
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'EMPTY_ROLL',
          entityId: txn.id,
          referenceNumber: transactionNumber,
          action: 'CONSUMPTION',
          newState: toRollTxnDTO(txn) as unknown as Prisma.InputJsonValue,
          reason: `Consumed ${data.quantity} filled rolls${data.machineNumber ? ' on ' + data.machineNumber : ''} for ${party.name}`,
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });
      return txn;
    });

    return toRollTxnDTO(saved);
  }

  static async returnEmptyRolls(
    factoryId: string,
    data: {
      partyId: string;
      date: string | Date;
      quantity: number;
      deliveryId?: string;
      receiptId?: string;
      remarks?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    const party = await prisma.tFOParty.findFirst({ where: { id: data.partyId, factoryId } });
    if (!party) throw new Error('Selected TFO Party not found');
    if (data.quantity <= 0) throw new Error('Quantity must be greater than 0');

    const balance = await this.getPartyRollBalance(factoryId, party.id);
    if (data.quantity > balance.pendingRolls) {
      throw ApiError.badRequest(
        `Cannot return ${data.quantity} empty rolls. Only ${balance.pendingRolls} empty rolls are currently pending return for party "${party.name}".`,
      );
    }

    const transactionNumber = await this.generateRollTransactionNumber(factoryId);
    const saved = await prisma.$transaction(async (tx) => {
      const txn = await tx.tFOEmptyRollTransaction.create({
        data: {
          factoryId,
          transactionNumber,
          partyId: party.id,
          deliveryId: data.deliveryId || null,
          receiptId: data.receiptId || null,
          date: new Date(data.date),
          transactionType: 'RETURN',
          quantity: data.quantity,
          remarks: data.remarks || '',
          createdBy: userId ?? null,
        },
      });
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'EMPTY_ROLL',
          entityId: txn.id,
          referenceNumber: transactionNumber,
          action: 'RETURN',
          newState: toRollTxnDTO(txn) as unknown as Prisma.InputJsonValue,
          reason: `Returned ${data.quantity} empty rolls to ${party.name}`,
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });
      return txn;
    });

    return toRollTxnDTO(saved);
  }

  static async adjustRolls(
    factoryId: string,
    data: {
      partyId: string;
      date: string | Date;
      rollType: 'FILLED' | 'EMPTY';
      quantity: number;
      reason: string;
      remarks?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    const party = await prisma.tFOParty.findFirst({ where: { id: data.partyId, factoryId } });
    if (!party) throw new Error('Selected TFO Party not found');
    if (data.quantity <= 0) throw new Error('Quantity must be greater than 0');

    const balance = await this.getPartyRollBalance(factoryId, party.id);
    if (data.quantity > balance.pendingRolls) {
      throw ApiError.badRequest(
        `Cannot adjust ${data.quantity} rolls. Only ${balance.pendingRolls} rolls are currently pending return for party "${party.name}".`,
      );
    }

    const transactionNumber = await this.generateRollTransactionNumber(factoryId);
    const saved = await prisma.$transaction(async (tx) => {
      const txn = await tx.tFOEmptyRollTransaction.create({
        data: {
          factoryId,
          transactionNumber,
          partyId: party.id,
          date: new Date(data.date),
          transactionType: 'ADJUSTMENT',
          subType: data.rollType,
          quantity: data.quantity,
          reason: data.reason,
          remarks: data.remarks || data.reason,
          createdBy: userId ?? null,
        },
      });
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'EMPTY_ROLL',
          entityId: txn.id,
          referenceNumber: transactionNumber,
          action: 'ADJUSTMENT',
          newState: toRollTxnDTO(txn) as unknown as Prisma.InputJsonValue,
          reason: `Adjusted ${data.quantity} ${data.rollType} rolls for ${party.name}: ${data.reason}`,
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });
      return txn;
    });

    return toRollTxnDTO(saved);
  }

  static async createEmptyRollTransaction(
    factoryId: string,
    data: {
      partyId: string;
      date: string | Date;
      transactionType: TFOEmptyRollType;
      quantity: number;
      subType?: TFORollSubType;
      machineNumber?: string;
      reason?: string;
      deliveryId?: string;
      receiptId?: string;
      remarks?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    if (data.transactionType === 'CONSUMPTION') {
      return this.consumeFilledRolls(
        factoryId,
        {
          partyId: data.partyId,
          date: data.date,
          quantity: Math.abs(data.quantity),
          machineNumber: data.machineNumber,
          remarks: data.remarks,
        },
        userId,
        userName,
      );
    }
    if (data.transactionType === 'RETURN' || data.transactionType === 'RETURNED') {
      return this.returnEmptyRolls(
        factoryId,
        {
          partyId: data.partyId,
          date: data.date,
          quantity: Math.abs(data.quantity),
          deliveryId: data.deliveryId,
          receiptId: data.receiptId,
          remarks: data.remarks,
        },
        userId,
        userName,
      );
    }
    if (data.transactionType === 'ADJUSTMENT') {
      return this.adjustRolls(
        factoryId,
        {
          partyId: data.partyId,
          date: data.date,
          rollType: data.subType || 'EMPTY',
          quantity: Math.abs(data.quantity),
          reason: data.reason || data.remarks || 'Roll adjustment',
          remarks: data.remarks,
        },
        userId,
        userName,
      );
    }

    const party = await prisma.tFOParty.findFirst({ where: { id: data.partyId, factoryId } });
    if (!party) throw new Error('Party not found');

    const transactionNumber = await this.generateRollTransactionNumber(factoryId);
    const txn = await prisma.tFOEmptyRollTransaction.create({
      data: {
        factoryId,
        transactionNumber,
        partyId: party.id,
        deliveryId: data.deliveryId || null,
        receiptId: data.receiptId || null,
        date: new Date(data.date),
        transactionType: data.transactionType,
        subType: data.subType ?? null,
        quantity: Number(data.quantity),
        remarks: data.remarks || '',
        createdBy: userId ?? null,
      },
    });

    return toRollTxnDTO(txn);
  }

  static async getEmptyRollTransactions(
    factoryId: string,
    query: {
      partyId?: string;
      startDate?: string;
      endDate?: string;
      type?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.TFOEmptyRollTransactionWhereInput = { factoryId };
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.type && query.type !== 'ALL') where.transactionType = query.type as TFOEmptyRollType;
    if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) dateFilter.gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.date = dateFilter;
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.min(200, query.limit || 50);
    const skip = (page - 1) * limit;

    const [total, transactions] = await Promise.all([
      prisma.tFOEmptyRollTransaction.count({ where }),
      prisma.tFOEmptyRollTransaction.findMany({
        where,
        include: {
          party: { select: { id: true, name: true, contactPerson: true } },
          delivery: { select: { id: true, deliveryNumber: true } },
          receipt: { select: { id: true, receiptNumber: true } },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      items: transactions.map(toRollTxnDTO),
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    };
  }

  static async deleteEmptyRollTransaction(
    factoryId: string,
    txnId: string,
    reason: string,
    userId?: string,
    userName?: string,
  ): Promise<void> {
    const txn = await prisma.tFOEmptyRollTransaction.findFirst({ where: { id: txnId, factoryId } });
    if (!txn) throw new Error('Empty roll transaction not found');

    const previousState = toRollTxnDTO(txn);
    await prisma.$transaction([
      prisma.tFOEmptyRollTransaction.delete({ where: { id: txn.id } }),
      prisma.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'EMPTY_ROLL',
          entityId: txn.id,
          referenceNumber: txn.transactionNumber,
          action: 'DELETE',
          previousState: previousState as unknown as Prisma.InputJsonValue,
          reason,
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      }),
    ]);
  }

  // ─── Dashboard Stats & Balances ─────────────────────────────────────────────
  static async getDashboardStats(
    factoryId: string,
    query?: { partyId?: string; startDate?: string; endDate?: string },
  ) {
    const delWhere: Prisma.TFODeliveryWhereInput = { factoryId };
    const recWhere: Prisma.TFOReceiptWhereInput = { factoryId };
    const rollWhere: Prisma.TFOEmptyRollTransactionWhereInput = { factoryId };

    if (query?.partyId && isValidId(query.partyId)) {
      delWhere.partyId = query.partyId;
      recWhere.partyId = query.partyId;
      rollWhere.partyId = query.partyId;
    }
    if (query?.startDate || query?.endDate) {
      const df: Prisma.DateTimeFilter = {};
      if (query.startDate) df.gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        df.lte = end;
      }
      delWhere.deliveryDate = df;
      recWhere.receiptDate = df;
      rollWhere.date = df;
    }

    const [
      deliveries,
      receipts,
      rollTransactions,
      activePartiesCount,
      recentDeliveries,
      recentReceipts,
      allParties,
    ] = await Promise.all([
      prisma.tFODelivery.findMany({ where: delWhere }),
      prisma.tFOReceipt.findMany({ where: recWhere }),
      prisma.tFOEmptyRollTransaction.findMany({ where: rollWhere }),
      prisma.tFOParty.count({ where: { factoryId, isActive: true } }),
      prisma.tFODelivery.findMany({
        where: delWhere,
        include: {
          items: true,
          party: { select: { id: true, name: true, contactPerson: true, phone: true, address: true, gstNumber: true, shortagePercentage: true } },
        },
        orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
      prisma.tFOReceipt.findMany({
        where: recWhere,
        include: {
          items: true,
          party: { select: { id: true, name: true, contactPerson: true, phone: true, address: true, gstNumber: true } },
          delivery: { select: { id: true, deliveryNumber: true, deliveryDate: true } },
        },
        orderBy: [{ receiptDate: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
      prisma.tFOParty.findMany({ where: { factoryId } }),
    ]);

    const totalDeliveredWeightKg = round3(deliveries.reduce((sum, d) => sum + toNum(d.totalWeightKg), 0));
    const totalReceivedWeightKg = round3(receipts.reduce((sum, r) => sum + toNum(r.totalWeightKg), 0));
    const totalAllowableShortageKg = round3(
      deliveries.reduce(
        (sum, d) => sum + (toNum(d.totalWeightKg) * toNum(d.shortagePercentage)) / 100,
        0,
      ),
    );
    const outstandingYarnWeightKg = round3(Math.max(0, totalDeliveredWeightKg - totalReceivedWeightKg));
    const outstandingWithShortageKg = round3(
      Math.max(0, totalDeliveredWeightKg - totalAllowableShortageKg - totalReceivedWeightKg),
    );

    const totalFinishedRolls = receipts.reduce((sum, r) => sum + (r.finishedRolls || 0), 0);
    const filledRollsReceived = totalFinishedRolls;

    let filledRollsConsumed = 0;
    let emptyRollsReturned = 0;
    let filledAdjustments = 0;
    let emptyAdjustments = 0;

    for (const txn of rollTransactions) {
      if (txn.transactionType === 'CONSUMPTION') filledRollsConsumed += txn.quantity;
      else if (txn.transactionType === 'RETURN' || txn.transactionType === 'RETURNED') {
        emptyRollsReturned += txn.quantity;
      } else if (txn.transactionType === 'ADJUSTMENT') {
        if (txn.subType === 'FILLED') filledAdjustments += txn.quantity;
        else emptyAdjustments += txn.quantity;
      }
    }

    const totalAdjustments = filledAdjustments + emptyAdjustments;
    const pendingRollsToReturn = Math.max(0, filledRollsReceived - emptyRollsReturned - totalAdjustments);

    const openDeliveriesCount = deliveries.filter((d) => d.status === 'OPEN').length;
    const partialDeliveriesCount = deliveries.filter((d) => d.status === 'PARTIALLY_RECEIVED').length;
    const closedDeliveriesCount = deliveries.filter((d) => d.status === 'CLOSED').length;

    const partyBalanceMap: Record<
      string,
      {
        partyId: string;
        partyName: string;
        phone: string;
        shortagePercentage: number;
        allowableShortageKg: number;
        deliveredWeightKg: number;
        receivedWeightKg: number;
        pendingWithoutShortageKg: number;
        pendingWithShortageKg: number;
        pendingWeightKg: number;
        finishedRolls: number;
        filledRollsReceived: number;
        filledRollsConsumed: number;
        filledRollsRemaining: number;
        emptyRollsGenerated: number;
        emptyRollsReturned: number;
        emptyRollsPendingReturn: number;
        filledAdjustments: number;
        emptyAdjustments: number;
        pendingRolls: number;
        openDeliveries: number;
      }
    > = {};

    for (const p of allParties) {
      partyBalanceMap[p.id] = {
        partyId: p.id,
        partyName: p.name,
        phone: p.phone || '',
        shortagePercentage: toNum(p.shortagePercentage),
        allowableShortageKg: 0,
        deliveredWeightKg: 0,
        receivedWeightKg: 0,
        pendingWithoutShortageKg: 0,
        pendingWithShortageKg: 0,
        pendingWeightKg: 0,
        finishedRolls: 0,
        filledRollsReceived: 0,
        filledRollsConsumed: 0,
        filledRollsRemaining: 0,
        emptyRollsGenerated: 0,
        emptyRollsReturned: 0,
        emptyRollsPendingReturn: 0,
        filledAdjustments: 0,
        emptyAdjustments: 0,
        pendingRolls: 0,
        openDeliveries: 0,
      };
    }

    for (const d of deliveries) {
      const pb = partyBalanceMap[d.partyId];
      if (pb) {
        const w = toNum(d.totalWeightKg);
        pb.deliveredWeightKg = round3(pb.deliveredWeightKg + w);
        const shortagePct = toNum(d.shortagePercentage) ?? pb.shortagePercentage ?? 0;
        pb.allowableShortageKg = round3(pb.allowableShortageKg + round3((w * shortagePct) / 100));
        if (d.status !== 'CLOSED') pb.openDeliveries++;
      }
    }

    for (const r of receipts) {
      const pb = partyBalanceMap[r.partyId];
      if (pb) {
        pb.receivedWeightKg = round3(pb.receivedWeightKg + toNum(r.totalWeightKg));
        const rolls = r.finishedRolls || 0;
        pb.finishedRolls += rolls;
        pb.filledRollsReceived += rolls;
      }
    }

    for (const roll of rollTransactions) {
      const pb = partyBalanceMap[roll.partyId];
      if (pb) {
        if (roll.transactionType === 'CONSUMPTION') pb.filledRollsConsumed += roll.quantity;
        else if (roll.transactionType === 'RETURN' || roll.transactionType === 'RETURNED') {
          pb.emptyRollsReturned += roll.quantity;
        } else if (roll.transactionType === 'ADJUSTMENT') {
          if (roll.subType === 'FILLED') pb.filledAdjustments += roll.quantity;
          else pb.emptyAdjustments += roll.quantity;
        }
      }
    }

    const partyBalances = Object.values(partyBalanceMap)
      .map((pb) => {
        const totalRollAdjustments = pb.filledAdjustments + pb.emptyAdjustments;
        const pendingRolls = Math.max(0, pb.filledRollsReceived - pb.emptyRollsReturned - totalRollAdjustments);
        const pendingWithoutShortageKg = round3(Math.max(0, pb.deliveredWeightKg - pb.receivedWeightKg));
        const expectedWeightKg = round3(pb.deliveredWeightKg - pb.allowableShortageKg);
        const pendingWithShortageKg = round3(Math.max(0, expectedWeightKg - pb.receivedWeightKg));
        return {
          ...pb,
          pendingWithoutShortageKg,
          pendingWithShortageKg,
          pendingWeightKg: pendingWithoutShortageKg,
          filledRollsRemaining: pendingRolls,
          emptyRollsGenerated: pb.filledRollsReceived,
          emptyRollsPendingReturn: pendingRolls,
          pendingRolls,
          rollsGiven: pb.filledRollsReceived,
          rollsReturned: pb.emptyRollsReturned,
        };
      })
      .filter(
        (pb) =>
          pb.deliveredWeightKg > 0 ||
          pb.filledRollsReceived > 0 ||
          pb.filledRollsConsumed > 0 ||
          pb.emptyRollsReturned > 0,
      )
      .sort((a, b) => b.pendingWeightKg - a.pendingWeightKg);

    return {
      totalDeliveriesCount: deliveries.length,
      totalReceiptsCount: receipts.length,
      activePartiesCount,
      totalDeliveredWeightKg,
      totalReceivedWeightKg,
      outstandingYarnWeightKg,
      outstandingWithShortageKg,
      totalAllowableShortageKg,
      totalFinishedRolls,
      filledRollsReceived,
      filledRollsConsumed,
      filledRollsRemaining: pendingRollsToReturn,
      emptyRollsGenerated: filledRollsReceived,
      emptyRollsReturned,
      emptyRollsPendingReturn: pendingRollsToReturn,
      outstandingEmptyRolls: pendingRollsToReturn,
      totalRollsGiven: 0,
      totalRollsReturned: emptyRollsReturned,
      deliveryStatusCounts: {
        open: openDeliveriesCount,
        partiallyReceived: partialDeliveriesCount,
        closed: closedDeliveriesCount,
      },
      partyBalances,
      recentDeliveries: recentDeliveries.map(toDeliveryDTO),
      recentReceipts: recentReceipts.map(toReceiptDTO),
    };
  }

  static async getStockBalances(factoryId: string, partyId?: string) {
    const delWhere: Prisma.TFODeliveryWhereInput = { factoryId };
    const recWhere: Prisma.TFOReceiptWhereInput = { factoryId };
    if (partyId && isValidId(partyId)) {
      delWhere.partyId = partyId;
      recWhere.partyId = partyId;
    }

    const [deliveries, receipts] = await Promise.all([
      prisma.tFODelivery.findMany({
        where: delWhere,
        include: {
          items: true,
          party: { select: { id: true, name: true, contactPerson: true, phone: true, address: true, gstNumber: true, shortagePercentage: true } },
        },
        orderBy: { deliveryDate: 'desc' },
      }),
      prisma.tFOReceipt.findMany({
        where: recWhere,
        include: { items: true },
      }),
    ]);

    const deliveryWise = deliveries.map((d) => {
      const totalW = toNum(d.totalWeightKg);
      const recW = toNum(d.receivedWeightKg);
      const shortagePercentage = toNum(d.shortagePercentage) ?? (d.party ? toNum(d.party.shortagePercentage) : 0);
      const allowableShortageKg = round3((totalW * shortagePercentage) / 100);
      const expectedWeightKg = round3(totalW - allowableShortageKg);
      const pendingWithoutShortageKg = round3(Math.max(0, totalW - recW));
      const pendingWithShortageKg = round3(Math.max(0, expectedWeightKg - recW));
      return {
        _id: d.id,
        id: d.id,
        deliveryNumber: d.deliveryNumber,
        deliveryDate: d.deliveryDate,
        partyId: d.partyId,
        partyName: d.party?.name || 'Unknown',
        items: d.items.map((it) => ({
          ...it,
          denier: toNum(it.denier),
          requiredTpm: toNum(it.requiredTpm),
          weightKg: toNum(it.weightKg),
        })),
        totalWeightKg: totalW,
        receivedWeightKg: recW,
        shortagePercentage,
        allowableShortageKg,
        pendingWithoutShortageKg,
        pendingWithShortageKg,
        pendingWeightKg: pendingWithoutShortageKg,
        receivedRolls: d.receivedRolls || 0,
        emptyRollsGiven: d.emptyRollsGiven || 0,
        status: d.status,
      };
    });

    const qualityMap: Record<
      string,
      {
        yarnQuality: string;
        denier: number;
        requiredTpm: number;
        deliveredWeightKg: number;
        receivedWeightKg: number;
        allowableShortageKg: number;
        pendingWithoutShortageKg: number;
        pendingWithShortageKg: number;
        pendingWeightKg: number;
        finishedRolls: number;
      }
    > = {};

    for (const d of deliveries) {
      const shortagePct = toNum(d.shortagePercentage) ?? (d.party ? toNum(d.party.shortagePercentage) : 0);
      for (const item of d.items) {
        const denier = toNum(item.denier);
        const reqTpm = toNum(item.requiredTpm);
        const w = toNum(item.weightKg);
        const key = `${item.yarnQuality.trim().toUpperCase()}_${denier}_${reqTpm}`;
        if (!qualityMap[key]) {
          qualityMap[key] = {
            yarnQuality: item.yarnQuality,
            denier,
            requiredTpm: reqTpm,
            deliveredWeightKg: 0,
            receivedWeightKg: 0,
            allowableShortageKg: 0,
            pendingWithoutShortageKg: 0,
            pendingWithShortageKg: 0,
            pendingWeightKg: 0,
            finishedRolls: 0,
          };
        }
        qualityMap[key].deliveredWeightKg = round3(qualityMap[key].deliveredWeightKg + w);
        qualityMap[key].allowableShortageKg = round3(
          qualityMap[key].allowableShortageKg + round3((w * shortagePct) / 100),
        );
      }
    }

    for (const r of receipts) {
      for (const item of r.items) {
        const denier = toNum(item.denier);
        const reqTpm = toNum(item.requiredTpm);
        const w = toNum(item.weightKg);
        const key = `${item.yarnQuality.trim().toUpperCase()}_${denier}_${reqTpm}`;
        if (!qualityMap[key]) {
          qualityMap[key] = {
            yarnQuality: item.yarnQuality,
            denier,
            requiredTpm: reqTpm,
            deliveredWeightKg: 0,
            receivedWeightKg: 0,
            allowableShortageKg: 0,
            pendingWithoutShortageKg: 0,
            pendingWithShortageKg: 0,
            pendingWeightKg: 0,
            finishedRolls: 0,
          };
        }
        qualityMap[key].receivedWeightKg = round3(qualityMap[key].receivedWeightKg + w);
        qualityMap[key].finishedRolls += item.finishedRolls || 0;
      }
    }

    const qualityWise = Object.values(qualityMap)
      .map((q) => {
        const pendingWithoutShortageKg = round3(Math.max(0, q.deliveredWeightKg - q.receivedWeightKg));
        const expectedWeightKg = round3(q.deliveredWeightKg - q.allowableShortageKg);
        const pendingWithShortageKg = round3(Math.max(0, expectedWeightKg - q.receivedWeightKg));
        return {
          ...q,
          pendingWithoutShortageKg,
          pendingWithShortageKg,
          pendingWeightKg: pendingWithoutShortageKg,
        };
      })
      .sort((a, b) => b.pendingWithoutShortageKg - a.pendingWithoutShortageKg);

    const tpmMap: Record<
      number,
      {
        tpm: number;
        receivedWeightKg: number;
        finishedRolls: number;
        qualityMap: Record<string, { yarnQuality: string; denier: number; weightKg: number; rolls: number }>;
      }
    > = {};
    let totalProcessedReceived = 0;

    for (const r of receipts) {
      for (const item of r.items) {
        const tpm = toOptNum(item.actualTpm) || toNum(item.requiredTpm);
        if (!tpmMap[tpm]) {
          tpmMap[tpm] = { tpm, receivedWeightKg: 0, finishedRolls: 0, qualityMap: {} };
        }
        const w = toNum(item.weightKg);
        const rolls = item.finishedRolls || 0;
        const denier = toNum(item.denier);
        tpmMap[tpm].receivedWeightKg = round3(tpmMap[tpm].receivedWeightKg + w);
        tpmMap[tpm].finishedRolls += rolls;
        totalProcessedReceived = round3(totalProcessedReceived + w);

        const qKey = `${item.yarnQuality.trim().toUpperCase()}_${denier}`;
        if (!tpmMap[tpm].qualityMap[qKey]) {
          tpmMap[tpm].qualityMap[qKey] = { yarnQuality: item.yarnQuality, denier, weightKg: 0, rolls: 0 };
        }
        tpmMap[tpm].qualityMap[qKey].weightKg = round3(tpmMap[tpm].qualityMap[qKey].weightKg + w);
        tpmMap[tpm].qualityMap[qKey].rolls += rolls;
      }
    }

    const tpmWiseReceived = Object.values(tpmMap)
      .map((t) => ({
        tpm: t.tpm,
        receivedWeightKg: t.receivedWeightKg,
        finishedRolls: t.finishedRolls,
        percentage:
          totalProcessedReceived > 0
            ? Number(((t.receivedWeightKg / totalProcessedReceived) * 100).toFixed(1))
            : 0,
        qualities: Object.values(t.qualityMap).sort((a, b) => b.weightKg - a.weightKg),
      }))
      .sort((a, b) => b.receivedWeightKg - a.receivedWeightKg);

    return { deliveryWise, qualityWise, tpmWiseReceived };
  }

  static async getPartyHistory(factoryId: string, partyId: string) {
    const party = await prisma.tFOParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw new Error('Party not found');

    const [deliveries, receipts, rollTxns] = await Promise.all([
      prisma.tFODelivery.findMany({
        where: { factoryId, partyId },
        include: { items: true },
        orderBy: { deliveryDate: 'desc' },
      }),
      prisma.tFOReceipt.findMany({
        where: { factoryId, partyId },
        include: { items: true, delivery: { select: { id: true, deliveryNumber: true } } },
        orderBy: { receiptDate: 'desc' },
      }),
      prisma.tFOEmptyRollTransaction.findMany({
        where: { factoryId, partyId },
        orderBy: { date: 'desc' },
      }),
    ]);

    const totalDeliveredWeightKg = round3(deliveries.reduce((sum, d) => sum + toNum(d.totalWeightKg), 0));
    const totalReceivedWeightKg = round3(receipts.reduce((sum, r) => sum + toNum(r.totalWeightKg), 0));
    const partyShortage = toNum(party.shortagePercentage);
    const totalAllowableShortageKg = round3(
      deliveries.reduce((sum, d) => {
        const shortagePct = toNum(d.shortagePercentage) ?? partyShortage;
        return sum + (toNum(d.totalWeightKg) * shortagePct) / 100;
      }, 0),
    );
    const pendingWithoutShortageKg = round3(Math.max(0, totalDeliveredWeightKg - totalReceivedWeightKg));
    const pendingWithShortageKg = round3(
      Math.max(0, totalDeliveredWeightKg - totalAllowableShortageKg - totalReceivedWeightKg),
    );

    const filledRollsReceived = receipts.reduce((sum, r) => sum + (r.finishedRolls || 0), 0);
    let filledRollsConsumed = 0;
    let emptyRollsReturned = 0;
    let filledAdjustments = 0;
    let emptyAdjustments = 0;

    for (const txn of rollTxns) {
      if (txn.transactionType === 'CONSUMPTION') filledRollsConsumed += txn.quantity;
      else if (txn.transactionType === 'RETURN' || txn.transactionType === 'RETURNED') {
        emptyRollsReturned += txn.quantity;
      } else if (txn.transactionType === 'ADJUSTMENT') {
        if (txn.subType === 'FILLED') filledAdjustments += txn.quantity;
        else emptyAdjustments += txn.quantity;
      }
    }

    const totalAdjustments = filledAdjustments + emptyAdjustments;
    const pendingRollsToReturn = Math.max(0, filledRollsReceived - emptyRollsReturned - totalAdjustments);

    return {
      party: toPartyDTO(party),
      summary: {
        totalDeliveredWeightKg,
        totalReceivedWeightKg,
        totalAllowableShortageKg,
        pendingWithoutShortageKg,
        pendingWithShortageKg,
        pendingWeightKg: pendingWithoutShortageKg,
        shortagePercentage: partyShortage,
        filledRollsReceived,
        filledRollsConsumed,
        filledRollsRemaining: pendingRollsToReturn,
        emptyRollsGenerated: filledRollsReceived,
        emptyRollsReturned,
        emptyRollsPendingReturn: pendingRollsToReturn,
        pendingRolls: pendingRollsToReturn,
        totalDeliveries: deliveries.length,
        totalReceipts: receipts.length,
      },
      deliveries: deliveries.map(toDeliveryDTO),
      receipts: receipts.map(toReceiptDTO),
      rollTransactions: rollTxns.map(toRollTxnDTO),
    };
  }

  static async adjustDeliveryStock(
    factoryId: string,
    data: {
      deliveryId: string;
      itemIndex: number;
      adjustmentType: 'DEDUCT' | 'ADD';
      weightKg: number;
      reasonCategory: string;
      reasonDetails?: string;
      remarks?: string;
    },
    userId?: string,
    userName?: string,
  ) {
    if (!isValidId(data.deliveryId)) throw ApiError.badRequest('Invalid delivery ID');
    const delivery = await prisma.tFODelivery.findFirst({
      where: { id: data.deliveryId, factoryId },
      include: { items: true },
    });
    if (!delivery) throw ApiError.notFound('TFO Delivery not found');

    if (data.itemIndex < 0 || data.itemIndex >= delivery.items.length) {
      throw ApiError.badRequest('Selected yarn item not found in this delivery');
    }

    const previousState = toDeliveryDTO(delivery);
    const targetItem = delivery.items[data.itemIndex];
    const targetWeight = toNum(targetItem.weightKg);
    const adjustKg = round3(data.weightKg);
    const delta = data.adjustmentType === 'DEDUCT' ? -adjustKg : adjustKg;
    const newItemWeight = round3(targetWeight + delta);

    if (newItemWeight < -0.0001) {
      throw ApiError.badRequest(
        `Cannot deduct ${adjustKg} KG from ${targetItem.yarnQuality} (${toNum(targetItem.denier)}D). Current item weight is ${targetWeight} KG.`,
      );
    }

    const sanitizedItemWeight = Math.max(0, newItemWeight);
    const newTotalWeightKg = round3(
      delivery.items.reduce(
        (sum, item, idx) => sum + (idx === data.itemIndex ? sanitizedItemWeight : toNum(item.weightKg)),
        0,
      ),
    );
    const receivedWeightKg = toNum(delivery.receivedWeightKg);

    if (data.adjustmentType === 'DEDUCT' && newTotalWeightKg < receivedWeightKg - 0.001) {
      const maxDeductible = round3(Math.max(0, toNum(delivery.totalWeightKg) - receivedWeightKg));
      throw ApiError.badRequest(
        `Cannot deduct ${adjustKg} KG. Maximum deductible pending weight is ${maxDeductible} KG (already received ${receivedWeightKg} KG).`,
      );
    }

    const shortagePct = toNum(delivery.shortagePercentage);
    const expectedWeight = round3(newTotalWeightKg * (1 - shortagePct / 100));
    let newStatus: TFODeliveryStatus = 'OPEN';
    if (newTotalWeightKg <= 0.001 || receivedWeightKg >= expectedWeight - 0.001) newStatus = 'CLOSED';
    else if (receivedWeightKg > 0.001) newStatus = 'PARTIALLY_RECEIVED';

    const reasonParts = [
      `Stock ${data.adjustmentType === 'DEDUCT' ? 'Deduction' : 'Addition'} (${data.adjustmentType === 'DEDUCT' ? '-' : '+'}${adjustKg} KG on ${targetItem.yarnQuality} ${toNum(targetItem.denier)}D @ ${toNum(targetItem.requiredTpm)} TPM)`,
      `Reason: ${data.reasonCategory}${data.reasonDetails ? ` - ${data.reasonDetails}` : ''}`,
    ];
    if (data.remarks) reasonParts.push(`Notes: ${data.remarks}`);

    const updatedDto = await prisma.$transaction(async (tx) => {
      await tx.tFODeliveryItem.update({
        where: { id: targetItem.id },
        data: { weightKg: sanitizedItemWeight },
      });

      const updated = await tx.tFODelivery.update({
        where: { id: delivery.id },
        data: { totalWeightKg: newTotalWeightKg, status: newStatus, updatedBy: userId ?? null },
        include: { items: true },
      });

      const dto = toDeliveryDTO(updated);
      await tx.tFOAuditLog.create({
        data: {
          factoryId,
          entityType: 'DELIVERY',
          entityId: delivery.id,
          referenceNumber: delivery.deliveryNumber,
          action: 'ADJUSTMENT',
          previousState: previousState as unknown as Prisma.InputJsonValue,
          newState: dto as unknown as Prisma.InputJsonValue,
          reason: reasonParts.join(' | '),
          performedBy: userId ?? null,
          performedByName: userName || 'System User',
        },
      });
      return dto;
    });

    return updatedDto;
  }

  static async getAuditLogs(
    factoryId: string,
    query?: { entityType?: string; entityId?: string; limit?: number },
  ) {
    const where: Prisma.TFOAuditLogWhereInput = { factoryId };
    if (query?.entityType) where.entityType = query.entityType as Prisma.EnumTFOAuditEntityTypeFilter['equals'];
    if (query?.entityId) where.entityId = query.entityId;

    const limit = Math.min(200, query?.limit || 100);
    const logs = await prisma.tFOAuditLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
    return logs.map(toAuditDTO);
  }
}
