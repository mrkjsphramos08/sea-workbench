/**
 * SEA Workbench — Scientific Table Column Adapters for Survey Data & Analytical Data
 *
 * Maps visible columns of `SurveyMeasurement` and `InstrumentMeasurement` into
 * validated `GridColumnSpec` descriptors shared by keyboard navigation, copy, paste,
 * fill-down, and undo/redo.
 */

import {
  AnalyticalSession,
  DataProvenance,
  InstrumentMeasurement,
  MeasurementQualityStatus,
  MeasurementValueQualifier,
  ReportedValueBasis,
  SampleStage,
  SurveyMeasurement,
} from '../models/types';
import {
  MEASUREMENT_QUALIFIER_LABELS,
  areUnitsCompatible,
  classifyMeasurementToken,
  convertUnit,
  isCalibrationCompatibleWithSample,
  normalizeAnalyteToken,
  resolveEffectiveMeasurementQualifier,
  resolveSurveyAnalyticalLinks,
} from '../calculations/seaMath';
import { CellParseResult, GridColumnSpec } from './spreadsheetEngine';

const EMPTY_NUMERIC_TOKENS = new Set(['', '-', '—', 'na', 'n/a', 'null']);

const FORMULA_PREFIX_RE = /^\s*=/;

const SENTINEL_HEADER_UNITS = new Set(['unit', 'signal', 'per-row unit']);

export function isSentinelHeaderUnit(unit: string | null | undefined): boolean {
  if (!unit) return true;
  return SENTINEL_HEADER_UNITS.has(unit.trim().toLowerCase());
}

/**
 * Transparent, configurable numerical validation boundaries for spreadsheet data entry.
 * Callers may override defaults for specialized experimental regimes (e.g. non-aqueous
 * or extreme pH measurements) without modifying core parser logic.
 */
export interface GridNumericValidationBounds {
  phMin: number;
  phMax: number;
  concMin: number;
  massMin: number;
  volumeMin: number;
  requirePositiveDilution: boolean;
  allowNegativeUptake: boolean;
}

export const DEFAULT_GRID_NUMERIC_BOUNDS: GridNumericValidationBounds = {
  phMin: -1,
  phMax: 15,
  concMin: 0,
  massMin: 0,
  volumeMin: 0,
  requirePositiveDilution: true,
  allowNegativeUptake: true,
};

/**
 * Parses a numeric cell string with optional explicit unit suffix (e.g. "200 mg/L").
 * - Never evaluates formulas (`=...`).
 * - Never infers units from bare numbers (bare numbers adopt destination column's unit).
 * - If an explicit unit suffix IS present, verifies compatibility with `expectedUnit`
 *   and converts cleanly or rejects with an explicit unit mismatch error.
 */
export function parseScientificNumericInput(
  rawText: string,
  options: {
    fieldLabel: string;
    expectedUnit: string | null;
    min?: number;
    max?: number;
    strictPositive?: boolean;
  }
):
  | { ok: true; value: number | null; warning?: string }
  | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (EMPTY_NUMERIC_TOKENS.has(trimmed.toLowerCase())) {
    return { ok: true, value: null };
  }

  if (FORMULA_PREFIX_RE.test(trimmed)) {
    return {
      ok: false,
      error: `Formulas ("${trimmed}") are not evaluated in ${options.fieldLabel}. Paste numeric values only.`,
    };
  }

  // Pure finite number (supports signed decimals & scientific notation like -1.5e-3)
  const pureNumRe = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  let numVal: number;
  let warning: string | undefined;

  if (pureNumRe.test(trimmed)) {
    numVal = Number(trimmed);
  } else {
    // Check for explicit "<number> <unit>" pair
    const withUnitMatch = trimmed.match(
      /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s+([^\s]+(?:\s*\/\s*[^\s]+)?)$/i
    );
    if (!withUnitMatch) {
      return {
        ok: false,
        error: `Invalid number "${trimmed}" for ${options.fieldLabel}.`,
      };
    }
    const rawNum = Number(withUnitMatch[1]);
    const rawUnit = withUnitMatch[2].trim();
    const normalizedUnit =
      rawUnit === 'umol/m2' || rawUnit === 'umol/m^2'
        ? 'µmol/m²'
        : rawUnit === 'ug/L'
          ? 'µg/L'
          : rawUnit;

    if (!Number.isFinite(rawNum)) {
      return {
        ok: false,
        error: `Invalid number "${trimmed}" for ${options.fieldLabel}.`,
      };
    }

    if (!options.expectedUnit || isSentinelHeaderUnit(options.expectedUnit)) {
      return {
        ok: false,
        error: `Unexpected unit "${rawUnit}" for ${options.fieldLabel} (no unambiguous destination unit configured).`,
      };
    }

    if (normalizedUnit === options.expectedUnit) {
      numVal = rawNum;
    } else if (areUnitsCompatible(normalizedUnit, options.expectedUnit)) {
      const converted = convertUnit(rawNum, normalizedUnit, options.expectedUnit);
      if (!converted.ok || converted.value === null) {
        return {
          ok: false,
          error:
            converted.error ??
            `Cannot convert "${rawUnit}" to "${options.expectedUnit}" for ${options.fieldLabel}.`,
        };
      }
      numVal = converted.value;
      warning = converted.assumptionNote
        ? `Converted ${rawNum} ${rawUnit} → ${numVal} ${options.expectedUnit} (${converted.assumptionNote})`
        : `Converted ${rawNum} ${rawUnit} → ${numVal} ${options.expectedUnit}`;
    } else {
      return {
        ok: false,
        error: `Incompatible unit "${rawUnit}" for ${options.fieldLabel} (expected ${options.expectedUnit}).`,
      };
    }
  }

  if (!Number.isFinite(numVal)) {
    return {
      ok: false,
      error: `Invalid number "${trimmed}" for ${options.fieldLabel}.`,
    };
  }

  // Normalize -0 to 0
  if (Object.is(numVal, -0)) numVal = 0;

  if (options.strictPositive && numVal <= 0) {
    return {
      ok: false,
      error: `${options.fieldLabel} must be greater than 0 (received ${numVal}).`,
    };
  }
  if (options.min !== undefined && numVal < options.min) {
    return {
      ok: false,
      error: `${options.fieldLabel} cannot be less than ${options.min} (received ${numVal}).`,
    };
  }
  if (options.max !== undefined && numVal > options.max) {
    return {
      ok: false,
      error: `${options.fieldLabel} cannot exceed ${options.max} (received ${numVal}).`,
    };
  }

  return { ok: true, value: numVal, warning };
}

