'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  ArrowDownToLine,
  Link2,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Redo2,
  X,
} from 'lucide-react';
import type {
  BatchConfiguration,
  MetalBalanceBasis,
  Precursor,
  SynthesisMetalComponentRecord,
  SynthesisTrialRecord,
} from '../../domain/models/types';
import { formatScientificNumber } from '../../domain/calculations/numericValidation';
import { defaultBalanceBasis } from '../../domain/synthesis/scientificModelProjection';
import {
  TrialComponentResultMatrixRow,
  addSynthesisTrial,
  updateSynthesisTrial,
} from '../../domain/synthesis/synthesisWorksheetEngine';
import {
  CellParseResult,
  GridColumnSpec,
  isCellInNormalizedSelection,
} from '../../domain/spreadsheet/spreadsheetEngine';
import { useSpreadsheetGrid } from '../../components/spreadsheet/useSpreadsheetGrid';
import { SpreadsheetCell } from '../../components/spreadsheet/SpreadsheetCell';
import {
  ManualPasteDialog,
  PastePreviewModal,
} from '../../components/spreadsheet/PastePreviewModal';
import {
  Button,
  FieldLabel,
  FormulaInspect,
  inputBaseClass,
  tableHeaderBandClass,
} from '../../components/ui/Primitives';
import { BalanceInputs } from './ScientificWorksheet';

export interface TrialsSpreadsheetViewProps {
  contextKey: string;
  batch: BatchConfiguration;
  trials: SynthesisTrialRecord[];
  visibleTrials: SynthesisTrialRecord[];
  activeTrialsCount: number;
  selectedTrialId: string | null;
  onSelectTrial: (trialId: string) => void;
  precursors: Precursor[];
  metalComponents: SynthesisMetalComponentRecord[];
  resultMatrixRows: TrialComponentResultMatrixRow[];
  measurementCountByTrial: Record<string, number>;
  synthesisStatusLabel: (
    status: TrialComponentResultMatrixRow['verifiedDeltaConcStatus'],
    invalidCount?: number
  ) => string;
  expandedTrialId?: string | null;
  onExpandedTrialIdChange?: (trialId: string | null) => void;
  onUpdateBatch: (patch: Partial<BatchConfiguration>) => void;
  onAssociateMeasurements: (trialId: string, componentId: string) => void;
  onOpenResultsMatrix: (trialId: string) => void;
}

function parseOptionalNumberStrict(
  rawText: string,
  opts: { label: string; min?: number; max?: number }
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (trimmed === '' || trimmed === '—') {
    return { ok: true, value: null };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return {
      ok: false,
      error: `${opts.label} must be a valid finite number or blank (missing).`,
    };
  }
  if (opts.min !== undefined && num < opts.min) {
    return {
      ok: false,
      error: `${opts.label} must be ≥ ${opts.min}.`,
    };
  }
  if (opts.max !== undefined && num > opts.max) {
    return {
      ok: false,
      error: `${opts.label} must be ≤ ${opts.max}.`,
    };
  }
  return { ok: true, value: num };
}

function getEffectivePrepVol(trial: SynthesisTrialRecord): number | null {
  const basis = trial.metalBalanceBasis ?? defaultBalanceBasis();
  if (basis.volumeMode === 'prepared') {
    return basis.preparedVolumeMl ?? trial.solutionVolumeMl;
  }
  return trial.solutionVolumeMl;
}

function buildNumberColumn(params: {
  colId: string;
  label: string;
  unit?: string;
  min?: number;
  max?: number;
  precision?: number;
  getValue: (t: SynthesisTrialRecord) => number | null;
  buildPatch: (
    next: number | null,
    prev: number | null,
    t: SynthesisTrialRecord
  ) => { patch: Partial<SynthesisTrialRecord>; previous: Partial<SynthesisTrialRecord> };
}): GridColumnSpec<SynthesisTrialRecord> {
  return {
    colId: params.colId,
    label: params.label,
    unit: params.unit,
    kind: 'number',
    editable: true,
    allowFillDown: true,
    allowPaste: true,
    getDisplayValue: (row) => {
      const v = params.getValue(row);
      if (v === null) return '—';
      return params.precision !== undefined
        ? v.toFixed(params.precision)
        : String(v);
    },
    getEditValue: (row) => {
      const v = params.getValue(row);
      return v === null ? '' : String(v);
    },
    getCopyValue: (row) => {
      const v = params.getValue(row);
      return v === null ? '' : String(v);
    },
    parseAndValidate: (
      rawText: string,
      row: SynthesisTrialRecord
    ): CellParseResult<Partial<SynthesisTrialRecord>> => {
      const parsed = parseOptionalNumberStrict(rawText, {
        label: params.label,
        min: params.min,
        max: params.max,
      });
      if (!parsed.ok) return parsed;
      const prev = params.getValue(row);
      const isNoOp = prev === parsed.value;
      const { patch, previous } = params.buildPatch(parsed.value, prev, row);
      return {
        ok: true,
        patch,
        previous,
        displayOld: prev === null ? '' : String(prev),
        displayNew: parsed.value === null ? '' : String(parsed.value),
        isOverwrite: prev !== null && parsed.value !== prev,
        isNoOp,
      };
    },
  };
}

