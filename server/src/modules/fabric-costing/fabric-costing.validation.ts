import { z } from 'zod';

export const createFabricCostingSchema = z.object({
  fabricId: z.string().trim().min(1, 'Fabric quality is required'),
  warpYarnId: z.string().trim().min(1, 'Warp yarn is required'),
  weftYarnId: z.string().trim().min(1, 'Weft yarn is required'),
  warpDenier: z.number().finite().positive('Warp denier must be greater than 0'),
  weftDenier: z.number().finite().positive('Weft denier must be greater than 0'),
  warpRate: z.number().finite().min(0, 'Warp yarn rate cannot be negative'),
  weftRate: z.number().finite().min(0, 'Weft yarn rate cannot be negative'),
  warpShortagePercent: z
    .number()
    .finite()
    .min(0, 'Warp shortage % cannot be negative')
    .max(500, 'Warp shortage % is too large'),
  weftWastagePercent: z
    .number()
    .finite()
    .min(0, 'Weft wastage % cannot be negative')
    .max(500, 'Weft wastage % is too large'),
  ends: z.number().int('Ends must be a whole number').positive('Ends must be greater than 0'),
  panno: z.number().finite().positive('Panno must be greater than 0'),
  pick: z.number().finite().positive('Pick must be greater than 0'),
  calculationLength: z
    .number()
    .finite()
    .positive('Calculation length must be greater than 0'),
  notes: z.string().trim().max(500).optional(),
});

export type CreateFabricCostingInput = z.infer<typeof createFabricCostingSchema>;

export const listFabricCostingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  fabricId: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

export type ListFabricCostingsQuery = z.infer<typeof listFabricCostingsQuerySchema>;
