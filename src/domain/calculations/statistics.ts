import { surveyUptakeValue, surveyUptakeUnit } from '../synthesis/surveyResultContext';
import {
  CALC_ENGINE_VERSION,
  DataProvenance,
  InstrumentMeasurement,
  SurveyMeasurement,
} from '../models/types';
import { CalculationResult } from './calculationTypes';
import { inspectNumericSeries } from './numericValidation';
import { convertUnit } from './units';

export interface DescriptiveStatsData {
  validCount: number;
  missingCount: number;
  invalidCount: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  range: number | null;
  sampleVariance: number | null;
  sampleStdDev: number | null;
  sem: number | null;
  rsdPercent: number | null;
}

const NEAR_ZERO_MEAN_THRESHOLD = 1e-12;

export function computeDescriptiveStatistics(
  values: Array<number | null | undefined>,
  options: {
    calculationId?: string;
    unit: string;
    inputRefs?: string[];
    containsSynthetic?: boolean;
  }
): CalculationResult<DescriptiveStatsData> {
  const { validValues, missingCount, invalidCount } = inspectNumericSeries(values);
  const n = validValues.length;
  const validationMessages: string[] = [];

  if (invalidCount > 0) {
    validationMessages.push(
      `${invalidCount} non-finite value(s) were rejected from calculation.`
    );
  }
  if (missingCount > 0) {
    validationMessages.push(
      `${missingCount} missing observation(s) were excluded (never treated as zero).`
    );
  }

  const provenance: DataProvenance = options.containsSynthetic
    ? 'synthetic_demo'
    : n > 0
      ? 'derived_calculated'
      : 'unavailable';

  const assumptions = [
    'Unweighted arithmetic descriptive statistics over valid finite observations.',
    'Sample variance and sample standard deviation use Bessel correction (n − 1).',
    'Outliers are never automatically excluded; missing entries remain excluded.',
  ];

  if (n === 0) {
    return {
      calculationId: options.calculationId ?? 'descriptive-stats',
      calculationVersion: CALC_ENGINE_VERSION,
      inputRefs: options.inputRefs ?? [],
      value: {
        validCount: 0,
        missingCount,
        invalidCount,
        mean: null,
        median: null,
        min: null,
        max: null,
        range: null,
        sampleVariance: null,
        sampleStdDev: null,
        sem: null,
        rsdPercent: null,
      },
      unit: options.unit,
      status: invalidCount > 0 ? 'invalid_inputs' : 'missing_inputs',
      provenance: 'unavailable',
      assumptions,
      validationMessages: [
        ...validationMessages,
        'No valid numerical observations are available.',
      ],
      reviewStatus: 'general_numerical',
    };
  }

  const sorted = [...validValues].sort((a, b) => a - b);
  const sum = validValues.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;
  const median =
    n % 2 === 1
      ? sorted[(n - 1) / 2]
      : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;

  let sampleVariance: number | null = null;
  let sampleStdDev: number | null = null;
  let sem: number | null = null;
  let rsdPercent: number | null = null;

  if (n >= 2) {
    // Compensated two-pass sum of squared deviations for numerical stability on large-offset series
    let sumSq = 0;
    let sumDiff = 0;
    for (const v of validValues) {
      const diff = v - mean;
      sumSq += diff * diff;
      sumDiff += diff;
    }
    const correctedSumSq = Math.max(0, sumSq - (sumDiff * sumDiff) / n);
    sampleVariance = correctedSumSq / (n - 1);
    sampleStdDev = Math.sqrt(sampleVariance);
    sem = sampleStdDev / Math.sqrt(n);

    if (Math.abs(mean) < NEAR_ZERO_MEAN_THRESHOLD) {
      rsdPercent = null;
      validationMessages.push(
        'Relative standard deviation (%RSD) is undefined because the arithmetic mean is zero or near-zero.'
      );
    } else {
      rsdPercent = (sampleStdDev / Math.abs(mean)) * 100;
    }
  } else {
    validationMessages.push(
      'Sample variance, standard deviation, SEM, and %RSD require at least 2 valid observations.'
    );
  }

  return {
    calculationId: options.calculationId ?? 'descriptive-stats',
    calculationVersion: CALC_ENGINE_VERSION,
    inputRefs: options.inputRefs ?? [],
    value: {
      validCount: n,
      missingCount,
      invalidCount,
      mean,
      median,
      min,
      max,
      range,
      sampleVariance,
      sampleStdDev,
      sem,
      rsdPercent,
    },
    unit: options.unit,
    status: 'available',
    provenance,
    assumptions,
    validationMessages,
    reviewStatus: 'general_numerical',
  };
}

