import { z } from 'zod';
import { MachineStatus, LoomType } from './machine.model';
import { BeamStatus } from '../beam/beam.model';
import { isValidId } from '../../utils/decimal';

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => isValidId(val), {
    message: 'Invalid ID format',
  });

// ─── Create Machine Schema ───────────────────────────────────────────────────
export const createMachineSchema = z.object({
  machineNumber: z
    .string({ required_error: 'Machine number is required' })
    .trim()
    .min(1, 'Machine number cannot be empty')
    .max(50, 'Machine number cannot exceed 50 characters'),
  name: z
    .string({ required_error: 'Machine name is required' })
    .trim()
    .min(1, 'Machine name cannot be empty')
    .max(100, 'Machine name cannot exceed 100 characters'),
  fabricId: objectIdSchema,
  loomType: z
    .nativeEnum(LoomType, {
      errorMap: () => ({ message: 'Loom type must be AIRJET, WATERJET, or OTHER' }),
    })
    .optional()
    .default(LoomType.WATERJET),
  rpm: z
    .number({ required_error: 'RPM is required' })
    .positive('RPM must be greater than zero')
    .max(5000, 'RPM cannot exceed 5000'),
  ppi: z
    .number({ required_error: 'PPI is required' })
    .positive('PPI must be greater than zero')
    .max(500, 'PPI cannot exceed 500'),
  status: z
    .nativeEnum(MachineStatus, {
      errorMap: () => ({ message: 'Status must be RUNNING, STOPPED, or MAINTENANCE' }),
    })
    .optional()
    .default(MachineStatus.STOPPED),
  notes: z
    .string()
    .trim()
    .max(1000, 'Notes cannot exceed 1000 characters')
    .optional(),
});

export type CreateMachineInput = z.infer<typeof createMachineSchema>;

// ─── Update Machine Schema ───────────────────────────────────────────────────
export const updateMachineSchema = z
  .object({
    machineNumber: z
      .string()
      .trim()
      .min(1, 'Machine number cannot be empty')
      .max(50, 'Machine number cannot exceed 50 characters')
      .optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Machine name cannot be empty')
      .max(100, 'Machine name cannot exceed 100 characters')
      .optional(),
    fabricId: objectIdSchema.optional(),
    loomType: z.nativeEnum(LoomType).optional(),
    rpm: z
      .number()
      .positive('RPM must be greater than zero')
      .max(5000, 'RPM cannot exceed 5000')
      .optional(),
    ppi: z
      .number()
      .positive('PPI must be greater than zero')
      .max(500, 'PPI cannot exceed 500')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional(),
    loadedAt: z.string().optional(),
  })
  .strict();

export type UpdateMachineInput = z.infer<typeof updateMachineSchema>;

// ─── Update Machine Status Schema ────────────────────────────────────────────
export const updateMachineStatusSchema = z
  .object({
    status: z.nativeEnum(MachineStatus, {
      errorMap: () => ({ message: 'Status must be RUNNING, STOPPED, or MAINTENANCE' }),
    }),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional(),
    loadedAt: z.string().optional(),
  })
  .strict();

export type UpdateMachineStatusInput = z.infer<typeof updateMachineStatusSchema>;

// ─── Batch Update Machine Schema ─────────────────────────────────────────────
export const batchUpdateMachineSchema = z
  .object({
    machineIds: z
      .array(objectIdSchema, { required_error: 'machineIds array is required' })
      .min(1, 'At least one machine must be selected'),
    updates: z
      .object({
        fabricId: objectIdSchema.optional(),
        rpm: z
          .number()
          .positive('RPM must be greater than zero')
          .max(5000, 'RPM cannot exceed 5000')
          .optional(),
        ppi: z
          .number()
          .positive('PPI must be greater than zero')
          .max(500, 'PPI cannot exceed 500')
          .optional(),
        status: z
          .nativeEnum(MachineStatus, {
            errorMap: () => ({ message: 'Status must be RUNNING, STOPPED, or MAINTENANCE' }),
          })
          .optional(),
        notes: z
          .string()
          .trim()
          .max(1000, 'Notes cannot exceed 1000 characters')
          .optional(),
      })
      .refine(
        (data) =>
          data.fabricId !== undefined ||
          data.rpm !== undefined ||
          data.ppi !== undefined ||
          data.status !== undefined ||
          data.notes !== undefined,
        {
          message: 'At least one field to update must be provided in updates',
        },
      ),
  })
  .strict();

