export type IdRef = string;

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
  ADJUSTMENT = 'ADJUSTMENT',
}

export interface ISizingParty {
  _id: IdRef;
  factoryId: IdRef;
  name: string;
  gstNumber?: string;
  contactPerson?: string;
  mobileNumber?: string;
  address?: string;
  notes?: string;
  isActive: boolean;
  createdBy: IdRef;
  updatedBy: IdRef;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISizingOrder {
  _id: IdRef;
  factoryId: IdRef;
  orderNumber: string;
  orderDate: Date;
  partyId: IdRef;
  partyNameSnapshot: string;
  gstNumber?: string;

  // Specifications
  itemName: string;
  pipeSize: string;
  ends: number;
  width: string;
  numberOfBeams: number;
  lengthMeters: number;
  rate: number;
  remarks?: string;

  // Original Order WhatsApp Message
  originalMessage?: string;

  // Aggregated Pipe & Beam Balances
  status: SizingOrderStatus;
  totalPipesOrdered: number;
  totalPipesIssued: number;
  totalPipesReturned: number;
  totalBeamsDelivered: number;
  totalLengthDelivered: number;

  createdBy: IdRef;
  updatedBy: IdRef;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISizingPipePickup {
  _id: IdRef;
  factoryId: IdRef;
  orderId: IdRef;
  orderNumber: string;
  partyId: IdRef;
  partyName: string;
  pickupDate: Date;
  challanNumber: string;
  tempoNumber: string;
  pipeNumbers: string[];
  numberOfPipes: number;
  remarks?: string;
  createdBy: IdRef;
  updatedBy: IdRef;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISizingDelivery {
  _id: IdRef;
  factoryId: IdRef;
  orderId: IdRef;
  orderNumber: string;
  partyId: IdRef;
  partyName: string;
  deliveryDate: Date;
  deliveryChallanNumber: string;
  tempoNumber: string;
  numberOfBeamsDelivered: number;
  pipeNumbersReturned: string[];
  lengthReceivedMeters: number;
  remarks?: string;
  attachmentUrl?: string;
  attachmentPublicId?: string;
  createdBy: IdRef;
  updatedBy: IdRef;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPipeMovementLedger {
  _id: IdRef;
  factoryId: IdRef;
  pipeNumber: string;
  orderId: IdRef;
  orderNumber: string;
  partyId: IdRef;
  partyName: string;
  movementType: PipeMovementType;
  movementDate: Date;
  challanNumber: string;
  tempoNumber?: string;
  referenceType: PipeMovementReferenceType;
  referenceId: IdRef;
  notes?: string;
  createdBy: IdRef;
  createdAt: Date;
  updatedAt: Date;
}

