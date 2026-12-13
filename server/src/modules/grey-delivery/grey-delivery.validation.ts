import { z } from 'zod';

const greySodaBaseSchema = z.object({
  sodaDate: z.string().min(1, 'Soda date is required'),
  billPartyId: z.string().min(1, 'Bill party is required'),
  billPartyGST: z.string().trim().max(20, 'GST number cannot exceed 20 characters').optional().default(''),
  deliveryToPartyId: z.string().min(1, 'Delivery To party is required'),
  deliveryToGST: z.string().trim().max(20, 'GST number cannot exceed 20 characters').optional().default(''),
  deliveryAddressType: z.enum(['SAME_AS_BILL_PARTY', 'DIFFERENT']).default('SAME_AS_BILL_PARTY'),
  deliveryAddress: z.string().trim().max(500, 'Delivery address cannot exceed 500 characters').optional().default(''),
  rate: z.coerce.number().min(0, 'Rate cannot be negative'),
  gstPercentage: z.coerce.number().min(0, 'GST percentage cannot be negative').max(100, 'GST cannot exceed 100%'),
  challanAmount: z.coerce.number().min(0, 'Challan amount cannot be negative'),
  numberOfChallans: z.coerce
    .number()
    .int('Number of challans must be a whole number')
    .min(1, 'Number of challans must be at least 1'),
  paymentTerms: z.enum(['NET', '2_PERCENT_LESS']).default('NET'),
  deliveryStatus: z.enum(['PENDING', 'PARTIAL', 'DELIVERED']).optional().default('PENDING'),
  deliveredChallans: z.coerce
    .number()
    .int('Delivered challans must be a whole number')
    .min(0, 'Delivered challans cannot be negative')
    .optional(),
  deliveredAmount: z.coerce
    .number()
    .min(0, 'Delivered meters cannot be negative')
    .optional(),
  brokerName: z.string().trim().max(150, 'Broker name cannot exceed 150 characters').optional().default(''),
  // Intentionally NOT trimmed to preserve exact WhatsApp message formatting
  originalSodaMessage: z.string().max(15000, 'Original message is too long').optional().default(''),
});

function validateGreySodaDelivery(
  data: z.infer<typeof greySodaBaseSchema>,
  ctx: z.RefinementCtx,
) {
  if (data.deliveryAddressType === 'DIFFERENT' && data.deliveryAddress.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Delivery address is required when choosing a different delivery address',
      path: ['deliveryAddress'],
    });
  }

  if (data.deliveryStatus === 'PARTIAL') {
    const totalAmount = Math.round(data.challanAmount * data.numberOfChallans * 100) / 100;
    const delChallans = data.deliveredChallans ?? 0;
    const delAmount =
      data.deliveredAmount !== undefined
        ? Math.round(data.deliveredAmount * 100) / 100
        : Math.round(delChallans * data.challanAmount * 100) / 100;

    if (delChallans > data.numberOfChallans) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Delivered challans cannot exceed total number of challans',
        path: ['deliveredChallans'],
      });
    }
    if (delAmount > totalAmount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Delivered meters cannot exceed total meters',
        path: ['deliveredAmount'],
      });
    }
    if (delChallans <= 0 && delAmount <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter delivered challans or meters for partial delivery',
        path: ['deliveredChallans'],
      });
    }
  }
}

export const createGreySodaSchema = greySodaBaseSchema.superRefine(validateGreySodaDelivery);

export const updateGreySodaSchema = greySodaBaseSchema.superRefine(validateGreySodaDelivery);

export type CreateGreySodaInput = z.infer<typeof createGreySodaSchema>;
export type UpdateGreySodaInput = z.infer<typeof updateGreySodaSchema>;

export const updateGreySodaStatusSchema = z.object({
  deliveryStatus: z.enum(['PENDING', 'PARTIAL', 'DELIVERED']),
  deliveredChallans: z.coerce
    .number()
    .int('Delivered challans must be a whole number')
    .min(0, 'Delivered challans cannot be negative')
    .optional(),
  deliveredAmount: z.coerce
    .number()
    .min(0, 'Delivered meters cannot be negative')
    .optional(),
});

export const createGreyPartySchema = z.object({
  name: z.string().trim().min(2, 'Party name must be at least 2 characters').max(150),
  partyType: z.enum(['SUPPLIER', 'CUSTOMER', 'BOTH']).optional().default('CUSTOMER'),
  gstin: z.string().trim().max(20, 'GSTIN cannot exceed 20 characters').optional().default(''),
  phone: z.string().trim().max(25, 'Phone cannot exceed 25 characters').optional().default(''),
  address: z.string().trim().max(300, 'Address cannot exceed 300 characters').optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default('Gujarat'),
  pincode: z.string().trim().max(15).optional().default(''),
});

export type CreateGreyPartyInput = z.infer<typeof createGreyPartySchema>;

