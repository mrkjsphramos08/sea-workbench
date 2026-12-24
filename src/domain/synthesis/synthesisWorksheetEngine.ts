import { buildScientificTrialResults } from './scientificModelProjection';
import { asPercentage } from '../calculations/synthesisModels';
import {
  AnalyticalReviewStatus,
  AnalyticalSession,
  BatchConfiguration,
  CALC_ENGINE_VERSION,
  DataProvenance,
  ElementReferenceRecord,
  Experiment,
  InstrumentMeasurement,
  MaterialSnapshot,
  MeasurementQualityStatus,
  MeasurementValueQualifier,
  Precursor,
  PrecursorPhysicalForm,
  ReportedValueBasis,
  ResearchProject,
  ScientificReviewStatus,
  Support,
  SupportBatchInstanceRecord,
  SurveyMeasurement,
  SynthesisMetalComponentRecord,
  SynthesisPostProcessingRecord,
  SynthesisTrialComponentRecord,
  SynthesisTrialRecord,
  SynthesisTrialStatus,
} from '../models/types';
import {
  DescriptiveStatsData,
  computeDescriptiveStatistics,
} from '../calculations/statistics';
import { resolveEffectiveMeasurementQualifier } from '../calculations/workflowEngine';
import { formatScientificNumber } from '../calculations/numericValidation';
import { convertUnit } from '../calculations/units';
import { sanitizeSpreadsheetCell } from '../calculations/researchAnalytics';
import { synthesisCalculationVersion, usesLegacySynthesisProjection } from './synthesisCalculationContext';

/**
 * Authoritative elemental reference table for the 20 curated SEA catalyst metal identities
 * (§2 Sheet 6 & §7 — provides IUPAC standard atomic weights without a standalone periodic table workspace).
 */
export const CATALYST_ELEMENT_REFERENCES: ReadonlyArray<ElementReferenceRecord> = [
  {
    symbol: 'Pt',
    name: 'Platinum',
    atomicNumber: 78,
    iupacAtomicWeightGPerMol: 195.084,
    metalFamily: 'Platinum Group Metals',
    commonOxidationStates: '+2, +4',
  },
  {
    symbol: 'Pd',
    name: 'Palladium',
    atomicNumber: 46,
    iupacAtomicWeightGPerMol: 106.42,
    metalFamily: 'Platinum Group Metals',
    commonOxidationStates: '+2, +4',
  },
  {
    symbol: 'Rh',
    name: 'Rhodium',
    atomicNumber: 45,
    iupacAtomicWeightGPerMol: 102.9055,
    metalFamily: 'Platinum Group Metals',
    commonOxidationStates: '+3',
  },
  {
    symbol: 'Ru',
    name: 'Ruthenium',
    atomicNumber: 44,
    iupacAtomicWeightGPerMol: 101.07,
    metalFamily: 'Platinum Group Metals',
    commonOxidationStates: '+3, +4',
  },
  {
    symbol: 'Ir',
    name: 'Iridium',
    atomicNumber: 77,
    iupacAtomicWeightGPerMol: 192.217,
    metalFamily: 'Platinum Group Metals',
    commonOxidationStates: '+3, +4',
  },
  {
    symbol: 'Os',
    name: 'Osmium',
    atomicNumber: 76,
    iupacAtomicWeightGPerMol: 190.23,
    metalFamily: 'Platinum Group Metals',
    commonOxidationStates: '+4, +8',
  },
  {
    symbol: 'Au',
    name: 'Gold',
    atomicNumber: 79,
    iupacAtomicWeightGPerMol: 196.96657,
    metalFamily: 'Other Noble Metals',
    commonOxidationStates: '+1, +3',
  },
  {
    symbol: 'Ag',
    name: 'Silver',
    atomicNumber: 47,
    iupacAtomicWeightGPerMol: 107.8682,
    metalFamily: 'Other Noble Metals',
    commonOxidationStates: '+1',
  },
  {
    symbol: 'Re',
    name: 'Rhenium',
    atomicNumber: 75,
    iupacAtomicWeightGPerMol: 186.207,
    metalFamily: 'Other Noble Metals',
    commonOxidationStates: '+4, +7',
  },
  {
    symbol: 'Co',
    name: 'Cobalt',
    atomicNumber: 27,
    iupacAtomicWeightGPerMol: 58.933,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+2, +3',
  },
  {
    symbol: 'Ni',
    name: 'Nickel',
    atomicNumber: 28,
    iupacAtomicWeightGPerMol: 58.6934,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+2',
  },
  {
    symbol: 'Cu',
    name: 'Copper',
    atomicNumber: 29,
    iupacAtomicWeightGPerMol: 63.546,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+1, +2',
  },
  {
    symbol: 'Fe',
    name: 'Iron',
    atomicNumber: 26,
    iupacAtomicWeightGPerMol: 55.845,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+2, +3',
  },
  {
    symbol: 'Mn',
    name: 'Manganese',
    atomicNumber: 25,
    iupacAtomicWeightGPerMol: 54.93804,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+2, +4, +7',
  },
  {
    symbol: 'Cr',
    name: 'Chromium',
    atomicNumber: 24,
    iupacAtomicWeightGPerMol: 51.9961,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+3, +6',
  },
  {
    symbol: 'Mo',
    name: 'Molybdenum',
    atomicNumber: 42,
    iupacAtomicWeightGPerMol: 95.95,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+4, +6',
  },
  {
    symbol: 'W',
    name: 'Tungsten',
    atomicNumber: 74,
    iupacAtomicWeightGPerMol: 183.84,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+4, +6',
  },
  {
    symbol: 'V',
    name: 'Vanadium',
    atomicNumber: 23,
    iupacAtomicWeightGPerMol: 50.9415,
    metalFamily: 'Transition Metals',
    commonOxidationStates: '+4, +5',
  },
  {
    symbol: 'Sn',
    name: 'Tin',
    atomicNumber: 50,
    iupacAtomicWeightGPerMol: 118.71,
    metalFamily: 'Other Catalyst Metals',
    commonOxidationStates: '+2, +4',
  },
  {
    symbol: 'Zn',
    name: 'Zinc',
    atomicNumber: 30,
    iupacAtomicWeightGPerMol: 65.38,
    metalFamily: 'Other Catalyst Metals',
    commonOxidationStates: '+2',
  },
];

export function lookupElementReference(
  symbolOrName: string | null | undefined
): ElementReferenceRecord | null {
  if (!symbolOrName) return null;
  const cleaned = symbolOrName.trim().toLowerCase();
  if (!cleaned || cleaned === '0') return null;
  return (
    CATALYST_ELEMENT_REFERENCES.find(
      (el) =>
        el.symbol.toLowerCase() === cleaned || el.name.toLowerCase() === cleaned
    ) ?? null
  );
}

function makeSnapshotForPrecursor(precursor: Precursor): MaterialSnapshot {
  return {
    snapshotId: `snap-prec-${precursor.id}-${Date.now().toString(36)}`,
    capturedAt: new Date().toISOString(),
    sourceMaterialId: precursor.id,
    materialKind: 'precursor',
    sourceUpdatedAt: precursor.updatedAt,
    precursorData: structuredClone(precursor),
  };
}

export function createDefaultSupportBatchInstance(
  batch?: Partial<BatchConfiguration>
): SupportBatchInstanceRecord {
  const snapSupp = batch?.supportSnapshot?.supportData;
  return {
    batchNo: '',
    commercialGradeNote: snapSupp?.commercialGrade || snapSupp?.supplierOrGrade || '',
    lotHistoryOrPretreatment: snapSupp?.materialHistory || '',
    measuredBetSurfaceAreaM2G: null,
    measuredPzcPh: null,
    measuredPoreVolumeCm3G: null,
    measurementConditions: '',
    provenance: batch?.dataProvenance ?? 'user_entered',
    verificationStatus: 'unverified',
    notes: '',
  };
}

export function createDefaultPostProcessingRecord(
  batch?: Partial<BatchConfiguration>
): SynthesisPostProcessingRecord {
  return {
    ambientDryingDescription: batch?.dryingNotes || '',
    ambientDryingTimestamp: '',
    ovenDryingTempC: null,
    ovenDryingDurationHours: null,
    ovenDryingTimestamp: '',
    reductionGasComposition: '',
    reductionHeatingRateCPerMin: null,
    reductionTempC: null,
    reductionDurationHours: null,
    reductionTimestamp: '',
  };
}

export function createTrialComponentRecordForComponent(
  component: SynthesisMetalComponentRecord,
  provenance: DataProvenance = 'user_entered',
  options?: { hydrateLegacyScalars?: boolean }
): SynthesisTrialComponentRecord {
  const hydrateLegacy = options?.hydrateLegacyScalars ?? false;
  return {
    componentId: component.id,
    elementSymbol: component.elementSymbol,
    initialMeasurementIds: [],
    finalMeasurementIds: [],
    linkedSurveyMeasurementId: null,
    recordedDepositionMg: null,
    recordedSurfaceDensityUmolM2: hydrateLegacy
      ? (component.recordedSurfaceDensityUmolM2 ?? null)
      : null,
    recordedWeightLoadingWtPct: hydrateLegacy
      ? (component.recordedMetalLoadingWtPct ?? null)
      : null,
    recordedCompositionRatio: null,
    recordedRatioBasisLabel: component.componentOrder === 1 ? 'Reference (M1)' : 'wrt M1',
    provenance,
    notes: '',
  };
}

/**
 * Ensures `BatchConfiguration` has normalized `metalComponents`, `trials`,
 * `supportBatchInstance`, and `postProcessing` structures while maintaining
 * strict bidirectional mirroring with legacy scalar fields (`precursorId`,
 * `precursorSnapshot`, `plannedTargetMetalLoadingWtPct`, `actualMeasuredMetalLoadingWtPct`,
 * `plannedPrecursorConcPpm`, `actualPrecursorConcPpm`, `actualSupportMassG`,
 * `actualSolutionVolumeMl`, `actualInitialPh`, `actualFinalPh`).
 */
export function ensureNormalizedSynthesisRecords(
  batch: BatchConfiguration,
  precursors: Precursor[] = []
): BatchConfiguration {
  const supportBatchInstance: SupportBatchInstanceRecord =
    batch.supportBatchInstance ?? createDefaultSupportBatchInstance(batch);

  const postProcessing: SynthesisPostProcessingRecord =
    batch.postProcessing ?? createDefaultPostProcessingRecord(batch);

  // 1. Hydrate or normalize metalComponents (1..N, zero empty placeholder slots)
  let metalComponents: SynthesisMetalComponentRecord[] = [];
  if (batch.metalComponents && batch.metalComponents.length > 0) {
    metalComponents = batch.metalComponents
      .filter((c) => Boolean(c && (c.elementSymbol || c.precursorId)))
      .map((comp, idx) => {
        const order = idx + 1;
        const snapPrec = comp.precursorSnapshot?.precursorData;
        const catPrec = comp.precursorId
          ? precursors.find((p) => p.id === comp.precursorId) ?? null
          : null;
        const resolvedSymbol =
          comp.elementSymbol?.trim() ||
          snapPrec?.metalIdentity ||
          catPrec?.metalIdentity ||
          'Pt';
        const elRef = lookupElementReference(resolvedSymbol);
        return {
          ...comp,
          componentOrder: order,
          role: order === 1 ? 'primary' : comp.role === 'primary' ? 'co_adsorbate' : comp.role,
          elementSymbol: elRef?.symbol ?? resolvedSymbol,
          elementName: elRef?.name ?? (comp.elementName || resolvedSymbol),
          atomicWeightGPerMol:
            batch.scientificPlanningBasis?.revision === '10.4b' || batch.trials?.some(t => t.metalBalanceBasis)
              ? comp.atomicWeightGPerMol
              : elRef?.iupacAtomicWeightGPerMol ?? comp.atomicWeightGPerMol ?? null,
        };
      });
  }

  // If no metalComponents exist yet, seed Component 1 from legacy scalar precursor fields
  if (metalComponents.length === 0) {
    const snapPrec = batch.precursorSnapshot?.precursorData ?? null;
    const catPrec = batch.precursorId
      ? precursors.find((p) => p.id === batch.precursorId) ?? null
      : null;
    const resolvedSymbol =
      snapPrec?.metalIdentity || catPrec?.metalIdentity || 'Pt';
    const elRef = lookupElementReference(resolvedSymbol);
    metalComponents = [
      {
        id: 'comp-m1',
        componentOrder: 1,
        role: 'primary',
        elementSymbol: elRef?.symbol ?? resolvedSymbol,
        elementName: elRef?.name ?? resolvedSymbol,
        atomicWeightGPerMol: elRef?.iupacAtomicWeightGPerMol ?? null,
        precursorId: batch.precursorId,
        precursorSnapshot: batch.precursorSnapshot
          ? structuredClone(batch.precursorSnapshot)
          : catPrec
            ? makeSnapshotForPrecursor(catPrec)
            : null,
        precursorForm: 'solid_salt',
        stockSolutionConcPpm: null,
        targetRatioWrtM1: 1,
        plannedSurfaceDensityUmolM2: null,
        recordedSurfaceDensityUmolM2: null,
        plannedMetalLoadingWtPct: batch.plannedTargetMetalLoadingWtPct,
        recordedMetalLoadingWtPct: batch.actualMeasuredMetalLoadingWtPct,
        plannedPrecursorMassG: null,
        recordedPrecursorMassG: null,
        plannedInitialConcPpm: batch.plannedPrecursorConcPpm,
        recordedInitialConcPpm: batch.actualPrecursorConcPpm,
        provenance: batch.dataProvenance,
        verificationStatus:
          snapPrec?.verificationStatus ??
          catPrec?.verificationStatus ??
          'unverified',
        notes: '',
      },
    ];
  } else {
    // Keep Component 1 synchronized if legacy scalar fields were updated externally
    const c1 = metalComponents[0];
    if (
      batch.precursorId !== c1.precursorId &&
      batch.precursorId !== null &&
      c1.id === 'comp-m1'
    ) {
      const snapPrec = batch.precursorSnapshot?.precursorData;
      const catPrec = precursors.find((p) => p.id === batch.precursorId) ?? null;
      const sym = snapPrec?.metalIdentity || catPrec?.metalIdentity || c1.elementSymbol;
      const elRef = lookupElementReference(sym);
      metalComponents[0] = {
        ...c1,
        precursorId: batch.precursorId,
        precursorSnapshot:
          batch.precursorSnapshot ??
          (catPrec ? makeSnapshotForPrecursor(catPrec) : c1.precursorSnapshot),
        elementSymbol: elRef?.symbol ?? sym,
        elementName: elRef?.name ?? sym,
        atomicWeightGPerMol: elRef?.iupacAtomicWeightGPerMol ?? c1.atomicWeightGPerMol,
      };
    }
  }

  // 2. Hydrate or normalize trials (1..K, aligning componentRecords with active metalComponents)
  let trials: SynthesisTrialRecord[] = [];
  if (batch.trials && batch.trials.length > 0) {
    trials = batch.trials.map((trial, idx) => {
      const existingByCompId = new Map(
        (trial.componentRecords ?? []).map((cr) => [cr.componentId, cr])
      );
      const syncedComponentRecords: SynthesisTrialComponentRecord[] =
        metalComponents.map((comp) => {
          const existing = existingByCompId.get(comp.id);
          if (existing) {
            return {
              ...existing,
              elementSymbol: comp.elementSymbol,
            };
          }
          return createTrialComponentRecordForComponent(comp, batch.dataProvenance, {
            hydrateLegacyScalars: false,
          });
        });
      return {
        ...trial,
        trialNumber: idx + 1,
        componentRecords: syncedComponentRecords,
      };
    });
  } else {
    trials = [
      {
        id: 'trial-1',
        trialNumber: 1,
        trialLabel: 'Trial 1',
        status: 'Active',
        executedAt: '',
        supportMassG: batch.actualSupportMassG,
        solutionVolumeMl: batch.actualSolutionVolumeMl,
        initialPh: batch.actualInitialPh,
        finalPh: batch.actualFinalPh,
        associatedSampleIds: [],
        componentRecords: metalComponents.map((comp) =>
          createTrialComponentRecordForComponent(comp, batch.dataProvenance, {
            hydrateLegacyScalars: true,
          })
        ),
        postSynthesisTimestamp: '',
        observations: '',
        deviationNotes: '',
      },
    ];
  }

  // 3. Mirror Component 1 and canonical 'trial-1' back onto scalar BatchConfiguration fields for legacy readers
  // Strictly anchored to id === 'trial-1' so archiving, deleting, or reordering Trial 1 never transfers its values onto Trial 2+.
  const primaryComp = metalComponents[0];
  const canonicalTrial1 = trials.find((t) => t.id === 'trial-1') ?? null;
  const canonicalTrial1Comp = canonicalTrial1?.componentRecords.find(
    (cr) => cr.componentId === primaryComp?.id
  );

  return {
    ...batch,
    precursorId: primaryComp ? primaryComp.precursorId : batch.precursorId,
    precursorSnapshot: primaryComp
      ? primaryComp.precursorSnapshot
      : batch.precursorSnapshot,
    plannedTargetMetalLoadingWtPct:
      primaryComp?.plannedMetalLoadingWtPct ?? batch.plannedTargetMetalLoadingWtPct,
    actualMeasuredMetalLoadingWtPct:
      canonicalTrial1
        ? (canonicalTrial1Comp?.recordedWeightLoadingWtPct ??
          primaryComp?.recordedMetalLoadingWtPct ??
          batch.actualMeasuredMetalLoadingWtPct)
        : batch.actualMeasuredMetalLoadingWtPct,
    plannedPrecursorConcPpm:
      primaryComp?.plannedInitialConcPpm ?? batch.plannedPrecursorConcPpm,
    actualPrecursorConcPpm:
      primaryComp?.recordedInitialConcPpm ?? batch.actualPrecursorConcPpm,
    actualSupportMassG:
      canonicalTrial1 && canonicalTrial1.supportMassG !== undefined
        ? canonicalTrial1.supportMassG
        : batch.actualSupportMassG,
    actualSolutionVolumeMl:
      canonicalTrial1 && canonicalTrial1.solutionVolumeMl !== undefined
        ? canonicalTrial1.solutionVolumeMl
        : batch.actualSolutionVolumeMl,
    actualInitialPh:
      canonicalTrial1 && canonicalTrial1.initialPh !== undefined
        ? canonicalTrial1.initialPh
        : batch.actualInitialPh,
    actualFinalPh:
      canonicalTrial1 && canonicalTrial1.finalPh !== undefined
        ? canonicalTrial1.finalPh
        : batch.actualFinalPh,
    supportBatchInstance,
    postProcessing,
    metalComponents,
    trials,
  };
}

