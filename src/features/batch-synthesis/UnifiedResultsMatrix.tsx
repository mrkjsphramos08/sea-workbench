'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  ExternalLink,
  Link2,
  Redo2,
  Undo2,
} from 'lucide-react';
import type {
  ActiveModule,
  BatchConfiguration,
  Experiment,
  SynthesisWorksheetViewTab,
} from '../../domain/models/types';
import { formatScientificNumber } from '../../domain/calculations/seaMath';
import {
  buildIntegratedTrialMeasurementRows,
  synthesisStatusLabel,
  type TrialComponentResultMatrixRow,
} from '../../domain/synthesis/synthesisWorksheetEngine';
import {
  buildScientificTrialResults,
  defaultBalanceBasis,
} from '../../domain/synthesis/scientificModelProjection';
import {
  buildTrialAnalyticalFilterToken,
  computeColumnMeanSd,
  computeRemovalPct,
  type ColumnMeanSdSummary,
} from '../../domain/synthesis/resultsMatrixSummary';
import { asPercentage } from '../../domain/calculations/synthesisModels';
import {
  Button,
  FormulaInspect,
  Panel,
  PanelHeader,
  tableHeaderBandClass,
  tableRowDenseClass,
} from '../../components/ui/Primitives';
import {
  GridColumnSpec,
  isCellInNormalizedSelection,
} from '../../domain/spreadsheet/spreadsheetEngine';
import { SpreadsheetCell } from '../../components/spreadsheet/SpreadsheetCell';
import type { useSpreadsheetGrid } from '../../components/spreadsheet/useSpreadsheetGrid';
import {
  NativeMetalAssessmentInput,
  ScientificNumber,
  formatLabDisplayNumber,
  type LabPrecisionKind,
} from './ScientificWorksheet';

interface UnifiedResultsMatrixProps {
  experiment: Experiment;
  batch: BatchConfiguration;
  resultMatrixRows: TrialComponentResultMatrixRow[];
  resultsTrialFilter: string;
  onResultsTrialFilterChange: (val: string) => void;
  resultsComponentFilter: string;
  onResultsComponentFilterChange: (val: string) => void;
  resultsColumnPreset: 'compact' | 'full';
  onResultsColumnPresetChange: (preset: 'compact' | 'full') => void;
  resultsColumns: GridColumnSpec<TrialComponentResultMatrixRow, unknown>[];
  resultsGrid: ReturnType<typeof useSpreadsheetGrid<TrialComponentResultMatrixRow>>;
  resultsGridRef: React.RefObject<HTMLDivElement | null>;
  highlightRecordId?: string | null;
  onUpdateBatch: (patch: Partial<BatchConfiguration>) => void;
  onJumpToTrials: (trialId: string) => void;
  onOpenPairModal: (trialId: string, componentId: string) => void;
  onNavigateToContext?: (target: {
    module: ActiveModule;
    surveyDatasetId?: string;
    analyticalSessionId?: string;
    surveyTab?: string;
    analyticalTab?: string;
    analyticalFilter?: string | null;
    highlightRecordId?: string;
    returnContext?: {
      module: ActiveModule;
      label: string;
      synthesisView?: SynthesisWorksheetViewTab | null;
      synthesisTrialId?: string | null;
      synthesisComponentId?: string | null;
      analyticalFilter?: string | null;
    } | null;
  }) => void;
}

function formatFooterMeanSd(
  summary: ColumnMeanSdSummary,
  decimals: number,
  unitSuffix = ''
): string {
  if (summary.n === 0 || summary.mean === null) return '—';
  const meanStr = formatScientificNumber(summary.mean, decimals);
  if (summary.sdAvailable && summary.sd !== null) {
    return `${meanStr} ± ${formatScientificNumber(summary.sd, decimals)}${unitSuffix} (n=${summary.n})`;
  }
  return `${meanStr}${unitSuffix} (n=${summary.n})`;
}

function statusPillClasses(status: string, hasReadyApparent: boolean): string {
  if (hasReadyApparent || status === 'ready') {
    return 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]';
  }
  if (
    status === 'distinct_samples' ||
    status === 'incompatible_units' ||
    status === 'ambiguous_basis'
  ) {
    return 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]';
  }
  return 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]';
}

