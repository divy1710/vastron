export interface TFOParty {
  _id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  address?: string;
  gstNumber?: string;
  notes?: string;
  shortagePercentage?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TFODeliveryItem {
  yarnQuality: string;
  denier: number;
  requiredTpm: number;
  weightKg: number;
}

export type TFODeliveryStatus = 'OPEN' | 'PARTIALLY_RECEIVED' | 'CLOSED';

export interface TFODelivery {
  _id: string;
  deliveryNumber: string;
  partyId: TFOParty | any;
  deliveryDate: string;
  items: TFODeliveryItem[];
  totalWeightKg: number;
  emptyRollsGiven: number;
  shortagePercentage?: number;
  allowableShortageKg?: number;
  vehicleNumber?: string;
  challanNumber?: string;
  attachmentUrl?: string;
  remarks?: string;
  status: TFODeliveryStatus;
  receivedWeightKg: number;
  receivedRolls: number;
  pendingWeightKg?: number;
  pendingWithoutShortageKg?: number;
  pendingWithShortageKg?: number;
  receipts?: TFOReceipt[];
  createdAt: string;
  updatedAt: string;
}

export interface TFOReceiptItem {
  yarnQuality: string;
  denier: number;
  requiredTpm: number;
  actualTpm?: number;
  finishedRolls: number;
  weightKg: number;
}

export interface TFOReceipt {
  _id: string;
  receiptNumber: string;
  deliveryId: TFODelivery | any;
  partyId: TFOParty | any;
  receiptDate: string;
  items: TFOReceiptItem[];
  totalWeightKg: number;
  finishedRolls: number;
  emptyRollsReturned: number;
  attachmentUrl?: string;
  remarks?: string;
  idempotencyKey?: string;
  overrideOverDelivery: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TFOEmptyRollType =
  | 'CONSUMPTION'
  | 'RETURN'
  | 'ADJUSTMENT'
  | 'GIVEN'
  | 'RETURNED';

export type TFORollSubType = 'FILLED' | 'EMPTY';

export interface TFOEmptyRollTransaction {
  _id: string;
  transactionNumber: string;
  partyId: TFOParty | any;
  deliveryId?: any;
  receiptId?: any;
  date: string;
  transactionType: TFOEmptyRollType;
  subType?: TFORollSubType;
  quantity: number;
  machineNumber?: string;
  reason?: string;
  remarks?: string;
  createdAt: string;
}

export interface TFORollBalance {
  totalRollsReceived?: number;
  totalRollsReturned?: number;
  totalAdjustments?: number;
  pendingRolls?: number;
  filledRollsReceived: number;
  filledRollsConsumed: number;
  filledRollsRemaining: number;
  emptyRollsGenerated: number;
  emptyRollsReturned: number;
  filledAdjustments: number;
  emptyAdjustments: number;
  emptyRollsPendingReturn: number;
}

export interface TFOPartyBalanceSummary {
  partyId: string;
  partyName: string;
  phone: string;
  shortagePercentage?: number;
  allowableShortageKg?: number;
  deliveredWeightKg: number;
  receivedWeightKg: number;
  pendingWithoutShortageKg?: number;
  pendingWithShortageKg?: number;
  pendingWeightKg: number;
  finishedRolls: number;
  filledRollsReceived?: number;
  filledRollsConsumed?: number;
  filledRollsRemaining?: number;
  emptyRollsGenerated?: number;
  emptyRollsReturned?: number;
  emptyRollsPendingReturn?: number;
  filledAdjustments?: number;
  emptyAdjustments?: number;
  rollsGiven: number;
  rollsReturned: number;
  pendingRolls: number;
  openDeliveries: number;
}

export interface TFODashboardStats {
  totalDeliveriesCount: number;
  totalReceiptsCount: number;
  activePartiesCount: number;
  totalDeliveredWeightKg: number;
  totalReceivedWeightKg: number;
  outstandingYarnWeightKg: number;
  outstandingWithShortageKg?: number;
  totalAllowableShortageKg?: number;
  totalFinishedRolls: number;
  totalRollsReceived?: number;
  pendingRolls?: number;
  totalAdjustments?: number;
  filledRollsReceived?: number;
  filledRollsConsumed?: number;
  filledRollsRemaining?: number;
  emptyRollsGenerated?: number;
  emptyRollsReturned?: number;
  emptyRollsPendingReturn?: number;
  totalRollsGiven: number;
  totalRollsReturned: number;
  outstandingEmptyRolls: number;
  deliveryStatusCounts: {
    open: number;
    partiallyReceived: number;
    closed: number;
  };
  partyBalances: TFOPartyBalanceSummary[];
  recentDeliveries: any[];
  recentReceipts: any[];
}

export interface TFOTpmQualityBreakdown {
  yarnQuality: string;
  denier: number;
  weightKg: number;
  rolls: number;
}

export interface TFOTpmReceivedSummary {
  tpm: number;
  receivedWeightKg: number;
  finishedRolls: number;
  percentage: number;
  qualities: TFOTpmQualityBreakdown[];
}

export interface TFOStockBalances {
  deliveryWise: Array<{
    _id: string;
    deliveryNumber: string;
    deliveryDate: string;
    partyId: string;
    partyName: string;
    items: TFODeliveryItem[];
    totalWeightKg: number;
    receivedWeightKg: number;
    shortagePercentage?: number;
    allowableShortageKg?: number;
    pendingWithoutShortageKg?: number;
    pendingWithShortageKg?: number;
    pendingWeightKg: number;
    receivedRolls: number;
    emptyRollsGiven: number;
    status: TFODeliveryStatus;
  }>;
  qualityWise: Array<{
    yarnQuality: string;
    denier: number;
    requiredTpm: number;
    deliveredWeightKg: number;
    receivedWeightKg: number;
    allowableShortageKg?: number;
    pendingWithoutShortageKg?: number;
    pendingWithShortageKg?: number;
    pendingWeightKg: number;
    finishedRolls: number;
  }>;
  tpmWiseReceived?: TFOTpmReceivedSummary[];
}

export interface OverDeliveryWarningDetails {
  pendingWeightKg: number;
  deliveredWeightKg: number;
  alreadyReceivedWeightKg: number;
  requestedReceivedKg: number;
  requiresOverride: boolean;
}

