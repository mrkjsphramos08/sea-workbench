'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Columns3,
  Copy,
  Download,
  Link2,
  Plus,
  Redo2,
  Search,
  Trash2,
  Undo2,
  Unlink,
  Upload,
} from 'lucide-react';
import {
  ActiveModule,
  AnalyticalAnalyte,
  AnalyticalSession,
  AnalyticalWorkspaceTab,
  CalibrationDataset,
  Experiment,
  ImportMappingTemplate,
  InstrumentImportRecord,
  InstrumentMeasurement,
  MeasurementQualityStatus,
  MeasurementValueQualifier,
  ResearchAnalyticsTab,
  SampleStage,
  SurveyWorkspaceTab,
} from '../../domain/models/types';
import {
  getAllExperimentInstrumentMeasurements,
  getAllExperimentSurveyMeasurements,
} from '../../domain/models/projections';
import {
  CalibrationDatasetAnalysis,
  MEASUREMENT_QUALIFIER_LABELS,
  SurveyAnalyticalLinkStatus,
  computeAnalyticalReplicateGroups,
  formatScientificNumber,
  isCalibrationCompatibleWithSample,
  resolveEffectiveMeasurementQualifier,
  resolveSurveyAnalyticalLinks,
  suggestSurveyAnalyticalMatches,
} from '../../domain/calculations/seaMath';
import {
  exportAnalyticalSessionSamplesCsv,
  exportMeasurementLinkageCsv,
  triggerFileDownload,
} from '../../services/import-export/backup';
import { InstrumentImportModal } from './InstrumentImportModal';
import {
  Button,
  ConfirmDialog,
  Panel,
  ProvenanceIndicator,
  inputBaseClass,
} from '../../components/ui/Primitives';
import { generateUuid } from '../../data/demo/demoWorkspace';
import { isCellInNormalizedSelection } from '../../domain/spreadsheet/spreadsheetEngine';
import {
  AnalyticalAdapterContext,
  buildVisibleAnalyticalGridColumns,
} from '../../domain/spreadsheet/tableAdapters';
import { useSpreadsheetGrid } from '../../components/spreadsheet/useSpreadsheetGrid';
import { SpreadsheetCell } from '../../components/spreadsheet/SpreadsheetCell';
import {
  ManualPasteDialog,
  PastePreviewModal,
} from '../../components/spreadsheet/PastePreviewModal';

import { buildIntegratedTrialMeasurementRows } from '../../domain/synthesis/synthesisWorksheetEngine';

const SAMPLE_STAGES: SampleStage[] = [
  'Initial',
  'Final',
  'Blank',
  'Control',
  'Reference Material',
  'Replicate',
  'User-Defined',
];

type SortField =
  | 'manual'
  | 'sampleId'
  | 'parentSample'
  | 'analyte'
  | 'stage'
  | 'reportedConc'
  | 'rawSignal'
  | 'dilutionFactor';

export interface SampleMeasurementsTabProps {
  experiment: Experiment;
  session: AnalyticalSession;
  activeAnalyte: AnalyticalAnalyte | null;
  activeCalDataset?: CalibrationDataset | null;
  calibrationAnalysis?: CalibrationDatasetAnalysis | null;
  highlightRecordId?: string | null;
  requestedSampleFilter?: string | null;
  navigationNonce?: number;
  onNavigateToContext?: (target: {
    module: ActiveModule;
    surveyDatasetId?: string;
    analyticalSessionId?: string;
    surveyTab?: SurveyWorkspaceTab;
    analyticalTab?: AnalyticalWorkspaceTab;
    analyticsTab?: ResearchAnalyticsTab;
    highlightRecordId?: string | null;
  }) => void;
  onSwitchAnalyticalTab?: (tab: AnalyticalWorkspaceTab) => void;
  templates: ImportMappingTemplate[];
  onAddSample: (stage?: SampleStage) => void;
  onAddSamplesBulk: (
    rows: InstrumentMeasurement[],
    importRecord?: InstrumentImportRecord
  ) => void;
  onDuplicateSamples: (rowIds: string[]) => void;
  onBulkUpdateSamples: (
    rowIds: string[],
    patch: Partial<InstrumentMeasurement>
  ) => void;
  onApplySamplePatches: (
    patches: Array<{ rowId: string; patch: Partial<InstrumentMeasurement> }>
  ) => void;
  onUpdateSample: (rowId: string, patch: Partial<InstrumentMeasurement>) => void;
  onDeleteSample: (rowId: string) => void;
  onDeleteSamplesBulk: (rowIds: string[]) => void;
  onSaveTemplate: (
    template: Omit<ImportMappingTemplate, 'id' | 'createdAt'>
  ) => void;
  onDeleteTemplate: (templateId: string) => void;
  onLinkToSurvey: (params: {
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
    instrumentMeasurementId: string;
  }) => void;
  onUnlinkFromSurvey: (params: {
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
  }) => void;
  onApplyAnalyticalToSurvey: (params: {
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
    effectiveConcPpm: number;
  }) => void;
}

type AnalyticalColumnKey =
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

const ANALYTICAL_COLS_STORAGE_KEY = 'sea-workbench-ui-cols-analytical-v2';

const COMPACT_ANALYTICAL_COLS: Record<AnalyticalColumnKey, boolean> = {
  parentSample: true,
  trial: true,
  component: true,
  analyte: true,
  stage: true,
  replicate: true,
  conc: true,
  qualifier: true,
  signal: false,
  dilution: true,
  valueBasis: false,
  calibration: false,
  flag: false,
  quality: true,
  notes: false,
  provenance: false,
};

const FULL_ANALYTICAL_COLS: Record<AnalyticalColumnKey, boolean> = {
  parentSample: true,
  trial: true,
  component: true,
  analyte: true,
  stage: true,
  replicate: true,
  conc: true,
  qualifier: true,
  signal: true,
  dilution: true,
  valueBasis: true,
  calibration: true,
  flag: true,
  quality: true,
  notes: true,
  provenance: true,
};

const ANALYTICAL_COLUMN_LABELS: Record<AnalyticalColumnKey, string> = {
  parentSample: 'Parent / Batch Sample ID',
  trial: 'Trial',
  component: 'Component',
  analyte: 'Analyte',
  stage: 'Stage',
  replicate: 'Replicate',
  conc: 'Reported Conc.',
  qualifier: 'Value Qualifier / Limit',
  signal: 'Raw Signal',
  dilution: 'Dilution (×)',
  valueBasis: 'Value Basis',
  calibration: 'Calibration',
  flag: 'Instrument Flag',
  quality: 'Quality',
  notes: 'Exclusion Reason / Notes',
  provenance: 'Provenance',
};

function loadAnalyticalVisibleCols(): Record<AnalyticalColumnKey, boolean> {
  if (typeof window === 'undefined') return { ...COMPACT_ANALYTICAL_COLS };
  try {
    const raw = window.localStorage.getItem(ANALYTICAL_COLS_STORAGE_KEY);
    if (!raw) return { ...COMPACT_ANALYTICAL_COLS };
    const parsed = JSON.parse(raw) as Partial<
      Record<AnalyticalColumnKey, unknown>
    >;
    const merged = { ...COMPACT_ANALYTICAL_COLS };
    (Object.keys(COMPACT_ANALYTICAL_COLS) as AnalyticalColumnKey[]).forEach(
      (k) => {
        if (typeof parsed[k] === 'boolean') merged[k] = parsed[k] as boolean;
      }
    );
    return merged;
  } catch {
    return { ...COMPACT_ANALYTICAL_COLS };
  }
}

/**
 * Atomic inline LOD/LOQ limit editor that commits through the spreadsheet grid's
 * Undo/Redo stack on Enter or blur instead of mutating state per keystroke.
 */
function InlineSuppliedLimitInput({
  row,
  effectiveQualifier,
  onCommit,
  onInvalid,
}: {
  row: InstrumentMeasurement;
  effectiveQualifier: MeasurementValueQualifier;
  onCommit: (params: {
    rowId: string;
    colId: string;
    label: string;
    patch: Partial<InstrumentMeasurement>;
    previous: Partial<InstrumentMeasurement>;
    announceText?: string;
    feedbackMessage?: string;
  }) => boolean;
  onInvalid: (message: string) => void;
}) {
  const externalValue =
    row.suppliedLimitValue !== null && row.suppliedLimitValue !== undefined
      ? String(row.suppliedLimitValue)
      : '';
  const [draft, setDraft] = useState<string>(externalValue);
  const [focused, setFocused] = useState(false);

  const displayedValue = focused ? draft : externalValue;

  const limitType =
    row.suppliedLimitType || (effectiveQualifier === 'below_loq' ? 'LOQ' : 'LOD');
  const limitUnit = row.suppliedLimitUnit || row.concUnit || 'ppm';

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      const nextToken =
        effectiveQualifier === 'below_loq' ? '<LOQ' : '<LOD';
      onCommit({
        rowId: row.id,
        colId: 'qualifier',
        label: `${limitType} Limit`,
        patch: {
          suppliedLimitValue: null,
          suppliedLimitType: limitType,
          suppliedLimitUnit: limitUnit,
          originalValueToken: nextToken,
        },
        previous: {
          suppliedLimitValue: row.suppliedLimitValue ?? null,
          suppliedLimitType: row.suppliedLimitType ?? null,
          suppliedLimitUnit: row.suppliedLimitUnit ?? null,
          originalValueToken: row.originalValueToken ?? null,
        },
        announceText: `Cleared ${limitType} limit for ${row.sampleId}.`,
      });
      return;
    }

    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      onInvalid(
        `Invalid ${limitType} limit "${trimmed}" for ${row.sampleId}. Enter a non-negative finite number.`
      );
      setDraft(externalValue);
      return;
    }

    const nextToken =
      effectiveQualifier === 'below_loq' ? `<LOQ (${num})` : `<${num}`;
    onCommit({
      rowId: row.id,
      colId: 'qualifier',
      label: `${limitType} Limit`,
      patch: {
        suppliedLimitValue: num,
        suppliedLimitType: limitType,
        suppliedLimitUnit: limitUnit,
        originalValueToken: nextToken,
      },
      previous: {
        suppliedLimitValue: row.suppliedLimitValue ?? null,
        suppliedLimitType: row.suppliedLimitType ?? null,
        suppliedLimitUnit: row.suppliedLimitUnit ?? null,
        originalValueToken: row.originalValueToken ?? null,
      },
      announceText: `Updated ${row.sampleId} ${limitType} limit to ${num} ${limitUnit}.`,
    });
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={`Supplied limit for ${row.sampleId}`}
      value={displayedValue}
      placeholder="limit"
      onFocus={() => {
        setDraft(externalValue);
        setFocused(true);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        commitDraft();
        setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          commitDraft();
          setFocused(false);
          (e.currentTarget as HTMLInputElement).blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setDraft(externalValue);
          setFocused(false);
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
      className="w-16 h-5 px-1 text-[10.5px] bg-white border border-[#E5E7EB] focus:border-[#0F52BA] rounded-[3px] text-right font-mono outline-none"
    />
  );
}