function normalizeTextCell(rawText: string): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (FORMULA_PREFIX_RE.test(trimmed)) {
    return {
      ok: false,
      error: `Formula expressions ("${trimmed}") are blocked from direct clipboard paste.`,
    };
  }
  return { ok: true, value: trimmed };
}

/* ==========================================================================
 * SURVEY DATA ADAPTER
 * ========================================================================== */

export type SurveyGridColId =
  | 'sampleId'
  | 'group'
  | 'replicate'
  | 'targetPh'
  | 'initialPh'
  | 'finalPh'
  | 'deltaPh'
  | 'initialConc'
  | 'finalConc'
  | 'mass'
  | 'volume'
  | 'uptake'
  | 'analyticalLink'
  | 'quality'
  | 'provenance'
  | 'notes';

export interface SurveyAdapterContext {
  isPzc: boolean;
  uptakeHeaderUnit: string;
  analyticalLinks: ReturnType<typeof resolveSurveyAnalyticalLinks>;
}

const SURVEY_QUALITY_MAP: Record<string, MeasurementQualityStatus> = {
  valid: 'valid',
  flagged: 'flagged',
  excluded: 'excluded_by_user',
  excluded_by_user: 'excluded_by_user',
  pending: 'pending',
};

const SURVEY_PROVENANCE_MAP: Record<string, DataProvenance> = {
  measured_experimental: 'measured_experimental',
  'measured exp.': 'measured_experimental',
  'measured exp': 'measured_experimental',
  user_entered: 'user_entered',
  'user entered': 'user_entered',
  literature_reference: 'literature_reference',
  'literature ref': 'literature_reference',
  theoretical_estimate: 'theoretical_estimate',
  'theoretical est.': 'theoretical_estimate',
  synthetic_demo: 'synthetic_demo',
  'synthetic demo': 'synthetic_demo',
  unavailable: 'unavailable',
};

function makeSurveyNumberCol(params: {
  colId: SurveyGridColId;
  field:
    | 'targetInitialPh'
    | 'measuredInitialPh'
    | 'measuredFinalPh'
    | 'initialConcPpm'
    | 'finalConcPpm'
    | 'supportMassMg'
    | 'solutionVolumeMl'
    | 'recordedUptakeUmolM2';
  label: string;
  unit: string;
  mixedUnitHeader?: boolean;
  min?: number;
  max?: number;
}): GridColumnSpec<SurveyMeasurement, SurveyAdapterContext> {
  return {
    colId: params.colId,
    label: params.label,
    unit: params.unit,
    kind: 'number',
    editable: true,
    allowFillDown: true,
    getEditValue: (row) => {
      const v = row[params.field];
      return v === null || v === undefined ? '' : String(v);
    },
    getCopyValue: (row) => {
      const v = row[params.field];
      return v === null || v === undefined ? '' : String(v);
    },
    parseAndValidate: (rawText, row) => {
      const rowUnit =
        params.field === 'recordedUptakeUmolM2'
          ? row.uptakeUnit?.trim() ||
            (isSentinelHeaderUnit(params.unit) ? 'µmol/m²' : params.unit)
          : params.unit;
      const parsed = parseScientificNumericInput(rawText, {
        fieldLabel: params.label,
        expectedUnit: rowUnit,
        min: params.min,
        max: params.max,
      });
      if (!parsed.ok) {
        return { ok: false, error: parsed.error, rawValue: rawText };
      }
      const oldVal = row[params.field];
      const newVal = parsed.value;
      const isNoOp = Object.is(oldVal, newVal);
      const isOverwrite =
        !isNoOp && oldVal !== null && oldVal !== undefined;
      const mixedUnitWarning =
        params.mixedUnitHeader && newVal !== null && !parsed.warning
          ? `Mixed-unit column: adopted row unit "${rowUnit}".`
          : undefined;
      return {
        ok: true,
        patch: { [params.field]: newVal } as Partial<SurveyMeasurement>,
        previous: { [params.field]: oldVal } as Partial<SurveyMeasurement>,
        displayOld: oldVal === null || oldVal === undefined ? '—' : String(oldVal),
        displayNew: newVal === null ? '—' : String(newVal),
        isOverwrite,
        isNoOp,
        warning: parsed.warning ?? mixedUnitWarning,
      };
    },
  };
}