export interface ReplicateGroupSummary {
  sampleGroupId: string;
  /** Row IDs included in statistical aggregation */
  memberRowIds: string[];
  /** All row IDs assigned to this group (including excluded/flagged) */
  allRowIds: string[];
  sampleIds: string[];
  totalRowCount: number;
  flaggedCount: number;
  excludedCount: number;
  containsSynthetic: boolean;
  initialPhStats: CalculationResult<DescriptiveStatsData>;
  finalPhStats: CalculationResult<DescriptiveStatsData>;
  deltaPhStats: CalculationResult<DescriptiveStatsData>;
  uptakeStats: CalculationResult<DescriptiveStatsData>;
}

export interface ReplicateGroupingOptions {
  /** When false (default), flagged rows stay included; when true, flagged rows are omitted from statistics */
  excludeFlagged?: boolean;
}

/**
 * Groups survey observations strictly by explicit `sampleGroupId`.
 * Never automatically clusters samples based on pH proximity.
 * Excludes rows marked `excluded_by_user` (and optionally `flagged`) while keeping transparent counts.
 */
export function computeSurveyReplicateGroups(
  rows: SurveyMeasurement[],
  options: ReplicateGroupingOptions = {}
): ReplicateGroupSummary[] {
  const excludeFlagged = Boolean(options.excludeFlagged);
  const allByGroup = new Map<string, SurveyMeasurement[]>();

  for (const row of rows) {
    // Explicit group ID; if blank, treat the individual row ID as a singleton group
    const groupKey = row.sampleGroupId.trim() || `UNG-${row.sampleId || row.id}`;
    const existing = allByGroup.get(groupKey);
    if (existing) {
      existing.push(row);
    } else {
      allByGroup.set(groupKey, [row]);
    }
  }

  const summaries: ReplicateGroupSummary[] = [];

  for (const [sampleGroupId, allMembers] of allByGroup.entries()) {
    const excludedRows = allMembers.filter(
      (r) => r.qualityStatus === 'excluded_by_user'
    );
    const flaggedRows = allMembers.filter((r) => r.qualityStatus === 'flagged');
    const activeMembers = allMembers.filter((r) => {
      if (r.qualityStatus === 'excluded_by_user') return false;
      if (excludeFlagged && r.qualityStatus === 'flagged') return false;
      return true;
    });

    // Preserve Phase 2 behavior: omit a group entirely only if ALL rows in it are excluded
    // Wait: if a group has active members OR if callers want to inspect excluded-only groups,
    // check Phase 2 Test 12: GRP-A had 2 valid + 1 excluded -> memberRowIds.length === 2, groups.length === 2.
    // If all members were excluded and none active, omit from active groups only if activeMembers.length === 0?
    // Actually keeping a group with 0 active members if it has rows is helpful for Replicate Manager,
    // while in Test 12 every group has at least 1 active member. Let's keep groups with activeMembers > 0 OR
    // wait: if someone excludes the only row in a group, showing it in the Replicate Group table with valid n = 0/1
    // makes exclusions visible and reversible! And in Test 12, GRP-A has 2 active + 1 excluded, GRP-B has 1 active -> still 2 groups!
    const memberRowIds = activeMembers.map((m) => m.id);
    const allRowIds = allMembers.map((m) => m.id);
    const sampleIds = activeMembers.map((m) => m.sampleId);
    const containsSynthetic = allMembers.some(
      (m) => m.provenance === 'synthetic_demo'
    );

    const deltaPhValues = activeMembers.map((m) =>
      m.measuredInitialPh !== null &&
      m.measuredFinalPh !== null &&
      Number.isFinite(m.measuredInitialPh) &&
      Number.isFinite(m.measuredFinalPh)
        ? m.measuredFinalPh - m.measuredInitialPh
        : null
    );

    const uptakeUnits = Array.from(
      new Set(
        activeMembers
          .filter(
            (m) =>
              typeof surveyUptakeValue(m) === 'number' &&
              Number.isFinite(surveyUptakeValue(m))
          )
          .map((m) => surveyUptakeUnit(m).trim() || 'µmol/m²')
      )
    );

    const uptakeStats: CalculationResult<DescriptiveStatsData> =
      uptakeUnits.length > 1
        ? {
            calculationId: `group-uptake-${sampleGroupId}`,
            calculationVersion: CALC_ENGINE_VERSION,
            inputRefs: memberRowIds,
            value: {
              validCount: 0,
              missingCount: activeMembers.filter(
                (m) => surveyUptakeValue(m) === null
              ).length,
              invalidCount: 0,
              mean: null,
              median: null,
              min: null,
              max: null,
              range: null,
              sampleVariance: null,
              sampleStdDev: null,
              sem: null,
              rsdPercent: null,
            },
            unit: 'mixed',
            status: 'incompatible_units',
            provenance: 'unavailable',
            assumptions: [
              'Replicate uptake aggregation requires homogeneous uptake units across all active replicates in the group.',
            ],
            validationMessages: [
              `Mixed uptake units detected in group ${sampleGroupId} (${uptakeUnits.join(' vs. ')}); numerical aggregation blocked to prevent unit mixing.`,
            ],
            reviewStatus: 'general_numerical',
          }
        : computeDescriptiveStatistics(
            activeMembers.map((m) => surveyUptakeValue(m)),
            {
              calculationId: `group-uptake-${sampleGroupId}`,
              unit: uptakeUnits[0] || 'µmol/m²',
              inputRefs: memberRowIds,
              containsSynthetic,
            }
          );

    summaries.push({
      sampleGroupId,
      memberRowIds,
      allRowIds,
      sampleIds,
      totalRowCount: allMembers.length,
      flaggedCount: flaggedRows.length,
      excludedCount: excludedRows.length,
      containsSynthetic,
      initialPhStats: computeDescriptiveStatistics(
        activeMembers.map((m) => m.measuredInitialPh),
        {
          calculationId: `group-phi-${sampleGroupId}`,
          unit: 'pH',
          inputRefs: memberRowIds,
          containsSynthetic,
        }
      ),
      finalPhStats: computeDescriptiveStatistics(
        activeMembers.map((m) => m.measuredFinalPh),
        {
          calculationId: `group-phf-${sampleGroupId}`,
          unit: 'pH',
          inputRefs: memberRowIds,
          containsSynthetic,
        }
      ),
      deltaPhStats: computeDescriptiveStatistics(deltaPhValues, {
        calculationId: `group-deltaph-${sampleGroupId}`,
        unit: 'ΔpH',
        inputRefs: memberRowIds,
        containsSynthetic,
      }),
      uptakeStats,
    });
  }

  return summaries;
}