export function UnifiedResultsMatrix({
  experiment,
  batch,
  resultMatrixRows,
  resultsTrialFilter,
  onResultsTrialFilterChange,
  resultsComponentFilter,
  onResultsComponentFilterChange,
  resultsColumnPreset,
  onResultsColumnPresetChange,
  resultsColumns,
  resultsGrid,
  resultsGridRef,
  highlightRecordId,
  onUpdateBatch,
  onJumpToTrials,
  onOpenPairModal,
  onNavigateToContext,
}: UnifiedResultsMatrixProps) {
  const [matrixMode, setMatrixMode] = useState<'derived' | 'recorded'>('derived');
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
  const [showMeasurementDrilldown, setShowMeasurementDrilldown] = useState(false);

  const trials = useMemo(() => batch.trials ?? [], [batch.trials]);
  const activeTrials = trials.filter((t) => t.status === 'Active');
  const metalComponents = batch.metalComponents ?? [];

  const integratedMeasurements = useMemo(
    () => buildIntegratedTrialMeasurementRows({ ...experiment, batch }),
    [experiment, batch]
  );

  const scientificResults = useMemo(() => {
    const fullMatrix = resultMatrixRows;
    return buildScientificTrialResults(
      { ...experiment, batch },
      fullMatrix,
      integratedMeasurements
    );
  }, [experiment, batch, resultMatrixRows, integratedMeasurements]);

  const sciByRowKey = useMemo(() => {
    const map = new Map<string, (typeof scientificResults)[number]>();
    for (const item of scientificResults) {
      map.set(item.row.rowKey, item);
    }
    return map;
  }, [scientificResults]);

  // Unified row entries for display + footer Mean ± SD (strictly n >= 2 gated)
  const unifiedRows = useMemo(() => {
    return resultMatrixRows.map((row) => {
      const sci = sciByRowKey.get(row.rowKey) ?? null;
      const trial = trials.find((t) => t.id === row.trialId) ?? null;
      const removalPct = computeRemovalPct({
        initialMean: row.initialSummary.mean,
        finalMean: row.finalSummary.mean,
        initialStatus: row.initialSummary.status,
        finalStatus: row.finalSummary.status,
        deltaStatus: row.verifiedDeltaConcStatus,
      });

      const isPairingBlocked =
        row.verifiedDeltaConcStatus === 'distinct_samples' ||
        row.verifiedDeltaConcStatus === 'missing' ||
        row.initialSummary.status === 'no_measurements' ||
        row.finalSummary.status === 'no_measurements';
      const isLinkedReady =
        row.verifiedDeltaConcStatus === 'ready' &&
        row.initialSummary.status === 'ready' &&
        row.finalSummary.status === 'ready';

      const linkedParentSampleId =
        row.initialSummary.sampleContextId ||
        row.finalSummary.sampleContextId ||
        null;

      const filterToken = buildTrialAnalyticalFilterToken({
        experimentId: experiment.experimentId,
        trialNumber: row.trialNumber,
        associatedSampleIds: trial?.associatedSampleIds,
        linkedParentSampleId,
        elementSymbol: row.elementSymbol,
      });

      return {
        row,
        sci,
        trial,
        removalPct,
        isPairingBlocked,
        isLinkedReady,
        filterToken,
      };
    });
  }, [resultMatrixRows, sciByRowKey, trials, experiment.experimentId]);

  // Pinned Mean ± SD (n) footer summaries across visible rows
  const footerStats = useMemo(() => {
    const sl = computeColumnMeanSd(
      unifiedRows.map((r) => r.sci?.actualSurfaceLoading.value ?? null),
      'm²/L'
    );
    const deltaPh = computeColumnMeanSd(
      unifiedRows.map((r) => r.row.trialDeltaPh),
      'pH'
    );
    const ci = computeColumnMeanSd(
      unifiedRows.map((r) =>
        r.row.initialSummary.status === 'ready' ? r.row.initialSummary.mean : null
      ),
      'ppm'
    );
    const cf = computeColumnMeanSd(
      unifiedRows.map((r) =>
        r.row.finalSummary.status === 'ready' ? r.row.finalSummary.mean : null
      ),
      'ppm'
    );
    const dc = computeColumnMeanSd(
      unifiedRows.map((r) =>
        r.row.verifiedDeltaConcStatus === 'ready' ? r.row.verifiedDeltaConc : null
      ),
      'ppm'
    );
    const removal = computeColumnMeanSd(
      unifiedRows.map((r) => r.removalPct),
      '%'
    );
    const apparentMg = computeColumnMeanSd(
      unifiedRows.map((r) => r.sci?.apparent.value ?? null),
      'mg'
    );
    const inferredMg = computeColumnMeanSd(
      unifiedRows.map((r) => r.sci?.inferredMass.value ?? null),
      'mg'
    );
    const gamma = computeColumnMeanSd(
      unifiedRows.map((r) => r.sci?.density.value ?? null),
      'µmol/m²'
    );
    const wtPct = computeColumnMeanSd(
      unifiedRows.map((r) => r.sci?.composition.loading.value ?? null),
      'wt%'
    );
    return { sl, deltaPh, ci, cf, dc, removal, apparentMg, inferredMg, gamma, wtPct };
  }, [unifiedRows]);

  // Epistemic summary strip counts (Derived vs. Recorded)
  const epistemicCounts = useMemo(() => {
    const readyCount = unifiedRows.filter((u) => u.isLinkedReady).length;
    const blockedCount = unifiedRows.filter(
      (u) => u.row.verifiedDeltaConcStatus === 'distinct_samples'
    ).length;
    const recordedCount = unifiedRows.filter(
      ({ row }) =>
        row.recordedDepositionMg !== null ||
        row.recordedSurfaceDensityUmolM2 !== null ||
        row.recordedWeightLoadingWtPct !== null ||
        row.recordedCompositionRatio !== null
    ).length;
    return { readyCount, blockedCount, recordedCount };
  }, [unifiedRows]);

  const activeAssumptionNotes = useMemo(
    () =>
      Array.from(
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
      ),
    [resultMatrixRows]
  );

  const jumpToAnalyticalSamples = (
    trialId: string,
    componentId: string,
    filterToken: string
  ) => {
    if (!onNavigateToContext) {
      onOpenPairModal(trialId, componentId);
      return;
    }
    onNavigateToContext({
      module: 'analytical',
      analyticalTab: 'samples',
      analyticalFilter: filterToken,
      returnContext: {
        module: 'batch-synthesis',
        label: 'Back to Results',
        synthesisView: 'results',
        synthesisTrialId: trialId,
        synthesisComponentId: componentId,
        analyticalFilter: filterToken,
      },
    });
  };

  const renderPrecisionVal = (
    val: number | null | undefined,
    kind: LabPrecisionKind
  ) => (val === null || val === undefined || !Number.isFinite(val) ? '—' : formatLabDisplayNumber(val, kind));

  return (
    <Panel>
      <PanelHeader
        title="Unified Trial × Component Results Matrix"
        subtitle={`Primary wt% = metal + support · reference ${
          metalComponents.find(
            (c) => c.id === batch.scientificPlanningBasis?.referenceComponentId
          )?.elementSymbol ?? 'unassigned'
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Epistemic Mode Toggle: Derived Summary vs. Editable Recorded Results */}
            <div
              role="group"
              aria-label="Results table mode"
              className="inline-flex rounded-[5px] border border-[#CBD5E1] bg-[#F1F5F9] p-0.5 text-[11px]"
            >
              <button
                type="button"
                data-testid="results-mode-derived"
                onClick={() => setMatrixMode('derived')}
                className={`px-2 py-0.5 rounded-[4px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  matrixMode === 'derived'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Derived Summary
              </button>
              <button
                type="button"
                data-testid="results-mode-recorded"
                onClick={() => setMatrixMode('recorded')}
                className={`px-2 py-0.5 rounded-[4px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  matrixMode === 'recorded'
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Recorded Results
              </button>
            </div>

            <select
              aria-label="Filter results by trial"
              value={resultsTrialFilter}
              onChange={(e) => onResultsTrialFilterChange(e.target.value)}
              className="h-7 px-2 text-[11.5px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-[5px] text-[#0F172A]"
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
              onChange={(e) => onResultsComponentFilterChange(e.target.value)}
              className="h-7 px-2 text-[11.5px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-[5px] text-[#0F172A]"
            >
              <option value="all">
                All Components ({metalComponents.length})
              </option>
              {metalComponents.map((c) => (
                <option key={c.id} value={c.id}>
                  M{c.componentOrder}: {c.elementSymbol}
                </option>
              ))}
            </select>

            {matrixMode === 'recorded' && (
              <>
                <div
                  role="group"
                  aria-label="Results column density preset"
                  className="inline-flex rounded-[5px] border border-[#CBD5E1] bg-[#F1F5F9] p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => onResultsColumnPresetChange('compact')}
                    className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                      resultsColumnPreset === 'compact'
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-[#475569]'
                    }`}
                  >
                    Compact
                  </button>
                  <button
                    type="button"
                    onClick={() => onResultsColumnPresetChange('full')}
                    className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer ${
                      resultsColumnPreset === 'full'
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-[#475569]'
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
              </>
            )}
          </div>
        }
      />

      <div className="p-3 space-y-2.5">
        {/* Compact Epistemic Summary Strip (Derived vs. Recorded distinction without duplicating rows) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[5px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <strong className="font-semibold text-[#0F172A]">
                {unifiedRows.length}
              </strong>{' '}
              trial × component rows
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="text-[#047857] font-medium">
              {epistemicCounts.readyCount} derived ready
            </span>
            {epistemicCounts.blockedCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <span className="text-[#B91C1C] font-medium">
                  {epistemicCounts.blockedCount} pairing blocked
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span>
              <strong className="font-semibold text-[#0F172A]">
                {epistemicCounts.recordedCount}
              </strong>{' '}
              manual recorded entries
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setMatrixMode((prev) =>
                  prev === 'derived' ? 'recorded' : 'derived'
                )
              }
              className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              {matrixMode === 'derived'
                ? 'Edit Recorded Results →'
                : '← Back to Derived Summary'}
            </button>
            <button
              type="button"
              onClick={() => setShowMeasurementDrilldown((prev) => !prev)}
              aria-expanded={showMeasurementDrilldown}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#334155] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
            >
              {showMeasurementDrilldown ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              Linked Measurements (
              {
                integratedMeasurements.filter(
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
        </div>

        {activeAssumptionNotes.length > 0 && (
          <div className="px-2.5 py-1.5 text-[11px] text-[#334155] bg-[#FFFBEB] border border-[#FDE68A] rounded-[5px]">
            <strong className="text-[#B45309]">
              Explicit Basis / Unit Conversion Note:
            </strong>{' '}
            {activeAssumptionNotes.join(' · ')}
          </div>
        )}

        {/* MODE 1: UNIFIED DERIVED SUMMARY MATRIX (11 columns + Mean ± SD footer) */}
        {matrixMode === 'derived' && (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-[6px] bg-white">
            <table
              data-testid="unified-results-matrix"
              aria-label="Unified Trial and Component Results Matrix"
              className="w-full text-left border-collapse text-[11.5px]"
            >
              <thead className={tableHeaderBandClass}>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 bg-[#F1F5F9] py-2 px-2.5 border-r border-[#E2E8F0] text-left whitespace-nowrap min-w-[148px] normal-case"
                  >
                    Trial
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    Actual SL (m²/L)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    pHi → pHf (ΔpH)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    C_i (ppm)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    C_f (ppm)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    ΔC (ppm)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    Removal %
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    Apparent / Inferred (mg)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    Γ (µmol/m²)
                  </th>
                  <th scope="col" className="py-2 px-2 text-right whitespace-nowrap normal-case">
                    Metal wt%
                  </th>
                  <th scope="col" className="py-2 px-2.5 text-left whitespace-nowrap min-w-[152px] normal-case">
                    Status / Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {unifiedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-6 px-3 text-center text-[#64748B]"
                    >
                      No active trial × component rows match the current filter.
                    </td>
                  </tr>
                ) : (
                  unifiedRows.map(
                    ({
                      row,
                      sci,
                      trial,
                      removalPct,
                      isPairingBlocked,
                      isLinkedReady,
                      filterToken,
                    }) => {
                      const isExpanded = expandedRowKey === row.rowKey;
                      const isHighlighted =
                        Boolean(highlightRecordId) &&
                        (highlightRecordId === row.id ||
                          highlightRecordId === row.trialId ||
                          highlightRecordId === row.componentId);
                      const rowBg = isHighlighted
                        ? 'bg-[#EFF6FF]/60'
                        : 'bg-white hover:bg-[#F8FAFC]';
                      const statusText = isLinkedReady
                        ? 'Verified Pair'
                        : synthesisStatusLabel(
                            row.verifiedDeltaConcStatus,
                            Math.max(
                              row.initialSummary.invalidAssociationCount ?? 0,
                              row.finalSummary.invalidAssociationCount ?? 0
                            )
                          );
                      const hasApparent =
                        sci?.apparent.value !== null &&
                        sci?.apparent.value !== undefined;
                      const hasInferred =
                        sci?.inferredMass.value !== null &&
                        sci?.inferredMass.value !== undefined;
                      const cInit = row.initialSummary.mean;
                      const cFinal = row.finalSummary.mean;

                      return (
                        <React.Fragment key={row.rowKey}>
                          <tr className={`${tableRowDenseClass} ${rowBg}`}>
                            {/* 1. Sticky Trial + Component */}
                            <td
                              className={`sticky left-0 z-10 px-2.5 py-1.5 border-r border-[#E2E8F0] whitespace-nowrap ${
                                isHighlighted ? 'bg-[#EFF6FF]' : 'bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} details for ${row.trialLabel} ${row.elementSymbol}`}
                                  onClick={() =>
                                    setExpandedRowKey((prev) =>
                                      prev === row.rowKey ? null : row.rowKey
                                    )
                                  }
                                  className="p-0.5 rounded-[3px] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                </button>
                                <span className="font-mono text-[11.5px] font-semibold text-[#0F172A]">
                                  {row.trialLabel}
                                </span>
                                <span className="font-mono text-[10.5px] font-medium text-[#1D4ED8]">
                                  M{row.componentOrder}:{row.elementSymbol}
                                </span>
                              </div>
                            </td>

                            {/* 2. Actual SL (m²/L) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Actual SL`}
                                equation={
                                  sci?.actualSurfaceLoading.equation ||
                                  'SL = (m_support × SA_BET) / V_ads'
                                }
                                inputs={[
                                  `m_support = ${row.trialSupportMassG ?? '—'} g`,
                                  `V_ads = ${sci?.volumes.adsorption.value ?? '—'} mL`,
                                ]}
                                exactValue={sci?.actualSurfaceLoading.value ?? null}
                                unit="m²/L"
                                unavailableReason={
                                  sci?.actualSurfaceLoading.reason ||
                                  'Enter support mass, BET, and V_ads'
                                }
                                testId={`fx-res-sl-${row.trialId}-${row.componentId}`}
                                className="justify-end"
                              >
                                <span className="text-[#0F172A]">
                                  {renderPrecisionVal(
                                    sci?.actualSurfaceLoading.value,
                                    'surface_loading'
                                  )}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 3. pHi → pHf (ΔpH) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · pH Shift`}
                                equation="ΔpH = pHf − pHi"
                                inputs={[
                                  `pHi = ${row.trialInitialPh !== null ? String(row.trialInitialPh) : '—'}`,
                                  `pHf = ${row.trialFinalPh !== null ? String(row.trialFinalPh) : '—'}`,
                                ]}
                                exactValue={row.trialDeltaPh}
                                unit="pH"
                                unavailableReason="Enter both pHi and pHf in 2. Trials & Bench"
                                className="justify-end"
                              >
                                <span className="text-[#334155]">
                                  {row.trialInitialPh !== null
                                    ? formatScientificNumber(row.trialInitialPh, 2)
                                    : '—'}{' '}
                                  <span className="text-[#94A3B8]">→</span>{' '}
                                  {row.trialFinalPh !== null
                                    ? formatScientificNumber(row.trialFinalPh, 2)
                                    : '—'}{' '}
                                  <span className="text-[#0F172A] font-medium">
                                    (
                                    {row.trialDeltaPh !== null
                                      ? `${row.trialDeltaPh >= 0 ? '+' : ''}${formatScientificNumber(row.trialDeltaPh, 2)}`
                                      : '—'}
                                    )
                                  </span>
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 4. C_i (ppm) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Initial Mean (C_i)`}
                                equation="C_i = (Σ x_i) / n"
                                inputs={[
                                  `n = ${row.initialSummary.n} (${row.initialSummary.validCount} valid)`,
                                  row.initialSummary.sd !== null
                                    ? `SD = ${String(row.initialSummary.sd)} ${row.initialSummary.unit || ''}`.trim()
                                    : 'SD gated (requires n ≥ 2)',
                                  `Status: ${row.initialSummary.status}`,
                                ]}
                                exactValue={row.initialSummary.mean}
                                unit={row.initialSummary.unit || undefined}
                                unavailableReason={
                                  row.initialSummary.note ||
                                  'No verified initial measurements'
                                }
                                className="justify-end"
                              >
                                <span className="text-[#0F172A]">
                                  {row.initialSummary.status === 'ready' &&
                                  cInit !== null
                                    ? `${formatScientificNumber(cInit, 2)}${
                                        row.initialSummary.sd !== null
                                          ? ` ± ${formatScientificNumber(row.initialSummary.sd, 2)}`
                                          : ''
                                      } (${row.initialSummary.n})`
                                    : '—'}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 5. C_f (ppm) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Final Mean (C_f)`}
                                equation="C_f = (Σ x_f) / n"
                                inputs={[
                                  `n = ${row.finalSummary.n} (${row.finalSummary.validCount} valid)`,
                                  row.finalSummary.sd !== null
                                    ? `SD = ${String(row.finalSummary.sd)} ${row.finalSummary.unit || ''}`.trim()
                                    : 'SD gated (requires n ≥ 2)',
                                  `Status: ${row.finalSummary.status}`,
                                ]}
                                exactValue={row.finalSummary.mean}
                                unit={row.finalSummary.unit || undefined}
                                unavailableReason={
                                  row.finalSummary.note ||
                                  'No verified final measurements'
                                }
                                className="justify-end"
                              >
                                <span className="text-[#0F172A]">
                                  {row.finalSummary.status === 'ready' &&
                                  cFinal !== null
                                    ? `${formatScientificNumber(cFinal, 2)}${
                                        row.finalSummary.sd !== null
                                          ? ` ± ${formatScientificNumber(row.finalSummary.sd, 2)}`
                                          : ''
                                      } (${row.finalSummary.n})`
                                    : '—'}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 6. ΔC (ppm) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} ΔC`}
                                equation="ΔC = C_i − C_f"
                                inputs={[
                                  `C_i = ${cInit !== null ? String(cInit) : '—'} ${row.initialSummary.unit || ''}`.trim(),
                                  `C_f = ${cFinal !== null ? String(cFinal) : '—'} ${row.finalSummary.unit || ''}`.trim(),
                                  `Status: ${row.verifiedDeltaConcStatus}`,
                                ]}
                                exactValue={row.verifiedDeltaConc}
                                unit={row.verifiedDeltaConcUnit || undefined}
                                unavailableReason={
                                  row.verifiedDeltaConcReason ||
                                  'Blocked or incomplete C_i / C_f pair'
                                }
                                testId={`fx-matrix-dc-${row.trialId}-${row.componentId}`}
                                className="justify-end"
                              >
                                <span
                                  className={
                                    row.verifiedDeltaConc !== null
                                      ? 'font-medium text-[#0F172A]'
                                      : 'text-[#64748B]'
                                  }
                                >
                                  {row.verifiedDeltaConc !== null
                                    ? formatScientificNumber(
                                        row.verifiedDeltaConc,
                                        2
                                      )
                                    : '—'}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 7. Removal % */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Removal %`}
                                equation="Removal % = ((C_i − C_f) / C_i) × 100"
                                inputs={[
                                  `C_i = ${cInit !== null ? String(cInit) : '—'} ${row.initialSummary.unit || ''}`.trim(),
                                  `C_f = ${cFinal !== null ? String(cFinal) : '—'} ${row.finalSummary.unit || ''}`.trim(),
                                  `Pairing: ${row.verifiedDeltaConcStatus}`,
                                ]}
                                exactValue={removalPct}
                                unit="%"
                                unavailableReason={
                                  row.verifiedDeltaConcReason ||
                                  (cInit !== null && cInit <= 0
                                    ? 'Initial concentration C_i must be > 0'
                                    : 'Unverified or incomplete C_i / C_f pair')
                                }
                                testId={`removal-pct-${row.trialId}-${row.componentId}`}
                                className="justify-end"
                              >
                                <span
                                  className={
                                    removalPct !== null
                                      ? 'font-medium text-[#0F172A]'
                                      : 'text-[#64748B]'
                                  }
                                >
                                  {removalPct !== null
                                    ? `${removalPct.toFixed(1)}%`
                                    : '—'}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 8. Apparent / Inferred (mg) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Apparent / Inferred Mass`}
                                equation="m_app = ΔC × V_ads; m_inf = m_app (if sinks negligible & native metal resolved)"
                                inputs={[
                                  `Apparent = ${hasApparent ? `${String(sci!.apparent.value)} mg` : sci?.apparent.reason || 'unavailable'}`,
                                  `Inferred = ${hasInferred ? `${String(sci!.inferredMass.value)} mg` : sci?.inferredMass.reason || 'unavailable'}`,
                                  `V_ads = ${sci?.volumes.adsorption.value ?? '—'} mL`,
                                ]}
                                exactValue={
                                  hasInferred
                                    ? sci!.inferredMass.value
                                    : hasApparent
                                      ? sci!.apparent.value
                                      : null
                                }
                                unit="mg"
                                unavailableReason={
                                  sci?.apparent.reason ||
                                  sci?.inferredMass.reason ||
                                  'Requires verified ΔC and liquid-boundary confirmation'
                                }
                                className="justify-end"
                              >
                                <span className="text-[#0F172A]">
                                  {renderPrecisionVal(
                                    sci?.apparent.value,
                                    'mass_mg'
                                  )}{' '}
                                  <span className="text-[#94A3B8]">/</span>{' '}
                                  <span
                                    className={
                                      hasInferred
                                        ? 'font-medium text-[#0F172A]'
                                        : 'text-[#64748B]'
                                    }
                                  >
                                    {renderPrecisionVal(
                                      sci?.inferredMass.value,
                                      'mass_mg'
                                    )}
                                  </span>
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 9. Γ (µmol/m²) */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Surface Density (Γ)`}
                                equation={
                                  sci?.density.equation ||
                                  'Γ = (n_M / (m_support × SA_BET)) × 10⁶'
                                }
                                inputs={[
                                  `µmol = ${sci?.amount.value ?? '—'}`,
                                  `m_support = ${row.trialSupportMassG ?? '—'} g`,
                                ]}
                                exactValue={sci?.density.value ?? null}
                                unit="µmol/m²"
                                unavailableReason={
                                  sci?.density.reason ||
                                  'Requires inferred metal mass & effective BET'
                                }
                                testId={`fx-res-gamma-${row.trialId}-${row.componentId}`}
                                className="justify-end"
                              >
                                <span
                                  className={
                                    sci?.density.value != null
                                      ? 'font-medium text-[#0F172A]'
                                      : 'text-[#64748B]'
                                  }
                                >
                                  {renderPrecisionVal(
                                    sci?.density.value,
                                    'density'
                                  )}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 10. Metal wt% */}
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap bg-[#F8FAFC]/70">
                              <FormulaInspect
                                label={`${row.trialLabel} · ${row.elementSymbol} Metal + Support wt%`}
                                equation={
                                  sci?.composition.loading.equation ||
                                  'wt% = m_M / (m_M + m_support) × 100'
                                }
                                inputs={[
                                  `Support-only % = ${renderPrecisionVal(sci?.supportLoading.value, 'pct')}`,
                                  `Metal-only wt% = ${renderPrecisionVal(
                                    sci
                                      ? asPercentage(
                                          sci.composition.massFraction,
                                          '% metal-only mass'
                                        ).value
                                      : null,
                                    'pct'
                                  )}`,
                                  `Metal-only mol% = ${renderPrecisionVal(
                                    sci
                                      ? asPercentage(
                                          sci.composition.amountFraction,
                                          '% metal-only amount'
                                        ).value
                                      : null,
                                    'pct'
                                  )}`,
                                ]}
                                exactValue={sci?.composition.loading.value ?? null}
                                unit="wt%"
                                unavailableReason={
                                  sci?.composition.loading.reason ||
                                  'Requires inferred metal mass & support mass'
                                }
                                testId={`fx-res-wtpct-${row.trialId}-${row.componentId}`}
                                className="justify-end"
                              >
                                <span
                                  className={
                                    sci?.composition.loading.value != null
                                      ? 'font-medium text-[#0F172A]'
                                      : 'text-[#64748B]'
                                  }
                                >
                                  {renderPrecisionVal(
                                    sci?.composition.loading.value,
                                    'pct'
                                  )}
                                </span>
                              </FormulaInspect>
                            </td>

                            {/* 11. Status / Action (1-click jump to Analytical Samples with Back to Results pill) */}
                            <td className="px-2.5 py-1.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span
                                  title={
                                    row.verifiedDeltaConcReason ||
                                    sci?.apparent.reason ||
                                    sci?.inferredMass.reason ||
                                    statusText
                                  }
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] border text-[10px] font-medium ${statusPillClasses(
                                    row.verifiedDeltaConcStatus,
                                    isLinkedReady
                                  )}`}
                                >
                                  {statusText}
                                </span>
                                {isPairingBlocked ? (
                                  <button
                                    type="button"
                                    data-testid={`matrix-pair-ci-cf-${row.trialId}-${row.componentId}`}
                                    onClick={() =>
                                      jumpToAnalyticalSamples(
                                        row.trialId,
                                        row.componentId,
                                        filterToken
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#DBEAFE] text-[10.5px] font-medium cursor-pointer"
                                  >
                                    Pair C_i / C_f →
                                  </button>
                                ) : isLinkedReady ? (
                                  <button
                                    type="button"
                                    data-testid={`matrix-open-pair-${row.trialId}-${row.componentId}`}
                                    onClick={() =>
                                      jumpToAnalyticalSamples(
                                        row.trialId,
                                        row.componentId,
                                        filterToken
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-[10.5px] font-medium cursor-pointer"
                                  >
                                    Open Pair →
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>

                          {/* Expandable per-row context & executed precursor/mass-balance overrides */}
                          {isExpanded && trial && (
                            <tr className="bg-[#F8FAFC]">
                              <td
                                colSpan={11}
                                className="px-3 py-2.5 border-t border-[#E2E8F0]"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3 text-[11px]">
                                  <div className="space-y-2 flex-1 min-w-[260px]">
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#334155] font-mono tabular-nums">
                                      <span>
                                        Support:{' '}
                                        <strong className="text-[#0F172A]">
                                          {formatLabDisplayNumber(
                                            trial.supportMassG,
                                            'salt_mass'
                                          )}{' '}
                                          g
                                        </strong>
                                      </span>
                                      <span>
                                        V_ads:{' '}
                                        <strong className="text-[#0F172A]">
                                          {formatLabDisplayNumber(
                                            sci?.volumes.adsorption.value ?? null,
                                            'volume'
                                          )}{' '}
                                          mL
                                        </strong>
                                      </span>
                                      <span>
                                        Remaining:{' '}
                                        <strong className="text-[#0F172A]">
                                          {formatLabDisplayNumber(
                                            sci?.volumes.remaining.value ?? null,
                                            'volume'
                                          )}{' '}
                                          mL
                                        </strong>
                                      </span>
                                      <span>
                                        Recorded Wt%:{' '}
                                        <strong className="text-[#0F172A]">
                                          {row.recordedWeightLoadingWtPct !== null
                                            ? `${formatScientificNumber(row.recordedWeightLoadingWtPct, 2)}%`
                                            : '—'}
                                        </strong>
                                      </span>
                                    </div>

                                    {(sci?.apparent.reason ||
                                      sci?.inferredMass.reason ||
                                      row.verifiedDeltaConcReason) && (
                                      <div className="text-[11px] text-[#B45309]">
                                        {row.verifiedDeltaConcReason ||
                                          sci?.apparent.reason ||
                                          sci?.inferredMass.reason}
                                      </div>
                                    )}

                                    <div className="flex flex-wrap items-end gap-3 pt-1">
                                      {(['precursorMassG', 'stockAliquotMl'] as const).map(
                                        (key) => {
                                          const rec = trial.componentRecords.find(
                                            (c) => c.componentId === row.componentId
                                          );
                                          if (!rec) return null;
                                          const execution = rec.preparationExecution ?? {
                                            precursorMassG: null,
                                            stockAliquotMl: null,
                                          };
                                          return (
                                            <ScientificNumber
                                              key={key}
                                              label={
                                                key === 'precursorMassG'
                                                  ? 'Actual precursor g'
                                                  : 'Actual stock mL'
                                              }
                                              value={execution[key]}
                                              onChange={(value) =>
                                                onUpdateBatch({
                                                  trials: trials.map((t) =>
                                                    t.id === trial.id
                                                      ? {
                                                          ...t,
                                                          componentRecords:
                                                            t.componentRecords.map((c) =>
                                                              c.componentId ===
                                                              row.componentId
                                                                ? {
                                                                    ...c,
                                                                    preparationExecution: {
                                                                      ...execution,
                                                                      [key]: value,
                                                                    },
                                                                  }
                                                                : c
                                                            ),
                                                        }
                                                      : t
                                                  ),
                                                })
                                              }
                                            />
                                          );
                                        }
                                      )}
                                      <NativeMetalAssessmentInput
                                        element={row.elementSymbol}
                                        basis={
                                          trial.metalBalanceBasis ??
                                          defaultBalanceBasis()
                                        }
                                        onChange={(patch) =>
                                          onUpdateBatch({
                                            trials: trials.map((t) =>
                                              t.id === trial.id
                                                ? {
                                                    ...t,
                                                    metalBalanceBasis: {
                                                      ...(t.metalBalanceBasis ??
                                                        defaultBalanceBasis()),
                                                      ...patch,
                                                    },
                                                  }
                                                : t
                                            ),
                                          })
                                        }
                                      />
                                    </div>
                                  </div>

                                  <div className="flex flex-col gap-1.5 shrink-0">
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() =>
                                        onOpenPairModal(row.trialId, row.componentId)
                                      }
                                    >
                                      <Link2 className="w-3.5 h-3.5" />
                                      Quick Pair Modal…
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => onJumpToTrials(trial.id)}
                                    >
                                      Edit in 2. Trials &amp; Bench →
                                    </Button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    }
                  )
                )}
              </tbody>

              {/* Pinned Mean ± SD (n) Footer Row (strictly n >= 2 gated) */}
              {unifiedRows.length > 0 && (
                <tfoot>
                  <tr
                    data-testid="results-matrix-summary-footer"
                    className="bg-[#F1F5F9] border-t-2 border-[#CBD5E1] text-[11px] font-mono tabular-nums text-[#0F172A] font-medium"
                  >
                    <td className="sticky left-0 z-10 bg-[#F1F5F9] px-2.5 py-2 border-r border-[#CBD5E1] font-sans font-semibold text-[#334155] whitespace-nowrap">
                      Mean ± SD (n)
                      <span className="block text-[9.5px] font-normal text-[#64748B]">
                        SD gated to n ≥ 2
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.sl, 1)}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {footerStats.deltaPh.n > 0
                        ? `Δ ${formatFooterMeanSd(footerStats.deltaPh, 2)}`
                        : '—'}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.ci, 2)}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.cf, 2)}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.dc, 2)}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.removal, 1, '%')}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.apparentMg, 3)}{' '}
                      <span className="text-[#94A3B8]">/</span>{' '}
                      {formatFooterMeanSd(footerStats.inferredMg, 3)}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.gamma, 2)}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {formatFooterMeanSd(footerStats.wtPct, 2)}
                    </td>
                    <td className="px-2.5 py-2 text-[10px] font-sans text-[#64748B] whitespace-nowrap">
                      Bessel SD (n − 1)
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* MODE 2: EDITABLE RECORDED RESULTS GRID (zero row duplication) */}
        {matrixMode === 'recorded' && (
          <div className="space-y-2">
            {resultsGrid.feedback && (
              <div
                role="status"
                className="px-3 py-1.5 rounded-[5px] border bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8] text-[11.5px] flex items-center justify-between gap-2"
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
            <div className="text-[11px] text-[#475569]">
              Editable researcher / externally supplied results (white cells). Derived summaries remain read-only in{' '}
              <button
                type="button"
                onClick={() => setMatrixMode('derived')}
                className="text-[#1D4ED8] font-medium hover:underline cursor-pointer"
              >
                Derived Summary
              </button>
              .
            </div>
            <div
              ref={resultsGridRef}
              onKeyDown={resultsGrid.handleGridKeyDown}
              onCopy={resultsGrid.handleGridCopy}
              onPaste={resultsGrid.handleGridPaste}
              className="overflow-x-auto border border-[#E2E8F0] rounded-[6px]"
            >
              <table
                aria-label="Editable Recorded Results Grid"
                className="w-full text-left border-collapse text-[12px]"
              >
                <thead className={tableHeaderBandClass}>
                  <tr>
                    {resultsColumns.map((col) => {
                      const isDerivedCol =
                        col.colId === 'initialSummary' ||
                        col.colId === 'finalSummary' ||
                        col.colId === 'verifiedDeltaConc';
                      return (
                        <th
                          key={col.colId}
                          scope="col"
                          className={`py-2 px-2.5 whitespace-nowrap ${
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
                <tbody className="divide-y divide-[#E2E8F0]">
                  {resultMatrixRows.map((row, rowIndex) => (
                    <tr key={row.id} className="hover:bg-[#F8FAFC]">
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
                            onCommitEdit={() => resultsGrid.commitEdit('stay')}
                            onMouseDown={resultsGrid.startPointerSelection}
                            onMouseEnter={resultsGrid.extendPointerSelection}
                            onDoubleClick={(coord) =>
                              resultsGrid.beginEdit(coord)
                            }
                            className={
                              isReadOnly
                                ? 'bg-[#F8FAFC] text-[#334155] whitespace-nowrap'
                                : 'bg-white text-[#0F172A] font-medium whitespace-nowrap'
                            }
                          >
                            <span>
                              {(col.getDisplayValue ?? col.getEditValue)(row)}
                            </span>
                          </SpreadsheetCell>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Collapsible Linked Measurements Drilldown */}
        {showMeasurementDrilldown && (
          <div className="border border-[#E2E8F0] rounded-[6px] overflow-hidden">
            <div className="px-3 py-1.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-[#0F172A]">
                Authoritative Linked Measurements (Analytical &amp; Survey)
              </span>
              <span className="text-[#64748B] font-mono text-[10.5px]">
                Read-only projection
              </span>
            </div>
            {(() => {
              const drillRows = integratedMeasurements.filter(
                (m) =>
                  (resultsTrialFilter === 'all' ||
                    m.trialId === resultsTrialFilter) &&
                  (resultsComponentFilter === 'all' ||
                    m.componentId === resultsComponentFilter)
              );
              if (drillRows.length === 0) {
                return (
                  <div className="p-3 text-[11.5px] text-[#64748B]">
                    No linked Analytical or Survey measurements for the selected filter.
                  </div>
                );
              }
              return (
                <div className="overflow-x-auto">
                  <table
                    aria-label="Results Linked Measurements Drilldown"
                    className="w-full text-left border-collapse text-[11.5px]"
                  >
                    <thead className={tableHeaderBandClass}>
                      <tr>
                        <th scope="col" className="py-1.5 px-2">Trial</th>
                        <th scope="col" className="py-1.5 px-2">Component</th>
                        <th scope="col" className="py-1.5 px-2">Stage</th>
                        <th scope="col" className="py-1.5 px-2">Sample / Rep</th>
                        <th scope="col" className="py-1.5 px-2 text-right">Recorded</th>
                        <th scope="col" className="py-1.5 px-2 text-right">Effective</th>
                        <th scope="col" className="py-1.5 px-2">Basis / DF</th>
                        <th scope="col" className="py-1.5 px-2">Qualifier</th>
                        <th scope="col" className="py-1.5 px-2">Source</th>
                        <th scope="col" className="py-1.5 px-2 text-right">Open</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {drillRows.map((m) => (
                        <tr key={m.rowKey} className="hover:bg-[#F8FAFC]">
                          <td className="py-1.5 px-2 font-mono">{m.trialLabel}</td>
                          <td className="py-1.5 px-2 font-mono font-semibold text-[#1D4ED8]">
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
                          <td className="py-1.5 px-2 font-mono text-[10.5px] text-[#475569]">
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
                          <td className="py-1.5 px-2 text-[#475569]">
                            {m.analyticalSourceLabel}
                          </td>
                          <td className="py-1.5 px-2 text-right whitespace-nowrap">
                            {onNavigateToContext && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (m.sourceKind === 'analytical_session') {
                                    onNavigateToContext({
                                      module: 'analytical',
                                      analyticalSessionId:
                                        m.sourceParentId ?? undefined,
                                      analyticalTab: 'samples',
                                      analyticalFilter: m.sampleId,
                                      highlightRecordId: m.sourceMeasurementId,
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
                                        analyticalFilter: m.sampleId,
                                      },
                                    });
                                  } else {
                                    onNavigateToContext({
                                      module: 'uptake-survey',
                                      surveyDatasetId:
                                        m.sourceParentId ?? undefined,
                                      surveyTab: 'data',
                                      highlightRecordId: m.sourceMeasurementId,
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-0.5 text-[#1D4ED8] hover:underline font-medium cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" />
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
      </div>
    </Panel>
  );
}