export type BatchUpdateMachineInput = z.infer<typeof batchUpdateMachineSchema>;

// ─── Load Beam onto Machine Schema ───────────────────────────────────────────
export const machineLoadBeamSchema = z
  .object({
    beamId: objectIdSchema,
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional(),
    loadedAt: z.string().optional(),
  })
  .strict();

export type MachineLoadBeamInput = z.infer<typeof machineLoadBeamSchema>;

// ─── Unload Beam from Machine Schema ─────────────────────────────────────────
export const machineUnloadBeamSchema = z
  .object({
    endingMeters: z
      .number()
      .min(0, 'Ending meters cannot be negative')
      .optional(),
    outcomeStatus: z
      .nativeEnum(BeamStatus, {
        errorMap: () => ({
          message: 'Outcome status must be IN_GODOWN, FINISHED, or SHORTAGE',
        }),
      })
      .refine((val) => val !== BeamStatus.LOADED, {
        message: 'Outcome status cannot be LOADED when unloading a beam',
      })
      .optional()
      .default(BeamStatus.IN_GODOWN),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional(),
    unloadedAt: z.string().optional(),
  })
  .strict();

export type MachineUnloadBeamInput = z.infer<typeof machineUnloadBeamSchema>;

// ─── Query Schema ────────────────────────────────────────────────────────────
export const machineQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(500).default(10),
  search: z.string().trim().optional(),
  status: z.nativeEnum(MachineStatus).optional(),
  loomType: z.nativeEnum(LoomType).optional(),
  fabricId: objectIdSchema.optional(),
  isActive: z
    .union([z.enum(['true', 'false', 'all']), z.boolean()])
    .optional(),
  sortBy: z
    .enum(['machineNumber', 'name', 'rpm', 'ppi', 'status', 'createdAt', 'updatedAt'])
    .default('machineNumber'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type MachineQueryParams = z.infer<typeof machineQuerySchema>;

// ─── Bulk Create Machine Schema ──────────────────────────────────────────────
export const bulkCreateMachineSchema = z.object({
  startingMachineNumber: z
    .string({ required_error: 'Starting machine number is required' })
    .trim()
    .min(1, 'Starting machine number cannot be empty')
    .max(50, 'Machine number cannot exceed 50 characters'),
  count: z
    .number({ required_error: 'Machine count is required' })
    .int('Count must be a whole number')
    .min(1, 'Must create at least 1 machine')
    .max(200, 'Cannot create more than 200 machines at once'),
  namePrefix: z.string().trim().max(80).optional(),
  fabricId: objectIdSchema,
  loomType: z
    .nativeEnum(LoomType, {
      errorMap: () => ({ message: 'Loom type must be AIRJET, WATERJET, or OTHER' }),
    })
    .optional()
    .default(LoomType.WATERJET),
  rpm: z
    .number({ required_error: 'RPM is required' })
    .int('RPM must be an integer')
    .min(1, 'RPM must be at least 1')
    .max(3000, 'RPM cannot exceed 3000'),
  ppi: z
    .number({ required_error: 'PPI is required' })
    .min(1, 'PPI must be at least 1')
    .max(1000, 'PPI cannot exceed 1000'),
  status: z
    .nativeEnum(MachineStatus, {
      errorMap: () => ({ message: 'Status must be RUNNING, STOPPED, or MAINTENANCE' }),
    })
    .optional()
    .default(MachineStatus.STOPPED),
  notes: z.string().trim().max(500).optional(),
});

export type BulkCreateMachineInput = z.infer<typeof bulkCreateMachineSchema>;
