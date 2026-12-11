export interface InspectionMachineOption {
  id: string;
  _id: string;
  machineNumber: string;
  name: string;
  status: string;
}

export interface FabricDefectEntry {
  id?: string;
  machineId: string;
  machineNumber: string;
  pipeMeter: number;
  akali: number;
  dhakli: number;
  cheera: number;
  bandpick: number;
  satpick: number;
  niloCut: number;
  remarks?: string | null;
  sortOrder?: number;
}

export interface FabricDefectTotals {
  totalPipes: number;
  totalPipeMeter: number;
  totalAkali: number;
  totalDhakli: number;
  totalCheera: number;
  totalBandpick: number;
  totalSatpick: number;
  totalNiloCut: number;
}

export interface DailyFabricDefectReport {
  id: string;
  _id: string;
  factoryId: string;
  reportDate: string;
  inspectorName?: string | null;
  entries: FabricDefectEntry[];
  totals: FabricDefectTotals;
  createdBy: string;
  createdByName?: string | null;
  updatedBy: string;
  updatedByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DefectEntryPayload {
  machineId: string;
  pipeMeter: number;
  akali: number;
  dhakli: number;
  cheera: number;
  bandpick: number;
  satpick: number;
  niloCut: number;
  remarks?: string;
}

export interface CreateDefectReportPayload {
  reportDate: string;
  inspectorName?: string;
  entries: DefectEntryPayload[];
}

export interface UpdateDefectReportPayload {
  reportDate?: string;
  inspectorName?: string | null;
  entries: DefectEntryPayload[];
}

export interface ListDefectReportsParams {
  page?: number;
  limit?: number;
  reportDate?: string;
  startDate?: string;
  endDate?: string;
  machineNumber?: string;
  inspectorName?: string;
  search?: string;
}

export interface ListDefectReportsResponse {
  reports: DailyFabricDefectReport[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}
