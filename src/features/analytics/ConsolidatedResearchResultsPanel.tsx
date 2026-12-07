'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Columns3,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ActiveModule,
  Experiment,
  OverviewWorkspaceTab,
  Precursor,
  ResearchAnalyticsTab,
  ResearchProject,
  ScientificReviewStatus,
  Support,
  SynthesisWorksheetViewTab,
} from '../../domain/models/types';
import {
  CONSOLIDATED_RESULT_QUANTITY_META,
  ConsolidatedResearchResultQuantityKey,
  ConsolidatedResearchResultRow,
  ConsolidatedResultQualifier,
  buildConsolidatedResearchResults,
  buildConsolidatedResultComparisonData,
  buildConsolidatedSynthesisSummaryMatrix,
  exportConsolidatedResearchResultsCsv,
  filterConsolidatedResearchResults,
} from '../../domain/synthesis/synthesisWorksheetEngine';
import { formatScientificNumber } from '../../domain/calculations/seaMath';
import { triggerTextDownload } from '../../services/import-export/backup';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PROVENANCE_LABELS,
} from '../../components/ui/Primitives';

type OptionalSummaryColumnId =
  | 'project'
  | 'support'
  | 'supportLot'
  | 'qualifier'
  | 'sdSem'
  | 'notes';

const OPTIONAL_COLUMN_LABELS: Record<OptionalSummaryColumnId, string> = {
  project: 'Project',
  support: 'Support Identity',
  supportLot: 'Support Grade / Lot',
  qualifier: 'Qualifier',
  sdSem: 'SD / SEM',
  notes: 'Summary / Assumption Note',
};

const QUALIFIER_LABELS: Record<ConsolidatedResultQualifier, string> = {
  valid_numeric: 'Valid Numeric',
  valid_zero: 'Valid Zero',
  derived_summary: 'Verified Derived Summary',
  below_lod: '<LOD',
  below_loq: '<LOQ',
  not_detected: 'ND',
  not_measured: 'Not Measured',
  missing: 'Missing',
  excluded_by_user: 'Excluded',
  instrument_invalid: 'Instrument Invalid',
  qualified_only: 'Qualified Only',
  incompatible_units: 'Blocked (Units)',
  incompatible_basis: 'Blocked (Basis)',
  incompatible_methods: 'Blocked (Methods)',
  invalid_association: 'Blocked (Association)',
  distinct_samples: 'Blocked (Samples)',
};

const QUANTITY_KEYS = Object.keys(
  CONSOLIDATED_RESULT_QUANTITY_META
) as ConsolidatedResearchResultQuantityKey[];

interface ConsolidatedResearchResultsPanelProps {
  experiments: Experiment[];
  projects: ResearchProject[];
  supports: Support[];
  precursors: Precursor[];
  includeDemo: boolean;
  onNavigateToContext: (target: {
    module: ActiveModule;
    experimentUuid?: string;
    surveyDatasetId?: string;
    analyticalSessionId?: string;
    overviewTab?: OverviewWorkspaceTab;
    synthesisView?: SynthesisWorksheetViewTab;
    synthesisTrialId?: string | null;
    synthesisComponentId?: string | null;
    surveyTab?: string;
    analyticalTab?: string;
    analyticsTab?: ResearchAnalyticsTab;
    databasesTab?: 'supports' | 'precursors' | 'literature';
    highlightRecordId?: string;
  }) => void;
}

