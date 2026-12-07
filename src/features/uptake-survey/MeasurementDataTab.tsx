'use client';

import { ScientificSurveyWorksheet } from './ScientificSurveyWorksheet';
import { projectSurveyDataset } from '../../domain/synthesis/surveyScientificProjection';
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
  RefreshCw,
  Search,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  ActiveModule,
  AnalyticalWorkspaceTab,
  DataProvenance,
  Experiment,
  InstrumentMeasurement,
  MeasurementQualityStatus,
  ResearchAnalyticsTab,
  SurveyDataset,
  SurveyMeasurement,
  SurveyWorkspaceTab,
} from '../../domain/models/types';
import {
  analyzeSurveyDataset,
  formatScientificNumber,
  planSurveyAnalyticalConcentrationSync,
  resolveSurveyAnalyticalLinks,
} from '../../domain/calculations/seaMath';
import {
  exportSurveyMeasurementsCsv,
  triggerFileDownload,
} from '../../services/import-export/backup';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Modal,
  PROVENANCE_LABELS,
  Panel,
  compactCellInputClass,
  formatQualityStatus,
  inputBaseClass,
} from '../../components/ui/Primitives';
import { CsvImportModal } from './CsvImportModal';
import { generateUuid } from '../../data/demo/demoWorkspace';
import { isCellInNormalizedSelection } from '../../domain/spreadsheet/spreadsheetEngine';
import {
  SurveyAdapterContext,
  buildVisibleSurveyGridColumns,
} from '../../domain/spreadsheet/tableAdapters';
import { useSpreadsheetGrid } from '../../components/spreadsheet/useSpreadsheetGrid';
import { SpreadsheetCell } from '../../components/spreadsheet/SpreadsheetCell';
import {
  ManualPasteDialog,
  PastePreviewModal,
} from '../../components/spreadsheet/PastePreviewModal';

type SortKey =
  | 'none'
  | 'sampleId'
  | 'sampleGroupId'
  | 'measuredInitialPh'
  | 'measuredFinalPh'
  | 'deltaPh'
  | 'recordedUptakeUmolM2'
  | 'qualityStatus';

type ColumnKey =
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

const SURVEY_COLS_STORAGE_KEY = 'sea-workbench-ui-cols-survey-v1';

const COMPACT_SURVEY_COLS: Record<ColumnKey, boolean> = {
  group: true,
  replicate: true,
  targetPh: false,
  initialPh: true,
  finalPh: true,
  deltaPh: true,
  initialConc: true,
  finalConc: true,
  mass: false,
  volume: false,
  uptake: true,
  analyticalLink: true,
  quality: true,
  provenance: false,
  notes: false,
};

const FULL_SURVEY_COLS: Record<ColumnKey, boolean> = {
  group: true,
  replicate: true,
  targetPh: true,
  initialPh: true,
  finalPh: true,
  deltaPh: true,
  initialConc: true,
  finalConc: true,
  mass: true,
  volume: true,
  uptake: true,
  analyticalLink: true,
  quality: true,
  provenance: true,
  notes: true,
};

function loadSurveyVisibleCols(): Record<ColumnKey, boolean> {
  if (typeof window === 'undefined') return { ...COMPACT_SURVEY_COLS };
  try {
    const raw = window.localStorage.getItem(SURVEY_COLS_STORAGE_KEY);
    if (!raw) return { ...COMPACT_SURVEY_COLS };
    const parsed = JSON.parse(raw) as Partial<Record<ColumnKey, unknown>>;
    const merged = { ...COMPACT_SURVEY_COLS };
    (Object.keys(COMPACT_SURVEY_COLS) as ColumnKey[]).forEach((k) => {
      if (typeof parsed[k] === 'boolean') merged[k] = parsed[k] as boolean;
    });
    return merged;
  } catch {
    return { ...COMPACT_SURVEY_COLS };
  }
}

const COLUMN_LABELS: Record<ColumnKey, string> = {
  group: 'Group ID',
  replicate: 'Replicate',
  targetPh: 'Target pHi (pH)',
  initialPh: 'pHi (pH)',
  finalPh: 'pHf (pH)',
  deltaPh: 'ΔpH (calc.)',
  initialConc: 'C₀ (ppm)',
  finalConc: 'Cf (ppm)',
  mass: 'Mass (mg)',
  volume: 'Vol. (mL)',
  uptake: 'Uptake',
  analyticalLink: 'Analytical Link',
  quality: 'Status',
  provenance: 'Provenance',
  notes: 'Notes',
};

const ROW_PROVENANCE_OPTIONS: DataProvenance[] = [
  'measured_experimental',
  'user_entered',
  'literature_reference',
  'theoretical_estimate',
  'synthetic_demo',
  'unavailable',
];

const QUALITY_OPTIONS: { value: MeasurementQualityStatus; label: string }[] = [
  { value: 'valid', label: 'Valid' },
  { value: 'flagged', label: 'Flagged' },
  { value: 'excluded_by_user', label: 'Excluded' },
  { value: 'pending', label: 'Pending' },
];

