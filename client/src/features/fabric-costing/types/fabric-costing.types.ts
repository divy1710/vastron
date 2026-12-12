export interface FabricCostingRecord {
  id: string;
  factoryId: string;
  fabricId: string;
  fabricNameSnapshot: string;
  fabricCodeSnapshot: string;
  warpYarnId: string;
  warpYarnNameSnapshot: string;
  weftYarnId: string;
  weftYarnNameSnapshot: string;
  warpDenier: number;
  weftDenier: number;
  warpRate: number;
  weftRate: number;
  warpShortagePercent: number;
  weftWastagePercent: number;
  ends: number;
  panno: number;
  pick: number;
  calculationLength: number;
  warpKg: number;
  weftKg: number;
  warpCost: number;
  weftCost: number;
  totalYarnKg: number;
  totalYarnCost: number;
  costPerMeter: number;
  notes: string | null;
  createdBy: string;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFabricCostingPayload {
  fabricId: string;
  warpYarnId: string;
  weftYarnId: string;
  warpDenier: number;
  weftDenier: number;
  warpRate: number;
  weftRate: number;
  warpShortagePercent: number;
  weftWastagePercent: number;
  ends: number;
  panno: number;
  pick: number;
  calculationLength: number;
  notes?: string;
}

export interface ListFabricCostingsResponse {
  costings: FabricCostingRecord[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}
