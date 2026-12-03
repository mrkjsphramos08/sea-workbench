import {
  AnalyticalReviewStatus,
  AnalyticalSession,
  BatchConfiguration,
  DataProvenance,
  ElementReferenceRecord,
  Experiment,
  InstrumentMeasurement,
  MaterialSnapshot,
  MeasurementQualityStatus,
  MeasurementValueQualifier,
  Precursor,
  PrecursorPhysicalForm,
  ResearchProject,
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
import { convertUnit } from '../calculations/units';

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
  provenance: DataProvenance = 'user_entered'
): SynthesisTrialComponentRecord {
  return {
    componentId: component.id,
    elementSymbol: component.elementSymbol,
    initialMeasurementIds: [],
    finalMeasurementIds: [],
    linkedSurveyMeasurementId: null,
    recordedDepositionMg: null,
    recordedSurfaceDensityUmolM2: component.recordedSurfaceDensityUmolM2 ?? null,
    recordedWeightLoadingWtPct: component.recordedMetalLoadingWtPct ?? null,
    recordedCompositionRatio: component.targetRatioWrtM1 ?? null,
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
            elRef?.iupacAtomicWeightGPerMol ?? comp.atomicWeightGPerMol ?? null,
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
          return createTrialComponentRecordForComponent(comp, batch.dataProvenance);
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
          createTrialComponentRecordForComponent(comp, batch.dataProvenance)
        ),
        postSynthesisTimestamp: '',
        observations: '',
        deviationNotes: '',
      },
    ];
  }

  // 3. Mirror Component 1 and Trial 1 back onto scalar BatchConfiguration fields for legacy readers
  const primaryComp = metalComponents[0];
  const primaryTrial = trials.find((t) => t.status === 'Active') ?? trials[0];
  const primaryTrialComp = primaryTrial?.componentRecords.find(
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
      primaryTrialComp?.recordedWeightLoadingWtPct ??
      primaryComp?.recordedMetalLoadingWtPct ??
      batch.actualMeasuredMetalLoadingWtPct,
    plannedPrecursorConcPpm:
      primaryComp?.plannedInitialConcPpm ?? batch.plannedPrecursorConcPpm,
    actualPrecursorConcPpm:
      primaryComp?.recordedInitialConcPpm ?? batch.actualPrecursorConcPpm,
    actualSupportMassG:
      primaryTrial?.supportMassG !== undefined
        ? primaryTrial.supportMassG
        : batch.actualSupportMassG,
    actualSolutionVolumeMl:
      primaryTrial?.solutionVolumeMl !== undefined
        ? primaryTrial.solutionVolumeMl
        : batch.actualSolutionVolumeMl,
    actualInitialPh:
      primaryTrial?.initialPh !== undefined
        ? primaryTrial.initialPh
        : batch.actualInitialPh,
    actualFinalPh:
      primaryTrial?.finalPh !== undefined
        ? primaryTrial.finalPh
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
  const base = ensureNormalizedSynthesisRecords(currentBatch, precursors);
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
    const activeIdx = Math.max(
      0,
      nextTrials.findIndex((t) => t.status === 'Active')
    );
    const t0 = { ...nextTrials[activeIdx] };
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
    nextTrials[activeIdx] = t0;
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

  // Also synchronize any recorded loading/surface density edits on Component 1 to Trial 1 if Trial 1 had matching values
  const primaryComp = nextComponents[0];
  let nextTrials = normalized.trials ?? [];
  if (primaryComp && primaryComp.id === componentId && nextTrials.length > 0) {
    nextTrials = nextTrials.map((t, idx) => {
      if (idx !== 0) return t;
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

  // Also mirror Trial 1 / Component 1 recorded weight loading and surface density onto Component 1
  const isFirstTrial = normalized.trials?.[0]?.id === trialId;
  const isFirstComp = normalized.metalComponents?.[0]?.id === componentId;
  let nextComponents = normalized.metalComponents ?? [];
  if (isFirstTrial && isFirstComp) {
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
  sourceMeasurementId: string;
  sampleId: string;
  sampleIdentifier: string;
  replicateId: string;
  recordedValue: number | null;
  effectiveValue: number | null;
  originalValueToken: string | null;
  suppliedLimitValue: number | null;
  suppliedLimitType: string | null;
  unit: string;
  qualifier: MeasurementValueQualifier;
  qualityStatus: MeasurementQualityStatus;
  reviewStatus: AnalyticalReviewStatus | 'Unreviewed';
  isExplicitlyAssociated: boolean;
}

function analyteMatchesSymbol(analyteStr: string, elementSymbol: string): boolean {
  const normAnalyte = analyteStr.trim().toLowerCase();
  const normSym = elementSymbol.trim().toLowerCase();
  if (!normAnalyte || !normSym) return false;
  if (normAnalyte === normSym) return true;
  // Match e.g. 'Pt (214.423 nm)' or 'Co 228.616'
  const firstToken = normAnalyte.split(/[\s(/-]+/)[0];
  return firstToken === normSym;
}

export function buildIntegratedTrialMeasurementRows(
  experiment: Experiment,
  options?: {
    trialIdFilter?: string | 'all';
    componentIdFilter?: string | 'all';
    includeArchivedTrials?: boolean;
  }
): IntegratedTrialMeasurementRow[] {
  const normalizedBatch = ensureNormalizedSynthesisRecords(experiment.batch);
  const trials = (normalizedBatch.trials ?? []).filter(
    (t) => options?.includeArchivedTrials || t.status === 'Active'
  );
  const components = normalizedBatch.metalComponents ?? [];
  const compMap = new Map(components.map((c) => [c.id, c]));

  // Index all authoritative InstrumentMeasurements across AnalyticalSessions
  const allAnalyticalSessions: AnalyticalSession[] =
    experiment.analyticalSessions ?? [];
  const instMap = new Map<
    string,
    { session: AnalyticalSession; measurement: InstrumentMeasurement }
  >();
  for (const session of allAnalyticalSessions) {
    for (const m of session.sampleMeasurements ?? []) {
      instMap.set(m.id, { session, measurement: m });
    }
  }

  // Index all authoritative SurveyMeasurements across SurveyDatasets
  const surveyMap = new Map<
    string,
    { datasetId: string; datasetLabel: string; measurement: SurveyMeasurement }
  >();
  for (const ds of experiment.surveyDatasets ?? []) {
    for (const sm of ds.measurements ?? []) {
      surveyMap.set(sm.id, {
        datasetId: ds.id,
        datasetLabel: `${ds.datasetId} (${ds.title})`,
        measurement: sm,
      });
    }
  }

  const rows: IntegratedTrialMeasurementRow[] = [];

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

      // If explicit IDs are associated, project them; otherwise on Trial 1 project matching analyte Initial/Final measurements from the active analytical session
      const useAutoDiscovery =
        trial.trialNumber === 1 &&
        explicitInitialIds.size === 0 &&
        explicitFinalIds.size === 0;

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
          }
        }

        if (useAutoDiscovery) {
          const activeSession =
            allAnalyticalSessions.find(
              (s) => s.id === experiment.activeAnalyticalSessionId
            ) ?? allAnalyticalSessions[0];
          if (activeSession) {
            for (const m of activeSession.sampleMeasurements ?? []) {
              if (
                m.stage === stage &&
                analyteMatchesSymbol(m.analyte, comp.elementSymbol)
              ) {
                matchedInstEntries.push({
                  session: activeSession,
                  measurement: m,
                  isExplicit: false,
                });
              }
            }
          }
        }

        for (const { session, measurement, isExplicit } of matchedInstEntries) {
          const effectiveQual = resolveEffectiveMeasurementQualifier(measurement);
          const reviewRec = (session.reviewRecords ?? []).find(
            (r) => r.recordId === measurement.id
          );
          const sourceLabel = `${session.sessionId} (${session.technique})`;
          const dilutionFactor =
            measurement.reportedValueBasis === 'already_dilution_corrected'
              ? 1
              : measurement.dilutionFactor !== null &&
                  Number.isFinite(measurement.dilutionFactor) &&
                  measurement.dilutionFactor > 0
                ? measurement.dilutionFactor
                : 1;
          const effectiveValue =
            measurement.reportedConc !== null &&
            Number.isFinite(measurement.reportedConc)
              ? Number((measurement.reportedConc * dilutionFactor).toFixed(6))
              : null;
          rows.push({
            rowKey: `${trial.id}:${comp.id}:${stage}:inst:${measurement.id}`,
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
            sourceMeasurementId: measurement.id,
            sampleId: measurement.sampleId,
            sampleIdentifier: measurement.sampleId,
            replicateId: measurement.replicateId || 'R1',
            recordedValue: measurement.reportedConc,
            effectiveValue,
            originalValueToken: measurement.originalValueToken ?? null,
            suppliedLimitValue: measurement.suppliedLimitValue ?? null,
            suppliedLimitType: measurement.suppliedLimitType ?? null,
            unit: measurement.concUnit || 'ppm',
            qualifier: effectiveQual,
            qualityStatus: measurement.qualityStatus,
            reviewStatus: reviewRec?.status ?? 'Unreviewed',
            isExplicitlyAssociated: isExplicit,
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
              sourceMeasurementId: sm.id,
              sampleId: sm.sampleId,
              sampleIdentifier: sm.sampleId,
              replicateId: sm.replicateId || 'R1',
              recordedValue: val,
              effectiveValue: val,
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
              reviewStatus: 'Unreviewed',
              isExplicitlyAssociated: true,
            });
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
  status: 'ready' | 'no_measurements' | 'incompatible_units' | 'qualified_only';
  note: string;
}

export function summarizeStageMeasurements(
  rows: IntegratedTrialMeasurementRow[],
  stageFilter?: 'Initial' | 'Final'
): StageConcentrationSummary {
  const stageRows = stageFilter
    ? rows.filter((r) => r.stage === stageFilter)
    : rows;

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
    };
  }

  const validRows = stageRows.filter((r) => {
    const val = r.effectiveValue ?? r.recordedValue;
    return (
      val !== null &&
      Number.isFinite(val) &&
      r.qualityStatus !== 'excluded_by_user' &&
      (r.qualifier === 'valid_numeric' || r.qualifier === 'valid_zero')
    );
  });
  const excludedOrQualifiedCount = stageRows.length - validRows.length;

  if (validRows.length === 0) {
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
      note: 'All linked measurements are qualified (<LOD/<LOQ/ND) or excluded',
    };
  }

  const distinctUnits = Array.from(
    new Set(validRows.map((r) => (r.unit || 'ppm').trim()))
  );
  if (distinctUnits.length > 1) {
    return {
      n: validRows.length,
      replicateCount: stageRows.length,
      validCount: validRows.length,
      excludedOrQualifiedCount,
      mean: null,
      sd: null,
      sem: null,
      rsdPct: null,
      unit: null,
      status: 'incompatible_units',
      note: `Mixed units (${distinctUnits.join(', ')}) blocked from averaging`,
    };
  }

  const targetUnit = distinctUnits[0] || 'ppm';
  const values = validRows.map((r) => (r.effectiveValue ?? r.recordedValue) as number);
  const statsResult = computeDescriptiveStatistics(values, { unit: targetUnit });
  const stats: DescriptiveStatsData | null = statsResult.value ?? null;

  return {
    n: validRows.length,
    replicateCount: stageRows.length,
    validCount: validRows.length,
    excludedOrQualifiedCount,
    mean: stats?.mean ?? null,
    sd: stats?.sampleStdDev ?? null,
    sem: stats?.sem ?? null,
    rsdPct: stats?.rsdPercent ?? null,
    unit: targetUnit,
    status: 'ready',
    note:
      excludedOrQualifiedCount > 0
        ? `${validRows.length} valid (${excludedOrQualifiedCount} qualified/excluded omitted)`
        : `${validRows.length} valid replicate${validRows.length === 1 ? '' : 's'}`,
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
        ? Number((trial.finalPh - trial.initialPh).toFixed(4))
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

      const initialSummary = summarizeStageMeasurements(initRows);
      const finalSummary = summarizeStageMeasurements(finalRows);

      let verifiedDeltaConc: number | null = null;
      let verifiedDeltaConcUnit: string | null = null;
      let verifiedDeltaConcAssumptionNote: string | null = null;

      if (
        initialSummary.status === 'ready' &&
        finalSummary.status === 'ready' &&
        initialSummary.mean !== null &&
        finalSummary.mean !== null &&
        initialSummary.unit &&
        finalSummary.unit
      ) {
        if (initialSummary.unit === finalSummary.unit) {
          verifiedDeltaConc = Number(
            (initialSummary.mean - finalSummary.mean).toFixed(6)
          );
          verifiedDeltaConcUnit = initialSummary.unit;
        } else {
          const conv = convertUnit(
            finalSummary.mean,
            finalSummary.unit,
            initialSummary.unit
          );
          if (conv.ok && conv.value !== null) {
            verifiedDeltaConc = Number(
              (initialSummary.mean - conv.value).toFixed(6)
            );
            verifiedDeltaConcUnit = initialSummary.unit;
            verifiedDeltaConcAssumptionNote = conv.assumptionNote ?? null;
          }
        }
      }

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
        recordedDepositionMg: cr.recordedDepositionMg,
        recordedSurfaceDensityUmolM2:
          cr.recordedSurfaceDensityUmolM2 ?? comp.recordedSurfaceDensityUmolM2 ?? null,
        recordedWeightLoadingWtPct:
          cr.recordedWeightLoadingWtPct ?? comp.recordedMetalLoadingWtPct ?? null,
        recordedCompositionRatio:
          cr.recordedCompositionRatio ?? comp.targetRatioWrtM1 ?? null,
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
          cr.recordedWeightLoadingWtPct ?? comp.recordedMetalLoadingWtPct;
        if (wt !== null && Number.isFinite(wt)) {
          loadingTokens.push(`${comp.elementSymbol}: ${wt.toFixed(2)} wt%`);
          sumWt += wt;
          countWt++;
        } else {
          loadingTokens.push(`${comp.elementSymbol}: —`);
        }

        const sd =
          cr.recordedSurfaceDensityUmolM2 ?? comp.recordedSurfaceDensityUmolM2;
        if (sd !== null && Number.isFinite(sd)) {
          sdTokens.push(`${comp.elementSymbol}: ${sd.toFixed(3)} µmol/m²`);
          sumSd += sd;
          countSd++;
        } else {
          sdTokens.push(`${comp.elementSymbol}: —`);
        }

        const ratio = cr.recordedCompositionRatio ?? comp.targetRatioWrtM1;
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
          countSd > 0 ? Number(sumSd.toFixed(4)) : null,
        totalRecordedWeightLoadingWtPct:
          countWt > 0 ? Number(sumWt.toFixed(4)) : null,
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

