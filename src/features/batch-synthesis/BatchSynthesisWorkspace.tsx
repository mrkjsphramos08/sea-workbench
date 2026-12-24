'use client';

import {
  BalanceInputs,
  ScientificPlanWorksheet,
  ScientificResultsTable,
} from './ScientificWorksheet';
import {
  buildScientificPlan,
  defaultBalanceBasis,
} from '../../domain/synthesis/scientificModelProjection';
import React, { useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  Plus,
  Trash2,
  AlertTriangle,
  BookmarkPlus,
  FileStack,
  ChevronDown,
  ChevronRight,
  Layers,
  FlaskConical,
  Table2,
  BarChart3,
  Copy,
  Archive,
  RotateCcw,
  ExternalLink,
  Link2,
  Undo2,
  Redo2,
  ClipboardCopy,
  ClipboardPaste,
  ArrowDownToLine,
  SlidersHorizontal,
  CheckCircle2,
  Timer,
  History,
  X,
} from 'lucide-react';
import {
  ActiveModule,
  BatchConfiguration,
  DataProvenance,
  Experiment,
  ExperimentTemplate,
  InstrumentMeasurement,
  Precursor,
  PrecursorPhysicalForm,
  ResearchPlanMetadata,
  ResearchProject,
  ScientificReviewStatus,
  Support,
  SupportBatchInstanceRecord,
  SynthesisMetalComponentRecord,
  SynthesisPostProcessingRecord,
  SynthesisTrialComponentRecord,
  SynthesisTrialRecord,
  SynthesisWorksheetViewTab,
  WORKSPACE_SCHEMA_VERSION,
} from '../../domain/models/types';
import {
  evaluateBatchSynthesisBoundary,
  formatScientificNumber,
} from '../../domain/calculations/seaMath';
import {
  CATALYST_ELEMENT_REFERENCES,
  TrialComponentResultMatrixRow,
  addSynthesisMetalComponent,
  addSynthesisTrial,
  buildIntegratedTrialMeasurementRows,
  synthesisStatusLabel,
  validateTrialMeasurementAssociation,
  buildTrialComponentResultMatrix,
  duplicateSynthesisTrialStructure,
  ensureNormalizedSynthesisRecords,
  formatCatalystShorthandIdentity,
  lookupElementReference,
  removeSynthesisMetalComponent,
  updateSynthesisMetalComponent,
  updateSynthesisTrial,
  updateSynthesisTrialComponent,
} from '../../domain/synthesis/synthesisWorksheetEngine';
import {
  GridColumnSpec,
  isCellInNormalizedSelection,
  parseSpreadsheetNumericToken,
} from '../../domain/spreadsheet/spreadsheetEngine';
import { useSpreadsheetGrid } from '../../components/spreadsheet/useSpreadsheetGrid';
import { SpreadsheetCell } from '../../components/spreadsheet/SpreadsheetCell';
import {
  ManualPasteDialog,
  PastePreviewModal,
} from '../../components/spreadsheet/PastePreviewModal';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Modal,
  NumericInput,
  PROVENANCE_LABELS,
  Panel,
  PanelHeader,
  ProvenanceIndicator,
  VerificationIndicator,
  inputBaseClass,
} from '../../components/ui/Primitives';
import { SaveStatus } from '../../store/useWorkbenchStore';

const REVIEW_STATUSES: ScientificReviewStatus[] = [
  'Unreviewed',
  'Pending Peer Review',
  'Reviewed',
  'Demonstration Fixture',
];

const PROVENANCE_OPTIONS: DataProvenance[] = [
  'user_entered',
  'measured_experimental',
  'manufacturer_spec',
  'literature_reference',
  'theoretical_estimate',
  'synthetic_demo',
  'unavailable',
];

interface PlanParameterGridRow {
  id: string;
  scopeLabel: string;
  parameterLabel: string;
  unit: string;
  decimals: number;
  min?: number;
  max?: number;
  plannedValue: number | null;
  plannedIsDerived?: boolean;
  plannedSourceNote?: string;
  actualValue: number | null;
  epistemicCategory:
    | 'Researcher Planned / Recorded'
    | 'Component Target / Recorded';
  provenance: DataProvenance;
  kind: 'batch_scalar' | 'component_scalar';
  plannedField?: keyof BatchConfiguration;
  actualField?: keyof BatchConfiguration;
  componentId?: string;
  componentPlannedField?: keyof SynthesisMetalComponentRecord;
  componentActualField?: keyof SynthesisMetalComponentRecord;
}

