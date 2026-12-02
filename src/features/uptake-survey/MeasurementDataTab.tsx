'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Columns3,
  Copy,
  Download,
  Link2,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DataProvenance,
  Experiment,
  MeasurementQualityStatus,
  SurveyDataset,
  SurveyMeasurement,
} from '../../domain/models/types';
import {
  formatScientificNumber,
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
  NumericInput,
  PROVENANCE_LABELS,
  Panel,
  compactCellInputClass,
  formatQualityStatus,
  inputBaseClass,
} from '../../components/ui/Primitives';
import { CsvImportModal } from './CsvImportModal';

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
  onAddRow,
  onAddRowsBulk,
  onDuplicateRows,
  onUpdateRow,
  onDeleteRow,
  onDeleteRowsBulk,
}: {
  experiment: Experiment;
  dataset: SurveyDataset;
  onAddRow: () => void;
  onAddRowsBulk: (rows: SurveyMeasurement[]) => void;
  onDuplicateRows: (rowIds: string[]) => void;
  onUpdateRow: (rowId: string, patch: Partial<SurveyMeasurement>) => void;
  onDeleteRow: (rowId: string) => void;
  onDeleteRowsBulk: (rowIds: string[]) => void;
}) {
  const rows = dataset.measurements;
  const instrumentMeasurements = experiment.instrumentMeasurements;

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
    const csv = exportSurveyMeasurementsCsv(experiment, rows, {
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

  // Keyboard navigation: Enter moves down one row in the same cell column
  const handleTableKeyDown = (e: React.KeyboardEvent<HTMLTableSectionElement>) => {
    if (e.key !== 'Enter') return;
    const target = e.target as HTMLElement | null;
    if (!target || (target.tagName !== 'INPUT' && target.tagName !== 'SELECT'))
      return;
    const td = target.closest('td');
    const tr = target.closest('tr');
    if (!td || !tr) return;
    const colIndex = Array.from(tr.children).indexOf(td);
    const nextRow = tr.nextElementSibling as HTMLTableRowElement | null;
    if (!nextRow) return;
    const nextCell = nextRow.children[colIndex];
    const nextInput = nextCell?.querySelector('input, select') as
      | HTMLElement
      | null;
    if (nextInput) {
      e.preventDefault();
      nextInput.focus();
    }
  };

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

  const isPzc = dataset.mode === 'pzc';

  return (
    <div className="space-y-2.5">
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

        {/* Scrollable Scientific Table with Sticky Header and Sticky Sample ID */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Survey measurement data table"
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
            <tbody
              className="divide-y divide-[#E5E7EB]"
              onKeyDown={handleTableKeyDown}
            >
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
                pagedRows.map((row) => {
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

                  return (
                    <tr key={row.id} className={rowBg}>
                      <td
                        className={`py-1 px-2 sticky left-0 z-10 ${stickyBg}`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${row.sampleId}`}
                          checked={validSelectedIds.includes(row.id)}
                          onChange={() => toggleRowSelect(row.id)}
                          className="accent-[#0F52BA]"
                        />
                      </td>
                      <td
                        className={`py-1 px-2 sticky left-8 z-10 border-r border-[#E5E7EB] ${stickyBg}`}
                      >
                        <input
                          type="text"
                          aria-label={`Sample ID for ${row.sampleId}`}
                          value={row.sampleId}
                          onChange={(e) =>
                            onUpdateRow(row.id, { sampleId: e.target.value })
                          }
                          className={`${compactCellInputClass} font-mono font-medium`}
                        />
                      </td>
                      {visibleCols.group && (
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            aria-label={`Group ID for ${row.sampleId}`}
                            value={row.sampleGroupId}
                            onChange={(e) =>
                              onUpdateRow(row.id, {
                                sampleGroupId: e.target.value,
                              })
                            }
                            className={`${compactCellInputClass} font-mono`}
                          />
                        </td>
                      )}
                      {visibleCols.replicate && (
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            aria-label={`Replicate for ${row.sampleId}`}
                            value={row.replicateId}
                            onChange={(e) =>
                              onUpdateRow(row.id, {
                                replicateId: e.target.value,
                              })
                            }
                            className={`${compactCellInputClass} font-mono`}
                          />
                        </td>
                      )}
                      {visibleCols.targetPh && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Target initial pH for ${row.sampleId}`}
                            value={row.targetInitialPh}
                            onChange={(v) =>
                              onUpdateRow(row.id, { targetInitialPh: v })
                            }
                            min={-1}
                            max={15}
                          />
                        </td>
                      )}
                      {visibleCols.initialPh && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Measured initial pH for ${row.sampleId}`}
                            value={row.measuredInitialPh}
                            onChange={(v) =>
                              onUpdateRow(row.id, { measuredInitialPh: v })
                            }
                            min={-1}
                            max={15}
                          />
                        </td>
                      )}
                      {visibleCols.finalPh && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Measured final pH for ${row.sampleId}`}
                            value={row.measuredFinalPh}
                            onChange={(v) =>
                              onUpdateRow(row.id, { measuredFinalPh: v })
                            }
                            min={-1}
                            max={15}
                          />
                        </td>
                      )}
                      {visibleCols.deltaPh && (
                        <td className="py-1 px-2 text-right font-mono tabular-nums text-[#4B5563]">
                          {deltaPh !== null
                            ? `${deltaPh >= 0 ? '+' : ''}${deltaPh.toFixed(2)}`
                            : '—'}
                        </td>
                      )}
                      {!isPzc && visibleCols.initialConc && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Initial concentration for ${row.sampleId}`}
                            value={row.initialConcPpm}
                            onChange={(v) =>
                              onUpdateRow(row.id, { initialConcPpm: v })
                            }
                            min={0}
                          />
                        </td>
                      )}
                      {!isPzc && visibleCols.finalConc && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Final concentration for ${row.sampleId}`}
                            value={row.finalConcPpm}
                            onChange={(v) =>
                              onUpdateRow(row.id, { finalConcPpm: v })
                            }
                            min={0}
                          />
                        </td>
                      )}
                      {visibleCols.mass && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Support mass for ${row.sampleId}`}
                            value={row.supportMassMg}
                            onChange={(v) =>
                              onUpdateRow(row.id, { supportMassMg: v })
                            }
                            min={0}
                          />
                        </td>
                      )}
                      {visibleCols.volume && (
                        <td className="py-1 px-2">
                          <NumericInput
                            compact
                            ariaLabel={`Solution volume for ${row.sampleId}`}
                            value={row.solutionVolumeMl}
                            onChange={(v) =>
                              onUpdateRow(row.id, { solutionVolumeMl: v })
                            }
                            min={0}
                          />
                        </td>
                      )}
                      {!isPzc && visibleCols.uptake && (
                        <td className="py-1 px-2">
                          <div className="flex items-center gap-1">
                            <NumericInput
                              compact
                              ariaLabel={`Recorded uptake for ${row.sampleId}`}
                              value={row.recordedUptakeUmolM2}
                              onChange={(v) =>
                                onUpdateRow(row.id, { recordedUptakeUmolM2: v })
                              }
                            />
                            {uptakeUnitInfo.isMixed && (
                              <span className="font-mono text-[10px] text-[#6B7280] shrink-0">
                                {row.uptakeUnit || 'µmol/m²'}
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                      {!isPzc && visibleCols.analyticalLink && (
                        <td className="py-1 px-2">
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
                        </td>
                      )}
                      {visibleCols.quality && (
                        <td className="py-1 px-2">
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Quality status for ${row.sampleId}`}
                              value={row.qualityStatus}
                              onChange={(e) => {
                                const next = e.target
                                  .value as MeasurementQualityStatus;
                                onUpdateRow(row.id, { qualityStatus: next });
                                if (
                                  (next === 'excluded_by_user' ||
                                    next === 'flagged') &&
                                  !row.exclusionReason
                                ) {
                                  setExclusionModalRowId(row.id);
                                  setExclusionReasonDraft(
                                    row.exclusionReason ?? ''
                                  );
                                }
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
                        </td>
                      )}
                      {visibleCols.provenance && (
                        <td className="py-1 px-2">
                          <select
                            aria-label={`Provenance for ${row.sampleId}`}
                            value={row.provenance}
                            onChange={(e) =>
                              onUpdateRow(row.id, {
                                provenance: e.target.value as DataProvenance,
                              })
                            }
                            className={`${compactCellInputClass} text-[11.5px]`}
                          >
                            {ROW_PROVENANCE_OPTIONS.map((p) => (
                              <option key={p} value={p}>
                                {PROVENANCE_LABELS[p]}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                      {visibleCols.notes && (
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            aria-label={`Notes for ${row.sampleId}`}
                            value={row.notes}
                            onChange={(e) =>
                              onUpdateRow(row.id, { notes: e.target.value })
                            }
                            placeholder="—"
                            className={compactCellInputClass}
                          />
                        </td>
                      )}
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
                  <div className="text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] p-2.5 flex flex-wrap items-center justify-between gap-2">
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
                    {status.linkedEffectiveConcPpm !== null && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          onUpdateRow(activeLinkRow.id, {
                            [concField]: Number(
                              (status.linkedEffectiveConcPpm as number).toFixed(
                                3
                              )
                            ),
                          })
                        }
                      >
                        Explicitly Copy Value to Survey
                      </Button>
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
    </div>
  );
}