export function MeasurementDataTab({
  experiment,
  dataset,
  highlightRecordId,
  navigationNonce,
  onNavigateToContext,
  onSwitchSurveyTab,
  onAddRow,
  onAddRowsBulk,
  onDuplicateRows,
  onUpdateRow,
  onApplyRowPatches,
  onDeleteRow,
  onDeleteRowsBulk,
}: {
  experiment: Experiment;
  dataset: SurveyDataset;
  highlightRecordId?: string | null;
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
  onSwitchSurveyTab?: (tab: SurveyWorkspaceTab) => void;
  onAddRow: () => void;
  onAddRowsBulk: (rows: SurveyMeasurement[]) => void;
  onDuplicateRows: (rowIds: string[]) => void;
  onUpdateRow: (rowId: string, patch: Partial<SurveyMeasurement>) => void;
  onApplyRowPatches: (
    patches: Array<{ rowId: string; patch: Partial<SurveyMeasurement> }>
  ) => void;
  onDeleteRow: (rowId: string) => void;
  onDeleteRowsBulk: (rowIds: string[]) => void;
}) {
  const rows = dataset.measurements;
  const allAnalyticalRecords = useMemo(() => {
    const byId = new Map<string, InstrumentMeasurement>();
    for (const s of experiment.analyticalSessions ?? []) {
      for (const m of s.sampleMeasurements) {
        if (!byId.has(m.id)) byId.set(m.id, m);
      }
    }
    for (const m of experiment.instrumentMeasurements) {
      if (!byId.has(m.id)) byId.set(m.id, m);
    }
    return Array.from(byId.values());
  }, [experiment.analyticalSessions, experiment.instrumentMeasurements]);

  const analyticalSessionByRecordId = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of experiment.analyticalSessions ?? []) {
      for (const m of s.sampleMeasurements) {
        map.set(m.id, s.id);
      }
    }
    return map;
  }, [experiment.analyticalSessions]);

  const instrumentMeasurements = allAnalyticalRecords;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [qualityFilter, setQualityFilter] = useState<string>('ALL');
  const [provenanceFilter, setProvenanceFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('none');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [linkModalRowId, setLinkModalRowId] = useState<string | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [showReplicatesDrawer, setShowReplicatesDrawer] = useState(false);
  const [exclusionModalRowId, setExclusionModalRowId] = useState<string | null>(
    null
  );
  const [exclusionReasonDraft, setExclusionReasonDraft] = useState('');

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>(
    () => loadSurveyVisibleCols()
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SURVEY_COLS_STORAGE_KEY,
        JSON.stringify(visibleCols)
      );
    } catch {
      // Ignore storage quota errors for UI-only column preferences
    }
  }, [visibleCols]);

  const isCompactPreset = (Object.keys(COMPACT_SURVEY_COLS) as ColumnKey[]).every(
    (k) => visibleCols[k] === COMPACT_SURVEY_COLS[k]
  );
  const isFullPreset = (Object.keys(FULL_SURVEY_COLS) as ColumnKey[]).every(
    (k) => visibleCols[k] === FULL_SURVEY_COLS[k]
  );

  const uptakeUnitInfo = useMemo(() => {
    const distinct = Array.from(
      new Set(
        rows
          .map((r) => (r.uptakeUnit ?? '').trim())
          .filter((u) => u.length > 0)
      )
    );
    if (distinct.length === 0) {
      return { headerUnit: 'µmol/m²', isMixed: false };
    }
    if (distinct.length === 1) {
      return { headerUnit: distinct[0], isMixed: false };
    }
    return { headerUnit: 'per-row unit', isMixed: true };
  }, [rows]);

  const analyticalLinks = useMemo(
    () =>
      resolveSurveyAnalyticalLinks(
        rows,
        instrumentMeasurements,
        dataset.analysisConfig.discrepancyTolerancePpm
      ),
    [
      rows,
      instrumentMeasurements,
      dataset.analysisConfig.discrepancyTolerancePpm,
    ]
  );

  const linkAlerts = useMemo(() => {
    let discrepancies = 0;
    let unavailable = 0;
    let reviewOrIncompatible = 0;
    for (const r of rows) {
      const entry = analyticalLinks[r.id];
      if (!entry) continue;
      for (const slot of [entry.initial, entry.final]) {
        if (slot.status === 'discrepancy') discrepancies += 1;
        else if (slot.sourceUnavailable) unavailable += 1;
        else if (
          slot.status === 'incompatible_measurements' ||
          slot.status === 'review_required'
        ) {
          reviewOrIncompatible += 1;
        }
      }
    }
    return { discrepancies, unavailable, reviewOrIncompatible };
  }, [rows, analyticalLinks]);

  const analysisRows = useMemo(
    () => projectSurveyDataset(experiment, dataset).measurements,
    [experiment, dataset]
  );
  const liveAnalysis = useMemo(
    () =>
      analyzeSurveyDataset(analysisRows, {
        excludeFlagged: dataset.analysisConfig.excludeFlaggedInStats,
      }),
    [analysisRows, dataset.analysisConfig.excludeFlaggedInStats]
  );

  const syncPlan = useMemo(
    () =>
      planSurveyAnalyticalConcentrationSync(
        rows,
        instrumentMeasurements,
        dataset.analysisConfig.discrepancyTolerancePpm
      ),
    [
      rows,
      instrumentMeasurements,
      dataset.analysisConfig.discrepancyTolerancePpm,
    ]
  );

  const handleJumpToAnalyticalRecord = useCallback(
    (measurementId: string) => {
      if (!onNavigateToContext) return;
      const targetSessionId =
        analyticalSessionByRecordId.get(measurementId) ??
        experiment.activeAnalyticalSessionId ??
        undefined;
      setLinkModalRowId(null);
      onNavigateToContext({
        module: 'analytical',
        analyticalSessionId: targetSessionId,
        analyticalTab: 'samples',
        highlightRecordId: measurementId,
      });
    },
    [
      onNavigateToContext,
      analyticalSessionByRecordId,
      experiment.activeAnalyticalSessionId,
    ]
  );

  const distinctGroups = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) {
      if (r.sampleGroupId.trim()) s.add(r.sampleGroupId.trim());
    }
    return Array.from(s).sort();
  }, [rows]);

  const filteredAndSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (groupFilter !== 'ALL' && r.sampleGroupId !== groupFilter) return false;
      if (qualityFilter !== 'ALL' && r.qualityStatus !== qualityFilter)
        return false;
      if (provenanceFilter !== 'ALL' && r.provenance !== provenanceFilter)
        return false;
      if (q) {
        const hay = `${r.sampleId} ${r.sampleGroupId} ${r.replicateId} ${r.notes} ${r.exclusionReason ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortKey === 'none') return filtered;

    const sorted = [...filtered].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      const cmpNum = (va: number | null, vb: number | null) => {
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return (va - vb) * dir;
      };

      switch (sortKey) {
        case 'sampleId':
          return a.sampleId.localeCompare(b.sampleId) * dir;
        case 'sampleGroupId':
          return a.sampleGroupId.localeCompare(b.sampleGroupId) * dir;
        case 'measuredInitialPh':
          return cmpNum(a.measuredInitialPh, b.measuredInitialPh);
        case 'measuredFinalPh':
          return cmpNum(a.measuredFinalPh, b.measuredFinalPh);
        case 'deltaPh': {
          const da =
            a.measuredInitialPh !== null && a.measuredFinalPh !== null
              ? a.measuredFinalPh - a.measuredInitialPh
              : null;
          const db =
            b.measuredInitialPh !== null && b.measuredFinalPh !== null
              ? b.measuredFinalPh - b.measuredInitialPh
              : null;
          return cmpNum(da, db);
        }
        case 'recordedUptakeUmolM2':
          return cmpNum(a.recordedUptakeUmolM2, b.recordedUptakeUmolM2);
        case 'qualityStatus':
          return a.qualityStatus.localeCompare(b.qualityStatus) * dir;
        default:
          return 0;
      }
    });

    return sorted;
  }, [
    rows,
    searchQuery,
    groupFilter,
    qualityFilter,
    provenanceFilter,
    sortKey,
    sortDir,
  ]);

  const totalPages =
    pageSize === 0
      ? 1
      : Math.max(1, Math.ceil(filteredAndSortedRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRows = useMemo(() => {
    if (pageSize === 0) return filteredAndSortedRows;
    const start = (safePage - 1) * pageSize;
    return filteredAndSortedRows.slice(start, start + pageSize);
  }, [filteredAndSortedRows, pageSize, safePage]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => rows.some((r) => r.id === id)),
    [selectedIds, rows]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else setSortKey('none');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = pagedRows.map((r) => r.id);
    const allSelected =
      pageIds.length > 0 && pageIds.every((id) => validSelectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleRowSelect = (rowId: string) => {
    setSelectedIds((prev) =>
      prev.includes(rowId)
        ? prev.filter((id) => id !== rowId)
        : [...prev, rowId]
    );
  };

  const handleExportCsv = () => {
    const csv = exportSurveyMeasurementsCsv(experiment, analysisRows, {
      datasetId: dataset.datasetId,
      title: dataset.title,
      mode: dataset.mode,
    });
    triggerFileDownload(
      csv,
      `${experiment.experimentId}-${dataset.datasetId}-measurements.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const isPzc = dataset.mode === 'pzc';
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
      buildVisibleSurveyGridColumns({
        isPzc,
        visibleCols,
        uptakeHeaderUnit: uptakeUnitInfo.headerUnit,
      }),
    [isPzc, visibleCols, uptakeUnitInfo.headerUnit]
  );

  const colIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    visibleGridColumns.forEach((c, idx) => map.set(c.colId, idx));
    return map;
  }, [visibleGridColumns]);

  const surveyAdapterContext = useMemo<SurveyAdapterContext>(
    () => ({
      isPzc,
      uptakeHeaderUnit: uptakeUnitInfo.headerUnit,
      analyticalLinks,
    }),
    [isPzc, uptakeUnitInfo.headerUnit, analyticalLinks]
  );

  const handleCreateRowsForPaste = useCallback(
    (count: number): SurveyMeasurement[] => {
      const prefix = isPzc ? 'PZC' : 'UPT';
      const today = new Date().toISOString().slice(0, 10);
      const created: SurveyMeasurement[] = [];
      for (let i = 0; i < count; i += 1) {
        const seq = rows.length + i + 1;
        const sampleId = `${prefix}-${String(seq).padStart(2, '0')}`;
        created.push({
          id: generateUuid('sm'),
          sampleId,
          sampleGroupId: `GRP-${sampleId}`,
          replicateId: 'R1',
          targetInitialPh: null,
          measuredInitialPh: null,
          measuredFinalPh: null,
          initialConcPpm: null,
          finalConcPpm: null,
          supportMassMg: null,
          solutionVolumeMl: null,
          recordedUptakeUmolM2: null,
          uptakeUnit:
            uptakeUnitInfo.headerUnit === 'per-row unit'
              ? 'µmol/m²'
              : uptakeUnitInfo.headerUnit,
          concUnit: 'ppm',
          provenance: 'user_entered',
          qualityStatus: 'pending',
          linkedInitialMeasurementId: null,
          linkedFinalMeasurementId: null,
          measurementDate: today,
          notes: '',
        });
      }
      onAddRowsBulk(created);
      return created;
    },
    [isPzc, rows.length, uptakeUnitInfo.headerUnit, onAddRowsBulk]
  );

  const grid = useSpreadsheetGrid<SurveyMeasurement, SurveyAdapterContext>({
    contextKey: `${experiment.uuid}:${dataset.id}`,
    allRows: rows,
    visibleRows: pagedRows,
    visibleColumns: visibleGridColumns,
    context: surveyAdapterContext,
    getRowLabel: (r) => r.sampleId || r.id,
    onApplyPatches: onApplyRowPatches,
    onCreateRowsForPaste: handleCreateRowsForPaste,
    containerRef: gridContainerRef,
    onAfterCellEdit: (rowId, colId, patch) => {
      if (colId === 'quality') {
        const next = patch.qualityStatus;
        const target = rows.find((r) => r.id === rowId);
        if (
          (next === 'excluded_by_user' || next === 'flagged') &&
          target &&
          !target.exclusionReason
        ) {
          setExclusionModalRowId(rowId);
          setExclusionReasonDraft(target.exclusionReason ?? '');
        }
      }
    },
  });

  // Clear grid selection when clicking outside the table panel (without clearing while modal is open)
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

  const activeLinkRow = linkModalRowId
    ? rows.find((r) => r.id === linkModalRowId) ?? null
    : null;
  const activeLinkInfo = activeLinkRow ? analyticalLinks[activeLinkRow.id] : null;

  const initialAnalyticalOptions = useMemo(
    () =>
      instrumentMeasurements.filter(
        (m) => m.stage === 'Initial' || m.stage === 'Control'
      ),
    [instrumentMeasurements]
  );

  const finalAnalyticalOptions = useMemo(
    () =>
      instrumentMeasurements.filter(
        (m) => m.stage === 'Final' || m.stage === 'Control'
      ),
    [instrumentMeasurements]
  );

  const activeExclusionRow = exclusionModalRowId
    ? rows.find((r) => r.id === exclusionModalRowId) ?? null
    : null;

  return (
    <div className="space-y-2.5" ref={gridPanelRef}>
      <ScientificSurveyWorksheet experiment={experiment} dataset={dataset} onUpdateRow={onUpdateRow}/>
      <Panel>
        {/* Single Excel-Style Action & Filter Toolbar */}
        <div className="px-2.5 py-1.5 border-b border-[#E5E7EB] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="text"
                aria-label="Search measurement rows"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Filter rows..."
                className="h-7 pl-7 pr-2 w-36 sm:w-44 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px] focus:border-[#0F52BA]"
              />
            </div>

            <select
              aria-label="Filter by replicate group"
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-7 px-2 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px]"
            >
              <option value="ALL">All Groups ({distinctGroups.length})</option>
              {distinctGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by quality status"
              value={qualityFilter}
              onChange={(e) => {
                setQualityFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-7 px-2 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px]"
            >
              <option value="ALL">All Status</option>
              {QUALITY_OPTIONS.map((q) => (
                <option key={q.value} value={q.value}>
                  {q.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by provenance"
              value={provenanceFilter}
              onChange={(e) => {
                setProvenanceFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="hidden xl:block h-7 px-2 text-[12px] bg-white border border-[#E5E7EB] rounded-[5px]"
            >
              <option value="ALL">All Provenance</option>
              {ROW_PROVENANCE_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {PROVENANCE_LABELS[p]}
                </option>
              ))}
            </select>

            <div
              className="inline-flex items-center bg-[#F3F4F6] border border-[#E5E7EB] rounded-[5px] p-0.5"
              role="group"
              aria-label="Table column preset"
            >
              <button
                type="button"
                onClick={() => setVisibleCols({ ...COMPACT_SURVEY_COLS })}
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
                onClick={() => setVisibleCols({ ...FULL_SURVEY_COLS })}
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
                variant="secondary"
                size="sm"
                onClick={() => setShowColumnMenu((v) => !v)}
              >
                <Columns3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Columns</span>
              </Button>
              {showColumnMenu && (
                <div className="absolute left-0 mt-1 w-56 bg-white border border-[#D1D5DB] rounded-[6px] p-2.5 z-30 shadow-sm space-y-1">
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
                  {(Object.keys(COLUMN_LABELS) as ColumnKey[]).map((col) => (
                    <label
                      key={col}
                      className="flex items-center gap-2 text-[12px] text-[#374151] py-0.5 cursor-pointer"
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
                        {col === 'uptake'
                          ? `Uptake (${uptakeUnitInfo.headerUnit})`
                          : COLUMN_LABELS[col]}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Contextual Batch Sync Button — shown only when linked numeric updates are available */}
            {!isPzc && syncPlan.syncableSlotCount > 0 && (
              <Button
                variant="secondary"
                size="sm"
                data-testid="sync-analytical-btn"
                onClick={() => setSyncModalOpen(true)}
                title={`Preview and copy ${syncPlan.syncableSlotCount} linked numeric analytical concentration value(s) into Survey Data (full Undo/Redo)`}
                className="border-[#BFDBFE] bg-[#EFF6FF] text-[#0F52BA] hover:bg-[#DBEAFE]"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Sync Analytical ({syncPlan.syncableSlotCount})</span>
              </Button>
            )}

            {/* Compact Inline Analytical Linkage Alert Chip */}
            {(linkAlerts.discrepancies > 0 ||
              linkAlerts.unavailable > 0 ||
              linkAlerts.reviewOrIncompatible > 0) && (
              <span
                title={`Analytical linkage review: ${linkAlerts.discrepancies} discrepancy (±${dataset.analysisConfig.discrepancyTolerancePpm} ppm), ${linkAlerts.unavailable} unavailable, ${linkAlerts.reviewOrIncompatible} review/incompatible. Click Review in the Analytical Link column.`}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-[4px] text-[11px] font-medium text-[#92400E]"
              >
                <AlertTriangle className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>
                  {linkAlerts.discrepancies +
                    linkAlerts.unavailable +
                    linkAlerts.reviewOrIncompatible}{' '}
                  link review
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {grid.normalizedSelection &&
              grid.normalizedSelection.cellCount > 1 && (
                <span
                  data-testid="survey-selection-count"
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

            {validSelectedIds.length > 0 && (
              <>
                <span className="text-[11px] font-mono text-[#0F52BA]">
                  {validSelectedIds.length} sel
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onDuplicateRows(validSelectedIds);
                    setSelectedIds([]);
                  }}
                >
                  <Copy className="w-3 h-3" strokeWidth={1.75} />
                  Duplicate
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setBulkDeleteConfirmOpen(true)}
                >
                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                  Delete
                </Button>
                <span className="h-4 w-px bg-[#E5E7EB] mx-0.5" aria-hidden="true" />
              </>
            )}

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setImportModalOpen(true)}
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              Import
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              disabled={rows.length === 0}
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              CSV
            </Button>
            <Button variant="primary" size="sm" onClick={onAddRow}>
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Add Row
            </Button>
          </div>
        </div>

        {/* Live Verified Numerical Summary Strip (reuses verified analyzeSurveyDataset — strictly read-only) */}
        <div
          data-testid="survey-live-summary-strip"
          className="px-2.5 py-1.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11.5px]"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] shrink-0">
              Derived (Live)
            </span>
            <span className="font-mono tabular-nums text-[#374151]">
              <span className="text-[#6B7280]">n</span>{' '}
              <strong className="font-semibold text-[#111827]">
                {liveAnalysis.includedRows}
              </strong>
              /{liveAnalysis.totalRows}
            </span>
            {isPzc ? (
              <>
                {liveAnalysis.initialPhStats.value &&
                  liveAnalysis.initialPhStats.value.validCount > 0 && (
                    <span className="font-mono tabular-nums text-[#374151]">
                      <span className="text-[#6B7280]">pHi</span>{' '}
                      {formatScientificNumber(
                        liveAnalysis.initialPhStats.value.min,
                        2
                      )}
                      –
                      {formatScientificNumber(
                        liveAnalysis.initialPhStats.value.max,
                        2
                      )}
                    </span>
                  )}
                {liveAnalysis.finalPhStats.value &&
                  liveAnalysis.finalPhStats.value.validCount > 0 && (
                    <span className="font-mono tabular-nums text-[#374151]">
                      <span className="text-[#6B7280]">pHf</span>{' '}
                      {formatScientificNumber(
                        liveAnalysis.finalPhStats.value.min,
                        2
                      )}
                      –
                      {formatScientificNumber(
                        liveAnalysis.finalPhStats.value.max,
                        2
                      )}
                    </span>
                  )}
                {liveAnalysis.deltaPhStats.value &&
                  liveAnalysis.deltaPhStats.value.validCount > 0 && (
                    <span className="font-mono tabular-nums text-[#374151]">
                      <span className="text-[#6B7280]">ΔpH (calc.)</span>{' '}
                      {liveAnalysis.deltaPhStats.value.mean !== null &&
                      liveAnalysis.deltaPhStats.value.mean >= 0
                        ? '+'
                        : ''}
                      {formatScientificNumber(
                        liveAnalysis.deltaPhStats.value.mean,
                        2
                      )}
                      {liveAnalysis.deltaPhStats.value.sampleStdDev !== null &&
                        ` ± ${formatScientificNumber(
                          liveAnalysis.deltaPhStats.value.sampleStdDev,
                          2
                        )}`}
                    </span>
                  )}
              </>
            ) : (
              <>
                {liveAnalysis.finalPhStats.value &&
                  liveAnalysis.finalPhStats.value.validCount > 0 && (
                    <span className="font-mono tabular-nums text-[#374151]">
                      <span className="text-[#6B7280]">pHf</span>{' '}
                      {formatScientificNumber(
                        liveAnalysis.finalPhStats.value.min,
                        2
                      )}
                      –
                      {formatScientificNumber(
                        liveAnalysis.finalPhStats.value.max,
                        2
                      )}
                    </span>
                  )}
                {liveAnalysis.deltaPhStats.value &&
                  liveAnalysis.deltaPhStats.value.validCount > 0 && (
                    <span className="font-mono tabular-nums text-[#374151]">
                      <span className="text-[#6B7280]">ΔpH (calc.)</span>{' '}
                      {liveAnalysis.deltaPhStats.value.mean !== null &&
                      liveAnalysis.deltaPhStats.value.mean >= 0
                        ? '+'
                        : ''}
                      {formatScientificNumber(
                        liveAnalysis.deltaPhStats.value.mean,
                        2
                      )}
                    </span>
                  )}
                {liveAnalysis.uptakeStats.status === 'incompatible_units' ? (
                  <span className="font-mono text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-1.5 py-0.5 rounded-[3px]">
                    Uptake: Mixed units — blocked
                  </span>
                ) : (
                  liveAnalysis.uptakeStats.value &&
                  liveAnalysis.uptakeStats.value.validCount > 0 && (
                    <span
                      data-testid="survey-live-uptake-mean"
                      className="font-mono tabular-nums text-[#374151]"
                    >
                      <span className="text-[#6B7280]">Uptake</span>{' '}
                      <strong className="font-semibold text-[#111827]">
                        {formatScientificNumber(
                          liveAnalysis.uptakeStats.value.mean,
                          2
                        )}
                      </strong>
                      {liveAnalysis.uptakeStats.value.sampleStdDev !== null &&
                        ` ± ${formatScientificNumber(
                          liveAnalysis.uptakeStats.value.sampleStdDev,
                          2
                        )}`}{' '}
                      <span className="text-[#6B7280]">
                        {liveAnalysis.uptakeStats.unit}
                      </span>
                    </span>
                  )
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {liveAnalysis.replicateGroups.length > 0 && (
              <button
                type="button"
                data-testid="survey-replicates-toggle"
                aria-expanded={showReplicatesDrawer}
                onClick={() => setShowReplicatesDrawer((v) => !v)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border border-[#D1D5DB] bg-white text-[11px] font-medium text-[#374151] hover:text-[#111827] hover:border-[#9CA3AF] cursor-pointer"
              >
                {showReplicatesDrawer ? (
                  <ChevronDown className="w-3 h-3" strokeWidth={1.75} />
                ) : (
                  <ChevronRight className="w-3 h-3" strokeWidth={1.75} />
                )}
                <span>Replicates ({liveAnalysis.replicateGroups.length})</span>
              </button>
            )}
            {onSwitchSurveyTab && (
              <div className="inline-flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => onSwitchSurveyTab('figures')}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Figure
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchSurveyTab('analysis')}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Stats
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchSurveyTab('interpretation')}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Notes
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

        {/* Expandable Inline Replicate Group Summary Drawer (Read-Only Derived Values) */}
        {showReplicatesDrawer && liveAnalysis.replicateGroups.length > 0 && (
          <div
            data-testid="survey-replicates-drawer"
            className="border-b border-[#E5E7EB] bg-white px-3 py-2 overflow-x-auto"
          >
            <table className="w-full text-[11.5px] border-collapse">
              <thead>
                <tr className="text-left text-[10.5px] font-semibold text-[#6B7280] border-b border-[#E5E7EB]">
                  <th className="py-1 pr-3">Group</th>
                  <th className="py-1 px-2 text-right">n</th>
                  {isPzc && <th className="py-1 px-2 text-right">Mean pHi</th>}
                  <th className="py-1 px-2 text-right">Mean pHf</th>
                  <th className="py-1 px-2 text-right">Mean ΔpH (calc.)</th>
                  {!isPzc && (
                    <>
                      <th className="py-1 px-2 text-right">
                        Mean Uptake ± SD
                      </th>
                      <th className="py-1 pl-2 text-right">%RSD</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] font-mono tabular-nums text-[#374151]">
                {liveAnalysis.replicateGroups.map((g) => (
                  <tr key={g.sampleGroupId}>
                    <td className="py-1 pr-3 font-medium text-[#111827]">
                      {g.sampleGroupId}
                    </td>
                    <td className="py-1 px-2 text-right">
                      {g.memberRowIds.length}
                    </td>
                    {isPzc && (
                      <td className="py-1 px-2 text-right">
                        {formatScientificNumber(g.initialPhStats.value?.mean, 2)}
                      </td>
                    )}
                    <td className="py-1 px-2 text-right">
                      {formatScientificNumber(g.finalPhStats.value?.mean, 2)}
                    </td>
                    <td className="py-1 px-2 text-right">
                      {g.deltaPhStats.value?.mean !== null &&
                      g.deltaPhStats.value?.mean !== undefined
                        ? `${g.deltaPhStats.value.mean >= 0 ? '+' : ''}${formatScientificNumber(
                            g.deltaPhStats.value.mean,
                            2
                          )}${
                            isPzc && g.deltaPhStats.value.sampleStdDev !== null
                              ? ` ± ${formatScientificNumber(
                                  g.deltaPhStats.value.sampleStdDev,
                                  2
                                )}`
                              : ''
                          }`
                        : '—'}
                    </td>
                    {!isPzc && (
                      <>
                        <td className="py-1 px-2 text-right">
                          {g.uptakeStats.status === 'incompatible_units' ? (
                            <span className="text-[#92400E]">Mixed units</span>
                          ) : g.uptakeStats.value?.mean !== null &&
                            g.uptakeStats.value?.mean !== undefined ? (
                            `${formatScientificNumber(g.uptakeStats.value.mean, 2)}${
                              g.uptakeStats.value.sampleStdDev !== null
                                ? ` ± ${formatScientificNumber(
                                    g.uptakeStats.value.sampleStdDev,
                                    2
                                  )}`
                                : ''
                            } ${g.uptakeStats.unit}`
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-1 pl-2 text-right">
                          {g.uptakeStats.value?.rsdPercent !== null &&
                          g.uptakeStats.value?.rsdPercent !== undefined
                            ? `${formatScientificNumber(
                                g.uptakeStats.value.rsdPercent,
                                1
                              )}%`
                            : '—'}
                        </td>
                      </>
                    )}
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

        {/* Scrollable Scientific Table with Sticky Header and Sticky Sample ID */}
        <div
          ref={gridContainerRef}
          role="region"
          aria-label="Survey measurement data table"
          onKeyDown={grid.handleGridKeyDown}
          onCopy={grid.handleGridCopy}
          onPaste={grid.handleGridPaste}
          className="overflow-x-auto max-h-[calc(100vh-195px)] min-h-[380px] overflow-y-auto"
        >
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="sticky top-0 z-20 bg-[#F8F9FA] border-b border-[#E5E7EB]">
              <tr className="text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                <th scope="col" className="py-2 px-2 w-8 sticky left-0 z-30 bg-[#F8F9FA]">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={
                      pagedRows.length > 0 &&
                      pagedRows.every((r) => validSelectedIds.includes(r.id))
                    }
                    onChange={toggleSelectAllOnPage}
                    className="accent-[#0F52BA]"
                  />
                </th>
                <th scope="col" className="py-2 px-2 min-w-[105px] sticky left-8 z-30 bg-[#F8F9FA] border-r border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => toggleSort('sampleId')}
                    className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                  >
                    <span>Sample ID</span>
                    <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                  </button>
                </th>
                {visibleCols.group && (
                  <th scope="col" className="py-2 px-2 min-w-[96px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('sampleGroupId')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                    >
                      <span>Group ID</span>
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                )}
                {visibleCols.replicate && (
                  <th scope="col" className="py-2 px-2 min-w-[58px]">Rep</th>
                )}
                {visibleCols.targetPh && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[82px]">
                    Target pHi (pH)
                  </th>
                )}
                {visibleCols.initialPh && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[74px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('measuredInitialPh')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      title="Recorded initial pH (pH units)"
                    >
                      <span>pHi (pH)</span>
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                )}
                {visibleCols.finalPh && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[74px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('measuredFinalPh')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      title="Recorded final pH (pH units)"
                    >
                      <span>pHf (pH)</span>
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                )}
                {visibleCols.deltaPh && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[78px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('deltaPh')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                      title="Calculated pH shift: pHf − pHi (pH units)"
                    >
                      <span>ΔpH (calc.)</span>
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                )}
                {!isPzc && visibleCols.initialConc && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[80px]">
                    C₀ (ppm)
                  </th>
                )}
                {!isPzc && visibleCols.finalConc && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[80px]">
                    Cf (ppm)
                  </th>
                )}
                {visibleCols.mass && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[78px]">
                    Mass (mg)
                  </th>
                )}
                {visibleCols.volume && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[74px]">
                    Vol. (mL)
                  </th>
                )}
                {!isPzc && visibleCols.uptake && (
                  <th scope="col" className="py-2 px-2 text-right min-w-[112px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('recordedUptakeUmolM2')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer whitespace-nowrap"
                      title={`Recorded metal uptake (${uptakeUnitInfo.headerUnit})`}
                    >
                      <span>Uptake ({uptakeUnitInfo.headerUnit})</span>
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                )}
                {!isPzc && visibleCols.analyticalLink && (
                  <th scope="col" className="py-2 px-2 min-w-[96px]">
                    Analytical Link
                  </th>
                )}
                {visibleCols.quality && (
                  <th scope="col" className="py-2 px-2 min-w-[144px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('qualityStatus')}
                      className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                    >
                      <span>Status</span>
                      <ArrowUpDown className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  </th>
                )}
                {visibleCols.provenance && (
                  <th scope="col" className="py-2 px-2 min-w-[126px]">
                    Provenance
                  </th>
                )}
                {visibleCols.notes && (
                  <th scope="col" className="py-2 px-2 min-w-[160px]">Notes</th>
                )}
                <th scope="col" className="py-2 px-2 w-9" aria-label="Row actions" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {pagedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={18}
                    className="py-10 px-4 text-center text-[13px] text-[#6B7280]"
                  >
                    {rows.length === 0
                      ? 'No measurement rows in this dataset yet. Click "Add Row" or "Import CSV / Paste" to begin.'
                      : 'No rows match the current search or filter criteria.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((row, rowIndex) => {
                  const link = analyticalLinks[row.id];
                  const linkedSlots = [link?.initial, link?.final].filter(
                    (s): s is NonNullable<typeof s> =>
                      Boolean(s && s.status !== 'not_linked')
                  );
                  const hasAnyLink = linkedSlots.length > 0;
                  const linkRowSummary = (() => {
                    if (!hasAnyLink) {
                      return {
                        label: 'Link',
                        title: 'Link to analytical measurement',
                        tone: 'neutral' as const,
                      };
                    }
                    const issue = linkedSlots.find(
                      (s) =>
                        s.status === 'discrepancy' ||
                        s.status === 'incompatible_measurements' ||
                        s.status === 'review_required'
                    );
                    if (issue) {
                      return {
                        label:
                          issue.status === 'discrepancy'
                            ? 'Discrepancy'
                            : issue.status === 'incompatible_measurements'
                              ? 'Incompatible'
                              : 'Review',
                        title: `${issue.stage}: ${issue.statusLabel}${issue.statusReason ? ` — ${issue.statusReason}` : ''}`,
                        tone: 'warning' as const,
                      };
                    }
                    const incomplete = linkedSlots.find(
                      (s) => s.status === 'incomplete_measurement'
                    );
                    if (incomplete) {
                      return {
                        label: 'Incomplete',
                        title: `${incomplete.stage}: ${incomplete.statusLabel}${incomplete.statusReason ? ` — ${incomplete.statusReason}` : ''}`,
                        tone: 'pending' as const,
                      };
                    }
                    const awaiting = linkedSlots.find(
                      (s) => s.status === 'awaiting_measurement'
                    );
                    if (awaiting) {
                      return {
                        label: 'Awaiting',
                        title: `${awaiting.stage}: ${awaiting.statusLabel}${awaiting.statusReason ? ` — ${awaiting.statusReason}` : ''}`,
                        tone: 'pending' as const,
                      };
                    }
                    return {
                      label: 'Aligned',
                      title: linkedSlots
                        .map((s) => `${s.stage}: ${s.statusLabel}`)
                        .join(' · '),
                      tone: 'aligned' as const,
                    };
                  })();
                  const deltaPh =
                    row.measuredInitialPh !== null &&
                    row.measuredFinalPh !== null
                      ? row.measuredFinalPh - row.measuredInitialPh
                      : null;
                  const isExcluded = row.qualityStatus === 'excluded_by_user';
                  const isFlagged = row.qualityStatus === 'flagged';
                  const rowBg = isExcluded
                    ? 'bg-[#F9FAFB] opacity-65'
                    : isFlagged
                      ? 'bg-[#FFFBEB]/55'
                      : 'bg-white';
                  const stickyBg = isExcluded
                    ? 'bg-[#F9FAFB]'
                    : isFlagged
                      ? 'bg-[#FFFDF5]'
                      : 'bg-white';

                  const cellState = (colId: string) => {
                    const colIdx = colIndexMap.get(colId) ?? -1;
                    const isActive =
                      grid.activeCell?.rowId === row.id &&
                      grid.activeCell?.colId === colId;
                    const isSelected = isCellInNormalizedSelection(
                      rowIndex,
                      colIdx,
                      grid.normalizedSelection
                    );
                    const isEditing =
                      grid.editingCell?.rowId === row.id &&
                      grid.editingCell?.colId === colId;
                    return { isActive, isSelected, isEditing };
                  };

                  const renderEditableValueCell = (opts: {
                    colId: string;
                    ariaLabel: string;
                    value: string | number | null;
                    align?: 'left' | 'right';
                    mono?: boolean;
                    bold?: boolean;
                    stickyLeftClass?: string;
                    suffix?: React.ReactNode;
                    inputMode?: 'text' | 'decimal';
                  }) => {
                    const st = cellState(opts.colId);
                    const display =
                      opts.value === null ||
                      opts.value === undefined ||
                      opts.value === ''
                        ? null
                        : String(opts.value);
                    return (
                      <SpreadsheetCell
                        rowId={row.id}
                        colId={opts.colId}
                        ariaLabel={opts.ariaLabel}
                        isActive={st.isActive}
                        isSelected={st.isSelected}
                        isEditing={st.isEditing}
                        align={opts.align}
                        mono={opts.mono}
                        stickyLeftClass={opts.stickyLeftClass}
                        editDraft={grid.editDraft}
                        editError={grid.editError}
                        editInputMode={opts.inputMode ?? 'text'}
                        onEditDraftChange={grid.setEditDraft}
                        onCommitEdit={() => grid.commitEdit('stay')}
                        onMouseDown={grid.startPointerSelection}
                        onMouseEnter={grid.extendPointerSelection}
                        onDoubleClick={(c) => grid.beginEdit(c)}
                      >
                        <div
                          className={`h-7 px-1.5 flex items-center gap-1 rounded-[4px] cursor-cell ${
                            opts.align === 'right'
                              ? 'justify-end text-right'
                              : 'justify-start text-left'
                          } ${opts.mono ? 'font-mono tabular-nums' : ''} ${
                            opts.bold ? 'font-medium' : ''
                          } ${display === null ? 'text-[#9CA3AF]' : 'text-[#111827]'}`}
                        >
                          <span className="truncate">
                            {display === null ? '—' : display}
                          </span>
                          {opts.suffix}
                        </div>
                      </SpreadsheetCell>
                    );
                  };

                  const deltaSt = cellState('deltaPh');
                  const linkSt = cellState('analyticalLink');
                  const qualSt = cellState('quality');
                  const provSt = cellState('provenance');

                  const isHighlighted = Boolean(
                    highlightRecordId && row.id === highlightRecordId
                  );

                  return (
                    <tr
                      key={row.id}
                      data-row-id={row.id}
                      className={
                        isHighlighted
                          ? 'bg-[#EFF6FF] ring-1 ring-inset ring-[#93C5FD]'
                          : rowBg
                      }
                    >
                      <td
                        className={`py-1 px-2 sticky left-0 z-10 ${
                          isHighlighted ? 'bg-[#EFF6FF]' : stickyBg
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${row.sampleId}`}
                          checked={validSelectedIds.includes(row.id)}
                          onChange={() => toggleRowSelect(row.id)}
                          className="accent-[#0F52BA]"
                        />
                      </td>
                      {renderEditableValueCell({
                        colId: 'sampleId',
                        ariaLabel: `Sample ID for ${row.sampleId}`,
                        value: row.sampleId,
                        mono: true,
                        bold: true,
                        stickyLeftClass: `sticky left-8 z-10 border-r border-[#E5E7EB] ${stickyBg}`,
                      })}
                      {visibleCols.group &&
                        renderEditableValueCell({
                          colId: 'group',
                          ariaLabel: `Group ID for ${row.sampleId}`,
                          value: row.sampleGroupId,
                          mono: true,
                        })}
                      {visibleCols.replicate &&
                        renderEditableValueCell({
                          colId: 'replicate',
                          ariaLabel: `Replicate for ${row.sampleId}`,
                          value: row.replicateId,
                          mono: true,
                        })}
                      {visibleCols.targetPh &&
                        renderEditableValueCell({
                          colId: 'targetPh',
                          ariaLabel: `Target initial pH for ${row.sampleId}`,
                          value: row.targetInitialPh,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {visibleCols.initialPh &&
                        renderEditableValueCell({
                          colId: 'initialPh',
                          ariaLabel: `Measured initial pH for ${row.sampleId}`,
                          value: row.measuredInitialPh,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {visibleCols.finalPh &&
                        renderEditableValueCell({
                          colId: 'finalPh',
                          ariaLabel: `Measured final pH for ${row.sampleId}`,
                          value: row.measuredFinalPh,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {visibleCols.deltaPh && (
                        <SpreadsheetCell
                          rowId={row.id}
                          colId="deltaPh"
                          ariaLabel={`Calculated delta pH for ${row.sampleId}`}
                          isActive={deltaSt.isActive}
                          isSelected={deltaSt.isSelected}
                          isEditing={false}
                          isReadOnly
                          align="right"
                          mono
                          onMouseDown={grid.startPointerSelection}
                          onMouseEnter={grid.extendPointerSelection}
                        >
                          <div className="h-7 px-1.5 flex items-center justify-end font-mono tabular-nums text-[#4B5563]">
                            {deltaPh !== null
                              ? `${deltaPh >= 0 ? '+' : ''}${deltaPh.toFixed(2)}`
                              : '—'}
                          </div>
                        </SpreadsheetCell>
                      )}
                      {!isPzc &&
                        visibleCols.initialConc &&
                        renderEditableValueCell({
                          colId: 'initialConc',
                          ariaLabel: `Initial concentration for ${row.sampleId}`,
                          value: row.initialConcPpm,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {!isPzc &&
                        visibleCols.finalConc &&
                        renderEditableValueCell({
                          colId: 'finalConc',
                          ariaLabel: `Final concentration for ${row.sampleId}`,
                          value: row.finalConcPpm,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {visibleCols.mass &&
                        renderEditableValueCell({
                          colId: 'mass',
                          ariaLabel: `Support mass for ${row.sampleId}`,
                          value: row.supportMassMg,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {visibleCols.volume &&
                        renderEditableValueCell({
                          colId: 'volume',
                          ariaLabel: `Solution volume for ${row.sampleId}`,
                          value: row.solutionVolumeMl,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                        })}
                      {!isPzc &&
                        visibleCols.uptake &&
                        renderEditableValueCell({
                          colId: 'uptake',
                          ariaLabel: `Recorded uptake for ${row.sampleId}`,
                          value: row.recordedUptakeUmolM2,
                          align: 'right',
                          mono: true,
                          inputMode: 'decimal',
                          suffix: uptakeUnitInfo.isMixed ? (
                            <span className="font-mono text-[10px] text-[#6B7280] shrink-0">
                              {row.uptakeUnit || 'µmol/m²'}
                            </span>
                          ) : undefined,
                        })}
                      {!isPzc && visibleCols.analyticalLink && (
                        <SpreadsheetCell
                          rowId={row.id}
                          colId="analyticalLink"
                          ariaLabel={`Analytical link for ${row.sampleId}`}
                          isActive={linkSt.isActive}
                          isSelected={linkSt.isSelected}
                          isEditing={false}
                          isReadOnly
                          onMouseDown={grid.startPointerSelection}
                          onMouseEnter={grid.extendPointerSelection}
                        >
                          <button
                            type="button"
                            title={linkRowSummary.title}
                            onClick={() => setLinkModalRowId(row.id)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-[4px] border cursor-pointer whitespace-nowrap ${
                              linkRowSummary.tone === 'warning'
                                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                                : linkRowSummary.tone === 'aligned'
                                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                                  : linkRowSummary.tone === 'pending'
                                    ? 'bg-[#F3F4F6] border-[#D1D5DB] text-[#4B5563]'
                                    : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#6B7280] hover:text-[#111827]'
                            }`}
                          >
                            <Link2 className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                            <span>{linkRowSummary.label}</span>
                          </button>
                        </SpreadsheetCell>
                      )}
                      {visibleCols.quality && (
                        <SpreadsheetCell
                          rowId={row.id}
                          colId="quality"
                          ariaLabel={`Quality status for ${row.sampleId}`}
                          isActive={qualSt.isActive}
                          isSelected={qualSt.isSelected}
                          isEditing={false}
                          onMouseDown={grid.startPointerSelection}
                          onMouseEnter={grid.extendPointerSelection}
                        >
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Quality status for ${row.sampleId}`}
                              value={row.qualityStatus}
                              onFocus={() =>
                                grid.selectCell({
                                  rowId: row.id,
                                  colId: 'quality',
                                })
                              }
                              onChange={(e) => {
                                grid.commitDirectFieldChange(
                                  row.id,
                                  'quality',
                                  e.target.value
                                );
                              }}
                              className={`${compactCellInputClass} min-w-[88px] text-[11.5px]`}
                            >
                              {QUALITY_OPTIONS.map((q) => (
                                <option key={q.value} value={q.value}>
                                  {q.label}
                                </option>
                              ))}
                            </select>
                            {(isExcluded || isFlagged) && (
                              <button
                                type="button"
                                title={
                                  row.exclusionReason ||
                                  'Document exclusion/flag reason'
                                }
                                onClick={() => {
                                  setExclusionModalRowId(row.id);
                                  setExclusionReasonDraft(
                                    row.exclusionReason ?? ''
                                  );
                                }}
                                className="px-1.5 py-0.5 text-[10px] font-mono border border-[#E5E7EB] rounded-[4px] bg-white text-[#4B5563] hover:text-[#111827] cursor-pointer shrink-0"
                              >
                                {row.exclusionReason ? 'Note' : '+Why'}
                              </button>
                            )}
                          </div>
                        </SpreadsheetCell>
                      )}
                      {visibleCols.provenance && (
                        <SpreadsheetCell
                          rowId={row.id}
                          colId="provenance"
                          ariaLabel={`Provenance for ${row.sampleId}`}
                          isActive={provSt.isActive}
                          isSelected={provSt.isSelected}
                          isEditing={false}
                          onMouseDown={grid.startPointerSelection}
                          onMouseEnter={grid.extendPointerSelection}
                        >
                          <select
                            aria-label={`Provenance for ${row.sampleId}`}
                            value={row.provenance}
                            onFocus={() =>
                              grid.selectCell({
                                rowId: row.id,
                                colId: 'provenance',
                              })
                            }
                            onChange={(e) =>
                              grid.commitDirectFieldChange(
                                row.id,
                                'provenance',
                                e.target.value
                              )
                            }
                            className={`${compactCellInputClass} text-[11.5px]`}
                          >
                            {ROW_PROVENANCE_OPTIONS.map((p) => (
                              <option key={p} value={p}>
                                {PROVENANCE_LABELS[p]}
                              </option>
                            ))}
                          </select>
                        </SpreadsheetCell>
                      )}
                      {visibleCols.notes &&
                        renderEditableValueCell({
                          colId: 'notes',
                          ariaLabel: `Notes for ${row.sampleId}`,
                          value: row.notes,
                        })}
                      <td className="py-1 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRow(row.id)}
                          aria-label={`Delete row ${row.sampleId}`}
                          className="p-1 text-[#6B7280] hover:text-[#991B1B] rounded-[4px] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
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
            {pagedRows.length} / {filteredAndSortedRows.length} rows
            {filteredAndSortedRows.length !== rows.length
              ? ` (${rows.length} total)`
              : ''}
          </span>
          <div className="flex items-center gap-2">
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="h-6 px-1.5 text-[11px] font-mono bg-white border border-[#E5E7EB] rounded-[4px]"
            >
              <option value={25}>25/pg</option>
              <option value={50}>50/pg</option>
              <option value={100}>100/pg</option>
              <option value={0}>All</option>
            </select>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="font-mono px-1">
                  {safePage}/{totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </Panel>

      {/* CSV / Spreadsheet Paste Import Modal */}
      <CsvImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        surveyMode={dataset.mode}
        existingRowCount={rows.length}
        defaultDate={experiment.experimentDate}
        onConfirmImport={onAddRowsBulk}
      />

      {/* Bulk Delete Confirmation */}
      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        title="Delete Selected Measurement Rows"
        message={`Permanently delete ${validSelectedIds.length} selected measurement row(s) from dataset "${dataset.datasetId}"? This action cannot be undone.`}
        confirmLabel={`Delete ${validSelectedIds.length} Row(s)`}
        variant="danger"
        onConfirm={() => {
          onDeleteRowsBulk(validSelectedIds);
          setSelectedIds([]);
          setBulkDeleteConfirmOpen(false);
        }}
        onCancel={() => setBulkDeleteConfirmOpen(false)}
      />

      {/* Exclusion / Flag Reason Modal */}
      <Modal
        open={Boolean(activeExclusionRow)}
        onClose={() => setExclusionModalRowId(null)}
        title={`Document Status Reason — ${activeExclusionRow?.sampleId ?? ''}`}
        description="Record an explicit scientific or procedural rationale for flagging or excluding this observation."
        maxWidthClass="max-w-md"
      >
        {activeExclusionRow && (
          <div className="space-y-4">
            <div>
              <FieldLabel htmlFor="exclusion-reason-input">
                Reason ({formatQualityStatus(activeExclusionRow.qualityStatus)})
              </FieldLabel>
              <textarea
                id="exclusion-reason-input"
                rows={3}
                value={exclusionReasonDraft}
                onChange={(e) => setExclusionReasonDraft(e.target.value)}
                placeholder="e.g., Filtration breach during sampling; pH probe drift suspected..."
                className="w-full p-2.5 text-[12.5px] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] focus:bg-white focus:border-[#0F52BA]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setExclusionModalRowId(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  onUpdateRow(activeExclusionRow.id, {
                    exclusionReason: exclusionReasonDraft.trim(),
                  });
                  setExclusionModalRowId(null);
                }}
              >
                Save Reason
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Analytical Linkage & Discrepancy Modal */}
      <Modal
        open={Boolean(activeLinkRow)}
        onClose={() => setLinkModalRowId(null)}
        title={`Analytical Record Linkage — ${activeLinkRow?.sampleId ?? ''}`}
        description="Link this survey row to ICP-OES/AAS records via stable internal IDs. Discrepancies are surfaced for explicit researcher decision."
        maxWidthClass="max-w-xl"
      >
        {activeLinkRow && activeLinkInfo && (
          <div className="space-y-4 text-[12.5px]">
            {(
              [
                {
                  stage: 'Initial' as const,
                  status: activeLinkInfo.initial,
                  options: initialAnalyticalOptions,
                  field: 'linkedInitialMeasurementId' as const,
                  concField: 'initialConcPpm' as const,
                },
                {
                  stage: 'Final' as const,
                  status: activeLinkInfo.final,
                  options: finalAnalyticalOptions,
                  field: 'linkedFinalMeasurementId' as const,
                  concField: 'finalConcPpm' as const,
                },
              ] as const
            ).map(({ stage, status, options, field, concField }) => (
              <div
                key={stage}
                className="p-3.5 border border-[#E5E7EB] rounded-[6px] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#111827]">
                      {stage} Concentration ({stage === 'Initial' ? 'C₀' : 'Cf'})
                    </span>
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 text-[10.5px] font-medium rounded-[4px] border ${
                        status.status === 'aligned'
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : status.status === 'discrepancy' ||
                              status.status === 'review_required'
                            ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                            : status.status === 'incompatible_measurements'
                              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                              : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563]'
                      }`}
                    >
                      {status.statusLabel}
                    </span>
                  </div>
                  <span className="font-mono text-[11.5px] text-[#4B5563]">
                    Survey Recorded:{' '}
                    {formatScientificNumber(status.surveyRecordedConcPpm, 2)} ppm
                  </span>
                </div>

                <div>
                  <FieldLabel htmlFor={`link-select-${stage}`}>
                    Linked Analytical Record ({stage})
                  </FieldLabel>
                  <select
                    id={`link-select-${stage}`}
                    value={activeLinkRow[field] ?? ''}
                    onChange={(e) =>
                      onUpdateRow(activeLinkRow.id, {
                        [field]: e.target.value || null,
                      })
                    }
                    className={inputBaseClass}
                  >
                    <option value="">— Unlinked —</option>
                    {options.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.sampleId} ({m.analyte} · {m.stage} · {m.replicateId}) —{' '}
                        {formatScientificNumber(m.reportedConc, 2)} {m.concUnit}{' '}
                        ×{formatScientificNumber(m.dilutionFactor, 1)}
                      </option>
                    ))}
                  </select>
                </div>

                {status.sourceUnavailable && (
                  <div className="p-2 bg-[#FEF2F2] border border-[#FECACA] rounded-[4px] text-[11.5px] text-[#991B1B]">
                    Linked analytical record (
                    <span className="font-mono">{status.linkedMeasurementId}</span>
                    ) is no longer present in the Analytical workspace.
                  </div>
                )}

                {!status.sourceUnavailable &&
                  status.statusReason &&
                  status.status !== 'discrepancy' && (
                    <div
                      className={`p-2 rounded-[4px] border text-[11.5px] ${
                        status.status === 'incompatible_measurements'
                          ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                          : status.status === 'review_required'
                            ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                            : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#4B5563]'
                      }`}
                    >
                      {status.statusReason}
                    </div>
                  )}

                {status.linkedRecord && (
                  <div className="text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] p-2.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-[#374151]">
                        Dilution-adjusted analytical value:{' '}
                        <strong>
                          {formatScientificNumber(
                            status.linkedEffectiveConcPpm,
                            2
                          )}{' '}
                          ppm
                        </strong>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onNavigateToContext && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleJumpToAnalyticalRecord(
                                status.linkedRecord!.id
                              )
                            }
                          >
                            <span>View in Analytical</span>
                            <ArrowUpRight
                              className="w-3 h-3"
                              strokeWidth={1.75}
                            />
                          </Button>
                        )}
                        {status.linkedEffectiveConcPpm !== null &&
                          status.status !== 'incompatible_measurements' &&
                          status.status !== 'review_required' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                const proposed =
                                  Math.abs(status.linkedEffectiveConcPpm!) <
                                  1e-12
                                    ? 0
                                    : Number(
                                        status.linkedEffectiveConcPpm!.toPrecision(
                                          10
                                        )
                                      );
                                grid.commitCustomRowPatch({
                                  rowId: activeLinkRow.id,
                                  colId:
                                    stage === 'Initial'
                                      ? 'initialConc'
                                      : 'finalConc',
                                  label: `Copy ${stage} Analytical Concentration`,
                                  patch: { [concField]: proposed },
                                  previous: {
                                    [concField]: activeLinkRow[concField],
                                  },
                                  feedbackMessage: `Copied ${stage} concentration (${proposed} ppm) from ${status.linkedRecord!.sampleId}.`,
                                });
                              }}
                            >
                              Explicitly Copy Value to Survey
                            </Button>
                          )}
                      </div>
                    </div>
                    {status.conversionAssumptionNote && (
                      <p className="text-[11px] text-[#4B5563]">
                        {status.conversionAssumptionNote}
                      </p>
                    )}
                  </div>
                )}

                {status.hasDiscrepancy && (
                  <div className="p-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-[4px] text-[11.5px] text-[#92400E]">
                    Discrepancy detected: survey value differs from linked
                    analytical record by{' '}
                    <span className="font-mono font-semibold">
                      {status.discrepancyDeltaPpm !== null
                        ? `${status.discrepancyDeltaPpm >= 0 ? '+' : ''}${status.discrepancyDeltaPpm.toFixed(2)} ppm`
                        : '—'}
                    </span>
                    . Survey data is preserved until you explicitly copy or edit.
                  </div>
                )}
              </div>
            ))}

            <div className="flex justify-end">
              <Button variant="primary" onClick={() => setLinkModalRowId(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Batch Sync Analytical Concentrations Preview Modal (Undoable Atomic Transaction) */}
      <Modal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        title={`Sync Linked Analytical Concentrations (${syncPlan.syncableSlotCount})`}
        description="Review proposed updates from linked, unit-compatible numeric analytical records. Qualified (<LOD/<LOQ/ND), flagged, excluded, and unit-incompatible records are automatically skipped."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3 text-[12px]">
          {syncPlan.assumptionNotes.length > 0 && (
            <div className="p-2.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-[5px] text-[11.5px] text-[#1E3A8A] space-y-1">
              {syncPlan.assumptionNotes.map((note, idx) => (
                <p key={idx}>{note}</p>
              ))}
            </div>
          )}

          {syncPlan.blockedOrReviewCount > 0 && (
            <p className="text-[11.5px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-[5px] px-2.5 py-1.5">
              {syncPlan.blockedOrReviewCount} linked slot
              {syncPlan.blockedOrReviewCount === 1 ? '' : 's'} require manual
              review or have incompatible units and will not be overwritten.
            </p>
          )}

          <div className="max-h-64 overflow-y-auto border border-[#E5E7EB] rounded-[5px]">
            <table className="w-full text-[11.5px] border-collapse">
              <thead className="bg-[#F8F9FA] sticky top-0 border-b border-[#E5E7EB]">
                <tr className="text-left text-[10.5px] font-semibold text-[#4B5563]">
                  <th className="py-1.5 px-2.5">Survey Sample</th>
                  <th className="py-1.5 px-2">Slot</th>
                  <th className="py-1.5 px-2 text-right">Current (ppm)</th>
                  <th className="py-1.5 px-2 text-right">Analytical (ppm)</th>
                  <th className="py-1.5 px-2.5">Source Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] font-mono tabular-nums">
                {syncPlan.items.map((item) => (
                  <tr key={`${item.surveyRowId}-${item.field}`}>
                    <td className="py-1.5 px-2.5 font-medium text-[#111827]">
                      {item.surveySampleId}
                    </td>
                    <td className="py-1.5 px-2 text-[#4B5563]">
                      {item.stage === 'Initial' ? 'C₀' : 'Cf'}
                    </td>
                    <td className="py-1.5 px-2 text-right text-[#6B7280]">
                      {item.previousValue !== null
                        ? formatScientificNumber(item.previousValue, 3)
                        : '—'}
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-[#0F52BA]">
                      {formatScientificNumber(item.proposedValue, 3)}
                    </td>
                    <td className="py-1.5 px-2.5 text-[#4B5563]">
                      {item.linkedSampleId} ({item.linkedAnalyte})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-[#6B7280]">
              Applied as one atomic edit (reversible with Undo / Ctrl+Z).
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setSyncModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                data-testid="confirm-sync-analytical-btn"
                disabled={syncPlan.rowPatches.length === 0}
                onClick={() => {
                  const applied = grid.commitCustomBatchPatch({
                    label: `Sync ${syncPlan.syncableSlotCount} Analytical Concentration(s)`,
                    entries: syncPlan.rowPatches,
                    feedbackMessage: `Synced ${syncPlan.syncableSlotCount} analytical concentration${
                      syncPlan.syncableSlotCount === 1 ? '' : 's'
                    } across ${syncPlan.affectedRowCount} row${
                      syncPlan.affectedRowCount === 1 ? '' : 's'
                    }.`,
                  });
                  if (applied) {
                    setSyncModalOpen(false);
                  }
                }}
              >
                Apply {syncPlan.syncableSlotCount} Update
                {syncPlan.syncableSlotCount === 1 ? '' : 's'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Paste Validation & Preview Modal */}
      <PastePreviewModal
        preview={grid.pendingPaste}
        canAppendRows
        onConfirm={grid.confirmPendingPaste}
        onCancel={grid.cancelPendingPaste}
      />

      {/* Fallback Manual Paste Dialog (when programmatic clipboard read is restricted) */}
      <ManualPasteDialog
        open={grid.manualPasteOpen}
        onSubmit={grid.handlePasteText}
        onClose={grid.closeManualPaste}
      />
    </div>
  );
}