function getTrialBasisStatus(
  trial: SynthesisTrialRecord,
  measCount: number
): { label: string; tone: 'verified' | 'caution' | 'blocked'; title: string } {
  const b = trial.metalBalanceBasis ?? defaultBalanceBasis();
  const hasPpm = b.concentrationConvention !== 'unspecified';
  const hasAssumptions =
    b.equalVolumeNoTransfers &&
    b.representativeDissolvedSample &&
    b.negligibleCompetingSinks;
  const hasInitVol = b.initialSampleMl !== null;
  const hasFilters = Array.isArray(b.filterSequenceUm) && b.filterSequenceUm.length > 0;
  const missing: string[] = [];
  if (!hasPpm) missing.push('ppm basis');
  if (!hasInitVol) missing.push('init samp mL');
  if (!hasFilters) missing.push('filter µm');
  if (!hasAssumptions) missing.push('mass-balance flags');

  if (missing.length === 0) {
    return {
      label: `Ready · ${measCount}m`,
      tone: 'verified',
      title: `Liquid-boundary complete (${b.concentrationConvention === 'mg_metal_L' ? 'mg/L' : 'ppm ρ≈1'}) · ${measCount} linked measurement(s). Click to inspect or override.`,
    };
  }
  return {
    label: `Override (${missing.length}) · ${measCount}m`,
    tone: 'caution',
    title: `Missing liquid-boundary details: ${missing.join(', ')}. Click to configure per-trial overrides.`,
  };
}