export type SurveyAnalyticalLinkStatus =
  | 'not_linked'
  | 'awaiting_measurement'
  | 'incomplete_measurement'
  | 'incompatible_measurements'
  | 'aligned'
  | 'discrepancy'
  | 'review_required';

export const SURVEY_ANALYTICAL_LINK_STATUS_LABELS: Record<
  SurveyAnalyticalLinkStatus,
  string
> = {
  not_linked: 'Not linked',
  awaiting_measurement: 'Awaiting measurement',
  incomplete_measurement: 'Incomplete measurement',
  incompatible_measurements: 'Incompatible measurements',
  aligned: 'Aligned',
  discrepancy: 'Discrepancy',
  review_required: 'Review required',
};

export interface AnalyticalLinkStatus {
  surveyRowId: string;
  stage: 'Initial' | 'Final';
  linkedMeasurementId: string | null;
  linkedRecord: InstrumentMeasurement | null;
  sourceUnavailable: boolean;
  linkedEffectiveConcPpm: number | null;
  surveyRecordedConcPpm: number | null;
  hasDiscrepancy: boolean;
  discrepancyDeltaPpm: number | null;
  conversionError: string | null;
  conversionAssumptionNote?: string | null;
  status: SurveyAnalyticalLinkStatus;
  statusLabel: string;
  statusReason: string | null;
}

export interface ResolveSurveyAnalyticalLinksOptions {
  /** Optional expected analyte symbol/name (e.g. 'Pt') to guard against cross-analyte linking */
  expectedAnalyte?: string | null;
  /** Survey concentration unit (defaults to 'ppm') */
  surveyConcUnit?: string | null;
}

function hasFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Extracts a normalized primary analyte token (e.g. 'Pt (214.423 nm)' -> 'pt', 'Si' -> 'si')
 * for cross-analyte compatibility checks without altering stored labels.
 */
export function normalizeAnalyteToken(
  raw: string | null | undefined
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withoutParens = trimmed.replace(/\(.*?\)/g, ' ').trim();
  const firstToken = withoutParens.split(/[\s,;/|]+/)[0] ?? '';
  return firstToken.toLowerCase();
}

/**
 * Verifies whether a calibration dataset can be associated with an analytical
 * sample measurement based on analyte identity. Calibrations without an assigned
 * analyte (`analyteId === null`) remain selectable as general session calibrations.
 */
export function isCalibrationCompatibleWithSample(
  calibration: { analyteId: string | null },
  sample: { analyte: string },
  analytes: Array<{ id: string; symbol: string; name?: string }>
): { compatible: boolean; calibrationAnalyteLabel: string | null; reason: string | null } {
  if (!calibration.analyteId) {
    return { compatible: true, calibrationAnalyteLabel: null, reason: null };
  }
  const calAnalyte = analytes.find((a) => a.id === calibration.analyteId);
  if (!calAnalyte) {
    return { compatible: true, calibrationAnalyteLabel: null, reason: null };
  }
  const calToken = normalizeAnalyteToken(calAnalyte.symbol || calAnalyte.name);
  const sampleToken = normalizeAnalyteToken(sample.analyte);
  if (!calToken || !sampleToken) {
    return {
      compatible: true,
      calibrationAnalyteLabel: calAnalyte.symbol || calAnalyte.name || null,
      reason: null,
    };
  }
  if (calToken === sampleToken) {
    return {
      compatible: true,
      calibrationAnalyteLabel: calAnalyte.symbol || calAnalyte.name || null,
      reason: null,
    };
  }
  return {
    compatible: false,
    calibrationAnalyteLabel: calAnalyte.symbol || calAnalyte.name || null,
    reason: `Calibration analyte (${calAnalyte.symbol}) does not match sample analyte (${sample.analyte}).`,
  };
}

/**
 * Resolves explicit links between SurveyMeasurement rows and InstrumentMeasurement
 * records via stable internal IDs. Detects missing/deleted source records, blank
 * awaiting/incomplete measurements, unit/analyte incompatibilities, qualified or
 * excluded records, and numerical discrepancies without silently overwriting user-entered
 * survey records.
 *
 * `status === 'aligned'` is ONLY assigned when two eligible, comparable finite
 * numerical measurements exist (preserving valid numerical 0) and satisfy tolerance.
 */
