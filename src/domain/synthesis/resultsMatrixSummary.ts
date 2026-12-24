import type { Experiment, ExperimentSnapshot } from '../models/types';
import { computeDescriptiveStatistics } from '../calculations/statistics';
import { effectiveBet } from './scientificModelProjection';

export interface ColumnMeanSdSummary {
  n: number;
  mean: number | null;
  sd: number | null;
  /** True only when n >= 2 and finite Bessel sample SD was computed. */
  sdAvailable: boolean;
  missingCount: number;
  invalidCount: number;
}

/**
 * Computes unweighted arithmetic mean and Bessel-corrected sample SD (n - 1)
 * over finite numeric observations. Strictly excludes null/undefined/NaN
 * (never coerces missing to zero), keeps genuine 0 values, and withholds SD
 * whenever n < 2.
 */
export function computeColumnMeanSd(
  values: Array<number | null | undefined>,
  unit = ''
): ColumnMeanSdSummary {
  const res = computeDescriptiveStatistics(values, {
    calculationId: 'results-matrix-column-summary',
    unit,
  });
  const n = res.value.validCount;
  const sd = n >= 2 ? res.value.sampleStdDev : null;
  return {
    n,
    mean: res.value.mean,
    sd,
    sdAvailable: sd !== null && Number.isFinite(sd),
    missingCount: res.value.missingCount,
    invalidCount: res.value.invalidCount,
  };
}

/**
 * Computes apparent removal percentage ((C_i - C_f) / C_i) * 100 in full
 * IEEE-754 precision. Returns null when pairing is not ready, either value is
 * missing/non-finite, or C_i <= 0.
 */
export function computeRemovalPct(input: {
  initialMean: number | null | undefined;
  finalMean: number | null | undefined;
  initialStatus: string;
  finalStatus: string;
  deltaStatus: string;
}): number | null {
  const { initialMean, finalMean, initialStatus, finalStatus, deltaStatus } =
    input;
  if (
    deltaStatus !== 'ready' ||
    initialStatus !== 'ready' ||
    finalStatus !== 'ready'
  ) {
    return null;
  }
  if (
    initialMean === null ||
    initialMean === undefined ||
    finalMean === null ||
    finalMean === undefined ||
    !Number.isFinite(initialMean) ||
    !Number.isFinite(finalMean) ||
    initialMean <= 0
  ) {
    return null;
  }
  return ((initialMean - finalMean) / initialMean) * 100;
}

export interface BetDeltaSummary {
  planBetM2G: number | null;
  planBetSource: string;
  currentBetM2G: number | null;
  currentBetSource: 'measured lot' | 'supplier snapshot' | 'unavailable';
  supplierBetM2G: number | null;
  measuredBetM2G: number | null;
  planToCurrentDelta: number | null;
  planToCurrentPct: number | null;
  supplierToMeasuredDelta: number | null;
  supplierToMeasuredPct: number | null;
  planMatchesCurrent: boolean;
}

const BET_EPSILON = 1e-6;

export function computeBetDeltaSummary(
  batch: Experiment['batch']
): BetDeltaSummary {
  const supplierBetM2G =
    batch.supportSnapshot?.supportData?.betSurfaceArea.value ?? null;
  const measuredBetM2G =
    batch.supportBatchInstance?.measuredBetSurfaceAreaM2G ?? null;
  const currentBetM2G = effectiveBet(batch);
  const currentBetSource: BetDeltaSummary['currentBetSource'] =
    measuredBetM2G !== null && measuredBetM2G !== undefined
      ? 'measured lot'
      : supplierBetM2G !== null && supplierBetM2G !== undefined
        ? 'supplier snapshot'
        : 'unavailable';

  const planBetM2G = batch.scientificPlanningBasis?.planBetM2G ?? null;
  const planBetSource =
    batch.scientificPlanningBasis?.planBetSource ?? currentBetSource;

  const planMatchesCurrent =
    planBetM2G !== null &&
    currentBetM2G !== null &&
    Math.abs(planBetM2G - currentBetM2G) <= BET_EPSILON &&
    planBetSource === currentBetSource;

  const planToCurrentDelta =
    planBetM2G !== null && currentBetM2G !== null
      ? currentBetM2G - planBetM2G
      : null;
  const planToCurrentPct =
    planToCurrentDelta !== null && planBetM2G !== null && planBetM2G > 0
      ? (planToCurrentDelta / planBetM2G) * 100
      : null;

  const supplierToMeasuredDelta =
    supplierBetM2G !== null && measuredBetM2G !== null
      ? measuredBetM2G - supplierBetM2G
      : null;
  const supplierToMeasuredPct =
    supplierToMeasuredDelta !== null &&
    supplierBetM2G !== null &&
    supplierBetM2G > 0
      ? (supplierToMeasuredDelta / supplierBetM2G) * 100
      : null;

  return {
    planBetM2G,
    planBetSource,
    currentBetM2G,
    currentBetSource,
    supplierBetM2G,
    measuredBetM2G,
    planToCurrentDelta,
    planToCurrentPct,
    supplierToMeasuredDelta,
    supplierToMeasuredPct,
    planMatchesCurrent,
  };
}

