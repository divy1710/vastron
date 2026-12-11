import { z } from 'zod';

const ID_REGEX = /^[a-zA-Z0-9_-]{20,36}$/;

export const defectEntrySchema = z.object({
  machineId: z
    .string({ required_error: 'Machine is required' })
    .trim()
    .regex(ID_REGEX, 'Invalid machine ID'),
  pipeMeter: z
    .number({ required_error: 'Pipe meter is required' })
    .gt(0, 'Pipe meter must be greater than zero')
    .max(1000000, 'Pipe meter is too large'),
  akali: z
    .number()
    .int('Akali must be a whole number')
    .min(0, 'Akali cannot be negative')
    .optional()
    .default(0),
  dhakli: z
    .number()
    .int('Dhakli must be a whole number')
    .min(0, 'Dhakli cannot be negative')
    .optional()
    .default(0),
  cheera: z
    .number()
    .min(0, 'Cheera cannot be negative')
    .optional()
    .default(0),
  bandpick: z
    .number()
    .int('Bandpick must be a whole number')
    .min(0, 'Bandpick cannot be negative')
    .optional()
    .default(0),
  satpick: z
    .number()
    .int('Satpick must be a whole number')
    .min(0, 'Satpick cannot be negative')
    .optional()
    .default(0),
  niloCut: z
    .number()
    .min(0, 'Nilo Cut cannot be negative')
    .optional()
    .default(0),
  remarks: z.string().trim().max(500, 'Remarks cannot exceed 500 characters').optional().nullable(),
});

export const createDefectReportSchema = z.object({
  reportDate: z
    .string({ required_error: 'Report date is required' })
    .trim()
    .refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid report date format' }),
  inspectorName: z
    .string()
    .trim()
    .max(120, 'Inspector name cannot exceed 120 characters')
    .optional()
    .nullable(),
  entries: z
    .array(defectEntrySchema)
    .min(1, 'At least one pipe inspection entry is required')
    .max(500, 'Too many entries in a single daily report'),
});

export const updateDefectReportSchema = z.object({
  reportDate: z
    .string()
    .trim()
    .refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid report date format' })
    .optional(),
  inspectorName: z
    .string()
    .trim()
    .max(120, 'Inspector name cannot exceed 120 characters')
    .optional()
    .nullable(),
  entries: z
    .array(defectEntrySchema)
    .min(1, 'At least one pipe inspection entry is required')
    .max(500, 'Too many entries in a single daily report'),
});

export const listDefectReportsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  reportDate: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  machineNumber: z.string().trim().optional(),
  inspectorName: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

export type DefectEntryInput = z.infer<typeof defectEntrySchema>;
export type CreateDefectReportInput = z.infer<typeof createDefectReportSchema>;
export type UpdateDefectReportInput = z.infer<typeof updateDefectReportSchema>;
export type ListDefectReportsQuery = z.infer<typeof listDefectReportsQuerySchema>;
