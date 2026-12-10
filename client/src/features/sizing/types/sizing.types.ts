export enum SizingOrderStatus {
  PENDING_PICKUP = 'PENDING_PICKUP',
  PARTIAL_PICKUP = 'PARTIAL_PICKUP',
  PIPES_ISSUED = 'PIPES_ISSUED',
  PARTIAL_DELIVERY = 'PARTIAL_DELIVERY',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum PipeMovementType {
  ISSUED = 'ISSUED',
  RETURNED = 'RETURNED',
  ADJUSTED = 'ADJUSTED',
}

export enum PipeMovementReferenceType {
  PICKUP = 'PICKUP',
  DELIVERY = 'DELIVERY',
  MANUAL = 'MANUAL',
}

export interface SizingParty {
  _id: string;
  factoryId: string;
  name: string;
  gstNumber?: string;
  contactPerson?: string;
  mobileNumber?: string;
  address?: string;
  notes?: string;
  isActive: boolean;
  totalOrdersCount?: number;
  activeOrdersCount?: number;
  pipesCurrentlyWithParty?: number;
  beamsPendingDelivery?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SizingOrder {
  _id: string;
  factoryId: string;
  orderNumber: string;
  orderDate: string;
  partyId: SizingParty | string;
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
  totalEmptyPipesIssued: number;
  totalPipesIssued?: number;
  totalBeamsDelivered: number;
  totalPipesReturned: number;
  status: SizingOrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SizingPipePickup {
  _id: string;
  factoryId: string;
  orderId: SizingOrder | string;
  partyId: SizingParty | string;
  pickupDate: string;
  challanNumber: string;
  tempoNumber: string;
  pipeNumbers: string[];
  numberOfPipes: number;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SizingDelivery {
  _id: string;
  factoryId: string;
  orderId: SizingOrder | string;
  partyId: SizingParty | string;
  deliveryDate: string;
  deliveryChallanNumber: string;
  tempoNumber: string;
  numberOfBeamsDelivered: number;
  pipeNumbersReturned: string[];
  numberOfPipesReturned: number;
  lengthReceivedMeters?: number;
  remarks?: string;
  challanAttachmentUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PipeMovementLedgerEntry {
  _id: string;
  factoryId: string;
  pipeNumber: string;
  movementType: PipeMovementType;
  movementDate: string;
  partyId: SizingParty | string;
  orderId: SizingOrder | string;
  referenceType: PipeMovementReferenceType;
  referenceId?: string;
  tempoNumber?: string;
  challanNumber?: string;
  remarks?: string;
  createdBy?: {
    _id: string;
    username: string;
    fullName?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PipeStatusResult {
  pipeNumber: string;
  status: 'AVAILABLE_AT_FACTORY' | 'WITH_SIZING_PARTY' | 'AT_FACTORY' | 'WITH_PARTY';
  isCurrentlyWithParty: boolean;
  currentParty?: {
    partyId: string;
    partyName: string;
    orderId: string;
    orderNumber: string;
    issuedDate: string;
    challanNumber?: string;
    tempoNumber?: string;
    daysOut?: number;
  };
  totalMovements: number;
  lastMovement?: PipeMovementLedgerEntry | null;
  movements?: PipeMovementLedgerEntry[];
  history?: PipeMovementLedgerEntry[];
}

export interface ActivePipesSummary {
  totalPipesWithParties: number;
  partyBreakdown: Array<{
    partyId: string;
    partyName: string;
    count: number;
    pipes: string[];
  }>;
}

export interface SizingDashboardStats {
  selectedPartyId?: string | null;
  selectedPartyName?: string | null;
  totalSizingOrders: number;
  activeOrders: number;
  totalBeamsOrdered: number;
  totalBeamsReceived: number;
  totalBeamsPending: number;
  emptyPipesGiven: number;
  emptyPipesPendingPickup: number;
  pipesCurrentlyWithParties: number;
  partyPipesBreakdown: Array<{
    partyId: string;
    partyName: string;
    pipesCount?: number;
    count: number;
    pipeNumbers?: string[];
    pipes: string[];
  }>;
  recentPickups: SizingPipePickup[];
  recentDeliveries: SizingDelivery[];
}
