import { z } from 'zod';

// ─── TFO Party Schemas ────────────────────────────────────────────────────────
export const createTFOPartySchema = z.object({
  name: z.string().trim().min(2, 'Party name must be at least 2 characters').max(100),
  contactPerson: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  gstNumber: z.string().trim().max(20).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  shortagePercentage: z.coerce.number().min(0, 'Shortage % cannot be negative').max(100, 'Shortage % cannot exceed 100').optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const updateTFOPartySchema = createTFOPartySchema.partial();

// ─── TFO Delivery Item Schema ─────────────────────────────────────────────────
export const tfoDeliveryItemSchema = z.object({
  yarnQuality: z.string().trim().min(1, 'Yarn quality is required'),
  denier: z.number().positive('Denier must be greater than 0'),
  requiredTpm: z.number().min(0, 'TPM must be 0 or greater'),
  weightKg: z.number().positive('Weight must be greater than 0'),
});

export const createTFODeliverySchema = z.object({
  partyId: z.string().min(1, 'Party ID is required'),
  deliveryDate: z.string().min(1, 'Delivery date is required'),
  items: z.array(tfoDeliveryItemSchema).min(1, 'At least one yarn item is required'),
  emptyRollsGiven: z.number().int().min(0, 'Empty rolls given cannot be negative').default(0),
  shortagePercentage: z.coerce.number().min(0, 'Shortage % cannot be negative').max(100, 'Shortage % cannot exceed 100').optional(),
  vehicleNumber: z.string().trim().max(50).optional().default(''),
  challanNumber: z.string().trim().max(50).optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
  attachmentUrl: z.string().trim().optional().default(''),
});

export const updateTFODeliverySchema = z.object({
  partyId: z.string().optional(),
  deliveryDate: z.string().optional(),
  items: z.array(tfoDeliveryItemSchema).min(1).optional(),
  emptyRollsGiven: z.number().int().min(0).optional(),
  shortagePercentage: z.coerce.number().min(0, 'Shortage % cannot be negative').max(100, 'Shortage % cannot exceed 100').optional(),
  vehicleNumber: z.string().trim().max(50).optional(),
  challanNumber: z.string().trim().max(50).optional(),
  remarks: z.string().trim().max(500).optional(),
  attachmentUrl: z.string().trim().optional(),
  reason: z.string().trim().min(3).optional().default('Delivery details updated'),
});

// ─── TFO Receipt Item Schema ──────────────────────────────────────────────────
export const tfoReceiptItemSchema = z.object({
  yarnQuality: z.string().trim().min(1, 'Yarn quality is required'),
  denier: z.number().positive('Denier must be greater than 0'),
  requiredTpm: z.number().min(0, 'TPM must be 0 or greater'),
  actualTpm: z.number().min(0).optional(),
  finishedRolls: z.number().int().min(0, 'Finished rolls cannot be negative'),
  weightKg: z.number().positive('Received weight must be greater than 0'),
});

export const createTFOReceiptSchema = z.object({
  deliveryId: z.string().min(1, 'Delivery reference ID is required'),
  partyId: z.string().min(1, 'Party ID is required'),
  receiptDate: z.string().min(1, 'Receipt date is required'),
  items: z.array(tfoReceiptItemSchema).min(1, 'At least one receipt item is required'),
  emptyRollsReturned: z.number().int().min(0, 'Empty rolls returned cannot be negative').default(0),
  remarks: z.string().trim().max(500).optional().default(''),
  attachmentUrl: z.string().trim().optional().default(''),
  idempotencyKey: z.string().trim().optional(),
  overrideOverDelivery: z.boolean().optional().default(false),
  shortagePercentage: z.number().min(0).max(100).optional(),
  adjustment: z
    .object({
      secondaryDeliveryId: z.string().min(1, 'Secondary delivery reference ID is required'),
      primaryWeightKg: z.number().positive('Primary delivery weight must be positive'),
      secondaryWeightKg: z.number().positive('Secondary delivery weight must be positive'),
      primaryRolls: z.number().int().min(0).optional(),
      secondaryRolls: z.number().int().min(0).optional(),
    })
    .optional(),
});

export const updateTFOReceiptSchema = z.object({
  receiptDate: z.string().optional(),
  items: z.array(tfoReceiptItemSchema).min(1).optional(),
  emptyRollsReturned: z.number().int().min(0).optional(),
  remarks: z.string().trim().max(500).optional(),
  attachmentUrl: z.string().trim().optional(),
  reason: z.string().trim().optional().default('Receipt details updated'),
  overrideOverDelivery: z.boolean().optional().default(false),
});

// ─── Roll Management Schemas ────────────────────────────────────────────────
export const consumeFilledRollsSchema = z.object({
  partyId: z.string().min(1, 'TFO Party is required'),
  date: z.string().min(1, 'Consumption date is required'),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .positive('Quantity must be greater than 0'),
  machineNumber: z.string().trim().max(100).optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
});

export const returnEmptyRollsSchema = z.object({
  partyId: z.string().min(1, 'TFO Party is required'),
  date: z.string().min(1, 'Return date is required'),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .positive('Quantity must be greater than 0'),
  deliveryId: z.string().optional(),
  receiptId: z.string().optional(),
  remarks: z.string().trim().max(500).optional().default(''),
});

export const adjustRollsSchema = z.object({
  partyId: z.string().min(1, 'TFO Party is required'),
  date: z.string().min(1, 'Adjustment date is required'),
  rollType: z.enum(['FILLED', 'EMPTY']),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .positive('Quantity must be greater than 0'),
  reason: z
    .string()
    .trim()
    .min(3, 'A reason for roll adjustment is required (e.g. damaged during weaving, lost)'),
  remarks: z.string().trim().max(500).optional().default(''),
});

// ─── Roll Standalone Transaction Schema (Backwards Compatible) ────────────────
export const createTFOEmptyRollSchema = z.object({
  partyId: z.string().min(1, 'Party ID is required'),
  date: z.string().min(1, 'Transaction date is required'),
  transactionType: z.enum(['CONSUMPTION', 'RETURN', 'ADJUSTMENT', 'GIVEN', 'RETURNED']),
  subType: z.enum(['FILLED', 'EMPTY']).optional(),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .refine((val) => val !== 0, 'Quantity cannot be zero'),
  machineNumber: z.string().trim().max(100).optional(),
  reason: z.string().trim().optional(),
  deliveryId: z.string().optional(),
  receiptId: z.string().optional(),
  remarks: z.string().trim().max(500).optional().default(''),
});

// ─── Deletion / Correction Reason Schema ──────────────────────────────────────
export const transactionCorrectionSchema = z.object({
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters'),
});

// ─── Delivery Stock Adjustment Schema ─────────────────────────────────────────
export const adjustDeliveryStockSchema = z
  .object({
    deliveryId: z.string().min(1, 'Delivery ID is required'),
    itemIndex: z.number().int().min(0, 'Valid item index is required').default(0),
    adjustmentType: z.enum(['DEDUCT', 'ADD']).default('DEDUCT'),
    weightKg: z.number().positive('Adjustment weight must be greater than 0'),
    reasonCategory: z.string().trim().min(1, 'Reason selection is required'),
    reasonDetails: z.string().trim().max(500).optional().default(''),
    remarks: z.string().trim().max(500).optional().default(''),
  })
  .refine(
    (data) => data.reasonCategory !== 'Other' || data.reasonDetails.trim().length >= 3,
    {
      message: 'Please enter a manual reason (at least 3 characters) when selecting Other',
      path: ['reasonDetails'],
    },
  );

// ─── Query Schema ─────────────────────────────────────────────────────────────
export const tfoQuerySchema = z.object({
  partyId: z.string().optional(),
  deliveryId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(['OPEN', 'PARTIALLY_RECEIVED', 'CLOSED', 'ALL']).optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(500).optional().default(50),
});