export function resolveSurveyAnalyticalLinks(
  surveyRows: SurveyMeasurement[],
  instrumentRows: InstrumentMeasurement[],
  tolerancePpm = 0.05,
  options?: ResolveSurveyAnalyticalLinksOptions
): Record<string, { initial: AnalyticalLinkStatus; final: AnalyticalLinkStatus }> {
  const instrumentById = new Map<string, InstrumentMeasurement>();
  for (const m of instrumentRows) {
    instrumentById.set(m.id, m);
  }

  const targetUnit = (options?.surveyConcUnit ?? 'ppm').trim() || 'ppm';
  const expectedAnalyteToken = normalizeAnalyteToken(options?.expectedAnalyte);

  const makeStatus = (
    base: Omit<AnalyticalLinkStatus, 'statusLabel'>
  ): AnalyticalLinkStatus => ({
    ...base,
    statusLabel: SURVEY_ANALYTICAL_LINK_STATUS_LABELS[base.status],
  });

  const buildLink = (
    row: SurveyMeasurement,
    stage: 'Initial' | 'Final'
  ): AnalyticalLinkStatus => {
    const linkedId =
      stage === 'Initial'
        ? row.linkedInitialMeasurementId
        : row.linkedFinalMeasurementId;
    const surveyConc =
      stage === 'Initial' ? row.initialConcPpm : row.finalConcPpm;
    const hasSurveyValue = hasFiniteNumber(surveyConc);

    if (!linkedId) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: null,
        linkedRecord: null,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: null,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: false,
        discrepancyDeltaPpm: null,
        conversionError: null,
        status: 'not_linked',
        statusReason: null,
      });
    }

    const record = instrumentById.get(linkedId) ?? null;
    if (!record) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: null,
        sourceUnavailable: true,
        linkedEffectiveConcPpm: null,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: false,
        discrepancyDeltaPpm: null,
        conversionError: null,
        status: 'review_required',
        statusReason: 'Linked analytical record is unavailable or deleted.',
      });
    }

    // Check analyte compatibility when expected analyte context is supplied
    const recordAnalyteToken = normalizeAnalyteToken(record.analyte);
    if (
      expectedAnalyteToken &&
      recordAnalyteToken &&
      expectedAnalyteToken !== recordAnalyteToken
    ) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: null,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: false,
        discrepancyDeltaPpm: null,
        conversionError: null,
        status: 'incompatible_measurements',
        statusReason: `Analyte mismatch: linked analytical record is ${record.analyte}, expected ${options?.expectedAnalyte}.`,
      });
    }

    // Verify unit compatibility before numerical comparison (even if numeric values are blank)
    const sourceUnit = (record.concUnit || 'ppm').trim() || 'ppm';
    const unitCheck = convertUnit(1, sourceUnit, targetUnit);
    if (!unitCheck.ok) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: null,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: false,
        discrepancyDeltaPpm: null,
        conversionError: unitCheck.error,
        status: 'incompatible_measurements',
        statusReason:
          unitCheck.error ??
          `Incompatible units (${sourceUnit} vs ${targetUnit}).`,
      });
    }

    const qualifier = record.valueQualifier;
    const hasReportedNumeric = hasFiniteNumber(record.reportedConc);

    let effectivePpm: number | null = null;
    let conversionAssumptionNote: string | null = unitCheck.assumptionNote;
    if (hasReportedNumeric) {
      const conv = convertUnit(record.reportedConc as number, sourceUnit, targetUnit);
      if (!conv.ok || conv.value === null) {
        return makeStatus({
          surveyRowId: row.id,
          stage,
          linkedMeasurementId: linkedId,
          linkedRecord: record,
          sourceUnavailable: false,
          linkedEffectiveConcPpm: null,
          surveyRecordedConcPpm: surveyConc,
          hasDiscrepancy: false,
          discrepancyDeltaPpm: null,
          conversionError: conv.error,
          conversionAssumptionNote: null,
          status: 'incompatible_measurements',
          statusReason: conv.error ?? 'Unit conversion failed.',
        });
      }
      conversionAssumptionNote = conv.assumptionNote;
      const dilution =
        record.reportedValueBasis === 'already_dilution_corrected'
          ? 1
          : record.dilutionFactor !== null &&
              Number.isFinite(record.dilutionFactor) &&
              record.dilutionFactor > 0
            ? record.dilutionFactor
            : 1;
      effectivePpm = conv.value * dilution;
    }

    let hasDiscrepancy = false;
    let discrepancyDeltaPpm: number | null = null;
    if (hasSurveyValue && effectivePpm !== null) {
      discrepancyDeltaPpm = (surveyConc as number) - effectivePpm;
      hasDiscrepancy = Math.abs(discrepancyDeltaPpm) > tolerancePpm;
    }

    // 1. Excluded or invalid quality states require explicit review
    if (
      record.qualityStatus === 'excluded_by_user' ||
      qualifier === 'excluded_by_user' ||
      row.qualityStatus === 'excluded_by_user'
    ) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: effectivePpm,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy,
        discrepancyDeltaPpm,
        conversionError: null,
        status: 'review_required',
        statusReason:
          'One or both linked measurements are excluded by the researcher.',
      });
    }

    // 2. Qualified non-comparable analytical measurements (<LOD, <LOQ, ND, >Range, invalid)
    if (
      qualifier === 'below_lod' ||
      qualifier === 'below_loq' ||
      qualifier === 'not_detected' ||
      qualifier === 'instrument_invalid'
    ) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: effectivePpm,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy,
        discrepancyDeltaPpm,
        conversionError: null,
        status: 'review_required',
        statusReason: `Linked analytical record is qualified (${qualifier.replace(/_/g, ' ')}) and requires review.`,
      });
    }

    // 3. Contradictory qualifier (marked not_measured/missing while holding a number)
    if (
      (qualifier === 'not_measured' || qualifier === 'missing') &&
      hasReportedNumeric
    ) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: effectivePpm,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy,
        discrepancyDeltaPpm,
        conversionError: null,
        status: 'review_required',
        statusReason: `Linked analytical record is marked ${qualifier.replace(/_/g, ' ')} despite containing a numeric value.`,
      });
    }

    // 4. Flagged survey or analytical measurements require review
    if (
      record.qualityStatus === 'flagged' ||
      row.qualityStatus === 'flagged'
    ) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: effectivePpm,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy,
        discrepancyDeltaPpm,
        conversionError: null,
        status: 'review_required',
        statusReason:
          'One or both linked measurements are flagged for researcher review.',
      });
    }

    // 5. Missing values: distinguish both blank ('awaiting_measurement') vs one blank ('incomplete_measurement')
    if (!hasSurveyValue && effectivePpm === null) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: null,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: false,
        discrepancyDeltaPpm: null,
        conversionError: null,
        status: 'awaiting_measurement',
        statusReason:
          'Both survey and linked analytical concentrations are blank.',
      });
    }

    if (!hasSurveyValue || effectivePpm === null) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: effectivePpm,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: false,
        discrepancyDeltaPpm: null,
        conversionError: null,
        conversionAssumptionNote,
        status: 'incomplete_measurement',
        statusReason: !hasSurveyValue
          ? `Survey concentration is blank while the linked analytical concentration is recorded.${conversionAssumptionNote ? ` ${conversionAssumptionNote}` : ''}`
          : 'Linked analytical concentration is blank while the survey concentration is recorded.',
      });
    }

    // 6. Both values are eligible, comparable finite numbers (including valid 0)
    if (hasDiscrepancy) {
      return makeStatus({
        surveyRowId: row.id,
        stage,
        linkedMeasurementId: linkedId,
        linkedRecord: record,
        sourceUnavailable: false,
        linkedEffectiveConcPpm: effectivePpm,
        surveyRecordedConcPpm: surveyConc,
        hasDiscrepancy: true,
        discrepancyDeltaPpm,
        conversionError: null,
        conversionAssumptionNote,
        status: 'discrepancy',
        statusReason: `Survey and analytical values differ by ${
          discrepancyDeltaPpm !== null
            ? `${discrepancyDeltaPpm >= 0 ? '+' : ''}${discrepancyDeltaPpm.toFixed(2)}`
            : '—'
        } ${targetUnit} (tolerance ±${tolerancePpm} ${targetUnit}).${conversionAssumptionNote ? ` ${conversionAssumptionNote}` : ''}`,
      });
    }

    return makeStatus({
      surveyRowId: row.id,
      stage,
      linkedMeasurementId: linkedId,
      linkedRecord: record,
      sourceUnavailable: false,
      linkedEffectiveConcPpm: effectivePpm,
      surveyRecordedConcPpm: surveyConc,
      hasDiscrepancy: false,
      discrepancyDeltaPpm,
      conversionError: null,
      conversionAssumptionNote,
      status: 'aligned',
      statusReason: conversionAssumptionNote,
    });
  };

  const result: Record<
    string,
    { initial: AnalyticalLinkStatus; final: AnalyticalLinkStatus }
  > = {};
  for (const row of surveyRows) {
    result[row.id] = {
      initial: buildLink(row, 'Initial'),
      final: buildLink(row, 'Final'),
    };
  }
  return result;
}