export function TrialsSpreadsheetView({
  contextKey,
  batch,
  trials,
  visibleTrials,
  activeTrialsCount,
  selectedTrialId,
  onSelectTrial,
  precursors,
  metalComponents,
  resultMatrixRows,
  measurementCountByTrial,
  synthesisStatusLabel,
  expandedTrialId: controlledExpandedTrialId,
  onExpandedTrialIdChange,
  onUpdateBatch,
  onAssociateMeasurements,
  onOpenResultsMatrix,
}: TrialsSpreadsheetViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [internalExpandedTrialId, setInternalExpandedTrialId] = useState<string | null>(null);
  const expandedTrialId =
    controlledExpandedTrialId !== undefined
      ? controlledExpandedTrialId
      : internalExpandedTrialId;
  const setExpandedTrialId = (next: string | null) => {
    if (onExpandedTrialIdChange) {
      onExpandedTrialIdChange(next);
    } else {
      setInternalExpandedTrialId(next);
    }
  };

  const columns = useMemo<GridColumnSpec<SynthesisTrialRecord>[]>(
    () => [
      {
        colId: 'trialLabel',
        label: 'Trial',
        kind: 'text',
        editable: true,
        allowFillDown: false,
        allowPaste: true,
        getDisplayValue: (row) => row.trialLabel,
        getEditValue: (row) => row.trialLabel,
        getCopyValue: (row) => row.trialLabel,
        parseAndValidate: (rawText, row) => {
          const next = rawText.trim();
          if (!next) {
            return { ok: false, error: 'Trial label cannot be empty.' };
          }
          return {
            ok: true,
            patch: { trialLabel: next },
            previous: { trialLabel: row.trialLabel },
            displayOld: row.trialLabel,
            displayNew: next,
            isNoOp: row.trialLabel === next,
          };
        },
      },
      buildNumberColumn({
        colId: 'supportMassG',
        label: 'Support (g)',
        unit: 'g',
        min: 0,
        precision: 4,
        getValue: (t) => t.supportMassG,
        buildPatch: (next, prev) => ({
          patch: { supportMassG: next },
          previous: { supportMassG: prev },
        }),
      }),
      buildNumberColumn({
        colId: 'preparedVolumeMl',
        label: 'V_prep (mL)',
        unit: 'mL',
        min: 0,
        precision: 1,
        getValue: (t) => getEffectivePrepVol(t),
        buildPatch: (next, _prev, t) => {
          const currentBasis = t.metalBalanceBasis ?? defaultBalanceBasis();
          const prevBasis = t.metalBalanceBasis ?? defaultBalanceBasis();
          if (currentBasis.volumeMode === 'prepared') {
            return {
              patch: {
                solutionVolumeMl: next,
                metalBalanceBasis: {
                  ...currentBasis,
                  preparedVolumeMl: next,
                },
              },
              previous: {
                solutionVolumeMl: t.solutionVolumeMl,
                metalBalanceBasis: prevBasis,
              },
            };
          }
          return {
            patch: { solutionVolumeMl: next },
            previous: { solutionVolumeMl: t.solutionVolumeMl },
          };
        },
      }),
      buildNumberColumn({
        colId: 'initialSampleMl',
        label: 'V_init (mL)',
        unit: 'mL',
        min: 0,
        precision: 2,
        getValue: (t) => (t.metalBalanceBasis ?? defaultBalanceBasis()).initialSampleMl,
        buildPatch: (next, _prev, t) => {
          const currentBasis = t.metalBalanceBasis ?? defaultBalanceBasis();
          return {
            patch: {
              metalBalanceBasis: {
                ...currentBasis,
                initialSampleMl: next,
              },
            },
            previous: { metalBalanceBasis: currentBasis },
          };
        },
      }),
      {
        colId: 'vAdsCalc',
        label: 'V_ads (calc)',
        unit: 'mL',
        kind: 'readonly',
        editable: false,
        getDisplayValue: (t) => {
          const b = t.metalBalanceBasis ?? defaultBalanceBasis();
          if (b.volumeMode === 'prepared') {
            const vp = b.preparedVolumeMl ?? t.solutionVolumeMl;
            const vi = b.initialSampleMl;
            if (vp === null || vi === null) return '—';
            const v = vp - vi;
            return Number.isFinite(v) && v >= 0 ? v.toFixed(1) : '—';
          }
          return t.solutionVolumeMl !== null ? t.solutionVolumeMl.toFixed(1) : '—';
        },
        getEditValue: () => '',
        getCopyValue: (t) => {
          const b = t.metalBalanceBasis ?? defaultBalanceBasis();
          if (b.volumeMode === 'prepared') {
            const vp = b.preparedVolumeMl ?? t.solutionVolumeMl;
            const vi = b.initialSampleMl;
            if (vp === null || vi === null) return '';
            const v = vp - vi;
            return Number.isFinite(v) ? String(v) : '';
          }
          return t.solutionVolumeMl !== null ? String(t.solutionVolumeMl) : '';
        },
        parseAndValidate: () => ({ ok: false, error: 'Calculated column is read-only.' }),
      },
      buildNumberColumn({
        colId: 'initialPh',
        label: 'pHi',
        min: 0,
        max: 14,
        precision: 2,
        getValue: (t) => t.initialPh,
        buildPatch: (next, prev) => ({
          patch: { initialPh: next },
          previous: { initialPh: prev },
        }),
      }),
      buildNumberColumn({
        colId: 'finalPh',
        label: 'pHf',
        min: 0,
        max: 14,
        precision: 2,
        getValue: (t) => t.finalPh,
        buildPatch: (next, prev) => ({
          patch: { finalPh: next },
          previous: { finalPh: prev },
        }),
      }),
      {
        colId: 'deltaPhCalc',
        label: 'ΔpH (calc)',
        kind: 'readonly',
        editable: false,
        getDisplayValue: (t) => {
          if (t.initialPh === null || t.finalPh === null) return '—';
          return formatScientificNumber(t.finalPh - t.initialPh, 2);
        },
        getEditValue: () => '',
        getCopyValue: (t) =>
          t.initialPh !== null && t.finalPh !== null
            ? String(t.finalPh - t.initialPh)
            : '',
        parseAndValidate: () => ({ ok: false, error: 'Calculated column is read-only.' }),
      },
      buildNumberColumn({
        colId: 'temperatureC',
        label: 'Temp (°C)',
        unit: '°C',
        precision: 1,
        getValue: (t) => t.temperatureC ?? null,
        buildPatch: (next, prev) => ({
          patch: { temperatureC: next },
          previous: { temperatureC: prev },
        }),
      }),
      buildNumberColumn({
        colId: 'contactTimeMin',
        label: 'Time (min)',
        unit: 'min',
        min: 0,
        precision: 0,
        getValue: (t) => t.contactTimeMin ?? null,
        buildPatch: (next, prev) => ({
          patch: { contactTimeMin: next },
          previous: { contactTimeMin: prev },
        }),
      }),
      buildNumberColumn({
        colId: 'agitationRpm',
        label: 'RPM',
        min: 0,
        precision: 0,
        getValue: (t) => t.agitationRpm ?? null,
        buildPatch: (next, prev) => ({
          patch: { agitationRpm: next },
          previous: { agitationRpm: prev },
        }),
      }),
      {
        colId: 'observations',
        label: 'Notes',
        kind: 'text',
        editable: true,
        allowFillDown: true,
        allowPaste: true,
        getDisplayValue: (row) => {
          const obs = row.observations?.trim() ?? '';
          const dev = row.deviationNotes?.trim() ?? '';
          if (obs && dev) return `${obs} | Dev: ${dev}`;
          if (obs) return obs;
          if (dev) return `Dev: ${dev}`;
          return '—';
        },
        getEditValue: (row) => row.observations ?? '',
        getCopyValue: (row) => row.observations ?? '',
        parseAndValidate: (rawText, row) => ({
          ok: true,
          patch: { observations: rawText },
          previous: { observations: row.observations ?? '' },
          displayOld: row.observations ?? '',
          displayNew: rawText,
          isNoOp: (row.observations ?? '') === rawText,
        }),
      },
      {
        colId: 'boundaryStatus',
        label: 'Boundary / Link',
        kind: 'readonly',
        editable: false,
        getDisplayValue: (t) =>
          getTrialBasisStatus(t, measurementCountByTrial[t.id] ?? 0).label,
        getEditValue: () => '',
        getCopyValue: (t) =>
          getTrialBasisStatus(t, measurementCountByTrial[t.id] ?? 0).label,
        parseAndValidate: () => ({ ok: false, error: 'Status column is read-only.' }),
      },
    ],
    [measurementCountByTrial]
  );

  const grid = useSpreadsheetGrid<SynthesisTrialRecord, undefined>({
    contextKey,
    allRows: trials,
    visibleRows: visibleTrials,
    visibleColumns: columns,
    getRowLabel: (t) => `#${t.trialNumber} ${t.trialLabel}`,
    containerRef,
    onApplyPatches: (patches) => {
      if (patches.length === 0) return;
      let nextBatch = batch;
      for (const entry of patches) {
        nextBatch = updateSynthesisTrial(
          nextBatch,
          entry.rowId,
          entry.patch,
          precursors
        );
      }
      onUpdateBatch(nextBatch);
    },
    onCreateRowsForPaste: (count) => {
      let nextBatch = batch;
      const created: SynthesisTrialRecord[] = [];
      for (let i = 0; i < count; i += 1) {
        const res = addSynthesisTrial(nextBatch, precursors);
        nextBatch = res.batch;
        const found = nextBatch.trials?.find((t) => t.id === res.createdTrialId);
        if (found) created.push(found);
      }
      onUpdateBatch(nextBatch);
      if (created[0]) onSelectTrial(created[0].id);
      return created;
    },
  });

  const handleToggleExpand = (trialId: string) => {
    onSelectTrial(trialId);
    setExpandedTrialId(expandedTrialId === trialId ? null : trialId);
  };

  return (
    <div className="space-y-2">
      {/* Compact Spreadsheet Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={!grid.normalizedSelection}
            onClick={() => {
              void grid.copySelection();
            }}
            title="Copy selected range as TSV (Ctrl+C)"
          >
            <ClipboardCopy className="w-3.5 h-3.5" strokeWidth={1.75} />
            Copy
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void grid.triggerToolbarPaste();
            }}
            title="Paste TSV values from Excel/Sheets (Ctrl+V)"
          >
            <ClipboardPaste className="w-3.5 h-3.5" strokeWidth={1.75} />
            Paste
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={
              !grid.normalizedSelection || grid.normalizedSelection.rowCount < 2
            }
            onClick={() => grid.triggerFillDown()}
            title="Fill down active column across selected rows (Ctrl+D)"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            Fill Down
          </Button>
          <span className="h-4 w-px bg-[#E2E8F0] mx-0.5" aria-hidden="true" />
          <Button
            size="sm"
            variant="ghost"
            disabled={!grid.canUndo}
            onClick={() => grid.triggerUndo()}
            title={
              grid.undoLabel
                ? `Undo ${grid.undoLabel} (Ctrl+Z)`
                : 'Undo (Ctrl+Z)'
            }
          >
            <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!grid.canRedo}
            onClick={() => grid.triggerRedo()}
            title={
              grid.redoLabel
                ? `Redo ${grid.redoLabel} (Ctrl+Y)`
                : 'Redo (Ctrl+Y)'
            }
          >
            <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
        <span className="text-[10.5px] text-[#64748B] hidden sm:inline">
          Click &amp; type · Tab/Enter · Arrows · Ctrl+D Fill Down · Blank stays null
        </span>
      </div>

      {grid.feedback && (
        <div
          role="status"
          className={`px-3 py-1.5 rounded-[5px] border text-[11.5px] flex items-center justify-between gap-2 ${
            grid.feedback.tone === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
              : grid.feedback.tone === 'warning'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
          }`}
        >
          <span>{grid.feedback.message}</span>
          <button
            type="button"
            onClick={() => grid.dismissFeedback()}
            className="text-[11px] font-medium hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Multi-Trial Excel-Parity Spreadsheet Grid */}
      <div
        ref={containerRef}
        onKeyDown={grid.handleGridKeyDown}
        onCopy={grid.handleGridCopy}
        onPaste={grid.handleGridPaste}
        data-testid="trials-spreadsheet-grid"
        className="overflow-x-auto border border-[#E2E8F0] rounded-[6px] bg-white"
      >
        <table
          aria-label="Multi-trial synthesis execution spreadsheet"
          className="w-full border-collapse text-[12px]"
        >
          <thead className={tableHeaderBandClass}>
            <tr>
              {columns.map((col, idx) => {
                const isRight = col.kind === 'number' || col.colId === 'vAdsCalc' || col.colId === 'deltaPhCalc';
                const isSticky = idx === 0;
                return (
                  <th
                    key={col.colId}
                    scope="col"
                    className={`py-2 px-2 whitespace-nowrap ${
                      isRight ? 'text-right' : 'text-left'
                    } ${
                      isSticky
                        ? 'sticky left-0 z-20 bg-[#F1F5F9] border-r border-[#E2E8F0] min-w-[140px]'
                        : ''
                    } ${
                      col.colId === 'observations' ? 'min-w-[148px]' : ''
                    } ${
                      col.colId === 'boundaryStatus' ? 'min-w-[152px]' : ''
                    }`}
                  >
                    {col.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {visibleTrials.map((trial, rowIndex) => {
              const isRowSelected = selectedTrialId === trial.id;
              const isExpanded = expandedTrialId === trial.id;
              const b = trial.metalBalanceBasis ?? defaultBalanceBasis();
              const vp = b.volumeMode === 'prepared' ? (b.preparedVolumeMl ?? trial.solutionVolumeMl) : null;
              const vi = b.initialSampleMl;
              const vAds =
                b.volumeMode === 'prepared'
                  ? vp !== null && vi !== null && Number.isFinite(vp - vi) && vp - vi >= 0
                    ? vp - vi
                    : null
                  : trial.solutionVolumeMl;
              const dPh =
                trial.initialPh !== null && trial.finalPh !== null
                  ? trial.finalPh - trial.initialPh
                  : null;
              const measCount = measurementCountByTrial[trial.id] ?? 0;
              const basisStatus = getTrialBasisStatus(trial, measCount);
              const trialComponentRows = resultMatrixRows.filter(
                (r) => r.trialId === trial.id
              );

              return (
                <React.Fragment key={trial.id}>
                  <tr
                    data-testid={`trial-grid-row-${trial.trialNumber}`}
                    onClick={() => onSelectTrial(trial.id)}
                    className={`min-h-[32px] h-[34px] transition-colors ${
                      trial.status === 'Archived'
                        ? 'bg-[#F8FAFC] opacity-75'
                        : isRowSelected
                          ? 'bg-[#EFF6FF]/35'
                          : 'bg-white hover:bg-[#F8FAFC]/80'
                    }`}
                  >
                    {columns.map((col, colIndex) => {
                      const isActive =
                        grid.activeCell?.rowId === trial.id &&
                        grid.activeCell?.colId === col.colId;
                      const isEditing =
                        grid.editingCell?.rowId === trial.id &&
                        grid.editingCell?.colId === col.colId;
                      const isSelected = isCellInNormalizedSelection(
                        rowIndex,
                        colIndex,
                        grid.normalizedSelection
                      );
                      const isSticky = colIndex === 0;
                      const isCalc =
                        col.colId === 'vAdsCalc' || col.colId === 'deltaPhCalc';
                      const isRight = col.kind === 'number' || isCalc;

                      return (
                        <SpreadsheetCell
                          key={col.colId}
                          rowId={trial.id}
                          colId={col.colId}
                          ariaLabel={`Trial #${trial.trialNumber} ${col.label}`}
                          isActive={isActive}
                          isSelected={isSelected}
                          isEditing={isEditing}
                          isReadOnly={!col.editable}
                          align={isRight ? 'right' : 'left'}
                          mono={
                            col.kind === 'number' ||
                            isCalc
                          }
                          stickyLeftClass={
                            isSticky
                              ? `sticky left-0 z-10 border-r border-[#E2E8F0] ${
                                  isRowSelected
                                    ? 'bg-[#EFF6FF]'
                                    : trial.status === 'Archived'
                                      ? 'bg-[#F8FAFC]'
                                      : 'bg-white'
                                }`
                              : ''
                          }
                          editDraft={grid.editDraft}
                          editError={grid.editError}
                          editInputMode={
                            col.kind === 'number' ? 'decimal' : 'text'
                          }
                          onEditDraftChange={grid.setEditDraft}
                          onCommitEdit={() => grid.commitEdit('stay')}
                          onMouseDown={(coord, e) => {
                            onSelectTrial(trial.id);
                            grid.startPointerSelection(coord, e);
                          }}
                          onMouseEnter={grid.extendPointerSelection}
                          onDoubleClick={(coord) => grid.beginEdit(coord)}
                          className={`h-[34px] py-0.5 whitespace-nowrap ${
                            isCalc
                              ? 'bg-[#F8FAFC] text-[#0F172A]'
                              : col.colId === 'boundaryStatus'
                                ? 'bg-[#F8FAFC]/60'
                                : 'text-[#0F172A]'
                          }`}
                        >
                          {col.colId === 'trialLabel' ? (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <button
                                type="button"
                                data-testid={`expand-trial-${trial.trialNumber}`}
                                aria-expanded={isExpanded}
                                aria-label={
                                  isExpanded
                                    ? `Collapse details for ${trial.trialLabel}`
                                    : `Expand details for ${trial.trialLabel}`
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleExpand(trial.id);
                                }}
                                className="p-0.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 rounded-[3px] cursor-pointer shrink-0"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <span className="font-mono text-[10.5px] font-semibold text-[#1D4ED8] shrink-0">
                                #{trial.trialNumber}
                              </span>
                              <span className="font-medium text-[#0F172A] truncate max-w-[115px]">
                                {trial.trialLabel}
                              </span>
                              {trial.status === 'Archived' && (
                                <span className="text-[9.5px] uppercase px-1 rounded bg-[#E2E8F0] text-[#475569] shrink-0">
                                  Arch
                                </span>
                              )}
                            </div>
                          ) : col.colId === 'vAdsCalc' ? (
                            <FormulaInspect
                              label={`Trial #${trial.trialNumber} V_ads`}
                              equation={
                                b.volumeMode === 'prepared'
                                  ? 'V_ads = V_prep − V_init'
                                  : 'V_ads = V_recorded_adsorption'
                              }
                              inputs={
                                b.volumeMode === 'prepared'
                                  ? [
                                      `V_prep = ${vp !== null ? `${String(vp)} mL` : '—'}`,
                                      `V_init = ${vi !== null ? `${String(vi)} mL` : '—'}`,
                                    ]
                                  : [
                                      `Mode: recorded adsorption volume`,
                                      `V_ads = ${trial.solutionVolumeMl !== null ? `${String(trial.solutionVolumeMl)} mL` : '—'}`,
                                    ]
                              }
                              exactValue={vAds}
                              unit="mL"
                              unavailableReason={
                                b.volumeMode === 'prepared'
                                  ? 'Enter V_prep and V_init (with V_prep ≥ V_init)'
                                  : 'Enter recorded adsorption volume'
                              }
                              className="justify-end"
                            >
                              <span
                                className={
                                  vAds !== null
                                    ? 'font-medium text-[#0F172A]'
                                    : 'text-[#64748B]'
                                }
                              >
                                {vAds !== null ? vAds.toFixed(1) : '—'}
                              </span>
                            </FormulaInspect>
                          ) : col.colId === 'deltaPhCalc' ? (
                            <FormulaInspect
                              label={`Trial #${trial.trialNumber} ΔpH`}
                              equation="ΔpH = pHf − pHi"
                              inputs={[
                                `pHi = ${trial.initialPh !== null ? String(trial.initialPh) : '—'}`,
                                `pHf = ${trial.finalPh !== null ? String(trial.finalPh) : '—'}`,
                              ]}
                              exactValue={dPh}
                              unit="pH"
                              unavailableReason="Enter both pHi and pHf"
                              className="justify-end"
                            >
                              <span
                                className={
                                  dPh !== null
                                    ? 'font-medium text-[#0F172A]'
                                    : 'text-[#64748B]'
                                }
                              >
                                {dPh !== null
                                  ? formatScientificNumber(dPh, 2)
                                  : '—'}
                              </span>
                            </FormulaInspect>
                          ) : col.colId === 'observations' ? (
                            <div className="flex items-center justify-between gap-1 max-w-[180px]">
                              <span
                                className={`truncate text-[11.5px] ${
                                  trial.observations?.trim() ||
                                  trial.deviationNotes?.trim()
                                    ? 'text-[#0F172A]'
                                    : 'text-[#94A3B8]'
                                }`}
                                title={
                                  [
                                    trial.observations?.trim()
                                      ? `Obs: ${trial.observations.trim()}`
                                      : null,
                                    trial.deviationNotes?.trim()
                                      ? `Dev: ${trial.deviationNotes.trim()}`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join('\n') || 'Double-click or expand row for multi-line notes'
                                }
                              >
                                {(col.getDisplayValue ?? col.getEditValue)(trial)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleExpand(trial.id);
                                }}
                                title="Edit multi-line observations & deviations"
                                aria-label={`Edit multi-line notes for ${trial.trialLabel}`}
                                className="text-[10px] text-[#64748B] hover:text-[#1D4ED8] px-1 rounded hover:bg-[#EFF6FF] shrink-0 cursor-pointer"
                              >
                                ↗
                              </button>
                            </div>
                          ) : col.colId === 'boundaryStatus' ? (
                            <button
                              type="button"
                              data-testid={`toggle-trial-override-${trial.trialNumber}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleExpand(trial.id);
                              }}
                              title={basisStatus.title}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border text-[10.5px] font-medium whitespace-nowrap cursor-pointer ${
                                basisStatus.tone === 'verified'
                                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                              }`}
                            >
                              <SlidersHorizontal className="w-3 h-3 shrink-0" />
                              <span>{basisStatus.label}</span>
                            </button>
                          ) : (
                            <span
                              className={
                                (col.getDisplayValue ?? col.getEditValue)(trial) ===
                                '—'
                                  ? 'text-[#94A3B8]'
                                  : 'text-[#0F172A]'
                              }
                            >
                              {(col.getDisplayValue ?? col.getEditValue)(trial)}
                            </span>
                          )}
                        </SpreadsheetCell>
                      );
                    })}
                  </tr>

                  {/* Expandable Per-Trial Detail & Liquid-Boundary Override Drawer */}
                  {isExpanded && (
                    <tr
                      data-testid={`trial-detail-drawer-${trial.trialNumber}`}
                      className="bg-[#F8FAFC]"
                    >
                      <td colSpan={columns.length} className="p-3 border-t border-[#E2E8F0]">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11.5px] font-semibold text-[#1D4ED8]">
                                Trial #{trial.trialNumber} Details &amp; Overrides
                              </span>
                              <input
                                type="date"
                                aria-label="Trial Execution Date"
                                value={trial.executedAt}
                                onChange={(e) =>
                                  onUpdateBatch(
                                    updateSynthesisTrial(
                                      batch,
                                      trial.id,
                                      { executedAt: e.target.value },
                                      precursors
                                    )
                                  )
                                }
                                className="h-7 px-2 font-mono text-[11px] bg-white border border-[#CBD5E1] rounded-[4px] text-[#0F172A]"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={
                                  trial.status === 'Active' &&
                                  activeTrialsCount <= 1
                                }
                                onClick={() =>
                                  onUpdateBatch(
                                    updateSynthesisTrial(
                                      batch,
                                      trial.id,
                                      {
                                        status:
                                          trial.status === 'Archived'
                                            ? 'Active'
                                            : 'Archived',
                                      },
                                      precursors
                                    )
                                  )
                                }
                              >
                                {trial.status === 'Archived' ? (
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
                              <button
                                type="button"
                                onClick={() => setExpandedTrialId(null)}
                                aria-label={`Close details for ${trial.trialLabel}`}
                                className="p-1 text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 rounded-[4px] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Advanced Liquid-Boundary & Analytical Sampling Overrides */}
                          <div className="p-2.5 rounded-[5px] bg-white border border-[#E2E8F0] space-y-1.5">
                            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#475569]">
                              Per-Trial Liquid-Boundary &amp; Sampling Overrides
                            </div>
                            <BalanceInputs
                              hidePreparedVolume
                              basis={b}
                              onChange={(patch) => {
                                const nextBasis: MetalBalanceBasis = {
                                  ...b,
                                  ...patch,
                                };
                                if (
                                  patch.volumeMode === 'prepared' &&
                                  nextBasis.preparedVolumeMl === null &&
                                  trial.solutionVolumeMl !== null
                                ) {
                                  nextBasis.preparedVolumeMl =
                                    trial.solutionVolumeMl;
                                }
                                onUpdateBatch(
                                  updateSynthesisTrial(
                                    batch,
                                    trial.id,
                                    {
                                      metalBalanceBasis: nextBasis,
                                      ...(patch.preparedVolumeMl !== undefined &&
                                      nextBasis.volumeMode === 'prepared'
                                        ? {
                                            solutionVolumeMl:
                                              patch.preparedVolumeMl,
                                          }
                                        : {}),
                                    },
                                    precursors
                                  )
                                );
                              }}
                            />
                          </div>

                          {/* Associated Sample IDs + Multi-line Notes */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            <div>
                              <FieldLabel htmlFor={`trial-samples-${trial.id}`}>
                                Associated Sample IDs (comma separated)
                              </FieldLabel>
                              <input
                                id={`trial-samples-${trial.id}`}
                                type="text"
                                value={trial.associatedSampleIds.join(', ')}
                                onChange={(e) =>
                                  onUpdateBatch(
                                    updateSynthesisTrial(
                                      batch,
                                      trial.id,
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
                                placeholder="e.g., UPT-04, ICP-UPT04-INIT"
                                className={`${inputBaseClass} font-mono bg-white`}
                              />
                            </div>
                            <div>
                              <FieldLabel htmlFor={`trial-obs-${trial.id}`}>
                                Trial Execution Observations
                              </FieldLabel>
                              <textarea
                                id={`trial-obs-${trial.id}`}
                                data-testid={`trial-observations-textarea-${trial.trialNumber}`}
                                rows={2}
                                value={trial.observations}
                                onChange={(e) =>
                                  onUpdateBatch(
                                    updateSynthesisTrial(
                                      batch,
                                      trial.id,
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
                              <FieldLabel htmlFor={`trial-dev-${trial.id}`}>
                                Trial Deviations / Notes
                              </FieldLabel>
                              <textarea
                                id={`trial-dev-${trial.id}`}
                                rows={2}
                                value={trial.deviationNotes}
                                onChange={(e) =>
                                  onUpdateBatch(
                                    updateSynthesisTrial(
                                      batch,
                                      trial.id,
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

                          {/* Associate Measurements & Live Stage Summary */}
                          <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[#475569]">
                                Link Analytical / Survey measurements to{' '}
                                <strong className="text-[#0F172A]">
                                  {trial.trialLabel}
                                </strong>
                                :
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {metalComponents.map((comp) => (
                                  <Button
                                    key={comp.id}
                                    size="sm"
                                    variant="secondary"
                                    onClick={() =>
                                      onAssociateMeasurements(trial.id, comp.id)
                                    }
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                    Associate M{comp.componentOrder} (
                                    {comp.elementSymbol})
                                  </Button>
                                ))}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => onOpenResultsMatrix(trial.id)}
                                >
                                  Open Results Matrix
                                </Button>
                              </div>
                            </div>

                            {trialComponentRows.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {trialComponentRows.map((tr) => {
                                  const hasBlocked =
                                    tr.initialSummary.status.startsWith('incompatible') ||
                                    tr.initialSummary.status === 'distinct_samples' ||
                                    tr.finalSummary.status.startsWith('incompatible') ||
                                    tr.finalSummary.status === 'distinct_samples' ||
                                    (tr.verifiedDeltaConcStatus !== 'ready' &&
                                      tr.verifiedDeltaConcStatus !== 'no_measurements' &&
                                      tr.verifiedDeltaConcStatus !== 'missing');
                                  const fmtStage = (
                                    s: typeof tr.initialSummary
                                  ) =>
                                    s.status === 'ready' && s.mean !== null
                                      ? `${formatScientificNumber(s.mean, 2)}${
                                          s.sd !== null
                                            ? ` ± ${formatScientificNumber(s.sd, 2)}`
                                            : ''
                                        } ${s.unit} (n=${s.n})`
                                      : synthesisStatusLabel(
                                          s.status,
                                          s.invalidAssociationCount
                                        );
                                  return (
                                    <div
                                      key={tr.rowKey}
                                      title={tr.verifiedDeltaConcReason || undefined}
                                      className={`px-2.5 py-1.5 rounded-[5px] border text-[11px] font-mono flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${
                                        hasBlocked
                                          ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                                          : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                                      }`}
                                    >
                                      <span className="font-semibold text-[#1D4ED8]">
                                        M{tr.componentOrder}:{tr.elementSymbol}
                                      </span>
                                      <span className="text-[#475569]">
                                        Init:{' '}
                                        <strong className="text-[#0F172A]">
                                          {fmtStage(tr.initialSummary)}
                                        </strong>
                                      </span>
                                      <span className="text-[#475569]">
                                        Final:{' '}
                                        <strong className="text-[#0F172A]">
                                          {fmtStage(tr.finalSummary)}
                                        </strong>
                                      </span>
                                      <span className="text-[#047857]">
                                        ΔC:{' '}
                                        <strong>
                                          {tr.verifiedDeltaConc !== null
                                            ? `${formatScientificNumber(tr.verifiedDeltaConc, 2)} ${tr.verifiedDeltaConcUnit}`
                                            : synthesisStatusLabel(
                                                tr.verifiedDeltaConcStatus
                                              )}
                                        </strong>
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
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

      {/* Paste Preview & Manual Paste Dialogs */}
      <PastePreviewModal
        preview={grid.pendingPaste}
        canAppendRows={true}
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
