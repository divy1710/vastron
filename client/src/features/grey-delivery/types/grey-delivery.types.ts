import type { TradeParty } from '@/features/sales-purchase/types/sales-purchase.types';

export type DeliveryAddressType = 'SAME_AS_BILL_PARTY' | 'DIFFERENT';
export type SodaPaymentTerms = 'NET' | '2_PERCENT_LESS';
export type SodaDeliveryStatus = 'PENDING' | 'PARTIAL' | 'DELIVERED';

export interface GreySoda {
  _id: string;
  factoryId: string;
  sodaNumber: string;
  sodaDate: string;

  billPartyId: string;
  billPartyName: string;
  billPartyGST: string;
  billPartyAddress: string;

  deliveryToPartyId: string;
  deliveryToPartyName: string;
  deliveryToGST: string;

  deliveryAddressType: DeliveryAddressType;
  deliveryAddress: string;

  rate: number;
  gstPercentage: number;
  challanAmount: number;
  numberOfChallans: number;
  totalChallanAmount: number;
  paymentTerms: SodaPaymentTerms;
  deliveryStatus: SodaDeliveryStatus;
  deliveredChallans: number;
  deliveredAmount: number;

  brokerName: string;
  originalSodaMessage: string;

  createdBy?: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GreySodaFormPayload {
  sodaDate: string;
  billPartyId: string;
  billPartyGST: string;
  deliveryToPartyId: string;
  deliveryToGST: string;
  deliveryAddressType: DeliveryAddressType;
  deliveryAddress: string;
  rate: number;
  gstPercentage: number;
  challanAmount: number;
  numberOfChallans: number;
  paymentTerms: SodaPaymentTerms;
  deliveryStatus?: SodaDeliveryStatus;
  deliveredChallans?: number;
  deliveredAmount?: number;
  brokerName: string;
  originalSodaMessage: string;
}

export type GreyPartyOption = TradeParty;