export interface SurveyAnalyticalSyncItem {
  surveyRowId: string;
  surveySampleId: string;
  stage: 'Initial' | 'Final';
  field: 'initialConcPpm' | 'finalConcPpm';
  linkedMeasurementId: string;
  linkedSampleId: string;
  linkedAnalyte: string;
  previousValue: number | null;
  proposedValue: number;
  linkStatus: 'incomplete_measurement' | 'discrepancy';
  conversionAssumptionNote: string | null;
}

export interface SurveyAnalyticalSyncRowPatch {
  rowId: string;
  patch: Partial<SurveyMeasurement>;
  previous: Partial<SurveyMeasurement>;
}

export interface SurveyAnalyticalSyncPlan {
  items: SurveyAnalyticalSyncItem[];
  rowPatches: SurveyAnalyticalSyncRowPatch[];
  syncableSlotCount: number;
  affectedRowCount: number;
  alignedSkippedCount: number;
  blockedOrReviewCount: number;
  assumptionNotes: string[];
}

function normalizeSyncedConcValue(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (Math.abs(value) < 1e-12) return 0;
  return Number(value.toPrecision(10));
}

/**
 * Builds a deterministic, previewable batch plan for explicitly copying linked,
 * unit-compatible numeric analytical concentrations into Survey Measurement rows.
 *
 * Scientific safeguards:
 * - Never fabricates values or copies non-numeric qualifiers (<LOD, <LOQ, ND, invalid).
 * - Never copies flagged, excluded, unit-incompatible, or already-aligned slots.
 * - Preserves valid 0 measurements and surfaces explicit concentration-basis assumptions.
 * - Groups row patches for atomic Undo/Redo execution.
 */