/**
 * Applies a partial `BatchConfiguration` patch while keeping scalar fields
 * and `metalComponents[0]` / `trials[0]` bidirectionally synchronized.
 */
export function applyBatchConfigurationPatch(
  currentBatch: BatchConfiguration,
  patch: Partial<BatchConfiguration>,
  precursors: Precursor[] = []
): BatchConfiguration {
  const base = ensureNormalizedSynthesisRecords(patch.scientificPlanningBasis ? { ...currentBatch, scientificPlanningBasis: patch.scientificPlanningBasis } : currentBatch, precursors);
  let nextComponents = patch.metalComponents
    ? [...patch.metalComponents]
    : [...(base.metalComponents ?? [])];
  let nextTrials = patch.trials ? [...patch.trials] : [...(base.trials ?? [])];

  if (!patch.metalComponents && nextComponents.length > 0) {
    const c0 = { ...nextComponents[0] };
    if ('precursorId' in patch) {
      c0.precursorId = patch.precursorId ?? null;
    }
    if ('precursorSnapshot' in patch) {
      c0.precursorSnapshot = patch.precursorSnapshot ?? null;
      const sym = patch.precursorSnapshot?.precursorData?.metalIdentity;
      if (sym) {
        const elRef = lookupElementReference(sym);
        c0.elementSymbol = elRef?.symbol ?? sym;
        c0.elementName = elRef?.name ?? sym;
        c0.atomicWeightGPerMol = elRef?.iupacAtomicWeightGPerMol ?? c0.atomicWeightGPerMol;
      }
    }
    if ('plannedTargetMetalLoadingWtPct' in patch) {
      c0.plannedMetalLoadingWtPct = patch.plannedTargetMetalLoadingWtPct ?? null;
    }
    if ('actualMeasuredMetalLoadingWtPct' in patch) {
      c0.recordedMetalLoadingWtPct = patch.actualMeasuredMetalLoadingWtPct ?? null;
    }
    if ('plannedPrecursorConcPpm' in patch) {
      c0.plannedInitialConcPpm = patch.plannedPrecursorConcPpm ?? null;
    }
    if ('actualPrecursorConcPpm' in patch) {
      c0.recordedInitialConcPpm = patch.actualPrecursorConcPpm ?? null;
    }
    nextComponents[0] = c0;
  }

  if (!patch.trials && nextTrials.length > 0) {
    const canonicalIdx = nextTrials.findIndex((t) => t.id === 'trial-1');
    if (canonicalIdx >= 0) {
      const t0 = { ...nextTrials[canonicalIdx] };
      if ('actualSupportMassG' in patch) {
        t0.supportMassG = patch.actualSupportMassG ?? null;
      }
      if ('actualSolutionVolumeMl' in patch) {
        t0.solutionVolumeMl = patch.actualSolutionVolumeMl ?? null;
      }
      if ('actualInitialPh' in patch) {
        t0.initialPh = patch.actualInitialPh ?? null;
      }
      if ('actualFinalPh' in patch) {
        t0.finalPh = patch.actualFinalPh ?? null;
      }
      if ('actualMeasuredMetalLoadingWtPct' in patch && t0.componentRecords.length > 0) {
        const nextCompRecs = [...t0.componentRecords];
        nextCompRecs[0] = {
          ...nextCompRecs[0],
          recordedWeightLoadingWtPct: patch.actualMeasuredMetalLoadingWtPct ?? null,
        };
        t0.componentRecords = nextCompRecs;
      }
      nextTrials[canonicalIdx] = t0;
    }
  }

  const nextPostProcessing = patch.postProcessing
    ? patch.postProcessing
    : 'dryingNotes' in patch && base.postProcessing
      ? {
          ...base.postProcessing,
          ambientDryingDescription:
            patch.dryingNotes ?? base.postProcessing.ambientDryingDescription,
        }
      : base.postProcessing;

  return ensureNormalizedSynthesisRecords(
    {
      ...base,
      ...patch,
      metalComponents: nextComponents,
      trials: nextTrials,
      postProcessing: nextPostProcessing,
    },
    precursors
  );
}

/**
 * Formats a clean catalyst shorthand identity (e.g., 'Pt/SiO2', 'Co-Cu/SiO2 (Aerosil)', 'Pt-Pd-Au/γ-Al2O3')
 * without ever emitting '0', 'Co0/SiO2', 'Co-0-', '#N/A', or '#VALUE!'.
 */
export function formatCatalystShorthandIdentity(
  batch: BatchConfiguration,
  supports: Support[] = [],
  precursors: Precursor[] = []
): string {
  if (batch.customCatalystShorthand && batch.customCatalystShorthand.trim()) {
    return batch.customCatalystShorthand.trim();
  }
  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const symbols = normalized.metalComponents
    ?.map((c) => c.elementSymbol?.trim())
    .filter((s): s is string => Boolean(s && s !== '0'));
  const metalPart = symbols && symbols.length > 0 ? symbols.join('-') : 'Unassigned';
  const supportData =
    normalized.supportSnapshot?.supportData ??
    (normalized.supportId
      ? supports.find((s) => s.id === normalized.supportId) ?? null
      : null);
  const supportComp = supportData?.composition?.trim() || 'Support';
  const lotBadge = normalized.supportBatchInstance?.batchNo?.trim()
    ? ` [${normalized.supportBatchInstance.batchNo.trim()}]`
    : '';
  return `${metalPart}/${supportComp}${lotBadge}`;
}

export interface AddSynthesisMetalComponentInput {
  elementSymbol?: string;
  precursorId?: string | null;
  precursorForm?: PrecursorPhysicalForm;
  stockSolutionConcPpm?: number | null;
  role?: 'primary' | 'co_adsorbate' | 'promoter';
  targetRatioWrtM1?: number | null;
  plannedMetalLoadingWtPct?: number | null;
  plannedSurfaceDensityUmolM2?: number | null;
  plannedPrecursorMassG?: number | null;
  plannedInitialConcPpm?: number | null;
}

