import { z } from 'zod';

export const createSizingPartySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(120),
  gstNumber: z.string().trim().max(20).optional().or(z.literal('')),
  contactPerson: z.string().trim().max(100).optional().or(z.literal('')),
  mobileNumber: z.string().trim().max(20).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const updateSizingPartySchema = createSizingPartySchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createSizingOrderSchema = z.object({
  partyId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid Sizing Party ID'),
  orderDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid order date format',
  }).optional(),
  gstNumber: z.string().trim().max(20).optional().or(z.literal('')),
  itemName: z.string().trim().min(1, 'Item name is required').max(150),
  pipeSize: z.string().trim().min(1, 'Pipe size is required').max(50),
  ends: z.number().int().min(1, 'Ends must be at least 1'),
  width: z.string().trim().min(1, 'Width is required').max(50),
  numberOfBeams: z.number().int().min(1, 'Number of beams must be at least 1'),
  lengthMeters: z.number().min(1, 'Length in meters must be at least 1'),
  rate: z.number().min(0, 'Rate cannot be negative'),
  remarks: z.string().trim().max(500).optional().or(z.literal('')),
  originalMessage: z.string().optional().or(z.literal('')),
});

export const updateSizingOrderSchema = createSizingOrderSchema.partial();

export const createSizingPipePickupSchema = z.object({
  orderId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid Sizing Order ID'),
  pickupDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid pickup date format',
  }),
  challanNumber: z.string().trim().min(1, 'Challan number is required').max(100),
  tempoNumber: z.string().trim().min(1, 'Tempo number is required').max(50),
  pipeNumbers: z
    .array(z.string().trim().min(1, 'Pipe number cannot be empty'))
    .min(1, 'At least one pipe number must be entered'),
  remarks: z.string().trim().max(500).optional().or(z.literal('')),
  allowOverIssue: z.boolean().optional().default(false),
});

export const updateSizingPipePickupSchema = createSizingPipePickupSchema
  .omit({ orderId: true })
  .partial();

export const createSizingDeliverySchema = z.object({
  orderId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid Sizing Order ID'),
  deliveryDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid delivery date format',
  }),
  deliveryChallanNumber: z.string().trim().min(1, 'Delivery challan number is required').max(100),
  tempoNumber: z.string().trim().min(1, 'Tempo number is required').max(50),
  numberOfBeamsDelivered: z.number().int().min(0, 'Delivered beams cannot be negative').optional().default(0),
  pipeNumbersReturned: z.array(z.string().trim().min(1)).optional().default([]),
  lengthReceivedMeters: z.number().min(0, 'Received length cannot be negative').optional().default(0),
  remarks: z.string().trim().max(500).optional().or(z.literal('')),
  allowOverDelivery: z.boolean().optional().default(false),
});

export const updateSizingDeliverySchema = createSizingDeliverySchema
  .omit({ orderId: true })
  .partial();

export const adjustPipeMovementSchema = z.object({
  pipeNumber: z.string().trim().min(1, 'Pipe number is required'),
  orderId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid Sizing Order ID'),
  action: z.enum(['MARK_RETURNED', 'MANUAL_RELEASE']),
  notes: z.string().trim().min(2, 'Notes explaining the adjustment are required').max(500),
});