export function ConsolidatedResearchResultsPanel({
  experiments,
  projects,
  supports,
  precursors,
  includeDemo,
  onNavigateToContext,
}: ConsolidatedResearchResultsPanelProps) {
  const [viewMode, setViewMode] = useState<'results' | 'trial_matrix'>(
    'results'
  );
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [includeArchivedTrials, setIncludeArchivedTrials] = useState(false);
  const [visibleOptionalCols, setVisibleOptionalCols] = useState<
    OptionalSummaryColumnId[]
  >(['support']);

  // Research Result Filter State (§6)
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [experimentFilter, setExperimentFilter] = useState('all');
  const [supportFilter, setSupportFilter] = useState('all');
  const [supportLotFilter, setSupportLotFilter] = useState('');
  const [metalFilter, setMetalFilter] = useState('all');
  const [trialFilter, setTrialFilter] = useState('');
  const [quantityFilter, setQuantityFilter] = useState<
    ConsolidatedResearchResultQuantityKey | 'all'
  >('all');
  const [qualifierFilter, setQualifierFilter] = useState<
    ConsolidatedResultQualifier | 'all'
  >('all');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<
    ScientificReviewStatus | 'all'
  >('all');
  const [resultKindFilter, setResultKindFilter] = useState<
    'all' | 'recorded_result' | 'derived_statistical_summary' | 'derived_physical_result'
  >('all');

  // Row selection for Research Comparison Integration (§9)
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);

  const allResultRows = useMemo(
    () =>
      buildConsolidatedResearchResults(
        experiments,
        projects,
        supports,
        precursors,
        {
          includeDemo,
          includeArchivedTrials,
          includeEmptyRows: false,
        }
      ),
    [experiments, projects, supports, precursors, includeDemo, includeArchivedTrials]
  );

  const filteredRows = useMemo(
    () =>
      filterConsolidatedResearchResults(allResultRows, {
        projectId: projectFilter,
        experimentUuid: experimentFilter,
        supportId: supportFilter,
        supportGradeOrLot: supportLotFilter,
        elementSymbol: metalFilter,
        trialQuery: trialFilter,
        quantityKey: quantityFilter,
        qualifier: qualifierFilter,
        reviewStatus: reviewStatusFilter,
        resultKind: resultKindFilter,
        searchQuery,
      }),
    [
      allResultRows,
      projectFilter,
      experimentFilter,
      supportFilter,
      supportLotFilter,
      metalFilter,
      trialFilter,
      quantityFilter,
      qualifierFilter,
      reviewStatusFilter,
      resultKindFilter,
      searchQuery,
    ]
  );

  const trialSummaryRows = useMemo(
    () =>
      buildConsolidatedSynthesisSummaryMatrix(
        experiments,
        supports,
        precursors,
        { includeDemo }
      ),
    [experiments, supports, precursors, includeDemo]
  );

  // Dynamic filter option lists derived from live scoped records
  const availableMetals = useMemo(() => {
    const syms = new Set<string>();
    for (const r of allResultRows) {
      for (const token of r.elementSymbol.split(/[-+,\s/]+/)) {
        const clean = token.trim();
        if (clean && clean !== '—') syms.add(clean);
      }
    }
    return Array.from(syms).sort();
  }, [allResultRows]);

  const availableSupports = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of allResultRows) {
      if (r.supportId) {
        map.set(r.supportId, r.supportName);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [allResultRows]);

  const activeSelectedKeys = useMemo(() => {
    const validKeySet = new Set(allResultRows.map((r) => r.rowKey));
    return selectedRowKeys.filter((k) => validKeySet.has(k));
  }, [selectedRowKeys, allResultRows]);

  const comparisonReport = useMemo(
    () =>
      activeSelectedKeys.length > 0
        ? buildConsolidatedResultComparisonData(
            allResultRows,
            activeSelectedKeys
          )
        : null,
    [allResultRows, activeSelectedKeys]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    projectFilter !== 'all' ||
    experimentFilter !== 'all' ||
    supportFilter !== 'all' ||
    supportLotFilter.trim() !== '' ||
    metalFilter !== 'all' ||
    trialFilter.trim() !== '' ||
    quantityFilter !== 'all' ||
    qualifierFilter !== 'all' ||
    reviewStatusFilter !== 'all' ||
    resultKindFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setProjectFilter('all');
    setExperimentFilter('all');
    setSupportFilter('all');
    setSupportLotFilter('');
    setMetalFilter('all');
    setTrialFilter('');
    setQuantityFilter('all');
    setQualifierFilter('all');
    setReviewStatusFilter('all');
    setResultKindFilter('all');
  };

  const toggleOptionalColumn = (colId: OptionalSummaryColumnId) => {
    setVisibleOptionalCols((prev) =>
      prev.includes(colId)
        ? prev.filter((c) => c !== colId)
        : [...prev, colId]
    );
  };

  const toggleSelectRow = (rowKey: string) => {
    setSelectedRowKeys((prev) =>
      prev.includes(rowKey)
        ? prev.filter((k) => k !== rowKey)
        : [...prev, rowKey]
    );
  };

  const selectCompatibleVisible = () => {
    const targetQuantity =
      quantityFilter !== 'all'
        ? quantityFilter
        : activeSelectedKeys.length > 0
          ? allResultRows.find((r) => r.rowKey === activeSelectedKeys[0])
              ?.quantityKey
          : filteredRows.find((r) => r.value !== null)?.quantityKey;
    if (!targetQuantity) return;
    const keys = filteredRows
      .filter((r) => r.quantityKey === targetQuantity && r.value !== null)
      .map((r) => r.rowKey);
    setSelectedRowKeys(keys);
  };

  const handleExportCsv = (rowsToExport: ConsolidatedResearchResultRow[], suffix: string) => {
    const csv = exportConsolidatedResearchResultsCsv(rowsToExport);
    triggerTextDownload(
      csv,
      `sea-workbench-consolidated-results-${suffix}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const formatDisplayResultValue = (row: ConsolidatedResearchResultRow): string => {
    const decimals =
      CONSOLIDATED_RESULT_QUANTITY_META[row.quantityKey]?.decimals ?? 2;
    if (row.value !== null && Number.isFinite(row.value)) {
      const baseStr = formatScientificNumber(row.value, decimals);
      if (row.sd !== null && Number.isFinite(row.sd)) {
        return `${baseStr} ± ${formatScientificNumber(row.sd, decimals)}`;
      }
      return baseStr;
    }
    if (row.qualifier === 'incompatible_units') return 'Blocked (units)';
    if (row.qualifier === 'incompatible_basis') return 'Blocked (basis)';
    if (row.qualifier === 'invalid_association') return 'Blocked (association)';
    if (row.qualifier === 'incompatible_methods') return 'Blocked (methods)';
    if (row.qualifier === 'distinct_samples') return 'Blocked (samples)';
    if (row.qualifier === 'qualified_only') return 'Qualified only';
    return '—';
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader
          title={`Consolidated Research Results (${
            viewMode === 'results'
              ? `${filteredRows.length} of ${allResultRows.length} records`
              : `${trialSummaryRows.length} trial records`
          })`}
          subtitle="Live deterministic projection over authoritative experiment, trial, component, analytical, and survey records."
          action={
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                role="tablist"
                aria-label="Summary Data View Mode"
                className="inline-flex border border-[#E5E7EB] bg-[#F3F4F6] p-0.5 rounded-[5px]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'results'}
                  onClick={() => setViewMode('results')}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                    viewMode === 'results'
                      ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                      : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                  }`}
                >
                  Result Records
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'trial_matrix'}
                  onClick={() => setViewMode('trial_matrix')}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                    viewMode === 'trial_matrix'
                      ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                      : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                  }`}
                >
                  Trial Overview
                </button>
              </div>

              {viewMode === 'results' && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowColumnPicker((v) => !v)}
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    Columns
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={filteredRows.length === 0}
                    onClick={() => handleExportCsv(filteredRows, 'filtered')}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export CSV
                  </Button>
                </>
              )}
            </div>
          }
        />

        {viewMode === 'results' && (
          <>
            {/* Compact Primary Filter Bar (§6) */}
            <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#F8F9FA] space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="search"
                  aria-label="Search consolidated research results"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, catalyst, support, lot, metal..."
                  className="h-7 px-2.5 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827] w-52 sm:w-60 focus:outline-none focus:border-[#0F52BA]"
                />

                <select
                  aria-label="Filter by recorded quantity"
                  value={quantityFilter}
                  onChange={(e) =>
                    setQuantityFilter(
                      e.target.value as
                        | ConsolidatedResearchResultQuantityKey
                        | 'all'
                    )
                  }
                  className="h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                >
                  <option value="all">All Quantities</option>
                  {QUANTITY_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {CONSOLIDATED_RESULT_QUANTITY_META[k].shortLabel} (
                      {CONSOLIDATED_RESULT_QUANTITY_META[k].defaultUnit})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by metal identity"
                  value={metalFilter}
                  onChange={(e) => setMetalFilter(e.target.value)}
                  className="h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                >
                  <option value="all">All Metals</option>
                  {availableMetals.map((sym) => (
                    <option key={sym} value={sym}>
                      {sym}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by review status"
                  value={reviewStatusFilter}
                  onChange={(e) =>
                    setReviewStatusFilter(
                      e.target.value as ScientificReviewStatus | 'all'
                    )
                  }
                  className="h-7 px-2 text-[11.5px] bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                >
                  <option value="all">All Review States</option>
                  <option value="Unreviewed">Unreviewed</option>
                  <option value="Pending Peer Review">Pending Peer Review</option>
                  <option value="Reviewed">Reviewed</option>
                  <option value="Demonstration Fixture">
                    Demonstration Fixture
                  </option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowMoreFilters((v) => !v)}
                  aria-expanded={showMoreFilters}
                  className={`inline-flex items-center gap-1 h-7 px-2 text-[11.5px] font-medium rounded-[5px] border cursor-pointer ${
                    showMoreFilters
                      ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                      : 'bg-white border-[#D1D5DB] text-[#374151] hover:text-[#111827]'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  More Filters
                </button>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={selectCompatibleVisible}
                  disabled={filteredRows.length === 0}
                  title="Select visible rows sharing a compatible quantity for comparison"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Compare Compatible
                </Button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>

              {/* Progressive Disclosure Filter Drawer (§6) */}
              {showMoreFilters && (
                <div className="pt-2 border-t border-[#E5E7EB] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11.5px]">
                  <select
                    aria-label="Filter by project"
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">All Projects</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by experiment"
                    value={experimentFilter}
                    onChange={(e) => setExperimentFilter(e.target.value)}
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">All Experiments</option>
                    {experiments.map((e) => (
                      <option key={e.uuid} value={e.uuid}>
                        {e.experimentId}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by support material"
                    value={supportFilter}
                    onChange={(e) => setSupportFilter(e.target.value)}
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">All Supports</option>
                    {availableSupports.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    aria-label="Filter by support grade or lot"
                    value={supportLotFilter}
                    onChange={(e) => setSupportLotFilter(e.target.value)}
                    placeholder="Grade / Lot..."
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  />

                  <input
                    type="text"
                    aria-label="Filter by trial"
                    value={trialFilter}
                    onChange={(e) => setTrialFilter(e.target.value)}
                    placeholder="Trial (e.g. Trial 1)..."
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  />

                  <select
                    aria-label="Filter by measurement qualifier"
                    value={qualifierFilter}
                    onChange={(e) =>
                      setQualifierFilter(
                        e.target.value as ConsolidatedResultQualifier | 'all'
                      )
                    }
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">All Qualifiers</option>
                    <option value="valid_numeric">Valid Numeric</option>
                    <option value="valid_zero">Valid Zero</option>
                    <option value="derived_summary">Verified Derived</option>
                    <option value="qualified_only">Qualified Only (&lt;LOD/ND)</option>
                    <option value="incompatible_units">Blocked (Units)</option>
                    <option value="incompatible_basis">Blocked (Basis)</option>
                    <option value="invalid_association">Blocked (Association)</option>
                    <option value="incompatible_methods">Blocked (Methods)</option>
                    <option value="distinct_samples">Blocked (Samples)</option>
                  </select>

                  <select
                    aria-label="Filter by result category"
                    value={resultKindFilter}
                    onChange={(e) =>
                      setResultKindFilter(
                        e.target.value as
                          | 'all'
                          | 'recorded_result'
                          | 'derived_statistical_summary'
                          | 'derived_physical_result'
                      )
                    }
                    className="h-7 px-2 bg-white border border-[#D1D5DB] rounded-[5px] text-[#111827]"
                  >
                    <option value="all">Recorded &amp; Derived</option>
                    <option value="recorded_result">Recorded Results Only</option>
                    <option value="derived_physical_result">Calculated physical results</option>
                    <option value="derived_statistical_summary">
                      Derived Summaries Only
                    </option>
                  </select>

                  <label className="inline-flex items-center gap-1.5 px-2 h-7 bg-white border border-[#D1D5DB] rounded-[5px] text-[#374151] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeArchivedTrials}
                      onChange={(e) =>
                        setIncludeArchivedTrials(e.target.checked)
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span>Archived Trials</span>
                  </label>
                </div>
              )}

              {/* Column Visibility Controls (§5) */}
              {showColumnPicker && (
                <div className="pt-2 border-t border-[#E5E7EB] flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-[#374151]">
                    Additional Columns:
                  </span>
                  {(
                    Object.keys(
                      OPTIONAL_COLUMN_LABELS
                    ) as OptionalSummaryColumnId[]
                  ).map((colId) => {
                    const checked = visibleOptionalCols.includes(colId);
                    return (
                      <label
                        key={colId}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] border cursor-pointer select-none ${
                          checked
                            ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                            : 'bg-white border-[#E5E7EB] text-[#4B5563]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOptionalColumn(colId)}
                          className="accent-[#0F52BA]"
                        />
                        <span>{OPTIONAL_COLUMN_LABELS[colId]}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Results Comparison & Uncertainty Inspector (§9) */}
            {comparisonReport && (
              <div className="px-3 py-3 border-b border-[#E5E7EB] bg-[#F8FAFC] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-semibold text-[#111827]">
                      Selected Results Comparison ({activeSelectedKeys.length}{' '}
                      selected)
                    </span>
                    <span className="font-mono text-[11px] text-[#0F52BA]">
                      {comparisonReport.quantityLabel}
                      {comparisonReport.targetUnit
                        ? ` (${comparisonReport.targetUnit})`
                        : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {comparisonReport.isCompatible && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          handleExportCsv(
                            allResultRows.filter((r) =>
                              activeSelectedKeys.includes(r.rowKey)
                            ),
                            'selected-comparison'
                          )
                        }
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        Export Selected CSV
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedRowKeys([])}
                    >
                      <X className="w-3.5 h-3.5" />
                      Clear
                    </Button>
                  </div>
                </div>

                {!comparisonReport.isCompatible ? (
                  <div
                    role="alert"
                    className="px-3 py-2 text-[11.5px] bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-[5px]"
                  >
                    {comparisonReport.incompatibilityReason}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {comparisonReport.assumptionNotes.length > 0 && (
                      <div className="px-2.5 py-1.5 text-[11px] bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] rounded-[5px]">
                        <strong>Explicit Assumptions:</strong>{' '}
                        {comparisonReport.assumptionNotes.join(' ')}
                      </div>
                    )}

                    {comparisonReport.comparabilityWarnings.length > 0 && (
                      <div
                        role="status"
                        className="px-2.5 py-1.5 text-[11px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] rounded-[5px] space-y-0.5"
                      >
                        <div className="font-semibold">
                          Scientific Comparability Notices:
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {comparisonReport.comparabilityWarnings.map(
                            (warning, wIdx) => (
                              <li key={wIdx}>{warning}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}

                    {/* Publication-Clean SVG Dot & Error-Bar Comparison Chart (§9) */}
                    {(() => {
                      const pts = comparisonReport.points;
                      const lows = pts.map((p) =>
                        p.sd !== null ? p.value - p.sd : p.value
                      );
                      const highs = pts.map((p) =>
                        p.sd !== null ? p.value + p.sd : p.value
                      );
                      const rawMin = Math.min(...lows);
                      const rawMax = Math.max(...highs);
                      const span = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.1, 1e-6);
                      const axisMin = rawMin - span * 0.12;
                      const axisMax = rawMax + span * 0.12;
                      const rowH = 26;
                      const topPad = 14;
                      const bottomPad = 26;
                      const leftPad = 210;
                      const rightPad = 92;
                      const width = 760;
                      const plotW = width - leftPad - rightPad;
                      const height = topPad + pts.length * rowH + bottomPad;
                      const xScale = (v: number) =>
                        leftPad + ((v - axisMin) / (axisMax - axisMin)) * plotW;

                      const axisSpan = axisMax - axisMin;
                      const tickDecimals =
                        axisSpan < 0.05 ? 3 : axisSpan < 0.5 ? 2 : axisSpan < 5 ? 2 : 1;
                      const tickFractions =
                        rawMax - rawMin < 1e-9 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
                      const ticks = tickFractions.map(
                        (f) => axisMin + f * axisSpan
                      );

                      return (
                        <div className="bg-white border border-[#E5E7EB] rounded-[6px] p-2 overflow-x-auto">
                          <svg
                            role="img"
                            aria-label={`Comparison figure for ${comparisonReport.quantityLabel}`}
                            viewBox={`0 0 ${width} ${height}`}
                            className="w-full min-w-[540px] max-w-[840px] h-auto"
                          >
                            {ticks.map((t, i) => {
                              const x = xScale(t);
                              return (
                                <g key={i}>
                                  <line
                                    x1={x}
                                    y1={topPad}
                                    x2={x}
                                    y2={height - bottomPad}
                                    stroke="#E5E7EB"
                                    strokeDasharray="2 2"
                                  />
                                  <text
                                    x={x}
                                    y={height - 8}
                                    textAnchor="middle"
                                    fontSize="9.5"
                                    fill="#6B7280"
                                    fontFamily="monospace"
                                  >
                                    {formatScientificNumber(t, tickDecimals)}
                                  </text>
                                </g>
                              );
                            })}
                            <line
                              x1={leftPad}
                              y1={height - bottomPad}
                              x2={width - rightPad}
                              y2={height - bottomPad}
                              stroke="#9CA3AF"
                            />
                            {pts.map((p, idx) => {
                              const cy = topPad + idx * rowH + rowH / 2;
                              const cx = xScale(p.value);
                              const xLow =
                                p.sd !== null ? xScale(p.value - p.sd) : cx;
                              const xHigh =
                                p.sd !== null ? xScale(p.value + p.sd) : cx;
                              const color =
                                p.resultKind === 'derived_statistical_summary'
                                  ? '#0F52BA'
                                  : '#047857';
                              return (
                                <g key={p.rowKey}>
                                  <text
                                    x={leftPad - 8}
                                    y={cy + 3.5}
                                    textAnchor="end"
                                    fontSize="10"
                                    fill="#111827"
                                    fontFamily="monospace"
                                  >
                                    {p.label.length > 30
                                      ? `${p.label.slice(0, 29)}…`
                                      : p.label}
                                  </text>
                                  {p.sd !== null && (
                                    <>
                                      <line
                                        x1={xLow}
                                        y1={cy}
                                        x2={xHigh}
                                        y2={cy}
                                        stroke={color}
                                        strokeWidth="1.5"
                                      />
                                      <line
                                        x1={xLow}
                                        y1={cy - 4}
                                        x2={xLow}
                                        y2={cy + 4}
                                        stroke={color}
                                        strokeWidth="1.5"
                                      />
                                      <line
                                        x1={xHigh}
                                        y1={cy - 4}
                                        x2={xHigh}
                                        y2={cy + 4}
                                        stroke={color}
                                        strokeWidth="1.5"
                                      />
                                    </>
                                  )}
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r="4"
                                    fill={color}
                                    stroke="#FFFFFF"
                                    strokeWidth="1"
                                  />
                                  <text
                                    x={width - rightPad + 8}
                                    y={cy + 3.5}
                                    textAnchor="start"
                                    fontSize="9.5"
                                    fill="#374151"
                                    fontFamily="monospace"
                                  >
                                    {formatScientificNumber(p.value, 2)}
                                    {p.sd !== null
                                      ? ` ± ${formatScientificNumber(p.sd, 2)}`
                                      : ''}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                      );
                    })()}

                    {/* Descriptive Statistics Across Selected Compatible Records */}
                    <div className="space-y-1.5 px-2.5 py-2 bg-white border border-[#E5E7EB] rounded-[5px]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#374151]">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            Selected Records:{' '}
                            <strong>{comparisonReport.points.length}</strong>
                          </span>
                          {comparisonReport.descriptiveStats && (
                            <>
                              <span>
                                Unweighted Mean of Selected:{' '}
                                <strong>
                                  {formatScientificNumber(
                                    comparisonReport.descriptiveStats.mean,
                                    3
                                  )}{' '}
                                  {comparisonReport.targetUnit}
                                </strong>
                              </span>
                              <span>
                                Between-Result SD (s, n−1):{' '}
                                <strong>
                                  {comparisonReport.descriptiveStats
                                    .sampleStdDev !== null
                                    ? formatScientificNumber(
                                        comparisonReport.descriptiveStats
                                          .sampleStdDev,
                                        3
                                      )
                                    : 'N/A (n<2)'}
                                </strong>
                              </span>
                              <span>
                                Median:{' '}
                                <strong>
                                  {formatScientificNumber(
                                    comparisonReport.descriptiveStats.median,
                                    3
                                  )}
                                </strong>
                              </span>
                            </>
                          )}
                        </div>
                        <span className="font-sans text-[10.5px] text-[#6B7280]">
                          Error bars: ±1 sample SD of analytical replicates (when n≥2); points without bars are single observations or trial records.
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#4B5563] border-t border-[#F3F4F6] pt-1">
                        <span>{comparisonReport.summaryMeanBasisLabel}</span>
                        <span className="text-[#6B7280]">
                          Descriptive comparison only — no causal inference or parameter ranking.
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Main Consolidated Research Results Data Table (§5, §7, §12) */}
            {filteredRows.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2.5">
                <p className="text-[12.5px] text-[#4B5563]">
                  No consolidated research results match the active filters.
                </p>
                {hasActiveFilters && (
                  <Button size="sm" variant="secondary" onClick={resetFilters}>
                    Reset Filters
                  </Button>
                )}
              </div>
            ) : (
              <div
                role="region"
                aria-label="Consolidated Research Results Table"
                className="overflow-x-auto"
              >
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] font-mono text-[10.5px] font-semibold text-[#4B5563]">
                      <th scope="col" className="py-2 px-2 w-7">
                        <span className="sr-only">Compare</span>
                      </th>
                      {visibleOptionalCols.includes('project') && (
                        <th scope="col" className="py-2 px-2">
                          Project
                        </th>
                      )}
                      <th scope="col" className="py-2 px-2">
                        Experiment / Catalyst
                      </th>
                      {visibleOptionalCols.includes('support') && (
                        <th scope="col" className="py-2 px-2">
                          Support
                        </th>
                      )}
                      {visibleOptionalCols.includes('supportLot') && (
                        <th scope="col" className="py-2 px-2">
                          Grade / Lot
                        </th>
                      )}
                      <th scope="col" className="py-2 px-2">
                        Trial
                      </th>
                      <th scope="col" className="py-2 px-2">
                        Component
                      </th>
                      <th scope="col" className="py-2 px-2">
                        Result Quantity
                      </th>
                      <th scope="col" className="py-2 px-2 text-right">
                        Value / Summary
                      </th>
                      <th scope="col" className="py-2 px-2">
                        Unit
                      </th>
                      <th scope="col" className="py-2 px-2 text-right">
                        n
                      </th>
                      {visibleOptionalCols.includes('sdSem') && (
                        <th scope="col" className="py-2 px-2 text-right">
                          SD / SEM
                        </th>
                      )}
                      {visibleOptionalCols.includes('qualifier') && (
                        <th scope="col" className="py-2 px-2">
                          Qualifier
                        </th>
                      )}
                      <th scope="col" className="py-2 px-2">
                        Provenance / Review
                      </th>
                      {visibleOptionalCols.includes('notes') && (
                        <th scope="col" className="py-2 px-2">
                          Note / Basis
                        </th>
                      )}
                      <th scope="col" className="py-2 px-2 text-right">
                        Sources
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredRows.map((row) => {
                      const isSelected = activeSelectedKeys.includes(row.rowKey);
                      const isExpanded = expandedRowKey === row.rowKey;
                      const isDerived =
                        row.resultKind !== 'recorded_result';

                      return (
                        <React.Fragment key={row.rowKey}>
                          <tr
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-[#EFF6FF]/60'
                                : 'hover:bg-[#F8F9FA]'
                            }`}
                          >
                            <td className="py-1.5 px-2 align-middle">
                              <input
                                type="checkbox"
                                aria-label={`Select ${row.experimentId} ${row.trialLabel} ${row.elementSymbol} ${row.quantityLabel} for comparison`}
                                checked={isSelected}
                                onChange={() => toggleSelectRow(row.rowKey)}
                                className="accent-[#0F52BA] cursor-pointer"
                              />
                            </td>

                            {visibleOptionalCols.includes('project') && (
                              <td className="py-1.5 px-2 font-mono whitespace-nowrap text-[#374151]">
                                {row.projectCode}
                              </td>
                            )}

                            <td className="py-1.5 px-2 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedRowKey(
                                      isExpanded ? null : row.rowKey
                                    )
                                  }
                                  aria-label={`Toggle details for ${row.experimentId} ${row.trialLabel} ${row.quantityLabel}`}
                                  aria-expanded={isExpanded}
                                  className="text-[#6B7280] hover:text-[#111827] cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                </button>
                                <span className="font-mono font-semibold text-[#111827]">
                                  {row.experimentId}
                                </span>
                              </div>
                              <div className="font-mono text-[10.5px] text-[#0F52BA] pl-4">
                                {row.catalystShorthand}
                              </div>
                            </td>

                            {visibleOptionalCols.includes('support') && (
                              <td className="py-1.5 px-2 max-w-[160px]">
                                <div className="truncate font-medium text-[#111827]">
                                  {row.supportName}
                                </div>
                                {row.supportGradeOrLot !== '—' && (
                                  <div className="truncate font-mono text-[10px] text-[#6B7280]">
                                    {row.supportGradeOrLot}
                                  </div>
                                )}
                              </td>
                            )}

                            {visibleOptionalCols.includes('supportLot') && (
                              <td className="py-1.5 px-2 font-mono text-[10.5px] text-[#4B5563]">
                                {row.supportGradeOrLot}
                              </td>
                            )}

                            <td className="py-1.5 px-2 font-mono whitespace-nowrap">
                              <span>{row.trialLabel}</span>
                              {row.trialStatus === 'Archived' && (
                                <span className="ml-1 text-[10px] text-[#6B7280]">
                                  (Arch)
                                </span>
                              )}
                            </td>

                            <td className="py-1.5 px-2 font-mono whitespace-nowrap font-semibold text-[#1E3A8A]">
                              {row.componentOrder !== null
                                ? `M${row.componentOrder}:${row.elementSymbol}`
                                : row.elementSymbol}
                            </td>

                            <td className="py-1.5 px-2">
                              <div className="font-medium text-[#111827]">
                                {
                                  CONSOLIDATED_RESULT_QUANTITY_META[
                                    row.quantityKey
                                  ].shortLabel
                                }
                              </div>
                              <div
                                className={`text-[10px] font-mono ${
                                  isDerived
                                    ? 'text-[#0F52BA]'
                                    : 'text-[#6B7280]'
                                }`}
                              >
                                {isDerived ? 'Derived' : 'Recorded'}
                              </div>
                            </td>

                            <td
                              className={`py-1.5 px-2 text-right font-mono tabular-nums whitespace-nowrap font-semibold ${
                                row.qualifier === 'incompatible_units' ||
                                row.qualifier === 'incompatible_basis' ||
                                row.qualifier === 'invalid_association' ||
                                row.qualifier === 'incompatible_methods' ||
                                row.qualifier === 'distinct_samples'
                                  ? 'text-[#B91C1C]'
                                  : isDerived
                                    ? 'text-[#1E3A8A]'
                                    : 'text-[#111827]'
                              }`}
                              title={
                                row.value !== null
                                  ? `Stored value: ${String(row.value)} ${row.unit}`
                                  : row.summaryNote
                              }
                            >
                              {formatDisplayResultValue(row)}
                            </td>

                            <td className="py-1.5 px-2 font-mono text-[#4B5563] whitespace-nowrap">
                              {row.unit}
                            </td>

                            <td className="py-1.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-[#374151]">
                              {row.validReplicateCount}
                              {row.measurementCount > row.validReplicateCount
                                ? `/${row.measurementCount}`
                                : ''}
                            </td>

                            {visibleOptionalCols.includes('sdSem') && (
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-[#4B5563]">
                                {row.sd !== null
                                  ? `${formatScientificNumber(row.sd, 2)} / ${formatScientificNumber(row.sem, 2)}`
                                  : '—'}
                              </td>
                            )}

                            {visibleOptionalCols.includes('qualifier') && (
                              <td className="py-1.5 px-2 font-mono text-[10.5px] whitespace-nowrap text-[#374151]">
                                {QUALIFIER_LABELS[row.qualifier]}
                              </td>
                            )}

                            <td className="py-1.5 px-2 whitespace-nowrap">
                              <div className="text-[10.5px] text-[#374151]">
                                {row.isDemonstration
                                  ? 'Synthetic Demo'
                                  : PROVENANCE_LABELS[row.provenance]}
                              </div>
                              <div className="text-[10px] font-mono text-[#6B7280]">
                                {row.reviewStatus}
                              </div>
                            </td>

                            {visibleOptionalCols.includes('notes') && (
                              <td className="py-1.5 px-2 max-w-[200px] text-[10.5px] text-[#4B5563]">
                                <div className="truncate" title={row.summaryNote}>
                                  {row.summaryNote}
                                </div>
                                {row.assumptionNote && (
                                  <div
                                    className="truncate text-[#92400E]"
                                    title={row.assumptionNote}
                                  >
                                    {row.assumptionNote}
                                  </div>
                                )}
                              </td>
                            )}

                            <td className="py-1.5 px-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigateToContext({
                                      module: 'batch-synthesis',
                                      experimentUuid: row.experimentUuid,
                                      synthesisView: 'results',
                                      synthesisTrialId: row.trialId,
                                      synthesisComponentId: row.componentId,
                                      highlightRecordId: row.componentId
                                        ? `${row.trialId}:${row.componentId}`
                                        : row.trialId,
                                    })
                                  }
                                  className="px-1.5 py-0.5 text-[10.5px] font-medium text-[#0F52BA] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-[4px] cursor-pointer"
                                  title="Open Trial & Component Results Worksheet"
                                >
                                  Results
                                </button>
                                {row.sourceAnalyticalSessionId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigateToContext({
                                        module: 'analytical',
                                        experimentUuid: row.experimentUuid,
                                        analyticalSessionId:
                                          row.sourceAnalyticalSessionId ??
                                          undefined,
                                        analyticalTab: 'samples',
                                        highlightRecordId:
                                          row.sourceAnalyticalMeasurementId ??
                                          undefined,
                                      })
                                    }
                                    className="px-1.5 py-0.5 text-[10.5px] font-medium text-[#374151] bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-[4px] cursor-pointer"
                                    title="Open Linked Analytical Session"
                                  >
                                    Assay
                                  </button>
                                )}
                                {row.sourceSurveyDatasetId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigateToContext({
                                        module: 'uptake-survey',
                                        experimentUuid: row.experimentUuid,
                                        surveyDatasetId:
                                          row.sourceSurveyDatasetId ??
                                          undefined,
                                        surveyTab: 'data',
                                        highlightRecordId:
                                          row.sourceSurveyMeasurementId ??
                                          undefined,
                                      })
                                    }
                                    className="px-1.5 py-0.5 text-[10.5px] font-medium text-[#374151] bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-[4px] cursor-pointer"
                                    title="Open Linked Survey Dataset"
                                  >
                                    Survey
                                  </button>
                                )}
                                {row.hasFigures && row.figureTargetModule && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigateToContext({
                                        module: row.figureTargetModule!,
                                        experimentUuid: row.experimentUuid,
                                        surveyDatasetId:
                                          row.figureTargetModule ===
                                          'uptake-survey'
                                            ? (row.sourceSurveyDatasetId ??
                                              undefined)
                                            : undefined,
                                        analyticalSessionId:
                                          row.figureTargetModule ===
                                          'analytical'
                                            ? (row.sourceAnalyticalSessionId ??
                                              undefined)
                                            : undefined,
                                        surveyTab:
                                          row.figureTargetModule ===
                                          'uptake-survey'
                                            ? 'figures'
                                            : undefined,
                                        analyticalTab:
                                          row.figureTargetModule ===
                                          'analytical'
                                            ? 'figures'
                                            : undefined,
                                      })
                                    }
                                    className="px-1.5 py-0.5 text-[10.5px] font-medium text-[#374151] bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-[4px] cursor-pointer"
                                    title="Open Scientific Figure"
                                  >
                                    Figure
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Contextual Progressive Disclosure Detail Row */}
                          {isExpanded && (
                            <tr className="bg-[#F8F9FA]">
                              <td
                                colSpan={16}
                                className="px-4 py-2.5 text-[11px] text-[#374151] space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                                  <span>
                                    <strong>Project:</strong> {row.projectCode} —{' '}
                                    {row.projectName}
                                  </span>
                                  <span>
                                    <strong>Support:</strong> {row.supportName} (
                                    {row.supportGradeOrLot}) · BET{' '}
                                    {formatScientificNumber(
                                      row.effectiveBetSurfaceAreaM2G,
                                      1
                                    )}{' '}
                                    m²/g
                                  </span>
                                  <span>
                                    <strong>Precursor:</strong>{' '}
                                    {row.precursorName}
                                  </span>
                                  <span>
                                    <strong>Exact Stored Value:</strong>{' '}
                                    <span className="font-mono">
                                      {row.value !== null
                                        ? `${String(row.value)} ${row.unit}`
                                        : 'null (unavailable)'}
                                    </span>
                                  </span>
                                  <span>
                                    <strong>Method / Aggregation:</strong>{' '}
                                    <span className="font-mono">
                                      {row.measurementMethod}
                                    </span>{' '}
                                    ({row.aggregationLevel.replace(/_/g, ' ')})
                                  </span>
                                  <span>
                                    <strong>Qualifier:</strong>{' '}
                                    <Badge variant="neutral">
                                      {QUALIFIER_LABELS[row.qualifier]}
                                    </Badge>
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[#4B5563]">
                                    <strong>Summary:</strong> {row.summaryNote}
                                    {row.assumptionNote
                                      ? ` · Basis/Conversion: ${row.assumptionNote}`
                                      : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNavigateToContext({
                                        module: 'batch-synthesis',
                                        experimentUuid: row.experimentUuid,
                                        synthesisView: 'trials',
                                        synthesisTrialId: row.trialId,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-[#0F52BA] font-medium hover:underline cursor-pointer"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Open Trial Record ({row.trialLabel})
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Trial Overview Matrix Mode (Phase 10.1 Catalyst & Trial Summary Matrix) */}
        {viewMode === 'trial_matrix' && (
          <>
            {trialSummaryRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B7280]">
                No synthesis trials in current scope.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  aria-label="Consolidated Catalyst and Trial Summary Matrix"
                  className="w-full text-xs text-left border-collapse"
                >
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] font-mono text-[11px] font-semibold text-[#4B5563]">
                      <th scope="col" className="py-2 px-2.5">
                        Experiment / Batch
                      </th>
                      <th scope="col" className="py-2 px-2.5">
                        Catalyst Shorthand
                      </th>
                      <th scope="col" className="py-2 px-2.5">
                        Trial
                      </th>
                      <th scope="col" className="py-2 px-2.5">
                        Support &amp; Effective BET
                      </th>
                      <th scope="col" className="py-2 px-2.5">
                        Active Components
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Component Wt%
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Component Γ (µmol/m²)
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Total Wt% / Total Γ
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        pH (pHi → pHf)
                      </th>
                      <th scope="col" className="py-2 px-2.5 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {trialSummaryRows.map((row) => (
                      <tr
                        key={`${row.experimentUuid}-${row.trialId}`}
                        className="hover:bg-[#F8F9FA]"
                      >
                        <td className="py-2 px-2.5 font-mono whitespace-nowrap">
                          <div className="font-semibold text-[#111827]">
                            {row.experimentId}
                          </div>
                          {(row.batchNumber || row.setNumber) && (
                            <div className="text-[10.5px] text-[#6B7280]">
                              {[row.batchNumber, row.setNumber]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2.5 font-mono font-semibold text-[#0F52BA] whitespace-nowrap">
                          {row.catalystShorthand}
                        </td>
                        <td className="py-2 px-2.5 font-mono whitespace-nowrap">
                          #{row.trialNumber} {row.trialLabel}
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="font-medium text-[#111827]">
                            {row.supportName}
                          </div>
                          <div className="font-mono text-[10.5px] text-[#6B7280]">
                            {row.supportBatchNo
                              ? `Lot ${row.supportBatchNo} · `
                              : ''}
                            BET{' '}
                            {formatScientificNumber(
                              row.effectiveBetSurfaceAreaM2G,
                              1
                            )}{' '}
                            m²/g
                          </div>
                        </td>
                        <td className="py-2 px-2.5 font-mono">
                          {row.components
                            .map((c) => `M${c.order}:${c.symbol}`)
                            .join(', ')}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                          {row.components
                            .map(
                              (c) =>
                                `${c.symbol}: ${formatScientificNumber(
                                  c.weightLoadingWtPct,
                                  2
                                )}`
                            )
                            .join(' | ')}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                          {row.components
                            .map(
                              (c) =>
                                `${c.symbol}: ${formatScientificNumber(
                                  c.surfaceDensityUmolM2,
                                  2
                                )}`
                            )
                            .join(' | ')}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                          <div>
                            {formatScientificNumber(
                              row.totalRecordedWeightLoadingWtPct,
                              2
                            )}{' '}
                            wt%
                          </div>
                          <div className="text-[10.5px] text-[#6B7280]">
                            {formatScientificNumber(
                              row.totalRecordedSurfaceDensityUmolM2,
                              2
                            )}{' '}
                            µmol/m²
                          </div>
                        </td>
                        <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                          {formatScientificNumber(row.initialPh, 2)} →{' '}
                          {formatScientificNumber(row.finalPh, 2)}
                        </td>
                        <td className="py-2 px-2.5 text-right whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              onNavigateToContext({
                                module: 'batch-synthesis',
                                experimentUuid: row.experimentUuid,
                                synthesisView: 'results',
                                synthesisTrialId: row.trialId,
                              })
                            }
                          >
                            <ExternalLink className="w-3 h-3 mr-1" />
                            Worksheet
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