export function SampleMeasurementsTab({
  experiment,
  session,
  activeAnalyte,
  activeCalDataset,
  calibrationAnalysis,
  highlightRecordId,
  requestedSampleFilter = null,
  navigationNonce,
  onNavigateToContext,
  onSwitchAnalyticalTab,
  templates,
  onAddSample,
  onAddSamplesBulk,
  onDuplicateSamples,
  onBulkUpdateSamples,
  onApplySamplePatches,
  onUpdateSample,
  onDeleteSample,
  onDeleteSamplesBulk,
  onSaveTemplate,
  onDeleteTemplate,
  onLinkToSurvey,
  onUnlinkFromSurvey,
  onApplyAnalyticalToSurvey,
}: SampleMeasurementsTabProps) {
  const [search, setSearch] = useState(() => requestedSampleFilter ?? '');
  const [lastAppliedFilterNonce, setLastAppliedFilterNonce] = useState<number>(
    navigationNonce ?? 0
  );
  if ((navigationNonce ?? 0) !== lastAppliedFilterNonce) {
    setLastAppliedFilterNonce(navigationNonce ?? 0);
    if (requestedSampleFilter !== null) {
      setSearch(requestedSampleFilter);
    }
  }
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [analyteFilter, setAnalyteFilter] = useState<string>('all');
  const [qualityFilter, setQualityFilter] = useState<string>('all');
  const [sortState, setSortState] = useState<{
    sessionId: string;
    field: SortField;
    asc: boolean;
    order: string[] | null;
  }>({
    sessionId: session.id,
    field: 'manual',
    asc: true,
    order: null,
  });
  const isCurrentSessionSort = sortState.sessionId === session.id;
  const sortField: SortField = isCurrentSessionSort ? sortState.field : 'manual';
  const sortAsc = isCurrentSessionSort ? sortState.asc : true;
  const sortedRowOrder = isCurrentSessionSort ? sortState.order : null;
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [showLinkagePanel, setShowLinkagePanel] = useState(false);
  const [showReplicatesDrawer, setShowReplicatesDrawer] = useState(false);
  const [visibleCols, setVisibleCols] = useState<
    Record<AnalyticalColumnKey, boolean>
  >(() => loadAnalyticalVisibleCols());
  const [bulkCalNotice, setBulkCalNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ANALYTICAL_COLS_STORAGE_KEY,
        JSON.stringify(visibleCols)
      );
    } catch {
      // Ignore storage quota errors for UI-only column preferences
    }
  }, [visibleCols]);

  const isCompactPreset = (
    Object.keys(COMPACT_ANALYTICAL_COLS) as AnalyticalColumnKey[]
  ).every((k) => visibleCols[k] === COMPACT_ANALYTICAL_COLS[k]);
  const isFullPreset = (
    Object.keys(FULL_ANALYTICAL_COLS) as AnalyticalColumnKey[]
  ).every((k) => visibleCols[k] === FULL_ANALYTICAL_COLS[k]);

  const concHeaderUnit = useMemo(() => {
    const distinct = Array.from(
      new Set(
        (session.sampleMeasurements ?? [])
          .map((m) => (m.concUnit ?? '').trim())
          .filter((u) => u.length > 0)
      )
    );
    if (distinct.length === 1) return distinct[0];
    if (distinct.length === 0) return 'ppm';
    return 'unit';
  }, [session.sampleMeasurements]);

  const signalHeaderUnit = useMemo(() => {
    const distinct = Array.from(
      new Set(
        (session.calibrationDatasets ?? [])
          .flatMap((c) => c.standards ?? [])
          .map((s) => (s.responseUnit ?? '').trim())
          .filter((u) => u.length > 0)
      )
    );
    if (distinct.length === 1) return distinct[0];
    if (distinct.length === 0) return 'cps';
    return 'signal';
  }, [session.calibrationDatasets]);

  // Bulk edit controls
  const [bulkStage, setBulkStage] = useState<SampleStage | ''>('');
  const [bulkQuality, setBulkQuality] = useState<MeasurementQualityStatus | ''>('');
  const [bulkCalId, setBulkCalId] = useState<string>('');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [pendingUnlink, setPendingUnlink] = useState<{
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
    label: string;
  } | null>(null);

  const allSurveyEntries = useMemo(
    () => getAllExperimentSurveyMeasurements(experiment),
    [experiment]
  );
  const allInstruments = useMemo(
    () => getAllExperimentInstrumentMeasurements(experiment),
    [experiment]
  );

  const knownSurveySampleIds = useMemo(
    () => allSurveyEntries.map((e) => e.measurement.sampleId),
    [allSurveyEntries]
  );

  const matchSuggestions = useMemo(
    () => suggestSurveyAnalyticalMatches(experiment, session),
    [experiment, session]
  );

  // Resolve links across ALL survey datasets in the experiment for inspection
  const surveyLinkRows = useMemo(() => {
    const rows: Array<{
      surveyDatasetId: string;
      surveyDatasetCode: string;
      surveyMeasurementId: string;
      surveySampleId: string;
      stage: 'Initial' | 'Final';
      surveyConcPpm: number | null;
      linkedId: string | null;
      linkedSampleId: string | null;
      linkedEffectiveConcPpm: number | null;
      hasDiscrepancy: boolean;
      discrepancyDeltaPpm: number | null;
      sourceUnavailable: boolean;
      conversionError: string | null;
      status: SurveyAnalyticalLinkStatus;
      statusLabel: string;
      statusReason: string | null;
    }> = [];

    for (const ds of experiment.surveyDatasets ?? []) {
      const resolved = resolveSurveyAnalyticalLinks(
        ds.measurements,
        allInstruments,
        ds.analysisConfig?.discrepancyTolerancePpm ?? 0.05
      );
      for (const m of ds.measurements) {
        const entry = resolved[m.id];
        if (!entry) continue;
        for (const pair of [entry.initial, entry.final]) {
          if (!pair.linkedMeasurementId) continue;
          rows.push({
            surveyDatasetId: ds.id,
            surveyDatasetCode: ds.datasetId,
            surveyMeasurementId: m.id,
            surveySampleId: m.sampleId,
            stage: pair.stage,
            surveyConcPpm: pair.surveyRecordedConcPpm,
            linkedId: pair.linkedMeasurementId,
            linkedSampleId: pair.linkedRecord?.sampleId ?? null,
            linkedEffectiveConcPpm: pair.linkedEffectiveConcPpm,
            hasDiscrepancy: pair.hasDiscrepancy,
            discrepancyDeltaPpm: pair.discrepancyDeltaPpm,
            sourceUnavailable: pair.sourceUnavailable,
            conversionError: pair.conversionError,
            status: pair.status,
            statusLabel: pair.statusLabel,
            statusReason: pair.statusReason,
          });
        }
      }
    }
    return rows;
  }, [experiment.surveyDatasets, allInstruments]);

  const surveyLinkByInstrumentId = useMemo(() => {
    const map = new Map<
      string,
      {
        surveyDatasetId: string;
        surveyDatasetCode: string;
        surveyMeasurementId: string;
        surveySampleId: string;
        stage: 'Initial' | 'Final';
        status: SurveyAnalyticalLinkStatus;
      }
    >();
    for (const lr of surveyLinkRows) {
      if (lr.linkedId && !map.has(lr.linkedId)) {
        map.set(lr.linkedId, {
          surveyDatasetId: lr.surveyDatasetId,
          surveyDatasetCode: lr.surveyDatasetCode,
          surveyMeasurementId: lr.surveyMeasurementId,
          surveySampleId: lr.surveySampleId,
          stage: lr.stage,
          status: lr.status,
        });
      }
    }
    return map;
  }, [surveyLinkRows]);

  const liveReplicateGroups = useMemo(
    () => computeAnalyticalReplicateGroups(session.sampleMeasurements ?? []),
    [session.sampleMeasurements]
  );

  const liveSampleCounts = useMemo(() => {
    const all = session.sampleMeasurements ?? [];
    let validCount = 0;
    let qualifiedCount = 0;
    for (const m of all) {
      const q = resolveEffectiveMeasurementQualifier(m);
      if (
        q === 'below_lod' ||
        q === 'below_loq' ||
        q === 'not_detected' ||
        q === 'instrument_invalid'
      ) {
        qualifiedCount += 1;
      }
      if (
        m.qualityStatus !== 'excluded_by_user' &&
        q !== 'excluded_by_user'
      ) {
        validCount += 1;
      }
    }
    return { totalCount: all.length, validCount, qualifiedCount };
  }, [session.sampleMeasurements]);

  const { trialLabelByRowId, componentLabelByRowId } = useMemo(() => {
    const trialSets = new Map<string, Set<string>>();
    const compSets = new Map<string, Set<string>>();
    const integrated = buildIntegratedTrialMeasurementRows(experiment, {
      includeArchivedTrials: true,
    });
    for (const r of integrated) {
      if (r.sourceKind !== 'analytical_session' || !r.sourceExists) continue;
      if (!trialSets.has(r.sourceMeasurementId)) {
        trialSets.set(r.sourceMeasurementId, new Set());
      }
      trialSets.get(r.sourceMeasurementId)!.add(r.trialLabel);
      if (!compSets.has(r.sourceMeasurementId)) {
        compSets.set(r.sourceMeasurementId, new Set());
      }
      compSets
        .get(r.sourceMeasurementId)!
        .add(`M${r.componentOrder} ${r.elementSymbol}`.trim());
    }
    const trialMap = new Map<string, string>();
    trialSets.forEach((set, id) => {
      trialMap.set(id, Array.from(set).join(', '));
    });
    const compMap = new Map<string, string>();
    compSets.forEach((set, id) => {
      compMap.set(id, Array.from(set).join(', '));
    });
    return { trialLabelByRowId: trialMap, componentLabelByRowId: compMap };
  }, [experiment]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (session.sampleMeasurements ?? []).filter((m) => {
      if (stageFilter !== 'all' && m.stage !== stageFilter) return false;
      if (analyteFilter !== 'all' && m.analyte !== analyteFilter) return false;
      if (qualityFilter !== 'all' && m.qualityStatus !== qualityFilter) return false;
      if (q) {
        const trialTag = trialLabelByRowId.get(m.id) ?? '';
        const compTag = componentLabelByRowId.get(m.id) ?? '';
        const hay = `${m.sampleId} ${m.analyte} ${m.linkedSurveySampleId} ${trialTag} ${compTag} ${m.instrumentFlag ?? ''} ${m.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortField !== 'manual' && sortedRowOrder && sortedRowOrder.length > 0) {
      const orderIndex = new Map<string, number>();
      sortedRowOrder.forEach((id, idx) => orderIndex.set(id, idx));
      list.sort((a, b) => {
        const ai = orderIndex.get(a.id);
        const bi = orderIndex.get(b.id);
        if (ai !== undefined && bi !== undefined) return ai - bi;
        if (ai !== undefined) return -1;
        if (bi !== undefined) return 1;
        return 0;
      });
    }

    return list;
  }, [
    session.sampleMeasurements,
    search,
    stageFilter,
    analyteFilter,
    qualityFilter,
    sortField,
    sortedRowOrder,
    trialLabelByRowId,
    componentLabelByRowId,
  ]);

  const totalPages = Math.max(
    1,
    pageSize === 0 ? 1 : Math.ceil(filtered.length / pageSize)
  );
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    if (pageSize === 0) return filtered;
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, pageSize, safePage]);

  const toggleSort = (field: Exclude<SortField, 'manual'>) => {
    const nextAsc = sortField === field ? !sortAsc : true;
    const rowsCopy = [...(session.sampleMeasurements ?? [])];
    rowsCopy.sort((a, b) => {
      const av = field === 'parentSample' ? a.linkedSurveySampleId : a[field];
      const bv = field === 'parentSample' ? b.linkedSurveySampleId : b[field];
      if (av === bv) return 0;
      if (av === null || av === undefined || av === '') return 1;
      if (bv === null || bv === undefined || bv === '') return -1;
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return nextAsc ? cmp : -cmp;
    });
    setSortState({
      sessionId: session.id,
      field,
      asc: nextAsc,
      order: rowsCopy.map((r) => r.id),
    });
  };

  const toggleSelectAllPage = () => {
    const pageIds = paginated.map((r) => r.id);
    const allSelected = pageIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        pageIds.forEach((id) => next.delete(id));
      } else {
        pageIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const applyBulkUpdate = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkCalNotice(null);

    const commonPatch: Partial<InstrumentMeasurement> = {};
    if (bulkStage) commonPatch.stage = bulkStage;
    if (bulkQuality) commonPatch.qualityStatus = bulkQuality;

    if (bulkCalId && bulkCalId !== '__none__') {
      const targetCal = session.calibrationDatasets.find(
        (c) => c.id === bulkCalId
      );
      if (targetCal) {
        const compatibleIds: string[] = [];
        const skippedIds: string[] = [];
        for (const id of ids) {
          const sample = (session.sampleMeasurements ?? []).find(
            (m) => m.id === id
          );
          if (!sample) continue;
          const check = isCalibrationCompatibleWithSample(
            targetCal,
            sample,
            session.analytes
          );
          if (check.compatible) compatibleIds.push(id);
          else skippedIds.push(sample.sampleId);
        }
        if (compatibleIds.length > 0) {
          onBulkUpdateSamples(compatibleIds, {
            ...commonPatch,
            calibrationDatasetId: bulkCalId,
          });
        }
        if (skippedIds.length > 0) {
          if (Object.keys(commonPatch).length > 0) {
            const incompatibleRowIds = ids.filter(
              (id) => !compatibleIds.includes(id)
            );
            onBulkUpdateSamples(incompatibleRowIds, commonPatch);
          }
          setBulkCalNotice(
            `Skipped ${targetCal.calibrationId} for ${skippedIds.length} sample(s) with a different analyte (${skippedIds.slice(0, 3).join(', ')}${skippedIds.length > 3 ? '…' : ''}).`
          );
        }
      }
    } else {
      if (bulkCalId === '__none__') commonPatch.calibrationDatasetId = null;
      if (Object.keys(commonPatch).length > 0) {
        onBulkUpdateSamples(ids, commonPatch);
      }
    }
    setBulkStage('');
    setBulkQuality('');
    setBulkCalId('');
  };

  const distinctAnalytes = Array.from(
    new Set(
      (session.sampleMeasurements ?? []).map((m) => m.analyte).filter(Boolean)
    )
  );

  // Manual Link Builder State
  const [manualSampleId, setManualSampleId] = useState('');
  const [manualSurveyId, setManualSurveyId] = useState('');
  const [manualStage, setManualStage] = useState<'Initial' | 'Final'>('Final');

  const handleManualLink = () => {
    if (!manualSampleId || !manualSurveyId) return;
    const targetSurvey = allSurveyEntries.find(
      (e) => e.measurement.id === manualSurveyId
    );
    if (!targetSurvey) return;
    onLinkToSurvey({
      surveyDatasetId: targetSurvey.datasetId,
      surveyMeasurementId: targetSurvey.measurement.id,
      stage: manualStage,
      instrumentMeasurementId: manualSampleId,
    });
    setManualSampleId('');
    setManualSurveyId('');
  };

  const gridPanelRef = useRef<HTMLDivElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!highlightRecordId || !gridContainerRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      const container = gridContainerRef.current;
      if (!container) return;
      const tr = container.querySelector<HTMLElement>(
        `tr[data-row-id="${CSS.escape(highlightRecordId)}"]`
      );
      tr?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [highlightRecordId, navigationNonce]);

  const visibleGridColumns = useMemo(
    () =>
      buildVisibleAnalyticalGridColumns({
        visibleCols,
        concHeaderUnit,
        signalHeaderUnit,
      }),
    [visibleCols, concHeaderUnit, signalHeaderUnit]
  );

  const colIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    visibleGridColumns.forEach((c, idx) => map.set(c.colId, idx));
    return map;
  }, [visibleGridColumns]);

  const analyticalAdapterContext = useMemo<AnalyticalAdapterContext>(
    () => ({
      session,
      concHeaderUnit,
      signalHeaderUnit,
      trialLabelByRowId,
      componentLabelByRowId,
    }),
    [session, concHeaderUnit, signalHeaderUnit, trialLabelByRowId, componentLabelByRowId]
  );

  const handleCreateRowsForPaste = useCallback(
    (count: number): InstrumentMeasurement[] => {
      const defaultAnalyte =
        activeAnalyte?.symbol || session.analytes[0]?.symbol || 'Pt';
      const defaultAnalyteId =
        activeAnalyte?.id ?? session.analytes[0]?.id ?? null;
      const defaultUnit = concHeaderUnit === 'unit' ? 'ppm' : concHeaderUnit;
      const defaultSignalUnit =
        signalHeaderUnit === 'signal' ? 'cps' : signalHeaderUnit;
      const today = new Date().toISOString().slice(0, 10);
      let maxSeq = 0;
      for (const existing of session.sampleMeasurements) {
        const m = existing.sampleId.trim().match(/^SMP-(\d+)(?:\b|-|$)/i);
        if (m) {
          const parsed = Number.parseInt(m[1], 10);
          if (Number.isFinite(parsed) && parsed > maxSeq) maxSeq = parsed;
        }
      }
      const created: InstrumentMeasurement[] = [];
      for (let i = 0; i < count; i += 1) {
        const seq = maxSeq + i + 1;
        created.push({
          id: generateUuid('im'),
          sampleId: `SMP-${String(seq).padStart(2, '0')}`,
          linkedSurveySampleId: '',
          analyte: defaultAnalyte,
          analyteId: defaultAnalyteId,
          stage: 'Final',
          replicateId: 'R1',
          rawSignal: null,
          signalUnit: defaultSignalUnit,
          reportedConc: null,
          concUnit: defaultUnit,
          valueQualifier: 'missing',
          originalValueToken: null,
          suppliedLimitValue: null,
          suppliedLimitType: null,
          suppliedLimitUnit: null,
          dilutionFactor: 1,
          reportedValueBasis: 'as_measured_diluted',
          calibrationDatasetId: null,
          qualityStatus: 'pending',
          instrumentFlag: '',
          provenance: 'user_entered',
          measurementDate: today,
          notes: '',
        });
      }
      onAddSamplesBulk(created);
      return created;
    },
    [
      activeAnalyte,
      session.analytes,
      session.sampleMeasurements,
      concHeaderUnit,
      signalHeaderUnit,
      onAddSamplesBulk,
    ]
  );

  const grid = useSpreadsheetGrid<InstrumentMeasurement, AnalyticalAdapterContext>({
    contextKey: `${experiment.uuid}:${session.id}`,
    allRows: session.sampleMeasurements,
    visibleRows: paginated,
    visibleColumns: visibleGridColumns,
    context: analyticalAdapterContext,
    getRowLabel: (r) => r.sampleId || r.id,
    onApplyPatches: onApplySamplePatches,
    onCreateRowsForPaste: handleCreateRowsForPaste,
    containerRef: gridContainerRef,
  });

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (grid.pendingPaste || grid.manualPasteOpen) return;
      if (
        gridPanelRef.current &&
        !gridPanelRef.current.contains(e.target as Node)
      ) {
        if (grid.editingCell) {
          grid.commitEdit('stay');
        }
        grid.clearSelection();
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [grid]);

  return (
    <div className="space-y-2.5" ref={gridPanelRef}>
      <Panel>
        {/* Single Excel-Style Filter & Action Toolbar */}
        <div className="px-2.5 py-1.5 border-b border-[#E5E7EB] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search sample measurements"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter samples..."
                className={`h-7 pl-7 pr-2 text-[12px] bg-white border rounded-[5px] w-36 sm:w-44 placeholder:text-[#6B7280] ${
                  search.trim() ? 'border-[#93C5FD] ring-1 ring-[#BFDBFE]' : 'border-[#E5E7EB]'
                }`}
              />
            </div>
            {search.trim() && (
              <button
                type="button"
                data-testid="clear-sample-filter"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="h-7 px-2 text-[11px] font-medium text-[#0F52BA] bg-[#EFF6FF] border border-[#BFDBFE] rounded-[5px] hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
              >
                Clear filter
              </button>
            )}

            <select
              aria-label="Filter by sample stage"
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setPage(1);
              }}
              className="h-7 px-2 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px]"
            >
              <option value="all">All Stages</option>
              {SAMPLE_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter sample table by analyte"
              value={analyteFilter}
              onChange={(e) => {
                setAnalyteFilter(e.target.value);
                setPage(1);
              }}
              className="h-7 px-2 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px]"
            >
              <option value="all">Samples: All Analytes</option>
              {distinctAnalytes.map((a) => (
                <option key={a} value={a}>
                  Samples: {a}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by quality status"
              value={qualityFilter}
              onChange={(e) => {
                setQualityFilter(e.target.value);
                setPage(1);
              }}
              className="h-7 px-2 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px]"
            >
              <option value="all">All Quality</option>
              <option value="valid">Valid</option>
              <option value="flagged">Flagged</option>
              <option value="excluded_by_user">Excluded</option>
              <option value="pending">Pending</option>
            </select>

            <div
              className="inline-flex items-center bg-[#F3F4F6] border border-[#E5E7EB] rounded-[5px] p-0.5"
              role="group"
              aria-label="Sample table column preset"
            >
              <button
                type="button"
                onClick={() => setVisibleCols({ ...COMPACT_ANALYTICAL_COLS })}
                className={`h-6 px-2 text-[11px] font-medium rounded-[4px] cursor-pointer ${
                  isCompactPreset
                    ? 'bg-white text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.06)]'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Compact
              </button>
              <button
                type="button"
                onClick={() => setVisibleCols({ ...FULL_ANALYTICAL_COLS })}
                className={`h-6 px-2 text-[11px] font-medium rounded-[4px] cursor-pointer ${
                  isFullPreset
                    ? 'bg-white text-[#111827] shadow-[0_1px_1px_rgba(0,0,0,0.06)]'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Full
              </button>
            </div>

            <div className="relative">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowColumnMenu((s) => !s)}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Columns</span>
              </Button>
              {showColumnMenu && (
                <div className="absolute left-0 top-8 z-30 w-56 p-2.5 bg-white border border-[#D1D5DB] rounded-[6px] shadow-sm space-y-1 text-[12px]">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[#E5E7EB]">
                    <span className="text-[10.5px] uppercase tracking-[0.05em] text-[#6B7280] font-semibold">
                      Visible Columns
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowColumnMenu(false)}
                      className="text-[11px] text-[#0F52BA] hover:underline cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                  {(
                    Object.keys(ANALYTICAL_COLUMN_LABELS) as AnalyticalColumnKey[]
                  ).map((col) => (
                    <label
                      key={col}
                      className="flex items-center gap-2 cursor-pointer py-0.5 text-[#374151]"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCols[col]}
                        onChange={(e) =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [col]: e.target.checked,
                          }))
                        }
                        className="accent-[#0F52BA]"
                      />
                      <span>
                        {col === 'conc'
                          ? `Reported Conc. (${concHeaderUnit})`
                          : col === 'signal'
                            ? `Raw Signal (${signalHeaderUnit})`
                            : ANALYTICAL_COLUMN_LABELS[col]}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {grid.normalizedSelection &&
              grid.normalizedSelection.cellCount > 1 && (
                <span
                  data-testid="analytical-selection-count"
                  className="text-[11px] font-mono text-[#0F52BA] px-1.5 py-0.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-[4px] whitespace-nowrap"
                >
                  {grid.normalizedSelection.rowCount}×
                  {grid.normalizedSelection.colCount} (
                  {grid.normalizedSelection.cellCount} cells)
                </span>
              )}

            {/* Compact Spreadsheet Controls: Undo, Redo, Copy, Paste */}
            <div
              className="inline-flex items-center gap-0.5"
              role="group"
              aria-label="Grid clipboard and history controls"
            >
              <Button
                variant="secondary"
                size="sm"
                className="px-1.5"
                disabled={!grid.canUndo}
                ariaLabel="Undo grid edit"
                title={
                  grid.undoLabel
                    ? `Undo: ${grid.undoLabel} (Ctrl+Z)`
                    : 'Undo (Ctrl+Z)'
                }
                onClick={grid.triggerUndo}
              >
                <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-1.5"
                disabled={!grid.canRedo}
                ariaLabel="Redo grid edit"
                title={
                  grid.redoLabel
                    ? `Redo: ${grid.redoLabel} (Ctrl+Shift+Z)`
                    : 'Redo (Ctrl+Shift+Z)'
                }
                onClick={grid.triggerRedo}
              >
                <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-1.5"
                disabled={!grid.activeCell && !grid.normalizedSelection}
                ariaLabel="Copy selected cells"
                title="Copy selected cells as TSV (Ctrl+C)"
                onClick={() => void grid.copySelection()}
              >
                <ClipboardCopy className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-1.5"
                ariaLabel="Paste cells"
                title="Paste spreadsheet cells at active cell (Ctrl+V)"
                onClick={() => void grid.triggerToolbarPaste()}
              >
                <ClipboardPaste className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Button>
            </div>

            <span className="h-4 w-px bg-[#E5E7EB]" aria-hidden="true" />

            <Button
              size="sm"
              variant="secondary"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                triggerFileDownload(
                  exportAnalyticalSessionSamplesCsv(
                    { experimentId: experiment.experimentId },
                    session
                  ),
                  `${experiment.experimentId}-${session.sessionId}-samples.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => onAddSample('Final')}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Sample
            </Button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="px-3 py-1.5 bg-[#EFF6FF] border-b border-[#BFDBFE] flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[#0F52BA]">
              {selectedIds.size} selected
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Bulk set sample stage"
                value={bulkStage}
                onChange={(e) => setBulkStage(e.target.value as SampleStage | '')}
                className="h-7 px-2 text-[11.5px] bg-white border border-[#BFDBFE] rounded-[4px]"
              >
                <option value="">Set Stage...</option>
                {SAMPLE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <select
                aria-label="Bulk set quality status"
                value={bulkQuality}
                onChange={(e) =>
                  setBulkQuality(
                    e.target.value as MeasurementQualityStatus | ''
                  )
                }
                className="h-7 px-2 text-[11.5px] bg-white border border-[#BFDBFE] rounded-[4px]"
              >
                <option value="">Set Quality...</option>
                <option value="valid">Valid</option>
                <option value="flagged">Flagged</option>
                <option value="excluded_by_user">Excluded</option>
                <option value="pending">Pending</option>
              </select>
              <select
                aria-label="Bulk assign calibration dataset"
                value={bulkCalId}
                onChange={(e) => setBulkCalId(e.target.value)}
                className="h-7 px-2 text-[11.5px] bg-white border border-[#BFDBFE] rounded-[4px]"
              >
                <option value="">Assign Calibration...</option>
                <option value="__none__">— Clear Calibration —</option>
                {session.calibrationDatasets.map((c) => {
                  const calAnalyte = session.analytes.find(
                    (a) => a.id === c.analyteId
                  );
                  return (
                    <option key={c.id} value={c.id}>
                      {c.calibrationId}
                      {calAnalyte ? ` (${calAnalyte.symbol})` : ''}
                    </option>
                  );
                })}
              </select>
              <Button size="sm" variant="primary" onClick={applyBulkUpdate}>
                Apply
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onDuplicateSamples(Array.from(selectedIds));
                  setSelectedIds(new Set());
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => setConfirmBulkDelete(true)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </Button>
            </div>
          </div>
        )}

        {bulkCalNotice && (
          <div className="px-3 py-1.5 bg-[#FFFBEB] border-b border-[#FDE68A] flex items-center justify-between gap-2 text-[11.5px] text-[#92400E]">
            <span>{bulkCalNotice}</span>
            <button
              type="button"
              onClick={() => setBulkCalNotice(null)}
              className="text-[11px] font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Live Verified Analytical Summary Strip (reuses verified OLS & replicate engines — strictly read-only) */}
        <div
          data-testid="analytical-live-summary-strip"
          className="px-2.5 py-1.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11.5px]"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] shrink-0">
              Derived (Live)
            </span>
            {activeCalDataset && calibrationAnalysis?.regression.value ? (
              <button
                type="button"
                data-testid="analytical-cal-summary-link"
                onClick={() => onSwitchAnalyticalTab?.('calibration')}
                title="Exploratory OLS calibration summary (click to inspect Calibration standards and residuals)"
                className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#374151] hover:text-[#0F52BA] cursor-pointer"
              >
                <span className="text-[#6B7280]">
                  OLS {activeCalDataset.calibrationId}:
                </span>
                <span>
                  m ={' '}
                  <strong className="font-semibold text-[#111827]">
                    {formatScientificNumber(
                      calibrationAnalysis.regression.value.slope,
                      2
                    )}
                  </strong>
                </span>
                <span>
                  R² ={' '}
                  <strong className="font-semibold text-[#111827]">
                    {formatScientificNumber(
                      calibrationAnalysis.regression.value.rSquared,
                      4
                    )}
                  </strong>
                </span>
                {calibrationAnalysis.regression.value.standardErrorOfEstimate !==
                  null && (
                  <span className="hidden xl:inline text-[#6B7280]">
                    SEE ={' '}
                    {formatScientificNumber(
                      calibrationAnalysis.regression.value
                        .standardErrorOfEstimate,
                      2
                    )}
                  </span>
                )}
              </button>
            ) : (
              <span className="font-mono text-[#6B7280]">
                OLS Calibration: pending
              </span>
            )}
            <span className="font-mono tabular-nums text-[#374151]">
              <span className="text-[#6B7280]">Samples</span>{' '}
              <strong className="font-semibold text-[#111827]">
                {liveSampleCounts.validCount}
              </strong>
              /{liveSampleCounts.totalCount}
            </span>
            {liveSampleCounts.qualifiedCount > 0 && (
              <span className="font-mono text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-1.5 py-0.5 rounded-[3px]">
                {liveSampleCounts.qualifiedCount} qualified (&lt;LOD/&lt;LOQ/ND)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {liveReplicateGroups.length > 0 && (
              <button
                type="button"
                data-testid="analytical-replicates-toggle"
                aria-expanded={showReplicatesDrawer}
                onClick={() => setShowReplicatesDrawer((v) => !v)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border border-[#D1D5DB] bg-white text-[11px] font-medium text-[#374151] hover:text-[#111827] hover:border-[#9CA3AF] cursor-pointer"
              >
                {showReplicatesDrawer ? (
                  <ChevronDown className="w-3 h-3" strokeWidth={1.75} />
                ) : (
                  <ChevronRight className="w-3 h-3" strokeWidth={1.75} />
                )}
                <span>Replicates ({liveReplicateGroups.length})</span>
              </button>
            )}
            {onSwitchAnalyticalTab && (
              <div className="inline-flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => onSwitchAnalyticalTab('calibration')}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Calibration
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchAnalyticalTab('dilutions')}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Dilutions
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchAnalyticalTab('figures')}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Figure
                </button>
              </div>
            )}
            {onNavigateToContext &&
              (experiment.uncertaintyRecords?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToContext({
                      module: 'research-analytics',
                      analyticsTab: 'uncertainty',
                    })
                  }
                  className="inline-flex items-center gap-0.5 text-[11px] text-[#0F52BA] hover:underline cursor-pointer"
                >
                  <span>
                    Uncertainty ({experiment.uncertaintyRecords?.length ?? 0})
                  </span>
                  <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
                </button>
              )}
          </div>
        </div>

        {/* Expandable Inline Analytical Replicates Summary Drawer */}
        {showReplicatesDrawer && liveReplicateGroups.length > 0 && (
          <div
            data-testid="analytical-replicates-drawer"
            className="border-b border-[#E5E7EB] bg-white px-3 py-2 overflow-x-auto"
          >
            <table className="w-full text-[11.5px] border-collapse">
              <thead>
                <tr className="text-left text-[10.5px] font-semibold text-[#6B7280] border-b border-[#E5E7EB]">
                  <th className="py-1 pr-3">Sample</th>
                  <th className="py-1 px-2">Analyte</th>
                  <th className="py-1 px-2">Stage</th>
                  <th className="py-1 px-2 text-right">n</th>
                  <th className="py-1 px-2 text-right">Mean Conc. ± SD</th>
                  <th className="py-1 pl-2 text-right">%RSD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] font-mono tabular-nums text-[#374151]">
                {liveReplicateGroups.map((g) => (
                  <tr key={g.groupKey}>
                    <td className="py-1 pr-3 font-medium text-[#111827]">
                      {g.sampleId}
                    </td>
                    <td className="py-1 px-2">{g.analyte}</td>
                    <td className="py-1 px-2 font-sans text-[#4B5563]">
                      {g.stage}
                    </td>
                    <td className="py-1 px-2 text-right">{g.includedCount}</td>
                    <td className="py-1 px-2 text-right">
                      {g.concStats.status === 'incompatible_units' ? (
                        <span className="text-[#92400E]">Mixed units</span>
                      ) : g.concStats.value?.mean !== null &&
                        g.concStats.value?.mean !== undefined ? (
                        `${formatScientificNumber(g.concStats.value.mean, 3)}${
                          g.concStats.value.sampleStdDev !== null
                            ? ` ± ${formatScientificNumber(
                                g.concStats.value.sampleStdDev,
                                3
                              )}`
                            : ''
                        } ${g.concStats.unit}`
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-1 pl-2 text-right">
                      {g.concStats.value?.rsdPercent !== null &&
                      g.concStats.value?.rsdPercent !== undefined
                        ? `${formatScientificNumber(
                            g.concStats.value.rsdPercent,
                            1
                          )}%`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Transient Compact Grid Feedback Bar */}
        {grid.feedback && (
          <div
            role={grid.feedback.tone === 'error' ? 'alert' : 'status'}
            className={`px-3 py-1.5 border-b text-[11.5px] flex items-center justify-between gap-2 ${
              grid.feedback.tone === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : grid.feedback.tone === 'warning'
                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                  : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
            }`}
          >
            <span>{grid.feedback.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {grid.feedback.canUndo && grid.canUndo && (
                <button
                  type="button"
                  onClick={grid.triggerUndo}
                  className="font-medium underline cursor-pointer"
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={grid.dismissFeedback}
                className="text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Accessible Screen-Reader Announcements for Range Selection & Clipboard */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {grid.liveAnnouncement}
        </div>

        {/* Main Scrollable Table with Sticky Header & Sticky Sample ID */}
        <div
          ref={gridContainerRef}
          role="region"
          aria-label="Analytical sample measurements table"
          onKeyDown={grid.handleGridKeyDown}
          onCopy={grid.handleGridCopy}
          onPaste={grid.handleGridPaste}
          className="overflow-x-auto max-h-[calc(100vh-225px)] min-h-[380px] overflow-y-auto scroll-pl-[180px]"
        >
          <table className="w-full text-[12px] border-collapse">
            <thead className="bg-[#F8F9FA] sticky top-0 z-20 border-b border-[#E5E7EB]">
              <tr className="text-left text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                <th scope="col" className="px-2.5 py-2 w-8 sticky left-0 bg-[#F8F9FA] z-30">
                  <input
                    type="checkbox"
                    aria-label="Select all visible sample rows"
                    checked={
                      paginated.length > 0 &&
                      paginated.every((r) => selectedIds.has(r.id))
                    }
                    onChange={toggleSelectAllPage}
                  />
                </th>
                <th scope="col" className="px-2 py-2 sticky left-8 bg-[#F8F9FA] z-30 border-r border-[#E5E7EB] shadow-[2px_0_6px_-3px_rgba(0,0,0,0.08)] min-w-[140px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('sampleId')}
                    className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                  >
                    Sample ID <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                {visibleCols.parentSample && (
                  <th
                    scope="col"
                    className="px-2 py-2 min-w-[148px] whitespace-nowrap"
                    title="Shared parent or batch sample identifier used to pair Initial (C_i) and Final (C_f) aliquots"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort('parentSample')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                    >
                      Parent / Batch Sample ID <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                )}
                {visibleCols.trial && (
                  <th scope="col" className="px-2 py-2 min-w-[74px] whitespace-nowrap">
                    Trial
                  </th>
                )}
                {visibleCols.component && (
                  <th scope="col" className="px-2 py-2 min-w-[78px] whitespace-nowrap">
                    Comp.
                  </th>
                )}
                {visibleCols.analyte && (
                  <th scope="col" className="px-2 py-2 min-w-[70px]">Analyte</th>
                )}
                {visibleCols.stage && (
                  <th scope="col" className="px-2 py-2 min-w-[125px]">Stage</th>
                )}
                {visibleCols.replicate && (
                  <th scope="col" className="px-2 py-2 min-w-[60px]">Rep</th>
                )}
                {visibleCols.conc && (
                  <th scope="col" className="px-2 py-2 text-right min-w-[125px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('reportedConc')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer whitespace-nowrap"
                    >
                      Reported Conc. ({concHeaderUnit}){' '}
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                )}
                {visibleCols.qualifier && (
                  <th scope="col" className="px-2 py-2 min-w-[155px]">Value Qualifier / Limit</th>
                )}
                {visibleCols.signal && (
                  <th scope="col" className="px-2 py-2 text-right min-w-[110px] whitespace-nowrap">
                    Raw Signal ({signalHeaderUnit})
                  </th>
                )}
                {visibleCols.dilution && (
                  <th scope="col" className="px-2 py-2 text-right min-w-[76px]">Dil. (×)</th>
                )}
                {visibleCols.valueBasis && (
                  <th scope="col" className="px-2 py-2 min-w-[165px]">Value Basis</th>
                )}
                {visibleCols.calibration && (
                  <th scope="col" className="px-2 py-2 min-w-[140px]">Calibration</th>
                )}
                {visibleCols.flag && (
                  <th scope="col" className="px-2 py-2 min-w-[130px]">Instrument Flag</th>
                )}
                {visibleCols.quality && (
                  <th scope="col" className="px-2 py-2 min-w-[112px]">Quality</th>
                )}
                {visibleCols.notes && (
                  <th scope="col" className="px-2 py-2 min-w-[170px]">
                    Exclusion Reason / Notes
                  </th>
                )}
                {visibleCols.provenance && (
                  <th scope="col" className="px-2 py-2">Provenance</th>
                )}
                <th scope="col" className="px-2 py-2 w-8"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={18} className="px-4 py-8 text-center text-[#6B7280]">
                    No sample measurements match the active filters.
                  </td>
                </tr>
              ) : (
                paginated.map((row, rowIndex) => {
                  const isExcluded = row.qualityStatus === 'excluded_by_user';
                  const isSelected = selectedIds.has(row.id);
                  const assignedCal = row.calibrationDatasetId
                    ? session.calibrationDatasets.find(
                        (c) => c.id === row.calibrationDatasetId
                      ) ?? null
                    : null;
                  const assignedCalCompat = assignedCal
                    ? isCalibrationCompatibleWithSample(
                        assignedCal,
                        row,
                        session.analytes
                      )
                    : null;
                  const hasCalMismatch = Boolean(
                    assignedCalCompat && !assignedCalCompat.compatible
                  );
                  const effectiveQualifier =
                    resolveEffectiveMeasurementQualifier(row);

                  const cellState = (colId: string) => {
                    const colIdx = colIndexMap.get(colId) ?? -1;
                    const isActive =
                      grid.activeCell?.rowId === row.id &&
                      grid.activeCell?.colId === colId;
                    const isInSelection = isCellInNormalizedSelection(
                      rowIndex,
                      colIdx,
                      grid.normalizedSelection
                    );
                    const isEditing =
                      grid.editingCell?.rowId === row.id &&
                      grid.editingCell?.colId === colId;
                    return { isActive, isSelected: isInSelection, isEditing };
                  };

                  const isHighlighted = Boolean(
                    highlightRecordId && row.id === highlightRecordId
                  );
                  const linkedSurvey = surveyLinkByInstrumentId.get(row.id) ?? null;

                  return (
                    <tr
                      key={row.id}
                      data-row-id={row.id}
                      className={
                        isHighlighted
                          ? 'bg-[#EFF6FF] ring-1 ring-inset ring-[#93C5FD]'
                          : isSelected
                            ? 'bg-[#EFF6FF]/60'
                            : isExcluded
                              ? 'bg-[#F9FAFB] opacity-75'
                              : 'hover:bg-[#F8F9FA]'
                      }
                    >
                      <td
                        className={`px-2.5 py-1.5 sticky left-0 z-10 ${
                          isHighlighted ? 'bg-[#EFF6FF]' : 'bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select sample ${row.sampleId}`}
                          checked={isSelected}
                          onChange={(e) => {
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(row.id);
                              else next.delete(row.id);
                              return next;
                            });
                          }}
                        />
                      </td>
                      {(() => {
                        const st = cellState('sampleId');
                        return (
                          <SpreadsheetCell
                            rowId={row.id}
                            colId="sampleId"
                            ariaLabel={`Sample ID for ${row.sampleId}`}
                            isActive={st.isActive}
                            isSelected={st.isSelected}
                            isEditing={st.isEditing}
                            mono
                            stickyLeftClass="sticky left-8 bg-white z-10 border-r border-[#E5E7EB] shadow-[2px_0_6px_-3px_rgba(0,0,0,0.08)]"
                            editDraft={grid.editDraft}
                            editError={st.isEditing ? grid.editError : null}
                            onEditDraftChange={grid.setEditDraft}
                            onMouseDown={grid.startPointerSelection}
                            onMouseEnter={grid.extendPointerSelection}
                            onDoubleClick={grid.beginEdit}
                            onCommitEdit={() => grid.commitEdit('stay')}
                          >
                            <div className="min-h-[28px] flex flex-col justify-center px-1.5">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono font-medium text-[#111827] truncate">
                                  {row.sampleId || '—'}
                                </span>
                                {linkedSurvey && onNavigateToContext && (
                                  <button
                                    type="button"
                                    data-testid={`jump-to-survey-${row.id}`}
                                    title={`View linked Survey row ${linkedSurvey.surveySampleId} (${linkedSurvey.surveyDatasetCode} · ${linkedSurvey.stage})`}
                                    onClick={() =>
                                      onNavigateToContext({
                                        module: 'uptake-survey',
                                        surveyDatasetId:
                                          linkedSurvey.surveyDatasetId,
                                        surveyTab: 'data',
                                        highlightRecordId:
                                          linkedSurvey.surveyMeasurementId,
                                      })
                                    }
                                    className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[10px] font-mono rounded-[3px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#0F52BA] hover:bg-[#DBEAFE] shrink-0 cursor-pointer"
                                  >
                                    <span>{linkedSurvey.surveySampleId}</span>
                                    <ArrowUpRight
                                      className="w-2.5 h-2.5"
                                      strokeWidth={1.75}
                                    />
                                  </button>
                                )}
                              </div>
                              {((!visibleCols.flag &&
                                row.instrumentFlag?.trim()) ||
                                (!visibleCols.valueBasis &&
                                  row.reportedValueBasis ===
                                    'already_dilution_corrected') ||
                                (!visibleCols.calibration && hasCalMismatch) ||
                                (!visibleCols.notes &&
                                  isExcluded &&
                                  row.exclusionReason?.trim())) && (
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  {!visibleCols.flag &&
                                    row.instrumentFlag?.trim() && (
                                      <span
                                        title={`Instrument flag: ${row.instrumentFlag}`}
                                        className="text-[10px] font-mono px-1 rounded-[3px] bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]"
                                      >
                                        {row.instrumentFlag}
                                      </span>
                                    )}
                                  {!visibleCols.valueBasis &&
                                    row.reportedValueBasis ===
                                      'already_dilution_corrected' && (
                                      <span
                                        title="Value basis: already dilution corrected"
                                        className="text-[10px] font-mono px-1 rounded-[3px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF]"
                                      >
                                        Pre-corr.
                                      </span>
                                    )}
                                  {!visibleCols.calibration && hasCalMismatch && (
                                    <span
                                      title={
                                        assignedCalCompat?.reason ??
                                        'Calibration analyte mismatch'
                                      }
                                      className="text-[10px] font-mono px-1 rounded-[3px] bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
                                    >
                                      Cal. mismatch
                                    </span>
                                  )}
                                  {!visibleCols.notes &&
                                    isExcluded &&
                                    row.exclusionReason?.trim() && (
                                      <span
                                        title={row.exclusionReason}
                                        className="text-[10px] px-1 rounded-[3px] bg-[#F3F4F6] border border-[#E5E7EB] text-[#4B5563]"
                                      >
                                        Excluded note
                                      </span>
                                    )}
                                </div>
                              )}
                            </div>
                          </SpreadsheetCell>
                        );
                      })()}
                      {visibleCols.parentSample &&
                        (() => {
                          const st = cellState('parentSample');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="parentSample"
                              ariaLabel={`Parent or Batch Sample ID for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              mono
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div className="h-7 px-1.5 flex items-center font-mono text-[11.5px] truncate">
                                {row.linkedSurveySampleId?.trim() ? (
                                  <span className="text-[#111827] truncate">
                                    {row.linkedSurveySampleId}
                                  </span>
                                ) : (
                                  <span className="text-[#9CA3AF]">—</span>
                                )}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.trial &&
                        (() => {
                          const st = cellState('trial');
                          const trialLabel = trialLabelByRowId.get(row.id) ?? '';
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="trial"
                              ariaLabel={`Linked synthesis trial for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              isReadOnly
                              mono
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <div
                                className="h-7 px-1.5 flex items-center bg-[#F8FAFC] font-mono text-[11px] text-[#374151] truncate"
                                title={
                                  trialLabel
                                    ? `Associated with ${trialLabel}`
                                    : 'Not linked to a synthesis trial'
                                }
                              >
                                {trialLabel ? (
                                  <span className="px-1 py-0.5 rounded-[3px] bg-white border border-[#E2E8F0] text-[#1E3A8A] truncate">
                                    {trialLabel}
                                  </span>
                                ) : (
                                  <span className="text-[#9CA3AF]">—</span>
                                )}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.component &&
                        (() => {
                          const st = cellState('component');
                          const compLabel = componentLabelByRowId.get(row.id) ?? '';
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="component"
                              ariaLabel={`Linked metal component for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              isReadOnly
                              mono
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <div
                                className="h-7 px-1.5 flex items-center bg-[#F8FAFC] font-mono text-[11px] text-[#374151] truncate"
                                title={
                                  compLabel
                                    ? `Linked component: ${compLabel}`
                                    : 'Not linked to a synthesis metal component'
                                }
                              >
                                {compLabel || <span className="text-[#9CA3AF]">—</span>}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.analyte &&
                        (() => {
                          const st = cellState('analyte');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="analyte"
                              ariaLabel={`Analyte for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              mono
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div className="h-7 px-1.5 flex items-center font-mono text-[#111827] truncate">
                                {row.analyte || '—'}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.stage &&
                        (() => {
                          const st = cellState('stage');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="stage"
                              ariaLabel={`Stage for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <select
                                aria-label={`Stage for ${row.sampleId}`}
                                value={row.stage}
                                onFocus={() =>
                                  grid.selectCell(
                                    { rowId: row.id, colId: 'stage' },
                                    false
                                  )
                                }
                                onChange={(e) =>
                                  grid.commitDirectFieldChange(
                                    row.id,
                                    'stage',
                                    e.target.value
                                  )
                                }
                                className="h-7 px-1.5 text-[11.5px] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[4px] w-full min-w-[110px] scroll-ml-[160px]"
                              >
                                {SAMPLE_STAGES.map((stOpt) => (
                                  <option key={stOpt} value={stOpt}>
                                    {stOpt}
                                  </option>
                                ))}
                              </select>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.replicate &&
                        (() => {
                          const st = cellState('replicate');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="replicate"
                              ariaLabel={`Replicate ID for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              mono
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div className="h-7 px-1.5 flex items-center font-mono text-[#111827]">
                                {row.replicateId || '—'}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.conc &&
                        (() => {
                          const st = cellState('conc');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="conc"
                              ariaLabel={`Reported concentration for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              align="right"
                              mono
                              editInputMode="text"
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div className="space-y-0.5">
                                <div className="h-7 px-1.5 flex items-center justify-end gap-1 font-mono tabular-nums">
                                  <span
                                    className={
                                      row.reportedConc !== null
                                        ? 'text-[#111827]'
                                        : 'text-[#9CA3AF]'
                                    }
                                  >
                                    {row.reportedConc !== null
                                      ? String(row.reportedConc)
                                      : '—'}
                                  </span>
                                  <span className="text-[10.5px] text-[#6B7280] shrink-0">
                                    {row.concUnit}
                                  </span>
                                </div>
                                {row.reportedConc === null &&
                                  row.originalValueToken && (
                                    <div className="text-right">
                                      <span className="text-[10px] font-mono text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-1 rounded-[3px] inline-block">
                                        Token: {row.originalValueToken}
                                      </span>
                                    </div>
                                  )}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.qualifier &&
                        (() => {
                          const st = cellState('qualifier');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="qualifier"
                              ariaLabel={`Value qualifier for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <div className="space-y-1">
                                <select
                                  aria-label={`Value qualifier for ${row.sampleId}`}
                                  value={effectiveQualifier}
                                  onFocus={() =>
                                    grid.selectCell(
                                      { rowId: row.id, colId: 'qualifier' },
                                      false
                                    )
                                  }
                                  onChange={(e) =>
                                    grid.commitDirectFieldChange(
                                      row.id,
                                      'qualifier',
                                      e.target.value
                                    )
                                  }
                                  className="h-7 px-1.5 text-[11px] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[4px] w-full scroll-ml-[160px]"
                                >
                                  {(
                                    Object.keys(
                                      MEASUREMENT_QUALIFIER_LABELS
                                    ) as MeasurementValueQualifier[]
                                  ).map((qKey) => (
                                    <option key={qKey} value={qKey}>
                                      {MEASUREMENT_QUALIFIER_LABELS[qKey]}
                                    </option>
                                  ))}
                                </select>
                                {(effectiveQualifier === 'below_lod' ||
                                  effectiveQualifier === 'below_loq') && (
                                  <div
                                    data-grid-embedded="true"
                                    className="flex items-center gap-1 text-[10px] font-mono text-[#6B7280]"
                                  >
                                    <span>
                                      {row.suppliedLimitType ||
                                        (effectiveQualifier === 'below_loq'
                                          ? 'LOQ'
                                          : 'LOD')}
                                      :
                                    </span>
                                    <InlineSuppliedLimitInput
                                      row={row}
                                      effectiveQualifier={effectiveQualifier}
                                      onCommit={grid.commitCustomRowPatch}
                                      onInvalid={grid.reportValidationError}
                                    />
                                    <span>
                                      {row.suppliedLimitUnit || row.concUnit}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.signal &&
                        (() => {
                          const st = cellState('signal');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="signal"
                              ariaLabel={`Raw signal for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              align="right"
                              mono
                              editInputMode="decimal"
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div
                                className={`h-7 px-1.5 flex items-center justify-end font-mono tabular-nums ${
                                  row.rawSignal !== null
                                    ? 'text-[#111827]'
                                    : 'text-[#9CA3AF]'
                                }`}
                              >
                                {row.rawSignal !== null
                                  ? String(row.rawSignal)
                                  : '—'}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.dilution &&
                        (() => {
                          const st = cellState('dilution');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="dilution"
                              ariaLabel={`Dilution factor for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              align="right"
                              mono
                              editInputMode="decimal"
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div
                                className={`h-7 px-1.5 flex items-center justify-end font-mono tabular-nums ${
                                  row.dilutionFactor !== null
                                    ? 'text-[#111827]'
                                    : 'text-[#9CA3AF]'
                                }`}
                              >
                                {row.dilutionFactor !== null
                                  ? String(row.dilutionFactor)
                                  : '—'}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.valueBasis &&
                        (() => {
                          const st = cellState('valueBasis');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="valueBasis"
                              ariaLabel={`Reported value basis for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <select
                                aria-label={`Reported value basis for ${row.sampleId}`}
                                value={row.reportedValueBasis ?? 'unspecified'}
                                onFocus={() =>
                                  grid.selectCell(
                                    { rowId: row.id, colId: 'valueBasis' },
                                    false
                                  )
                                }
                                onChange={(e) =>
                                  grid.commitDirectFieldChange(
                                    row.id,
                                    'valueBasis',
                                    e.target.value
                                  )
                                }
                                className="h-7 px-1.5 text-[11px] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[4px] w-full min-w-[155px]"
                              >
                                <option value="as_measured_diluted">
                                  As-Measured (Diluted)
                                </option>
                                <option value="already_dilution_corrected">
                                  Already Corrected
                                </option>
                                <option value="unspecified">Unspecified</option>
                              </select>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.calibration &&
                        (() => {
                          const st = cellState('calibration');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="calibration"
                              ariaLabel={`Calibration dataset for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <select
                                aria-label={`Calibration dataset for ${row.sampleId}`}
                                title={
                                  hasCalMismatch
                                    ? assignedCalCompat?.reason ??
                                      'Calibration analyte mismatch'
                                    : undefined
                                }
                                value={row.calibrationDatasetId ?? ''}
                                onFocus={() =>
                                  grid.selectCell(
                                    { rowId: row.id, colId: 'calibration' },
                                    false
                                  )
                                }
                                onChange={(e) =>
                                  grid.commitDirectFieldChange(
                                    row.id,
                                    'calibration',
                                    e.target.value
                                  )
                                }
                                className={`h-7 px-1.5 text-[11px] rounded-[4px] w-full min-w-[130px] border ${
                                  hasCalMismatch
                                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                                    : 'bg-[#F3F4F6] border-[#E5E7EB]'
                                }`}
                              >
                                <option value="">— None —</option>
                                {session.calibrationDatasets
                                  .filter((c) => {
                                    if (c.id === row.calibrationDatasetId) {
                                      return true;
                                    }
                                    return isCalibrationCompatibleWithSample(
                                      c,
                                      row,
                                      session.analytes
                                    ).compatible;
                                  })
                                  .map((c) => {
                                    const compat =
                                      isCalibrationCompatibleWithSample(
                                        c,
                                        row,
                                        session.analytes
                                      );
                                    return (
                                      <option key={c.id} value={c.id}>
                                        {compat.compatible ? '' : '[Mismatch] '}
                                        {c.calibrationId}
                                        {compat.calibrationAnalyteLabel
                                          ? ` (${compat.calibrationAnalyteLabel})`
                                          : ''}
                                      </option>
                                    );
                                  })}
                              </select>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.flag &&
                        (() => {
                          const st = cellState('flag');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="flag"
                              ariaLabel={`Instrument flag for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              mono
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div
                                className={`h-7 px-1.5 flex items-center font-mono truncate ${
                                  row.instrumentFlag
                                    ? 'text-[#92400E]'
                                    : 'text-[#9CA3AF]'
                                }`}
                              >
                                {row.instrumentFlag || '—'}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.quality &&
                        (() => {
                          const st = cellState('quality');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="quality"
                              ariaLabel={`Quality status for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <select
                                aria-label={`Quality status for ${row.sampleId}`}
                                value={row.qualityStatus}
                                onFocus={() =>
                                  grid.selectCell(
                                    { rowId: row.id, colId: 'quality' },
                                    false
                                  )
                                }
                                onChange={(e) =>
                                  grid.commitDirectFieldChange(
                                    row.id,
                                    'quality',
                                    e.target.value
                                  )
                                }
                                className="h-7 px-1.5 text-[11.5px] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[4px] min-w-[100px]"
                              >
                                <option value="valid">Valid</option>
                                <option value="flagged">Flagged</option>
                                <option value="excluded_by_user">
                                  Excluded
                                </option>
                                <option value="pending">Pending</option>
                              </select>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.notes &&
                        (() => {
                          const st = cellState('notes');
                          const displayNote = isExcluded
                            ? row.exclusionReason ?? ''
                            : row.notes;
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="notes"
                              ariaLabel={
                                isExcluded
                                  ? `Exclusion reason for ${row.sampleId}`
                                  : `Notes for ${row.sampleId}`
                              }
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={st.isEditing}
                              editDraft={grid.editDraft}
                              editError={st.isEditing ? grid.editError : null}
                              onEditDraftChange={grid.setEditDraft}
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                              onDoubleClick={grid.beginEdit}
                              onCommitEdit={() => grid.commitEdit('stay')}
                            >
                              <div
                                className={`h-7 px-1.5 flex items-center truncate max-w-[220px] ${
                                  displayNote
                                    ? 'text-[#374151]'
                                    : 'text-[#9CA3AF]'
                                }`}
                                title={displayNote || undefined}
                              >
                                {displayNote ||
                                  (isExcluded
                                    ? 'Document exclusion reason...'
                                    : '—')}
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      {visibleCols.provenance &&
                        (() => {
                          const st = cellState('provenance');
                          return (
                            <SpreadsheetCell
                              rowId={row.id}
                              colId="provenance"
                              ariaLabel={`Provenance for ${row.sampleId}`}
                              isActive={st.isActive}
                              isSelected={st.isSelected}
                              isEditing={false}
                              isReadOnly
                              onMouseDown={grid.startPointerSelection}
                              onMouseEnter={grid.extendPointerSelection}
                            >
                              <div className="h-7 px-1 flex items-center">
                                <ProvenanceIndicator
                                  provenance={row.provenance}
                                />
                              </div>
                            </SpreadsheetCell>
                          );
                        })()}
                      <td className="px-2 py-1.5 text-right">
                        <button
                          type="button"
                          aria-label={`Delete sample ${row.sampleId}`}
                          onClick={() => onDeleteSample(row.id)}
                          className="p-1 text-[#6B7280] hover:text-[#991B1B] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Compact Pagination Footer */}
        <div className="px-3 py-1.5 border-t border-[#E5E7EB] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280]">
          <span className="font-mono tabular-nums">
            {paginated.length} / {filtered.length} samples
            {filtered.length !== session.sampleMeasurements.length
              ? ` (${session.sampleMeasurements.length} total)`
              : ''}
          </span>
          <div className="flex items-center gap-2">
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-6 px-1.5 text-[11px] font-mono bg-white border border-[#E5E7EB] rounded-[4px]"
            >
              <option value={25}>25/pg</option>
              <option value={50}>50/pg</option>
              <option value={100}>100/pg</option>
              <option value={0}>All</option>
            </select>
            {pageSize > 0 && filtered.length > pageSize && (
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="font-mono px-1">
                  {safePage}/{totalPages}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </Panel>

      {/* Collapsible Survey <-> Analytical Linkage Workspace */}
      <Panel>
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowLinkagePanel((v) => !v)}
            aria-expanded={showLinkagePanel}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#111827] hover:text-[#0F52BA] cursor-pointer"
          >
            {showLinkagePanel ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#6B7280]" />
            )}
            <span>Survey–Analytical Linkage ({surveyLinkRows.length} linked)</span>
            {matchSuggestions.length > 0 && (
              <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[4px] bg-[#EFF6FF] text-[#0F52BA] border border-[#BFDBFE]">
                {matchSuggestions.length} suggested
              </span>
            )}
          </button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              triggerFileDownload(
                exportMeasurementLinkageCsv(experiment),
                `${experiment.experimentId}-measurement-linkage.csv`,
                'text/csv;charset=utf-8'
              )
            }
          >
            <Download className="w-3.5 h-3.5" />
            Linkage CSV
          </Button>
        </div>

        {showLinkagePanel && (
        <div className="p-3 border-t border-[#E5E7EB] space-y-3">
          {/* Manual Association Controls */}
          <div className="p-3 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
            <div className="min-w-0">
              <label
                htmlFor="manual-link-sample"
                className="block text-[10.5px] uppercase text-[#4B5563] font-medium mb-1"
              >
                Analytical Sample ({session.sessionId})
              </label>
              <select
                id="manual-link-sample"
                value={manualSampleId}
                onChange={(e) => setManualSampleId(e.target.value)}
                className={`${inputBaseClass} bg-white`}
              >
                <option value="">— Select Analytical Sample —</option>
                {session.sampleMeasurements
                  .filter((m) => m.stage === 'Initial' || m.stage === 'Final')
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.sampleId} ({m.stage}, {m.reportedConc ?? '—'} {m.concUnit})
                    </option>
                  ))}
              </select>
            </div>
            <div className="min-w-0">
              <label
                htmlFor="manual-link-survey"
                className="block text-[10.5px] uppercase text-[#4B5563] font-medium mb-1"
              >
                Target Survey Measurement
              </label>
              <select
                id="manual-link-survey"
                value={manualSurveyId}
                onChange={(e) => setManualSurveyId(e.target.value)}
                className={`${inputBaseClass} bg-white`}
              >
                <option value="">— Select Survey Row —</option>
                {allSurveyEntries.map((e) => (
                  <option key={e.measurement.id} value={e.measurement.id}>
                    {e.datasetCode} · {e.measurement.sampleId} ({e.measurement.replicateId})
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label
                htmlFor="manual-link-stage"
                className="block text-[10.5px] uppercase text-[#4B5563] font-medium mb-1"
              >
                Link Slot
              </label>
              <select
                id="manual-link-stage"
                value={manualStage}
                onChange={(e) =>
                  setManualStage(e.target.value as 'Initial' | 'Final')
                }
                className={`${inputBaseClass} bg-white`}
              >
                <option value="Initial">Initial Concentration (C₀)</option>
                <option value="Final">Final Concentration (Cf)</option>
              </select>
            </div>
            <Button
              size="md"
              variant="primary"
              disabled={!manualSampleId || !manualSurveyId}
              onClick={handleManualLink}
            >
              <Link2 className="w-3.5 h-3.5" />
              Confirm Link
            </Button>
          </div>

          {/* Exact-ID Match Suggestions */}
          {matchSuggestions.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#4B5563]">
                Suggested Exact-ID Matches (Requires Explicit Confirmation)
              </div>
              <div className="space-y-1.5">
                {matchSuggestions.map((sug) => (
                  <div
                    key={sug.instrumentMeasurementId}
                    className="px-3 py-2 bg-[#EFF6FF]/50 border border-[#BFDBFE] rounded-[6px] flex flex-wrap items-center justify-between gap-2 text-[12px]"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#111827]">
                        {sug.instrumentSampleId}
                      </span>{' '}
                      ({sug.instrumentStage}) matches{' '}
                      {sug.candidateMatches.length} survey record(s)
                      {sug.isAmbiguous && (
                        <span className="ml-1.5 text-[#92400E] font-medium">
                          (Ambiguous — select exact target)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sug.candidateMatches.map((cand) => (
                        <Button
                          key={`${cand.surveyDatasetId}-${cand.surveyMeasurementId}`}
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            onLinkToSurvey({
                              surveyDatasetId: cand.surveyDatasetId,
                              surveyMeasurementId: cand.surveyMeasurementId,
                              stage: cand.targetStage,
                              instrumentMeasurementId: sug.instrumentMeasurementId,
                            })
                          }
                        >
                          <Link2 className="w-3 h-3" />
                          Link → {cand.surveyDatasetCode} / {cand.surveySampleId}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Linked Records & Discrepancy Inspection Table */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Confirmed survey and analytical measurement links table"
            className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]"
          >
            <table className="w-full text-[12px] border-collapse">
              <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB]">
                <tr className="text-left text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                  <th scope="col" className="px-3 py-2">Survey Record</th>
                  <th scope="col" className="px-3 py-2">Stage</th>
                  <th scope="col" className="px-3 py-2">Linked Analytical Sample</th>
                  <th scope="col" className="px-3 py-2 text-right">Survey Conc (ppm)</th>
                  <th scope="col" className="px-3 py-2 text-right">Analytical Eff. (ppm)</th>
                  <th scope="col" className="px-3 py-2">Status / Discrepancy</th>
                  <th scope="col" className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {surveyLinkRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-5 text-center text-[#6B7280]">
                      No confirmed survey-to-analytical links exist yet.
                    </td>
                  </tr>
                ) : (
                  surveyLinkRows.map((lr) => (
                    <tr
                      key={`${lr.surveyDatasetId}-${lr.surveyMeasurementId}-${lr.stage}`}
                    >
                      <td className="px-3 py-1.5 font-mono">
                        {lr.surveyDatasetCode} / {lr.surveySampleId}
                      </td>
                      <td className="px-3 py-1.5">{lr.stage}</td>
                      <td className="px-3 py-1.5 font-mono">
                        {lr.sourceUnavailable ? (
                          <span className="text-[#991B1B]">
                            Source unavailable ({lr.linkedId})
                          </span>
                        ) : (
                          lr.linkedSampleId
                        )}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-right tabular-nums">
                        {lr.surveyConcPpm !== null ? lr.surveyConcPpm.toFixed(2) : '—'}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-right tabular-nums">
                        {lr.linkedEffectiveConcPpm !== null
                          ? lr.linkedEffectiveConcPpm.toFixed(2)
                          : '—'}
                      </td>
                      <td className="px-3 py-1.5">
                        {lr.status === 'aligned' ? (
                          <span className="text-[#065F46] font-medium">
                            {lr.statusLabel}
                          </span>
                        ) : lr.status === 'discrepancy' ? (
                          <span
                            title={lr.statusReason ?? undefined}
                            className="inline-flex items-center gap-1 text-[#92400E] font-medium"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {lr.statusLabel} (Δ ={' '}
                              {lr.discrepancyDeltaPpm !== null
                                ? `${lr.discrepancyDeltaPpm >= 0 ? '+' : ''}${lr.discrepancyDeltaPpm.toFixed(2)}`
                                : '—'}{' '}
                              ppm)
                            </span>
                          </span>
                        ) : lr.status === 'incompatible_measurements' ? (
                          <span
                            title={lr.statusReason ?? lr.conversionError ?? undefined}
                            className="text-[#991B1B] font-medium"
                          >
                            {lr.statusLabel}
                          </span>
                        ) : lr.status === 'review_required' ? (
                          <span
                            title={lr.statusReason ?? undefined}
                            className="text-[#991B1B] font-medium"
                          >
                            {lr.statusLabel}
                            {lr.sourceUnavailable ? ' (Source unavailable)' : ''}
                          </span>
                        ) : lr.status === 'incomplete_measurement' ? (
                          <span
                            title={lr.statusReason ?? undefined}
                            className="text-[#92400E]"
                          >
                            {lr.statusLabel}
                          </span>
                        ) : (
                          <span
                            title={lr.statusReason ?? undefined}
                            className="text-[#6B7280]"
                          >
                            {lr.statusLabel}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right space-x-1.5 whitespace-nowrap">
                        {onNavigateToContext && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              onNavigateToContext({
                                module: 'uptake-survey',
                                surveyDatasetId: lr.surveyDatasetId,
                                surveyTab: 'data',
                                highlightRecordId: lr.surveyMeasurementId,
                              })
                            }
                          >
                            <span>View in Survey</span>
                            <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
                          </Button>
                        )}
                        {(lr.hasDiscrepancy ||
                          lr.status === 'incomplete_measurement') &&
                          lr.linkedEffectiveConcPpm !== null && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                onApplyAnalyticalToSurvey({
                                  surveyDatasetId: lr.surveyDatasetId,
                                  surveyMeasurementId: lr.surveyMeasurementId,
                                  stage: lr.stage,
                                  effectiveConcPpm:
                                    lr.linkedEffectiveConcPpm as number,
                                })
                              }
                            >
                              Apply Analytical Value
                            </Button>
                          )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setPendingUnlink({
                              surveyDatasetId: lr.surveyDatasetId,
                              surveyMeasurementId: lr.surveyMeasurementId,
                              stage: lr.stage,
                              label: `${lr.surveySampleId} (${lr.stage})`,
                            })
                          }
                        >
                          <Unlink className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}
      </Panel>

      <InstrumentImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        session={session}
        activeAnalyte={activeAnalyte}
        knownSurveySampleIds={knownSurveySampleIds}
        templates={templates}
        onSaveTemplate={onSaveTemplate}
        onDeleteTemplate={onDeleteTemplate}
        onCommitImport={onAddSamplesBulk}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        title="Delete Selected Sample Measurements"
        message={`Delete ${selectedIds.size} selected analytical measurement row(s)? Any linked survey rows will explicitly flag those links as source unavailable.`}
        confirmLabel="Delete Selected"
        onConfirm={() => {
          onDeleteSamplesBulk(Array.from(selectedIds));
          setSelectedIds(new Set());
          setConfirmBulkDelete(false);
        }}
        onCancel={() => setConfirmBulkDelete(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingUnlink)}
        title="Remove Survey–Analytical Link"
        message={`Remove the analytical link on ${pendingUnlink?.label ?? 'this record'}? Existing recorded concentration numbers in both tables remain untouched.`}
        confirmLabel="Unlink Record"
        onConfirm={() => {
          if (pendingUnlink) {
            onUnlinkFromSurvey({
              surveyDatasetId: pendingUnlink.surveyDatasetId,
              surveyMeasurementId: pendingUnlink.surveyMeasurementId,
              stage: pendingUnlink.stage,
            });
          }
          setPendingUnlink(null);
        }}
        onCancel={() => setPendingUnlink(null)}
      />

      <PastePreviewModal
        preview={grid.pendingPaste}
        canAppendRows
        onConfirm={grid.confirmPendingPaste}
        onCancel={grid.cancelPendingPaste}
      />

      <ManualPasteDialog
        open={grid.manualPasteOpen}
        onSubmit={grid.handlePasteText}
        onClose={grid.closeManualPaste}
      />
    </div>
  );
}
