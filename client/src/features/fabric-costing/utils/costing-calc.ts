export interface CostingCalcInput {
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
}

export interface CostingCalcOutput {
  warpKg: number;
  weftKg: number;
  warpCost: number;
  weftCost: number;
  totalYarnKg: number;
  totalYarnCost: number;
  costPerMeter: number;
  warpMultiplier: number;
  weftMultiplier: number;
}

export function calculateFabricCosting(input: CostingCalcInput): CostingCalcOutput {
  const warpMultiplier = 100 + Math.max(0, input.warpShortagePercent);
  const weftMultiplier = 100 + Math.max(0, input.weftWastagePercent);

  const validWarp =
    input.warpDenier > 0 && input.ends > 0 && input.calculationLength > 0;
  const validWeft =
    input.weftDenier > 0 &&
    input.panno > 0 &&
    input.pick > 0 &&
    input.calculationLength > 0;

  const rawWarpKg = validWarp
    ? (input.warpDenier * input.ends * (warpMultiplier / 100) * input.calculationLength) /
      9_000_000
    : 0;
  const rawWeftKg = validWeft
    ? (input.weftDenier *
        input.panno *
        input.pick *
        (weftMultiplier / 100) *
        input.calculationLength) /
      9_000_000
    : 0;

  const warpKg = Math.round(rawWarpKg * 10000) / 10000;
  const weftKg = Math.round(rawWeftKg * 10000) / 10000;
  const warpCost = Math.round(warpKg * Math.max(0, input.warpRate) * 100) / 100;
  const weftCost = Math.round(weftKg * Math.max(0, input.weftRate) * 100) / 100;
  const totalYarnKg = Math.round((warpKg + weftKg) * 10000) / 10000;
  const totalYarnCost = Math.round((warpCost + weftCost) * 100) / 100;
  const costPerMeter =
    input.calculationLength > 0
      ? Math.round((totalYarnCost / input.calculationLength) * 10000) / 10000
      : 0;

  return {
    warpKg,
    weftKg,
    warpCost,
    weftCost,
    totalYarnKg,
    totalYarnCost,
    costPerMeter,
    warpMultiplier,
    weftMultiplier,
  };
}