export function BatchSynthesisWorkspace({
  experiment,
  projects,
  supports,
  precursors,
  experimentTemplates = [],
  saveStatus = 'saved',
  activeView: controlledActiveView,
  onChangeView,
  onUpdateAnalyticalSamples,
  onCreateSnapshot,
  requestedView = null,
  requestedTrialId = null,
  requestedComponentId = null,
  navigationNonce = 0,
  highlightRecordId = null,
  onNavigateToContext,
  onUpdateMeta,
  onUpdateBatch,
  onAssignSupport,
  onAssignPrecursor,
  onRefreshSnapshot,
  onAddObservation,
  onDeleteObservation,
  onUpdateResearchPlan,
  onAddPlanDeviation,
  onDeletePlanDeviation,
  onApplyTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  benchDrawerContent,
  defaultBenchDrawerOpen = false,
  onOpenOverview,
}: {
  experiment: Experiment;
  projects: ResearchProject[];
  supports: Support[];
  precursors: Precursor[];
  experimentTemplates?: ExperimentTemplate[];
  saveStatus?: SaveStatus;
  activeView?: SynthesisWorksheetViewTab;
  onChangeView?: (view: SynthesisWorksheetViewTab) => void;
  onUpdateAnalyticalSamples?: (
    patches: Array<{ rowId: string; patch: Partial<InstrumentMeasurement> }>
  ) => void;
  onCreateSnapshot?: (input: { name: string; description: string }) => void;
  requestedView?: SynthesisWorksheetViewTab | null;
  requestedTrialId?: string | null;
  requestedComponentId?: string | null;
  navigationNonce?: number;
  highlightRecordId?: string | null;
  onNavigateToContext?: (target: {
    module: ActiveModule;
    surveyDatasetId?: string;
    analyticalSessionId?: string;
    surveyTab?: string;
    analyticalTab?: string;
    analyticalFilter?: string | null;
    databasesTab?: 'supports' | 'precursors' | 'literature';
    highlightRecordId?: string;
    synthesisView?: SynthesisWorksheetViewTab;
    synthesisTrialId?: string | null;
    synthesisComponentId?: string | null;
    returnContext?: {
      module: ActiveModule;
      label: string;
      synthesisView?: SynthesisWorksheetViewTab | null;
      synthesisTrialId?: string | null;
      synthesisComponentId?: string | null;
      analyticalFilter?: string | null;
    } | null;
  }) => void;
  benchDrawerContent?: React.ReactNode;
  defaultBenchDrawerOpen?: boolean;
  onOpenOverview?: () => void;
  onUpdateMeta: (
    patch: Partial<
      Pick<
        Experiment,
        | 'researcher'
        | 'projectId'
        | 'experimentDate'
        | 'objective'
        | 'scientificReviewStatus'
        | 'generalObservations'
      >
    >
  ) => void;
  onUpdateBatch: (patch: Partial<BatchConfiguration>) => void;
  onAssignSupport: (supportId: string | null) => void;
  onAssignPrecursor: (precursorId: string | null) => void;
  onRefreshSnapshot: (kind: 'support' | 'precursor') => void;
  onAddObservation: (text: string) => void;
  onDeleteObservation: (obsId: string) => void;
  onUpdateResearchPlan?: (patch: Partial<ResearchPlanMetadata>) => void;
  onAddPlanDeviation?: (input: { description: string; reason: string }) => void;
  onDeletePlanDeviation?: (deviationId: string) => void;
  onApplyTemplate?: (templateId: string) => void;
  onSaveTemplate?: (name: string, description: string) => void;
  onDeleteTemplate?: (templateId: string) => void;
}) {
  // Normalized multi-metal, multi-trial synthesis structure
  const normalizedBatch = useMemo(
    () => ensureNormalizedSynthesisRecords(experiment.batch, precursors),
    [experiment.batch, precursors]
  );

  const metalComponents = useMemo(
    () => normalizedBatch.metalComponents ?? [],
    [normalizedBatch.metalComponents]
  );
  const trials = useMemo(
    () => normalizedBatch.trials ?? [],
    [normalizedBatch.trials]
  );
  const supportBatchInstance: SupportBatchInstanceRecord =
    normalizedBatch.supportBatchInstance!;
  const postProcessing: SynthesisPostProcessingRecord =
    normalizedBatch.postProcessing!;

  const [internalActiveView, setInternalActiveView] =
    useState<SynthesisWorksheetViewTab>('materials');
  const activeView = controlledActiveView ?? internalActiveView;
  const effectiveView: 'materials' | 'trials' | 'results' =
    activeView === 'plan' ? 'materials' : activeView;
  const setActiveView = (next: SynthesisWorksheetViewTab) => {
    const normalizedNext = next === 'plan' ? 'materials' : next;
    setInternalActiveView(normalizedNext);
    onChangeView?.(normalizedNext);
  };
  const [benchDrawerOpen, setBenchDrawerOpen] = useState<boolean>(
    Boolean(defaultBenchDrawerOpen)
  );
  const [prevDefaultBenchOpen, setPrevDefaultBenchOpen] = useState<boolean>(
    Boolean(defaultBenchDrawerOpen)
  );
  if (Boolean(defaultBenchDrawerOpen) !== prevDefaultBenchOpen) {
    setPrevDefaultBenchOpen(Boolean(defaultBenchDrawerOpen));
    if (defaultBenchDrawerOpen) {
      setBenchDrawerOpen(true);
    }
  }
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [showSnapshotDetails, setShowSnapshotDetails] = useState(false);
  const [showPlanDetails, setShowPlanDetails] = useState(false);
  const [planColumnPreset, setPlanColumnPreset] = useState<'compact' | 'full'>('compact');
  const [resultsColumnPreset, setResultsColumnPreset] = useState<'compact' | 'full'>('compact');

  // Trials state
  const activeTrials = useMemo(
    () => trials.filter((t) => t.status === 'Active'),
    [trials]
  );
  const archivedTrials = useMemo(
    () => trials.filter((t) => t.status === 'Archived'),
    [trials]
  );
  const [showArchivedTrials, setShowArchivedTrials] = useState(false);
  const [selectedTrialId, setSelectedTrialId] = useState<string>(
    () => activeTrials[0]?.id ?? trials[0]?.id ?? 'trial-1'
  );
  const [trialMeasurementFilter, setTrialMeasurementFilter] = useState<string>('selected');
  const [showAdvancedLiquidBoundary, setShowAdvancedLiquidBoundary] =
    useState<boolean>(false);
  const [associateModalTarget, setAssociateModalTarget] = useState<{
    trialId: string;
    componentId: string;
  } | null>(null);
  const [associateShowAllAnalytes, setAssociateShowAllAnalytes] =
    useState(false);
  const [pairModalTarget, setPairModalTarget] = useState<{
    trialId: string;
    componentId: string;
  } | null>(null);
  const [pairInitialId, setPairInitialId] = useState<string>('');
  const [pairFinalId, setPairFinalId] = useState<string>('');
  const [pairParentSampleId, setPairParentSampleId] = useState<string>('');
  const [pairShowAllAnalytes, setPairShowAllAnalytes] = useState(false);

  // Results filter state
  const [resultsTrialFilter, setResultsTrialFilter] = useState<string>('all');
  const [resultsComponentFilter, setResultsComponentFilter] = useState<string>('all');
  const [showResultsMeasurementDrilldown, setShowResultsMeasurementDrilldown] =
    useState(false);

  // Sync deep cross-workspace navigation targets (§7) without cascading effect renders
  const [lastAppliedNavNonce, setLastAppliedNavNonce] = useState<number>(0);
  if (navigationNonce && navigationNonce !== lastAppliedNavNonce) {
    setLastAppliedNavNonce(navigationNonce);
    if (requestedView) {
      setInternalActiveView(requestedView === 'plan' ? 'materials' : requestedView);
    }
    if (requestedTrialId) {
      const exists = trials.some((t) => t.id === requestedTrialId);
      if (exists) {
        setSelectedTrialId(requestedTrialId);
        if (requestedView === 'results') {
          setResultsTrialFilter(requestedTrialId);
        }
      }
    } else if (requestedView === 'results') {
      setResultsTrialFilter('all');
    }
    if (requestedComponentId) {
      const exists = metalComponents.some((c) => c.id === requestedComponentId);
      if (exists && requestedView === 'results') {
        setResultsComponentFilter(requestedComponentId);
      }
    } else if (requestedView === 'results') {
      setResultsComponentFilter('all');
    }
  }

  // Drafts for observations, deviations & templates
  const [obsDraft, setObsDraft] = useState('');
  const [refreshConfirm, setRefreshConfirm] = useState<'support' | 'precursor' | null>(null);
  const [devDesc, setDevDesc] = useState('');
  const [devReason, setDevReason] = useState('');
  const [templateNameDraft, setTemplateNameDraft] = useState('');
  const [templateDescDraft, setTemplateDescDraft] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const selectedTrial = useMemo(
    () =>
      trials.find((t) => t.id === selectedTrialId) ??
      activeTrials[0] ??
      trials[0] ??
      null,
    [trials, selectedTrialId, activeTrials]
  );

  const calcBoundary = useMemo(
    () => evaluateBatchSynthesisBoundary(normalizedBatch),
    [normalizedBatch]
  );

  const supportSnap = normalizedBatch.supportSnapshot?.supportData ?? null;
  const precursorSnap = normalizedBatch.precursorSnapshot?.precursorData ?? null;

  const liveSupport = normalizedBatch.supportId
    ? supports.find((s) => s.id === normalizedBatch.supportId) ?? null
    : null;
  const livePrecursor = normalizedBatch.precursorId
    ? precursors.find((p) => p.id === normalizedBatch.precursorId) ?? null
    : null;

  const supportDrift = Boolean(
    normalizedBatch.supportSnapshot &&
      liveSupport &&
      liveSupport.updatedAt !== normalizedBatch.supportSnapshot.sourceUpdatedAt
  );
  const precursorDrift = Boolean(
    normalizedBatch.precursorSnapshot &&
      livePrecursor &&
      livePrecursor.updatedAt !== normalizedBatch.precursorSnapshot.sourceUpdatedAt
  );

  const catalystShorthand = useMemo(
    () => formatCatalystShorthandIdentity(normalizedBatch, supports, precursors),
    [normalizedBatch, supports, precursors]
  );

  const catalogBet =
    supportSnap?.betSurfaceArea.value ?? liveSupport?.betSurfaceArea.value ?? null;
  const catalogPzc =
    supportSnap?.pzc.value ?? liveSupport?.pzc.value ?? null;
  const catalogPoreVol =
    supportSnap?.poreVolume.value ?? liveSupport?.poreVolume.value ?? null;

  const effectiveBet =
    supportBatchInstance.measuredBetSurfaceAreaM2G ?? catalogBet;
  const effectivePzc =
    supportBatchInstance.measuredPzcPh ?? catalogPzc;

  // Integrated measurement rows & Result matrix rows
  const integratedMeasurementRows = useMemo(
    () => buildIntegratedTrialMeasurementRows(experiment),
    [experiment]
  );

  const filteredIntegratedMeasurementRows = useMemo(() => {
    if (trialMeasurementFilter === 'all') return integratedMeasurementRows;
    if (!selectedTrial) return integratedMeasurementRows;
    return integratedMeasurementRows.filter(
      (r) => r.trialId === selectedTrial.id
    );
  }, [integratedMeasurementRows, trialMeasurementFilter, selectedTrial]);

  const resultMatrixRows = useMemo(
    () =>
      buildTrialComponentResultMatrix(experiment, {
        trialIdFilter: resultsTrialFilter,
        componentIdFilter: resultsComponentFilter,
      }),
    [experiment, resultsTrialFilter, resultsComponentFilter]
  );

  const synthesisObservations = experiment.observations.filter(
    (o) => o.module === 'batch-synthesis' || o.category === 'Synthesis'
  );

  const handleAddObs = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsDraft.trim()) return;
    onAddObservation(obsDraft.trim());
    setObsDraft('');
  };

  const handleUpdateSupportBatchInstance = (
    patch: Partial<SupportBatchInstanceRecord>
  ) => {
    onUpdateBatch({
      supportBatchInstance: {
        ...supportBatchInstance,
        ...patch,
      },
    });
  };

  const handleUpdatePostProcessing = (
    patch: Partial<SynthesisPostProcessingRecord>
  ) => {
    const nextPost = {
      ...postProcessing,
      ...patch,
    };
    onUpdateBatch({
      postProcessing: nextPost,
      dryingNotes: nextPost.ambientDryingDescription,
    });
  };

  /* ============================================================================
   * PLAN VIEW SPREADSHEET GRID SETUP (Synced to Preparation Calculator — F-10)
   * ============================================================================ */
  const scientificPlan = useMemo(
    () => buildScientificPlan(normalizedBatch),
    [normalizedBatch]
  );

  const planRows = useMemo<PlanParameterGridRow[]>(() => {
    const pickPlanned = (
      explicitVal: number | null | undefined,
      derivedVal: number | null | undefined,
      sourceNote: string
    ): {
      plannedValue: number | null;
      plannedIsDerived: boolean;
      plannedSourceNote?: string;
    } => {
      if (explicitVal !== null && explicitVal !== undefined) {
        return { plannedValue: explicitVal, plannedIsDerived: false };
      }
      if (
        derivedVal !== null &&
        derivedVal !== undefined &&
        Number.isFinite(derivedVal)
      ) {
        return {
          plannedValue: derivedVal,
          plannedIsDerived: true,
          plannedSourceNote: sourceNote,
        };
      }
      return { plannedValue: null, plannedIsDerived: false };
    };

    const plannedSupport = pickPlanned(
      normalizedBatch.plannedSupportMassG,
      scientificPlan.sizing.mass.value,
      'Derived from Preparation Calculator (Required support)'
    );
    const plannedVol = pickPlanned(
      normalizedBatch.plannedSolutionVolumeMl,
      scientificPlan.sizing.volume.value ?? scientificPlan.preparedVolumeMl,
      'Derived from Preparation Calculator (Adsorption / prepared volume)'
    );
    const plannedSl = pickPlanned(
      normalizedBatch.plannedSurfaceLoadingM2L,
      scientificPlan.sizing.surfaceLoading.value,
      'Derived from Preparation Calculator (Surface Loading SL)'
    );
    const plannedPhi = pickPlanned(
      normalizedBatch.plannedInitialPh,
      scientificPlan.basis.bulkPreparationPh,
      'Synced from Preparation Calculator (Bulk preparation pH)'
    );

    const baseRows: PlanParameterGridRow[] = [
      {
        id: 'plan-support-mass',
        scopeLabel: 'Batch',
        parameterLabel: 'Support Mass',
        unit: 'g',
        decimals: 4,
        min: 0,
        ...plannedSupport,
        actualValue: normalizedBatch.actualSupportMassG,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        plannedField: 'plannedSupportMassG',
        actualField: 'actualSupportMassG',
      },
      {
        id: 'plan-solution-vol',
        scopeLabel: 'Batch',
        parameterLabel: 'Solution Volume',
        unit: 'mL',
        decimals: 1,
        min: 0,
        ...plannedVol,
        actualValue: normalizedBatch.actualSolutionVolumeMl,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        plannedField: 'plannedSolutionVolumeMl',
        actualField: 'actualSolutionVolumeMl',
      },
      {
        id: 'plan-surface-loading',
        scopeLabel: 'Batch',
        parameterLabel: 'Surface Loading (SL)',
        unit: 'm²/L',
        decimals: 1,
        min: 0,
        ...plannedSl,
        actualValue: normalizedBatch.actualSurfaceLoadingM2L,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        plannedField: 'plannedSurfaceLoadingM2L',
        actualField: 'actualSurfaceLoadingM2L',
      },
      {
        id: 'plan-initial-ph',
        scopeLabel: 'Batch',
        parameterLabel: 'Initial pH (pHi)',
        unit: 'pH',
        decimals: 2,
        min: 0,
        max: 14,
        ...plannedPhi,
        actualValue: normalizedBatch.actualInitialPh,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        plannedField: 'plannedInitialPh',
        actualField: 'actualInitialPh',
      },
      {
        id: 'plan-final-ph',
        scopeLabel: 'Batch',
        parameterLabel: 'Final Equilibrium pH (pHf)',
        unit: 'pH',
        decimals: 2,
        min: 0,
        max: 14,
        plannedValue: null,
        plannedIsDerived: false,
        actualValue: normalizedBatch.actualFinalPh,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        actualField: 'actualFinalPh',
      },
      {
        id: 'plan-contact-time',
        scopeLabel: 'Batch',
        parameterLabel: 'Contact Equilibration Time',
        unit: 'min',
        decimals: 1,
        min: 0,
        plannedValue: normalizedBatch.contactTimeMin,
        plannedIsDerived: false,
        actualValue: normalizedBatch.contactTimeMin,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        plannedField: 'contactTimeMin',
        actualField: 'contactTimeMin',
      },
      {
        id: 'plan-temperature',
        scopeLabel: 'Batch',
        parameterLabel: 'Synthesis Temperature',
        unit: '°C',
        decimals: 1,
        plannedValue: normalizedBatch.temperatureC,
        plannedIsDerived: false,
        actualValue: normalizedBatch.temperatureC,
        epistemicCategory: 'Researcher Planned / Recorded',
        provenance: normalizedBatch.dataProvenance,
        kind: 'batch_scalar',
        plannedField: 'temperatureC',
        actualField: 'temperatureC',
      },
    ];

    for (const comp of metalComponents) {
      const scope = `M${comp.componentOrder}: ${comp.elementSymbol}`;
      const planRow = scientificPlan.rows.find(
        (r) => r.component.id === comp.id
      );
      const feedComp = scientificPlan.feedComposition.find(
        (x) => x.id === comp.id
      );
      const areaM2 = scientificPlan.sizing.area.value;
      const derivedGamma =
        planRow?.offeredMetalMg.value !== null &&
        planRow?.offeredMetalMg.value !== undefined &&
        comp.atomicWeightGPerMol &&
        comp.atomicWeightGPerMol > 0 &&
        areaM2 &&
        areaM2 > 0
          ? (planRow.offeredMetalMg.value * 1000) /
            (comp.atomicWeightGPerMol * areaM2)
          : null;

      const plannedWt = pickPlanned(
        comp.plannedMetalLoadingWtPct,
        feedComp?.loading.value,
        'Derived from Preparation Calculator (Offered metal+support wt%)'
      );
      const plannedSd = pickPlanned(
        comp.plannedSurfaceDensityUmolM2,
        derivedGamma,
        'Derived from Preparation Calculator (Offered Γ = m_offered / (M · As))'
      );
      const plannedConc = pickPlanned(
        comp.plannedInitialConcPpm,
        planRow?.concentration.value,
        'Derived from Preparation Calculator (Calculated mg metal/L)'
      );
      const plannedSaltMass = pickPlanned(
        comp.plannedPrecursorMassG,
        planRow?.saltMassG.value,
        'Derived from Preparation Calculator (Required precursor salt mass)'
      );

      baseRows.push(
        {
          id: `plan-comp-${comp.id}-wt`,
          scopeLabel: scope,
          parameterLabel: `${comp.elementSymbol} Metal Loading`,
          unit: 'wt%',
          decimals: 2,
          min: 0,
          max: 100,
          ...plannedWt,
          actualValue: comp.recordedMetalLoadingWtPct,
          epistemicCategory: 'Component Target / Recorded',
          provenance: comp.provenance,
          kind: 'component_scalar',
          componentId: comp.id,
          componentPlannedField: 'plannedMetalLoadingWtPct',
          componentActualField: 'recordedMetalLoadingWtPct',
        },
        {
          id: `plan-comp-${comp.id}-sd`,
          scopeLabel: scope,
          parameterLabel: `${comp.elementSymbol} Surface Density (Γ)`,
          unit: 'µmol/m²',
          decimals: 2,
          min: 0,
          ...plannedSd,
          actualValue: comp.recordedSurfaceDensityUmolM2,
          epistemicCategory: 'Component Target / Recorded',
          provenance: comp.provenance,
          kind: 'component_scalar',
          componentId: comp.id,
          componentPlannedField: 'plannedSurfaceDensityUmolM2',
          componentActualField: 'recordedSurfaceDensityUmolM2',
        },
        {
          id: `plan-comp-${comp.id}-conc`,
          scopeLabel: scope,
          parameterLabel: `${comp.elementSymbol} Precursor Initial Conc.`,
          unit: 'ppm',
          decimals: 1,
          min: 0,
          ...plannedConc,
          actualValue: comp.recordedInitialConcPpm,
          epistemicCategory: 'Component Target / Recorded',
          provenance: comp.provenance,
          kind: 'component_scalar',
          componentId: comp.id,
          componentPlannedField: 'plannedInitialConcPpm',
          componentActualField: 'recordedInitialConcPpm',
        },
        {
          id: `plan-comp-${comp.id}-mass`,
          scopeLabel: scope,
          parameterLabel: `${comp.elementSymbol} Precursor Salt Mass`,
          unit: 'g',
          decimals: 4,
          min: 0,
          ...plannedSaltMass,
          actualValue: comp.recordedPrecursorMassG,
          epistemicCategory: 'Component Target / Recorded',
          provenance: comp.provenance,
          kind: 'component_scalar',
          componentId: comp.id,
          componentPlannedField: 'plannedPrecursorMassG',
          componentActualField: 'recordedPrecursorMassG',
        }
      );
    }

    return baseRows;
  }, [normalizedBatch, metalComponents, scientificPlan]);

  const planColumns = useMemo<GridColumnSpec<PlanParameterGridRow, unknown>[]>(() => {
    const cols: GridColumnSpec<PlanParameterGridRow, unknown>[] = [
      {
        colId: 'scopeLabel',
        label: 'Scope',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) => r.scopeLabel,
        getEditValue: (r) => r.scopeLabel,
        parseAndValidate: () => ({
          ok: false,
          error: 'Scope column is read-only.',
        }),
      },
      {
        colId: 'parameterLabel',
        label: 'Parameter',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) => r.parameterLabel,
        getEditValue: (r) => r.parameterLabel,
        parseAndValidate: () => ({
          ok: false,
          error: 'Parameter name is read-only.',
        }),
      },
      {
        colId: 'plannedValue',
        label: 'Planned Value',
        editable: true,
        kind: 'number',
        getDisplayValue: (r) =>
          r.id === 'plan-final-ph'
            ? '—'
            : formatScientificNumber(r.plannedValue, r.decimals),
        getEditValue: (r) =>
          r.plannedValue !== null && r.plannedValue !== undefined
            ? String(r.plannedValue)
            : '',
        parseAndValidate: (raw, row) => {
          if (row.id === 'plan-final-ph') {
            return {
              ok: false,
              error: 'Final Equilibrium pH is an actual post-contact measurement.',
            };
          }
          const parsed = parseSpreadsheetNumericToken(raw, {
            label: `${row.parameterLabel} (Planned)`,
            min: row.min,
            max: row.max,
            unit: row.unit,
          });
          if (!parsed.ok) return parsed;
          const isNoOp = Object.is(row.plannedValue, parsed.value);
          return {
            ok: true,
            isNoOp,
            patch: { plannedValue: parsed.value },
            previous: { plannedValue: row.plannedValue },
            displayOld: formatScientificNumber(row.plannedValue, row.decimals),
            displayNew: formatScientificNumber(parsed.value, row.decimals),
            warning: parsed.warning,
          };
        },
      },
      {
        colId: 'actualValue',
        label: 'Recorded Actual',
        editable: true,
        kind: 'number',
        getDisplayValue: (r) => formatScientificNumber(r.actualValue, r.decimals),
        getEditValue: (r) =>
          r.actualValue !== null && r.actualValue !== undefined
            ? String(r.actualValue)
            : '',
        parseAndValidate: (raw, row) => {
          const parsed = parseSpreadsheetNumericToken(raw, {
            label: `${row.parameterLabel} (Recorded Actual)`,
            min: row.min,
            max: row.max,
            unit: row.unit,
          });
          if (!parsed.ok) return parsed;
          const isNoOp = Object.is(row.actualValue, parsed.value);
          return {
            ok: true,
            isNoOp,
            patch: { actualValue: parsed.value },
            previous: { actualValue: row.actualValue },
            displayOld: formatScientificNumber(row.actualValue, row.decimals),
            displayNew: formatScientificNumber(parsed.value, row.decimals),
            warning: parsed.warning,
          };
        },
      },
      {
        colId: 'unit',
        label: 'Unit',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) => r.unit,
        getEditValue: (r) => r.unit,
        parseAndValidate: () => ({ ok: false, error: 'Unit is read-only.' }),
      },
    ];

    if (planColumnPreset === 'full') {
      cols.push(
        {
          colId: 'delta',
          label: 'Δ (Actual − Planned)',
          editable: false,
          kind: 'readonly',
          getDisplayValue: (r) =>
            r.plannedValue !== null && r.actualValue !== null
              ? formatScientificNumber(r.actualValue - r.plannedValue, r.decimals)
              : '—',
          getEditValue: () => '',
          parseAndValidate: () => ({
            ok: false,
            error: 'Derived Δ summary is read-only.',
          }),
        },
        {
          colId: 'epistemicCategory',
          label: 'Epistemic Category',
          editable: false,
          kind: 'readonly',
          getDisplayValue: (r) => r.epistemicCategory,
          getEditValue: (r) => r.epistemicCategory,
          parseAndValidate: () => ({
            ok: false,
            error: 'Epistemic category is read-only.',
          }),
        }
      );
    }

    return cols;
  }, [planColumnPreset]);

  const planGridRef = useRef<HTMLDivElement | null>(null);
  const planGrid = useSpreadsheetGrid<PlanParameterGridRow>({
    contextKey: `${experiment.uuid}:plan-grid`,
    allRows: planRows,
    visibleRows: planRows,
    visibleColumns: planColumns,
    getRowLabel: (r) => `${r.scopeLabel} ${r.parameterLabel}`,
    containerRef: planGridRef,
    onApplyPatches: (patches) => {
      let nextBatch = normalizedBatch;
      const scalarPatch: Partial<BatchConfiguration> = {};
      for (const { rowId, patch } of patches) {
        const targetRow = planRows.find((r) => r.id === rowId);
        if (!targetRow) continue;
        if (targetRow.kind === 'batch_scalar') {
          if ('plannedValue' in patch && targetRow.plannedField) {
            (scalarPatch as Record<string, unknown>)[targetRow.plannedField] =
              patch.plannedValue ?? null;
          }
          if ('actualValue' in patch && targetRow.actualField) {
            (scalarPatch as Record<string, unknown>)[targetRow.actualField] =
              patch.actualValue ?? null;
          }
        } else if (
          targetRow.kind === 'component_scalar' &&
          targetRow.componentId
        ) {
          const compPatch: Partial<SynthesisMetalComponentRecord> = {};
          if ('plannedValue' in patch && targetRow.componentPlannedField) {
            (compPatch as Record<string, unknown>)[
              targetRow.componentPlannedField
            ] = patch.plannedValue ?? null;
          }
          if ('actualValue' in patch && targetRow.componentActualField) {
            (compPatch as Record<string, unknown>)[
              targetRow.componentActualField
            ] = patch.actualValue ?? null;
          }
          nextBatch = updateSynthesisMetalComponent(
            nextBatch,
            targetRow.componentId,
            compPatch,
            precursors
          );
          if (
            'actualValue' in patch &&
            targetRow.componentActualField === 'recordedMetalLoadingWtPct' &&
            selectedTrial
          ) {
            nextBatch = updateSynthesisTrialComponent(
              nextBatch,
              selectedTrial.id,
              targetRow.componentId,
              { recordedWeightLoadingWtPct: patch.actualValue ?? null },
              precursors
            );
          }
          if (
            'actualValue' in patch &&
            targetRow.componentActualField === 'recordedSurfaceDensityUmolM2' &&
            selectedTrial
          ) {
            nextBatch = updateSynthesisTrialComponent(
              nextBatch,
              selectedTrial.id,
              targetRow.componentId,
              { recordedSurfaceDensityUmolM2: patch.actualValue ?? null },
              precursors
            );
          }
        }
      }
      onUpdateBatch({
        ...nextBatch,
        ...scalarPatch,
      });
    },
  });

  /* ============================================================================
   * RESULTS VIEW SPREADSHEET GRID SETUP
   * ============================================================================ */
  const resultsColumns = useMemo<
    GridColumnSpec<TrialComponentResultMatrixRow, unknown>[]
  >(() => {
    const cols: GridColumnSpec<TrialComponentResultMatrixRow, unknown>[] = [
      {
        colId: 'trialLabel',
        label: 'Trial',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) => r.trialLabel,
        getEditValue: (r) => r.trialLabel,
        parseAndValidate: () => ({ ok: false, error: 'Trial is read-only.' }),
      },
      {
        colId: 'elementSymbol',
        label: 'Component',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) => `M${r.componentOrder}: ${r.elementSymbol}`,
        getEditValue: (r) => r.elementSymbol,
        parseAndValidate: () => ({
          ok: false,
          error: 'Component identity is read-only.',
        }),
      },
      {
        colId: 'initialSummary',
        label: 'Initial Conc. (Derived Mean ± SD)',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) =>
          r.initialSummary.status === 'ready' && r.initialSummary.mean !== null
            ? `${formatScientificNumber(r.initialSummary.mean, 2)}${
                r.initialSummary.sd !== null
                  ? ` ± ${formatScientificNumber(r.initialSummary.sd, 2)}`
                  : ''
              } ${r.initialSummary.unit} (n=${r.initialSummary.n})`
            : synthesisStatusLabel(r.initialSummary.status, r.initialSummary.invalidAssociationCount),
        getEditValue: () => '',
        parseAndValidate: () => ({
          ok: false,
          error:
            'Initial concentration summary is derived from linked Analytical/Survey measurements.',
        }),
      },
      {
        colId: 'finalSummary',
        label: 'Final Conc. (Derived Mean ± SD)',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) =>
          r.finalSummary.status === 'ready' && r.finalSummary.mean !== null
            ? `${formatScientificNumber(r.finalSummary.mean, 2)}${
                r.finalSummary.sd !== null
                  ? ` ± ${formatScientificNumber(r.finalSummary.sd, 2)}`
                  : ''
              } ${r.finalSummary.unit} (n=${r.finalSummary.n})`
            : synthesisStatusLabel(r.finalSummary.status, r.finalSummary.invalidAssociationCount),
        getEditValue: () => '',
        parseAndValidate: () => ({
          ok: false,
          error:
            'Final concentration summary is derived from linked Analytical/Survey measurements.',
        }),
      },
      {
        colId: 'verifiedDeltaConc',
        label: 'Verified ΔConc (Derived)',
        editable: false,
        kind: 'readonly',
        getDisplayValue: (r) =>
          r.verifiedDeltaConc !== null
            ? `${formatScientificNumber(r.verifiedDeltaConc, 2)} ${r.verifiedDeltaConcUnit}`
            : synthesisStatusLabel(r.verifiedDeltaConcStatus),
        getEditValue: () => '',
        parseAndValidate: () => ({
          ok: false,
          error: 'Verified ΔConc is an application-derived summary.',
        }),
      },
      {
        colId: 'recordedDepositionMg',
        label: 'Recorded Deposition (mg)',
        unit: 'mg',
        editable: true,
        kind: 'number',
        getDisplayValue: (r) =>
          formatScientificNumber(r.recordedDepositionMg, 3),
        getEditValue: (r) =>
          r.recordedDepositionMg !== null ? String(r.recordedDepositionMg) : '',
        parseAndValidate: (raw, row) => {
          const parsed = parseSpreadsheetNumericToken(raw, {
            label: 'Recorded Deposition',
            min: 0,
            unit: 'mg',
          });
          if (!parsed.ok) return parsed;
          return {
            ok: true,
            isNoOp: Object.is(row.recordedDepositionMg, parsed.value),
            patch: { recordedDepositionMg: parsed.value },
            previous: { recordedDepositionMg: row.recordedDepositionMg },
            displayOld: formatScientificNumber(row.recordedDepositionMg, 3),
            displayNew: formatScientificNumber(parsed.value, 3),
            warning: parsed.warning,
          };
        },
      },
      {
        colId: 'recordedSurfaceDensityUmolM2',
        label: 'Recorded Surface Density (µmol/m²)',
        unit: 'µmol/m²',
        editable: true,
        kind: 'number',
        getDisplayValue: (r) =>
          formatScientificNumber(r.recordedSurfaceDensityUmolM2, 2),
        getEditValue: (r) =>
          r.recordedSurfaceDensityUmolM2 !== null
            ? String(r.recordedSurfaceDensityUmolM2)
            : '',
        parseAndValidate: (raw, row) => {
          const parsed = parseSpreadsheetNumericToken(raw, {
            label: 'Recorded Surface Density',
            min: 0,
            unit: 'µmol/m²',
          });
          if (!parsed.ok) return parsed;
          return {
            ok: true,
            isNoOp: Object.is(row.recordedSurfaceDensityUmolM2, parsed.value),
            patch: { recordedSurfaceDensityUmolM2: parsed.value },
            previous: {
              recordedSurfaceDensityUmolM2: row.recordedSurfaceDensityUmolM2,
            },
            displayOld: formatScientificNumber(
              row.recordedSurfaceDensityUmolM2,
              2
            ),
            displayNew: formatScientificNumber(parsed.value, 2),
            warning: parsed.warning,
          };
        },
      },
      {
        colId: 'recordedWeightLoadingWtPct',
        label: 'Recorded Metal Loading (wt%)',
        unit: 'wt%',
        editable: true,
        kind: 'number',
        getDisplayValue: (r) =>
          formatScientificNumber(r.recordedWeightLoadingWtPct, 2),
        getEditValue: (r) =>
          r.recordedWeightLoadingWtPct !== null
            ? String(r.recordedWeightLoadingWtPct)
            : '',
        parseAndValidate: (raw, row) => {
          const parsed = parseSpreadsheetNumericToken(raw, {
            label: 'Recorded Metal Loading',
            min: 0,
            max: 100,
            unit: 'wt%',
          });
          if (!parsed.ok) return parsed;
          return {
            ok: true,
            isNoOp: Object.is(row.recordedWeightLoadingWtPct, parsed.value),
            patch: { recordedWeightLoadingWtPct: parsed.value },
            previous: {
              recordedWeightLoadingWtPct: row.recordedWeightLoadingWtPct,
            },
            displayOld: formatScientificNumber(
              row.recordedWeightLoadingWtPct,
              2
            ),
            displayNew: formatScientificNumber(parsed.value, 2),
            warning: parsed.warning,
          };
        },
      },
      {
        colId: 'recordedCompositionRatio',
        label: 'Recorded Ratio (wrt M1)',
        editable: true,
        kind: 'number',
        getDisplayValue: (r) =>
          formatScientificNumber(r.recordedCompositionRatio, 2),
        getEditValue: (r) =>
          r.recordedCompositionRatio !== null
            ? String(r.recordedCompositionRatio)
            : '',
        parseAndValidate: (raw, row) => {
          const parsed = parseSpreadsheetNumericToken(raw, {
            label: 'Recorded Composition Ratio',
            min: 0,
          });
          if (!parsed.ok) return parsed;
          return {
            ok: true,
            isNoOp: Object.is(row.recordedCompositionRatio, parsed.value),
            patch: { recordedCompositionRatio: parsed.value },
            previous: {
              recordedCompositionRatio: row.recordedCompositionRatio,
            },
            displayOld: formatScientificNumber(row.recordedCompositionRatio, 2),
            displayNew: formatScientificNumber(parsed.value, 2),
            warning: parsed.warning,
          };
        },
      },
    ];

    if (resultsColumnPreset === 'full') {
      cols.push(
        {
          colId: 'plannedMetalLoadingWtPct',
          label: 'Planned Wt%',
          editable: false,
          kind: 'readonly',
          getDisplayValue: (r) =>
            formatScientificNumber(r.plannedMetalLoadingWtPct, 2),
          getEditValue: () => '',
          parseAndValidate: () => ({
            ok: false,
            error: 'Edit planned loading in the Materials or Plan view.',
          }),
        },
        {
          colId: 'plannedSurfaceDensityUmolM2',
          label: 'Planned Γ (µmol/m²)',
          editable: false,
          kind: 'readonly',
          getDisplayValue: (r) =>
            formatScientificNumber(r.plannedSurfaceDensityUmolM2, 2),
          getEditValue: () => '',
          parseAndValidate: () => ({
            ok: false,
            error: 'Edit planned surface density in the Materials or Plan view.',
          }),
        }
      );
    }

    return cols;
  }, [resultsColumnPreset]);

  const resultsGridRef = useRef<HTMLDivElement | null>(null);
  const resultsGrid = useSpreadsheetGrid<TrialComponentResultMatrixRow>({
    contextKey: `${experiment.uuid}:results-grid:${resultsTrialFilter}:${resultsComponentFilter}`,
    allRows: resultMatrixRows,
    visibleRows: resultMatrixRows,
    visibleColumns: resultsColumns,
    getRowLabel: (r) => `${r.trialLabel} M${r.componentOrder} (${r.elementSymbol})`,
    containerRef: resultsGridRef,
    onApplyPatches: (patches) => {
      let nextBatch = normalizedBatch;
      for (const { rowId, patch } of patches) {
        const target = resultMatrixRows.find((r) => r.id === rowId);
        if (!target) continue;
        const compRecPatch: Partial<SynthesisTrialComponentRecord> = {};
        if ('recordedDepositionMg' in patch) {
          compRecPatch.recordedDepositionMg = patch.recordedDepositionMg ?? null;
        }
        if ('recordedSurfaceDensityUmolM2' in patch) {
          compRecPatch.recordedSurfaceDensityUmolM2 =
            patch.recordedSurfaceDensityUmolM2 ?? null;
        }
        if ('recordedWeightLoadingWtPct' in patch) {
          compRecPatch.recordedWeightLoadingWtPct =
            patch.recordedWeightLoadingWtPct ?? null;
        }
        if ('recordedCompositionRatio' in patch) {
          compRecPatch.recordedCompositionRatio =
            patch.recordedCompositionRatio ?? null;
        }
        nextBatch = updateSynthesisTrialComponent(
          nextBatch,
          target.trialId,
          target.componentId,
          compRecPatch,
          precursors
        );
      }
      onUpdateBatch(nextBatch);
    },
  });

  // Associated measurement modal helpers
  const associatingTrial = associateModalTarget
    ? trials.find((t) => t.id === associateModalTarget.trialId) ?? null
    : null;
  const associatingComp = associateModalTarget
    ? metalComponents.find((c) => c.id === associateModalTarget.componentId) ??
      null
    : null;
  const associatingTrialCompRec =
    associatingTrial && associatingComp
      ? associatingTrial.componentRecords.find(
          (cr) => cr.componentId === associatingComp.id
        ) ?? null
      : null;

  return (
    <div className="space-y-3">
      {/* =====================================================================
       * §6 PERSISTENT CONCISE EXPERIMENT HEADER
       * ===================================================================== */}
      <Panel>
        <div className="px-3.5 py-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Catalyst Shorthand + Experiment ID + Active Support & Component Pills */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                data-testid="worksheet-catalyst-shorthand"
                className="px-2 py-0.5 rounded-[4px] bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-[12.5px] font-semibold text-[#0F52BA]"
              >
                {catalystShorthand}
              </span>
              <strong className="font-mono text-[12.5px] text-[#111827]">
                {experiment.experimentId}
              </strong>
              <span className="text-[#D1D5DB]" aria-hidden="true">
                |
              </span>

              {/* Active Support Pill */}
              <button
                type="button"
                onClick={() => setActiveView('materials')}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-[#F8F9FA] border border-[#E5E7EB] text-[11.5px] text-[#374151] hover:border-[#0F52BA] cursor-pointer"
                title="View Support & Support Batch Identity"
              >
                <span className="font-medium text-[#111827]">
                  {supportSnap?.name || liveSupport?.name || 'No Support'}
                </span>
                {supportBatchInstance.batchNo && (
                  <span className="font-mono text-[10.5px] text-[#0F52BA]">
                    Lot {supportBatchInstance.batchNo}
                  </span>
                )}
                {effectiveBet !== null && (
                  <span className="font-mono text-[10.5px] text-[#6B7280]">
                    · {formatScientificNumber(effectiveBet, 1)} m²/g
                  </span>
                )}
              </button>

              {/* Active Metal Component Pills (1..N, zero placeholder slots) */}
              {metalComponents.map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => setActiveView('materials')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#F3F4F6] border border-[#E5E7EB] font-mono text-[11px] text-[#111827] hover:border-[#0F52BA] cursor-pointer"
                  title={`Component M${comp.componentOrder}: ${comp.elementName}`}
                >
                  <span className="font-semibold text-[#0F52BA]">
                    M{comp.componentOrder}:{comp.elementSymbol}
                  </span>
                  {comp.plannedMetalLoadingWtPct !== null && (
                    <span className="text-[#4B5563]">
                      {formatScientificNumber(comp.plannedMetalLoadingWtPct, 2)} wt%
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Provenance + Explicit Snapshot + Details Inspector Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <ProvenanceIndicator provenance={normalizedBatch.dataProvenance} />
              {onCreateSnapshot && (
                <button
                  type="button"
                  onClick={() =>
                    onCreateSnapshot({
                      name: `Planning Snapshot — ${experiment.experimentId}`,
                      description:
                        'Explicit immutable snapshot captured from Batch Synthesis & Planning workspace.',
                    })
                  }
                  title="Capture an immutable workspace snapshot now"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] border border-[#D1D5DB] bg-white text-[11.5px] font-medium text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Snapshot
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                aria-expanded={inspectorOpen}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] border text-[11.5px] font-medium transition-colors cursor-pointer ${
                  inspectorOpen
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                    : 'bg-white border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                Details Inspector
                {inspectorOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Concise Inline Metadata Bar: Project, Batch, Set, Date, Researcher, Source */}
          <div className="pt-2 border-t border-[#F3F4F6] flex flex-wrap items-center gap-x-3 gap-y-2 text-[11.5px]">
            <div className="flex items-center gap-1.5 min-w-[180px] flex-[1.2_1_190px]">
              <label
                htmlFor="ws-hdr-project"
                className="text-[#6B7280] shrink-0 font-medium"
              >
                Project:
              </label>
              <select
                id="ws-hdr-project"
                aria-label="Research Project"
                value={experiment.projectId ?? ''}
                onChange={(e) =>
                  onUpdateMeta({ projectId: e.target.value || null })
                }
                className="h-7 px-1.5 min-w-0 flex-1 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827] truncate"
              >
                <option value="">Unassigned</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 w-[132px] shrink-0">
              <label
                htmlFor="ws-hdr-batch-no"
                className="text-[#6B7280] shrink-0 font-medium"
              >
                Batch:
              </label>
              <input
                id="ws-hdr-batch-no"
                type="text"
                value={normalizedBatch.batchNumber ?? ''}
                onChange={(e) =>
                  onUpdateBatch({ batchNumber: e.target.value })
                }
                placeholder="BTH-01"
                className="h-7 px-2 min-w-0 flex-1 font-mono text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-[116px] shrink-0">
              <label
                htmlFor="ws-hdr-set-no"
                className="text-[#6B7280] shrink-0 font-medium"
              >
                Set:
              </label>
              <input
                id="ws-hdr-set-no"
                type="text"
                value={normalizedBatch.setNumber ?? ''}
                onChange={(e) => onUpdateBatch({ setNumber: e.target.value })}
                placeholder="SET-A"
                className="h-7 px-2 min-w-0 flex-1 font-mono text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-[162px] shrink-0">
              <label
                htmlFor="ws-hdr-date"
                className="text-[#6B7280] shrink-0 font-medium"
              >
                Date:
              </label>
              <input
                id="ws-hdr-date"
                type="date"
                value={experiment.experimentDate}
                onChange={(e) =>
                  onUpdateMeta({ experimentDate: e.target.value })
                }
                className="h-7 px-1.5 min-w-0 flex-1 font-mono text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
              />
            </div>

            <div className="flex items-center gap-1.5 min-w-[210px] flex-[1.3_1_220px]">
              <label
                htmlFor="ws-hdr-researcher"
                className="text-[#6B7280] shrink-0 font-medium"
              >
                Researcher:
              </label>
              <input
                id="ws-hdr-researcher"
                type="text"
                value={experiment.researcher}
                title={experiment.researcher}
                onChange={(e) => onUpdateMeta({ researcher: e.target.value })}
                className="h-7 px-2 min-w-0 flex-1 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-[176px] shrink-0">
              <label
                htmlFor="batch-provenance"
                className="text-[#6B7280] shrink-0 font-medium"
              >
                Source:
              </label>
              <select
                id="batch-provenance"
                aria-label="Batch Record Provenance"
                value={normalizedBatch.dataProvenance}
                onChange={(e) =>
                  onUpdateBatch({
                    dataProvenance: e.target.value as DataProvenance,
                  })
                }
                className="h-7 px-1.5 min-w-0 flex-1 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
              >
                {PROVENANCE_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {PROVENANCE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Collapsible Details Inspector (Administrative & Secondary Metadata) */}
          {inspectorOpen && (
            <div className="mt-2 pt-3 border-t border-[#E5E7EB] space-y-3 bg-[#F8F9FA] -mx-3.5 -mb-2.5 px-3.5 py-3 rounded-b-[8px]">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <FieldLabel htmlFor="batch-review-status">
                    Scientific Review Status
                  </FieldLabel>
                  <select
                    id="batch-review-status"
                    value={experiment.scientificReviewStatus}
                    onChange={(e) =>
                      onUpdateMeta({
                        scientificReviewStatus: e.target
                          .value as ScientificReviewStatus,
                      })
                    }
                    className={inputBaseClass}
                  >
                    {REVIEW_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="batch-custom-shorthand">
                    Custom Catalyst Shorthand Override (optional)
                  </FieldLabel>
                  <input
                    id="batch-custom-shorthand"
                    type="text"
                    value={normalizedBatch.customCatalystShorthand ?? ''}
                    onChange={(e) =>
                      onUpdateBatch({
                        customCatalystShorthand: e.target.value,
                      })
                    }
                    placeholder={`Auto: ${formatCatalystShorthandIdentity(
                      { ...normalizedBatch, customCatalystShorthand: '' },
                      supports,
                      precursors
                    )}`}
                    className={`${inputBaseClass} font-mono`}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="batch-objective">
                    Research Objective
                  </FieldLabel>
                  <input
                    id="batch-objective"
                    type="text"
                    value={experiment.objective}
                    onChange={(e) =>
                      onUpdateMeta({ objective: e.target.value })
                    }
                    className={inputBaseClass}
                  />
                </div>
              </div>

              {/* Collapsible Research Plan, Deviations & Templates inside Details Inspector */}
              {onUpdateResearchPlan && (
                <div className="border border-[#E5E7EB] rounded-[6px] bg-white">
                  <button
                    type="button"
                    onClick={() => setShowPlanDetails((v) => !v)}
                    aria-expanded={showPlanDetails}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111827]">
                      {showPlanDetails ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[#6B7280]" />
                      )}
                      Research Plan, Deviations &amp; Documentation Templates
                    </span>
                    <span className="text-[11px] font-mono text-[#6B7280]">
                      {(experiment.researchPlan?.researchQuestions ?? []).length} Q ·{' '}
                      {(experiment.researchPlan?.deviations ?? []).length} dev ·{' '}
                      {experimentTemplates.length} templates
                    </span>
                  </button>

                  {showPlanDetails && (
                    <div className="p-3 border-t border-[#E5E7EB] space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <FieldLabel htmlFor="plan-questions">
                            Research Questions (one per line)
                          </FieldLabel>
                          <textarea
                            id="plan-questions"
                            rows={2}
                            value={(
                              experiment.researchPlan?.researchQuestions ?? []
                            ).join('\n')}
                            onChange={(e) =>
                              onUpdateResearchPlan({
                                researchQuestions: e.target.value
                                  .split('\n')
                                  .map((line) => line.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="w-full p-2 text-[12px] text-[#111827] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px]"
                          />
                        </div>
                        <div>
                          <FieldLabel htmlFor="plan-sample-ids">
                            Planned Sample IDs (comma separated)
                          </FieldLabel>
                          <textarea
                            id="plan-sample-ids"
                            rows={2}
                            value={(
                              experiment.researchPlan?.plannedSampleIds ?? []
                            ).join(', ')}
                            onChange={(e) =>
                              onUpdateResearchPlan({
                                plannedSampleIds: e.target.value
                                  .split(/[,\n]+/)
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="w-full p-2 text-[12px] font-mono text-[#111827] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px]"
                          />
                        </div>
                      </div>

                      {/* Deviations Log */}
                      {onAddPlanDeviation && onDeletePlanDeviation && (
                        <div className="pt-2 border-t border-[#E5E7EB] space-y-2">
                          <div className="text-[11px] font-semibold text-[#4B5563]">
                            Experiment-Level Deviations (
                            {(experiment.researchPlan?.deviations ?? []).length})
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              aria-label="Deviation description"
                              value={devDesc}
                              onChange={(e) => setDevDesc(e.target.value)}
                              placeholder="Deviation from plan..."
                              className={`${inputBaseClass} sm:col-span-5`}
                            />
                            <input
                              type="text"
                              aria-label="Deviation reason"
                              value={devReason}
                              onChange={(e) => setDevReason(e.target.value)}
                              placeholder="Reason / impact..."
                              className={`${inputBaseClass} sm:col-span-5`}
                            />
                            <Button
                              size="sm"
                              variant="secondary"
                              className="sm:col-span-2"
                              onClick={() => {
                                if (!devDesc.trim()) return;
                                onAddPlanDeviation({
                                  description: devDesc.trim(),
                                  reason: devReason.trim(),
                                });
                                setDevDesc('');
                                setDevReason('');
                              }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Log
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Reusable Documentation Templates */}
                      {onApplyTemplate && onSaveTemplate && (
                        <div className="pt-2 border-t border-[#E5E7EB] grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label="Select documentation template"
                              value={selectedTemplateId}
                              onChange={(e) =>
                                setSelectedTemplateId(e.target.value)
                              }
                              className={`${inputBaseClass} flex-1`}
                            >
                              <option value="">
                                — Select Documentation Template —
                              </option>
                              {experimentTemplates.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name} ({t.experimentType})
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!selectedTemplateId}
                              onClick={() => {
                                if (selectedTemplateId) {
                                  onApplyTemplate(selectedTemplateId);
                                }
                              }}
                            >
                              <FileStack className="w-3.5 h-3.5" />
                              Apply
                            </Button>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label="New template name"
                              value={templateNameDraft}
                              onChange={(e) =>
                                setTemplateNameDraft(e.target.value)
                              }
                              placeholder="Save current plan as template..."
                              className={`${inputBaseClass} flex-1`}
                            />
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!templateNameDraft.trim()}
                              onClick={() => {
                                if (!templateNameDraft.trim()) return;
                                onSaveTemplate(
                                  templateNameDraft.trim(),
                                  templateDescDraft.trim() ||
                                    'User-saved synthesis documentation template.'
                                );
                                setTemplateNameDraft('');
                                setTemplateDescDraft('');
                              }}
                            >
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              Save
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Panel>

      {/* =====================================================================
       * §5 FLATTENED SYNTHESIS WORKFLOW RAIL (1. Materials & Plan | 2. Trials & Bench | 3. Results | Overview & History)
       * ===================================================================== */}
      <div
        role="tablist"
        aria-label="Synthesis workflow stages"
        className="bg-white border border-[#E5E7EB] rounded-[8px] p-1 flex flex-wrap items-center justify-between gap-1.5 no-print"
      >
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              {
                id: 'materials',
                label: '1. Materials & Plan',
                badge: `${metalComponents.length} Metal${metalComponents.length === 1 ? '' : 's'} · ${calcBoundary.inputCompleteness.completedCount}/${calcBoundary.inputCompleteness.totalCount}`,
                icon: Layers,
              },
              {
                id: 'trials',
                label: '2. Trials & Bench',
                badge: `${activeTrials.length} Trial${activeTrials.length === 1 ? '' : 's'} · ${integratedMeasurementRows.filter((r) => r.sourceExists !== false).length} Meas.`,
                icon: Table2,
              },
              {
                id: 'results',
                label: '3. Results',
                badge: `${resultMatrixRows.length} Row${resultMatrixRows.length === 1 ? '' : 's'}`,
                icon: BarChart3,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = effectiveView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`worksheet-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`worksheet-panel-${tab.id}`}
                onClick={() => setActiveView(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#0F52BA] text-white'
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-[4px] font-mono text-[10.5px] ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F3F4F6] text-[#4B5563]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
          {onOpenOverview && (
            <button
              type="button"
              role="tab"
              id="worksheet-tab-overview"
              aria-selected={false}
              onClick={onOpenOverview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12.5px] font-medium text-[#374151] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Overview &amp; History</span>
              {(experiment.snapshots?.length ?? 0) > 0 && (
                <span className="px-1.5 py-0.2 rounded-[4px] font-mono text-[10.5px] bg-[#F3F4F6] text-[#4B5563]">
                  {experiment.snapshots?.length ?? 0}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="px-2 text-[10.5px] font-mono text-[#6B7280] hidden 2xl:block whitespace-nowrap">
          Calc Engine {calcBoundary.engineVersion} · Schema {WORKSPACE_SCHEMA_VERSION}
        </div>
      </div>

      {/* =====================================================================
       * §7–8 MERGED VIEW 1 — MATERIALS & PLAN (2-Column Planning Sheet)
       * ===================================================================== */}
      {effectiveView === 'materials' && (
        <div
          id="worksheet-panel-materials"
          role="tabpanel"
          aria-labelledby="worksheet-tab-materials"
          className="space-y-3.5"
        >
          {/* Compact 2-Column Planning Sheet: Left = Materials & Inputs | Right = Live Stoichiometry & Plan */}
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(360px,4.3fr)_minmax(0,7.7fr)] gap-3.5 items-start">
            <div className="space-y-3.5 min-w-0">
              {/* Curated Support Reference Snapshot */}
              <div>
              <Panel>
                <PanelHeader
                  title={`Support Reference Identity (${supports.length} Curated)`}
                  actions={
                    <div className="flex items-center gap-1.5">
                      {supportDrift && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setRefreshConfirm('support')}
                        >
                          <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
                          Sync Snapshot
                        </Button>
                      )}
                      {onNavigateToContext && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onNavigateToContext({
                              module: 'databases',
                              databasesTab: 'supports',
                              highlightRecordId:
                                normalizedBatch.supportId ?? undefined,
                            })
                          }
                        >
                          <ExternalLink className="w-3 h-3" />
                          Catalog
                        </Button>
                      )}
                    </div>
                  }
                />
                <div className="p-3 space-y-2.5">
                  <div>
                    <FieldLabel htmlFor="batch-support-select">
                      Assigned Support Record
                    </FieldLabel>
                    <select
                      id="batch-support-select"
                      value={normalizedBatch.supportId ?? ''}
                      onChange={(e) => onAssignSupport(e.target.value || null)}
                      className={inputBaseClass}
                    >
                      <option value="">— Select Support from Database —</option>
                      {!liveSupport &&
                        supportSnap &&
                        normalizedBatch.supportId && (
                          <option value={normalizedBatch.supportId}>
                            {supportSnap.name} ({supportSnap.composition}) [Archived
                            Snapshot]
                          </option>
                        )}
                      {Array.from(
                        new Set(
                          supports.map(
                            (s) => s.materialFamily || 'Other Supports'
                          )
                        )
                      ).map((family) => (
                        <optgroup key={family} label={family}>
                          {supports
                            .filter(
                              (s) =>
                                (s.materialFamily || 'Other Supports') ===
                                family
                            )
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.composition}
                                {s.pzc.value !== null
                                  ? ` · PZC ${s.pzc.value}`
                                  : ''}
                                {s.betSurfaceArea.value !== null
                                  ? ` · ${s.betSurfaceArea.value} m²/g`
                                  : ''}
                                )
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {supportSnap ? (
                    <div className="p-2.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-2 text-[11.5px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827]">
                          {supportSnap.name} ({supportSnap.composition})
                        </span>
                        <VerificationIndicator
                          status={supportSnap.verificationStatus}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#E5E7EB] font-mono">
                        <div>
                          <div className="text-[10px] text-[#6B7280] uppercase">
                            Catalog BET
                          </div>
                          <div className="text-[12px] font-semibold text-[#111827]">
                            {formatScientificNumber(catalogBet, 1)} m²/g
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280] uppercase">
                            Catalog PZC
                          </div>
                          <div className="text-[12px] font-semibold text-[#111827]">
                            {formatScientificNumber(catalogPzc, 2)} pH
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280] uppercase">
                            Catalog Pore Vol
                          </div>
                          <div className="text-[12px] font-semibold text-[#111827]">
                            {formatScientificNumber(catalogPoreVol, 2)} cm³/g
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-[#4B5563] flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Grade:{' '}
                          <strong>
                            {supportSnap.commercialGrade ||
                              supportSnap.supplierOrGrade ||
                              'Unspecified'}
                          </strong>
                        </span>
                        <span className="font-mono text-[10.5px] text-[#6B7280]">
                          Snapshot{' '}
                          {normalizedBatch.supportSnapshot?.capturedAt.slice(
                            0,
                            10
                          )}
                        </span>
                      </div>

                      {/* Expandable Snapshot Citations */}
                      <button
                        type="button"
                        onClick={() => setShowSnapshotDetails((v) => !v)}
                        className="text-[11px] text-[#0F52BA] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        {showSnapshotDetails ? (
                          <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ChevronRight className="w-3 h-3" />
                        )}
                        Immutable Snapshot Provenance &amp; References (
                        {supportSnap.references.length})
                      </button>
                      {showSnapshotDetails && (
                        <div className="pt-1.5 border-t border-[#E5E7EB] text-[11px] text-[#4B5563] space-y-1">
                          <div>
                            Snapshot ID:{' '}
                            <span className="font-mono">
                              {normalizedBatch.supportSnapshot?.snapshotId}
                            </span>
                          </div>
                          {supportSnap.references.map((r) => (
                            <div key={r.id} className="text-[#374151]">
                              • {r.title || r.citation}{' '}
                              {r.doiOrUrl ? `(${r.doiOrUrl})` : ''}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11.5px] text-[#6B7280]">
                      Select a support above to capture an immutable reference
                      snapshot for this experiment.
                    </p>
                  )}
                </div>
              </Panel>
            </div>

            {/* Physical Support Batch / Lot Instance Record */}
            <div>
              <Panel>
                <PanelHeader
                  title="Support Batch / Physical Lot (Local)"
                  subtitle="Overrides apply only to this experiment."
                />
                <div className="p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <FieldLabel htmlFor="supp-batch-no">
                        Support Batch / Lot No.
                      </FieldLabel>
                      <input
                        id="supp-batch-no"
                        type="text"
                        value={supportBatchInstance.batchNo}
                        onChange={(e) =>
                          handleUpdateSupportBatchInstance({
                            batchNo: e.target.value,
                          })
                        }
                        placeholder="e.g., SB-S300-2026A"
                        className={`${inputBaseClass} font-mono`}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="supp-batch-grade">
                        Commercial Grade / Lot Label
                      </FieldLabel>
                      <input
                        id="supp-batch-grade"
                        type="text"
                        value={supportBatchInstance.commercialGradeNote}
                        onChange={(e) =>
                          handleUpdateSupportBatchInstance({
                            commercialGradeNote: e.target.value,
                          })
                        }
                        placeholder={
                          supportSnap?.commercialGrade ||
                          'e.g., Aerosil 300 Lot #412'
                        }
                        className={inputBaseClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="supp-batch-history">
                        Pretreatment / Calcination History
                      </FieldLabel>
                      <input
                        id="supp-batch-history"
                        type="text"
                        value={supportBatchInstance.lotHistoryOrPretreatment}
                        onChange={(e) =>
                          handleUpdateSupportBatchInstance({
                            lotHistoryOrPretreatment: e.target.value,
                          })
                        }
                        placeholder="e.g., Calcined 500 °C 4h in air"
                        className={inputBaseClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <FieldLabel htmlFor="supp-batch-bet">
                        Lot BET (Cat:{' '}
                        {formatScientificNumber(catalogBet, 1)} m²/g)
                      </FieldLabel>
                      <NumericInput
                        id="supp-batch-bet"
                        value={supportBatchInstance.measuredBetSurfaceAreaM2G}
                        onChange={(v) =>
                          handleUpdateSupportBatchInstance({
                            measuredBetSurfaceAreaM2G: v,
                          })
                        }
                        unit="m²/g"
                        min={0}
                        placeholder={
                          catalogBet !== null ? String(catalogBet) : '—'
                        }
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="supp-batch-pzc">
                        Lot PZC (Cat:{' '}
                        {formatScientificNumber(catalogPzc, 2)})
                      </FieldLabel>
                      <NumericInput
                        id="supp-batch-pzc"
                        value={supportBatchInstance.measuredPzcPh}
                        onChange={(v) =>
                          handleUpdateSupportBatchInstance({
                            measuredPzcPh: v,
                          })
                        }
                        unit="pH"
                        min={0}
                        max={14}
                        placeholder={
                          catalogPzc !== null ? String(catalogPzc) : '—'
                        }
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="supp-batch-pore">
                        Lot Pore Vol (Cat:{' '}
                        {formatScientificNumber(catalogPoreVol, 2)})
                      </FieldLabel>
                      <NumericInput
                        id="supp-batch-pore"
                        value={supportBatchInstance.measuredPoreVolumeCm3G}
                        onChange={(v) =>
                          handleUpdateSupportBatchInstance({
                            measuredPoreVolumeCm3G: v,
                          })
                        }
                        unit="cm³/g"
                        min={0}
                        placeholder={
                          catalogPoreVol !== null ? String(catalogPoreVol) : '—'
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#4B5563] border-t border-[#F3F4F6]">
                    <span>
                      Effective Worksheet Support Properties:{' '}
                      <strong className="font-mono text-[#111827]">
                        BET {formatScientificNumber(effectiveBet, 1)} m²/g
                      </strong>{' '}
                      (
                      {supportBatchInstance.measuredBetSurfaceAreaM2G !== null
                        ? 'Batch-Measured Override'
                        : 'Catalog Snapshot'}
                      ) ·{' '}
                      <strong className="font-mono text-[#111827]">
                        PZC {formatScientificNumber(effectivePzc, 2)}
                      </strong>{' '}
                      (
                      {supportBatchInstance.measuredPzcPh !== null
                        ? 'Batch-Measured Override'
                        : 'Catalog Snapshot'}
                      )
                    </span>
                  </div>
                </div>
              </Panel>
            </div>

            </div>

            {/* Right Column: Live Calculated Stoichiometry, KPI Strip & Inline Reagent Basis */}
            <div className="space-y-3.5 min-w-0">
              <ScientificPlanWorksheet experiment={experiment} onUpdateBatch={onUpdateBatch} />
            </div>
          </div>

          {/* Dynamic 1..N Metal Components Table (§7) */}
          <Panel>
            <PanelHeader
              title={`Active Metal Components (${metalComponents.length})`}
              subtitle="Supports 1..N metal components with zero unused placeholder slots."
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  {precursorDrift && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setRefreshConfirm('precursor')}
                    >
                      <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
                      Sync M1 Snapshot
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      const nextBatch = addSynthesisMetalComponent(
                        normalizedBatch,
                        precursors
                      );
                      onUpdateBatch(nextBatch);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Add Metal Component
                  </Button>
                </div>
              }
            />

            <div className="p-3">
              <div className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#4B5563]">
                      <th scope="col" className="py-2 px-2.5 min-w-[116px]">
                        Slot / Role
                      </th>
                      <th scope="col" className="py-2 px-2.5 min-w-[154px]">
                        Element &amp; Atomic Wt
                      </th>
                      <th scope="col" className="py-2 px-2.5 min-w-[230px]">
                        Precursor Identity ({precursors.length} Curated)
                      </th>
                      <th scope="col" className="py-2 px-2.5 min-w-[144px]">
                        Precursor Form &amp; Stock
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Ratio (wrt M1)
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Target Γ (µmol/m²)
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Target Loading (wt%)
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Planned Conc. (ppm)
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {metalComponents.map((comp) => {
                      const matchingPrecursors = precursors.filter(
                        (p) =>
                          p.metalIdentity.toLowerCase() ===
                          comp.elementSymbol.toLowerCase()
                      );
                      const otherPrecursors = precursors.filter(
                        (p) =>
                          p.metalIdentity.toLowerCase() !==
                          comp.elementSymbol.toLowerCase()
                      );
                      const snapData =
                        comp.precursorSnapshot?.precursorData ?? null;

                      return (
                        <tr
                          key={comp.id}
                          data-testid={`metal-component-row-${comp.componentOrder}`}
                          className="hover:bg-[#F8F9FA]/60 align-top"
                        >
                          {/* Slot & Role */}
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <div className="font-mono font-semibold text-[#0F52BA]">
                              M{comp.componentOrder}
                            </div>
                            <select
                              aria-label={`Component M${comp.componentOrder} Role`}
                              value={comp.role}
                              disabled={comp.componentOrder === 1}
                              onChange={(e) =>
                                onUpdateBatch(
                                  updateSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    {
                                      role: e.target
                                        .value as SynthesisMetalComponentRecord['role'],
                                    },
                                    precursors
                                  )
                                )
                              }
                              className="mt-1 h-6 px-1.5 text-[11px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] text-[#374151]"
                            >
                              <option value="primary">Primary</option>
                              <option value="co_adsorbate">Co-adsorbate</option>
                              <option value="promoter">Promoter</option>
                              <option value="modifier">Modifier</option>
                            </select>
                          </td>

                          {/* Element & IUPAC Atomic Weight */}
                          <td className="py-2 px-2.5">
                            <select
                              aria-label={`Component M${comp.componentOrder} Element`}
                              value={comp.elementSymbol}
                              onChange={(e) => {
                                const newSym = e.target.value;
                                const elRef = lookupElementReference(newSym);
                                const firstMatch = precursors.find(
                                  (p) =>
                                    p.metalIdentity.toLowerCase() ===
                                    newSym.toLowerCase()
                                );
                                onUpdateBatch(
                                  updateSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    {
                                      elementSymbol: newSym,
                                      elementName: elRef?.name ?? newSym,
                                      atomicWeightGPerMol:
                                        elRef?.iupacAtomicWeightGPerMol ?? null,
                                      precursorId: firstMatch?.id ?? null,
                                    },
                                    precursors
                                  )
                                );
                              }}
                              className="h-7 px-2 text-[12px] font-medium bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] text-[#111827] w-full"
                            >
                              {CATALYST_ELEMENT_REFERENCES.map((el) => (
                                <option key={el.symbol} value={el.symbol}>
                                  {el.symbol} — {el.name}
                                </option>
                              ))}
                            </select>
                            <div className="mt-1 font-mono text-[10.5px] text-[#6B7280]">
                              AW:{' '}
                              <strong className="text-[#374151]">
                                {formatScientificNumber(
                                  comp.atomicWeightGPerMol,
                                  3
                                )}{' '}
                                g/mol
                              </strong>{' '}
                              (IUPAC)
                            </div>
                          </td>

                          {/* Precursor Identity */}
                          <td className="py-2 px-2.5">
                            <select
                              id={
                                comp.componentOrder === 1
                                  ? 'batch-precursor-select'
                                  : `batch-precursor-select-${comp.componentOrder}`
                              }
                              aria-label={`Component M${comp.componentOrder} Precursor`}
                              value={comp.precursorId ?? ''}
                              onChange={(e) => {
                                const pid = e.target.value || null;
                                if (comp.componentOrder === 1) {
                                  onAssignPrecursor(pid);
                                } else {
                                  onUpdateBatch(
                                    updateSynthesisMetalComponent(
                                      normalizedBatch,
                                      comp.id,
                                      { precursorId: pid },
                                      precursors
                                    )
                                  );
                                }
                              }}
                              className="h-7 px-2 text-[12px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] text-[#111827] w-full"
                            >
                              <option value="">
                                — Select {comp.elementSymbol} Precursor —
                              </option>
                              {matchingPrecursors.length > 0 && (
                                <optgroup
                                  label={`${comp.elementSymbol} Curated Precursors (${matchingPrecursors.length})`}
                                >
                                  {matchingPrecursors.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} ({p.formula} ·{' '}
                                      {p.chargeClassification})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {otherPrecursors.length > 0 && (
                                <optgroup label="Other Metal Precursors">
                                  {otherPrecursors.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} ({p.formula} · {p.metalIdentity})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>
                            {snapData ? (
                              <div className="mt-1 font-mono text-[10.5px] text-[#4B5563]">
                                {snapData.formula} · MW{' '}
                                {formatScientificNumber(
                                  snapData.molarMass.value,
                                  2
                                )}{' '}
                                g/mol ·{' '}
                                {formatScientificNumber(
                                  snapData.metalWeightFraction.value,
                                  2
                                )}{' '}
                                wt% {snapData.metalIdentity}
                              </div>
                            ) : (
                              <div className="mt-1 text-[10.5px] text-[#6B7280]">
                                No precursor snapshot assigned
                              </div>
                            )}
                          </td>

                          {/* Precursor Form & Stock Solution Concentration */}
                          <td className="py-2 px-2.5">
                            <select
                              aria-label={`Component M${comp.componentOrder} Physical Form`}
                              value={comp.precursorForm}
                              onChange={(e) =>
                                onUpdateBatch(
                                  updateSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    {
                                      precursorForm: e.target
                                        .value as PrecursorPhysicalForm,
                                    },
                                    precursors
                                  )
                                )
                              }
                              className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] text-[#111827] w-full"
                            >
                              <option value="solid_salt">Solid Salt</option>
                              <option value="stock_solution">
                                Stock Solution
                              </option>
                            </select>
                            {comp.precursorForm === 'stock_solution' && (
                              <div className="mt-1">
                                <NumericInput
                                  id={`comp-stock-ppm-${comp.componentOrder}`}
                                  aria-label={`Component M${comp.componentOrder} Stock Solution Concentration`}
                                  value={comp.stockSolutionConcPpm}
                                  onChange={(v) =>
                                    onUpdateBatch(
                                      updateSynthesisMetalComponent(
                                        normalizedBatch,
                                        comp.id,
                                        { stockSolutionConcPpm: v },
                                        precursors
                                      )
                                    )
                                  }
                                  unit="ppm"
                                  min={0}
                                  placeholder="Stock ppm"
                                />
                              </div>
                            )}
                          </td>

                          {/* Ratio wrt M1 */}
                          <td className="py-2 px-2.5 text-right w-28">
                            {comp.componentOrder === 1 ? (
                              <span className="inline-block py-1 px-2 font-mono text-[11.5px] text-[#6B7280] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px]">
                                1.00 (Ref)
                              </span>
                            ) : (
                              <NumericInput
                                id={`comp-ratio-${comp.componentOrder}`}
                                aria-label={`Component M${comp.componentOrder} Target Ratio wrt M1`}
                                value={comp.targetRatioWrtM1}
                                onChange={(v) =>
                                  onUpdateBatch(
                                    updateSynthesisMetalComponent(
                                      normalizedBatch,
                                      comp.id,
                                      { targetRatioWrtM1: v },
                                      precursors
                                    )
                                  )
                                }
                                min={0}
                                placeholder="Ratio"
                              />
                            )}
                          </td>

                          {/* Target Surface Density */}
                          <td className="py-2 px-2.5 text-right w-32">
                            <NumericInput
                              id={`comp-sd-${comp.componentOrder}`}
                              aria-label={`Component M${comp.componentOrder} Planned Surface Density`}
                              value={comp.plannedSurfaceDensityUmolM2}
                              onChange={(v) =>
                                onUpdateBatch(
                                  updateSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    { plannedSurfaceDensityUmolM2: v },
                                    precursors
                                  )
                                )
                              }
                              unit="µmol/m²"
                              min={0}
                            />
                          </td>

                          {/* Target Loading wt% */}
                          <td className="py-2 px-2.5 text-right w-32">
                            <NumericInput
                              id={
                                comp.componentOrder === 1
                                  ? 'batch-plan-load'
                                  : `comp-wt-${comp.componentOrder}`
                              }
                              aria-label={`Component M${comp.componentOrder} Planned Metal Loading`}
                              value={comp.plannedMetalLoadingWtPct}
                              onChange={(v) =>
                                onUpdateBatch(
                                  updateSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    { plannedMetalLoadingWtPct: v },
                                    precursors
                                  )
                                )
                              }
                              unit="wt%"
                              min={0}
                              max={100}
                            />
                          </td>

                          {/* Planned Initial Conc ppm */}
                          <td className="py-2 px-2.5 text-right w-32">
                            <NumericInput
                              id={
                                comp.componentOrder === 1
                                  ? 'batch-plan-conc'
                                  : `comp-conc-${comp.componentOrder}`
                              }
                              aria-label={`Component M${comp.componentOrder} Planned Precursor Concentration`}
                              value={comp.plannedInitialConcPpm}
                              onChange={(v) =>
                                onUpdateBatch(
                                  updateSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    { plannedInitialConcPpm: v },
                                    precursors
                                  )
                                )
                              }
                              unit="ppm"
                              min={0}
                            />
                          </td>

                          {/* Remove Action */}
                          <td className="py-2 px-2.5 text-right whitespace-nowrap">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={metalComponents.length <= 1}
                              title={
                                metalComponents.length <= 1
                                  ? 'At least one active metal component is required'
                                  : `Remove component M${comp.componentOrder} (${comp.elementSymbol})`
                              }
                              onClick={() =>
                                onUpdateBatch(
                                  removeSynthesisMetalComponent(
                                    normalizedBatch,
                                    comp.id,
                                    precursors
                                  )
                                )
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#6B7280] hover:text-[#DC2626]" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </Panel>

          {/* Full-Width Planned vs. Recorded Synthesis Parameter Worksheet */}
          <Panel>
            <PanelHeader
              title="Planned vs. Recorded Synthesis Parameter Worksheet"
              subtitle="Recorded plans and actual quantities; automatic preparation calculations above."
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Plan column density preset"
                    className="inline-flex rounded-[5px] border border-[#D1D5DB] bg-[#F8F9FA] p-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setPlanColumnPreset('compact')}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                        planColumnPreset === 'compact'
                          ? 'bg-white text-[#0F52BA] shadow-xs'
                          : 'text-[#4B5563]'
                      }`}
                    >
                      Compact
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanColumnPreset('full')}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                        planColumnPreset === 'full'
                          ? 'bg-white text-[#0F52BA] shadow-xs'
                          : 'text-[#4B5563]'
                      }`}
                    >
                      Full
                    </button>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => planGrid.copySelection()}
                    title="Copy selected cells (Ctrl+C)"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => planGrid.triggerToolbarPaste()}
                    title="Paste TSV cells (Ctrl+V)"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => planGrid.triggerFillDown()}
                    title="Fill Down selected column range (Ctrl+D)"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    Fill Down
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!planGrid.canUndo}
                    onClick={() => planGrid.triggerUndo()}
                    title={
                      planGrid.undoLabel
                        ? `Undo ${planGrid.undoLabel} (Ctrl+Z)`
                        : 'Undo (Ctrl+Z)'
                    }
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!planGrid.canRedo}
                    onClick={() => planGrid.triggerRedo()}
                    title={
                      planGrid.redoLabel
                        ? `Redo ${planGrid.redoLabel} (Ctrl+Y)`
                        : 'Redo (Ctrl+Y)'
                    }
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              }
            />

            <div className="p-3 space-y-2.5">
              {planGrid.feedback && (
                <div
                  role="status"
                  className={`px-3 py-1.5 rounded-[5px] border text-[11.5px] flex items-center justify-between gap-2 ${
                    planGrid.feedback.tone === 'error'
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : planGrid.feedback.tone === 'warning'
                        ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                        : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                  }`}
                >
                  <span>{planGrid.feedback.message}</span>
                  <div className="flex items-center gap-2">
                    {planGrid.feedback.canUndo && planGrid.canUndo && (
                      <button
                        type="button"
                        onClick={() => planGrid.triggerUndo()}
                        className="underline font-semibold cursor-pointer"
                      >
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => planGrid.dismissFeedback()}
                      className="text-[11px] opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <div
                ref={planGridRef}
                onKeyDown={planGrid.handleGridKeyDown}
                onCopy={planGrid.handleGridCopy}
                onPaste={planGrid.handleGridPaste}
                className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]"
              >
                <table
                  aria-label="Planned versus Recorded Synthesis Parameters"
                  className="w-full text-left border-collapse text-[12px]"
                >
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#4B5563]">
                      {planColumns.map((col) => (
                        <th
                          key={col.colId}
                          scope="col"
                          className={`py-2 px-2.5 ${
                            col.kind === 'number' || col.colId === 'delta'
                              ? 'text-right'
                              : 'text-left'
                          }`}
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {planRows.map((row, rowIndex) => (
                      <tr key={row.id} className="hover:bg-[#F8F9FA]/60">
                        {planColumns.map((col, colIndex) => {
                          const isActive =
                            planGrid.activeCell?.rowId === row.id &&
                            planGrid.activeCell?.colId === col.colId;
                          const isEditing =
                            planGrid.editingCell?.rowId === row.id &&
                            planGrid.editingCell?.colId === col.colId;
                          const isSelected = isCellInNormalizedSelection(
                            rowIndex,
                            colIndex,
                            planGrid.normalizedSelection
                          );
                          const isReadOnly =
                            !col.editable ||
                            (row.id === 'plan-final-ph' &&
                              col.colId === 'plannedValue');

                          const isDerivedPlannedCell =
                            col.colId === 'plannedValue' &&
                            Boolean(row.plannedIsDerived);
                          const cellTooltip =
                            col.colId === 'plannedValue' &&
                            row.plannedValue !== null
                              ? `${row.plannedIsDerived && row.plannedSourceNote ? `${row.plannedSourceNote}\n` : ''}Exact: ${String(row.plannedValue)} ${row.unit}`
                              : col.colId === 'actualValue' &&
                                  row.actualValue !== null
                                ? `Exact: ${String(row.actualValue)} ${row.unit}`
                                : undefined;

                          return (
                            <SpreadsheetCell
                              key={col.colId}
                              rowId={row.id}
                              colId={col.colId}
                              ariaLabel={`${row.scopeLabel} ${row.parameterLabel} ${col.label}`}
                              isActive={isActive}
                              isSelected={isSelected}
                              isEditing={isEditing}
                              isReadOnly={isReadOnly}
                              align={
                                col.kind === 'number' || col.colId === 'delta'
                                  ? 'right'
                                  : 'left'
                              }
                              mono={
                                col.kind === 'number' ||
                                col.colId === 'delta' ||
                                col.colId === 'unit' ||
                                col.colId === 'scopeLabel'
                              }
                              editDraft={planGrid.editDraft}
                              editError={planGrid.editError}
                              editInputMode="decimal"
                              onEditDraftChange={planGrid.setEditDraft}
                              onCommitEdit={() => planGrid.commitEdit('stay')}
                              onMouseDown={planGrid.startPointerSelection}
                              onMouseEnter={planGrid.extendPointerSelection}
                              onDoubleClick={(coord) =>
                                planGrid.beginEdit(coord)
                              }
                              className={
                                isReadOnly
                                  ? 'bg-[#F8FAFC] text-[#4B5563]'
                                  : isDerivedPlannedCell
                                    ? 'bg-[#F8FAFC] text-[#1E3A8A] font-medium'
                                    : 'bg-white text-[#111827] font-medium'
                              }
                            >
                              {col.colId === 'scopeLabel' ? (
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded-[3px] font-mono text-[11px] ${
                                    row.scopeLabel === 'Batch'
                                      ? 'bg-[#F3F4F6] text-[#374151]'
                                      : 'bg-[#EFF6FF] text-[#0F52BA] font-semibold'
                                  }`}
                                >
                                  {row.scopeLabel}
                                </span>
                              ) : (
                                <span
                                  title={cellTooltip}
                                  className="inline-flex items-center justify-end gap-1"
                                >
                                  <span>
                                    {(col.getDisplayValue ?? col.getEditValue)(
                                      row
                                    )}
                                  </span>
                                  {isDerivedPlannedCell && (
                                    <span
                                      className="text-[9.5px] font-mono text-[#2563EB] bg-[#EFF6FF] px-1 rounded-[2px]"
                                      title={row.plannedSourceNote}
                                    >
                                      calc
                                    </span>
                                  )}
                                </span>
                              )}
                            </SpreadsheetCell>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Post-Synthesis Drying, Reduction & Agitation Record (§8) */}
              <div className="pt-3 border-t border-[#E5E7EB] space-y-2.5">
                <div className="text-[11.5px] font-semibold text-[#111827]">
                  Post-Synthesis Drying, Reduction &amp; Agitation Record
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <FieldLabel htmlFor="batch-agitation">
                      Agitation Mode
                    </FieldLabel>
                    <input
                      id="batch-agitation"
                      type="text"
                      value={normalizedBatch.agitationMode}
                      onChange={(e) =>
                        onUpdateBatch({ agitationMode: e.target.value })
                      }
                      placeholder="e.g., Orbital shaker 160 rpm"
                      className={inputBaseClass}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="post-ambient-drying">
                      Ambient Drying Record
                    </FieldLabel>
                    <input
                      id="post-ambient-drying"
                      type="text"
                      value={postProcessing.ambientDryingDescription}
                      onChange={(e) =>
                        handleUpdatePostProcessing({
                          ambientDryingDescription: e.target.value,
                        })
                      }
                      placeholder="e.g., Vacuum filtered, ambient 24 h"
                      className={inputBaseClass}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="post-oven-temp">
                      Oven Drying Temp (°C)
                    </FieldLabel>
                    <NumericInput
                      id="post-oven-temp"
                      value={postProcessing.ovenDryingTempC}
                      onChange={(v) =>
                        handleUpdatePostProcessing({ ovenDryingTempC: v })
                      }
                      unit="°C"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="post-oven-dur">
                      Oven Drying Duration (h)
                    </FieldLabel>
                    <NumericInput
                      id="post-oven-dur"
                      value={postProcessing.ovenDryingDurationHours}
                      onChange={(v) =>
                        handleUpdatePostProcessing({
                          ovenDryingDurationHours: v,
                        })
                      }
                      unit="h"
                      min={0}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <FieldLabel htmlFor="post-red-gas">
                      Reduction Gas Composition
                    </FieldLabel>
                    <input
                      id="post-red-gas"
                      type="text"
                      value={postProcessing.reductionGasComposition}
                      onChange={(e) =>
                        handleUpdatePostProcessing({
                          reductionGasComposition: e.target.value,
                        })
                      }
                      placeholder="e.g., 10% H2 / balance Ar"
                      className={inputBaseClass}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="post-red-ramp">
                      Heating Rate (°C/min)
                    </FieldLabel>
                    <NumericInput
                      id="post-red-ramp"
                      value={postProcessing.reductionHeatingRateCPerMin}
                      onChange={(v) =>
                        handleUpdatePostProcessing({
                          reductionHeatingRateCPerMin: v,
                        })
                      }
                      unit="°C/min"
                      min={0}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="post-red-temp">
                      Reduction Temperature (°C)
                    </FieldLabel>
                    <NumericInput
                      id="post-red-temp"
                      value={postProcessing.reductionTempC}
                      onChange={(v) =>
                        handleUpdatePostProcessing({ reductionTempC: v })
                      }
                      unit="°C"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="post-red-dur">
                      Reduction Hold Time (h)
                    </FieldLabel>
                    <NumericInput
                      id="post-red-dur"
                      value={postProcessing.reductionDurationHours}
                      onChange={(v) =>
                        handleUpdatePostProcessing({
                          reductionDurationHours: v,
                        })
                      }
                      unit="h"
                      min={0}
                    />
                  </div>
                </div>
              </div>

              {/* Epistemic Boundary & Deferred Stoichiometric Model Register (§15, §16) */}
              <div className="pt-2.5 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                <div>
                  <span className="font-semibold text-[#111827]">
                    Deferred predictions:
                  </span>{' '}
                  {calcBoundary.fields.filter((f) => f.key === 'theoretical_monolayer_uptake' || f.key === 'electrostatic_regime').map((f) => f.label).join(', ')} remain{' '}
                  <span className="font-mono text-[#92400E]">
                    Unavailable — Pending Scientific Review
                  </span>
                  . Preparation calculations appear in the worksheet above when their inputs are complete.
                </div>
                {experiment.isDemonstration && (
                  <span className="inline-flex items-center gap-1 text-[#92400E] font-medium">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    Synthetic Demo Record
                  </span>
                )}
              </div>
            </div>
          </Panel>

          <PastePreviewModal
            preview={planGrid.pendingPaste}
            canAppendRows={false}
            onConfirm={planGrid.confirmPendingPaste}
            onCancel={planGrid.cancelPendingPaste}
          />
          <ManualPasteDialog
            open={planGrid.manualPasteOpen}
            onSubmit={planGrid.handlePasteText}
            onClose={planGrid.closeManualPaste}
          />
        </div>
      )}

      {/* =====================================================================
       * §9 & §10 VIEW 2 — TRIALS & BENCH (Flexible Trials + Collapsible Bench Drawer)
       * ===================================================================== */}
      {effectiveView === 'trials' && (
        <div
          id="worksheet-panel-trials"
          role="tabpanel"
          aria-labelledby="worksheet-tab-trials"
          className={
            benchDrawerOpen && benchDrawerContent
              ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-3.5 items-start'
              : 'space-y-3.5'
          }
        >
          <div className="space-y-3.5 min-w-0">
          {/* Flexible Trials Selector & Management Bar */}
          <Panel>
            <PanelHeader
              title={`Synthesis Execution Trials (${activeTrials.length} Active${
                archivedTrials.length > 0
                  ? ` · ${archivedTrials.length} Archived`
                  : ''
              })`}
              subtitle="Replaces Excel Rev 7.5's fixed 3-trial blocks with flexible trial records. Duplicating a trial copies structure only and never silently duplicates measured values."
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  {archivedTrials.length > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowArchivedTrials((v) => !v)}
                    >
                      {showArchivedTrials
                        ? 'Hide Archived'
                        : `Show Archived (${archivedTrials.length})`}
                    </Button>
                  )}
                  {selectedTrial && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = duplicateSynthesisTrialStructure(
                          normalizedBatch,
                          selectedTrial.id,
                          precursors
                        );
                        onUpdateBatch(res.batch);
                        setSelectedTrialId(res.duplicatedTrialId);
                      }}
                      title="Duplicate empty trial structure without copying measured values"
                    >
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Duplicate Empty Structure
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      const res = addSynthesisTrial(normalizedBatch, precursors);
                      onUpdateBatch(res.batch);
                      setSelectedTrialId(res.createdTrialId);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Add Trial
                  </Button>
                  {benchDrawerContent && (
                    <Button
                      size="sm"
                      variant={benchDrawerOpen ? 'primary' : 'secondary'}
                      data-testid="toggle-bench-drawer"
                      aria-expanded={benchDrawerOpen}
                      onClick={() => setBenchDrawerOpen((v) => !v)}
                    >
                      <Timer className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Bench &amp; Timers</span>
                      {(experiment.timers?.length ?? 0) > 0 && (
                        <span
                          className={`px-1 rounded-[3px] font-mono text-[10px] ${
                            benchDrawerOpen
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F3F4F6] text-[#4B5563]'
                          }`}
                        >
                          {experiment.timers?.length ?? 0}
                        </span>
                      )}
                    </Button>
                  )}
                </div>
              }
            />

            <div className="p-3 space-y-3">
              {/* Trial Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {trials
                  .filter((t) => showArchivedTrials || t.status === 'Active')
                  .map((trial) => {
                    const isSelected = selectedTrial?.id === trial.id;
                    const measCount = integratedMeasurementRows.filter(
                      (r) => r.trialId === trial.id && r.sourceExists !== false
                    ).length;
                    return (
                      <button
                        key={trial.id}
                        type="button"
                        data-testid={`trial-pill-${trial.trialNumber}`}
                        onClick={() => setSelectedTrialId(trial.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border text-[12px] font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F52BA] border-[#0F52BA] text-white'
                            : trial.status === 'Archived'
                              ? 'bg-[#F3F4F6] border-[#D1D5DB] text-[#6B7280]'
                              : 'bg-white border-[#D1D5DB] text-[#111827] hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <span className="font-mono font-semibold">
                          #{trial.trialNumber}
                        </span>
                        <span>{trial.trialLabel}</span>
                        {trial.status === 'Archived' && (
                          <span className="text-[10px] uppercase px-1 rounded bg-black/10">
                            Archived
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.2 rounded-[4px] font-mono text-[10.5px] ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F3F4F6] text-[#4B5563]'
                          }`}
                        >
                          {measCount} meas.
                        </span>
                      </button>
                    );
                  })}
              </div>

              {/* Selected Trial Execution Metadata & Deviation Fields */}
              {selectedTrial && (
                <div className="p-3 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#0F52BA]">
                        Trial #{selectedTrial.trialNumber}
                      </span>
                      <input
                        type="text"
                        aria-label="Selected Trial Label"
                        value={selectedTrial.trialLabel}
                        onChange={(e) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { trialLabel: e.target.value },
                              precursors
                            )
                          )
                        }
                        className="h-7 px-2 text-[12px] font-semibold bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
                      />
                      <input
                        type="date"
                        aria-label="Trial Execution Date"
                        value={selectedTrial.executedAt}
                        onChange={(e) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { executedAt: e.target.value },
                              precursors
                            )
                          )
                        }
                        className="h-7 px-2 font-mono text-[11.5px] bg-white border border-[#D1D5DB] rounded-[4px] text-[#111827]"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={
                          selectedTrial.status === 'Active' &&
                          activeTrials.length <= 1
                        }
                        onClick={() =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              {
                                status:
                                  selectedTrial.status === 'Archived'
                                    ? 'Active'
                                    : 'Archived',
                              },
                              precursors
                            )
                          )
                        }
                      >
                        {selectedTrial.status === 'Archived' ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore Trial
                          </>
                        ) : (
                          <>
                            <Archive className="w-3.5 h-3.5" />
                            Archive Trial
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Trial Support Mass, Volume, pHi, pHf, Live ΔpH */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div>
                      <FieldLabel htmlFor="trial-support-mass">
                        Recorded Support Mass
                      </FieldLabel>
                      <NumericInput
                        id="trial-support-mass"
                        value={selectedTrial.supportMassG}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { supportMassG: v },
                              precursors
                            )
                          )
                        }
                        unit="g"
                        min={0}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-sol-vol">
                        Recorded Solution Vol.
                      </FieldLabel>
                      <NumericInput
                        id="trial-sol-vol"
                        value={selectedTrial.solutionVolumeMl}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { solutionVolumeMl: v },
                              precursors
                            )
                          )
                        }
                        unit="mL"
                        min={0}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-phi">
                        Measured Initial pH (pHi)
                      </FieldLabel>
                      <NumericInput
                        id="trial-phi"
                        value={selectedTrial.initialPh}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { initialPh: v },
                              precursors
                            )
                          )
                        }
                        unit="pH"
                        min={0}
                        max={14}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-phf">
                        Measured Final pH (pHf)
                      </FieldLabel>
                      <NumericInput
                        id="trial-phf"
                        value={selectedTrial.finalPh}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { finalPh: v },
                              precursors
                            )
                          )
                        }
                        unit="pH"
                        min={0}
                        max={14}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-dph">
                        Verified ΔpH (pHf − pHi)
                      </FieldLabel>
                      <div
                        id="trial-dph"
                        title={
                          selectedTrial.initialPh !== null &&
                          selectedTrial.finalPh !== null
                            ? `Exact: ${String(selectedTrial.finalPh - selectedTrial.initialPh)} pH`
                            : undefined
                        }
                        className="h-8 px-2.5 flex items-center justify-end font-mono tabular-nums text-[12px] font-semibold bg-[#F8FAFC] rounded-[6px] text-[#1E3A8A]"
                      >
                        {selectedTrial.initialPh !== null &&
                        selectedTrial.finalPh !== null
                          ? formatScientificNumber(
                              selectedTrial.finalPh - selectedTrial.initialPh,
                              2
                            )
                          : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Structured Bench Execution Conditions (F-06) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <FieldLabel htmlFor="trial-temp-c">
                        Temperature (°C)
                      </FieldLabel>
                      <NumericInput
                        id="trial-temp-c"
                        value={selectedTrial.temperatureC ?? null}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { temperatureC: v },
                              precursors
                            )
                          )
                        }
                        unit="°C"
                        placeholder="e.g., 25.0"
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-contact-min">
                        Contact Time (min)
                      </FieldLabel>
                      <NumericInput
                        id="trial-contact-min"
                        value={selectedTrial.contactTimeMin ?? null}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { contactTimeMin: v },
                              precursors
                            )
                          )
                        }
                        unit="min"
                        min={0}
                        placeholder="e.g., 60"
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-agitation-rpm">
                        Agitation (RPM)
                      </FieldLabel>
                      <NumericInput
                        id="trial-agitation-rpm"
                        value={selectedTrial.agitationRpm ?? null}
                        onChange={(v) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { agitationRpm: v },
                              precursors
                            )
                          )
                        }
                        unit="RPM"
                        min={0}
                        placeholder="e.g., 160"
                      />
                    </div>
                  </div>

                  {/* Collapsible Advanced Liquid-Boundary & Analytical Sampling Basis (Authoritative source for 4. Results — F-06) */}
                  <div className="border border-[#E5E7EB] rounded-[6px] bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setShowAdvancedLiquidBoundary((prev) => !prev)
                      }
                      aria-expanded={showAdvancedLiquidBoundary}
                      data-testid="toggle-trial-liquid-boundary"
                      className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-left text-[11.5px] font-medium text-[#111827] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {showAdvancedLiquidBoundary ? (
                          <ChevronDown className="w-3.5 h-3.5 text-[#4B5563]" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-[#4B5563]" />
                        )}
                        <span>
                          Liquid-Boundary &amp; Analytical Sampling Execution (
                          {selectedTrial.trialLabel})
                        </span>
                      </span>
                      <span className="font-mono text-[10.5px] text-[#6B7280]">
                        {(() => {
                          const b =
                            selectedTrial.metalBalanceBasis ??
                            defaultBalanceBasis();
                          const volText =
                            b.volumeMode === 'prepared'
                              ? `Vprep ${b.preparedVolumeMl ?? '—'} mL`
                              : `Vads ${selectedTrial.solutionVolumeMl ?? '—'} mL`;
                          const initText = `Init samp ${b.initialSampleMl ?? '—'} mL`;
                          const basisText =
                            b.concentrationConvention === 'mg_metal_L'
                              ? 'mg/L'
                              : b.concentrationConvention ===
                                  'dilute_aqueous_ppm'
                                ? 'ppm (ρ≈1)'
                                : 'ppm basis unset';
                          return `${volText} · ${initText} · ${basisText} · Synced to 3. Results`;
                        })()}
                      </span>
                    </button>
                    {showAdvancedLiquidBoundary && (
                      <div className="px-3 pb-3 pt-2 border-t border-[#E5E7EB] bg-[#FAFBFC]">
                        <BalanceInputs
                          basis={
                            selectedTrial.metalBalanceBasis ??
                            defaultBalanceBasis()
                          }
                          onChange={(patch) => {
                            const currentBasis =
                              selectedTrial.metalBalanceBasis ??
                              defaultBalanceBasis();
                            onUpdateBatch(
                              updateSynthesisTrial(
                                normalizedBatch,
                                selectedTrial.id,
                                {
                                  metalBalanceBasis: {
                                    ...currentBasis,
                                    ...patch,
                                  },
                                },
                                precursors
                              )
                            );
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Associated Samples, Observations & Deviations (Multi-line textareas — F-06) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div>
                      <FieldLabel htmlFor="trial-samples">
                        Associated Sample IDs (comma separated)
                      </FieldLabel>
                      <input
                        id="trial-samples"
                        type="text"
                        value={selectedTrial.associatedSampleIds.join(', ')}
                        onChange={(e) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              {
                                associatedSampleIds: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                              precursors
                            )
                          )
                        }
                        placeholder="e.g., UPT-04, ICP-UPT04-INIT, ICP-UPT04-FIN"
                        className={`${inputBaseClass} font-mono bg-white`}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-observations">
                        Trial Execution Observations
                      </FieldLabel>
                      <textarea
                        id="trial-observations"
                        rows={2}
                        value={selectedTrial.observations}
                        onChange={(e) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { observations: e.target.value },
                              precursors
                            )
                          )
                        }
                        placeholder="Visual filtrate clarity, color change, settling behavior..."
                        className={`${inputBaseClass} h-auto min-h-[54px] py-1.5 bg-white resize-y`}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="trial-deviations">
                        Trial Deviations / Notes
                      </FieldLabel>
                      <textarea
                        id="trial-deviations"
                        rows={2}
                        value={selectedTrial.deviationNotes}
                        onChange={(e) =>
                          onUpdateBatch(
                            updateSynthesisTrial(
                              normalizedBatch,
                              selectedTrial.id,
                              { deviationNotes: e.target.value },
                              precursors
                            )
                          )
                        }
                        placeholder="Any deviation from planned contact/pH, filtration notes..."
                        className={`${inputBaseClass} h-auto min-h-[54px] py-1.5 bg-white resize-y`}
                      />
                    </div>
                  </div>

                  {/* Live Per-Component Stage Summary & Measurement Association Strip for Selected Trial */}
                  <div className="pt-2 border-t border-[#E5E7EB] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium text-[#374151]">
                        Link existing Analytical / Survey measurements to{' '}
                        <strong>{selectedTrial.trialLabel}</strong> without
                        duplicate data entry:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {metalComponents.map((comp) => (
                          <Button
                            key={comp.id}
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setAssociateShowAllAnalytes(false);
                              setAssociateModalTarget({
                                trialId: selectedTrial.id,
                                componentId: comp.id,
                              });
                            }}
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Associate M{comp.componentOrder} ({comp.elementSymbol})
                            Measurements
                          </Button>
                        ))}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setResultsTrialFilter(selectedTrial.id);
                            setActiveView('results');
                          }}
                        >
                          Open Results Matrix
                        </Button>
                      </div>
                    </div>

                    {/* Compact Live Derived Stage Summary Strip for Selected Trial */}
                    {(() => {
                      const trialComponentRows = resultMatrixRows.filter(
                        (r) => r.trialId === selectedTrial.id
                      );
                      if (trialComponentRows.length === 0) return null;
                      const formatStageBadge = (
                        s: typeof trialComponentRows[number]['initialSummary']
                      ) => {
                        if (s.status === 'ready' && s.mean !== null) {
                          return `${formatScientificNumber(s.mean, 2)}${
                            s.sd !== null
                              ? ` ± ${formatScientificNumber(s.sd, 2)}`
                              : ''
                          } ${s.unit} (n=${s.n})`;
                        }
                        return synthesisStatusLabel(s.status, s.invalidAssociationCount);
                      };
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {trialComponentRows.map((tr) => {
                            const hasBlocked =
                              tr.initialSummary.status.startsWith('incompatible') ||
                              tr.initialSummary.status === 'distinct_samples' ||
                              tr.finalSummary.status.startsWith('incompatible') ||
                              tr.finalSummary.status === 'distinct_samples' ||
                              tr.verifiedDeltaConcStatus !== 'ready' && tr.verifiedDeltaConcStatus !== 'no_measurements' && tr.verifiedDeltaConcStatus !== 'missing';
                            return (
                              <div
                                key={tr.rowKey}
                                title={tr.verifiedDeltaConcReason || undefined}
                                className={`px-2.5 py-1.5 rounded-[5px] border text-[11px] font-mono flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${
                                  hasBlocked
                                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                                    : 'bg-white border-[#E5E7EB] text-[#111827]'
                                }`}
                              >
                                <span className="font-semibold text-[#0F52BA]">
                                  M{tr.componentOrder}:{tr.elementSymbol}
                                </span>
                                <span className="text-[#374151]">
                                  Init: <strong>{formatStageBadge(tr.initialSummary)}</strong>
                                </span>
                                <span className="text-[#374151]">
                                  Final: <strong>{formatStageBadge(tr.finalSummary)}</strong>
                                </span>
                                <span className="text-[#065F46]">
                                  ΔC:{' '}
                                  <strong>
                                    {tr.verifiedDeltaConc !== null
                                      ? `${formatScientificNumber(tr.verifiedDeltaConc, 2)} ${tr.verifiedDeltaConcUnit}`
                                      : synthesisStatusLabel(tr.verifiedDeltaConcStatus)}
                                  </strong>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          </Panel>

          {/* §10 Integrated Measurement Table (Read-Only Projection Over Authoritative Analytical/Survey Records) */}
          <Panel>
            <PanelHeader
              title={`Integrated Trial Measurement Table (${filteredIntegratedMeasurementRows.filter(r => r.sourceExists !== false).length} Linked Replicates)`}
              subtitle="Direct read-only projection over authoritative Analytical Data (ICP-OES/AAS) and Survey Data records. Edit raw values in their authoritative workspace via 1-click navigation."
              actions={
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter integrated measurements by trial"
                    value={trialMeasurementFilter}
                    onChange={(e) => setTrialMeasurementFilter(e.target.value)}
                    className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827]"
                  >
                    <option value="selected">
                      Selected Trial ({selectedTrial?.trialLabel ?? 'Trial 1'})
                    </option>
                    <option value="all">
                      All Active Trials ({integratedMeasurementRows.filter(r => r.sourceExists !== false).length})
                    </option>
                  </select>
                </div>
              }
            />

            <div className="p-3 space-y-2.5">
              {filteredIntegratedMeasurementRows.length === 0 ? (
                <div className="p-4 text-center bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] text-[12px] text-[#4B5563]">
                  No analytical or survey measurements are currently associated
                  with this trial. Use{' '}
                  <strong>Associate Measurements</strong> above to link existing
                  ICP-OES / AAS or Survey records.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]">
                  <table
                    aria-label="Integrated Trial Measurements"
                    className="w-full text-left border-collapse text-[12px]"
                  >
                    <thead>
                      <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#4B5563]">
                        <th scope="col" className="py-2 px-2.5">
                          Trial
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Component
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Measurement Stage
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Sample Identifier
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Replicate
                        </th>
                        <th scope="col" className="py-2 px-2.5 text-right">
                          Effective Undiluted
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Basis / DF
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Unit
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Qualifier
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Analytical Source
                        </th>
                        <th scope="col" className="py-2 px-2.5">
                          Review Status
                        </th>
                        <th scope="col" className="py-2 px-2.5 text-right">
                          Source Link
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredIntegratedMeasurementRows.map((row) => (
                        <tr
                          key={`${row.trialId}-${row.componentId}-${row.stage}-${row.sourceMeasurementId}`}
                          className="hover:bg-[#F8F9FA]/60"
                        >
                          <td className="py-1.5 px-2.5 font-mono text-[11.5px] text-[#111827]">
                            {row.trialLabel}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[11.5px] font-semibold text-[#0F52BA]">
                            M{row.componentOrder}: {row.elementSymbol}
                          </td>
                          <td className="py-1.5 px-2.5">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded-[3px] font-mono text-[10.5px] font-medium ${
                                row.stage === 'Initial'
                                  ? 'bg-[#EFF6FF] text-[#0F52BA]'
                                  : 'bg-[#ECFDF5] text-[#065F46]'
                              }`}
                            >
                              {row.sourceStage || row.stage}
                            </span>
                          </td>
                          <td className="py-1.5 px-2.5 font-mono font-medium text-[#111827]">
                            <div>{row.sampleId || row.sourceMeasurementId || "Unresolved sample"}</div>
                            {row.associationIssue && <div className="text-[10px] text-[#991B1B]">{row.associationIssue}</div>}
                            {row.sourceAnalyte && row.sourceAnalyte !== row.elementSymbol && <div className="text-[10px]">Source analyte: {row.sourceAnalyte}</div>}
                            {row.linkedSurveySampleId &&
                              row.linkedSurveySampleId !== row.sampleId && (
                                <div className="text-[10px] text-[#6B7280]">
                                  Survey: {row.linkedSurveySampleId}
                                </div>
                              )}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[#4B5563]">
                            {row.replicateId}
                          </td>
                          <td
                            className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-[#111827]"
                            title={
                              row.recordedValue !== null
                                ? `Recorded raw: ${row.recordedValue} ${row.unit}${
                                    row.dilutionFactor !== null
                                      ? ` (DF=${row.dilutionFactor})`
                                      : ''
                                  }`
                                : undefined
                            }
                          >
                            {row.effectiveValue !== null
                              ? formatScientificNumber(row.effectiveValue, 2)
                              : row.basisAmbiguous
                                ? 'Ambiguous'
                                : formatScientificNumber(row.recordedValue, 2)}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[10.5px] text-[#4B5563] whitespace-nowrap">
                            {row.reportedValueBasis === 'as_measured_diluted'
                              ? `Diluted${row.dilutionFactor ? ` ×${row.dilutionFactor}` : ' (DF?)'}`
                              : row.reportedValueBasis ===
                                  'already_dilution_corrected'
                                ? 'Corrected'
                                : row.basisAmbiguous
                                  ? 'Unspecified (DF≠1)'
                                  : 'Unspecified'}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[11px] text-[#6B7280]">
                            {row.unit}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[11px] text-[#374151]">
                            {row.qualifier}
                          </td>
                          <td className="py-1.5 px-2.5 text-[11.5px] text-[#374151]">
                            <div>{row.analyticalSourceLabel}</div>
                            <div className="font-mono text-[10px] text-[#6B7280]">
                              {row.isExplicitlyAssociated ? 'Explicit link' : 'Auto-linked (sample-coherent)'}
                            </div>
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-[11px] text-[#4B5563]">
                            {row.reviewStatus}
                          </td>
                          <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                            {onNavigateToContext && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  if (row.sourceKind === 'analytical_session') {
                                    onNavigateToContext({
                                      module: 'analytical',
                                      analyticalSessionId:
                                        row.sourceParentId ?? undefined,
                                      analyticalTab: 'samples',
                                      highlightRecordId:
                                        row.sourceMeasurementId,
                                    });
                                  } else {
                                    onNavigateToContext({
                                      module: 'uptake-survey',
                                      surveyDatasetId:
                                        row.sourceParentId ?? undefined,
                                      surveyTab: 'data',
                                      highlightRecordId:
                                        row.sourceMeasurementId,
                                    });
                                  }
                                }}
                              >
                                <ExternalLink className="w-3 h-3" />
                                {row.sourceKind === 'analytical_session'
                                  ? 'Analytical Data'
                                  : 'Survey Data'}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Panel>
          </div>

          {benchDrawerOpen && benchDrawerContent && (
            <aside
              aria-label="Bench & Timers Drawer"
              data-testid="bench-timers-drawer"
              className="xl:sticky xl:top-3 bg-[#F8FAFC] border border-[#D1D5DB] rounded-[8px] overflow-hidden shadow-xs"
            >
              <div className="px-3 py-2 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#111827]">
                  <Timer className="w-3.5 h-3.5 text-[#0F52BA]" strokeWidth={1.75} />
                  <span>Bench &amp; Timers</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBenchDrawerOpen(false)}
                  aria-label="Close Bench & Timers drawer"
                  className="p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-[4px] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
              <div className="p-2.5 xl:max-h-[calc(100vh-140px)] xl:overflow-y-auto">
                {benchDrawerContent}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* =====================================================================
       * §11 VIEW 3 — RESULTS (Spreadsheet Component Results Matrix & Figures)
       * ===================================================================== */}
      {effectiveView === 'results' && (
        <div
          id="worksheet-panel-results"
          role="tabpanel"
          aria-labelledby="worksheet-tab-results"
          className="space-y-3.5"
        >
          <ScientificResultsTable
            experiment={{ ...experiment, batch: normalizedBatch }}
            onUpdateBatch={onUpdateBatch}
            onJumpToTrials={(trialId) => {
              setSelectedTrialId(trialId);
              setShowAdvancedLiquidBoundary(true);
              setActiveView('trials');
            }}
            onOpenPairModal={(trialId, componentId) => {
              const targetTrial = trials.find((t) => t.id === trialId);
              const compRec = targetTrial?.componentRecords.find(
                (cr) => cr.componentId === componentId
              );
              setPairInitialId(compRec?.initialMeasurementIds?.[0] ?? '');
              setPairFinalId(compRec?.finalMeasurementIds?.[0] ?? '');
              setPairParentSampleId(
                `${experiment.experimentId}-T${targetTrial?.trialNumber ?? 1}`
              );
              setPairShowAllAnalytes(false);
              setPairModalTarget({ trialId, componentId });
            }}
          />
          <Panel>
            <PanelHeader
              title="Trial & Component Results Matrix"
              subtitle="Verified Initial/Final means (Mean ± SD), ΔConc, and recorded loading results."
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Filter results by trial"
                    value={resultsTrialFilter}
                    onChange={(e) => setResultsTrialFilter(e.target.value)}
                    className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">
                      All Active Trials ({activeTrials.length})
                    </option>
                    {activeTrials.map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.trialNumber} — {t.trialLabel}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter results by component"
                    value={resultsComponentFilter}
                    onChange={(e) => setResultsComponentFilter(e.target.value)}
                    className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">
                      All Active Components ({metalComponents.length})
                    </option>
                    {metalComponents.map((c) => (
                      <option key={c.id} value={c.id}>
                        M{c.componentOrder}: {c.elementSymbol}
                      </option>
                    ))}
                  </select>

                  <div
                    role="group"
                    aria-label="Results column density preset"
                    className="inline-flex rounded-[5px] border border-[#D1D5DB] bg-[#F8F9FA] p-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setResultsColumnPreset('compact')}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                        resultsColumnPreset === 'compact'
                          ? 'bg-white text-[#0F52BA] shadow-xs'
                          : 'text-[#4B5563]'
                      }`}
                    >
                      Compact
                    </button>
                    <button
                      type="button"
                      onClick={() => setResultsColumnPreset('full')}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                        resultsColumnPreset === 'full'
                          ? 'bg-white text-[#0F52BA] shadow-xs'
                          : 'text-[#4B5563]'
                      }`}
                    >
                      Full
                    </button>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => resultsGrid.copySelection()}
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => resultsGrid.triggerToolbarPaste()}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!resultsGrid.canUndo}
                    onClick={() => resultsGrid.triggerUndo()}
                    title={
                      resultsGrid.undoLabel
                        ? `Undo ${resultsGrid.undoLabel} (Ctrl+Z)`
                        : 'Undo (Ctrl+Z)'
                    }
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!resultsGrid.canRedo}
                    onClick={() => resultsGrid.triggerRedo()}
                    title={
                      resultsGrid.redoLabel
                        ? `Redo ${resultsGrid.redoLabel} (Ctrl+Y)`
                        : 'Redo (Ctrl+Y)'
                    }
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              }
            />

            <div className="p-3 space-y-3">
              {resultsGrid.feedback && (
                <div
                  role="status"
                  className="px-3 py-1.5 rounded-[5px] border bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA] text-[11.5px] flex items-center justify-between gap-2"
                >
                  <span>{resultsGrid.feedback.message}</span>
                  <button
                    type="button"
                    onClick={() => resultsGrid.dismissFeedback()}
                    className="text-[11px] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Compact Epistemic Legend & Basis Disclosure Strip (§3) */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4B5563] px-2.5 py-1.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] inline-block" />
                    <strong className="text-[#1E3A8A]">Derived Summary</strong>{' '}
                    (read-only Mean ± SD, n, Verified ΔConc)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-white border border-[#D1D5DB] inline-block" />
                    <strong className="text-[#111827]">Recorded Result</strong>{' '}
                    (editable researcher / externally supplied values)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setShowResultsMeasurementDrilldown((prev) => !prev)
                  }
                  aria-expanded={showResultsMeasurementDrilldown}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F52BA] hover:underline cursor-pointer"
                >
                  {showResultsMeasurementDrilldown ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  Linked Measurements (
                  {
                    integratedMeasurementRows.filter(
                      (m) =>
                        m.sourceExists !== false &&
                        (resultsTrialFilter === 'all' ||
                          m.trialId === resultsTrialFilter) &&
                        (resultsComponentFilter === 'all' ||
                          m.componentId === resultsComponentFilter)
                    ).length
                  }
                  )
                </button>
              </div>

              {(() => {
                const activeAssumptionNotes = Array.from(
                  new Set(
                    resultMatrixRows
                      .flatMap((r) => [
                        r.initialSummary.status !== 'ready' ? r.initialSummary.note : null,
                        r.finalSummary.status !== 'ready' ? r.finalSummary.note : null,
                        r.initialSummary.assumptionNote
                          ? `Initial: ${r.initialSummary.assumptionNote}`
                          : null,
                        r.finalSummary.assumptionNote
                          ? `Final: ${r.finalSummary.assumptionNote}`
                          : null,
                        r.verifiedDeltaConcAssumptionNote
                          ? `ΔConc: ${r.verifiedDeltaConcAssumptionNote}`
                          : null,
                      ])
                      .filter((s): s is string => Boolean(s))
                  )
                );
                if (activeAssumptionNotes.length === 0) return null;
                return (
                  <div className="px-2.5 py-1.5 text-[11px] text-[#374151] bg-[#FFFBEB] border border-[#FDE68A] rounded-[5px]">
                    <strong className="text-[#92400E]">
                      Explicit Basis / Unit Conversion Note:
                    </strong>{' '}
                    {activeAssumptionNotes.join(' · ')}
                  </div>
                );
              })()}

              <div
                ref={resultsGridRef}
                onKeyDown={resultsGrid.handleGridKeyDown}
                onCopy={resultsGrid.handleGridCopy}
                onPaste={resultsGrid.handleGridPaste}
                className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]"
              >
                <table
                  aria-label="Trial and Component Results Matrix"
                  className="w-full text-left border-collapse text-[12px]"
                >
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#4B5563]">
                      {resultsColumns.map((col) => {
                        const isDerivedCol =
                          col.colId === 'initialSummary' ||
                          col.colId === 'finalSummary' ||
                          col.colId === 'verifiedDeltaConc';
                        return (
                          <th
                            key={col.colId}
                            scope="col"
                            className={`py-2 px-2.5 ${
                              isDerivedCol ? 'bg-[#EFF6FF]/60 text-[#1E3A8A]' : ''
                            } ${
                              col.kind === 'number' ||
                              isDerivedCol ||
                              col.colId === 'plannedMetalLoadingWtPct' ||
                              col.colId === 'plannedSurfaceDensityUmolM2'
                                ? 'text-right'
                                : 'text-left'
                            }`}
                          >
                            {col.label}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {resultMatrixRows.map((row, rowIndex) => {
                      const isHighlightedRow =
                        Boolean(highlightRecordId) &&
                        (highlightRecordId === row.id ||
                          highlightRecordId === row.trialId ||
                          highlightRecordId === row.componentId);
                      return (
                        <tr
                          key={row.id}
                          className={
                            isHighlightedRow
                              ? 'bg-[#EFF6FF]/50'
                              : 'hover:bg-[#F8F9FA]/60'
                          }
                        >
                          {resultsColumns.map((col, colIndex) => {
                            const isActive =
                              resultsGrid.activeCell?.rowId === row.id &&
                              resultsGrid.activeCell?.colId === col.colId;
                            const isEditing =
                              resultsGrid.editingCell?.rowId === row.id &&
                              resultsGrid.editingCell?.colId === col.colId;
                            const isSelected = isCellInNormalizedSelection(
                              rowIndex,
                              colIndex,
                              resultsGrid.normalizedSelection
                            );
                            const isReadOnly = !col.editable;
                            const isDerivedCol =
                              col.colId === 'initialSummary' ||
                              col.colId === 'finalSummary' ||
                              col.colId === 'verifiedDeltaConc';

                            return (
                              <SpreadsheetCell
                                key={col.colId}
                                rowId={row.id}
                                colId={col.colId}
                                ariaLabel={`${row.trialLabel} ${row.elementSymbol} ${col.label}`}
                                isActive={isActive}
                                isSelected={isSelected}
                                isEditing={isEditing}
                                isReadOnly={isReadOnly}
                                align={
                                  col.kind === 'number' ||
                                  isDerivedCol ||
                                  col.colId === 'plannedMetalLoadingWtPct' ||
                                  col.colId === 'plannedSurfaceDensityUmolM2'
                                    ? 'right'
                                    : 'left'
                                }
                                mono={col.colId !== 'trialLabel'}
                                editDraft={resultsGrid.editDraft}
                                editError={resultsGrid.editError}
                                editInputMode="decimal"
                                onEditDraftChange={resultsGrid.setEditDraft}
                                onCommitEdit={() =>
                                  resultsGrid.commitEdit('stay')
                                }
                                onMouseDown={resultsGrid.startPointerSelection}
                                onMouseEnter={resultsGrid.extendPointerSelection}
                                onDoubleClick={(coord) =>
                                  resultsGrid.beginEdit(coord)
                                }
                                className={
                                  isDerivedCol
                                    ? 'bg-[#F8FAFC] text-[#1E3A8A] whitespace-nowrap'
                                    : isReadOnly
                                      ? 'bg-[#F8FAFC] text-[#374151] whitespace-nowrap'
                                      : 'bg-white text-[#111827] font-medium whitespace-nowrap'
                                }
                              >
                                {col.colId === 'verifiedDeltaConc' &&
                                row.verifiedDeltaConcStatus ===
                                  'distinct_samples' ? (
                                  <div className="flex flex-col items-end gap-1">
                                    <span
                                      title={
                                        row.verifiedDeltaConcReason || undefined
                                      }
                                      className="text-[#991B1B] text-[11px]"
                                    >
                                      {(
                                        col.getDisplayValue ?? col.getEditValue
                                      )(row)}
                                    </span>
                                    <button
                                      type="button"
                                      data-testid={`matrix-pair-ci-cf-${row.trialId}-${row.componentId}`}
                                      onClick={() => {
                                        const targetTrial = trials.find(
                                          (t) => t.id === row.trialId
                                        );
                                        const compRec =
                                          targetTrial?.componentRecords.find(
                                            (cr) =>
                                              cr.componentId === row.componentId
                                          );
                                        setPairInitialId(
                                          compRec?.initialMeasurementIds?.[0] ??
                                            ''
                                        );
                                        setPairFinalId(
                                          compRec?.finalMeasurementIds?.[0] ??
                                            ''
                                        );
                                        setPairParentSampleId(
                                          `${experiment.experimentId}-T${targetTrial?.trialNumber ?? 1}`
                                        );
                                        setPairShowAllAnalytes(false);
                                        setPairModalTarget({
                                          trialId: row.trialId,
                                          componentId: row.componentId,
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#0F52BA] hover:bg-[#DBEAFE] text-[10.5px] font-medium cursor-pointer"
                                    >
                                      Pair C_i / C_f →
                                    </button>
                                  </div>
                                ) : (
                                  <span
                                    title={
                                      col.colId === 'verifiedDeltaConc' &&
                                      row.verifiedDeltaConc !== null
                                        ? `Exact: ${String(row.verifiedDeltaConc)} ${row.verifiedDeltaConcUnit}`
                                        : col.colId === 'initialSummary' &&
                                            row.initialSummary.mean !== null
                                          ? `Exact mean: ${String(row.initialSummary.mean)} ${row.initialSummary.unit}`
                                          : col.colId === 'finalSummary' &&
                                              row.finalSummary.mean !== null
                                            ? `Exact mean: ${String(row.finalSummary.mean)} ${row.finalSummary.unit}`
                                            : undefined
                                    }
                                  >
                                    {(col.getDisplayValue ?? col.getEditValue)(
                                      row
                                    )}
                                  </span>
                                )}
                              </SpreadsheetCell>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Collapsible Trial-Specific Measurement Drilldown inside 4. Results (§3) */}
              {showResultsMeasurementDrilldown && (
                <div className="border border-[#E5E7EB] rounded-[6px] overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between text-[11.5px]">
                    <span className="font-semibold text-[#111827]">
                      Authoritative Linked Measurements (Projected from Analytical &amp; Survey Workspaces)
                    </span>
                    <span className="text-[#6B7280] font-mono text-[10.5px]">
                      Read-only projection — edit in source workspace
                    </span>
                  </div>
                  {(() => {
                    const drillRows = integratedMeasurementRows.filter(
                      (m) =>
                        (resultsTrialFilter === 'all' ||
                          m.trialId === resultsTrialFilter) &&
                        (resultsComponentFilter === 'all' ||
                          m.componentId === resultsComponentFilter)
                    );
                    if (drillRows.length === 0) {
                      return (
                        <div className="p-3 text-[11.5px] text-[#6B7280]">
                          No linked Analytical or Survey measurements for the selected trial/component filter.
                        </div>
                      );
                    }
                    return (
                      <div className="overflow-x-auto">
                        <table
                          aria-label="Results Linked Measurements Drilldown"
                          className="w-full text-left border-collapse text-[11.5px]"
                        >
                          <thead>
                            <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[10.5px] font-semibold text-[#4B5563]">
                              <th scope="col" className="py-1.5 px-2">Trial</th>
                              <th scope="col" className="py-1.5 px-2">Component</th>
                              <th scope="col" className="py-1.5 px-2">Stage</th>
                              <th scope="col" className="py-1.5 px-2">Sample / Rep</th>
                              <th scope="col" className="py-1.5 px-2 text-right">Recorded</th>
                              <th scope="col" className="py-1.5 px-2 text-right">Effective (Undiluted)</th>
                              <th scope="col" className="py-1.5 px-2">Basis / DF</th>
                              <th scope="col" className="py-1.5 px-2">Qualifier</th>
                              <th scope="col" className="py-1.5 px-2">Source</th>
                              <th scope="col" className="py-1.5 px-2 text-right">Open</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB]">
                            {drillRows.map((m) => (
                              <tr key={m.rowKey} className="hover:bg-[#F8F9FA]">
                                <td className="py-1.5 px-2 font-mono">{m.trialLabel}</td>
                                <td className="py-1.5 px-2 font-mono font-semibold text-[#0F52BA]">
                                  M{m.componentOrder}: {m.elementSymbol}
                                </td>
                                <td className="py-1.5 px-2 font-mono">{m.stage}</td>
                                <td className="py-1.5 px-2 font-mono">
                                  {m.sampleId} ({m.replicateId})
                                </td>
                                <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                                  {m.recordedValue !== null
                                    ? `${formatScientificNumber(m.recordedValue, 3)} ${m.unit}`
                                    : m.originalValueToken || '—'}
                                </td>
                                <td className="py-1.5 px-2 text-right font-mono tabular-nums font-semibold">
                                  {m.effectiveValue !== null
                                    ? `${formatScientificNumber(m.effectiveValue, 3)} ${m.unit}`
                                    : m.basisAmbiguous
                                      ? 'Ambiguous basis'
                                      : '—'}
                                </td>
                                <td className="py-1.5 px-2 font-mono text-[10.5px] text-[#4B5563]">
                                  {m.reportedValueBasis === 'as_measured_diluted'
                                    ? `Diluted (×${m.dilutionFactor ?? '?'})`
                                    : m.reportedValueBasis ===
                                        'already_dilution_corrected'
                                      ? 'Corrected'
                                      : 'Unspecified'}
                                </td>
                                <td className="py-1.5 px-2 font-mono text-[10.5px]">
                                  {m.qualifier}
                                </td>
                                <td className="py-1.5 px-2 text-[#4B5563]">
                                  {m.analyticalSourceLabel}
                                </td>
                                <td className="py-1.5 px-2 text-right whitespace-nowrap">
                                  {onNavigateToContext && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (
                                          m.sourceKind === 'analytical_session'
                                        ) {
                                          onNavigateToContext({
                                            module: 'analytical',
                                            analyticalSessionId:
                                              m.sourceParentId ?? undefined,
                                            analyticalTab: 'samples',
                                            highlightRecordId:
                                              m.sourceMeasurementId,
                                            returnContext: {
                                              module: 'batch-synthesis',
                                              label: 'Back to Results',
                                              synthesisView: 'results',
                                              synthesisTrialId:
                                                resultsTrialFilter !== 'all'
                                                  ? resultsTrialFilter
                                                  : null,
                                              synthesisComponentId:
                                                resultsComponentFilter !== 'all'
                                                  ? resultsComponentFilter
                                                  : null,
                                            },
                                          });
                                        } else {
                                          onNavigateToContext({
                                            module: 'uptake-survey',
                                            surveyDatasetId:
                                              m.sourceParentId ?? undefined,
                                            surveyTab: 'data',
                                            highlightRecordId:
                                              m.sourceMeasurementId,
                                          });
                                        }
                                      }}
                                      className="text-[#0F52BA] hover:underline font-medium cursor-pointer"
                                    >
                                      Source
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Associated Scientific Figures & Observations Strip (§11) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2">
                <div className="p-3 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#111827]">
                      Associated Scientific Figures (
                      {experiment.surveyDatasets.length +
                        experiment.analyticalSessions.length}
                      )
                    </span>
                    {onNavigateToContext && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onNavigateToContext({
                              module: 'uptake-survey',
                              surveyTab: 'figures',
                            })
                          }
                        >
                          <ExternalLink className="w-3 h-3" />
                          Survey Figures
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            onNavigateToContext({
                              module: 'analytical',
                              analyticalTab: 'figures',
                              returnContext: {
                                module: 'batch-synthesis',
                                label: 'Back to Results',
                                synthesisView: 'results',
                                synthesisTrialId:
                                  resultsTrialFilter !== 'all'
                                    ? resultsTrialFilter
                                    : null,
                                synthesisComponentId:
                                  resultsComponentFilter !== 'all'
                                    ? resultsComponentFilter
                                    : null,
                              },
                            })
                          }
                        >
                          <ExternalLink className="w-3 h-3" />
                          Analytical Figures
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 text-[11.5px] text-[#374151]">
                    {experiment.surveyDatasets.map((ds) => (
                      <div
                        key={ds.id}
                        className="flex items-center justify-between gap-2 py-1 border-b border-[#E5E7EB] last:border-b-0"
                      >
                        <span className="truncate">
                          <strong className="font-mono text-[#0F52BA]">
                            {ds.datasetId}
                          </strong>{' '}
                          — {ds.figureConfig.title || ds.title}
                        </span>
                        <span className="font-mono text-[10.5px] text-[#6B7280] shrink-0">
                          {ds.measurements.length} pts
                        </span>
                      </div>
                    ))}
                    {experiment.analyticalSessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="flex items-center justify-between gap-2 py-1 border-b border-[#E5E7EB] last:border-b-0"
                      >
                        <span className="truncate">
                          <strong className="font-mono text-[#0F52BA]">
                            {sess.sessionId}
                          </strong>{' '}
                          — {sess.figureConfig.title || sess.title}
                        </span>
                        <span className="font-mono text-[10.5px] text-[#6B7280] shrink-0">
                          {sess.sampleMeasurements.length} samples
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Synthesis & Results Observations */}
                <div className="p-3 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-2">
                  <div className="text-[12px] font-semibold text-[#111827]">
                    Synthesis &amp; Results Observations (
                    {synthesisObservations.length})
                  </div>
                  <form onSubmit={handleAddObs} className="flex gap-2">
                    <input
                      type="text"
                      aria-label="New synthesis observation"
                      value={obsDraft}
                      onChange={(e) => setObsDraft(e.target.value)}
                      placeholder="Record synthesis or post-treatment observation..."
                      className={`${inputBaseClass} bg-white flex-1`}
                    />
                    <Button type="submit" size="sm" variant="secondary">
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </Button>
                  </form>
                  {synthesisObservations.length > 0 && (
                    <ul className="space-y-1 max-h-28 overflow-y-auto text-[11.5px]">
                      {synthesisObservations.map((obs) => (
                        <li
                          key={obs.id}
                          className="flex items-start justify-between gap-2 py-1 px-2 bg-white border border-[#E5E7EB] rounded-[4px]"
                        >
                          <span className="text-[#111827]">{obs.text}</span>
                          <button
                            type="button"
                            onClick={() => onDeleteObservation(obs.id)}
                            aria-label="Delete observation"
                            className="text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </Panel>

          <PastePreviewModal
            preview={resultsGrid.pendingPaste}
            canAppendRows={false}
            onConfirm={resultsGrid.confirmPendingPaste}
            onCancel={resultsGrid.cancelPendingPaste}
          />
          <ManualPasteDialog
            open={resultsGrid.manualPasteOpen}
            onSubmit={resultsGrid.handlePasteText}
            onClose={resultsGrid.closeManualPaste}
          />
        </div>
      )}

      {/* =====================================================================
       * MODAL: ASSOCIATE EXISTING ANALYTICAL & SURVEY MEASUREMENTS WITH TRIAL
       * ===================================================================== */}
      {associateModalTarget && associatingTrial && associatingComp && (
        <Modal
          open={Boolean(associateModalTarget)}
          onClose={() => setAssociateModalTarget(null)}
          title={`Associate Existing Measurements — ${associatingTrial.trialLabel} · M${associatingComp.componentOrder} (${associatingComp.elementSymbol})`}
          description="Select authoritative ICP-OES / AAS sample measurements or Survey Data rows to associate with this trial and metal component."
          maxWidthClass="max-w-2xl"
        >
          <div className="space-y-3 text-[12px]">
            {/* Analytical Sessions Sample Measurements */}
            {(() => {
              const allCandidates = experiment.analyticalSessions.flatMap(
                (sess) =>
                  sess.sampleMeasurements
                    .filter(
                      (m) => m.stage === 'Initial' || m.stage === 'Final'
                    )
                    .map((m) => {
                      const analyteRaw = (
                        m.analyte ||
                        sess.analytes[0]?.symbol ||
                        ''
                      ).trim();
                      const firstToken = analyteRaw
                        .toLowerCase()
                        .split(/[\s(/-]+/)[0];
                      const matchesComponent =
                        firstToken ===
                        associatingComp.elementSymbol.trim().toLowerCase();
                      const basis = m.reportedValueBasis ?? 'unspecified';
                      const df = m.dilutionFactor;
                      const effectiveConc =
                        m.reportedConc !== null && Number.isFinite(m.reportedConc)
                          ? basis === 'as_measured_diluted' &&
                            df !== null &&
                            Number.isFinite(df) &&
                            df > 0
                            ? m.reportedConc * df
                            : basis === 'already_dilution_corrected' ||
                                (basis === 'unspecified' &&
                                  (df === null || df === 1))
                              ? m.reportedConc
                              : null
                          : null;
                      return { sess, m, analyteRaw, matchesComponent, basis, df, effectiveConc };
                    })
              );

              const visibleCandidates = associateShowAllAnalytes
                ? allCandidates
                : allCandidates.filter((c) => c.matchesComponent);
              const hiddenOtherCount =
                allCandidates.length -
                allCandidates.filter((c) => c.matchesComponent).length;

              const trialSampleSet = new Set(
                (associatingTrial.associatedSampleIds ?? [])
                  .map((s) => s.trim().toLowerCase())
                  .filter(Boolean)
              );
              const matchingBySampleIds = allCandidates.filter(
                (c) =>
                  c.matchesComponent &&
                  (trialSampleSet.has(c.m.sampleId.trim().toLowerCase()) ||
                    (c.m.linkedSurveySampleId?.trim() &&
                      trialSampleSet.has(
                        c.m.linkedSurveySampleId.trim().toLowerCase()
                      )))
              );

              return (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-[#111827]">
                      Analytical Session Sample Measurements (
                      {visibleCandidates.length})
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {matchingBySampleIds.length > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const initIds = Array.from(
                              new Set([
                                ...(associatingTrialCompRec?.initialMeasurementIds ??
                                  []),
                                ...matchingBySampleIds
                                  .filter((c) => c.m.stage === 'Initial')
                                  .map((c) => c.m.id),
                              ])
                            );
                            const finIds = Array.from(
                              new Set([
                                ...(associatingTrialCompRec?.finalMeasurementIds ??
                                  []),
                                ...matchingBySampleIds
                                  .filter((c) => c.m.stage === 'Final')
                                  .map((c) => c.m.id),
                              ])
                            );
                            onUpdateBatch(
                              updateSynthesisTrialComponent(
                                normalizedBatch,
                                associatingTrial.id,
                                associatingComp.id,
                                {
                                  initialMeasurementIds: initIds,
                                  finalMeasurementIds: finIds,
                                },
                                precursors
                              )
                            );
                          }}
                        >
                          Match Trial Sample IDs ({matchingBySampleIds.length})
                        </Button>
                      )}
                      {(() => {
                        const linkedInitIds =
                          associatingTrialCompRec?.initialMeasurementIds ?? [];
                        const linkedFinIds =
                          associatingTrialCompRec?.finalMeasurementIds ?? [];
                        const candidateInits =
                          linkedInitIds.length > 0
                            ? visibleCandidates.filter((c) =>
                                linkedInitIds.includes(c.m.id)
                              )
                            : visibleCandidates.filter(
                                (c) => c.m.stage === 'Initial'
                              );
                        const candidateFins =
                          linkedFinIds.length > 0
                            ? visibleCandidates.filter((c) =>
                                linkedFinIds.includes(c.m.id)
                              )
                            : visibleCandidates.filter(
                                (c) => c.m.stage === 'Final'
                              );
                        if (
                          !onUpdateAnalyticalSamples ||
                          candidateInits.length === 0 ||
                          candidateFins.length === 0
                        ) {
                          return null;
                        }
                        const sharedParentId =
                          associatingTrial.associatedSampleIds[0]?.trim() ||
                          `${experiment.experimentId}-T${associatingTrial.trialNumber}`;
                        const toPairInit =
                          linkedInitIds.length > 0
                            ? candidateInits
                            : candidateInits.slice(0, 1);
                        const toPairFin =
                          linkedFinIds.length > 0
                            ? candidateFins
                            : candidateFins.slice(0, 1);
                        return (
                          <Button
                            size="sm"
                            variant="primary"
                            data-testid="assoc-modal-pair-init-final"
                            onClick={() => {
                              const patches: Array<{
                                rowId: string;
                                patch: Partial<InstrumentMeasurement>;
                              }> = [...toPairInit, ...toPairFin].map((c) => ({
                                rowId: c.m.id,
                                patch: { linkedSurveySampleId: sharedParentId },
                              }));
                              onUpdateAnalyticalSamples(patches);
                              const nextInitIds = Array.from(
                                new Set([
                                  ...linkedInitIds,
                                  ...toPairInit.map((c) => c.m.id),
                                ])
                              );
                              const nextFinIds = Array.from(
                                new Set([
                                  ...linkedFinIds,
                                  ...toPairFin.map((c) => c.m.id),
                                ])
                              );
                              let updatedBatch = updateSynthesisTrialComponent(
                                normalizedBatch,
                                associatingTrial.id,
                                associatingComp.id,
                                {
                                  initialMeasurementIds: nextInitIds,
                                  finalMeasurementIds: nextFinIds,
                                },
                                precursors
                              );
                              if (
                                !associatingTrial.associatedSampleIds.includes(
                                  sharedParentId
                                )
                              ) {
                                updatedBatch = updateSynthesisTrial(
                                  updatedBatch,
                                  associatingTrial.id,
                                  {
                                    associatedSampleIds: [
                                      ...associatingTrial.associatedSampleIds,
                                      sharedParentId,
                                    ],
                                  },
                                  precursors
                                );
                              }
                              onUpdateBatch(updatedBatch);
                            }}
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Pair Initial + Final for {associatingTrial.trialLabel}
                          </Button>
                        );
                      })()}
                      {hiddenOtherCount > 0 && (
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#4B5563] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={associateShowAllAnalytes}
                            onChange={(e) =>
                              setAssociateShowAllAnalytes(e.target.checked)
                            }
                            className="accent-[#0F52BA]"
                          />
                          Show All Analytes (+{hiddenOtherCount})
                        </label>
                      )}
                    </div>
                  </div>

                  {visibleCandidates.length === 0 ? (
                    <div className="p-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] text-center space-y-2">
                      <p className="text-[11.5px] text-[#4B5563]">
                        No Initial/Final analytical measurements match{' '}
                        <strong>{associatingComp.elementSymbol}</strong> yet.
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        {hiddenOtherCount > 0 && !associateShowAllAnalytes && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setAssociateShowAllAnalytes(true)}
                          >
                            Show Other Analytes ({hiddenOtherCount})
                          </Button>
                        )}
                        {onNavigateToContext && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setAssociateModalTarget(null);
                              onNavigateToContext({
                                module: 'analytical',
                                analyticalTab: 'samples',
                              });
                            }}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open Analytical Data
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto border border-[#E5E7EB] rounded-[6px] divide-y divide-[#E5E7EB]">
                      {visibleCandidates.map(
                        ({ sess, m, analyteRaw, basis, df, effectiveConc }) => {
                          const isInitLinked =
                            associatingTrialCompRec?.initialMeasurementIds.includes(
                              m.id
                            ) ?? false;
                          const isFinLinked =
                            associatingTrialCompRec?.finalMeasurementIds.includes(
                              m.id
                            ) ?? false;
                          const associationIssue = validateTrialMeasurementAssociation(experiment, associatingTrial, associatingComp, sess, m,
                            isInitLinked ? 'Initial' : isFinLinked ? 'Final' : m.stage === 'Initial' ? 'Initial' : 'Final');
                          const isChecked = isInitLinked || isFinLinked;

                          return (
                            <label
                              key={m.id}
                              className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-[#F8F9FA] cursor-pointer"
                            >
                              <span className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={Boolean(associationIssue) && !isChecked}
                                  title={associationIssue || undefined}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    const currentInit =
                                      associatingTrialCompRec?.initialMeasurementIds ??
                                      [];
                                    const currentFin =
                                      associatingTrialCompRec?.finalMeasurementIds ??
                                      [];
                                    const nextPatch: Partial<SynthesisTrialComponentRecord> =
                                      !checked ? {
                                        initialMeasurementIds: currentInit.filter(id => id !== m.id),
                                        finalMeasurementIds: currentFin.filter(id => id !== m.id),
                                      } : m.stage === 'Initial'
                                        ? {
                                            initialMeasurementIds: checked
                                              ? [...currentInit, m.id]
                                              : currentInit.filter(
                                                  (id) => id !== m.id
                                                ),
                                          }
                                        : {
                                            finalMeasurementIds: checked
                                              ? [...currentFin, m.id]
                                              : currentFin.filter(
                                                  (id) => id !== m.id
                                                ),
                                          };
                                    onUpdateBatch(
                                      updateSynthesisTrialComponent(
                                        normalizedBatch,
                                        associatingTrial.id,
                                        associatingComp.id,
                                        nextPatch,
                                        precursors
                                      )
                                    );
                                  }}
                                />
                                <span className="font-mono font-semibold text-[#111827]">
                                  {m.sampleId} ({m.replicateId})
                                </span>
                                <span
                                  className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${
                                    m.stage === 'Initial'
                                      ? 'bg-[#EFF6FF] text-[#0F52BA]'
                                      : 'bg-[#ECFDF5] text-[#065F46]'
                                  }`}
                                >
                                  {m.stage}
                                </span>
                                {m.linkedSurveySampleId && (
                                  <span className="px-1.5 py-0.2 rounded bg-[#F3F4F6] text-[#374151] font-mono text-[10px]">
                                    {m.linkedSurveySampleId}
                                  </span>
                                )}
                                <span className="text-[#6B7280] font-mono text-[10.5px]">
                                  {analyteRaw} · {sess.sessionId} ({sess.technique})
                                  {associationIssue && <span className="block text-[#991B1B]">{associationIssue}</span>}
                                </span>
                              </span>
                              <span className="text-right font-mono shrink-0">
                                <div className="font-semibold text-[#111827]">
                                  {effectiveConc !== null
                                    ? `${formatScientificNumber(effectiveConc, 2)} ${m.concUnit}`
                                    : `${formatScientificNumber(m.reportedConc, 2)} ${m.concUnit}`}
                                </div>
                                <div className="text-[10px] text-[#6B7280]">
                                  {basis === 'as_measured_diluted'
                                    ? `Diluted ×${df ?? '?'}`
                                    : basis === 'already_dilution_corrected'
                                      ? 'Corrected'
                                      : 'Unspecified'}
                                </div>
                              </span>
                            </label>
                          );
                        }
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Survey Dataset Measurement Association */}
            <div className="space-y-1.5">
              <FieldLabel htmlFor="assoc-survey-row">
                Linked Survey Data Row (optional fallback / cross-reference)
              </FieldLabel>
              <select
                id="assoc-survey-row"
                value={associatingTrialCompRec?.linkedSurveyMeasurementId ?? ''}
                onChange={(e) =>
                  onUpdateBatch(
                    updateSynthesisTrialComponent(
                      normalizedBatch,
                      associatingTrial.id,
                      associatingComp.id,
                      {
                        linkedSurveyMeasurementId: e.target.value || null,
                      },
                      precursors
                    )
                  )
                }
                className={inputBaseClass}
              >
                <option value="">— No Survey Row Linked —</option>
                {experiment.surveyDatasets.flatMap((ds) =>
                  ds.measurements.map((sm) => (
                    <option key={sm.id} value={sm.id}>
                      {ds.datasetId} · {sm.sampleId} ({sm.replicateId}) — Init{' '}
                      {formatScientificNumber(sm.initialConcPpm, 1)} ppm / Final{' '}
                      {formatScientificNumber(sm.finalConcPpm, 1)} ppm
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => setAssociateModalTarget(null)}
              >
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Pre-Filtered 2-Click Initial + Final Parent-Sample Pairing Modal (F-01) */}
      {pairModalTarget &&
        (() => {
          const pTrial = trials.find((t) => t.id === pairModalTarget.trialId);
          const pComp = metalComponents.find(
            (c) => c.id === pairModalTarget.componentId
          );
          if (!pTrial || !pComp) return null;
          const pCompRec = pTrial.componentRecords.find(
            (cr) => cr.componentId === pComp.id
          );
          const allInst = (experiment.analyticalSessions ?? []).flatMap(
            (sess) =>
              (sess.sampleMeasurements ?? []).map((m) => {
                const analyteRaw = (
                  m.analyte ||
                  sess.analytes.find((a) => a.id === m.analyteId)?.symbol ||
                  sess.analytes[0]?.symbol ||
                  ''
                ).trim();
                const firstToken = analyteRaw
                  .toLowerCase()
                  .split(/[\s(/-]+/)[0];
                const matchesComp =
                  firstToken === pComp.elementSymbol.trim().toLowerCase();
                return { sess, m, analyteRaw, matchesComp };
              })
          );
          const initOptions = allInst.filter(
            (x) =>
              x.m.stage === 'Initial' && (pairShowAllAnalytes || x.matchesComp)
          );
          const finOptions = allInst.filter(
            (x) =>
              x.m.stage === 'Final' && (pairShowAllAnalytes || x.matchesComp)
          );
          const effectiveInitId = pairInitialId || initOptions[0]?.m.id || '';
          const effectiveFinId = pairFinalId || finOptions[0]?.m.id || '';
          const canConfirm = Boolean(
            onUpdateAnalyticalSamples &&
              effectiveInitId &&
              effectiveFinId &&
              pairParentSampleId.trim()
          );

          return (
            <Modal
              open
              onClose={() => setPairModalTarget(null)}
              title={`Pair Initial (C_i) & Final (C_f) — ${pTrial.trialLabel} · M${pComp.componentOrder} (${pComp.elementSymbol})`}
              maxWidthClass="max-w-xl"
            >
              <div className="space-y-3 text-[12px]">
                <p className="text-[#4B5563]">
                  Assign a shared <strong>Parent / Batch Sample ID</strong> to an
                  Initial and Final analytical measurement so solution-depletion
                  mass balance establishes a verified paired parent sample
                  context without weakening validation.
                </p>

                <div>
                  <FieldLabel htmlFor="pair-parent-id">
                    Shared Parent / Batch Sample ID
                  </FieldLabel>
                  <input
                    id="pair-parent-id"
                    type="text"
                    value={pairParentSampleId}
                    onChange={(e) => setPairParentSampleId(e.target.value)}
                    placeholder={`e.g., ${experiment.experimentId}-T${pTrial.trialNumber}`}
                    className={`${inputBaseClass} font-mono`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <FieldLabel htmlFor="pair-initial-select">
                      Initial Measurement (C_i)
                    </FieldLabel>
                    <select
                      id="pair-initial-select"
                      value={effectiveInitId}
                      onChange={(e) => setPairInitialId(e.target.value)}
                      className={inputBaseClass}
                    >
                      <option value="">— Select Initial sample —</option>
                      {initOptions.map(({ sess, m, analyteRaw }) => (
                        <option key={m.id} value={m.id}>
                          {m.sampleId} ({m.replicateId}) · {analyteRaw} ·{' '}
                          {m.reportedConc !== null ? m.reportedConc : '—'}{' '}
                          {m.concUnit} [{sess.sessionId}]
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="pair-final-select">
                      Final Measurement (C_f)
                    </FieldLabel>
                    <select
                      id="pair-final-select"
                      value={effectiveFinId}
                      onChange={(e) => setPairFinalId(e.target.value)}
                      className={inputBaseClass}
                    >
                      <option value="">— Select Final sample —</option>
                      {finOptions.map(({ sess, m, analyteRaw }) => (
                        <option key={m.id} value={m.id}>
                          {m.sampleId} ({m.replicateId}) · {analyteRaw} ·{' '}
                          {m.reportedConc !== null ? m.reportedConc : '—'}{' '}
                          {m.concUnit} [{sess.sessionId}]
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#4B5563] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pairShowAllAnalytes}
                    onChange={(e) => setPairShowAllAnalytes(e.target.checked)}
                    className="accent-[#0F52BA]"
                  />
                  Show measurements from all analytes
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]">
                  {onNavigateToContext ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      data-testid="pair-modal-open-analytical"
                      onClick={() => {
                        const suggestedFilter =
                          pairParentSampleId.trim() ||
                          pTrial.associatedSampleIds[0] ||
                          pComp.elementSymbol;
                        setPairModalTarget(null);
                        onNavigateToContext({
                          module: 'analytical',
                          analyticalTab: 'samples',
                          analyticalFilter: suggestedFilter,
                          returnContext: {
                            module: 'batch-synthesis',
                            label: 'Back to Results',
                            synthesisView: 'results',
                            synthesisTrialId: pTrial.id,
                            synthesisComponentId: pComp.id,
                            analyticalFilter: suggestedFilter,
                          },
                        });
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Filter in Analytical →
                    </Button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setPairModalTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!canConfirm}
                    data-testid="confirm-pair-ci-cf"
                    onClick={() => {
                      if (!canConfirm || !onUpdateAnalyticalSamples) return;
                      const sharedId = pairParentSampleId.trim();
                      onUpdateAnalyticalSamples([
                        {
                          rowId: effectiveInitId,
                          patch: { linkedSurveySampleId: sharedId },
                        },
                        {
                          rowId: effectiveFinId,
                          patch: { linkedSurveySampleId: sharedId },
                        },
                      ]);
                      const nextInitIds = Array.from(
                        new Set([
                          ...(pCompRec?.initialMeasurementIds ?? []),
                          effectiveInitId,
                        ])
                      );
                      const nextFinIds = Array.from(
                        new Set([
                          ...(pCompRec?.finalMeasurementIds ?? []),
                          effectiveFinId,
                        ])
                      );
                      let nextBatch = updateSynthesisTrialComponent(
                        normalizedBatch,
                        pTrial.id,
                        pComp.id,
                        {
                          initialMeasurementIds: nextInitIds,
                          finalMeasurementIds: nextFinIds,
                        },
                        precursors
                      );
                      if (!pTrial.associatedSampleIds.includes(sharedId)) {
                        nextBatch = updateSynthesisTrial(
                          nextBatch,
                          pTrial.id,
                          {
                            associatedSampleIds: [
                              ...pTrial.associatedSampleIds,
                              sharedId,
                            ],
                          },
                          precursors
                        );
                      }
                      onUpdateBatch(nextBatch);
                      setPairModalTarget(null);
                    }}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Pair Initial + Final for {pTrial.trialLabel}
                  </Button>
                  </div>
                </div>
              </div>
            </Modal>
          );
        })()}

      {/* Snapshot Refresh Confirmation Dialog */}
      <ConfirmDialog
        open={refreshConfirm !== null}
        title="Refresh Material Snapshot from Database?"
        message="Refreshing will replace the experiment's locked material snapshot with the latest record from the Materials Database. Only do this if you intend to adopt updated database reference values."
        confirmLabel="Refresh Snapshot"
        onConfirm={() => {
          if (refreshConfirm) {
            onRefreshSnapshot(refreshConfirm);
          }
          setRefreshConfirm(null);
        }}
        onCancel={() => setRefreshConfirm(null)}
      />
    </div>
  );
}