export function addSynthesisMetalComponent(
  batch: BatchConfiguration,
  precursorsOrInput?: Precursor[] | AddSynthesisMetalComponentInput,
  inputOrPrecursors?: AddSynthesisMetalComponentInput | Precursor[]
): BatchConfiguration {
  const precursors: Precursor[] = Array.isArray(precursorsOrInput)
    ? precursorsOrInput
    : Array.isArray(inputOrPrecursors)
      ? inputOrPrecursors
      : [];
  const input: AddSynthesisMetalComponentInput =
    !Array.isArray(precursorsOrInput) && precursorsOrInput
      ? precursorsOrInput
      : !Array.isArray(inputOrPrecursors) && inputOrPrecursors
        ? inputOrPrecursors
        : {};

  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const current = normalized.metalComponents ?? [];
  const nextOrder = current.length + 1;

  const matchedPrecursor = input.precursorId
    ? precursors.find((p) => p.id === input.precursorId) ?? null
    : input.elementSymbol
      ? precursors.find(
          (p) =>
            p.metalIdentity.toLowerCase() ===
            input.elementSymbol!.trim().toLowerCase()
        ) ?? null
      : null;

  const symbol =
    input.elementSymbol?.trim() ||
    matchedPrecursor?.metalIdentity ||
    (nextOrder === 2 ? 'Pd' : nextOrder === 3 ? 'Au' : 'Cu');
  const elRef = lookupElementReference(symbol);

  const newComp: SynthesisMetalComponentRecord = {
    id: `comp-m${nextOrder}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    componentOrder: nextOrder,
    role: input.role ?? (nextOrder === 1 ? 'primary' : 'co_adsorbate'),
    elementSymbol: elRef?.symbol ?? symbol,
    elementName: elRef?.name ?? symbol,
    atomicWeightGPerMol: elRef?.iupacAtomicWeightGPerMol ?? null,
    precursorId: matchedPrecursor ? matchedPrecursor.id : (input.precursorId ?? null),
    precursorSnapshot: matchedPrecursor
      ? makeSnapshotForPrecursor(matchedPrecursor)
      : null,
    precursorForm: input.precursorForm ?? 'solid_salt',
    stockSolutionConcPpm: input.stockSolutionConcPpm ?? null,
    targetRatioWrtM1: input.targetRatioWrtM1 ?? (nextOrder === 1 ? 1 : null),
    plannedSurfaceDensityUmolM2: input.plannedSurfaceDensityUmolM2 ?? null,
    recordedSurfaceDensityUmolM2: null,
    plannedMetalLoadingWtPct: input.plannedMetalLoadingWtPct ?? null,
    recordedMetalLoadingWtPct: null,
    plannedPrecursorMassG: input.plannedPrecursorMassG ?? null,
    recordedPrecursorMassG: null,
    plannedInitialConcPpm: input.plannedInitialConcPpm ?? null,
    recordedInitialConcPpm: null,
    provenance: normalized.dataProvenance,
    verificationStatus: matchedPrecursor?.verificationStatus ?? 'unverified',
    notes: '',
  };

  return ensureNormalizedSynthesisRecords(
    {
      ...normalized,
      metalComponents: [...current, newComp],
    },
    precursors
  );
}

export function updateSynthesisMetalComponent(
  batch: BatchConfiguration,
  componentId: string,
  patch: Partial<SynthesisMetalComponentRecord>,
  precursors: Precursor[]
): BatchConfiguration {
  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const current = normalized.metalComponents ?? [];

  const nextComponents = current.map((comp) => {
    if (comp.id !== componentId) return comp;
    let updated: SynthesisMetalComponentRecord = { ...comp, ...patch };

    // If precursorId changed, capture a fresh immutable MaterialSnapshot and sync elementSymbol
    if (patch.precursorId !== undefined && patch.precursorId !== comp.precursorId) {
      if (patch.precursorId === null) {
        updated.precursorSnapshot = null;
      } else {
        const catPrec = precursors.find((p) => p.id === patch.precursorId) ?? null;
        if (catPrec) {
          updated.precursorSnapshot = makeSnapshotForPrecursor(catPrec);
          updated.elementSymbol = catPrec.metalIdentity;
          updated.verificationStatus = catPrec.verificationStatus;
        }
      }
    }

    // If elementSymbol changed, refresh elementName and atomicWeightGPerMol
    if (
      patch.elementSymbol !== undefined ||
      (patch.precursorId !== undefined && patch.precursorId !== comp.precursorId)
    ) {
      const elRef = lookupElementReference(updated.elementSymbol);
      if (elRef) {
        updated.elementSymbol = elRef.symbol;
        updated.elementName = elRef.name;
        updated.atomicWeightGPerMol = elRef.iupacAtomicWeightGPerMol;
      }
    }

    return updated;
  });

  // Also synchronize any recorded loading/surface density edits on Component 1 to canonical 'trial-1' only
  const primaryComp = nextComponents[0];
  let nextTrials = normalized.trials ?? [];
  if (primaryComp && primaryComp.id === componentId && nextTrials.length > 0) {
    nextTrials = nextTrials.map((t) => {
      if (t.id !== 'trial-1') return t;
      return {
        ...t,
        componentRecords: t.componentRecords.map((cr) => {
          if (cr.componentId !== componentId) return cr;
          return {
            ...cr,
            elementSymbol: primaryComp.elementSymbol,
            recordedWeightLoadingWtPct:
              patch.recordedMetalLoadingWtPct !== undefined
                ? patch.recordedMetalLoadingWtPct
                : cr.recordedWeightLoadingWtPct,
            recordedSurfaceDensityUmolM2:
              patch.recordedSurfaceDensityUmolM2 !== undefined
                ? patch.recordedSurfaceDensityUmolM2
                : cr.recordedSurfaceDensityUmolM2,
          };
        }),
      };
    });
  }

  return ensureNormalizedSynthesisRecords(
    {
      ...normalized,
      metalComponents: nextComponents,
      trials: nextTrials,
    },
    precursors
  );
}

export function removeSynthesisMetalComponent(
  batch: BatchConfiguration,
  componentId: string,
  precursors: Precursor[] = []
): BatchConfiguration {
  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const current = normalized.metalComponents ?? [];
  if (current.length <= 1) {
    return normalized;
  }
  const filtered = current.filter((c) => c.id !== componentId);
  const nextTrials = (normalized.trials ?? []).map((t) => ({
    ...t,
    componentRecords: t.componentRecords.filter(
      (cr) => cr.componentId !== componentId
    ),
  }));

  return ensureNormalizedSynthesisRecords(
    {
      ...normalized,
      metalComponents: filtered,
      trials: nextTrials,
    },
    precursors
  );
}

export interface AddSynthesisTrialInput {
  trialLabel?: string;
  supportMassG?: number | null;
  solutionVolumeMl?: number | null;
  initialPh?: number | null;
}

export function addSynthesisTrial(
  batch: BatchConfiguration,
  precursorsOrInput?: Precursor[] | AddSynthesisTrialInput,
  inputOrPrecursors?: AddSynthesisTrialInput | Precursor[]
): { batch: BatchConfiguration; createdTrialId: string } {
  const precursors: Precursor[] = Array.isArray(precursorsOrInput)
    ? precursorsOrInput
    : Array.isArray(inputOrPrecursors)
      ? inputOrPrecursors
      : [];
  const input: AddSynthesisTrialInput | undefined =
    !Array.isArray(precursorsOrInput) && precursorsOrInput
      ? precursorsOrInput
      : !Array.isArray(inputOrPrecursors) && inputOrPrecursors
        ? inputOrPrecursors
        : undefined;

  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const currentTrials = normalized.trials ?? [];
  const nextNum = currentTrials.length + 1;
  const createdTrialId = `trial-${nextNum}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const newTrial: SynthesisTrialRecord = {
    id: createdTrialId,
    trialNumber: nextNum,
    trialLabel: input?.trialLabel?.trim() || `Trial ${nextNum}`,
    status: 'Active',
    executedAt: '',
    supportMassG:
      input?.supportMassG !== undefined ? input.supportMassG : null,
    solutionVolumeMl:
      input?.solutionVolumeMl !== undefined ? input.solutionVolumeMl : null,
    initialPh:
      input?.initialPh !== undefined ? input.initialPh : null,
    finalPh: null,
    associatedSampleIds: [],
    componentRecords: (normalized.metalComponents ?? []).map((comp) => ({
      componentId: comp.id,
      elementSymbol: comp.elementSymbol,
      initialMeasurementIds: [],
      finalMeasurementIds: [],
      linkedSurveyMeasurementId: null,
      recordedDepositionMg: null,
      recordedSurfaceDensityUmolM2: null,
      recordedWeightLoadingWtPct: null,
      recordedCompositionRatio: null,
      recordedRatioBasisLabel: comp.componentOrder === 1 ? 'Reference (M1)' : 'wrt M1',
      provenance: normalized.dataProvenance,
      notes: '',
    })),
    postSynthesisTimestamp: '',
    observations: '',
    deviationNotes: '',
  };

  return {
    batch: ensureNormalizedSynthesisRecords(
      {
        ...normalized,
        trials: [...currentTrials, newTrial],
      },
      precursors
    ),
    createdTrialId,
  };
}

/**
 * Duplicates a trial's structural setup (component slots, target ratio basis)
 * while strictly clearing all measured values, timestamps, sample associations,
 * and analytical measurement associations (§9: "Duplicating a trial structure
 * must not silently duplicate its measured values").
 */
export function duplicateSynthesisTrialStructure(
  batch: BatchConfiguration,
  sourceTrialId: string,
  precursors: Precursor[] = []
): { batch: BatchConfiguration; duplicatedTrialId: string } {
  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const currentTrials = normalized.trials ?? [];
  const source =
    currentTrials.find((t) => t.id === sourceTrialId) ?? currentTrials[0];
  if (!source) {
    return {
      batch: normalized,
      duplicatedTrialId: currentTrials[0]?.id ?? 'trial-1',
    };
  }

  const nextNum = currentTrials.length + 1;
  const duplicatedTrialId = `trial-${nextNum}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const structuralCopy: SynthesisTrialRecord = {
    id: duplicatedTrialId,
    trialNumber: nextNum,
    trialLabel: `Trial ${nextNum} (Structure from ${source.trialLabel})`,
    status: 'Active',
    executedAt: '',
    supportMassG: null,
    solutionVolumeMl: null,
    initialPh: null,
    finalPh: null,
    associatedSampleIds: [],
    componentRecords: source.componentRecords.map((cr) => ({
      componentId: cr.componentId,
      elementSymbol: cr.elementSymbol,
      initialMeasurementIds: [],
      finalMeasurementIds: [],
      linkedSurveyMeasurementId: null,
      recordedDepositionMg: null,
      recordedSurfaceDensityUmolM2: null,
      recordedWeightLoadingWtPct: null,
      recordedCompositionRatio: null,
      recordedRatioBasisLabel: cr.recordedRatioBasisLabel,
      provenance: normalized.dataProvenance,
      notes: '',
    })),
    postSynthesisTimestamp: '',
    observations: '',
    deviationNotes: '',
  };

  return {
    batch: ensureNormalizedSynthesisRecords(
      {
        ...normalized,
        trials: [...currentTrials, structuralCopy],
      },
      precursors
    ),
    duplicatedTrialId,
  };
}

export function updateSynthesisTrial(
  batch: BatchConfiguration,
  trialId: string,
  patch: Partial<
    Pick<
      SynthesisTrialRecord,
      | 'trialLabel'
      | 'status'
      | 'executedAt'
      | 'supportMassG'
      | 'solutionVolumeMl'
      | 'initialPh'
      | 'finalPh'
      | 'associatedSampleIds'
      | 'postSynthesisTimestamp'
      | 'observations'
      | 'deviationNotes'
      | 'temperatureC'
      | 'contactTimeMin'
      | 'agitationRpm'
      | 'metalBalanceBasis'
    >
  >,
  precursors: Precursor[] = []
): BatchConfiguration {
  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const nextTrials = (normalized.trials ?? []).map((t) =>
    t.id === trialId ? { ...t, ...patch } : t
  );
  return ensureNormalizedSynthesisRecords(
    {
      ...normalized,
      trials: nextTrials,
    },
    precursors
  );
}

export function updateSynthesisTrialComponent(
  batch: BatchConfiguration,
  trialId: string,
  componentId: string,
  patch: Partial<SynthesisTrialComponentRecord>,
  precursors: Precursor[] = []
): BatchConfiguration {
  const normalized = ensureNormalizedSynthesisRecords(batch, precursors);
  const nextTrials = (normalized.trials ?? []).map((t) => {
    if (t.id !== trialId) return t;
    return {
      ...t,
      componentRecords: t.componentRecords.map((cr) =>
        cr.componentId === componentId ? { ...cr, ...patch } : cr
      ),
    };
  });

  // Also mirror canonical 'trial-1' / Component 1 recorded weight loading and surface density onto Component 1
  const isCanonicalTrial1 = trialId === 'trial-1';
  const isFirstComp = normalized.metalComponents?.[0]?.id === componentId;
  let nextComponents = normalized.metalComponents ?? [];
  if (isCanonicalTrial1 && isFirstComp) {
    nextComponents = nextComponents.map((c, idx) =>
      idx === 0
        ? {
            ...c,
            recordedMetalLoadingWtPct:
              patch.recordedWeightLoadingWtPct !== undefined
                ? patch.recordedWeightLoadingWtPct
                : c.recordedMetalLoadingWtPct,
            recordedSurfaceDensityUmolM2:
              patch.recordedSurfaceDensityUmolM2 !== undefined
                ? patch.recordedSurfaceDensityUmolM2
                : c.recordedSurfaceDensityUmolM2,
          }
        : c
    );
  }

  return ensureNormalizedSynthesisRecords(
    {
      ...normalized,
      metalComponents: nextComponents,
      trials: nextTrials,
    },
    precursors
  );
}

/**
 * Integrated Measurement Row projecting authoritative Analytical Data and Survey Data
 * records onto a Trial + Metal Component + Stage without duplicating editable values (§10).
 */
export interface IntegratedTrialMeasurementRow {
  rowKey: string;
  experimentUuid: string;
  trialId: string;
  trialLabel: string;
  trialStatus: SynthesisTrialStatus;
  componentId: string;
  componentOrder: number;
  elementSymbol: string;
  stage: 'Initial' | 'Final';
  sourceKind: 'analytical_session' | 'survey_dataset';
  sourceParentId: string;
  sourceSessionOrDatasetId: string;
  sourceSessionOrDatasetLabel: string;
  analyticalSourceLabel: string;
  measurementMethod: string;
  sourceMeasurementId: string;
  sampleId: string;
  sampleIdentifier: string;
  linkedSurveySampleId: string;
  replicateId: string;
  recordedValue: number | null;
  effectiveValue: number | null;
  dilutionFactor: number | null;
  reportedValueBasis: ReportedValueBasis;
  basisNormalizedToUndiluted: boolean;
  basisAmbiguous: boolean;
  originalValueToken: string | null;
  suppliedLimitValue: number | null;
  suppliedLimitType: string | null;
  unit: string;
  qualifier: MeasurementValueQualifier;
  qualityStatus: MeasurementQualityStatus;
  provenance: DataProvenance;
  reviewStatus: AnalyticalReviewStatus | 'Unreviewed';
  isExplicitlyAssociated: boolean;
  /** Actual source context, retained even when a persisted association is invalid. */
  sourceAnalyte?: string;
  sourceStage?: string;
  sourceExists?: boolean;
  associationIssue?: string | null;
  associationIssueKind?: 'source_missing' | 'sample_anchor_missing' | 'context';
  selectionNote?: string | null;
}

/**
 * Extracts a conservative sample identity stem for replicate grouping.
 * - Identical sampleIds (e.g., ICP-UPT04-INIT R1 & R2) always share the same stem.
 * - Explicit replicate/aliquot suffixes (-R1/-R2, _Rep1/_Rep2, -I1/-I2, -F1/-F2, -Dup1/-Dup2)
 *   strip to a common stem so true replicates of one sample aggregate cleanly.
 * - Distinct numbered sample IDs (e.g., UPT-04 vs UPT-05, ICP-UPT04-FIN vs ICP-UPT05-FIN,
 *   SAMP-A vs SAMP-B) keep distinct stems and are blocked from silent cross-sample averaging.
 */
function extractSampleReplicateStem(sampleId: string): string {
  const cleaned = sampleId.trim().toLowerCase();
  if (!cleaned) return '';
  // Strip explicit replicate suffix tokens (-R1, _Rep2, -Aliquot1, -Inj2, -Dup1, -Trip3)
  const strippedExplicit = cleaned.replace(
    /[-_\s]+(?:r|rep|repl|replicate|aliquot|inj|dup|trip)\d+[a-z]?$/i,
    ''
  );
  if (strippedExplicit && strippedExplicit !== cleaned) {
    return strippedExplicit;
  }
  // Strip explicit stage-replicate index (-I1/-I2, -F1/-F2)
  const stageRepMatch = cleaned.match(/^(.+[-_\s][if])\d+$/i);
  if (stageRepMatch && stageRepMatch[1]) {
    return stageRepMatch[1];
  }
  return cleaned;
}

export function analyteMatchesSymbol(analyteStr: string, elementSymbol: string): boolean {
  const normAnalyte = analyteStr.trim().toLowerCase();
  const normSym = elementSymbol.trim().toLowerCase();
  if (!normAnalyte || !normSym) return false;
  if (normAnalyte === normSym) return true;
  // Match e.g. 'Pt (214.423 nm)' or 'Co 228.616'
  const firstToken = normAnalyte.split(/[\s(/-]+/)[0];
  return firstToken === normSym;
}

/** A recorded parent link or an identical sample ID establishes context; label suffixes do not. */
function measurementSampleContext(row: Pick<IntegratedTrialMeasurementRow, 'linkedSurveySampleId' | 'sampleId'>): string {
  return row.linkedSurveySampleId?.trim().toLowerCase() || row.sampleId.trim().toLowerCase();
}

export function analyticalMethodIdentity(session: AnalyticalSession): string {
  const technique = session.technique?.trim();
  if (!technique) return '';
  const method = technique === 'Other' ? session.customTechniqueName?.trim() || '' : technique;
  if (!method || /^(unknown|unspecified|other|analytical)$/i.test(method)) return '';
  const reference = session.methodReference?.trim();
  if (reference && /^(unknown|unspecified)$/i.test(reference)) return '';
  return reference ? `${method} · ${reference}` : method;
}

export function validateTrialMeasurementAssociation(
  experiment: Experiment, trial: SynthesisTrialRecord, component: SynthesisMetalComponentRecord,
  session: AnalyticalSession, measurement: InstrumentMeasurement, stage: 'Initial' | 'Final'
): string | null {
  if (session.experimentUuid !== experiment.uuid) return 'Source session belongs to a different experiment.';
  if (measurement.sessionId && measurement.sessionId !== session.id) return 'Source measurement belongs to a different analytical session.';
  if (!analyteMatchesSymbol(measurement.analyte, component.elementSymbol))
    return `Source analyte ${measurement.analyte || '(missing)'} does not match component ${component.elementSymbol}.`;
  if (measurement.analyteId) {
    const analyte = (session.analytes ?? []).find(a => a.id === measurement.analyteId);
    if (!analyte || !analyteMatchesSymbol(analyte.symbol, component.elementSymbol))
      return 'Source analyte reference is missing or inconsistent with the component.';
  }
  if (measurement.stage !== stage) return `Source stage ${measurement.stage || '(missing)'} does not match associated ${stage} stage.`;
  const sampleIds = new Set((trial.associatedSampleIds ?? []).map(s => s.trim().toLowerCase()).filter(Boolean));
  if (sampleIds.size && !sampleIds.has(measurement.sampleId.trim().toLowerCase()) &&
      !sampleIds.has(measurement.linkedSurveySampleId?.trim().toLowerCase()))
    return 'Source sample is outside this trial’s associated sample context.';
  return null;
}

export function buildIntegratedTrialMeasurementRows(
  experiment: Experiment,
  options?: {
    trialIdFilter?: string | 'all';
    componentIdFilter?: string | 'all';
    includeArchivedTrials?: boolean;
  }
): IntegratedTrialMeasurementRow[] {
  const legacy = usesLegacySynthesisProjection(experiment);
  const normalizedBatch = ensureNormalizedSynthesisRecords(experiment.batch);
  const trials = (normalizedBatch.trials ?? []).filter(
    (t) => options?.includeArchivedTrials || t.status === 'Active'
  );
  const components = normalizedBatch.metalComponents ?? [];
  const compMap = new Map(components.map((c) => [c.id, c]));

  // Index all authoritative InstrumentMeasurements across AnalyticalSessions
  const allAnalyticalSessions: AnalyticalSession[] =
    experiment.analyticalSessions ?? [];
  const measurementIdCounts = new Map<string, number>();
  const instMap = new Map<
    string,
    { session: AnalyticalSession; measurement: InstrumentMeasurement }
  >();
  for (const session of allAnalyticalSessions) {
    for (const m of session.sampleMeasurements ?? []) {
      measurementIdCounts.set(m.id, (measurementIdCounts.get(m.id) ?? 0) + 1);
      instMap.set(m.id, { session, measurement: m });
    }
  }

  // Index all authoritative SurveyMeasurements across SurveyDatasets
  const surveyMap = new Map<
    string,
    { datasetId: string; datasetLabel: string; measurement: SurveyMeasurement; analyte: string }
  >();
  for (const ds of experiment.surveyDatasets ?? []) {
    for (const sm of ds.measurements ?? []) {
      surveyMap.set(sm.id, {
        datasetId: ds.id,
        datasetLabel: `${ds.datasetId} (${ds.title})`,
        measurement: sm,
          analyte: ds.precursorSnapshot?.precursorData?.metalIdentity || '',
      });
    }
  }

  const rows: IntegratedTrialMeasurementRow[] = [];

  const missingAssociationRow = (trial: SynthesisTrialRecord, comp: SynthesisMetalComponentRecord,
    stage: 'Initial' | 'Final', id: string, reason: string,
    kind: 'source_missing' | 'sample_anchor_missing'): IntegratedTrialMeasurementRow => ({
    rowKey: `${trial.id}:${comp.id}:${stage}:unresolved:${id}`, experimentUuid: experiment.uuid,
    trialId: trial.id, trialLabel: trial.trialLabel, trialStatus: trial.status,
    componentId: comp.id, componentOrder: comp.componentOrder, elementSymbol: comp.elementSymbol, stage,
    sourceKind: 'analytical_session', sourceParentId: experiment.activeAnalyticalSessionId || '',
    sourceSessionOrDatasetId: experiment.activeAnalyticalSessionId || '',
    sourceSessionOrDatasetLabel: 'Unresolved association', analyticalSourceLabel: 'Unresolved association',
    measurementMethod: '', sourceMeasurementId: id, sampleId: '', sampleIdentifier: '', linkedSurveySampleId: '',
    replicateId: '', recordedValue: null, effectiveValue: null, dilutionFactor: null,
    reportedValueBasis: 'unspecified', basisNormalizedToUndiluted: false, basisAmbiguous: false,
    originalValueToken: null, suppliedLimitValue: null, suppliedLimitType: null, unit: '',
    qualifier: 'missing', qualityStatus: 'pending', provenance: 'unavailable', reviewStatus: 'Unreviewed',
    isExplicitlyAssociated: kind === 'source_missing', sourceExists: false, associationIssue: reason,
    associationIssueKind: kind,
  });

  for (const trial of trials) {
    if (
      options?.trialIdFilter &&
      options.trialIdFilter !== 'all' &&
      trial.id !== options.trialIdFilter
    ) {
      continue;
    }

    for (const cr of trial.componentRecords) {
      if (
        options?.componentIdFilter &&
        options.componentIdFilter !== 'all' &&
        cr.componentId !== options.componentIdFilter
      ) {
        continue;
      }
      const comp = compMap.get(cr.componentId);
      if (!comp) continue;

      const explicitInitialIds = new Set(cr.initialMeasurementIds ?? []);
      const explicitFinalIds = new Set(cr.finalMeasurementIds ?? []);

      // If explicit IDs are associated, project them; otherwise on canonical 'trial-1' project
      // a sample-coherent set of matching analyte Initial/Final measurements from the active analytical session
      // (never silently pooling distinct samples such as UPT-04, UPT-04B, UPT-05 together).
      const useAutoDiscovery =
        trial.id === 'trial-1' &&
        explicitInitialIds.size === 0 &&
        explicitFinalIds.size === 0 && (legacy || !cr.linkedSurveyMeasurementId);

      const activeSession = useAutoDiscovery
        ? (allAnalyticalSessions.find(
            (s) => s.id === experiment.activeAnalyticalSessionId
          ) ?? allAnalyticalSessions[0] ?? null)
        : null;

      // Determine sample anchor for auto-discovery so Initial and Final come from the same coherent sample
      const associatedIdSet = new Set(
        (trial.associatedSampleIds ?? [])
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );
      let autoAnchorSurveySampleId: string | null = null;
      let autoAnchorSampleContext: string | null = null;
      if (useAutoDiscovery && activeSession && associatedIdSet.size === 0) {
        const firstMatchingInit = (activeSession.sampleMeasurements ?? []).find(
          (m) =>
            m.stage === 'Initial' &&
            analyteMatchesSymbol(m.analyte, comp.elementSymbol) &&
            m.qualityStatus !== 'excluded_by_user'
        );
        if (firstMatchingInit?.linkedSurveySampleId?.trim()) {
          autoAnchorSurveySampleId = firstMatchingInit.linkedSurveySampleId
            .trim()
            .toLowerCase();
        }
        if (firstMatchingInit) autoAnchorSampleContext = measurementSampleContext(firstMatchingInit);
      }

      for (const stage of ['Initial', 'Final'] as const) {
        const targetExplicitIds =
          stage === 'Initial' ? explicitInitialIds : explicitFinalIds;

        const matchedInstEntries: Array<{
          session: AnalyticalSession;
          measurement: InstrumentMeasurement;
          isExplicit: boolean;
        }> = [];

        for (const id of targetExplicitIds) {
          const found = instMap.get(id);
          if (found) {
            matchedInstEntries.push({ ...found, isExplicit: true });
          } else if (!legacy) {
            rows.push(missingAssociationRow(trial, comp, stage, id,
              `Associated source ${id} is missing from this experiment.`, 'source_missing'));
          }
        }

        if (useAutoDiscovery && activeSession) {
          const stageCandidates = (activeSession.sampleMeasurements ?? []).filter(
            (m) =>
              m.stage === stage &&
              analyteMatchesSymbol(m.analyte, comp.elementSymbol)
          );
          let scopedCandidates = stageCandidates;
          if (!legacy && (associatedIdSet.size > 0 || autoAnchorSampleContext)) {
            scopedCandidates = stageCandidates.filter(m => associatedIdSet.size > 0
              ? associatedIdSet.has(m.sampleId.trim().toLowerCase()) || associatedIdSet.has(m.linkedSurveySampleId?.trim().toLowerCase())
              : measurementSampleContext(m) === autoAnchorSampleContext);
            if (!scopedCandidates.length) rows.push(missingAssociationRow(trial, comp, stage, '',
              `No ${stage} measurement matches the required trial/sample anchor.`, 'sample_anchor_missing'));
          } else if (associatedIdSet.size > 0) {
            scopedCandidates = stageCandidates.filter(
              (m) =>
                associatedIdSet.has(m.sampleId.trim().toLowerCase()) ||
                (m.linkedSurveySampleId?.trim() &&
                  associatedIdSet.has(
                    m.linkedSurveySampleId.trim().toLowerCase()
                  ))
            );
          } else if (autoAnchorSurveySampleId) {
            const matchedToAnchor = stageCandidates.filter(
              (m) =>
                m.linkedSurveySampleId?.trim().toLowerCase() ===
                autoAnchorSurveySampleId
            );
            if (matchedToAnchor.length > 0) {
              scopedCandidates = matchedToAnchor;
            }
          } else if (stageCandidates.length > 1) {
            // Without an explicit survey-sample anchor, prevent auto-discovery from mixing unrelated samples
            const firstValid =
              stageCandidates.find((m) => m.qualityStatus !== 'excluded_by_user') ??
              stageCandidates[0];
            const firstLinked = firstValid.linkedSurveySampleId?.trim().toLowerCase();
            const firstStem = extractSampleReplicateStem(firstValid.sampleId);
            scopedCandidates = stageCandidates.filter((m) => {
              if (firstLinked && m.linkedSurveySampleId?.trim()) {
                return (
                  m.linkedSurveySampleId.trim().toLowerCase() === firstLinked
                );
              }
              return extractSampleReplicateStem(m.sampleId) === firstStem;
            });
          }

          for (const m of scopedCandidates) {
            matchedInstEntries.push({
              session: activeSession,
              measurement: m,
              isExplicit: false,
            });
          }
        }

        for (const { session, measurement, isExplicit } of matchedInstEntries) {
          const effectiveQual = resolveEffectiveMeasurementQualifier(measurement);
          const reviewRec = (session.reviewRecords ?? []).find(
            (r) => r.recordId === measurement.id
          );
          const sourceLabel = `${session.sessionId} (${session.technique})`;
          const basis: ReportedValueBasis =
            measurement.reportedValueBasis ?? 'unspecified';
          const rawDf = measurement.dilutionFactor;
          const hasPositiveDf =
            rawDf !== null && Number.isFinite(rawDf) && rawDf > 0;

          let effectiveValue: number | null = null;
          let basisNormalizedToUndiluted = false;
          let basisAmbiguous = false;

          if (
            measurement.reportedConc !== null &&
            Number.isFinite(measurement.reportedConc)
          ) {
            if (basis === 'already_dilution_corrected') {
              effectiveValue = measurement.reportedConc;
              basisNormalizedToUndiluted = true;
            } else if (basis === 'as_measured_diluted') {
              if (hasPositiveDf) {
                effectiveValue = legacy
                  ? Number((measurement.reportedConc * (rawDf as number)).toFixed(6))
                  : measurement.reportedConc * (rawDf as number);
                basisNormalizedToUndiluted = true;
              } else {
                effectiveValue = null;
                basisAmbiguous = true;
              }
            } else {
              // basis === 'unspecified'
              if (hasPositiveDf && rawDf !== 1) {
                // Ambiguous: dilution factor != 1 provided without specifying whether value is diluted or already corrected
                effectiveValue = null;
                basisAmbiguous = true;
              } else {
                effectiveValue = measurement.reportedConc;
              }
            }
          }

          rows.push({
            rowKey: `${trial.id}:${comp.id}:${stage}:inst:${measurement.id}`,
            experimentUuid: experiment.uuid,
            trialId: trial.id,
            trialLabel: trial.trialLabel,
            trialStatus: trial.status,
            componentId: comp.id,
            componentOrder: comp.componentOrder,
            elementSymbol: comp.elementSymbol,
            stage,
            sourceKind: 'analytical_session',
            sourceParentId: session.id,
            sourceSessionOrDatasetId: session.id,
            sourceSessionOrDatasetLabel: sourceLabel,
            analyticalSourceLabel: sourceLabel,
            measurementMethod: legacy ? session.technique || 'Analytical' : analyticalMethodIdentity(session),
            sourceMeasurementId: measurement.id,
            sampleId: measurement.sampleId,
            sampleIdentifier: measurement.sampleId,
            linkedSurveySampleId: measurement.linkedSurveySampleId?.trim() || '',
            replicateId: measurement.replicateId || 'R1',
            recordedValue: measurement.reportedConc,
            effectiveValue,
            dilutionFactor: rawDf ?? null,
            reportedValueBasis: basis,
            basisNormalizedToUndiluted,
            basisAmbiguous,
            originalValueToken: measurement.originalValueToken ?? null,
            suppliedLimitValue: measurement.suppliedLimitValue ?? null,
            suppliedLimitType: measurement.suppliedLimitType ?? null,
            unit: measurement.concUnit || 'ppm',
            qualifier: effectiveQual,
            qualityStatus: measurement.qualityStatus,
            provenance: measurement.provenance,
            reviewStatus: reviewRec?.status ?? 'Unreviewed',
            isExplicitlyAssociated: isExplicit,
            sourceAnalyte: measurement.analyte,
            sourceStage: measurement.stage,
            sourceExists: true,
            associationIssue: legacy ? null : (measurementIdCounts.get(measurement.id) ?? 0) > 1
              ? 'Source measurement identifier is ambiguous within this experiment.'
              : validateTrialMeasurementAssociation(experiment, trial, comp, session, measurement, stage),
            selectionNote: !isExplicit ? `Auto-discovered within sample anchor ${autoAnchorSampleContext || [...associatedIdSet].join(', ') || '(unpaired)'}.` : null,
          });
        }

        // Also project linked SurveyMeasurement if explicitly linked
        if (cr.linkedSurveyMeasurementId) {
          const foundSurvey = surveyMap.get(cr.linkedSurveyMeasurementId);
          if (foundSurvey) {
            const sm = foundSurvey.measurement;
            const val =
              stage === 'Initial' ? sm.initialConcPpm : sm.finalConcPpm;
            rows.push({
              rowKey: `${trial.id}:${comp.id}:${stage}:survey:${sm.id}`,
              experimentUuid: experiment.uuid,
              trialId: trial.id,
              trialLabel: trial.trialLabel,
              trialStatus: trial.status,
              componentId: comp.id,
              componentOrder: comp.componentOrder,
              elementSymbol: comp.elementSymbol,
              stage,
              sourceKind: 'survey_dataset',
              sourceParentId: foundSurvey.datasetId,
              sourceSessionOrDatasetId: foundSurvey.datasetId,
              sourceSessionOrDatasetLabel: foundSurvey.datasetLabel,
              analyticalSourceLabel: foundSurvey.datasetLabel,
              measurementMethod: 'Survey Record',
              sourceMeasurementId: sm.id,
              sampleId: sm.sampleId,
              sampleIdentifier: sm.sampleId,
              linkedSurveySampleId: sm.sampleId?.trim() || '',
              replicateId: sm.replicateId || 'R1',
              recordedValue: val,
              effectiveValue: val,
              dilutionFactor: null,
              reportedValueBasis: 'already_dilution_corrected',
              basisNormalizedToUndiluted: true,
              basisAmbiguous: false,
              originalValueToken: val !== null ? String(val) : null,
              suppliedLimitValue: null,
              suppliedLimitType: null,
              unit: sm.concUnit || 'ppm',
              qualifier:
                sm.qualityStatus === 'excluded_by_user'
                  ? 'excluded_by_user'
                  : val !== null
                    ? val === 0
                      ? 'valid_zero'
                      : 'valid_numeric'
                    : 'missing',
              qualityStatus: sm.qualityStatus,
              provenance: sm.provenance,
              reviewStatus: 'Unreviewed',
              isExplicitlyAssociated: true,
              sourceExists: true,
              sourceAnalyte: foundSurvey.analyte,
              sourceStage: stage,
              associationIssue: legacy ? null : !analyteMatchesSymbol(foundSurvey.analyte, comp.elementSymbol)
                ? 'Survey dataset analyte is missing or does not match this component.'
                : associatedIdSet.size > 0 && !associatedIdSet.has(sm.sampleId.trim().toLowerCase())
                  ? 'Survey sample is outside this trial’s associated sample context.' : null,
            });
          } else if (!legacy) {
            rows.push({ ...missingAssociationRow(trial, comp, stage, cr.linkedSurveyMeasurementId,
              `Associated survey source ${cr.linkedSurveyMeasurementId} is missing from this experiment.`, 'source_missing'),
              sourceKind: 'survey_dataset', sourceParentId: experiment.activeSurveyDatasetId || '',
              sourceSessionOrDatasetId: experiment.activeSurveyDatasetId || '' });
          }
        }
      }
    }
  }

  return rows;
}

export interface StageConcentrationSummary {
  n: number;
  replicateCount: number;
  validCount: number;
  excludedOrQualifiedCount: number;
  mean: number | null;
  sd: number | null;
  sem: number | null;
  rsdPct: number | null;
  unit: string | null;
  status:
    | 'ready'
    | 'no_measurements'
    | 'incompatible_units'
    | 'incompatible_basis'
    | 'incompatible_methods'
    | 'invalid_association'
    | 'distinct_samples'
    | 'qualified_only';
  note: string;
  assumptionNote: string | null;
  qualifiersPresent: MeasurementValueQualifier[];
  distinctBases: ReportedValueBasis[];
  distinctMethods: string[];
  sampleContextId?: string | null;
  invalidAssociationCount?: number;
}

export function synthesisStatusLabel(status: StageConcentrationSummary['status'] | 'missing', invalidAssociationCount = 0): string {
  if (status === 'no_measurements' && invalidAssociationCount > 0) return 'Blocked (association)';
  switch (status) {
    case 'invalid_association': return 'Blocked (association)';
    case 'distinct_samples': return 'Blocked (samples)';
    case 'incompatible_methods': return 'Blocked (methods)';
    case 'incompatible_basis': return 'Blocked (basis)';
    case 'incompatible_units': return 'Blocked (units)';
    case 'qualified_only': return 'Qualified only';
    default: return '—';
  }
}

export function summarizeStageMeasurements(
  rows: IntegratedTrialMeasurementRow[],
  stageFilter?: 'Initial' | 'Final',
  options?: { legacy?: boolean }
): StageConcentrationSummary {
  const legacy = options?.legacy ?? false;
  const stageRows = stageFilter
    ? rows.filter((r) => r.stage === stageFilter)
    : rows;

  const qualifiersPresent = Array.from(new Set(stageRows.map((r) => r.qualifier)));
  const distinctBases = Array.from(
    new Set(stageRows.map((r) => r.reportedValueBasis))
  );

  const distinctMethods = Array.from(
    new Set(
      stageRows
        .map((r) => (legacy ? r.measurementMethod || r.sourceKind : r.measurementMethod || 'Unspecified').trim())
        .filter(Boolean)
    )
  );

  if (stageRows.length === 0) {
    return {
      n: 0,
      replicateCount: 0,
      validCount: 0,
      excludedOrQualifiedCount: 0,
      mean: null,
      sd: null,
      sem: null,
      rsdPct: null,
      unit: null,
      status: 'no_measurements',
      note: 'No linked measurements',
      assumptionNote: null,
      qualifiersPresent: [],
      distinctBases: [],
      distinctMethods: [],
    };
  }

  // Non-excluded rows with valid numeric qualifier (even if basis is ambiguous)
  const numericCandidateRows = stageRows.filter(
    (r) =>
      r.qualityStatus !== 'excluded_by_user' &&
      (r.qualifier === 'valid_numeric' || r.qualifier === 'valid_zero') &&
      r.recordedValue !== null &&
      Number.isFinite(r.recordedValue)
  );
  const excludedOrQualifiedCount = stageRows.length - numericCandidateRows.length;

  const blocked = (status: StageConcentrationSummary['status'], note: string): StageConcentrationSummary => ({
    n: numericCandidateRows.length, replicateCount: stageRows.filter(r => r.sourceExists !== false).length,
    validCount: 0, excludedOrQualifiedCount: stageRows.filter(r => r.sourceExists !== false).length - numericCandidateRows.length,
    mean: null, sd: null, sem: null, rsdPct: null, unit: numericCandidateRows[0]?.unit || null,
    status, note, assumptionNote: null, qualifiersPresent, distinctBases, distinctMethods,
    invalidAssociationCount: stageRows.filter(r => r.associationIssue && r.associationIssueKind !== 'sample_anchor_missing' && r.qualityStatus !== 'excluded_by_user').length,
  });
  if (!legacy) {
    const invalid = stageRows.filter(r => r.associationIssue && r.qualityStatus !== 'excluded_by_user');
    if (invalid.length) return blocked(
      invalid.every(r => r.associationIssueKind === 'source_missing') && numericCandidateRows.length === 0
        ? 'no_measurements'
        : invalid.some(r => r.associationIssueKind === 'sample_anchor_missing') ? 'distinct_samples' : 'invalid_association',
      `Blocked: ${[...new Set(invalid.map(r => r.associationIssue))].join(' ')}`);
    const contexts = new Set(numericCandidateRows.map(r => JSON.stringify([r.experimentUuid, r.trialId, r.componentId, r.stage])));
    if (contexts.size > 1) return blocked('invalid_association', 'Blocked: observations belong to different experiment/trial/component/stage contexts.');
    if (numericCandidateRows.some(r => !r.measurementMethod?.trim() || r.measurementMethod === 'Unspecified'))
      return blocked('incompatible_methods', 'Blocked: analytical method is missing or unspecified.');
    const samples = new Set(numericCandidateRows.map(measurementSampleContext));
    if (samples.has('') || samples.size > 1)
      return blocked('distinct_samples', 'Blocked: every observation must independently resolve to the same sample context.');
  }

  if (numericCandidateRows.length === 0) {
    return {
      n: 0,
      replicateCount: stageRows.length,
      validCount: 0,
      excludedOrQualifiedCount,
      mean: null,
      sd: null,
      sem: null,
      rsdPct: null,
      unit: stageRows[0]?.unit ?? null,
      status: 'qualified_only',
      note: `All linked measurements are qualified (${qualifiersPresent.join(', ')}) or excluded`,
      assumptionNote: null,
      qualifiersPresent,
      distinctBases,
      distinctMethods,
    };
  }

  const activeMethods = Array.from(
    new Set(
      numericCandidateRows
        .map((r) => (r.measurementMethod || r.sourceKind).trim())
        .filter(Boolean)
    )
  );

  // Guardrail 0A: Incompatible analytical methods / measurement sources cannot be silently averaged
  if (activeMethods.length > 1) {
    return {
      n: numericCandidateRows.length,
      replicateCount: stageRows.length,
      validCount: 0,
      excludedOrQualifiedCount,
      mean: null,
      sd: null,
      sem: null,
      rsdPct: null,
      unit: numericCandidateRows[0]?.unit ?? null,
      status: 'incompatible_methods',
      note: `Mixed measurement methods (${activeMethods.join(' vs. ')}) blocked from silent averaging`,
      assumptionNote: null,
      qualifiersPresent,
      distinctBases,
      distinctMethods: activeMethods,
    };
  }

  // Guardrail 0B: Distinct samples cannot be silently averaged as replicates of a single sample
  if (legacy && numericCandidateRows.length > 1) {
    const distinctSurveySampleIds = Array.from(
      new Set(
        numericCandidateRows
          .map((r) => r.linkedSurveySampleId?.trim().toLowerCase())
          .filter((s): s is string => Boolean(s))
      )
    );
    const distinctSampleStems = Array.from(
      new Set(
        numericCandidateRows
          .map((r) => extractSampleReplicateStem(r.sampleId))
          .filter(Boolean)
      )
    );
    if (distinctSurveySampleIds.length > 1) {
      const displaySamples = Array.from(
        new Set(
          numericCandidateRows
            .map((r) => r.linkedSurveySampleId?.trim())
            .filter(Boolean)
        )
      );
      return {
        n: numericCandidateRows.length,
        replicateCount: stageRows.length,
        validCount: 0,
        excludedOrQualifiedCount,
        mean: null,
        sd: null,
        sem: null,
        rsdPct: null,
        unit: numericCandidateRows[0]?.unit ?? null,
        status: 'distinct_samples',
        note: `Linked measurements span distinct samples (${displaySamples.join(', ')}); blocked from silent replicate averaging`,
        assumptionNote: null,
        qualifiersPresent,
        distinctBases,
        distinctMethods: activeMethods,
      };
    }
    if (distinctSurveySampleIds.length === 0 && distinctSampleStems.length > 1) {
      const displaySamples = Array.from(
        new Set(numericCandidateRows.map((r) => r.sampleId.trim()).filter(Boolean))
      );
      return {
        n: numericCandidateRows.length,
        replicateCount: stageRows.length,
        validCount: 0,
        excludedOrQualifiedCount,
        mean: null,
        sd: null,
        sem: null,
        rsdPct: null,
        unit: numericCandidateRows[0]?.unit ?? null,
        status: 'distinct_samples',
        note: `Linked measurements belong to distinct sample IDs (${displaySamples.join(', ')}); blocked from silent replicate averaging`,
        assumptionNote: null,
        qualifiersPresent,
        distinctBases,
        distinctMethods: activeMethods,
      };
    }
  }

  // Guardrail 1: Ambiguous dilution basis (e.g., unspecified basis with DF != 1 or diluted with missing DF)
  const ambiguousRows = numericCandidateRows.filter((r) => r.basisAmbiguous);
  if (ambiguousRows.length > 0) {
    return {
      n: numericCandidateRows.length,
      replicateCount: stageRows.length,
      validCount: 0,
      excludedOrQualifiedCount,
      mean: null,
      sd: null,
      sem: null,
      rsdPct: null,
      unit: numericCandidateRows[0]?.unit ?? null,
      status: 'incompatible_basis',
      note: 'Ambiguous concentration basis (dilution factor without explicit basis or missing dilution factor); blocked from silent averaging',
      assumptionNote: null,
      qualifiersPresent,
      distinctBases,
      distinctMethods: activeMethods,
    };
  }

  // Guardrail 2: Mixing unspecified basis with explicitly dilution-normalized basis
  const activeBases = Array.from(
    new Set(numericCandidateRows.map((r) => r.reportedValueBasis))
  );
  if (activeBases.includes('unspecified') && activeBases.length > 1) {
    return {
      n: numericCandidateRows.length,
      replicateCount: stageRows.length,
      validCount: 0,
      excludedOrQualifiedCount,
      mean: null,
      sd: null,
      sem: null,
      rsdPct: null,
      unit: numericCandidateRows[0]?.unit ?? null,
      status: 'incompatible_basis',
      note: 'Mixed concentration bases (unspecified combined with explicit dilution basis); blocked from silent averaging',
      assumptionNote: null,
      qualifiersPresent,
      distinctBases: activeBases,
      distinctMethods: activeMethods,
    };
  }

  // Guardrail 3: Unit compatibility check (convert compatible units only under explicit supported assumptions; block incompatible units)
  const distinctUnits = Array.from(
    new Set(numericCandidateRows.map((r) => (r.unit || 'ppm').trim()))
  );
  const targetUnit = distinctUnits[0] || 'ppm';
  const assumptionNotes: string[] = [];
  const convertedValues: number[] = [];

  for (const row of numericCandidateRows) {
    const rawVal = row.effectiveValue ?? row.recordedValue;
    if (rawVal === null || !Number.isFinite(rawVal)) {
      return {
        n: numericCandidateRows.length,
        replicateCount: stageRows.length,
        validCount: 0,
        excludedOrQualifiedCount,
        mean: null,
        sd: null,
        sem: null,
        rsdPct: null,
        unit: null,
        status: 'incompatible_basis',
        note: 'Effective concentration unavailable for one or more measurements',
        assumptionNote: null,
        qualifiersPresent,
        distinctBases: activeBases,
        distinctMethods: activeMethods,
      };
    }
    const rowUnit = (row.unit || 'ppm').trim();
    if (rowUnit === targetUnit) {
      convertedValues.push(rawVal);
    } else {
      const conv = convertUnit(rawVal, rowUnit, targetUnit);
      if (!conv.ok || conv.value === null) {
        return {
          n: numericCandidateRows.length,
          replicateCount: stageRows.length,
          validCount: numericCandidateRows.length,
          excludedOrQualifiedCount,
          mean: null,
          sd: null,
          sem: null,
          rsdPct: null,
          unit: null,
          status: 'incompatible_units',
          note: `Incompatible units (${distinctUnits.join(', ')}) blocked from averaging`,
          assumptionNote: null,
          qualifiersPresent,
          distinctBases: activeBases,
          distinctMethods: activeMethods,
        };
      }
      convertedValues.push(conv.value);
      if (conv.assumptionNote) {
        assumptionNotes.push(conv.assumptionNote);
      } else {
        assumptionNotes.push(
          `Converted compatible unit ${rowUnit} → ${targetUnit} explicitly.`
        );
      }
    }
  }

  // Disclose explicit dilution-basis normalization when diluted aliquots were scaled to undiluted sample basis
  const hasDilutedScaled = numericCandidateRows.some(
    (r) =>
      r.reportedValueBasis === 'as_measured_diluted' &&
      r.dilutionFactor !== null &&
      r.dilutionFactor !== 1
  );
  const hasAlreadyCorrected = numericCandidateRows.some(
    (r) => r.reportedValueBasis === 'already_dilution_corrected'
  );
  if (hasDilutedScaled && hasAlreadyCorrected) {
    assumptionNotes.push(
      'Normalized diluted aliquots (×DF) to undiluted sample concentration basis alongside already dilution-corrected readings.'
    );
  } else if (hasDilutedScaled) {
    assumptionNotes.push(
      'Normalized as-measured diluted aliquots by recorded dilution factor (×DF) to undiluted sample basis.'
    );
  }

  const uniqueAssumptions = Array.from(new Set(assumptionNotes));
  const statsResult = computeDescriptiveStatistics(convertedValues, {
    unit: targetUnit,
  });
  const stats: DescriptiveStatsData | null = statsResult.value ?? null;

  return {
    n: convertedValues.length,
    replicateCount: stageRows.length,
    validCount: convertedValues.length,
    excludedOrQualifiedCount,
    mean: stats?.mean ?? null,
    sd: stats?.sampleStdDev ?? null,
    sem: stats?.sem ?? null,
    rsdPct: stats?.rsdPercent ?? null,
    unit: targetUnit,
    status: 'ready',
    note:
      excludedOrQualifiedCount > 0
        ? `${convertedValues.length} valid (${excludedOrQualifiedCount} qualified/excluded omitted)`
        : `${convertedValues.length} valid replicate${convertedValues.length === 1 ? '' : 's'}`,
    assumptionNote:
      uniqueAssumptions.length > 0 ? uniqueAssumptions.join(' ') : null,
    qualifiersPresent,
    distinctBases: activeBases,
    distinctMethods: activeMethods,
    sampleContextId: !legacy && numericCandidateRows.length ? measurementSampleContext(numericCandidateRows[0]) : null,
  };
}

export interface TrialComponentResultMatrixRow {
  id: string;
  rowKey: string;
  trialId: string;
  trialNumber: number;
  trialLabel: string;
  trialStatus: SynthesisTrialStatus;
  trialSupportMassG: number | null;
  trialSolutionVolumeMl: number | null;
  trialInitialPh: number | null;
  trialFinalPh: number | null;
  trialDeltaPh: number | null;
  componentId: string;
  componentOrder: number;
  elementSymbol: string;
  elementName: string;
  precursorName: string;
  precursorFormula: string;
  plannedMetalLoadingWtPct: number | null;
  plannedSurfaceDensityUmolM2: number | null;
  initialSummary: StageConcentrationSummary;
  finalSummary: StageConcentrationSummary;
  /** Verified application-derived concentration change (Initial Mean - Final Mean) when units are compatible */
  verifiedDeltaConc: number | null;
  verifiedDeltaConcUnit: string | null;
  verifiedDeltaConcAssumptionNote: string | null;
  verifiedDeltaConcStatus: StageConcentrationSummary['status'] | 'missing';
  verifiedDeltaConcReason: string | null;
  /** Researcher-supplied / externally calculated result records (never fabricated) */
  recordedDepositionMg: number | null;
  recordedSurfaceDensityUmolM2: number | null;
  recordedWeightLoadingWtPct: number | null;
  recordedCompositionRatio: number | null;
  recordedRatioBasisLabel: string;
  provenance: DataProvenance;
  notes: string;
}

export function buildTrialComponentResultMatrix(
  experiment: Experiment,
  options?: {
    trialIdFilter?: string | 'all';
    componentIdFilter?: string | 'all';
    includeArchivedTrials?: boolean;
  }
): TrialComponentResultMatrixRow[] {
  const legacy = usesLegacySynthesisProjection(experiment);
  const normalizedBatch = ensureNormalizedSynthesisRecords(experiment.batch);
  const allMeasurementRows = buildIntegratedTrialMeasurementRows(experiment, {
    includeArchivedTrials: true,
  });

  const trials = (normalizedBatch.trials ?? []).filter(
    (t) => options?.includeArchivedTrials || t.status === 'Active'
  );
  const components = normalizedBatch.metalComponents ?? [];
  const compMap = new Map(components.map((c) => [c.id, c]));

  const matrix: TrialComponentResultMatrixRow[] = [];

  for (const trial of trials) {
    if (
      options?.trialIdFilter &&
      options.trialIdFilter !== 'all' &&
      trial.id !== options.trialIdFilter
    ) {
      continue;
    }

    const trialDeltaPh =
      trial.initialPh !== null &&
      trial.finalPh !== null &&
      Number.isFinite(trial.initialPh) &&
      Number.isFinite(trial.finalPh)
        ? legacy ? Number((trial.finalPh - trial.initialPh).toFixed(4)) : trial.finalPh - trial.initialPh
        : null;

    for (const cr of trial.componentRecords) {
      if (
        options?.componentIdFilter &&
        options.componentIdFilter !== 'all' &&
        cr.componentId !== options.componentIdFilter
      ) {
        continue;
      }
      const comp = compMap.get(cr.componentId);
      if (!comp) continue;

      const initRows = allMeasurementRows.filter(
        (r) =>
          r.trialId === trial.id &&
          r.componentId === comp.id &&
          r.stage === 'Initial'
      );
      const finalRows = allMeasurementRows.filter(
        (r) =>
          r.trialId === trial.id &&
          r.componentId === comp.id &&
          r.stage === 'Final'
      );

      const initialSummary = summarizeStageMeasurements(initRows, undefined, { legacy });
      const finalSummary = summarizeStageMeasurements(finalRows, undefined, { legacy });

      let verifiedDeltaConc: number | null = null;
      let verifiedDeltaConcUnit: string | null = null;
      let verifiedDeltaConcAssumptionNote: string | null = null;
      let verifiedDeltaConcStatus: TrialComponentResultMatrixRow['verifiedDeltaConcStatus'] =
        initialSummary.status !== 'ready' ? initialSummary.status : finalSummary.status !== 'ready' ? finalSummary.status : 'missing';
      let verifiedDeltaConcReason: string | null = initialSummary.status !== 'ready' ? initialSummary.note
        : finalSummary.status !== 'ready' ? finalSummary.note : null;
      if ((initialSummary.invalidAssociationCount ?? 0) > 0 || (finalSummary.invalidAssociationCount ?? 0) > 0)
        verifiedDeltaConcStatus = 'invalid_association';

      const pairedSamples = legacy || Boolean(initialSummary.sampleContextId && initialSummary.sampleContextId === finalSummary.sampleContextId);
      const pairedMethods = legacy || initialSummary.distinctMethods.length === 1 && finalSummary.distinctMethods.length === 1 &&
        initialSummary.distinctMethods[0] === finalSummary.distinctMethods[0];
      const pairedBasis = legacy || !(initialSummary.distinctBases.includes('unspecified') !== finalSummary.distinctBases.includes('unspecified'));
      if (initialSummary.status === 'ready' && finalSummary.status === 'ready') {
        if (!pairedSamples) { verifiedDeltaConcStatus = 'distinct_samples'; verifiedDeltaConcReason = 'Blocked: Initial and Final do not share an established parent sample context. Link their common survey/parent sample; aliquot IDs may differ.'; }
        else if (!pairedMethods) { verifiedDeltaConcStatus = 'incompatible_methods'; verifiedDeltaConcReason = 'Blocked: Initial and Final analytical methods differ; no reviewed cross-method compatibility decision is available.'; }
        else if (!pairedBasis) { verifiedDeltaConcStatus = 'incompatible_basis'; verifiedDeltaConcReason = 'Blocked: Initial and Final concentration bases are not demonstrably compatible.'; }
      }

      if (
        initialSummary.status === 'ready' &&
        finalSummary.status === 'ready' &&
        pairedSamples && pairedMethods && pairedBasis &&
        initialSummary.mean !== null &&
        finalSummary.mean !== null &&
        initialSummary.unit &&
        finalSummary.unit
      ) {
        if (initialSummary.unit === finalSummary.unit) {
          verifiedDeltaConc = legacy ? Number((initialSummary.mean - finalSummary.mean).toFixed(6))
            : initialSummary.mean - finalSummary.mean;
          verifiedDeltaConcUnit = initialSummary.unit;
        } else {
          const conv = convertUnit(
            finalSummary.mean,
            finalSummary.unit,
            initialSummary.unit
          );
          if (conv.ok && conv.value !== null) {
            verifiedDeltaConc = legacy ? Number((initialSummary.mean - conv.value).toFixed(6))
              : initialSummary.mean - conv.value;
            verifiedDeltaConcUnit = initialSummary.unit;
            verifiedDeltaConcAssumptionNote = conv.assumptionNote ?? null;
          }
          else { verifiedDeltaConcStatus = 'incompatible_units'; verifiedDeltaConcReason = `Blocked: ${conv.error}`; }
        }
      }
      if (verifiedDeltaConc !== null && Number.isFinite(verifiedDeltaConc)) {
        verifiedDeltaConcStatus = 'ready'; verifiedDeltaConcReason = null;
      } else if (verifiedDeltaConc !== null) {
        verifiedDeltaConc = null; verifiedDeltaConcStatus = 'incompatible_basis'; verifiedDeltaConcReason = 'Blocked: concentration difference is outside the finite numerical range.';
      }
      if (!legacy && verifiedDeltaConcReason) verifiedDeltaConcAssumptionNote = verifiedDeltaConcReason;

      const precData = comp.precursorSnapshot?.precursorData;
      const rowKey = `${trial.id}:${comp.id}`;

      matrix.push({
        id: rowKey,
        rowKey,
        trialId: trial.id,
        trialNumber: trial.trialNumber,
        trialLabel: trial.trialLabel,
        trialStatus: trial.status,
        trialSupportMassG: trial.supportMassG,
        trialSolutionVolumeMl: trial.solutionVolumeMl,
        trialInitialPh: trial.initialPh,
        trialFinalPh: trial.finalPh,
        trialDeltaPh,
        componentId: comp.id,
        componentOrder: comp.componentOrder,
        elementSymbol: comp.elementSymbol,
        elementName: comp.elementName,
        precursorName: precData?.name ?? 'Unassigned Precursor',
        precursorFormula: precData?.formula ?? '—',
        plannedMetalLoadingWtPct: comp.plannedMetalLoadingWtPct ?? null,
        plannedSurfaceDensityUmolM2: comp.plannedSurfaceDensityUmolM2 ?? null,
        initialSummary,
        finalSummary,
        verifiedDeltaConc,
        verifiedDeltaConcUnit,
        verifiedDeltaConcAssumptionNote,
        verifiedDeltaConcStatus,
        verifiedDeltaConcReason,
        recordedDepositionMg: cr.recordedDepositionMg,
        recordedSurfaceDensityUmolM2:
          cr.recordedSurfaceDensityUmolM2 ??
          (trial.id === 'trial-1' ? comp.recordedSurfaceDensityUmolM2 : null) ??
          null,
        recordedWeightLoadingWtPct:
          cr.recordedWeightLoadingWtPct ??
          (trial.id === 'trial-1' ? comp.recordedMetalLoadingWtPct : null) ??
          null,
        recordedCompositionRatio: cr.recordedCompositionRatio ?? null,
        recordedRatioBasisLabel: cr.recordedRatioBasisLabel,
        provenance: cr.provenance,
        notes: cr.notes,
      });
    }
  }

  return matrix;
}

/**
 * Consolidated Catalyst & Trial Summary Record (§2 Sheet 1 & §12).
 * Replaces fragile Excel cross-tab references (`='Bimetallic Template(n1)'!D14`)
 * with stable UUID projections of authoritative Experiment, Trial, Support, and Component records.
 */
export interface ConsolidatedCatalystTrialSummaryRow {
  rowKey: string;
  experimentUuid: string;
  experimentId: string;
  experimentTitle: string;
  projectCode: string;
  batchNumber: string;
  setNumber: string;
  catalystShorthand: string;
  catalystCode: string;
  trialId: string;
  trialNumber: number;
  trialLabel: string;
  initialPh: number | null;
  finalPh: number | null;
  supportName: string;
  supportBatchNo: string;
  effectiveBetSurfaceAreaM2G: number | null;
  betSurfaceAreaSource: 'researcher_lot' | 'catalog_snapshot' | 'unavailable';
  components: Array<{
    order: number;
    symbol: string;
    weightLoadingWtPct: number | null;
    surfaceDensityUmolM2: number | null;
    ratioWrtM1: number | null;
  }>;
  activeComponentsSummary: string;
  componentLoadingsSummary: string;
  componentSurfaceDensitiesSummary: string;
  totalRecordedSurfaceDensityUmolM2: number | null;
  totalRecordedWeightLoadingWtPct: number | null;
  recordedRatiosSummary: string;
  observationsSummary: string;
  isDemonstration: boolean;
  provenance: DataProvenance;
}

export function buildConsolidatedSynthesisSummaryMatrix(
  experiments: Experiment[],
  supportsOrProjects: Support[] | ResearchProject[] = [],
  precursors: Precursor[] = [],
  options?: { includeDemo?: boolean }
): ConsolidatedCatalystTrialSummaryRow[] {
  const supports: Support[] =
    supportsOrProjects.length > 0 && 'betSurfaceArea' in supportsOrProjects[0]
      ? (supportsOrProjects as Support[])
      : [];
  const projects: ResearchProject[] =
    supportsOrProjects.length > 0 && 'code' in supportsOrProjects[0]
      ? (supportsOrProjects as ResearchProject[])
      : [];
  const projMap = new Map(projects.map((p) => [p.id, p]));
  const rows: ConsolidatedCatalystTrialSummaryRow[] = [];

  for (const exp of experiments) {
    if (options?.includeDemo === false && exp.isDemonstration) {
      continue;
    }
    const normalized = ensureNormalizedSynthesisRecords(exp.batch, precursors);
    const components = normalized.metalComponents ?? [];
    const activeTrials = (normalized.trials ?? []).filter(
      (t) => t.status === 'Active'
    );
    const supportData =
      normalized.supportSnapshot?.supportData ??
      (normalized.supportId
        ? supports.find((s) => s.id === normalized.supportId) ?? null
        : null);
    const lotRecord = normalized.supportBatchInstance;

    const effectiveBet =
      lotRecord?.measuredBetSurfaceAreaM2G !== null &&
      lotRecord?.measuredBetSurfaceAreaM2G !== undefined
        ? lotRecord.measuredBetSurfaceAreaM2G
        : (supportData?.betSurfaceArea.value ?? null);

    const betSource: 'researcher_lot' | 'catalog_snapshot' | 'unavailable' =
      lotRecord?.measuredBetSurfaceAreaM2G !== null &&
      lotRecord?.measuredBetSurfaceAreaM2G !== undefined
        ? 'researcher_lot'
        : supportData?.betSurfaceArea.value !== null &&
            supportData?.betSurfaceArea.value !== undefined
          ? 'catalog_snapshot'
          : 'unavailable';

    const catalystShorthand = formatCatalystShorthandIdentity(
      normalized,
      supports,
      precursors
    );
    const projectCode = exp.projectId
      ? projMap.get(exp.projectId)?.code ?? 'Unassigned'
      : 'Unassigned';

    for (const trial of activeTrials) {
      const compMap = new Map(components.map((c) => [c.id, c]));

      const activeSymbols: string[] = [];
      const loadingTokens: string[] = [];
      const sdTokens: string[] = [];
      const ratioTokens: string[] = [];
      const rowComponents: ConsolidatedCatalystTrialSummaryRow['components'] = [];

      let sumSd = 0;
      let countSd = 0;
      let sumWt = 0;
      let countWt = 0;

      for (const cr of trial.componentRecords) {
        const comp = compMap.get(cr.componentId);
        if (!comp) continue;
        activeSymbols.push(comp.elementSymbol);

        const wt =
          cr.recordedWeightLoadingWtPct ??
          (trial.id === 'trial-1' ? comp.recordedMetalLoadingWtPct : null);
        if (wt !== null && Number.isFinite(wt)) {
          loadingTokens.push(`${comp.elementSymbol}: ${usesLegacySynthesisProjection(exp) ? wt.toFixed(2) : formatScientificNumber(wt, 2)} wt%`);
          sumWt += wt;
          countWt++;
        } else {
          loadingTokens.push(`${comp.elementSymbol}: —`);
        }

        const sd =
          cr.recordedSurfaceDensityUmolM2 ??
          (trial.id === 'trial-1' ? comp.recordedSurfaceDensityUmolM2 : null);
        if (sd !== null && Number.isFinite(sd)) {
          sdTokens.push(`${comp.elementSymbol}: ${usesLegacySynthesisProjection(exp) ? sd.toFixed(3) : formatScientificNumber(sd, 3)} µmol/m²`);
          sumSd += sd;
          countSd++;
        } else {
          sdTokens.push(`${comp.elementSymbol}: —`);
        }

        const ratio = cr.recordedCompositionRatio ?? null;
        if (ratio !== null && Number.isFinite(ratio)) {
          ratioTokens.push(`${comp.elementSymbol}=${ratio}`);
        }

        rowComponents.push({
          order: comp.componentOrder,
          symbol: comp.elementSymbol,
          weightLoadingWtPct: wt ?? null,
          surfaceDensityUmolM2: sd ?? null,
          ratioWrtM1: ratio ?? null,
        });
      }

      rows.push({
        rowKey: `${exp.uuid}:${trial.id}`,
        experimentUuid: exp.uuid,
        experimentId: exp.experimentId,
        experimentTitle: exp.title,
        projectCode,
        batchNumber: normalized.batchNumber?.trim() || '',
        setNumber: normalized.setNumber?.trim() || '',
        catalystShorthand,
        catalystCode: normalized.catalystCode?.trim() || exp.experimentId,
        trialId: trial.id,
        trialNumber: trial.trialNumber,
        trialLabel: trial.trialLabel,
        initialPh: trial.initialPh,
        finalPh: trial.finalPh,
        supportName: supportData?.name ?? 'Unassigned Support',
        supportBatchNo: lotRecord?.batchNo?.trim() || '',
        effectiveBetSurfaceAreaM2G: effectiveBet,
        betSurfaceAreaSource: betSource,
        components: rowComponents,
        activeComponentsSummary:
          activeSymbols.length > 0 ? activeSymbols.join(' + ') : '—',
        componentLoadingsSummary:
          loadingTokens.length > 0 ? loadingTokens.join(' · ') : '—',
        componentSurfaceDensitiesSummary:
          sdTokens.length > 0 ? sdTokens.join(' · ') : '—',
        totalRecordedSurfaceDensityUmolM2:
          countSd > 0 ? usesLegacySynthesisProjection(exp) ? Number(sumSd.toFixed(4)) : sumSd : null,
        totalRecordedWeightLoadingWtPct:
          countWt > 0 ? usesLegacySynthesisProjection(exp) ? Number(sumWt.toFixed(4)) : sumWt : null,
        recordedRatiosSummary:
          ratioTokens.length > 0 ? ratioTokens.join(' : ') : '—',
        observationsSummary:
          trial.observations?.trim() ||
          exp.observations[0]?.text ||
          exp.generalObservations ||
          '—',
        isDemonstration: exp.isDemonstration,
        provenance: normalized.dataProvenance,
      });
    }
  }

  return rows;
}

/* ============================================================================
 * PHASE 10.2: INTEGRATED CONSOLIDATED RESEARCH RESULTS PROJECTION,
 * FILTERING, COMPARISON INTEGRATION, AND FULL-PRECISION CSV EXPORT
 * ============================================================================ */

export type ConsolidatedResearchResultQuantityKey =
  | 'calculated_actual_surface_loading'
  | 'calculated_initial_molar_ratio'
  | 'calculated_initial_mass_ratio'
  | 'calculated_apparent_removed_mg'
  | 'calculated_inferred_uptake_mg'
  | 'calculated_amount_umol'
  | 'calculated_density_umol_m2'
  | 'calculated_loading_wt_pct'
  | 'calculated_support_loading_pct'
  | 'calculated_molar_ratio'
  | 'calculated_mass_ratio'
  | 'calculated_metal_only_mass_pct'
  | 'calculated_metal_only_amount_pct'
  | 'recorded_metal_loading_wt_pct'
  | 'recorded_surface_density_umol_m2'
  | 'recorded_deposition_mg'
  | 'recorded_composition_ratio'
  | 'initial_conc_mean'
  | 'final_conc_mean'
  | 'verified_delta_conc'
  | 'trial_initial_ph'
  | 'trial_final_ph'
  | 'trial_delta_ph';

export interface ConsolidatedResultQuantityMeta {
  key: ConsolidatedResearchResultQuantityKey;
  label: string;
  shortLabel: string;
  defaultUnit: string;
  resultKind: 'recorded_result' | 'derived_statistical_summary' | 'derived_physical_result';
  decimals: number;
}

export const CONSOLIDATED_RESULT_QUANTITY_META: Record<
  ConsolidatedResearchResultQuantityKey,
  ConsolidatedResultQuantityMeta
> = {
  calculated_actual_surface_loading: { key: 'calculated_actual_surface_loading', label: 'Actual Support Surface Loading', shortLabel: 'Actual SL', defaultUnit: 'm²/L', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_initial_molar_ratio: { key: 'calculated_initial_molar_ratio', label: 'Initial Solution Molar Component/Reference', shortLabel: 'Initial molar ratio', defaultUnit: 'mol/mol', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_initial_mass_ratio: { key: 'calculated_initial_mass_ratio', label: 'Initial Solution Mass Component/Reference', shortLabel: 'Initial mass ratio', defaultUnit: 'g/g', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_apparent_removed_mg: { key: 'calculated_apparent_removed_mg', label: 'Apparent Metal Removal', shortLabel: 'Apparent Metal Removal', defaultUnit: 'mg', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_inferred_uptake_mg: { key: 'calculated_inferred_uptake_mg', label: 'Inferred Solution-Depletion Uptake', shortLabel: 'Inferred Solution-Depletion Uptake', defaultUnit: 'mg', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_amount_umol: { key: 'calculated_amount_umol', label: 'Inferred Metal Amount', shortLabel: 'Inferred Metal Amount', defaultUnit: 'µmol', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_density_umol_m2: { key: 'calculated_density_umol_m2', label: 'Inferred Surface Density', shortLabel: 'Inferred Surface Density', defaultUnit: 'µmol/m²', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_loading_wt_pct: { key: 'calculated_loading_wt_pct', label: 'Inferred Metal + Support Loading', shortLabel: 'Inferred Metal + Support Loading', defaultUnit: 'wt% metal+support', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_support_loading_pct: { key: 'calculated_support_loading_pct', label: 'Inferred Support-Basis Loading', shortLabel: 'Inferred Support-Basis Loading', defaultUnit: '% metal/support', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_molar_ratio: { key: 'calculated_molar_ratio', label: 'Inferred Molar Component/Reference', shortLabel: 'Inferred Molar Component/Reference', defaultUnit: 'mol/mol', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_mass_ratio: { key: 'calculated_mass_ratio', label: 'Inferred Mass Component/Reference', shortLabel: 'Inferred Mass Component/Reference', defaultUnit: 'g/g', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_metal_only_mass_pct: { key: 'calculated_metal_only_mass_pct', label: 'Inferred Metal-Only Mass Percentage', shortLabel: 'Metal-only mass %', defaultUnit: '% metal-only mass', resultKind: 'derived_physical_result', decimals: 3 },
  calculated_metal_only_amount_pct: { key: 'calculated_metal_only_amount_pct', label: 'Inferred Metal-Only Amount Percentage', shortLabel: 'Metal-only amount %', defaultUnit: '% metal-only amount', resultKind: 'derived_physical_result', decimals: 3 },
  recorded_metal_loading_wt_pct: {
    key: 'recorded_metal_loading_wt_pct',
    label: 'Recorded Metal Loading',
    shortLabel: 'Metal Loading',
    defaultUnit: 'wt%',
    resultKind: 'recorded_result',
    decimals: 2,
  },
  recorded_surface_density_umol_m2: {
    key: 'recorded_surface_density_umol_m2',
    label: 'Recorded Surface Density (Γ)',
    shortLabel: 'Surface Density Γ',
    defaultUnit: 'µmol/m²',
    resultKind: 'recorded_result',
    decimals: 3,
  },
  recorded_deposition_mg: {
    key: 'recorded_deposition_mg',
    label: 'Recorded Metal Deposition',
    shortLabel: 'Deposition',
    defaultUnit: 'mg',
    resultKind: 'recorded_result',
    decimals: 3,
  },
  recorded_composition_ratio: {
    key: 'recorded_composition_ratio',
    label: 'Recorded Composition Ratio',
    shortLabel: 'Comp. Ratio',
    defaultUnit: 'ratio',
    resultKind: 'recorded_result',
    decimals: 2,
  },
  initial_conc_mean: {
    key: 'initial_conc_mean',
    label: 'Initial Concentration Summary',
    shortLabel: 'Initial Conc.',
    defaultUnit: 'ppm',
    resultKind: 'derived_statistical_summary',
    decimals: 2,
  },
  final_conc_mean: {
    key: 'final_conc_mean',
    label: 'Final Concentration Summary',
    shortLabel: 'Final Conc.',
    defaultUnit: 'ppm',
    resultKind: 'derived_statistical_summary',
    decimals: 2,
  },
  verified_delta_conc: {
    key: 'verified_delta_conc',
    label: 'Verified Concentration Change (ΔC)',
    shortLabel: 'Verified ΔC',
    defaultUnit: 'ppm',
    resultKind: 'derived_statistical_summary',
    decimals: 2,
  },
  trial_initial_ph: {
    key: 'trial_initial_ph',
    label: 'Trial Initial pH (pHi)',
    shortLabel: 'Initial pH',
    defaultUnit: 'pH',
    resultKind: 'recorded_result',
    decimals: 2,
  },
  trial_final_ph: {
    key: 'trial_final_ph',
    label: 'Trial Final pH (pHf)',
    shortLabel: 'Final pH',
    defaultUnit: 'pH',
    resultKind: 'recorded_result',
    decimals: 2,
  },
  trial_delta_ph: {
    key: 'trial_delta_ph',
    label: 'Verified pH Shift (ΔpH)',
    shortLabel: 'ΔpH',
    defaultUnit: 'pH',
    resultKind: 'derived_statistical_summary',
    decimals: 2,
  },
};

export type ConsolidatedResultQualifier =
  | MeasurementValueQualifier
  | 'derived_summary'
  | 'incompatible_units'
  | 'incompatible_basis'
  | 'incompatible_methods'
  | 'invalid_association'
  | 'distinct_samples'
  | 'qualified_only';

export type ConsolidatedResultAggregationLevel =
  | 'trial_level_record'
  | 'single_measurement'
  | 'analytical_replicate_summary';

export type ConsolidatedResultUncertaintyType =
  | 'sample_sd_of_replicates'
  | 'single_observation_no_sd'
  | 'not_established'
  | 'not_applicable';

export interface ConsolidatedResearchResultRow {
  calculationEngineVersion?: string;
  rowKey: string;
  projectId: string | null;
  projectCode: string;
  projectName: string;
  experimentUuid: string;
  experimentId: string;
  experimentTitle: string;
  catalystShorthand: string;
  catalystCode: string;
  supportId: string | null;
  supportName: string;
  supportComposition: string;
  supportGradeOrLot: string;
  effectiveBetSurfaceAreaM2G: number | null;
  betSurfaceAreaSource: 'researcher_lot' | 'catalog_snapshot' | 'unavailable';
  trialId: string;
  trialNumber: number;
  trialLabel: string;
  trialStatus: SynthesisTrialStatus;
  componentId: string | null;
  componentOrder: number | null;
  elementSymbol: string;
  elementName: string;
  precursorName: string;
  quantityKey: ConsolidatedResearchResultQuantityKey;
  quantityLabel: string;
  resultKind: 'recorded_result' | 'derived_statistical_summary' | 'derived_physical_result';
  /** Full-precision stored or verified derived numeric value (null when unavailable/blocked) */
  value: number | null;
  unit: string;
  qualifier: ConsolidatedResultQualifier;
  measurementMethod: string;
  reportedValueBasisSummary: string;
  aggregationLevel: ConsolidatedResultAggregationLevel;
  uncertaintyType: ConsolidatedResultUncertaintyType;
  measurementCount: number;
  validReplicateCount: number;
  excludedOrQualifiedCount: number;
  sd: number | null;
  sem: number | null;
  rsdPct: number | null;
  summaryNote: string;
  assumptionNote: string | null;
  provenance: DataProvenance;
  reviewStatus: ScientificReviewStatus;
  isDemonstration: boolean;
  /** Direct source navigation anchors (§7) */
  sourceSurveyDatasetId: string | null;
  sourceSurveyMeasurementId: string | null;
  sourceAnalyticalSessionId: string | null;
  sourceAnalyticalMeasurementId: string | null;
  hasFigures: boolean;
  figureTargetModule: 'uptake-survey' | 'analytical' | null;
}

export interface ConsolidatedResearchResultsFilter {
  projectId?: string;
  experimentUuid?: string;
  supportId?: string;
  supportGradeOrLot?: string;
  elementSymbol?: string;
  trialQuery?: string;
  quantityKey?: ConsolidatedResearchResultQuantityKey | 'all';
  qualifier?: ConsolidatedResultQualifier | 'all';
  reviewStatus?: ScientificReviewStatus | 'all';
  resultKind?: 'all' | 'recorded_result' | 'derived_statistical_summary' | 'derived_physical_result';
  includeEmptyRows?: boolean;
  searchQuery?: string;
}

export function buildConsolidatedResearchResults(
  experiments: Experiment[],
  projects: ResearchProject[] = [],
  supports: Support[] = [],
  precursors: Precursor[] = [],
  options?: {
    includeDemo?: boolean;
    includeArchivedTrials?: boolean;
    includeEmptyRows?: boolean;
  }
): ConsolidatedResearchResultRow[] {
  const includeDemo = options?.includeDemo ?? false;
  const includeArchivedTrials = options?.includeArchivedTrials ?? false;
  const includeEmptyRows = options?.includeEmptyRows ?? false;

  const projMap = new Map(projects.map((p) => [p.id, p]));
  const rows: ConsolidatedResearchResultRow[] = [];

  for (const exp of experiments) {
    const isSynthetic =
      exp.isDemonstration || exp.batch.dataProvenance === 'synthetic_demo';
    if (!includeDemo && isSynthetic) {
      continue;
    }

    const normalized = ensureNormalizedSynthesisRecords(exp.batch, precursors);
    const supportData =
      normalized.supportSnapshot?.supportData ??
      (normalized.supportId
        ? supports.find((s) => s.id === normalized.supportId) ?? null
        : null);
    const lotRecord = normalized.supportBatchInstance;
    const supportGradeOrLot = [
      lotRecord?.commercialGradeNote?.trim() ||
        supportData?.commercialGrade?.trim() ||
        supportData?.supplierOrGrade?.trim() ||
        '',
      lotRecord?.batchNo?.trim() ? `Lot ${lotRecord.batchNo.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const effectiveBet =
      lotRecord?.measuredBetSurfaceAreaM2G !== null &&
      lotRecord?.measuredBetSurfaceAreaM2G !== undefined
        ? lotRecord.measuredBetSurfaceAreaM2G
        : (supportData?.betSurfaceArea.value ?? null);
    const betSource: 'researcher_lot' | 'catalog_snapshot' | 'unavailable' =
      lotRecord?.measuredBetSurfaceAreaM2G !== null &&
      lotRecord?.measuredBetSurfaceAreaM2G !== undefined
        ? 'researcher_lot'
        : supportData?.betSurfaceArea.value !== null &&
            supportData?.betSurfaceArea.value !== undefined
          ? 'catalog_snapshot'
          : 'unavailable';

    const catalystShorthand = formatCatalystShorthandIdentity(
      normalized,
      supports,
      precursors
    );
    const proj = exp.projectId ? projMap.get(exp.projectId) ?? null : null;
    const projectCode = proj?.code ?? 'Unassigned';
    const projectName = proj?.name ?? 'Unassigned Project';

    const hasSurveyFigures = (exp.surveyDatasets ?? []).some(
      (d) => (d.measurements?.length ?? 0) > 0 || (d.savedFigures?.length ?? 0) > 0
    );
    const hasAnalyticalFigures = (exp.analyticalSessions ?? []).some(
      (s) =>
        (s.sampleMeasurements?.length ?? 0) > 0 ||
        (s.savedFigures?.length ?? 0) > 0
    );
    const hasFigures = hasSurveyFigures || hasAnalyticalFigures;
    const figureTargetModule: 'uptake-survey' | 'analytical' | null =
      hasSurveyFigures
        ? 'uptake-survey'
        : hasAnalyticalFigures
          ? 'analytical'
          : null;

    const allMeasRows = buildIntegratedTrialMeasurementRows(exp, {
      includeArchivedTrials,
    });
    const trialMatrixRows = buildTrialComponentResultMatrix(exp, {
      includeArchivedTrials,
    });

    const scientificRows = buildScientificTrialResults(exp, trialMatrixRows, allMeasRows);
    const baseShared = {
      calculationEngineVersion: synthesisCalculationVersion(exp),
      projectId: exp.projectId,
      projectCode,
      projectName,
      experimentUuid: exp.uuid,
      experimentId: exp.experimentId,
      experimentTitle: exp.title,
      catalystShorthand,
      catalystCode: normalized.catalystCode?.trim() || exp.experimentId,
      supportId: normalized.supportId,
      supportName: supportData?.name ?? 'Unassigned Support',
      supportComposition: supportData?.composition ?? '—',
      supportGradeOrLot: supportGradeOrLot || '—',
      effectiveBetSurfaceAreaM2G: effectiveBet,
      betSurfaceAreaSource: betSource,
      reviewStatus: exp.scientificReviewStatus,
      isDemonstration: isSynthetic,
      hasFigures,
      figureTargetModule,
    };

    const pushIfEligible = (row: ConsolidatedResearchResultRow) => {
      if (
        includeEmptyRows ||
        row.value !== null ||
        row.qualifier === 'incompatible_units' ||
        row.qualifier === 'incompatible_basis' ||
        row.qualifier === 'incompatible_methods' ||
        row.qualifier === 'invalid_association' ||
        row.qualifier === 'distinct_samples' ||
        row.qualifier === 'qualified_only' ||
        row.measurementCount > 0
      ) {
        rows.push(row);
      }
    };

    // 1. Trial × Component Result Quantities
    for (const tr of trialMatrixRows) {
      const compMeas = allMeasRows.filter(
        (m) => m.trialId === tr.trialId && m.componentId === tr.componentId
      );
      const firstInitAna = compMeas.find(
        (m) => m.stage === 'Initial' && m.sourceKind === 'analytical_session'
      );
      const firstFinAna = compMeas.find(
        (m) => m.stage === 'Final' && m.sourceKind === 'analytical_session'
      );
      const anyAna = firstInitAna ?? firstFinAna ?? null;
      const anySurvey =
        compMeas.find((m) => m.sourceKind === 'survey_dataset') ?? null;

      const fallbackSurveyDatasetId =
        anySurvey?.sourceSessionOrDatasetId ??
        exp.activeSurveyDatasetId ??
        exp.surveyDatasets?.[0]?.id ??
        null;
      const fallbackAnalyticalSessionId =
        anyAna?.sourceSessionOrDatasetId ??
        exp.activeAnalyticalSessionId ??
        exp.analyticalSessions?.[0]?.id ??
        null;

      const compBase = {
        ...baseShared,
        trialId: tr.trialId,
        trialNumber: tr.trialNumber,
        trialLabel: tr.trialLabel,
        trialStatus: tr.trialStatus,
        componentId: tr.componentId,
        componentOrder: tr.componentOrder,
        elementSymbol: tr.elementSymbol,
        elementName: tr.elementName,
        precursorName: tr.precursorName,
        provenance: tr.provenance,
        sourceSurveyDatasetId: fallbackSurveyDatasetId,
        sourceSurveyMeasurementId: anySurvey?.sourceMeasurementId ?? null,
        sourceAnalyticalSessionId: fallbackAnalyticalSessionId,
        sourceAnalyticalMeasurementId: anyAna?.sourceMeasurementId ?? null,
      };

      const mapStageStatusToQualifier = (
        status: StageConcentrationSummary['status']
      ): ConsolidatedResultQualifier => {
        switch (status) {
          case 'ready':
            return 'derived_summary';
          case 'incompatible_units':
            return 'incompatible_units';
          case 'incompatible_basis':
            return 'incompatible_basis';
          case 'incompatible_methods':
            return 'incompatible_methods';
          case 'invalid_association':
            return 'invalid_association';
          case 'distinct_samples':
            return 'distinct_samples';
          case 'qualified_only':
            return 'qualified_only';
          default:
            return 'missing';
        }
      };

      const scientific = scientificRows.find(x => x.row.trialId === tr.trialId && x.row.componentId === tr.componentId);
      if (scientific?.basis) {
        const values = [scientific.apparent, scientific.inferredMass, scientific.amount, scientific.density,
          scientific.composition.loading, scientific.supportLoading, scientific.composition.molarRatio, scientific.composition.massRatio, scientific.actualSurfaceLoading, scientific.initialComposition.molarRatio, scientific.initialComposition.massRatio, asPercentage(scientific.composition.massFraction, '% metal-only mass'), asPercentage(scientific.composition.amountFraction, '% metal-only amount')];
        const modelKeys: ConsolidatedResearchResultQuantityKey[] = ['calculated_apparent_removed_mg','calculated_inferred_uptake_mg','calculated_amount_umol','calculated_density_umol_m2','calculated_loading_wt_pct','calculated_support_loading_pct','calculated_molar_ratio','calculated_mass_ratio','calculated_actual_surface_loading','calculated_initial_molar_ratio','calculated_initial_mass_ratio','calculated_metal_only_mass_pct','calculated_metal_only_amount_pct'];
        modelKeys.forEach((key, index) => {
          const v = values[index];
          const ref = normalized.metalComponents?.find(c => c.id === normalized.scientificPlanningBasis?.referenceComponentId);
          const orientation = [6,7,9,10].includes(index) ? ` ${tr.elementSymbol}/${ref?.elementSymbol ?? 'unassigned reference'}` : '';
          pushIfEligible({ ...compBase, rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:${key}`, quantityKey: key,
            quantityLabel: CONSOLIDATED_RESULT_QUANTITY_META[key].label + orientation, resultKind: 'derived_physical_result',
            value: v.value, unit: v.unit + orientation, qualifier: v.value === null ? 'missing' : 'derived_summary',
            measurementMethod: tr.initialSummary.distinctMethods.join('; '), reportedValueBasisSummary: scientific.context,
            aggregationLevel: 'trial_level_record', uncertaintyType: 'not_established', measurementCount: tr.initialSummary.n + tr.finalSummary.n,
            validReplicateCount: tr.initialSummary.validCount + tr.finalSummary.validCount,
            excludedOrQualifiedCount: tr.initialSummary.excludedOrQualifiedCount + tr.finalSummary.excludedOrQualifiedCount,
            sd: null, sem: null, rsdPct: null, summaryNote: v.reason || `${v.equation}; sources: ${v.inputRefs.join('; ')}`,
            assumptionNote: [...v.assumptions, scientific.basis?.specimenState ?? 'unknown state', 'Scientific model 10.4A rev0.2; uncertainty not established'].join('; '),
            provenance: isSynthetic ? 'synthetic_demo' : 'derived_calculated' });
        });
      }

      // Recorded Metal Loading (wt%)
      pushIfEligible({
        ...compBase,
        rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:recorded_metal_loading_wt_pct`,
        quantityKey: 'recorded_metal_loading_wt_pct',
        quantityLabel:
          CONSOLIDATED_RESULT_QUANTITY_META.recorded_metal_loading_wt_pct.label,
        resultKind: 'recorded_result',
        value: tr.recordedWeightLoadingWtPct,
        unit: 'wt%',
        qualifier:
          tr.recordedWeightLoadingWtPct !== null
            ? tr.recordedWeightLoadingWtPct === 0
              ? 'valid_zero'
              : 'valid_numeric'
            : 'missing',
        measurementMethod: 'Researcher Record',
        reportedValueBasisSummary: 'N/A',
        aggregationLevel: 'trial_level_record',
        uncertaintyType: 'not_applicable',
        measurementCount: tr.recordedWeightLoadingWtPct !== null ? 1 : 0,
        validReplicateCount: tr.recordedWeightLoadingWtPct !== null ? 1 : 0,
        excludedOrQualifiedCount: 0,
        sd: null,
        sem: null,
        rsdPct: null,
        summaryNote:
          tr.recordedWeightLoadingWtPct !== null
            ? 'Researcher-recorded loading'
            : 'Not recorded',
        assumptionNote: null,
      });

      // Recorded Surface Density (µmol/m²)
      pushIfEligible({
        ...compBase,
        rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:recorded_surface_density_umol_m2`,
        quantityKey: 'recorded_surface_density_umol_m2',
        quantityLabel:
          CONSOLIDATED_RESULT_QUANTITY_META.recorded_surface_density_umol_m2
            .label,
        resultKind: 'recorded_result',
        value: tr.recordedSurfaceDensityUmolM2,
        unit: 'µmol/m²',
        qualifier:
          tr.recordedSurfaceDensityUmolM2 !== null
            ? tr.recordedSurfaceDensityUmolM2 === 0
              ? 'valid_zero'
              : 'valid_numeric'
            : 'missing',
        measurementMethod: 'Researcher Record',
        reportedValueBasisSummary: 'N/A',
        aggregationLevel: 'trial_level_record',
        uncertaintyType: 'not_applicable',
        measurementCount: tr.recordedSurfaceDensityUmolM2 !== null ? 1 : 0,
        validReplicateCount: tr.recordedSurfaceDensityUmolM2 !== null ? 1 : 0,
        excludedOrQualifiedCount: 0,
        sd: null,
        sem: null,
        rsdPct: null,
        summaryNote:
          tr.recordedSurfaceDensityUmolM2 !== null
            ? 'Researcher-recorded surface density'
            : 'Not recorded',
        assumptionNote: null,
      });

      // Recorded Metal Deposition (mg)
      pushIfEligible({
        ...compBase,
        rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:recorded_deposition_mg`,
        quantityKey: 'recorded_deposition_mg',
        quantityLabel:
          CONSOLIDATED_RESULT_QUANTITY_META.recorded_deposition_mg.label,
        resultKind: 'recorded_result',
        value: tr.recordedDepositionMg,
        unit: 'mg',
        qualifier:
          tr.recordedDepositionMg !== null
            ? tr.recordedDepositionMg === 0
              ? 'valid_zero'
              : 'valid_numeric'
            : 'missing',
        measurementMethod: 'Researcher Record',
        reportedValueBasisSummary: 'N/A',
        aggregationLevel: 'trial_level_record',
        uncertaintyType: 'not_applicable',
        measurementCount: tr.recordedDepositionMg !== null ? 1 : 0,
        validReplicateCount: tr.recordedDepositionMg !== null ? 1 : 0,
        excludedOrQualifiedCount: 0,
        sd: null,
        sem: null,
        rsdPct: null,
        summaryNote:
          tr.recordedDepositionMg !== null
            ? 'Researcher-recorded deposition mass'
            : 'Not recorded',
        assumptionNote: null,
      });

      // Recorded Composition Ratio (only include when multi-component or explicitly entered)
      if (
        (normalized.metalComponents?.length ?? 1) > 1 ||
        tr.recordedCompositionRatio !== null
      ) {
        pushIfEligible({
          ...compBase,
          rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:recorded_composition_ratio`,
          quantityKey: 'recorded_composition_ratio',
          quantityLabel:
            CONSOLIDATED_RESULT_QUANTITY_META.recorded_composition_ratio.label,
          resultKind: 'recorded_result',
          value: tr.recordedCompositionRatio,
          unit: tr.recordedRatioBasisLabel || 'ratio',
          qualifier:
            tr.recordedCompositionRatio !== null
              ? tr.recordedCompositionRatio === 0
                ? 'valid_zero'
                : 'valid_numeric'
              : 'missing',
          measurementMethod: 'Researcher Record',
          reportedValueBasisSummary: 'N/A',
          aggregationLevel: 'trial_level_record',
          uncertaintyType: 'not_applicable',
          measurementCount: tr.recordedCompositionRatio !== null ? 1 : 0,
          validReplicateCount: tr.recordedCompositionRatio !== null ? 1 : 0,
          excludedOrQualifiedCount: 0,
          sd: null,
          sem: null,
          rsdPct: null,
          summaryNote: tr.recordedRatioBasisLabel || 'Composition ratio',
          assumptionNote: null,
        });
      }

      // Initial Concentration Summary (Derived Statistical Summary)
      const initSum = tr.initialSummary;
      const initQualifier = (initSum.invalidAssociationCount ?? 0) > 0 ? 'invalid_association' : mapStageStatusToQualifier(initSum.status);
      pushIfEligible({
        ...compBase,
        sourceAnalyticalSessionId:
          firstInitAna?.sourceSessionOrDatasetId ?? fallbackAnalyticalSessionId,
        sourceAnalyticalMeasurementId: firstInitAna?.sourceMeasurementId ?? null,
        rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:initial_conc_mean`,
        quantityKey: 'initial_conc_mean',
        quantityLabel:
          CONSOLIDATED_RESULT_QUANTITY_META.initial_conc_mean.label,
        resultKind: 'derived_statistical_summary',
        value: initSum.mean,
        unit: initSum.unit ?? 'ppm',
        qualifier: initQualifier,
        measurementMethod:
          initSum.distinctMethods.length > 0
            ? initSum.distinctMethods.join(' / ')
            : 'Unassigned',
        reportedValueBasisSummary:
          initSum.distinctBases.length > 0
            ? initSum.distinctBases.join(', ')
            : 'unspecified',
        aggregationLevel:
          initSum.validCount >= 2
            ? 'analytical_replicate_summary'
            : 'single_measurement',
        uncertaintyType:
          initSum.sd !== null
            ? 'sample_sd_of_replicates'
            : initSum.validCount === 1
              ? 'single_observation_no_sd'
              : 'not_applicable',
        measurementCount: initSum.replicateCount,
        validReplicateCount: initSum.validCount,
        excludedOrQualifiedCount: initSum.excludedOrQualifiedCount,
        sd: initSum.sd,
        sem: initSum.sem,
        rsdPct: initSum.rsdPct,
        summaryNote: initSum.note,
        assumptionNote: initSum.assumptionNote,
      });

      // Final Concentration Summary (Derived Statistical Summary)
      const finSum = tr.finalSummary;
      const finQualifier = (finSum.invalidAssociationCount ?? 0) > 0 ? 'invalid_association' : mapStageStatusToQualifier(finSum.status);
      pushIfEligible({
        ...compBase,
        sourceAnalyticalSessionId:
          firstFinAna?.sourceSessionOrDatasetId ?? fallbackAnalyticalSessionId,
        sourceAnalyticalMeasurementId: firstFinAna?.sourceMeasurementId ?? null,
        rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:final_conc_mean`,
        quantityKey: 'final_conc_mean',
        quantityLabel: CONSOLIDATED_RESULT_QUANTITY_META.final_conc_mean.label,
        resultKind: 'derived_statistical_summary',
        value: finSum.mean,
        unit: finSum.unit ?? 'ppm',
        qualifier: finQualifier,
        measurementMethod:
          finSum.distinctMethods.length > 0
            ? finSum.distinctMethods.join(' / ')
            : 'Unassigned',
        reportedValueBasisSummary:
          finSum.distinctBases.length > 0
            ? finSum.distinctBases.join(', ')
            : 'unspecified',
        aggregationLevel:
          finSum.validCount >= 2
            ? 'analytical_replicate_summary'
            : 'single_measurement',
        uncertaintyType:
          finSum.sd !== null
            ? 'sample_sd_of_replicates'
            : finSum.validCount === 1
              ? 'single_observation_no_sd'
              : 'not_applicable',
        measurementCount: finSum.replicateCount,
        validReplicateCount: finSum.validCount,
        excludedOrQualifiedCount: finSum.excludedOrQualifiedCount,
        sd: finSum.sd,
        sem: finSum.sem,
        rsdPct: finSum.rsdPct,
        summaryNote: finSum.note,
        assumptionNote: finSum.assumptionNote,
      });

      // Verified ΔConc (Initial Mean − Final Mean)
      const deltaConcAssumptions = [
        initSum.assumptionNote,
        finSum.assumptionNote,
        tr.verifiedDeltaConcAssumptionNote,
      ].filter((s): s is string => Boolean(s));
      const deltaConcMethods = Array.from(
        new Set([...initSum.distinctMethods, ...finSum.distinctMethods])
      );
      const deltaConcBases = Array.from(
        new Set([...initSum.distinctBases, ...finSum.distinctBases])
      );
      const deltaQualifier: ConsolidatedResultQualifier =
        tr.verifiedDeltaConc !== null
          ? 'derived_summary'
          : mapStageStatusToQualifier(tr.verifiedDeltaConcStatus === 'missing' ? 'no_measurements' : tr.verifiedDeltaConcStatus);
      pushIfEligible({
        ...compBase,
        rowKey: `${exp.uuid}:${tr.trialId}:${tr.componentId}:verified_delta_conc`,
        quantityKey: 'verified_delta_conc',
        quantityLabel:
          CONSOLIDATED_RESULT_QUANTITY_META.verified_delta_conc.label,
        resultKind: 'derived_statistical_summary',
        value: tr.verifiedDeltaConc,
        unit: tr.verifiedDeltaConcUnit ?? initSum.unit ?? finSum.unit ?? 'ppm',
        qualifier: deltaQualifier,
        measurementMethod:
          deltaConcMethods.length > 0
            ? deltaConcMethods.join(' / ')
            : 'Unassigned',
        reportedValueBasisSummary:
          deltaConcBases.length > 0 ? deltaConcBases.join(', ') : 'unspecified',
        aggregationLevel:
          initSum.validCount >= 2 || finSum.validCount >= 2
            ? 'analytical_replicate_summary'
            : 'single_measurement',
        uncertaintyType: 'not_applicable',
        measurementCount: initSum.replicateCount + finSum.replicateCount,
        validReplicateCount: initSum.validCount + finSum.validCount,
        excludedOrQualifiedCount:
          initSum.excludedOrQualifiedCount + finSum.excludedOrQualifiedCount,
        sd: null,
        sem: null,
        rsdPct: null,
        summaryNote:
          tr.verifiedDeltaConc !== null
            ? `Derived ΔC = Mean(Initial, n=${initSum.validCount}) − Mean(Final, n=${finSum.validCount})`
            : tr.verifiedDeltaConcReason || 'Requires valid compatible Initial & Final concentration summaries',
        assumptionNote:
          deltaConcAssumptions.length > 0
            ? Array.from(new Set(deltaConcAssumptions)).join(' ')
            : null,
      });
    }

    // 2. Trial-Level pH Results (Initial pH, Final pH, Verified ΔpH)
    const scopedTrials = (normalized.trials ?? []).filter(
      (t) => includeArchivedTrials || t.status === 'Active'
    );
    const primarySymbol =
      normalized.metalComponents?.map((c) => c.elementSymbol).join('-') || '—';

    for (const trial of scopedTrials) {
      const trialDeltaPh =
        trial.initialPh !== null &&
        trial.finalPh !== null &&
        Number.isFinite(trial.initialPh) &&
        Number.isFinite(trial.finalPh)
          ? usesLegacySynthesisProjection(exp) ? Number((trial.finalPh - trial.initialPh).toFixed(4)) : trial.finalPh - trial.initialPh
          : null;

      const trialBase = {
        ...baseShared,
        trialId: trial.id,
        trialNumber: trial.trialNumber,
        trialLabel: trial.trialLabel,
        trialStatus: trial.status,
        componentId: null,
        componentOrder: null,
        elementSymbol: primarySymbol,
        elementName: 'Trial-level',
        precursorName: 'All Trial Components',
        provenance: normalized.dataProvenance,
        sourceSurveyDatasetId:
          exp.activeSurveyDatasetId ?? exp.surveyDatasets?.[0]?.id ?? null,
        sourceSurveyMeasurementId: null,
        sourceAnalyticalSessionId:
          exp.activeAnalyticalSessionId ??
          exp.analyticalSessions?.[0]?.id ??
          null,
        sourceAnalyticalMeasurementId: null,
      };

      pushIfEligible({
        ...trialBase,
        rowKey: `${exp.uuid}:${trial.id}:trial:trial_initial_ph`,
        quantityKey: 'trial_initial_ph',
        quantityLabel: CONSOLIDATED_RESULT_QUANTITY_META.trial_initial_ph.label,
        resultKind: 'recorded_result',
        value: trial.initialPh,
        unit: 'pH',
        qualifier:
          trial.initialPh !== null
            ? trial.initialPh === 0
              ? 'valid_zero'
              : 'valid_numeric'
            : 'missing',
        measurementMethod: 'pH Meter',
        reportedValueBasisSummary: 'N/A',
        aggregationLevel: 'trial_level_record',
        uncertaintyType: 'single_observation_no_sd',
        measurementCount: trial.initialPh !== null ? 1 : 0,
        validReplicateCount: trial.initialPh !== null ? 1 : 0,
        excludedOrQualifiedCount: 0,
        sd: null,
        sem: null,
        rsdPct: null,
        summaryNote:
          trial.initialPh !== null ? 'Recorded trial pHi' : 'Not recorded',
        assumptionNote: null,
      });

      pushIfEligible({
        ...trialBase,
        rowKey: `${exp.uuid}:${trial.id}:trial:trial_final_ph`,
        quantityKey: 'trial_final_ph',
        quantityLabel: CONSOLIDATED_RESULT_QUANTITY_META.trial_final_ph.label,
        resultKind: 'recorded_result',
        value: trial.finalPh,
        unit: 'pH',
        qualifier:
          trial.finalPh !== null
            ? trial.finalPh === 0
              ? 'valid_zero'
              : 'valid_numeric'
            : 'missing',
        measurementMethod: 'pH Meter',
        reportedValueBasisSummary: 'N/A',
        aggregationLevel: 'trial_level_record',
        uncertaintyType: 'single_observation_no_sd',
        measurementCount: trial.finalPh !== null ? 1 : 0,
        validReplicateCount: trial.finalPh !== null ? 1 : 0,
        excludedOrQualifiedCount: 0,
        sd: null,
        sem: null,
        rsdPct: null,
        summaryNote:
          trial.finalPh !== null ? 'Recorded trial pHf' : 'Not recorded',
        assumptionNote: null,
      });

      if (trialDeltaPh !== null) {
        pushIfEligible({
          ...trialBase,
          rowKey: `${exp.uuid}:${trial.id}:trial:trial_delta_ph`,
          quantityKey: 'trial_delta_ph',
          quantityLabel: CONSOLIDATED_RESULT_QUANTITY_META.trial_delta_ph.label,
          resultKind: 'derived_statistical_summary',
          value: trialDeltaPh,
          unit: 'pH',
          qualifier: 'derived_summary',
          measurementMethod: 'pH Meter',
          reportedValueBasisSummary: 'N/A',
          aggregationLevel: 'trial_level_record',
          uncertaintyType: 'not_applicable',
          measurementCount: 2,
          validReplicateCount: 2,
          excludedOrQualifiedCount: 0,
          sd: null,
          sem: null,
          rsdPct: null,
          summaryNote: 'Derived ΔpH = pHf − pHi',
          assumptionNote: null,
        });
      }
    }
  }

  return rows;
}

export function filterConsolidatedResearchResults(
  rows: ConsolidatedResearchResultRow[],
  filter: ConsolidatedResearchResultsFilter
): ConsolidatedResearchResultRow[] {
  const qSearch = (filter.searchQuery ?? '').trim().toLowerCase();
  const qLot = (filter.supportGradeOrLot ?? '').trim().toLowerCase();
  const qTrial = (filter.trialQuery ?? '').trim().toLowerCase();
  const qMetal = (filter.elementSymbol ?? '').trim().toLowerCase();

  return rows.filter((row) => {
    if (filter.projectId && filter.projectId !== 'all') {
      if ((row.projectId ?? 'unassigned') !== filter.projectId) return false;
    }
    if (filter.experimentUuid && filter.experimentUuid !== 'all') {
      if (row.experimentUuid !== filter.experimentUuid) return false;
    }
    if (filter.supportId && filter.supportId !== 'all') {
      if ((row.supportId ?? 'unassigned') !== filter.supportId) return false;
    }
    if (qLot && qLot !== 'all') {
      if (!row.supportGradeOrLot.toLowerCase().includes(qLot)) return false;
    }
    if (qMetal && qMetal !== 'all') {
      const symbols = row.elementSymbol
        .toLowerCase()
        .split(/[-+,\s/]+/)
        .filter(Boolean);
      if (!symbols.includes(qMetal)) return false;
    }
    if (qTrial && qTrial !== 'all') {
      const trialHay = `${row.trialId} ${row.trialLabel} trial ${row.trialNumber}`.toLowerCase();
      if (!trialHay.includes(qTrial)) return false;
    }
    if (filter.quantityKey && filter.quantityKey !== 'all') {
      if (row.quantityKey !== filter.quantityKey) return false;
    }
    if (filter.qualifier && filter.qualifier !== 'all') {
      if (row.qualifier !== filter.qualifier) return false;
    }
    if (filter.reviewStatus && filter.reviewStatus !== 'all') {
      if (row.reviewStatus !== filter.reviewStatus) return false;
    }
    if (filter.resultKind && filter.resultKind !== 'all') {
      if (row.resultKind !== filter.resultKind) return false;
    }
    if (qSearch) {
      const haystack = [
        row.projectCode,
        row.projectName,
        row.experimentId,
        row.experimentTitle,
        row.catalystShorthand,
        row.supportName,
        row.supportGradeOrLot,
        row.trialLabel,
        row.elementSymbol,
        row.precursorName,
        row.quantityLabel,
        row.summaryNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(qSearch)) return false;
    }
    return true;
  });
}

export interface ConsolidatedResultComparisonPoint {
  rowKey: string;
  label: string;
  experimentId: string;
  catalystShorthand: string;
  trialLabel: string;
  componentLabel: string;
  supportLabel: string;
  value: number;
  sd: number | null;
  sem: number | null;
  unit: string;
  validReplicateCount: number;
  resultKind: 'recorded_result' | 'derived_statistical_summary' | 'derived_physical_result';
  measurementMethod: string;
  reportedValueBasisSummary: string;
  aggregationLevel: ConsolidatedResultAggregationLevel;
  uncertaintyType: ConsolidatedResultUncertaintyType;
  provenance: DataProvenance;
  isDemonstration: boolean;
}

export interface ConsolidatedResultComparisonReport {
  isCompatible: boolean;
  incompatibilityReason: string | null;
  quantityKey: ConsolidatedResearchResultQuantityKey | null;
  quantityLabel: string;
  targetUnit: string | null;
  assumptionNotes: string[];
  comparabilityWarnings: string[];
  containsPreAggregatedSummaries: boolean;
  summaryMeanBasisLabel: string;
  distinctMethods: string[];
  points: ConsolidatedResultComparisonPoint[];
  omittedCount: number;
  descriptiveStats: DescriptiveStatsData | null;
  distinctSupports: string[];
  containsMixedProvenance: boolean;
  containsSynthetic: boolean;
}

/**
 * Builds a strictly compatible, non-causal comparison dataset from selected
 * Consolidated Research Result rows (§9 & Phase 10.3 §4). Converts compatible
 * units only under explicit supported assumptions, scales SD/SEM cleanly even
 * when value === 0, surfaces structured comparability context warnings, and
 * distinguishes unweighted means of selected results from pooled underlying replicates.
 */
export function buildConsolidatedResultComparisonData(
  rows: ConsolidatedResearchResultRow[],
  selectedRowKeys: string[]
): ConsolidatedResultComparisonReport {
  const keySet = new Set(selectedRowKeys);
  const selected = rows.filter((r) => keySet.has(r.rowKey));

  const emptyFailure = (
    incompatibilityReason: string,
    quantityKey: ConsolidatedResearchResultQuantityKey | null,
    quantityLabel: string,
    targetUnit: string | null,
    omittedCount: number
  ): ConsolidatedResultComparisonReport => ({
    isCompatible: false,
    incompatibilityReason,
    quantityKey,
    quantityLabel,
    targetUnit,
    assumptionNotes: [],
    comparabilityWarnings: [],
    containsPreAggregatedSummaries: false,
    summaryMeanBasisLabel: 'Unavailable',
    distinctMethods: [],
    points: [],
    omittedCount,
    descriptiveStats: null,
    distinctSupports: [],
    containsMixedProvenance: false,
    containsSynthetic: selected.some((r) => r.isDemonstration),
  });

  if (selected.length === 0) {
    return emptyFailure(
      'Select at least one consolidated result row to compare.',
      null,
      'None Selected',
      null,
      0
    );
  }

  const distinctQuantities = Array.from(
    new Set(selected.map((r) => r.quantityKey))
  );
  if (distinctQuantities.length > 1) {
    const labels = distinctQuantities.map(
      (k) => CONSOLIDATED_RESULT_QUANTITY_META[k]?.shortLabel ?? k
    );
    return emptyFailure(
      `Cannot compare incompatible result quantities together (${labels.join(', ')}). Select rows sharing the same recorded quantity.`,
      null,
      labels.join(' vs. '),
      null,
      selected.length
    );
  }

  const quantityKey = distinctQuantities[0];
  const quantityLabel =
    CONSOLIDATED_RESULT_QUANTITY_META[quantityKey]?.label ?? quantityKey;
  const numericRows = selected.filter(
    (r) => r.value !== null && Number.isFinite(r.value)
  );
  const omittedCount = selected.length - numericRows.length;

  if (numericRows.length === 0) {
    return emptyFailure(
      'Selected rows contain no numeric values (missing, qualified, or blocked).',
      quantityKey,
      quantityLabel,
      selected[0]?.unit ?? null,
      omittedCount
    );
  }

  const targetUnit = (numericRows[0].unit || '').trim();
  const assumptionNotes: string[] = [];
  const points: ConsolidatedResultComparisonPoint[] = [];

  for (const row of numericRows) {
    const rowUnit = (row.unit || '').trim();
    let val = row.value as number;
    let sd = row.sd;
    let sem = row.sem;

    if (rowUnit !== targetUnit) {
      const conv = convertUnit(val, rowUnit, targetUnit);
      if (!conv.ok || conv.value === null) {
        return emptyFailure(
          `Incompatible scientific units (${rowUnit} vs. ${targetUnit}) cannot be compared on a shared numeric axis.`,
          quantityKey,
          quantityLabel,
          null,
          selected.length
        );
      }
      // Compute linear scale factor at unit magnitude (1) so SD/SEM scale accurately even when val === 0
      const unitScaleConv = convertUnit(1, rowUnit, targetUnit);
      const scaleFactor =
        unitScaleConv.ok && unitScaleConv.value !== null
          ? unitScaleConv.value
          : val !== 0
            ? conv.value / val
            : 1;
      val = conv.value;
      if (sd !== null) sd = Math.abs(sd * scaleFactor);
      if (sem !== null) sem = Math.abs(sem * scaleFactor);
      if (conv.assumptionNote) {
        assumptionNotes.push(conv.assumptionNote);
      } else {
        assumptionNotes.push(
          `Converted compatible unit ${rowUnit} → ${targetUnit} explicitly.`
        );
      }
    }

    if (row.assumptionNote) {
      assumptionNotes.push(row.assumptionNote);
    }

    const componentLabel =
      row.componentOrder !== null
        ? `M${row.componentOrder}:${row.elementSymbol}`
        : row.elementSymbol;

    points.push({
      rowKey: row.rowKey,
      label: `${row.experimentId} · ${row.trialLabel} · ${componentLabel}`,
      experimentId: row.experimentId,
      catalystShorthand: row.catalystShorthand,
      trialLabel: row.trialLabel,
      componentLabel,
      supportLabel:
        row.supportGradeOrLot && row.supportGradeOrLot !== '—'
          ? `${row.supportName} (${row.supportGradeOrLot})`
          : row.supportName,
      value: val,
      sd,
      sem,
      unit: targetUnit,
      validReplicateCount: row.validReplicateCount,
      resultKind: row.resultKind,
      measurementMethod: row.measurementMethod,
      reportedValueBasisSummary: row.reportedValueBasisSummary,
      aggregationLevel: row.aggregationLevel,
      uncertaintyType: row.uncertaintyType,
      provenance: row.provenance,
      isDemonstration: row.isDemonstration,
    });
  }

  const statsRes = computeDescriptiveStatistics(
    points.map((p) => p.value),
    { unit: targetUnit }
  );
  const distinctSupports = Array.from(
    new Set(numericRows.map((r) => r.supportName))
  );
  const distinctSupportLots = Array.from(
    new Set(
      numericRows
        .map((r) => `${r.supportName} [${r.supportGradeOrLot || '—'}]`)
    )
  );
  const distinctMetals = Array.from(
    new Set(numericRows.map((r) => r.elementSymbol).filter(Boolean))
  );
  const distinctMethods = Array.from(
    new Set(numericRows.map((r) => r.measurementMethod).filter(Boolean))
  );
  const distinctBases = Array.from(
    new Set(
      numericRows
        .map((r) => r.reportedValueBasisSummary)
        .filter((b) => Boolean(b && b !== 'N/A'))
    )
  );
  const distinctAggregationLevels = Array.from(
    new Set(numericRows.map((r) => r.aggregationLevel))
  );
  const distinctResultKinds = Array.from(
    new Set(numericRows.map((r) => r.resultKind))
  );
  const distinctProvenances = Array.from(
    new Set(
      numericRows.map((r) =>
        r.isDemonstration ? 'synthetic_demo' : r.provenance
      )
    )
  );

  const containsSynthetic = numericRows.some((r) => r.isDemonstration);
  const containsNonSynthetic = numericRows.some((r) => !r.isDemonstration);
  const containsMixedProvenance =
    (containsSynthetic && containsNonSynthetic) || distinctProvenances.length > 1;
  const containsPreAggregatedSummaries = numericRows.some(
    (r) =>
      r.aggregationLevel === 'analytical_replicate_summary' ||
      r.validReplicateCount >= 2
  );

  const comparabilityWarnings: string[] = [];
  if (distinctMethods.length > 1) {
    comparabilityWarnings.push(
      `Mixed measurement methods (${distinctMethods.join(' vs. ')}) — compare instrument biases explicitly.`
    );
  }
  if (distinctBases.length > 1) {
    comparabilityWarnings.push(
      `Mixed concentration bases (${distinctBases.join(' vs. ')}) across compared records.`
    );
  }
  if (distinctMetals.length > 1) {
    comparabilityWarnings.push(
      `Multiple metal identities (${distinctMetals.join(', ')}) are displayed on a shared axis.`
    );
  }
  if (distinctSupports.length > 1) {
    comparabilityWarnings.push(
      `Multiple support materials (${distinctSupports.join(', ')}) — non-identical surface chemistry/PZC/BET contexts.`
    );
  } else if (distinctSupportLots.length > 1) {
    comparabilityWarnings.push(
      `Different support grades/lots (${distinctSupportLots.length} distinct lots) are compared.`
    );
  }
  if (distinctResultKinds.length > 1) {
    comparabilityWarnings.push(
      'Mixes researcher-recorded results with derived statistical summaries.'
    );
  }
  if (distinctAggregationLevels.length > 1) {
    comparabilityWarnings.push(
      'Mixes single observations/trial records with multi-replicate analytical means.'
    );
  }
  if (containsMixedProvenance) {
    comparabilityWarnings.push(
      containsSynthetic
        ? 'Mixes synthetic demonstration records with experimental/reference records.'
        : `Mixed data provenance (${distinctProvenances.join(', ')}).`
    );
  }

  const summaryMeanBasisLabel = containsPreAggregatedSummaries
    ? 'Unweighted mean of selected result values (not weighted by underlying replicate counts n; between-result SD ≠ within-sample replicate SD)'
    : 'Unweighted mean of selected records (between-result sample SD, n−1)';

  return {
    isCompatible: true,
    incompatibilityReason: null,
    quantityKey,
    quantityLabel,
    targetUnit,
    assumptionNotes: Array.from(new Set(assumptionNotes)),
    comparabilityWarnings,
    containsPreAggregatedSummaries,
    summaryMeanBasisLabel,
    distinctMethods,
    points,
    omittedCount,
    descriptiveStats: statsRes.value ?? null,
    distinctSupports,
    containsMixedProvenance,
    containsSynthetic,
  };
}

function escapeCsvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  const safe = sanitizeSpreadsheetCell(String(value));
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Exports Consolidated Research Results to RFC-4180 CSV with full stored numeric
 * precision (including negative values such as ΔpH), identifiers, units, method,
 * aggregation/uncertainty type, qualifiers, provenance, review status, and
 * spreadsheet formula-injection sanitization (§10).
 */
export function exportConsolidatedResearchResultsCsv(
  rows: ConsolidatedResearchResultRow[]
): string {
  const headers = [
    'Project Code',
    'Project Name',
    'Experiment ID',
    'Experiment Title',
    'Catalyst Shorthand',
    'Support Identity',
    'Support Grade / Lot',
    'Effective BET (m²/g)',
    'Trial ID',
    'Trial Number',
    'Trial Label',
    'Trial Status',
    'Component ID',
    'Metal Identity',
    'Precursor',
    'Result Quantity',
    'Result Category',
    'Measurement Method',
    'Aggregation Level',
    'Uncertainty Type',
    'Value (Full Precision)',
    'Scientific Unit',
    'Valid Replicates (n)',
    'Total Linked Measurements',
    'Sample SD',
    'SEM',
    'RSD (%)',
    'Measurement Qualifier',
    'Summary Note',
    'Assumption / Basis Note',
    'Data Provenance',
    'Scientific Review Status',
    'Synthetic Demo',
    'Calculation Engine Version',
  ];

  const lines: string[] = [headers.map(escapeCsvField).join(',')];

  for (const row of rows) {
    lines.push(
      [
        row.projectCode,
        row.projectName,
        row.experimentId,
        row.experimentTitle,
        row.catalystShorthand,
        row.supportName,
        row.supportGradeOrLot,
        row.effectiveBetSurfaceAreaM2G,
        row.trialId,
        row.trialNumber,
        row.trialLabel,
        row.trialStatus,
        row.componentId ?? 'trial-level',
        row.elementSymbol,
        row.precursorName,
        row.quantityLabel,
        row.resultKind === 'recorded_result'
          ? 'Recorded Result'
          : row.value !== null && row.qualifier === 'derived_summary'
            ? 'Verified Derived Statistical Summary'
            : 'Blocked / Unavailable Derived Summary',
        row.measurementMethod,
        row.aggregationLevel,
        row.uncertaintyType,
        row.value,
        row.unit,
        row.validReplicateCount,
        row.measurementCount,
        row.sd,
        row.sem,
        row.rsdPct,
        row.qualifier,
        row.summaryNote,
        row.assumptionNote ?? '',
        row.provenance,
        row.reviewStatus,
        row.isDemonstration ? 'Yes' : 'No',
        row.calculationEngineVersion ?? CALC_ENGINE_VERSION,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

