export type CoatingId = 'black' | 'white';

export interface CoatingSpec {
  id: CoatingId;
  label: 'Black paint' | 'White paint';
  emissivity: number;
  absorptivity: number;
  summary: string;
}

export const COATINGS: Record<CoatingId, CoatingSpec> = {
  black: {
    id: 'black',
    label: 'Black paint',
    emissivity: 0.9,
    absorptivity: 0.9,
    summary: 'Emits well, but soaks up 90% of sunlight',
  },
  white: {
    id: 'white',
    label: 'White paint',
    emissivity: 0.9,
    absorptivity: 0.2,
    summary: 'Same IR radiation, reflects 80% of sunlight',
  },
};

// Physical & Singapore-context constants
export const STEFAN_BOLTZMANN = 5.67e-8; // W / (m^2 * K^4)
export const SPACE_TEMP_K = 3; // Deep space background temperature (K)
export const SOLAR_IRRADIANCE_W_M2 = 1361; // Solar constant at 1 AU (W/m^2)
export const KELVIN_OFFSET = 273.15;

export const HDB_4_ROOM_AREA_M2 = 90;
export const RADIATOR_MASS_KG_PER_M2 = 10;
export const LAUNCH_COST_SGD_PER_KG = 3500;

export const SURVIVAL_TEMP_C = 60;
export const AMBER_MAX_TEMP_C = 80;
export const MELTED_TEMP_C = 100;

export const POWER_MIN_MW = 0.1;
export const POWER_MAX_MW = 10;
export const MISSION_MIN_POWER_MW = 1.0;
export const AREA_MIN_M2 = 10;
export const AREA_MAX_M2 = 10000;
export const SUN_MIN_PCT = 0;
export const SUN_MAX_PCT = 100;
export const CONTEST_SUN_PCT = 60;

export type ThermalBand = 'green' | 'amber' | 'red' | 'melted';

export interface DesignParams {
  powerMw: number;
  areaM2: number;
  sunPct: number;
  coating: CoatingId;
}

export interface ThermalResult {
  tempK: number;
  tempC: number;
  heatLoadW: number;
  solarHeatW: number;
  totalHeatInW: number;
  radiatedOutW: number;
  hdbFlats: number;
  radiatorMassKg: number;
  launchCostSgd: number;
  survived: boolean;
  isMelted: boolean;
  band: ThermalBand;
  statusLabel: string;
}

export interface DesignRecord {
  id: string;
  nickname: string;
  power_mw: number;
  area_m2: number;
  sun_pct: number;
  coating: string;
  temp_c: number;
  cost_sgd: number;
  survived: boolean;
  created_at: string;
}

export const DEFAULT_DESIGN: DesignParams = {
  powerMw: 2.0,
  areaM2: 2000,
  sunPct: CONTEST_SUN_PCT,
  coating: 'black',
};

/**
 * Computes radiative heat rejected from both faces of a radiator panel:
 * P_out = ε · σ · A · 2 · (T^4 − 3^4)
 */
export function computeHeatOutW(
  emissivity: number,
  areaM2: number,
  tempK: number,
): number {
  return (
    emissivity *
    STEFAN_BOLTZMANN *
    areaM2 *
    2 *
    (Math.pow(tempK, 4) - Math.pow(SPACE_TEMP_K, 4))
  );
}

/**
 * Solves for equilibrium radiator temperature and derived Singapore launch economics.
 */
export function evaluateDesign(params: DesignParams): ThermalResult {
  const powerMw = Math.max(POWER_MIN_MW, Math.min(POWER_MAX_MW, params.powerMw));
  const areaM2 = Math.max(AREA_MIN_M2, Math.min(AREA_MAX_M2, params.areaM2));
  const sunPct = Math.max(SUN_MIN_PCT, Math.min(SUN_MAX_PCT, params.sunPct));
  const spec = COATINGS[params.coating];

  const heatLoadW = powerMw * 1e6;
  const solarHeatW =
    SOLAR_IRRADIANCE_W_M2 * spec.absorptivity * areaM2 * (sunPct / 100);
  const totalHeatInW = heatLoadW + solarHeatW;

  const radiativeDenominator = 2 * spec.emissivity * STEFAN_BOLTZMANN * areaM2;
  const tempK4 = Math.pow(SPACE_TEMP_K, 4) + totalHeatInW / radiativeDenominator;
  const tempK = Math.pow(tempK4, 0.25);
  const tempC = tempK - KELVIN_OFFSET;
  const radiatedOutW = computeHeatOutW(spec.emissivity, areaM2, tempK);

  const hdbFlats = areaM2 / HDB_4_ROOM_AREA_M2;
  const radiatorMassKg = areaM2 * RADIATOR_MASS_KG_PER_M2;
  const launchCostSgd = radiatorMassKg * LAUNCH_COST_SGD_PER_KG;

  const survived = tempC < SURVIVAL_TEMP_C;
  const isMelted = tempC > MELTED_TEMP_C;

  let band: ThermalBand;
  let statusLabel: string;

  if (isMelted) {
    band = 'melted';
    statusLabel = 'MELTED';
  } else if (tempC >= AMBER_MAX_TEMP_C) {
    band = 'red';
    statusLabel = 'Critical';
  } else if (!survived) {
    band = 'amber';
    statusLabel = 'Overheating';
  } else {
    band = 'green';
    statusLabel = 'Survived';
  }

  return {
    tempK,
    tempC,
    heatLoadW,
    solarHeatW,
    totalHeatInW,
    radiatedOutW,
    hdbFlats,
    radiatorMassKg,
    launchCostSgd,
    survived,
    isMelted,
    band,
    statusLabel,
  };
}

