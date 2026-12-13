import {
  GreySoda as PrismaGreySoda,
  DeliveryAddressType,
  SodaPaymentTerms,
  SodaDeliveryStatus,
} from '@prisma/client';
import { toNum } from '../../utils/decimal';

export { DeliveryAddressType, SodaDeliveryStatus };
export type ApiSodaPaymentTerms = 'NET' | '2_PERCENT_LESS';

export function toPrismaPaymentTerms(terms: ApiSodaPaymentTerms): SodaPaymentTerms {
  return terms === '2_PERCENT_LESS' ? SodaPaymentTerms.TWO_PERCENT_LESS : SodaPaymentTerms.NET;
}

export function fromPrismaPaymentTerms(terms: SodaPaymentTerms): ApiSodaPaymentTerms {
  return terms === SodaPaymentTerms.TWO_PERCENT_LESS ? '2_PERCENT_LESS' : 'NET';
}

export function toGreySodaDTO(s: PrismaGreySoda) {
  const totalChallanAmount = toNum(s.totalChallanAmount);
  const rawDeliveredChallans = s.deliveredChallans ?? 0;
  const rawDeliveredAmount = toNum(s.deliveredAmount);

  // Backwards-compatible fallback for legacy DELIVERED rows before partial delivery fields existed
  const deliveredChallans =
    s.deliveryStatus === SodaDeliveryStatus.DELIVERED &&
    rawDeliveredChallans === 0 &&
    rawDeliveredAmount === 0
      ? s.numberOfChallans
      : rawDeliveredChallans;

  const deliveredAmount =
    s.deliveryStatus === SodaDeliveryStatus.DELIVERED &&
    rawDeliveredChallans === 0 &&
    rawDeliveredAmount === 0
      ? totalChallanAmount
      : rawDeliveredAmount;

  return {
    id: s.id,
    _id: s.id,
    factoryId: s.factoryId,
    sodaNumber: s.sodaNumber,
    sodaDate: s.sodaDate,
    billPartyId: s.billPartyId,
    billPartyName: s.billPartyName,
    billPartyGST: s.billPartyGST,
    billPartyAddress: s.billPartyAddress,
    deliveryToPartyId: s.deliveryToPartyId,
    deliveryToPartyName: s.deliveryToPartyName,
    deliveryToGST: s.deliveryToGST,
    deliveryAddressType: s.deliveryAddressType,
    deliveryAddress: s.deliveryAddress,
    rate: toNum(s.rate),
    gstPercentage: toNum(s.gstPercentage),
    challanAmount: toNum(s.challanAmount),
    numberOfChallans: s.numberOfChallans,
    totalChallanAmount,
    paymentTerms: fromPrismaPaymentTerms(s.paymentTerms),
    deliveryStatus: s.deliveryStatus,
    deliveredChallans,
    deliveredAmount,
    brokerName: s.brokerName,
    originalSodaMessage: s.originalSodaMessage,
    createdBy: s.createdBy ?? undefined,
    createdByName: s.createdByName,
    updatedBy: s.updatedBy ?? undefined,
    updatedByName: s.updatedByName,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}