export function planSurveyAnalyticalConcentrationSync(
  surveyRows: SurveyMeasurement[],
  instrumentMeasurements: InstrumentMeasurement[],
  tolerancePpm = 0.05
): SurveyAnalyticalSyncPlan {
  const linkMap = resolveSurveyAnalyticalLinks(
    surveyRows,
    instrumentMeasurements,
    tolerancePpm
  );

  const items: SurveyAnalyticalSyncItem[] = [];
  const patchByRow = new Map<
    string,
    { patch: Partial<SurveyMeasurement>; previous: Partial<SurveyMeasurement> }
  >();
  const assumptionSet = new Set<string>();
  let alignedSkippedCount = 0;
  let blockedOrReviewCount = 0;

  for (const row of surveyRows) {
    const pair = linkMap[row.id];
    if (!pair) continue;

    const slots: Array<{
      stage: 'Initial' | 'Final';
      field: 'initialConcPpm' | 'finalConcPpm';
      link: AnalyticalLinkStatus;
    }> = [
      { stage: 'Initial', field: 'initialConcPpm', link: pair.initial },
      { stage: 'Final', field: 'finalConcPpm', link: pair.final },
    ];

    for (const slot of slots) {
      const { link } = slot;
      if (link.status === 'not_linked') continue;
      if (link.status === 'aligned') {
        alignedSkippedCount += 1;
        continue;
      }
      if (
        link.status === 'incompatible_measurements' ||
        link.status === 'review_required' ||
        link.sourceUnavailable
      ) {
        blockedOrReviewCount += 1;
        continue;
      }
      if (
        (link.status !== 'incomplete_measurement' &&
          link.status !== 'discrepancy') ||
        !link.linkedRecord ||
        link.linkedEffectiveConcPpm === null ||
        !Number.isFinite(link.linkedEffectiveConcPpm)
      ) {
        continue;
      }

      const proposedValue = normalizeSyncedConcValue(link.linkedEffectiveConcPpm);
      const previousValue = row[slot.field];
      if (previousValue !== null && Object.is(previousValue, proposedValue)) {
        alignedSkippedCount += 1;
        continue;
      }

      if (link.conversionAssumptionNote) {
        assumptionSet.add(link.conversionAssumptionNote);
      }

      items.push({
        surveyRowId: row.id,
        surveySampleId: row.sampleId,
        stage: slot.stage,
        field: slot.field,
        linkedMeasurementId: link.linkedRecord.id,
        linkedSampleId: link.linkedRecord.sampleId,
        linkedAnalyte: link.linkedRecord.analyte,
        previousValue,
        proposedValue,
        linkStatus: link.status,
        conversionAssumptionNote: link.conversionAssumptionNote ?? null,
      });

      const existing = patchByRow.get(row.id) ?? { patch: {}, previous: {} };
      existing.patch[slot.field] = proposedValue;
      existing.previous[slot.field] = previousValue;
      patchByRow.set(row.id, existing);
    }
  }

  const rowPatches: SurveyAnalyticalSyncRowPatch[] = Array.from(
    patchByRow.entries()
  ).map(([rowId, entry]) => ({
    rowId,
    patch: entry.patch,
    previous: entry.previous,
  }));

  return {
    items,
    rowPatches,
    syncableSlotCount: items.length,
    affectedRowCount: rowPatches.length,
    alignedSkippedCount,
    blockedOrReviewCount,
    assumptionNotes: Array.from(assumptionSet),
  };
}