export type SubmissionRejectionReason = 'min_power' | 'melted' | 'overheated';

export interface ContestSubmissionEvaluation {
  eligible: boolean;
  reason: SubmissionRejectionReason | null;
  message: string | null;
  contestParams: DesignParams;
  contestResult: ThermalResult;
}

/**
 * Evaluates whether a design meets all contest rules:
 * (1) Power load >= 1 MW
 * (2) Must survive (< 60°C) and cannot be MELTED (> 100°C)
 * (3) Sunlight is fixed at 60% for leaderboard fairness
 */
export function evaluateContestSubmission(
  params: DesignParams,
): ContestSubmissionEvaluation {
  const contestParams: DesignParams = {
    ...params,
    sunPct: CONTEST_SUN_PCT,
  };
  const contestResult = evaluateDesign(contestParams);

  if (params.powerMw < MISSION_MIN_POWER_MW) {
    return {
      eligible: false,
      reason: 'min_power',
      message: 'Mission needs at least 1 MW',
      contestParams,
      contestResult,
    };
  }

  if (contestResult.isMelted) {
    return {
      eligible: false,
      reason: 'melted',
      message: `MELTED (${contestResult.tempC.toFixed(1)} °C at 60% contest sun). Designs above 100 °C cannot be submitted.`,
      contestParams,
      contestResult,
    };
  }

  if (!contestResult.survived) {
    return {
      eligible: false,
      reason: 'overheated',
      message: `Too hot (${contestResult.tempC.toFixed(1)} °C at 60% contest sun). Only designs under 60 °C can be submitted.`,
      contestParams,
      contestResult,
    };
  }

  return {
    eligible: true,
    reason: null,
    message: null,
    contestParams,
    contestResult,
  };
}

/**
 * Maps equilibrium temperature (°C) onto a visual 0–100% thermometer fill height.
 * Scales clearly from -80°C (bottom) through 60°C (survival line) and 100°C (melt line) to 200°C+ (full).
 */
export function getThermometerPercent(tempC: number): number {
  const minC = -80;
  const maxC = 160;
  const clamped = Math.max(minC, Math.min(maxC, tempC));
  return ((clamped - minC) / (maxC - minC)) * 100;
}

export function formatCoatingLabel(coating: string): 'Black paint' | 'White paint' {
  return coating.toLowerCase().includes('white') ? 'White paint' : 'Black paint';
}

export function formatHdbFlats(flats: number): string {
  return new Intl.NumberFormat('en-SG', {
    minimumFractionDigits: flats < 10 ? 1 : 0,
    maximumFractionDigits: 1,
  }).format(flats);
}

export function formatSgd(amount: number): string {
  return `S$${Math.round(amount).toLocaleString('en-SG')}`;
}

export function formatSgdCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `S$${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (amount >= 1_000_000) {
    return `S$${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `S$${(amount / 1_000).toFixed(0)}K`;
  }
  return `S$${Math.round(amount)}`;
}

function isBetterDesign(candidate: DesignRecord, current: DesignRecord): boolean {
  if (candidate.cost_sgd !== current.cost_sgd) {
    return candidate.cost_sgd < current.cost_sgd;
  }
  return (
    new Date(candidate.created_at).getTime() < new Date(current.created_at).getTime()
  );
}

/**
 * Filters for surviving designs, keeps only each nickname's single best (cheapest surviving) design,
 * sorts cheapest-first by cost_sgd, and caps at top 10.
 */
export function rankSurvivingLeaderboard(
  designs: DesignRecord[],
  limit = 10,
): DesignRecord[] {
  const bestByNickname = new Map<string, DesignRecord>();

  for (const row of designs) {
    if (!row.survived) {
      continue;
    }
    const key = row.nickname.trim().toLowerCase();
    if (!key) {
      continue;
    }
    const existing = bestByNickname.get(key);
    if (!existing || isBetterDesign(row, existing)) {
      bestByNickname.set(key, row);
    }
  }

  return Array.from(bestByNickname.values())
    .sort((a, b) => {
      if (a.cost_sgd !== b.cost_sgd) {
        return a.cost_sgd - b.cost_sgd;
      }
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    })
    .slice(0, limit);
}