export interface BetRevisionEntry {
  id: string;
  snapshotId: string;
  label: string;
  capturedAt: string;
  effectiveBetM2G: number | null;
  source: 'measured lot' | 'supplier snapshot' | 'unavailable';
  deltaFromPrevious: number | null;
}

/**
 * Extracts chronological BET surface-area changes from immutable experiment
 * snapshots. Emits the first snapshot as baseline and subsequent entries only
 * when effective BET value or basis changes (prevents noisy duplicate logs).
 */
export function buildBetRevisionTimeline(
  snapshots: ExperimentSnapshot[] | undefined
): BetRevisionEntry[] {
  if (!snapshots || snapshots.length === 0) return [];
  const ordered = [...snapshots].sort((a, b) =>
    a.capturedAt.localeCompare(b.capturedAt)
  );
  const entries: BetRevisionEntry[] = [];
  let prevBet: number | null = null;
  let prevSource: BetRevisionEntry['source'] | null = null;

  for (const snap of ordered) {
    const batch = snap.payload?.batch;
    if (!batch) continue;
    const measured =
      batch.supportBatchInstance?.measuredBetSurfaceAreaM2G ?? null;
    const supplier =
      batch.supportSnapshot?.supportData?.betSurfaceArea.value ?? null;
    const bet = measured ?? supplier ?? null;
    const source: BetRevisionEntry['source'] =
      measured !== null
        ? 'measured lot'
        : supplier !== null
          ? 'supplier snapshot'
          : 'unavailable';

    const valueChanged =
      prevBet === null && bet === null
        ? false
        : prevBet === null ||
            bet === null ||
            Math.abs(bet - prevBet) > BET_EPSILON;
    const sourceChanged = prevSource !== null && prevSource !== source;

    if (entries.length === 0 || valueChanged || sourceChanged) {
      const deltaFromPrevious =
        entries.length > 0 && prevBet !== null && bet !== null
          ? bet - prevBet
          : null;
      entries.push({
        id: `bet-rev-${snap.snapshotId}`,
        snapshotId: snap.snapshotId,
        label: snap.name,
        capturedAt: snap.capturedAt,
        effectiveBetM2G: bet,
        source,
        deltaFromPrevious,
      });
      prevBet = bet;
      prevSource = source;
    }
  }
  return entries;
}

/**
 * Derives a deterministic pre-filter token for jumping from a Results Matrix
 * row to Analytical Data → Samples scoped to the same trial.
 */
export function buildTrialAnalyticalFilterToken(input: {
  experimentId: string;
  trialNumber: number;
  associatedSampleIds?: string[];
  linkedParentSampleId?: string | null;
  elementSymbol: string;
}): string {
  if (input.linkedParentSampleId && input.linkedParentSampleId.trim()) {
    return input.linkedParentSampleId.trim();
  }
  if (input.associatedSampleIds && input.associatedSampleIds[0]?.trim()) {
    return input.associatedSampleIds[0].trim();
  }
  return `${input.experimentId}-T${input.trialNumber}`;
}