export function buildVisibleSurveyGridColumns(params: {
  isPzc: boolean;
  visibleCols: Record<Exclude<SurveyGridColId, 'sampleId'>, boolean>;
  uptakeHeaderUnit: string;
  validationBounds?: Partial<GridNumericValidationBounds>;
}): Array<GridColumnSpec<SurveyMeasurement, SurveyAdapterContext>> {
  const { isPzc, visibleCols, uptakeHeaderUnit } = params;
  const bounds: GridNumericValidationBounds = {
    ...DEFAULT_GRID_NUMERIC_BOUNDS,
    ...params.validationBounds,
  };
  const cols: Array<GridColumnSpec<SurveyMeasurement, SurveyAdapterContext>> = [];

  cols.push({
    colId: 'sampleId',
    label: 'Sample ID',
    unit: null,
    kind: 'text',
    editable: true,
    allowFillDown: false,
    getEditValue: (row) => row.sampleId,
    getCopyValue: (row) => row.sampleId,
    parseAndValidate: (rawText, row) => {
      const res = normalizeTextCell(rawText);
      if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
      if (!res.value) {
        return {
          ok: false,
          error: 'Sample ID cannot be empty.',
          rawValue: rawText,
        };
      }
      const isNoOp = row.sampleId === res.value;
      return {
        ok: true,
        patch: { sampleId: res.value },
        previous: { sampleId: row.sampleId },
        displayOld: row.sampleId || '—',
        displayNew: res.value,
        isOverwrite: !isNoOp && row.sampleId.trim().length > 0,
        isNoOp,
      };
    },
  });

  if (visibleCols.group) {
    cols.push({
      colId: 'group',
      label: 'Group ID',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.sampleGroupId,
      getCopyValue: (row) => row.sampleGroupId,
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const isNoOp = row.sampleGroupId === res.value;
        return {
          ok: true,
          patch: { sampleGroupId: res.value },
          previous: { sampleGroupId: row.sampleGroupId },
          displayOld: row.sampleGroupId || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && row.sampleGroupId.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.replicate) {
    cols.push({
      colId: 'replicate',
      label: 'Rep',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.replicateId,
      getCopyValue: (row) => row.replicateId,
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const isNoOp = row.replicateId === res.value;
        return {
          ok: true,
          patch: { replicateId: res.value },
          previous: { replicateId: row.replicateId },
          displayOld: row.replicateId || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && row.replicateId.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.targetPh) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'targetPh',
        field: 'targetInitialPh',
        label: 'Target pHi (pH)',
        unit: 'pH',
        min: bounds.phMin,
        max: bounds.phMax,
      })
    );
  }

  if (visibleCols.initialPh) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'initialPh',
        field: 'measuredInitialPh',
        label: 'pHi (pH)',
        unit: 'pH',
        min: bounds.phMin,
        max: bounds.phMax,
      })
    );
  }

  if (visibleCols.finalPh) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'finalPh',
        field: 'measuredFinalPh',
        label: 'pHf (pH)',
        unit: 'pH',
        min: bounds.phMin,
        max: bounds.phMax,
      })
    );
  }

  if (visibleCols.deltaPh) {
    cols.push({
      colId: 'deltaPh',
      label: 'ΔpH (calc.)',
      unit: 'pH',
      kind: 'readonly',
      editable: false,
      allowFillDown: false,
      allowPaste: false,
      getEditValue: () => '',
      getCopyValue: (row) => {
        if (row.measuredInitialPh === null || row.measuredFinalPh === null) {
          return '';
        }
        // Avoid floating point noise like -0.620000000000001 while preserving full entered precision
        const delta = Number(
          (row.measuredFinalPh - row.measuredInitialPh).toPrecision(12)
        );
        return String(delta);
      },
      parseAndValidate: (rawText) => ({
        ok: false,
        error: 'ΔpH (calc.) is a derived read-only column.',
        rawValue: rawText,
      }),
    });
  }

  if (!isPzc && visibleCols.initialConc) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'initialConc',
        field: 'initialConcPpm',
        label: 'C₀ (ppm)',
        unit: 'ppm',
        min: bounds.concMin,
      })
    );
  }

  if (!isPzc && visibleCols.finalConc) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'finalConc',
        field: 'finalConcPpm',
        label: 'Cf (ppm)',
        unit: 'ppm',
        min: bounds.concMin,
      })
    );
  }

  if (visibleCols.mass) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'mass',
        field: 'supportMassMg',
        label: 'Mass (mg)',
        unit: 'mg',
        min: bounds.massMin,
      })
    );
  }

  if (visibleCols.volume) {
    cols.push(
      makeSurveyNumberCol({
        colId: 'volume',
        field: 'solutionVolumeMl',
        label: 'Vol. (mL)',
        unit: 'mL',
        min: bounds.volumeMin,
      })
    );
  }

  if (!isPzc && visibleCols.uptake) {
    const isMixedUptake = isSentinelHeaderUnit(uptakeHeaderUnit);
    cols.push(
      makeSurveyNumberCol({
        colId: 'uptake',
        field: 'recordedUptakeUmolM2',
        label: `Uptake (${uptakeHeaderUnit})`,
        unit: isMixedUptake ? 'per-row unit' : uptakeHeaderUnit,
        mixedUnitHeader: isMixedUptake,
        min: bounds.allowNegativeUptake ? undefined : 0,
      })
    );
  }

  if (!isPzc && visibleCols.analyticalLink) {
    cols.push({
      colId: 'analyticalLink',
      label: 'Analytical Link',
      unit: null,
      kind: 'readonly',
      editable: false,
      allowFillDown: false,
      allowPaste: false,
      getEditValue: () => '',
      getCopyValue: (row, ctx) => {
        const entry = ctx?.analyticalLinks?.[row.id];
        if (!entry) return 'Not linked';
        const slots = [entry.initial, entry.final].filter(
          (s) => s.status !== 'not_linked'
        );
        if (slots.length === 0) return 'Not linked';
        return slots.map((s) => `${s.stage}: ${s.statusLabel}`).join('; ');
      },
      parseAndValidate: (rawText) => ({
        ok: false,
        error: 'Analytical Link must be managed via the link confirmation dialog.',
        rawValue: rawText,
      }),
    });
  }

  if (visibleCols.quality) {
    cols.push({
      colId: 'quality',
      label: 'Status',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: false, // Never silently mark records as Valid via Fill Down
      selectOptions: [
        { value: 'valid', label: 'Valid' },
        { value: 'flagged', label: 'Flagged' },
        { value: 'excluded_by_user', label: 'Excluded' },
        { value: 'pending', label: 'Pending' },
      ],
      getEditValue: (row) => row.qualityStatus,
      getCopyValue: (row) => row.qualityStatus,
      parseAndValidate: (rawText, row) => {
        const key = rawText.trim().toLowerCase().replace(/\s+/g, '_');
        const mapped = SURVEY_QUALITY_MAP[key];
        if (!mapped) {
          return {
            ok: false,
            error: `Unsupported quality status "${rawText}". Use Valid, Flagged, Excluded, or Pending.`,
            rawValue: rawText,
          };
        }
        const isNoOp = row.qualityStatus === mapped;
        return {
          ok: true,
          patch: { qualityStatus: mapped },
          previous: { qualityStatus: row.qualityStatus },
          displayOld: row.qualityStatus,
          displayNew: mapped,
          isOverwrite: !isNoOp,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.provenance) {
    cols.push({
      colId: 'provenance',
      label: 'Provenance',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: false, // Preserve historical provenance metadata
      getEditValue: (row) => row.provenance,
      getCopyValue: (row) => row.provenance,
      parseAndValidate: (rawText, row) => {
        const key = rawText.trim().toLowerCase();
        const mapped =
          SURVEY_PROVENANCE_MAP[key] ??
          SURVEY_PROVENANCE_MAP[key.replace(/\s+/g, '_')];
        if (!mapped) {
          return {
            ok: false,
            error: `Unsupported provenance "${rawText}".`,
            rawValue: rawText,
          };
        }
        const isNoOp = row.provenance === mapped;
        return {
          ok: true,
          patch: { provenance: mapped },
          previous: { provenance: row.provenance },
          displayOld: row.provenance,
          displayNew: mapped,
          isOverwrite: !isNoOp,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.notes) {
    cols.push({
      colId: 'notes',
      label: 'Notes',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.notes,
      getCopyValue: (row) => row.notes,
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const isNoOp = row.notes === res.value;
        return {
          ok: true,
          patch: { notes: res.value },
          previous: { notes: row.notes },
          displayOld: row.notes || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && row.notes.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  return cols;
}

/* ==========================================================================
 * ANALYTICAL DATA ADAPTER
 * ========================================================================== */

export type AnalyticalGridColId =
  | 'sampleId'
  | 'parentSample'
  | 'trial'
  | 'component'
  | 'analyte'
  | 'stage'
  | 'replicate'
  | 'conc'
  | 'qualifier'
  | 'signal'
  | 'dilution'
  | 'valueBasis'
  | 'calibration'
  | 'flag'
  | 'quality'
  | 'notes'
  | 'provenance';

export interface AnalyticalAdapterContext {
  session: AnalyticalSession;
  concHeaderUnit: string;
  signalHeaderUnit: string;
  trialLabelByRowId?: Map<string, string>;
  componentLabelByRowId?: Map<string, string>;
}

const SAMPLE_STAGE_LOOKUP: Record<string, SampleStage> = {
  initial: 'Initial',
  final: 'Final',
  blank: 'Blank',
  control: 'Control',
  'reference material': 'Reference Material',
  reference_material: 'Reference Material',
  replicate: 'Replicate',
  'user-defined': 'User-Defined',
  user_defined: 'User-Defined',
};

const VALUE_BASIS_LOOKUP: Record<string, ReportedValueBasis> = {
  as_measured_diluted: 'as_measured_diluted',
  'as-measured (diluted)': 'as_measured_diluted',
  'as measured': 'as_measured_diluted',
  already_dilution_corrected: 'already_dilution_corrected',
  'already corrected': 'already_dilution_corrected',
  'already dilution corrected': 'already_dilution_corrected',
  unspecified: 'unspecified',
};

const QUALIFIER_KEYS = Object.keys(
  MEASUREMENT_QUALIFIER_LABELS
) as MeasurementValueQualifier[];

function formatAnalyticalConcCopyValue(row: InstrumentMeasurement): string {
  if (row.reportedConc !== null && Number.isFinite(row.reportedConc)) {
    return String(row.reportedConc);
  }
  const q = resolveEffectiveMeasurementQualifier(row);
  if (row.originalValueToken && row.originalValueToken.trim()) {
    return row.originalValueToken.trim();
  }
  if (q === 'missing') return '';
  if (q === 'below_lod') {
    return row.suppliedLimitValue !== null && row.suppliedLimitValue !== undefined
      ? `<${row.suppliedLimitValue}`
      : '<LOD';
  }
  if (q === 'below_loq') {
    return row.suppliedLimitValue !== null && row.suppliedLimitValue !== undefined
      ? `<LOQ (${row.suppliedLimitValue})`
      : '<LOQ';
  }
  if (q === 'not_detected') return 'ND';
  if (q === 'not_measured') return 'Not Measured';
  if (q === 'instrument_invalid') return 'Invalid';
  return '';
}

export function buildVisibleAnalyticalGridColumns(params: {
  visibleCols: Partial<Record<Exclude<AnalyticalGridColId, 'sampleId'>, boolean>>;
  concHeaderUnit: string;
  signalHeaderUnit: string;
  validationBounds?: Partial<GridNumericValidationBounds>;
}): Array<GridColumnSpec<InstrumentMeasurement, AnalyticalAdapterContext>> {
  const { visibleCols, concHeaderUnit, signalHeaderUnit } = params;
  const bounds: GridNumericValidationBounds = {
    ...DEFAULT_GRID_NUMERIC_BOUNDS,
    ...params.validationBounds,
  };
  const isMixedConcHeader = isSentinelHeaderUnit(concHeaderUnit);
  const isMixedSignalHeader = isSentinelHeaderUnit(signalHeaderUnit);
  const cols: Array<
    GridColumnSpec<InstrumentMeasurement, AnalyticalAdapterContext>
  > = [];

  cols.push({
    colId: 'sampleId',
    label: 'Sample ID',
    unit: null,
    kind: 'text',
    editable: true,
    allowFillDown: false,
    getEditValue: (row) => row.sampleId,
    getCopyValue: (row) => row.sampleId,
    parseAndValidate: (rawText, row) => {
      const res = normalizeTextCell(rawText);
      if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
      if (!res.value) {
        return {
          ok: false,
          error: 'Sample ID cannot be empty.',
          rawValue: rawText,
        };
      }
      const isNoOp = row.sampleId === res.value;
      return {
        ok: true,
        patch: { sampleId: res.value },
        previous: { sampleId: row.sampleId },
        displayOld: row.sampleId || '—',
        displayNew: res.value,
        isOverwrite: !isNoOp && row.sampleId.trim().length > 0,
        isNoOp,
      };
    },
  });

  if (visibleCols.parentSample) {
    cols.push({
      colId: 'parentSample',
      label: 'Parent / Batch Sample ID',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.linkedSurveySampleId ?? '',
      getCopyValue: (row) => row.linkedSurveySampleId ?? '',
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const cur = row.linkedSurveySampleId ?? '';
        const isNoOp = cur === res.value;
        return {
          ok: true,
          patch: { linkedSurveySampleId: res.value },
          previous: { linkedSurveySampleId: cur },
          displayOld: cur || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && cur.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.trial) {
    cols.push({
      colId: 'trial',
      label: 'Trial',
      unit: null,
      kind: 'readonly',
      editable: false,
      allowFillDown: false,
      getEditValue: (row, ctx) => ctx?.trialLabelByRowId?.get(row.id) ?? '',
      getCopyValue: (row, ctx) => ctx?.trialLabelByRowId?.get(row.id) ?? '',
      parseAndValidate: (rawText) => ({
        ok: false,
        error: 'Trial linkage is managed from Synthesis Planning (3. Trials / 4. Results).',
        rawValue: rawText,
      }),
    });
  }

  if (visibleCols.component) {
    cols.push({
      colId: 'component',
      label: 'Component',
      unit: null,
      kind: 'readonly',
      editable: false,
      allowFillDown: false,
      getEditValue: (row, ctx) => ctx?.componentLabelByRowId?.get(row.id) ?? '',
      getCopyValue: (row, ctx) => ctx?.componentLabelByRowId?.get(row.id) ?? '',
      parseAndValidate: (rawText) => ({
        ok: false,
        error: 'Component linkage is managed from Synthesis Planning (3. Trials / 4. Results).',
        rawValue: rawText,
      }),
    });
  }

  if (visibleCols.analyte) {
    cols.push({
      colId: 'analyte',
      label: 'Analyte',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.analyte,
      getCopyValue: (row) => row.analyte,
      parseAndValidate: (rawText, row, ctx) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        if (!res.value) {
          return {
            ok: false,
            error: 'Analyte cannot be blank.',
            rawValue: rawText,
          };
        }
        const inputToken = normalizeAnalyteToken(res.value);
        const matchedAnalyte = ctx?.session?.analytes.find(
          (a) =>
            a.symbol.toLowerCase() === res.value.toLowerCase() ||
            a.name.toLowerCase() === res.value.toLowerCase() ||
            (inputToken.length > 0 &&
              (normalizeAnalyteToken(a.symbol) === inputToken ||
                normalizeAnalyteToken(a.name) === inputToken))
        );
        // Guard calibration analyte compatibility!
        if (row.calibrationDatasetId && ctx?.session) {
          const cal = ctx.session.calibrationDatasets.find(
            (c) => c.id === row.calibrationDatasetId
          );
          if (cal) {
            const candidateRow: InstrumentMeasurement = {
              ...row,
              analyte: res.value,
              analyteId: matchedAnalyte?.id ?? null,
            };
            const compat = isCalibrationCompatibleWithSample(
              cal,
              candidateRow,
              ctx.session.analytes
            );
            if (!compat.compatible) {
              return {
                ok: false,
                error: `Analyte "${res.value}" conflicts with assigned calibration ${cal.calibrationId} (${compat.calibrationAnalyteLabel ?? 'different analyte'}). Clear or reassign calibration first.`,
                rawValue: rawText,
              };
            }
          }
        }
        const nextAnalyteId = matchedAnalyte?.id ?? null;
        const isNoOp =
          row.analyte === res.value &&
          (row.analyteId ?? null) === nextAnalyteId;
        return {
          ok: true,
          patch: { analyte: res.value, analyteId: nextAnalyteId },
          previous: { analyte: row.analyte, analyteId: row.analyteId ?? null },
          displayOld: row.analyte || '—',
          displayNew: res.value,
          isOverwrite: !isNoOp && row.analyte.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.stage) {
    cols.push({
      colId: 'stage',
      label: 'Stage',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.stage,
      getCopyValue: (row) => row.stage,
      parseAndValidate: (rawText, row) => {
        const mapped = SAMPLE_STAGE_LOOKUP[rawText.trim().toLowerCase()];
        if (!mapped) {
          return {
            ok: false,
            error: `Unsupported sample stage "${rawText}".`,
            rawValue: rawText,
          };
        }
        const isNoOp = row.stage === mapped;
        return {
          ok: true,
          patch: { stage: mapped },
          previous: { stage: row.stage },
          displayOld: row.stage,
          displayNew: mapped,
          isOverwrite: !isNoOp,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.replicate) {
    cols.push({
      colId: 'replicate',
      label: 'Rep',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.replicateId,
      getCopyValue: (row) => row.replicateId,
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const isNoOp = row.replicateId === res.value;
        return {
          ok: true,
          patch: { replicateId: res.value },
          previous: { replicateId: row.replicateId },
          displayOld: row.replicateId || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && row.replicateId.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.conc) {
    cols.push({
      colId: 'conc',
      label: `Reported Conc. (${concHeaderUnit})`,
      unit: concHeaderUnit,
      kind: 'qualified_number',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => formatAnalyticalConcCopyValue(row),
      getCopyValue: (row) => formatAnalyticalConcCopyValue(row),
      parseAndValidate: (
        rawText,
        row
      ): CellParseResult<Partial<InstrumentMeasurement>> => {
        const trimmed = rawText.trim();
        if (FORMULA_PREFIX_RE.test(trimmed)) {
          return {
            ok: false,
            error: `Formulas ("${trimmed}") are not evaluated in Reported Conc.`,
            rawValue: rawText,
          };
        }

        const oldDisplay = formatAnalyticalConcCopyValue(row) || '—';
        const prevSnapshot: Partial<InstrumentMeasurement> = {
          reportedConc: row.reportedConc,
          valueQualifier: row.valueQualifier,
          originalValueToken: row.originalValueToken ?? null,
          suppliedLimitValue: row.suppliedLimitValue ?? null,
          suppliedLimitType: row.suppliedLimitType ?? null,
          suppliedLimitUnit: row.suppliedLimitUnit ?? null,
        };

        const effectiveRowConcUnit =
          row.concUnit?.trim() || (isMixedConcHeader ? 'ppm' : concHeaderUnit);

        // 1. Try explicit "<number> <unit>" first so unit compatibility is strictly enforced
        const withUnitMatch = trimmed.match(
          /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s+([^\s]+(?:\s*\/\s*[^\s]+)?)$/i
        );
        if (withUnitMatch) {
          const parsedWithUnit = parseScientificNumericInput(trimmed, {
            fieldLabel: `Reported Conc. (${effectiveRowConcUnit})`,
            expectedUnit: effectiveRowConcUnit,
          });
          if (!parsedWithUnit.ok) {
            return { ok: false, error: parsedWithUnit.error, rawValue: rawText };
          }
          const numVal = parsedWithUnit.value;
          const nextQualifier: MeasurementValueQualifier =
            numVal === null
              ? 'missing'
              : numVal === 0
                ? 'valid_zero'
                : 'valid_numeric';
          const patch: Partial<InstrumentMeasurement> = {
            reportedConc: numVal,
            valueQualifier: nextQualifier,
            originalValueToken: trimmed || null,
            suppliedLimitValue: null,
            suppliedLimitType: null,
            suppliedLimitUnit: null,
          };
          const isNoOp =
            Object.is(row.reportedConc, numVal) &&
            resolveEffectiveMeasurementQualifier(row) === nextQualifier;
          return {
            ok: true,
            patch,
            previous: prevSnapshot,
            displayOld: oldDisplay,
            displayNew: numVal === null ? '—' : String(numVal),
            isOverwrite: !isNoOp && oldDisplay !== '—',
            isNoOp,
            warning: parsedWithUnit.warning,
          };
        }

        // 2. Classify via authoritative scientific measurement token classifier
        const classified = classifyMeasurementToken(trimmed);
        if (classified.invalid) {
          return {
            ok: false,
            error: `Invalid concentration or unsupported qualifier token "${trimmed}".`,
            rawValue: rawText,
          };
        }

        const nextConc =
          classified.numericValue !== null && Object.is(classified.numericValue, -0)
            ? 0
            : classified.numericValue;
        const patch: Partial<InstrumentMeasurement> = {
          reportedConc: nextConc,
          valueQualifier: classified.qualifier,
          originalValueToken: classified.originalToken,
          suppliedLimitValue: classified.suppliedLimitValue,
          suppliedLimitType: classified.suppliedLimitType,
          suppliedLimitUnit:
            classified.suppliedLimitValue !== null ? effectiveRowConcUnit : null,
        };

        const newDisplay =
          nextConc !== null
            ? String(nextConc)
            : classified.originalToken ||
              (classified.qualifier === 'missing'
                ? '—'
                : MEASUREMENT_QUALIFIER_LABELS[classified.qualifier]);
        const isNoOp =
          Object.is(row.reportedConc, nextConc) &&
          resolveEffectiveMeasurementQualifier(row) === classified.qualifier &&
          (row.originalValueToken ?? null) === (classified.originalToken ?? null) &&
          (row.suppliedLimitValue ?? null) === (classified.suppliedLimitValue ?? null);

        const mixedUnitWarning =
          isMixedConcHeader && nextConc !== null
            ? `Mixed-unit column: adopted row unit "${effectiveRowConcUnit}".`
            : undefined;

        return {
          ok: true,
          patch,
          previous: prevSnapshot,
          displayOld: oldDisplay,
          displayNew: newDisplay,
          isOverwrite: !isNoOp && oldDisplay !== '—',
          isNoOp,
          warning: mixedUnitWarning,
        };
      },
    });
  }

  if (visibleCols.qualifier) {
    cols.push({
      colId: 'qualifier',
      label: 'Value Qualifier / Limit',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: false,
      getEditValue: (row) => resolveEffectiveMeasurementQualifier(row),
      getCopyValue: (row) => resolveEffectiveMeasurementQualifier(row),
      parseAndValidate: (rawText, row) => {
        const rawNorm = rawText.trim().toLowerCase().replace(/\s+/g, '_');
        let matched: MeasurementValueQualifier | undefined = QUALIFIER_KEYS.find(
          (k) =>
            k === rawNorm ||
            MEASUREMENT_QUALIFIER_LABELS[k].toLowerCase() ===
              rawText.trim().toLowerCase()
        );
        if (!matched) {
          const classified = classifyMeasurementToken(rawText);
          if (!classified.invalid && classified.numericValue === null) {
            matched = classified.qualifier;
          }
        }
        if (!matched) {
          return {
            ok: false,
            error: `Unsupported value qualifier "${rawText}".`,
            rawValue: rawText,
          };
        }
        const isCensoredOrNull =
          matched === 'missing' ||
          matched === 'not_measured' ||
          matched === 'not_detected' ||
          matched === 'below_lod' ||
          matched === 'below_loq' ||
          matched === 'instrument_invalid';
        const isLimitQualifier =
          matched === 'below_lod' || matched === 'below_loq';
        const nextConc = isCensoredOrNull
          ? null
          : matched === 'valid_zero'
            ? 0
            : row.reportedConc;
        const nextLimitType =
          matched === 'below_lod'
            ? row.suppliedLimitType ?? 'LOD'
            : matched === 'below_loq'
              ? row.suppliedLimitType ?? 'LOQ'
              : null;
        const nextLimitValue = isLimitQualifier
          ? row.suppliedLimitValue ?? null
          : null;
        const nextLimitUnit = isLimitQualifier
          ? row.suppliedLimitUnit ??
            (row.concUnit?.trim() || (isMixedConcHeader ? 'ppm' : concHeaderUnit))
          : null;
        const nextToken =
          matched === 'below_lod'
            ? row.originalValueToken ??
              (nextLimitValue !== null ? `<${nextLimitValue}` : '<LOD')
            : matched === 'below_loq'
              ? row.originalValueToken ??
                (nextLimitValue !== null ? `<LOQ (${nextLimitValue})` : '<LOQ')
              : matched === 'not_detected'
                ? row.originalValueToken ?? 'ND'
                : matched === 'valid_zero'
                  ? '0'
                  : matched === 'missing'
                    ? null
                    : row.originalValueToken ?? null;

        const curQ = resolveEffectiveMeasurementQualifier(row);
        const isNoOp =
          curQ === matched &&
          Object.is(row.reportedConc, nextConc) &&
          (row.suppliedLimitType ?? null) === nextLimitType &&
          (row.suppliedLimitValue ?? null) === nextLimitValue &&
          (row.originalValueToken ?? null) === nextToken;
        return {
          ok: true,
          patch: {
            valueQualifier: matched,
            reportedConc: nextConc,
            originalValueToken: nextToken,
            suppliedLimitValue: nextLimitValue,
            suppliedLimitType: nextLimitType,
            suppliedLimitUnit: nextLimitUnit,
          },
          previous: {
            valueQualifier: row.valueQualifier,
            reportedConc: row.reportedConc,
            originalValueToken: row.originalValueToken ?? null,
            suppliedLimitValue: row.suppliedLimitValue ?? null,
            suppliedLimitType: row.suppliedLimitType ?? null,
            suppliedLimitUnit: row.suppliedLimitUnit ?? null,
          },
          displayOld: MEASUREMENT_QUALIFIER_LABELS[curQ],
          displayNew: MEASUREMENT_QUALIFIER_LABELS[matched],
          isOverwrite: !isNoOp,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.signal) {
    cols.push({
      colId: 'signal',
      label: `Raw Signal (${signalHeaderUnit})`,
      unit: signalHeaderUnit,
      kind: 'number',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => (row.rawSignal === null ? '' : String(row.rawSignal)),
      getCopyValue: (row) => (row.rawSignal === null ? '' : String(row.rawSignal)),
      parseAndValidate: (rawText, row) => {
        const effectiveSignalUnit =
          row.signalUnit?.trim() ||
          (isMixedSignalHeader ? null : signalHeaderUnit);
        const parsed = parseScientificNumericInput(rawText, {
          fieldLabel: `Raw Signal (${effectiveSignalUnit ?? 'instrument-dependent signal'})`,
          expectedUnit: effectiveSignalUnit,
        });
        if (!parsed.ok) {
          return { ok: false, error: parsed.error, rawValue: rawText };
        }
        const isNoOp = Object.is(row.rawSignal, parsed.value);
        const mixedSignalWarning =
          isMixedSignalHeader &&
          parsed.value !== null &&
          effectiveSignalUnit &&
          !parsed.warning
            ? `Mixed-unit signal column: adopted instrument unit "${effectiveSignalUnit}".`
            : undefined;
        return {
          ok: true,
          patch: { rawSignal: parsed.value },
          previous: { rawSignal: row.rawSignal },
          displayOld: row.rawSignal === null ? '—' : String(row.rawSignal),
          displayNew: parsed.value === null ? '—' : String(parsed.value),
          isOverwrite: !isNoOp && row.rawSignal !== null,
          isNoOp,
          warning: parsed.warning ?? mixedSignalWarning,
        };
      },
    });
  }

  if (visibleCols.dilution) {
    cols.push({
      colId: 'dilution',
      label: 'Dil. (×)',
      unit: '×',
      kind: 'number',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) =>
        row.dilutionFactor === null ? '' : String(row.dilutionFactor),
      getCopyValue: (row) =>
        row.dilutionFactor === null ? '' : String(row.dilutionFactor),
      parseAndValidate: (rawText, row) => {
        const parsed = parseScientificNumericInput(rawText, {
          fieldLabel: 'Dilution Factor (×)',
          expectedUnit: null,
          strictPositive: bounds.requirePositiveDilution,
          min: bounds.requirePositiveDilution ? undefined : 0,
        });
        if (!parsed.ok) {
          return { ok: false, error: parsed.error, rawValue: rawText };
        }
        const isNoOp = Object.is(row.dilutionFactor, parsed.value);
        return {
          ok: true,
          patch: { dilutionFactor: parsed.value },
          previous: { dilutionFactor: row.dilutionFactor },
          displayOld:
            row.dilutionFactor === null ? '—' : String(row.dilutionFactor),
          displayNew: parsed.value === null ? '—' : String(parsed.value),
          isOverwrite: !isNoOp && row.dilutionFactor !== null,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.valueBasis) {
    cols.push({
      colId: 'valueBasis',
      label: 'Value Basis',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.reportedValueBasis ?? 'unspecified',
      getCopyValue: (row) => row.reportedValueBasis ?? 'unspecified',
      parseAndValidate: (rawText, row) => {
        const mapped = VALUE_BASIS_LOOKUP[rawText.trim().toLowerCase()];
        if (!mapped) {
          return {
            ok: false,
            error: `Unsupported value basis "${rawText}".`,
            rawValue: rawText,
          };
        }
        const cur = row.reportedValueBasis ?? 'unspecified';
        const isNoOp = cur === mapped;
        return {
          ok: true,
          patch: { reportedValueBasis: mapped },
          previous: { reportedValueBasis: row.reportedValueBasis },
          displayOld: cur,
          displayNew: mapped,
          isOverwrite: !isNoOp,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.calibration) {
    cols.push({
      colId: 'calibration',
      label: 'Calibration',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: false, // Never blindly copy calibration associations across rows without check
      getEditValue: (row) => row.calibrationDatasetId ?? '',
      getCopyValue: (row, ctx) => {
        if (!row.calibrationDatasetId) return '';
        const cal = ctx?.session?.calibrationDatasets.find(
          (c) => c.id === row.calibrationDatasetId
        );
        return cal ? cal.calibrationId : row.calibrationDatasetId;
      },
      parseAndValidate: (rawText, row, ctx) => {
        const trimmed = rawText.trim();
        if (
          trimmed === '' ||
          trimmed === '—' ||
          trimmed.toLowerCase() === 'none' ||
          trimmed === '— None —'
        ) {
          const isNoOp = !row.calibrationDatasetId;
          return {
            ok: true,
            patch: { calibrationDatasetId: null },
            previous: {
              calibrationDatasetId: row.calibrationDatasetId ?? null,
            },
            displayOld: row.calibrationDatasetId ?? '—',
            displayNew: '—',
            isOverwrite: !isNoOp,
            isNoOp,
          };
        }
        const cals = ctx?.session?.calibrationDatasets ?? [];
        const matchedCal = cals.find(
          (c) =>
            c.id === trimmed ||
            c.calibrationId.toLowerCase() === trimmed.toLowerCase()
        );
        if (!matchedCal) {
          return {
            ok: false,
            error: `Calibration "${trimmed}" not found in active session.`,
            rawValue: rawText,
          };
        }
        const compat = isCalibrationCompatibleWithSample(
          matchedCal,
          row,
          ctx?.session?.analytes ?? []
        );
        if (!compat.compatible) {
          return {
            ok: false,
            error:
              compat.reason ??
              `Calibration ${matchedCal.calibrationId} is incompatible with sample analyte "${row.analyte}".`,
            rawValue: rawText,
          };
        }
        const isNoOp = row.calibrationDatasetId === matchedCal.id;
        return {
          ok: true,
          patch: { calibrationDatasetId: matchedCal.id },
          previous: {
            calibrationDatasetId: row.calibrationDatasetId ?? null,
          },
          displayOld: row.calibrationDatasetId ?? '—',
          displayNew: matchedCal.calibrationId,
          isOverwrite: !isNoOp && Boolean(row.calibrationDatasetId),
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.flag) {
    cols.push({
      colId: 'flag',
      label: 'Instrument Flag',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) => row.instrumentFlag ?? '',
      getCopyValue: (row) => row.instrumentFlag ?? '',
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const cur = row.instrumentFlag ?? '';
        const isNoOp = cur === res.value;
        return {
          ok: true,
          patch: { instrumentFlag: res.value },
          previous: { instrumentFlag: row.instrumentFlag ?? '' },
          displayOld: cur || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && cur.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.quality) {
    cols.push({
      colId: 'quality',
      label: 'Quality',
      unit: null,
      kind: 'select',
      editable: true,
      allowFillDown: false,
      getEditValue: (row) => row.qualityStatus,
      getCopyValue: (row) => row.qualityStatus,
      parseAndValidate: (rawText, row) => {
        const key = rawText.trim().toLowerCase().replace(/\s+/g, '_');
        const mapped = SURVEY_QUALITY_MAP[key];
        if (!mapped) {
          return {
            ok: false,
            error: `Unsupported quality status "${rawText}". Use Valid, Flagged, Excluded, or Pending.`,
            rawValue: rawText,
          };
        }
        const isNoOp = row.qualityStatus === mapped;
        return {
          ok: true,
          patch: { qualityStatus: mapped },
          previous: { qualityStatus: row.qualityStatus },
          displayOld: row.qualityStatus,
          displayNew: mapped,
          isOverwrite: !isNoOp,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.notes) {
    cols.push({
      colId: 'notes',
      label: 'Exclusion Reason / Notes',
      unit: null,
      kind: 'text',
      editable: true,
      allowFillDown: true,
      getEditValue: (row) =>
        row.qualityStatus === 'excluded_by_user'
          ? row.exclusionReason ?? ''
          : row.notes,
      getCopyValue: (row) =>
        row.qualityStatus === 'excluded_by_user'
          ? row.exclusionReason ?? ''
          : row.notes,
      parseAndValidate: (rawText, row) => {
        const res = normalizeTextCell(rawText);
        if (!res.ok) return { ok: false, error: res.error, rawValue: rawText };
        const isExcluded = row.qualityStatus === 'excluded_by_user';
        const cur = isExcluded ? row.exclusionReason ?? '' : row.notes;
        const isNoOp = cur === res.value;
        return {
          ok: true,
          patch: isExcluded
            ? { exclusionReason: res.value }
            : { notes: res.value },
          previous: isExcluded
            ? { exclusionReason: row.exclusionReason ?? '' }
            : { notes: row.notes },
          displayOld: cur || '—',
          displayNew: res.value || '—',
          isOverwrite: !isNoOp && cur.trim().length > 0,
          isNoOp,
        };
      },
    });
  }

  if (visibleCols.provenance) {
    cols.push({
      colId: 'provenance',
      label: 'Provenance',
      unit: null,
      kind: 'readonly',
      editable: false,
      allowFillDown: false,
      allowPaste: false,
      getEditValue: () => '',
      getCopyValue: (row) => row.provenance,
      parseAndValidate: (rawText) => ({
        ok: false,
        error: 'Provenance is read-only in the analytical sample table.',
        rawValue: rawText,
      }),
    });
  }

  return cols;
}
