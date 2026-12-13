import {
  Prisma,
  SizingParty as PrismaSizingParty,
  SizingOrder as PrismaSizingOrder,
  SizingPipePickup as PrismaSizingPipePickup,
  SizingDelivery as PrismaSizingDelivery,
  PipeMovementLedger as PrismaPipeMovementLedger,
  SizingOrderStatus,
  PipeMovementType,
  PipeMovementReferenceType,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { isValidId, toNum } from '../../utils/decimal';

function toPartyDTO(p: PrismaSizingParty) {
  return { ...p, _id: p.id };
}

function toOrderDTO(o: PrismaSizingOrder) {
  return {
    ...o,
    _id: o.id,
    lengthMeters: toNum(o.lengthMeters),
    rate: toNum(o.rate),
    totalLengthDelivered: toNum(o.totalLengthDelivered),
  };
}

function toPickupDTO(p: PrismaSizingPipePickup) {
  return {
    ...p,
    _id: p.id,
    partyId: p.partyName ? { _id: p.partyId, id: p.partyId, name: p.partyName } : p.partyId,
    orderId: p.orderNumber ? { _id: p.orderId, id: p.orderId, orderNumber: p.orderNumber } : p.orderId,
  };
}

function toDeliveryDTO(d: PrismaSizingDelivery) {
  return {
    ...d,
    _id: d.id,
    lengthReceivedMeters: toNum(d.lengthReceivedMeters),
    partyId: d.partyName ? { _id: d.partyId, id: d.partyId, name: d.partyName } : d.partyId,
    orderId: d.orderNumber ? { _id: d.orderId, id: d.orderId, orderNumber: d.orderNumber } : d.orderId,
  };
}

function toMovementDTO(m: PrismaPipeMovementLedger) {
  return {
    ...m,
    _id: m.id,
    partyId: m.partyName ? { _id: m.partyId, id: m.partyId, name: m.partyName } : m.partyId,
    orderId: m.orderNumber ? { _id: m.orderId, id: m.orderId, orderNumber: m.orderNumber } : m.orderId,
  };
}

export class SizingService {
  async generateOrderNumber(factoryId: string): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `SIZE-${year}-`;

    const latest = await prisma.sizingOrder.findFirst({
      where: { factoryId, orderNumber: { startsWith: prefix } },
      orderBy: { createdAt: 'desc' },
      select: { orderNumber: true },
    });

    if (!latest) return `${prefix}0001`;
    const lastNum = parseInt(latest.orderNumber.replace(prefix, ''), 10);
    const nextNum = isNaN(lastNum) ? 1 : lastNum + 1;
    return `${prefix}${String(nextNum).padStart(4, '0')}`;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. SIZING PARTY MASTER
  // ─────────────────────────────────────────────────────────────────────────────

  async createParty(
    factoryId: string,
    userId: string,
    data: {
      name: string;
      gstNumber?: string;
      contactPerson?: string;
      mobileNumber?: string;
      address?: string;
      notes?: string;
    },
  ) {
    const existing = await prisma.sizingParty.findFirst({
      where: { factoryId, name: { equals: data.name.trim(), mode: 'insensitive' } },
    });
    if (existing) {
      throw ApiError.conflict(`Sizing party "${data.name.trim()}" already exists`);
    }

    const party = await prisma.sizingParty.create({
      data: {
        factoryId,
        name: data.name.trim(),
        gstNumber: data.gstNumber?.trim().toUpperCase() || null,
        contactPerson: data.contactPerson?.trim() || null,
        mobileNumber: data.mobileNumber?.trim() || null,
        address: data.address?.trim() || null,
        notes: data.notes?.trim() || null,
        createdBy: userId,
        updatedBy: userId,
      },
    });
    return toPartyDTO(party);
  }

  async getParties(
    factoryId: string,
    query: {
      search?: string;
      isActive?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SizingPartyWhereInput = { factoryId };
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { gstNumber: { contains: q, mode: 'insensitive' } },
        { contactPerson: { contains: q, mode: 'insensitive' } },
        { mobileNumber: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (query.isActive !== undefined && query.isActive !== '') {
      where.isActive = query.isActive === 'true';
    }

    const [parties, total] = await Promise.all([
      prisma.sizingParty.findMany({ where, orderBy: { name: 'asc' }, skip, take: limit }),
      prisma.sizingParty.count({ where }),
    ]);

    const partyIds = parties.map((p) => p.id);
    const orders =
      partyIds.length > 0
        ? await prisma.sizingOrder.findMany({
            where: { factoryId, partyId: { in: partyIds } },
            select: {
              partyId: true,
              status: true,
              totalPipesIssued: true,
              totalPipesReturned: true,
              numberOfBeams: true,
              totalBeamsDelivered: true,
            },
          })
        : [];

    const statsMap = new Map<
      string,
      { totalOrders: number; activeOrders: number; pipesWithParty: number; pendingBeams: number }
    >();
    for (const o of orders) {
      const curr = statsMap.get(o.partyId) || {
        totalOrders: 0,
        activeOrders: 0,
        pipesWithParty: 0,
        pendingBeams: 0,
      };
      curr.totalOrders++;
      if (o.status !== SizingOrderStatus.COMPLETED && o.status !== SizingOrderStatus.CANCELLED) {
        curr.activeOrders++;
      }
      curr.pipesWithParty += Math.max(0, o.totalPipesIssued - o.totalPipesReturned);
      curr.pendingBeams += Math.max(0, o.numberOfBeams - o.totalBeamsDelivered);
      statsMap.set(o.partyId, curr);
    }

    const enriched = parties.map((p) => ({
      ...toPartyDTO(p),
      stats: statsMap.get(p.id) || {
        totalOrders: 0,
        activeOrders: 0,
        pipesWithParty: 0,
        pendingBeams: 0,
      },
    }));

    return {
      parties: enriched,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getPartyById(factoryId: string, partyId: string) {
    if (!isValidId(partyId)) throw ApiError.badRequest('Invalid Sizing Party ID');
    const party = await prisma.sizingParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw ApiError.notFound('Sizing party not found');

    const orders = await prisma.sizingOrder.findMany({
      where: { factoryId, partyId: party.id },
      orderBy: [{ orderDate: 'desc' }, { createdAt: 'desc' }],
    });

    let totalBeamsOrdered = 0;
    let totalBeamsReceived = 0;
    let totalPipesIssued = 0;
    let totalPipesReturned = 0;

    for (const o of orders) {
      totalBeamsOrdered += o.numberOfBeams;
      totalBeamsReceived += o.totalBeamsDelivered;
      totalPipesIssued += o.totalPipesIssued;
      totalPipesReturned += o.totalPipesReturned;
    }

    return {
      ...toPartyDTO(party),
      orders: orders.map(toOrderDTO),
      summary: {
        totalOrders: orders.length,
        activeOrders: orders.filter(
          (o) => o.status !== SizingOrderStatus.COMPLETED && o.status !== SizingOrderStatus.CANCELLED,
        ).length,
        totalBeamsOrdered,
        totalBeamsReceived,
        totalBeamsPending: Math.max(0, totalBeamsOrdered - totalBeamsReceived),
        totalPipesIssued,
        totalPipesReturned,
        pipesCurrentlyWithParty: Math.max(0, totalPipesIssued - totalPipesReturned),
      },
    };
  }

  async updateParty(
    factoryId: string,
    userId: string,
    partyId: string,
    data: {
      name?: string;
      gstNumber?: string;
      contactPerson?: string;
      mobileNumber?: string;
      address?: string;
      notes?: string;
      isActive?: boolean;
    },
  ) {
    if (!isValidId(partyId)) throw ApiError.badRequest('Invalid Sizing Party ID');
    const party = await prisma.sizingParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw ApiError.notFound('Sizing party not found');

    const updateData: Prisma.SizingPartyUpdateInput = { updatedBy: userId };
    if (data.name && data.name.trim().toLowerCase() !== party.name.toLowerCase()) {
      const existing = await prisma.sizingParty.findFirst({
        where: {
          factoryId,
          id: { not: party.id },
          name: { equals: data.name.trim(), mode: 'insensitive' },
        },
      });
      if (existing) {
        throw ApiError.conflict(`Sizing party "${data.name.trim()}" already exists`);
      }
      updateData.name = data.name.trim();
    }

    if (data.gstNumber !== undefined) updateData.gstNumber = data.gstNumber.trim().toUpperCase() || null;
    if (data.contactPerson !== undefined) updateData.contactPerson = data.contactPerson.trim() || null;
    if (data.mobileNumber !== undefined) updateData.mobileNumber = data.mobileNumber.trim() || null;
    if (data.address !== undefined) updateData.address = data.address.trim() || null;
    if (data.notes !== undefined) updateData.notes = data.notes.trim() || null;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const updated = await prisma.sizingParty.update({ where: { id: party.id }, data: updateData });
    return toPartyDTO(updated);
  }

  async deleteParty(
    factoryId: string,
    partyId: string,
  ): Promise<{ deleted: boolean; deactivated?: boolean }> {
    if (!isValidId(partyId)) throw ApiError.badRequest('Invalid Sizing Party ID');
    const party = await prisma.sizingParty.findFirst({ where: { id: partyId, factoryId } });
    if (!party) throw ApiError.notFound('Sizing party not found');

    const orderCount = await prisma.sizingOrder.count({ where: { factoryId, partyId: party.id } });
    if (orderCount > 0) {
      await prisma.sizingParty.update({ where: { id: party.id }, data: { isActive: false } });
      return { deleted: false, deactivated: true };
    }

    await prisma.sizingParty.delete({ where: { id: party.id } });
    return { deleted: true };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. CREATE SIZING ORDER (SODA)
  // ─────────────────────────────────────────────────────────────────────────────

  async createOrder(
    factoryId: string,
    userId: string,
    data: {
      partyId: string;
      orderDate?: string | Date;
      gstNumber?: string;
      itemName: string;
      pipeSize: string;
      ends: number;
      width: string;
      numberOfBeams: number;
      lengthMeters: number;
      rate: number;
      remarks?: string;
      originalMessage?: string;
    },
  ) {
    if (!isValidId(data.partyId)) throw ApiError.badRequest('Invalid Sizing Party ID');
    const party = await prisma.sizingParty.findFirst({ where: { id: data.partyId, factoryId } });
    if (!party) throw ApiError.notFound('Sizing party not found');

    const orderNumber = await this.generateOrderNumber(factoryId);
    const orderDate = data.orderDate ? new Date(data.orderDate) : new Date();

    const order = await prisma.sizingOrder.create({
      data: {
        factoryId,
        orderNumber,
        orderDate,
        partyId: party.id,
        partyNameSnapshot: party.name,
        gstNumber: data.gstNumber?.trim().toUpperCase() || party.gstNumber,
        itemName: data.itemName.trim(),
        pipeSize: data.pipeSize.trim(),
        ends: data.ends,
        width: data.width.trim(),
        numberOfBeams: data.numberOfBeams,
        lengthMeters: data.lengthMeters,
        rate: data.rate,
        remarks: data.remarks?.trim() || null,
        originalMessage: data.originalMessage || null,
        status: SizingOrderStatus.PENDING_PICKUP,
        totalPipesOrdered: data.numberOfBeams,
        totalPipesIssued: 0,
        totalPipesReturned: 0,
        totalBeamsDelivered: 0,
        totalLengthDelivered: 0,
        createdBy: userId,
        updatedBy: userId,
      },
    });

    return toOrderDTO(order);
  }

  async getOrders(
    factoryId: string,
    query: {
      search?: string;
      partyId?: string;
      status?: string;
      itemName?: string;
      fromDate?: string;
      toDate?: string;
      pendingDelivery?: string;
      pendingPickup?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SizingOrderWhereInput = { factoryId };
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.status) where.status = query.status as SizingOrderStatus;
    if (query.itemName?.trim()) {
      where.itemName = { contains: query.itemName.trim(), mode: 'insensitive' };
    }

    if (query.fromDate || query.toDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.fromDate) dateFilter.gte = new Date(query.fromDate);
      if (query.toDate) {
        const to = new Date(query.toDate);
        to.setHours(23, 59, 59, 999);
        dateFilter.lte = to;
      }
      where.orderDate = dateFilter;
    }

    if (query.pendingDelivery === 'true' || query.pendingPickup === 'true') {
      const conds: Prisma.Sql[] = [Prisma.sql`"factoryId" = ${factoryId}`];
      if (query.pendingDelivery === 'true') {
        conds.push(Prisma.sql`"numberOfBeams" > "totalBeamsDelivered"`);
      }
      if (query.pendingPickup === 'true') {
        conds.push(Prisma.sql`"totalPipesOrdered" > "totalPipesIssued"`);
      }
      const rows = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM sizing_orders WHERE ${Prisma.join(conds, ' AND ')}
      `;
      where.id = { in: rows.map((r) => r.id) };
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { partyNameSnapshot: { contains: q, mode: 'insensitive' } },
        { itemName: { contains: q, mode: 'insensitive' } },
        { pipeSize: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.sizingOrder.findMany({
        where,
        include: {
          party: { select: { id: true, name: true, gstNumber: true, contactPerson: true, mobileNumber: true, address: true } },
        },
        orderBy: [{ orderDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.sizingOrder.count({ where }),
    ]);

    const enriched = orders.map((o) => {
      const partyName = o.party?.name || o.partyNameSnapshot || '—';
      const pendingPickup = Math.max(0, o.totalPipesOrdered - o.totalPipesIssued);
      const pipesWithParty = Math.max(0, o.totalPipesIssued - o.totalPipesReturned);
      const pendingBeams = Math.max(0, o.numberOfBeams - o.totalBeamsDelivered);

      return {
        ...toOrderDTO(o),
        partyId: o.party ? { ...o.party, _id: o.party.id } : o.partyId,
        partyName,
        totalEmptyPipesIssued: o.totalPipesIssued,
        pendingPickup,
        pipesWithParty,
        pendingBeams,
      };
    });

    return {
      orders: enriched,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getOrderById(factoryId: string, orderId: string) {
    if (!isValidId(orderId)) throw ApiError.badRequest('Invalid Sizing Order ID');
    const order = await prisma.sizingOrder.findFirst({
      where: { id: orderId, factoryId },
      include: {
        party: {
          select: {
            id: true,
            name: true,
            gstNumber: true,
            contactPerson: true,
            mobileNumber: true,
            address: true,
          },
        },
      },
    });
    if (!order) throw ApiError.notFound('Sizing order not found');

    const [pickups, deliveries, movements] = await Promise.all([
      prisma.sizingPipePickup.findMany({
        where: { factoryId, orderId: order.id },
        orderBy: [{ pickupDate: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.sizingDelivery.findMany({
        where: { factoryId, orderId: order.id },
        orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.pipeMovementLedger.findMany({
        where: { factoryId, orderId: order.id },
        orderBy: [{ movementDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const totalPipesRequired = order.numberOfBeams;
    const totalPipesIssued = pickups.reduce((acc, p) => acc + p.numberOfPipes, 0);
    const pipesPendingPickup = Math.max(0, totalPipesRequired - totalPipesIssued);

    let totalPipesReturned = 0;
    let totalBeamsDelivered = 0;
    let totalLengthDelivered = 0;

    for (const d of deliveries) {
      totalPipesReturned += (d.pipeNumbersReturned || []).length;
      totalBeamsDelivered += d.numberOfBeamsDelivered;
      totalLengthDelivered += toNum(d.lengthReceivedMeters);
    }

    const pipesCurrentlyWithParty = Math.max(0, totalPipesIssued - totalPipesReturned);
    const beamsPendingDelivery = Math.max(0, order.numberOfBeams - totalBeamsDelivered);

    const issuedPipes = new Set<string>();
    const returnedPipes = new Set<string>();
    for (const m of movements) {
      if (m.movementType === PipeMovementType.ISSUED) issuedPipes.add(m.pipeNumber);
      else if (m.movementType === PipeMovementType.RETURNED) returnedPipes.add(m.pipeNumber);
    }
    const currentPipesWithParty = Array.from(issuedPipes).filter((p) => !returnedPipes.has(p));

    const timeline: Array<{
      type: 'ORDER_CREATED' | 'PIPE_PICKUP' | 'BEAM_DELIVERY';
      date: Date;
      title: string;
      details: string;
      challanNumber?: string;
      tempoNumber?: string;
      pipes?: string[];
      beams?: number;
      meters?: number;
      id: string;
    }> = [
      {
        type: 'ORDER_CREATED',
        date: order.orderDate,
        title: `Sizing Order Created (${order.orderNumber})`,
        details: `${order.numberOfBeams} beams ordered for ${order.itemName} (${toNum(order.lengthMeters)}m)`,
        id: order.id,
      },
      ...pickups.map((p) => ({
        type: 'PIPE_PICKUP' as const,
        date: p.pickupDate,
        title: `Empty Pipes Picked Up (${p.numberOfPipes} pipes)`,
        details: `Challan: ${p.challanNumber} • Tempo: ${p.tempoNumber} • Pipes: [${p.pipeNumbers.join(', ')}]`,
        challanNumber: p.challanNumber,
        tempoNumber: p.tempoNumber,
        pipes: p.pipeNumbers,
        id: p.id,
      })),
      ...deliveries.map((d) => ({
        type: 'BEAM_DELIVERY' as const,
        date: d.deliveryDate,
        title: `Sized Beams Received (${d.numberOfBeamsDelivered} beams)`,
        details: `Challan: ${d.deliveryChallanNumber} • Tempo: ${d.tempoNumber} • ${toNum(d.lengthReceivedMeters)}m • Returned Pipes: [${(d.pipeNumbersReturned || []).join(', ') || 'None'}]`,
        challanNumber: d.deliveryChallanNumber,
        tempoNumber: d.tempoNumber,
        beams: d.numberOfBeamsDelivered,
        meters: toNum(d.lengthReceivedMeters),
        pipes: d.pipeNumbersReturned,
        id: d.id,
      })),
    ];

    timeline.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return {
      ...toOrderDTO(order),
      partyId: order.party
        ? { ...order.party, _id: order.party.id }
        : order.partyNameSnapshot
          ? { _id: order.partyId, id: order.partyId, name: order.partyNameSnapshot }
          : order.partyId,
      partyName: order.party?.name || order.partyNameSnapshot || '—',
      totalEmptyPipesIssued: totalPipesIssued,
      totalPipesIssued,
      totalPipesReturned,
      totalBeamsDelivered,
      totalLengthDelivered,
      pickups: pickups.map(toPickupDTO),
      deliveries: deliveries.map(toDeliveryDTO),
      movements: movements.map(toMovementDTO),
      balances: {
        totalPipesRequired,
        totalPipesIssued,
        pipesPendingPickup,
        totalPipesReturned,
        pipesCurrentlyWithParty,
        currentPipesWithParty,
        totalBeamsOrdered: order.numberOfBeams,
        totalBeamsDelivered,
        beamsPendingDelivery,
        totalLengthOrdered: toNum(order.lengthMeters),
        totalLengthDelivered,
      },
      timeline,
    };
  }

  async updateOrder(
    factoryId: string,
    userId: string,
    orderId: string,
    data: {
      itemName?: string;
      pipeSize?: string;
      ends?: number;
      width?: string;
      numberOfBeams?: number;
      lengthMeters?: number;
      rate?: number;
      remarks?: string;
      originalMessage?: string;
      gstNumber?: string;
    },
  ) {
    if (!isValidId(orderId)) throw ApiError.badRequest('Invalid Sizing Order ID');
    const order = await prisma.sizingOrder.findFirst({ where: { id: orderId, factoryId } });
    if (!order) throw ApiError.notFound('Sizing order not found');

    if (order.status === SizingOrderStatus.COMPLETED || order.status === SizingOrderStatus.CANCELLED) {
      throw ApiError.badRequest(`Cannot modify an order with status "${order.status}"`);
    }

    const updateData: Prisma.SizingOrderUpdateInput = { updatedBy: userId };
    if (data.itemName !== undefined) updateData.itemName = data.itemName.trim();
    if (data.pipeSize !== undefined) updateData.pipeSize = data.pipeSize.trim();
    if (data.ends !== undefined) updateData.ends = data.ends;
    if (data.width !== undefined) updateData.width = data.width.trim();
    if (data.numberOfBeams !== undefined) {
      if (data.numberOfBeams < order.totalPipesIssued) {
        throw ApiError.badRequest(
          `Cannot reduce beam count to ${data.numberOfBeams} because ${order.totalPipesIssued} pipes have already been issued.`,
        );
      }
      updateData.numberOfBeams = data.numberOfBeams;
      updateData.totalPipesOrdered = data.numberOfBeams;
    }
    if (data.lengthMeters !== undefined) updateData.lengthMeters = data.lengthMeters;
    if (data.rate !== undefined) updateData.rate = data.rate;
    if (data.remarks !== undefined) updateData.remarks = data.remarks.trim() || null;
    if (data.originalMessage !== undefined) updateData.originalMessage = data.originalMessage || null;
    if (data.gstNumber !== undefined) updateData.gstNumber = data.gstNumber.trim().toUpperCase() || null;

    const updated = await prisma.sizingOrder.update({ where: { id: order.id }, data: updateData });
    return toOrderDTO(updated);
  }

  async getOutstandingPipesForOrder(factoryId: string, orderId: string) {
    if (!isValidId(orderId)) throw ApiError.badRequest('Invalid Sizing Order ID');
    const order = await prisma.sizingOrder.findFirst({ where: { id: orderId, factoryId } });
    if (!order) throw ApiError.notFound('Sizing order not found');

    const movements = await prisma.pipeMovementLedger.findMany({
      where: { factoryId, orderId: order.id },
      orderBy: [{ movementDate: 'asc' }, { createdAt: 'asc' }],
    });

    const issuedPipes = new Set<string>();
    const returnedPipes = new Set<string>();
    for (const m of movements) {
      if (m.movementType === PipeMovementType.ISSUED) issuedPipes.add(m.pipeNumber);
      else if (m.movementType === PipeMovementType.RETURNED) returnedPipes.add(m.pipeNumber);
    }

    const unreturnedCandidates = Array.from(issuedPipes).filter((p) => !returnedPipes.has(p));
    const latestMovements =
      unreturnedCandidates.length > 0
        ? await prisma.pipeMovementLedger.findMany({
            where: { factoryId, pipeNumber: { in: unreturnedCandidates } },
            distinct: ['pipeNumber'],
            orderBy: [{ pipeNumber: 'asc' }, { movementDate: 'desc' }, { createdAt: 'desc' }],
          })
        : [];

    const outstandingPipes = latestMovements
      .filter((m) => m.movementType === PipeMovementType.ISSUED && m.orderId === order.id)
      .map((m) => m.pipeNumber)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      partyId: order.partyId,
      partyName: order.partyNameSnapshot,
      outstandingPipes,
      totalOutstanding: outstandingPipes.length,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. EMPTY PIPE PICKUP MANAGEMENT
  // ─────────────────────────────────────────────────────────────────────────────

  async createPickup(
    factoryId: string,
    userId: string,
    data: {
      orderId: string;
      pickupDate: string | Date;
      challanNumber: string;
      tempoNumber: string;
      pipeNumbers: string[];
      remarks?: string;
      allowOverIssue?: boolean;
    },
  ) {
    if (!isValidId(data.orderId)) throw ApiError.badRequest('Invalid Sizing Order ID');
    const order = await prisma.sizingOrder.findFirst({ where: { id: data.orderId, factoryId } });
    if (!order) throw ApiError.notFound('Sizing order not found');
    if (order.status === SizingOrderStatus.CANCELLED) {
      throw ApiError.badRequest('Cannot record pickup for a cancelled sizing order');
    }

    const rawPipes = data.pipeNumbers.map((p) => p.trim().toUpperCase()).filter(Boolean);
    if (rawPipes.length === 0) {
      throw ApiError.badRequest('At least one valid pipe number must be entered');
    }

    const uniquePipes = Array.from(new Set(rawPipes));
    if (uniquePipes.length !== rawPipes.length) {
      throw ApiError.badRequest('Duplicate pipe numbers entered in the same pickup.');
    }

    const pendingPipes = Math.max(0, order.totalPipesOrdered - order.totalPipesIssued);
    if (uniquePipes.length > pendingPipes && !data.allowOverIssue) {
      throw ApiError.badRequest(
        `Cannot issue ${uniquePipes.length} pipes. Only ${pendingPipes} pipes remain pending for pickup under Order ${order.orderNumber}. Set "allowOverIssue: true" with authorized approval to override.`,
      );
    }

    const latestByPipe = await prisma.pipeMovementLedger.findMany({
      where: { factoryId, pipeNumber: { in: uniquePipes } },
      distinct: ['pipeNumber'],
      orderBy: [{ pipeNumber: 'asc' }, { movementDate: 'desc' }, { createdAt: 'desc' }],
    });
    for (const lastMovement of latestByPipe) {
      if (lastMovement.movementType === PipeMovementType.ISSUED) {
        throw ApiError.badRequest(
          `Pipe "${lastMovement.pipeNumber}" is currently already with sizing party "${lastMovement.partyName}" under Order ${lastMovement.orderNumber} (Issued on ${new Date(
            lastMovement.movementDate,
          ).toLocaleDateString('en-IN')}). A pipe cannot be issued twice while already out.`,
        );
      }
    }

    const pickupDate = new Date(data.pickupDate);
    const challanNumber = data.challanNumber.trim().toUpperCase();
    const tempoNumber = data.tempoNumber.trim().toUpperCase();

    const pickup = await prisma.$transaction(async (tx) => {
      const createdPickup = await tx.sizingPipePickup.create({
        data: {
          factoryId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          partyId: order.partyId,
          partyName: order.partyNameSnapshot,
          pickupDate,
          challanNumber,
          tempoNumber,
          pipeNumbers: uniquePipes,
          numberOfPipes: uniquePipes.length,
          remarks: data.remarks?.trim() || null,
          createdBy: userId,
          updatedBy: userId,
        },
      });

      await tx.pipeMovementLedger.createMany({
        data: uniquePipes.map((pipe) => ({
          factoryId,
          pipeNumber: pipe,
          orderId: order.id,
          orderNumber: order.orderNumber,
          partyId: order.partyId,
          partyName: order.partyNameSnapshot,
          movementType: PipeMovementType.ISSUED,
          movementDate: pickupDate,
          challanNumber,
          tempoNumber,
          referenceType: PipeMovementReferenceType.PICKUP,
          referenceId: createdPickup.id,
          notes: `Empty pipe picked up for sizing order ${order.orderNumber}`,
          createdBy: userId,
        })),
      });

      const newTotalPipesIssued = order.totalPipesIssued + uniquePipes.length;
      let newStatus: SizingOrderStatus = SizingOrderStatus.PARTIAL_PICKUP;
      if (order.totalBeamsDelivered > 0) newStatus = SizingOrderStatus.PARTIAL_DELIVERY;
      else if (newTotalPipesIssued >= order.totalPipesOrdered) newStatus = SizingOrderStatus.PIPES_ISSUED;

      await tx.sizingOrder.update({
        where: { id: order.id },
        data: {
          totalPipesIssued: newTotalPipesIssued,
          status: newStatus,
          updatedBy: userId,
        },
      });

      return createdPickup;
    });

    return toPickupDTO(pickup);
  }

  private async recomputeOrderBalances(
    tx: Prisma.TransactionClient,
    orderId: string,
    userId: string,
  ) {
    const order = await tx.sizingOrder.findUnique({ where: { id: orderId } });
    if (!order) return;

    const [pickups, deliveries] = await Promise.all([
      tx.sizingPipePickup.findMany({ where: { orderId } }),
      tx.sizingDelivery.findMany({ where: { orderId } }),
    ]);

    const totalPipesIssued = pickups.reduce((sum, p) => sum + p.numberOfPipes, 0);
    const totalBeamsDelivered = deliveries.reduce((sum, d) => sum + d.numberOfBeamsDelivered, 0);
    const totalLengthDelivered = deliveries.reduce(
      (sum, d) => sum + toNum(d.lengthReceivedMeters),
      0,
    );
    const totalPipesReturned = deliveries.reduce(
      (sum, d) => sum + (d.pipeNumbersReturned?.length || 0),
      0,
    );

    let nextStatus = order.status;
    if (order.status !== SizingOrderStatus.CANCELLED) {
      const pipesWithParty = Math.max(0, totalPipesIssued - totalPipesReturned);
      const beamsPending = Math.max(0, order.numberOfBeams - totalBeamsDelivered);
      if (totalBeamsDelivered > 0) {
        nextStatus =
          beamsPending <= 0 && pipesWithParty <= 0
            ? SizingOrderStatus.COMPLETED
            : SizingOrderStatus.PARTIAL_DELIVERY;
      } else if (order.totalPipesOrdered > 0 && totalPipesIssued >= order.totalPipesOrdered) {
        nextStatus = SizingOrderStatus.PIPES_ISSUED;
      } else if (totalPipesIssued > 0) {
        nextStatus = SizingOrderStatus.PARTIAL_PICKUP;
      } else {
        nextStatus = SizingOrderStatus.PENDING_PICKUP;
      }
    }

    await tx.sizingOrder.update({
      where: { id: orderId },
      data: {
        totalPipesIssued,
        totalBeamsDelivered,
        totalLengthDelivered,
        totalPipesReturned,
        status: nextStatus,
        updatedBy: userId,
      },
    });
  }

  async updatePickup(
    factoryId: string,
    userId: string,
    pickupId: string,
    data: {
      pickupDate?: string | Date;
      challanNumber?: string;
      tempoNumber?: string;
      pipeNumbers?: string[];
      remarks?: string;
      allowOverIssue?: boolean;
    },
  ) {
    if (!isValidId(pickupId)) throw ApiError.badRequest('Invalid Pipe Pickup ID');
    const existing = await prisma.sizingPipePickup.findFirst({
      where: { id: pickupId, factoryId },
    });
    if (!existing) throw ApiError.notFound('Pipe pickup record not found');

    const order = await prisma.sizingOrder.findFirst({
      where: { id: existing.orderId, factoryId },
    });
    if (!order) throw ApiError.notFound('Parent sizing order not found');
    if (order.status === SizingOrderStatus.CANCELLED) {
      throw ApiError.badRequest('Cannot edit pickup for a cancelled sizing order');
    }

    let uniquePipes = existing.pipeNumbers;
    if (data.pipeNumbers !== undefined) {
      const rawPipes = data.pipeNumbers.map((p) => p.trim().toUpperCase()).filter(Boolean);
      if (rawPipes.length === 0) {
        throw ApiError.badRequest('At least one valid pipe number must be entered');
      }
      uniquePipes = Array.from(new Set(rawPipes));
      if (uniquePipes.length !== rawPipes.length) {
        throw ApiError.badRequest('Duplicate pipe numbers entered in the same pickup.');
      }

      const oldSet = new Set(existing.pipeNumbers);
      const newSet = new Set(uniquePipes);
      const addedPipes = uniquePipes.filter((p) => !oldSet.has(p));
      const removedPipes = existing.pipeNumbers.filter((p) => !newSet.has(p));

      const projectedIssued = order.totalPipesIssued - existing.numberOfPipes + uniquePipes.length;
      if (projectedIssued > order.totalPipesOrdered && !data.allowOverIssue) {
        throw ApiError.badRequest(
          `Cannot update pickup to ${uniquePipes.length} pipes. Total issued (${projectedIssued}) would exceed ordered (${order.totalPipesOrdered}).`,
        );
      }

      if (addedPipes.length > 0) {
        const latestAdded = await prisma.pipeMovementLedger.findMany({
          where: { factoryId, pipeNumber: { in: addedPipes } },
          distinct: ['pipeNumber'],
          orderBy: [{ pipeNumber: 'asc' }, { movementDate: 'desc' }, { createdAt: 'desc' }],
        });
        for (const m of latestAdded) {
          if (m.movementType === PipeMovementType.ISSUED) {
            throw ApiError.badRequest(
              `Pipe "${m.pipeNumber}" is already issued to "${m.partyName}" under Order ${m.orderNumber}.`,
            );
          }
        }
      }

      if (removedPipes.length > 0) {
        const returnedCheck = await prisma.sizingDelivery.findFirst({
          where: {
            factoryId,
            orderId: order.id,
            pipeNumbersReturned: { hasSome: removedPipes },
          },
        });
        if (returnedCheck) {
          throw ApiError.badRequest(
            `Cannot remove pipe(s) already recorded as returned in Delivery Challan ${returnedCheck.deliveryChallanNumber}.`,
          );
        }
      }
    }

    const pickupDate = data.pickupDate ? new Date(data.pickupDate) : existing.pickupDate;
    const challanNumber = data.challanNumber
      ? data.challanNumber.trim().toUpperCase()
      : existing.challanNumber;
    const tempoNumber = data.tempoNumber
      ? data.tempoNumber.trim().toUpperCase()
      : existing.tempoNumber;
    const remarks = data.remarks !== undefined ? data.remarks.trim() || null : existing.remarks;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.sizingPipePickup.update({
        where: { id: existing.id },
        data: {
          pickupDate,
          challanNumber,
          tempoNumber,
          pipeNumbers: uniquePipes,
          numberOfPipes: uniquePipes.length,
          remarks,
          updatedBy: userId,
        },
      });

      await tx.pipeMovementLedger.deleteMany({
        where: {
          factoryId,
          referenceType: PipeMovementReferenceType.PICKUP,
          referenceId: existing.id,
        },
      });

      await tx.pipeMovementLedger.createMany({
        data: uniquePipes.map((pipe) => ({
          factoryId,
          pipeNumber: pipe,
          orderId: order.id,
          orderNumber: order.orderNumber,
          partyId: order.partyId,
          partyName: order.partyNameSnapshot,
          movementType: PipeMovementType.ISSUED,
          movementDate: pickupDate,
          challanNumber,
          tempoNumber,
          referenceType: PipeMovementReferenceType.PICKUP,
          referenceId: existing.id,
          notes: `Empty pipe picked up for sizing order ${order.orderNumber}`,
          createdBy: userId,
        })),
      });

      await this.recomputeOrderBalances(tx, order.id, userId);
      return saved;
    });

    return toPickupDTO(updated);
  }

  async getPickups(
    factoryId: string,
    query: {
      orderId?: string;
      partyId?: string;
      pipeNumber?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SizingPipePickupWhereInput = { factoryId };
    if (query.orderId && isValidId(query.orderId)) where.orderId = query.orderId;
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.pipeNumber?.trim()) {
      where.pipeNumbers = { has: query.pipeNumber.trim().toUpperCase() };
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { partyName: { contains: q, mode: 'insensitive' } },
        { challanNumber: { contains: q, mode: 'insensitive' } },
        { tempoNumber: { contains: q, mode: 'insensitive' } },
        { pipeNumbers: { has: q.toUpperCase() } },
      ];
    }

    const [pickups, total] = await Promise.all([
      prisma.sizingPipePickup.findMany({
        where,
        orderBy: [{ pickupDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.sizingPipePickup.count({ where }),
    ]);

    return {
      pickups: pickups.map(toPickupDTO),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. SIZED BEAM DELIVERY MANAGEMENT
  // ─────────────────────────────────────────────────────────────────────────────

  async createDelivery(
    factoryId: string,
    userId: string,
    data: {
      orderId: string;
      deliveryDate: string | Date;
      deliveryChallanNumber: string;
      tempoNumber: string;
      numberOfBeamsDelivered: number;
      pipeNumbersReturned?: string[];
      lengthReceivedMeters?: number;
      remarks?: string;
      allowOverDelivery?: boolean;
      attachmentUrl?: string;
      attachmentPublicId?: string;
    },
  ) {
    if (!isValidId(data.orderId)) throw ApiError.badRequest('Invalid Sizing Order ID');
    const order = await prisma.sizingOrder.findFirst({ where: { id: data.orderId, factoryId } });
    if (!order) throw ApiError.notFound('Sizing order not found');
    if (order.status === SizingOrderStatus.CANCELLED) {
      throw ApiError.badRequest('Cannot record delivery for a cancelled sizing order');
    }

    const rawReturnedPipes = (data.pipeNumbersReturned || [])
      .map((p) => p.trim().toUpperCase())
      .filter(Boolean);
    const uniqueReturnedPipes = Array.from(new Set(rawReturnedPipes));
    if (uniqueReturnedPipes.length !== rawReturnedPipes.length) {
      throw ApiError.badRequest('Duplicate pipe numbers entered in the returned pipe list.');
    }

    const numberOfBeamsDelivered =
      uniqueReturnedPipes.length > 0
        ? uniqueReturnedPipes.length
        : Number(data.numberOfBeamsDelivered) || 0;

    if (numberOfBeamsDelivered < 0) {
      throw ApiError.badRequest('Number of beams delivered cannot be negative');
    }

    const deliveryChallanNumber = data.deliveryChallanNumber.trim().toUpperCase();
    const existingDelivery = await prisma.sizingDelivery.findFirst({
      where: { factoryId, orderId: order.id, deliveryChallanNumber },
    });
    if (existingDelivery) {
      throw ApiError.conflict(
        `Delivery Challan "${deliveryChallanNumber}" has already been recorded for Order ${order.orderNumber}. Prevent duplicate delivery submissions.`,
      );
    }

    const pendingBeams = Math.max(0, order.numberOfBeams - order.totalBeamsDelivered);
    if (numberOfBeamsDelivered > pendingBeams && !data.allowOverDelivery) {
      throw ApiError.badRequest(
        `Cannot deliver ${numberOfBeamsDelivered} beams. Only ${pendingBeams} beams remain pending for Order ${order.orderNumber}. Set "allowOverDelivery: true" with authorized approval to override.`,
      );
    }

    if (uniqueReturnedPipes.length > 0) {
      const latestByPipe = await prisma.pipeMovementLedger.findMany({
        where: { factoryId, pipeNumber: { in: uniqueReturnedPipes } },
        distinct: ['pipeNumber'],
        orderBy: [{ pipeNumber: 'asc' }, { movementDate: 'desc' }, { createdAt: 'desc' }],
      });
      const latestMap = new Map(latestByPipe.map((m) => [m.pipeNumber, m]));

      for (const pipe of uniqueReturnedPipes) {
        const lastMovement = latestMap.get(pipe);
        if (!lastMovement || lastMovement.movementType !== PipeMovementType.ISSUED) {
          throw ApiError.badRequest(
            `Pipe "${pipe}" is not currently marked as issued to any party. It cannot be returned.`,
          );
        }
        if (lastMovement.orderId !== order.id) {
          throw ApiError.badRequest(
            `Pipe "${pipe}" was issued under Order "${lastMovement.orderNumber}", not Order "${order.orderNumber}". Cannot return pipes belonging to another sizing order.`,
          );
        }
        if (lastMovement.partyId !== order.partyId) {
          throw ApiError.badRequest(
            `Pipe "${pipe}" was issued to party "${lastMovement.partyName}", not "${order.partyNameSnapshot}". Cannot return pipes against a different sizing party.`,
          );
        }
      }
    }

    const deliveryDate = new Date(data.deliveryDate);
    const tempoNumber = data.tempoNumber.trim().toUpperCase();
    const lengthReceivedMeters = data.lengthReceivedMeters ?? 0;

    const delivery = await prisma.$transaction(async (tx) => {
      const createdDelivery = await tx.sizingDelivery.create({
        data: {
          factoryId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          partyId: order.partyId,
          partyName: order.partyNameSnapshot,
          deliveryDate,
          deliveryChallanNumber,
          tempoNumber,
          numberOfBeamsDelivered,
          pipeNumbersReturned: uniqueReturnedPipes,
          lengthReceivedMeters,
          remarks: data.remarks?.trim() || null,
          attachmentUrl: data.attachmentUrl || null,
          attachmentPublicId: data.attachmentPublicId || null,
          createdBy: userId,
          updatedBy: userId,
        },
      });

      if (uniqueReturnedPipes.length > 0) {
        await tx.pipeMovementLedger.createMany({
          data: uniqueReturnedPipes.map((pipe) => ({
            factoryId,
            pipeNumber: pipe,
            orderId: order.id,
            orderNumber: order.orderNumber,
            partyId: order.partyId,
            partyName: order.partyNameSnapshot,
            movementType: PipeMovementType.RETURNED,
            movementDate: deliveryDate,
            challanNumber: deliveryChallanNumber,
            tempoNumber,
            referenceType: PipeMovementReferenceType.DELIVERY,
            referenceId: createdDelivery.id,
            notes: `Pipe returned with sized beam delivery ${deliveryChallanNumber} for order ${order.orderNumber}`,
            createdBy: userId,
          })),
        });
      }

      const newTotalBeamsDelivered = order.totalBeamsDelivered + numberOfBeamsDelivered;
      const newTotalLengthDelivered = toNum(order.totalLengthDelivered) + lengthReceivedMeters;
      const newTotalPipesReturned = order.totalPipesReturned + uniqueReturnedPipes.length;

      const pipesWithParty = Math.max(0, order.totalPipesIssued - newTotalPipesReturned);
      const beamsPending = Math.max(0, order.numberOfBeams - newTotalBeamsDelivered);
      const newStatus =
        beamsPending <= 0 && pipesWithParty <= 0
          ? SizingOrderStatus.COMPLETED
          : SizingOrderStatus.PARTIAL_DELIVERY;

      await tx.sizingOrder.update({
        where: { id: order.id },
        data: {
          totalBeamsDelivered: newTotalBeamsDelivered,
          totalLengthDelivered: newTotalLengthDelivered,
          totalPipesReturned: newTotalPipesReturned,
          status: newStatus,
          updatedBy: userId,
        },
      });

      return createdDelivery;
    });

    return toDeliveryDTO(delivery);
  }

  async updateDelivery(
    factoryId: string,
    userId: string,
    deliveryId: string,
    data: {
      deliveryDate?: string | Date;
      deliveryChallanNumber?: string;
      tempoNumber?: string;
      numberOfBeamsDelivered?: number;
      pipeNumbersReturned?: string[];
      lengthReceivedMeters?: number;
      remarks?: string;
      allowOverDelivery?: boolean;
    },
  ) {
    if (!isValidId(deliveryId)) throw ApiError.badRequest('Invalid Sizing Delivery ID');
    const existing = await prisma.sizingDelivery.findFirst({
      where: { id: deliveryId, factoryId },
    });
    if (!existing) throw ApiError.notFound('Sized beam delivery record not found');

    const order = await prisma.sizingOrder.findFirst({
      where: { id: existing.orderId, factoryId },
    });
    if (!order) throw ApiError.notFound('Parent sizing order not found');
    if (order.status === SizingOrderStatus.CANCELLED) {
      throw ApiError.badRequest('Cannot edit delivery for a cancelled sizing order');
    }

    const deliveryChallanNumber = data.deliveryChallanNumber
      ? data.deliveryChallanNumber.trim().toUpperCase()
      : existing.deliveryChallanNumber;

    if (deliveryChallanNumber !== existing.deliveryChallanNumber) {
      const dup = await prisma.sizingDelivery.findFirst({
        where: {
          factoryId,
          orderId: order.id,
          deliveryChallanNumber,
          id: { not: existing.id },
        },
      });
      if (dup) {
        throw ApiError.conflict(
          `Delivery Challan "${deliveryChallanNumber}" already exists for Order ${order.orderNumber}.`,
        );
      }
    }

    let uniqueReturnedPipes = existing.pipeNumbersReturned || [];
    if (data.pipeNumbersReturned !== undefined) {
      const rawReturned = data.pipeNumbersReturned.map((p) => p.trim().toUpperCase()).filter(Boolean);
      uniqueReturnedPipes = Array.from(new Set(rawReturned));
      if (uniqueReturnedPipes.length !== rawReturned.length) {
        throw ApiError.badRequest('Duplicate pipe numbers entered in returned pipe list.');
      }

      const oldSet = new Set(existing.pipeNumbersReturned || []);
      const addedPipes = uniqueReturnedPipes.filter((p) => !oldSet.has(p));
      if (addedPipes.length > 0) {
        const latestByPipe = await prisma.pipeMovementLedger.findMany({
          where: { factoryId, pipeNumber: { in: addedPipes } },
          distinct: ['pipeNumber'],
          orderBy: [{ pipeNumber: 'asc' }, { movementDate: 'desc' }, { createdAt: 'desc' }],
        });
        const latestMap = new Map(latestByPipe.map((m) => [m.pipeNumber, m]));
        for (const pipe of addedPipes) {
          const lastMovement = latestMap.get(pipe);
          if (!lastMovement || lastMovement.movementType !== PipeMovementType.ISSUED) {
            throw ApiError.badRequest(
              `Pipe "${pipe}" is not currently issued to any party and cannot be returned.`,
            );
          }
          if (lastMovement.orderId !== order.id) {
            throw ApiError.badRequest(
              `Pipe "${pipe}" belongs to Order "${lastMovement.orderNumber}", not Order "${order.orderNumber}".`,
            );
          }
        }
      }
    }

    const numberOfBeamsDelivered =
      uniqueReturnedPipes.length > 0
        ? uniqueReturnedPipes.length
        : data.numberOfBeamsDelivered !== undefined
          ? Number(data.numberOfBeamsDelivered)
          : existing.numberOfBeamsDelivered;

    if (numberOfBeamsDelivered < 0) {
      throw ApiError.badRequest('Number of beams delivered cannot be negative');
    }

    const projectedDelivered =
      order.totalBeamsDelivered - existing.numberOfBeamsDelivered + numberOfBeamsDelivered;
    if (projectedDelivered > order.numberOfBeams && !data.allowOverDelivery) {
      throw ApiError.badRequest(
        `Cannot update delivery to ${numberOfBeamsDelivered} beams. Total delivered (${projectedDelivered}) would exceed ordered (${order.numberOfBeams}).`,
      );
    }

    const deliveryDate = data.deliveryDate ? new Date(data.deliveryDate) : existing.deliveryDate;
    const tempoNumber = data.tempoNumber
      ? data.tempoNumber.trim().toUpperCase()
      : existing.tempoNumber;
    const lengthReceivedMeters =
      data.lengthReceivedMeters !== undefined
        ? data.lengthReceivedMeters
        : toNum(existing.lengthReceivedMeters);
    const remarks = data.remarks !== undefined ? data.remarks.trim() || null : existing.remarks;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.sizingDelivery.update({
        where: { id: existing.id },
        data: {
          deliveryDate,
          deliveryChallanNumber,
          tempoNumber,
          numberOfBeamsDelivered,
          pipeNumbersReturned: uniqueReturnedPipes,
          lengthReceivedMeters,
          remarks,
          updatedBy: userId,
        },
      });

      await tx.pipeMovementLedger.deleteMany({
        where: {
          factoryId,
          referenceType: PipeMovementReferenceType.DELIVERY,
          referenceId: existing.id,
        },
      });

      if (uniqueReturnedPipes.length > 0) {
        await tx.pipeMovementLedger.createMany({
          data: uniqueReturnedPipes.map((pipe) => ({
            factoryId,
            pipeNumber: pipe,
            orderId: order.id,
            orderNumber: order.orderNumber,
            partyId: order.partyId,
            partyName: order.partyNameSnapshot,
            movementType: PipeMovementType.RETURNED,
            movementDate: deliveryDate,
            challanNumber: deliveryChallanNumber,
            tempoNumber,
            referenceType: PipeMovementReferenceType.DELIVERY,
            referenceId: existing.id,
            notes: `Pipe returned with sized beam delivery ${deliveryChallanNumber} for order ${order.orderNumber}`,
            createdBy: userId,
          })),
        });
      }

      await this.recomputeOrderBalances(tx, order.id, userId);
      return saved;
    });

    return toDeliveryDTO(updated);
  }

  async getDeliveries(
    factoryId: string,
    query: {
      orderId?: string;
      partyId?: string;
      pipeNumber?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.SizingDeliveryWhereInput = { factoryId };
    if (query.orderId && isValidId(query.orderId)) where.orderId = query.orderId;
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.pipeNumber?.trim()) {
      where.pipeNumbersReturned = { has: query.pipeNumber.trim().toUpperCase() };
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { partyName: { contains: q, mode: 'insensitive' } },
        { deliveryChallanNumber: { contains: q, mode: 'insensitive' } },
        { tempoNumber: { contains: q, mode: 'insensitive' } },
        { pipeNumbersReturned: { has: q.toUpperCase() } },
      ];
    }

    const [deliveries, total] = await Promise.all([
      prisma.sizingDelivery.findMany({
        where,
        orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.sizingDelivery.count({ where }),
    ]);

    return {
      deliveries: deliveries.map(toDeliveryDTO),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. PIPE MOVEMENT LEDGER & BALANCES
  // ─────────────────────────────────────────────────────────────────────────────

  async getPipeMovements(
    factoryId: string,
    query: {
      pipeNumber?: string;
      partyId?: string;
      orderId?: string;
      movementType?: string;
      fromDate?: string;
      toDate?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 25));
    const skip = (page - 1) * limit;

    const where: Prisma.PipeMovementLedgerWhereInput = { factoryId };
    if (query.pipeNumber?.trim()) where.pipeNumber = query.pipeNumber.trim().toUpperCase();
    if (query.partyId && isValidId(query.partyId)) where.partyId = query.partyId;
    if (query.orderId && isValidId(query.orderId)) where.orderId = query.orderId;
    if (query.movementType) where.movementType = query.movementType as PipeMovementType;

    if (query.fromDate || query.toDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.fromDate) dateFilter.gte = new Date(query.fromDate);
      if (query.toDate) {
        const to = new Date(query.toDate);
        to.setHours(23, 59, 59, 999);
        dateFilter.lte = to;
      }
      where.movementDate = dateFilter;
    }

    const [movements, total] = await Promise.all([
      prisma.pipeMovementLedger.findMany({
        where,
        orderBy: [{ movementDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.pipeMovementLedger.count({ where }),
    ]);

    return {
      movements: movements.map(toMovementDTO),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getPipeStatus(factoryId: string, pipeNumber: string) {
    const pipe = pipeNumber.trim().toUpperCase();
    const movements = await prisma.pipeMovementLedger.findMany({
      where: { factoryId, pipeNumber: pipe },
      orderBy: [{ movementDate: 'desc' }, { createdAt: 'desc' }],
    });

    if (movements.length === 0) {
      return {
        pipeNumber: pipe,
        status: 'AVAILABLE_AT_FACTORY',
        isCurrentlyWithParty: false,
        totalMovements: 0,
        movements: [],
      };
    }

    const lastMovement = movements[0];
    const isWithParty = lastMovement.movementType === PipeMovementType.ISSUED;

    return {
      pipeNumber: pipe,
      status: isWithParty ? 'WITH_SIZING_PARTY' : 'AVAILABLE_AT_FACTORY',
      isCurrentlyWithParty: isWithParty,
      currentParty: isWithParty
        ? {
            partyId: lastMovement.partyId,
            partyName: lastMovement.partyName,
            orderId: lastMovement.orderId,
            orderNumber: lastMovement.orderNumber,
            issuedDate: lastMovement.movementDate,
            challanNumber: lastMovement.challanNumber,
            tempoNumber: lastMovement.tempoNumber,
            daysOut: Math.floor(
              (Date.now() - new Date(lastMovement.movementDate).getTime()) / (1000 * 60 * 60 * 24),
            ),
          }
        : null,
      totalMovements: movements.length,
      movements: movements.map(toMovementDTO),
    };
  }

  async getActivePipesSummary(factoryId: string, partyId?: string) {
    const latestMovements = await prisma.pipeMovementLedger.findMany({
      where: { factoryId },
      distinct: ['pipeNumber'],
      orderBy: [{ pipeNumber: 'asc' }, { movementDate: 'desc' }, { createdAt: 'desc' }],
    });

    const partyMap = new Map<string, { partyId: string; partyName: string; pipes: string[] }>();
    let totalPipesWithParties = 0;

    for (const last of latestMovements) {
      if (last.movementType === PipeMovementType.ISSUED) {
        if (partyId && last.partyId !== partyId) continue;
        totalPipesWithParties++;
        const curr = partyMap.get(last.partyId) || {
          partyId: last.partyId,
          partyName: last.partyName,
          pipes: [],
        };
        curr.pipes.push(last.pipeNumber);
        partyMap.set(last.partyId, curr);
      }
    }

    const partyBreakdown = Array.from(partyMap.values()).map((p) => {
      const sorted = [...p.pipes].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return {
        partyId: p.partyId,
        partyName: p.partyName,
        pipesCount: sorted.length,
        count: sorted.length,
        pipeNumbers: sorted,
        pipes: sorted,
      };
    });

    return {
      totalPipesWithParties,
      partyBreakdown,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. DASHBOARD SUMMARY
  // ─────────────────────────────────────────────────────────────────────────────

  async getDashboardSummary(factoryId: string, partyId?: string) {
    let resolvedPartyId: string | undefined;
    let selectedPartyName: string | null = null;

    if (partyId && partyId.trim()) {
      const pid = partyId.trim();
      if (!isValidId(pid)) throw ApiError.badRequest('Invalid Sizing Party ID format');
      const party = await prisma.sizingParty.findFirst({ where: { id: pid, factoryId } });
      if (!party) throw ApiError.notFound('Sizing party not found');
      resolvedPartyId = party.id;
      selectedPartyName = party.name;
    }

    const [orders, activePipesInfo, recentPickups, recentDeliveries] = await Promise.all([
      prisma.sizingOrder.findMany({
        where: { factoryId, ...(resolvedPartyId && { partyId: resolvedPartyId }) },
      }),
      this.getActivePipesSummary(factoryId, resolvedPartyId),
      prisma.sizingPipePickup.findMany({
        where: { factoryId, ...(resolvedPartyId && { partyId: resolvedPartyId }) },
        orderBy: [{ pickupDate: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
      prisma.sizingDelivery.findMany({
        where: { factoryId, ...(resolvedPartyId && { partyId: resolvedPartyId }) },
        orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
    ]);

    let totalSizingOrders = orders.length;
    let activeOrders = 0;
    let totalBeamsOrdered = 0;
    let totalBeamsReceived = 0;
    let totalPipesOrdered = 0;
    let totalPipesIssued = 0;

    for (const o of orders) {
      if (o.status !== SizingOrderStatus.COMPLETED && o.status !== SizingOrderStatus.CANCELLED) {
        activeOrders++;
      }
      totalBeamsOrdered += o.numberOfBeams;
      totalBeamsReceived += o.totalBeamsDelivered;
      totalPipesOrdered += o.totalPipesOrdered;
      totalPipesIssued += o.totalPipesIssued;
    }

    const totalBeamsPending = Math.max(0, totalBeamsOrdered - totalBeamsReceived);
    const emptyPipesPendingPickup = Math.max(0, totalPipesOrdered - totalPipesIssued);

    if (resolvedPartyId && selectedPartyName && activePipesInfo.partyBreakdown.length === 0) {
      activePipesInfo.partyBreakdown = [
        {
          partyId: resolvedPartyId,
          partyName: selectedPartyName,
          pipesCount: 0,
          count: 0,
          pipeNumbers: [],
          pipes: [],
        },
      ];
    }

    return {
      selectedPartyId: resolvedPartyId || null,
      selectedPartyName,
      totalSizingOrders,
      activeOrders,
      totalBeamsOrdered,
      totalBeamsReceived,
      totalBeamsPending,
      emptyPipesGiven: totalPipesIssued,
      emptyPipesPendingPickup,
      pipesCurrentlyWithParties: activePipesInfo.totalPipesWithParties,
      partyPipesBreakdown: activePipesInfo.partyBreakdown,
      recentPickups: recentPickups.map(toPickupDTO),
      recentDeliveries: recentDeliveries.map(toDeliveryDTO),
    };
  }
}

export const sizingService = new SizingService();
