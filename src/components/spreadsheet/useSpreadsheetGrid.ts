'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GridCellCoord,
  GridColumnSpec,
  GridHistoryState,
  GridSelectionRange,
  GridTransaction,
  NormalizedSelection,
  PastePreviewResult,
  buildFillDownTransaction,
  buildPasteTransactionPreview,
  buildSingleCellTransaction,
  createEmptyHistory,
  moveGridCell,
  normalizeSelection,
  popRedoTransaction,
  popUndoTransaction,
  pushHistoryTransaction,
  serializeSelectionToTsv,
} from '../../domain/spreadsheet/spreadsheetEngine';

export interface GridFeedbackBanner {
  tone: 'info' | 'warning' | 'error';
  message: string;
  canUndo?: boolean;
}

export interface UseSpreadsheetGridOptions<
  TRow extends { id: string },
  TContext,
> {
  /** Stable scope identifier (e.g. `${experiment.uuid}:${dataset.id}`). Changing resets selection & history. */
  contextKey: string;
  /** Full authoritative list of rows in the current dataset/session (for Undo/Redo stale verification). */
  allRows: readonly TRow[];
  /** Currently visible rows in the exact displayed order (after filter, sort, pagination). */
  visibleRows: readonly TRow[];
  /** Currently visible columns in exact displayed left-to-right order. */
  visibleColumns: ReadonlyArray<GridColumnSpec<TRow, TContext>>;
  /** Adapter context (e.g. session calibrations/analytes or analyticalLinks). */
  context?: TContext;
  /** Human-readable row label for previews and accessibility announcements. */
  getRowLabel: (row: TRow) => string;
  /** Single atomic batch commit callback wired to authoritative Zustand store. */
  onApplyPatches: (
    patches: Array<{ rowId: string; patch: Partial<TRow> }>
  ) => void;
  /** Optional callback to create and append `count` validated blank rows when paste exceeds visible grid. */
  onCreateRowsForPaste?: (count: number) => TRow[];
  /** Ref attached to the scrollable table container div. */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Optional hook after a quality-status change (e.g. prompting exclusion note). */
  onAfterCellEdit?: (rowId: string, colId: string, patch: Partial<TRow>) => void;
}

export interface UseSpreadsheetGridReturn<TRow extends { id: string }> {
  activeCell: GridCellCoord | null;
  selection: GridSelectionRange | null;
  normalizedSelection: NormalizedSelection | null;
  editingCell: GridCellCoord | null;
  editDraft: string;
  editError: string | null;
  pendingPaste: PastePreviewResult<TRow> | null;
  manualPasteOpen: boolean;
  feedback: GridFeedbackBanner | null;
  liveAnnouncement: string;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  lastCopiedTsv: string | null;

  // Cell interaction handlers
  setEditDraft: (next: string) => void;
  selectCell: (coord: GridCellCoord, extend?: boolean) => void;
  startPointerSelection: (coord: GridCellCoord, e: React.MouseEvent) => void;
  extendPointerSelection: (coord: GridCellCoord) => void;
  beginEdit: (coord: GridCellCoord, initialDraft?: string) => void;
  commitEdit: (moveDirection?: 'down' | 'up' | 'tab_next' | 'tab_prev' | 'stay') => boolean;
  cancelEdit: () => void;
  commitDirectFieldChange: (
    rowId: string,
    colId: string,
    rawValue: string
  ) => boolean;
  commitCustomRowPatch: (params: {
    rowId: string;
    colId?: string;
    label: string;
    patch: Partial<TRow>;
    previous: Partial<TRow>;
    announceText?: string;
    feedbackMessage?: string;
  }) => boolean;
  commitCustomBatchPatch: (params: {
    label: string;
    entries: Array<{
      rowId: string;
      patch: Partial<TRow>;
      previous: Partial<TRow>;
    }>;
    announceText?: string;
    feedbackMessage?: string;
  }) => boolean;
  reportValidationError: (message: string) => void;
  clearSelection: () => void;
  clearHistory: () => void;

  // Clipboard, Fill Down, Undo/Redo
  copySelection: () => Promise<string>;
  handlePasteText: (rawText: string) => void;
  triggerToolbarPaste: () => Promise<void>;
  closeManualPaste: () => void;
  confirmPendingPaste: (mode: 'clean' | 'partial' | 'append_and_apply') => void;
  cancelPendingPaste: () => void;
  triggerFillDown: () => void;
  triggerUndo: () => void;
  triggerRedo: () => void;
  dismissFeedback: () => void;

  // Container event handlers
  handleGridKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  handleGridCopy: (e: React.ClipboardEvent<HTMLDivElement>) => void;
  handleGridPaste: (e: React.ClipboardEvent<HTMLDivElement>) => void;
}

function isEditableInputElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  );
}

export function useSpreadsheetGrid<TRow extends { id: string }, TContext = unknown>(
  options: UseSpreadsheetGridOptions<TRow, TContext>
): UseSpreadsheetGridReturn<TRow> {
  const {
    contextKey,
    allRows,
    visibleRows,
    visibleColumns,
    context,
    getRowLabel,
    onApplyPatches,
    onCreateRowsForPaste,
    containerRef,
    onAfterCellEdit,
  } = options;

  const draggingRef = useRef(false);
  const lastContextKeyRef = useRef(contextKey);
  const suppressBlurCommitRef = useRef(false);

  const [rawActiveCell, setActiveCell] = useState<GridCellCoord | null>(null);
  const [rawSelection, setSelection] = useState<GridSelectionRange | null>(null);
  const [rawEditingCell, setEditingCell] = useState<GridCellCoord | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [history, setHistory] = useState<GridHistoryState<TRow>>(() =>
    createEmptyHistory<TRow>()
  );
  const [pendingPaste, setPendingPaste] = useState<PastePreviewResult<TRow> | null>(
    null
  );
  const [manualPasteOpen, setManualPasteOpen] = useState(false);
  const [feedback, setFeedback] = useState<GridFeedbackBanner | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [lastCopiedTsv, setLastCopiedTsv] = useState<string | null>(null);

  const visibleRowIds = useMemo(
    () => visibleRows.map((r) => r.id),
    [visibleRows]
  );
  const visibleColIds = useMemo(
    () => visibleColumns.map((c) => c.colId),
    [visibleColumns]
  );

  // Reset all transient state & history whenever dataset/session context changes
  useEffect(() => {
    if (lastContextKeyRef.current !== contextKey) {
      lastContextKeyRef.current = contextKey;
      setActiveCell(null);
      setSelection(null);
      setEditingCell(null);
      setEditDraft('');
      setEditError(null);
      setPendingPaste(null);
      setManualPasteOpen(false);
      setFeedback(null);
      setHistory(createEmptyHistory<TRow>());
    }
  }, [contextKey]);

  // Clear pointer drag on mouseup anywhere in window
  useEffect(() => {
    const onMouseUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, []);

  // Reconcile active cell, editing cell & selection purely during render when visible rows/columns change
  const activeCell = useMemo(() => {
    if (!rawActiveCell) return null;
    return visibleRowIds.includes(rawActiveCell.rowId) &&
      visibleColIds.includes(rawActiveCell.colId)
      ? rawActiveCell
      : null;
  }, [rawActiveCell, visibleRowIds, visibleColIds]);

  const editingCell = useMemo(() => {
    if (!rawEditingCell || !activeCell) return null;
    return visibleRowIds.includes(rawEditingCell.rowId) &&
      visibleColIds.includes(rawEditingCell.colId)
      ? rawEditingCell
      : null;
  }, [rawEditingCell, activeCell, visibleRowIds, visibleColIds]);

  const normalizedSelection = useMemo(
    () => normalizeSelection(rawSelection, visibleRowIds, visibleColIds),
    [rawSelection, visibleRowIds, visibleColIds]
  );

  const selection = useMemo<GridSelectionRange | null>(() => {
    if (!activeCell) return null;
    if (rawSelection && normalizedSelection) return rawSelection;
    return { anchor: activeCell, focus: activeCell };
  }, [activeCell, rawSelection, normalizedSelection]);

  const focusCellDom = useCallback(
    (coord: GridCellCoord | null, preventScroll = false) => {
      if (!coord || !containerRef.current) return;
      window.requestAnimationFrame(() => {
        const root = containerRef.current;
        if (!root) return;
        const selector = `td[data-grid-row="${CSS.escape(coord.rowId)}"][data-grid-col="${CSS.escape(coord.colId)}"]`;
        const td = root.querySelector<HTMLElement>(selector);
        if (td) {
          td.focus({ preventScroll: true });
          if (!preventScroll) {
            td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
        }
      });
    },
    [containerRef]
  );

  const findRow = useCallback(
    (rowId: string) => visibleRows.find((r) => r.id === rowId) ?? null,
    [visibleRows]
  );

  const findCol = useCallback(
    (colId: string) => visibleColumns.find((c) => c.colId === colId) ?? null,
    [visibleColumns]
  );

  const commitTransaction = useCallback(
    (tx: GridTransaction<TRow>, announceText?: string) => {
      if (tx.entries.length === 0) return;
      onApplyPatches(
        tx.entries.map((e) => ({ rowId: e.rowId, patch: e.patch }))
      );
      setHistory((prev) => pushHistoryTransaction(prev, tx));
      if (tx.selectionAfter) {
        setSelection(tx.selectionAfter);
        setActiveCell(tx.selectionAfter.anchor);
      }
      if (announceText) {
        setLiveAnnouncement(announceText);
      }
    },
    [onApplyPatches]
  );

  const selectCell = useCallback(
    (coord: GridCellCoord, extend = false) => {
      setEditingCell(null);
      setEditError(null);
      if (extend && selection) {
        const nextRange: GridSelectionRange = {
          anchor: selection.anchor,
          focus: coord,
        };
        setSelection(nextRange);
        setActiveCell(coord);
        const norm = normalizeSelection(nextRange, visibleRowIds, visibleColIds);
        if (norm && norm.cellCount > 1) {
          setLiveAnnouncement(
            `Selected ${norm.rowCount} rows by ${norm.colCount} columns (${norm.cellCount} cells).`
          );
        }
      } else {
        setActiveCell(coord);
        setSelection({ anchor: coord, focus: coord });
      }
      focusCellDom(coord);
    },
    [selection, visibleRowIds, visibleColIds, focusCellDom]
  );

  const startPointerSelection = useCallback(
    (coord: GridCellCoord, e: React.MouseEvent) => {
      // Do not hijack clicks on interactive buttons/links/checkboxes inside cells
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest('button') ||
          target.closest('a') ||
          target.closest('[data-grid-embedded="true"]') ||
          target.tagName === 'SELECT' ||
          (target.tagName === 'INPUT' &&
            (target as HTMLInputElement).type === 'checkbox'))
      ) {
        return;
      }
      // If clicking inside the currently editing input, keep native caret placement
      if (
        editingCell &&
        editingCell.rowId === coord.rowId &&
        editingCell.colId === coord.colId &&
        target?.tagName === 'INPUT'
      ) {
        return;
      }

      if (e.shiftKey && selection) {
        e.preventDefault();
        selectCell(coord, true);
        return;
      }

      draggingRef.current = true;
      setEditingCell(null);
      setEditError(null);
      setActiveCell(coord);
      setSelection({ anchor: coord, focus: coord });
      focusCellDom(coord, true);
    },
    [editingCell, selection, selectCell, focusCellDom]
  );

  const extendPointerSelection = useCallback((coord: GridCellCoord) => {
    if (!draggingRef.current) return;
    setSelection((prev) =>
      prev ? { anchor: prev.anchor, focus: coord } : { anchor: coord, focus: coord }
    );
    setActiveCell(coord);
  }, []);

  const beginEdit = useCallback(
    (coord: GridCellCoord, initialDraft?: string) => {
      const row = findRow(coord.rowId);
      const col = findCol(coord.colId);
      if (!row || !col || !col.editable) return;
      if (col.kind === 'select') {
        // Focus the native select control inside the cell
        setActiveCell(coord);
        setSelection({ anchor: coord, focus: coord });
        window.requestAnimationFrame(() => {
          const root = containerRef.current;
          if (!root) return;
          const sel = root.querySelector<HTMLSelectElement>(
            `td[data-grid-row="${CSS.escape(coord.rowId)}"][data-grid-col="${CSS.escape(coord.colId)}"] select`
          );
          sel?.focus();
        });
        return;
      }
      suppressBlurCommitRef.current = false;
      setActiveCell(coord);
      setSelection({ anchor: coord, focus: coord });
      setEditingCell(coord);
      setEditError(null);
      setEditDraft(
        initialDraft !== undefined ? initialDraft : col.getEditValue(row, context)
      );
    },
    [findRow, findCol, context, containerRef]
  );

  const cancelEdit = useCallback(() => {
    const target = editingCell ?? activeCell;
    suppressBlurCommitRef.current = true;
    setEditingCell(null);
    setEditError(null);
    setEditDraft('');
    setLiveAnnouncement('Edit cancelled.');
    if (target) focusCellDom(target);
  }, [editingCell, activeCell, focusCellDom]);

  const commitEdit = useCallback(
    (
      moveDirection: 'down' | 'up' | 'tab_next' | 'tab_prev' | 'stay' = 'stay'
    ): boolean => {
      if (moveDirection === 'stay' && suppressBlurCommitRef.current) {
        suppressBlurCommitRef.current = false;
        return true;
      }
      if (!editingCell) return true;
      const row = findRow(editingCell.rowId);
      const col = findCol(editingCell.colId);
      if (!row || !col) {
        suppressBlurCommitRef.current = true;
        setEditingCell(null);
        setEditError(null);
        return true;
      }

      const parsed = col.parseAndValidate(editDraft, row, context);
      if (!parsed.ok) {
        setEditError(parsed.error);
        setFeedback({ tone: 'error', message: parsed.error });
        setLiveAnnouncement(parsed.error);
        return false;
      }

      if (!parsed.isNoOp) {
        const tx = buildSingleCellTransaction<TRow>({
          rowId: row.id,
          colLabel: col.label,
          patch: parsed.patch,
          previous: parsed.previous,
          selectionAfter: { anchor: editingCell, focus: editingCell },
        });
        commitTransaction(
          tx,
          `Updated ${getRowLabel(row)} ${col.label} to ${parsed.displayNew}.`
        );
        onAfterCellEdit?.(row.id, col.colId, parsed.patch);
        if (parsed.warning) {
          setFeedback({ tone: 'info', message: parsed.warning, canUndo: true });
        } else {
          setFeedback(null);
        }
      }

      if (moveDirection !== 'stay') {
        suppressBlurCommitRef.current = true;
      }
      setEditingCell(null);
      setEditError(null);

      if (moveDirection !== 'stay') {
        const nextCoord = moveGridCell(
          editingCell,
          moveDirection,
          visibleRowIds,
          visibleColumns
        );
        if (nextCoord) {
          setActiveCell(nextCoord);
          setSelection({ anchor: nextCoord, focus: nextCoord });
          focusCellDom(nextCoord);
          return true;
        }
        focusCellDom(editingCell);
      }
      return true;
    },
    [
      editingCell,
      editDraft,
      findRow,
      findCol,
      context,
      commitTransaction,
      getRowLabel,
      onAfterCellEdit,
      visibleRowIds,
      visibleColumns,
      focusCellDom,
    ]
  );

  const commitDirectFieldChange = useCallback(
    (rowId: string, colId: string, rawValue: string): boolean => {
      const row = findRow(rowId);
      const col = findCol(colId);
      if (!row || !col || !col.editable) return false;
      const parsed = col.parseAndValidate(rawValue, row, context);
      if (!parsed.ok) {
        setFeedback({ tone: 'error', message: parsed.error });
        setLiveAnnouncement(parsed.error);
        return false;
      }
      if (parsed.isNoOp) return true;
      const coord: GridCellCoord = { rowId, colId };
      const tx = buildSingleCellTransaction<TRow>({
        rowId: row.id,
        colLabel: col.label,
        patch: parsed.patch,
        previous: parsed.previous,
        selectionAfter: { anchor: coord, focus: coord },
      });
      commitTransaction(
        tx,
        `Updated ${getRowLabel(row)} ${col.label} to ${parsed.displayNew}.`
      );
      onAfterCellEdit?.(row.id, col.colId, parsed.patch);
      return true;
    },
    [findRow, findCol, context, commitTransaction, getRowLabel, onAfterCellEdit]
  );

  const commitCustomRowPatch = useCallback(
    (params: {
      rowId: string;
      colId?: string;
      label: string;
      patch: Partial<TRow>;
      previous: Partial<TRow>;
      announceText?: string;
      feedbackMessage?: string;
    }): boolean => {
      const row = allRows.find((r) => r.id === params.rowId) ?? null;
      if (!row) return false;
      const keys = Object.keys(params.patch) as Array<keyof TRow>;
      const hasChange = keys.some((k) => !Object.is(row[k], params.patch[k]));
      if (!hasChange) return true;
      const coord: GridCellCoord | null = params.colId
        ? { rowId: params.rowId, colId: params.colId }
        : activeCell;
      const tx = buildSingleCellTransaction<TRow>({
        rowId: params.rowId,
        colLabel: params.label,
        patch: params.patch,
        previous: params.previous,
        selectionAfter: coord ? { anchor: coord, focus: coord } : null,
      });
      commitTransaction(
        tx,
        params.announceText ?? `Updated ${getRowLabel(row)} ${params.label}.`
      );
      if (params.feedbackMessage) {
        setFeedback({
          tone: 'info',
          message: params.feedbackMessage,
          canUndo: true,
        });
      }
      return true;
    },
    [allRows, activeCell, commitTransaction, getRowLabel]
  );

  const commitCustomBatchPatch = useCallback(
    (params: {
      label: string;
      entries: Array<{
        rowId: string;
        patch: Partial<TRow>;
        previous: Partial<TRow>;
      }>;
      announceText?: string;
      feedbackMessage?: string;
    }): boolean => {
      const rowLookup = new Map(allRows.map((r) => [r.id, r]));
      const validEntries = params.entries.filter((entry) => {
        const row = rowLookup.get(entry.rowId);
        if (!row) return false;
        const keys = Object.keys(entry.patch) as Array<keyof TRow>;
        return keys.some((k) => !Object.is(row[k], entry.patch[k]));
      });
      if (validEntries.length === 0) return false;
      const tx: GridTransaction<TRow> = {
        id: `tx-batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        label: params.label,
        timestamp: Date.now(),
        entries: validEntries,
        selectionAfter: selection,
      };
      commitTransaction(
        tx,
        params.announceText ??
          `${params.label} (${validEntries.length} row${validEntries.length === 1 ? '' : 's'}).`
      );
      if (params.feedbackMessage) {
        setFeedback({
          tone: 'info',
          message: params.feedbackMessage,
          canUndo: true,
        });
      }
      return true;
    },
    [allRows, selection, commitTransaction]
  );

  const reportValidationError = useCallback((message: string) => {
    setFeedback({ tone: 'error', message });
    setLiveAnnouncement(message);
  }, []);

  const copySelection = useCallback(async (): Promise<string> => {
    const effectiveRange: GridSelectionRange | null =
      selection ?? (activeCell ? { anchor: activeCell, focus: activeCell } : null);
    if (!effectiveRange) {
      setFeedback({
        tone: 'info',
        message: 'Select a cell or range first to copy.',
      });
      return '';
    }
    const tsv = serializeSelectionToTsv(
      visibleRows,
      visibleColumns,
      effectiveRange,
      context
    );
    setLastCopiedTsv(tsv);
    const norm = normalizeSelection(effectiveRange, visibleRowIds, visibleColIds);
    const cellCount = norm?.cellCount ?? 1;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(tsv);
      }
    } catch {
      // Fallback handled by native onCopy handler when triggered via Ctrl+C
    }

    const msg = `Copied ${cellCount} cell${cellCount === 1 ? '' : 's'} as tab-separated values.`;
    setFeedback({ tone: 'info', message: msg });
    setLiveAnnouncement(msg);
    return tsv;
  }, [
    selection,
    activeCell,
    visibleRows,
    visibleColumns,
    context,
    visibleRowIds,
    visibleColIds,
  ]);

  const handlePasteText = useCallback(
    (rawText: string) => {
      if (!rawText) return;
      const anchor: GridCellCoord | null =
        normalizedSelection
          ? {
              rowId: visibleRowIds[normalizedSelection.minRow],
              colId: visibleColIds[normalizedSelection.minCol],
            }
          : activeCell;

      if (!anchor) {
        setFeedback({
          tone: 'warning',
          message: 'Select a destination cell in the table before pasting.',
        });
        return;
      }

      const preview = buildPasteTransactionPreview({
        rawText,
        anchor,
        visibleRows,
        visibleColumns,
        getRowLabel,
        context,
      });

      if (!preview.requiresConfirmation && preview.validTransaction) {
        commitTransaction(
          preview.validTransaction,
          `Pasted ${preview.validCount + preview.overwriteCount} cell(s) into ${preview.destinationRangeLabel}.`
        );
        const changed = preview.validCount + preview.overwriteCount;
        const warningSuffix =
          preview.warnings.length > 0 ? ` — ${preview.warnings[0]}` : '';
        setFeedback({
          tone: preview.warnings.length > 0 ? 'warning' : 'info',
          message: `Pasted ${changed} cell${changed === 1 ? '' : 's'} into ${preview.destinationRangeLabel}${warningSuffix}`,
          canUndo: true,
        });
        focusCellDom(anchor);
        return;
      }

      if (
        !preview.hasIssues &&
        preview.validCount === 0 &&
        preview.overwriteCount === 0
      ) {
        setFeedback({
          tone: 'info',
          message: 'Pasted values match existing cells — no changes needed.',
        });
        return;
      }

      setPendingPaste(preview);
      setLiveAnnouncement(
        `Paste preview opened: ${preview.validCount + preview.overwriteCount} valid, ${preview.invalidCount + preview.readOnlyCount + preview.outOfBoundsColCount} blocked.`
      );
    },
    [
      normalizedSelection,
      visibleRowIds,
      visibleColIds,
      activeCell,
      visibleRows,
      visibleColumns,
      getRowLabel,
      context,
      commitTransaction,
      focusCellDom,
    ]
  );

  const confirmPendingPaste = useCallback(
    (mode: 'clean' | 'partial' | 'append_and_apply') => {
      if (!pendingPaste) return;

      if (mode === 'append_and_apply' && pendingPaste.extraRowsNeeded > 0 && onCreateRowsForPaste) {
        const createdRows = onCreateRowsForPaste(pendingPaste.extraRowsNeeded);
        const extendedVisible = [...visibleRows, ...createdRows];
        const reEvaluated = buildPasteTransactionPreview({
          rawText: pendingPaste.rawMatrix.map((r) => r.join('\t')).join('\n'),
          anchor: pendingPaste.anchor,
          visibleRows: extendedVisible,
          visibleColumns,
          getRowLabel,
          context,
        });
        if (reEvaluated.validTransaction) {
          commitTransaction(
            reEvaluated.validTransaction,
            `Added ${createdRows.length} row(s) and pasted ${reEvaluated.validCount + reEvaluated.overwriteCount} cell(s).`
          );
          setFeedback({
            tone: 'info',
            message: `Added ${createdRows.length} row(s) and pasted ${reEvaluated.validCount + reEvaluated.overwriteCount} cell(s).`,
            canUndo: true,
          });
        }
        setPendingPaste(null);
        focusCellDom(pendingPaste.anchor);
        return;
      }

      if (
        (mode === 'clean' && pendingPaste.canCommitCleanly) ||
        (mode === 'partial' && pendingPaste.canPartialCommit)
      ) {
        if (pendingPaste.validTransaction) {
          const total = pendingPaste.validCount + pendingPaste.overwriteCount;
          commitTransaction(
            pendingPaste.validTransaction,
            `Committed ${total} pasted cell(s).`
          );
          setFeedback({
            tone: mode === 'partial' ? 'warning' : 'info',
            message:
              mode === 'partial'
                ? `Committed ${total} valid cell${total === 1 ? '' : 's'}; skipped ${pendingPaste.invalidCount + pendingPaste.readOnlyCount + pendingPaste.outOfBoundsColCount} invalid/blocked cell(s).`
                : `Pasted ${total} cell${total === 1 ? '' : 's'} into ${pendingPaste.destinationRangeLabel}.`,
            canUndo: true,
          });
        }
      }
      const restoreCoord = pendingPaste.anchor;
      setPendingPaste(null);
      focusCellDom(restoreCoord);
    },
    [
      pendingPaste,
      onCreateRowsForPaste,
      visibleRows,
      visibleColumns,
      getRowLabel,
      context,
      commitTransaction,
      focusCellDom,
    ]
  );

  const cancelPendingPaste = useCallback(() => {
    const restoreCoord = pendingPaste?.anchor ?? activeCell;
    setPendingPaste(null);
    setLiveAnnouncement('Paste cancelled.');
    if (restoreCoord) focusCellDom(restoreCoord);
  }, [pendingPaste, activeCell, focusCellDom]);

  const triggerToolbarPaste = useCallback(async () => {
    if (!activeCell && visibleRows.length > 0 && visibleColumns.length > 0) {
      const firstEditable =
        visibleColumns.find((c) => c.editable) ?? visibleColumns[0];
      const coord = { rowId: visibleRows[0].id, colId: firstEditable.colId };
      setActiveCell(coord);
      setSelection({ anchor: coord, focus: coord });
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          handlePasteText(text);
          return;
        }
      }
    } catch {
      // Browser blocked programmatic clipboard read — open compact manual paste dialog
    }
    setManualPasteOpen(true);
  }, [activeCell, visibleRows, visibleColumns, handlePasteText]);

  const closeManualPaste = useCallback(() => {
    setManualPasteOpen(false);
    if (activeCell) focusCellDom(activeCell);
  }, [activeCell, focusCellDom]);

  const triggerFillDown = useCallback(() => {
    const evaluation = buildFillDownTransaction({
      selection,
      visibleRows,
      visibleColumns,
      context,
    });
    if (!evaluation.ok || !evaluation.transaction) {
      setFeedback({
        tone: 'warning',
        message: evaluation.reason ?? 'Fill Down could not be applied.',
      });
      setLiveAnnouncement(evaluation.reason ?? 'Fill Down blocked.');
      return;
    }
    commitTransaction(
      evaluation.transaction,
      `Filled down ${evaluation.affectedCellCount} cell(s).`
    );
    const skippedSuffix =
      evaluation.skippedColumns.length > 0
        ? ` (skipped protected: ${evaluation.skippedColumns.map((s) => s.label).join(', ')})`
        : '';
    setFeedback({
      tone: 'info',
      message: `Filled down ${evaluation.affectedCellCount} cell${evaluation.affectedCellCount === 1 ? '' : 's'}${skippedSuffix}.`,
      canUndo: true,
    });
  }, [selection, visibleRows, visibleColumns, context, commitTransaction]);

  const triggerUndo = useCallback(() => {
    const res = popUndoTransaction(history, allRows);
    setHistory(res.nextHistory);
    if (!res.ok) {
      if (res.reason === 'stale') {
        const msg =
          'Undo history was cleared because rows were modified externally.';
        setFeedback({ tone: 'warning', message: msg });
        setLiveAnnouncement(msg);
      }
      return;
    }
    onApplyPatches(res.patches);
    const msg = `Undid: ${res.transaction.label}.`;
    setFeedback({ tone: 'info', message: msg });
    setLiveAnnouncement(msg);
  }, [history, allRows, onApplyPatches]);

  const triggerRedo = useCallback(() => {
    const res = popRedoTransaction(history, allRows);
    setHistory(res.nextHistory);
    if (!res.ok) {
      if (res.reason === 'stale') {
        setFeedback({
          tone: 'warning',
          message: 'Redo unavailable because underlying records changed.',
        });
      }
      return;
    }
    onApplyPatches(res.patches);
    const msg = `Redid: ${res.transaction.label}.`;
    setFeedback({ tone: 'info', message: msg });
    setLiveAnnouncement(msg);
  }, [history, allRows, onApplyPatches]);

  const clearSelection = useCallback(() => {
    setSelection(null);
    setActiveCell(null);
    setEditingCell(null);
    setEditError(null);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory(createEmptyHistory<TRow>());
  }, []);

  const handleGridCopy = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      // Allow native text copy when editing inside an input/textarea
      if (editingCell || isEditableInputElement(e.target)) return;
      const effectiveRange: GridSelectionRange | null =
        selection ??
        (activeCell ? { anchor: activeCell, focus: activeCell } : null);
      if (!effectiveRange) return;
      const tsv = serializeSelectionToTsv(
        visibleRows,
        visibleColumns,
        effectiveRange,
        context
      );
      if (!tsv && effectiveRange) {
        // Still copy explicit empty string for blank cell
        e.clipboardData.setData('text/plain', '');
      } else {
        e.clipboardData.setData('text/plain', tsv);
      }
      e.preventDefault();
      setLastCopiedTsv(tsv);
      const norm = normalizeSelection(effectiveRange, visibleRowIds, visibleColIds);
      const count = norm?.cellCount ?? 1;
      const msg = `Copied ${count} cell${count === 1 ? '' : 's'} as TSV.`;
      setFeedback({ tone: 'info', message: msg });
      setLiveAnnouncement(msg);
    },
    [
      editingCell,
      selection,
      activeCell,
      visibleRows,
      visibleColumns,
      context,
      visibleRowIds,
      visibleColIds,
    ]
  );

  const handleGridPaste = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!text) return;

      // If user is typing inside an inline input and pasting a single plain token (no tabs/newlines), let native input paste run
      if (editingCell && !/[\t\r\n]/.test(text)) {
        return;
      }

      // If pasting into a non-grid filter input outside table, never intercept
      const target = e.target as HTMLElement | null;
      if (!target?.closest('table')) return;
      if (target.closest('[data-grid-embedded="true"]') && !/[\t\r\n]/.test(text)) {
        return;
      }

      e.preventDefault();
      if (editingCell) {
        setEditingCell(null);
        setEditError(null);
      }
      handlePasteText(text);
    },
    [editingCell, handlePasteText]
  );

  const handleGridKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (pendingPaste || manualPasteOpen) return;
      const target = e.target as HTMLElement | null;
      if (!target?.closest('table')) return;

      const isMod = e.ctrlKey || e.metaKey;

      // --- 1. EDIT MODE HANDLING ---
      if (editingCell) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelEdit();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          commitEdit(e.shiftKey ? 'up' : 'down');
          return;
        }
        if (e.key === 'Tab') {
          e.preventDefault();
          e.stopPropagation();
          commitEdit(e.shiftKey ? 'tab_prev' : 'tab_next');
          return;
        }
        // Preserve normal caret movement (Arrows, Home, End, Backspace, Ctrl+A/C/V) in edit mode
        return;
      }

      // If focus is on an inline <select> inside a cell
      if (target.tagName === 'SELECT') {
        if (e.key === 'Tab') {
          e.preventDefault();
          const next = moveGridCell(
            activeCell,
            e.shiftKey ? 'tab_prev' : 'tab_next',
            visibleRowIds,
            visibleColumns
          );
          if (next) selectCell(next, false);
          return;
        }
        if (e.key === 'Escape' && activeCell) {
          e.preventDefault();
          focusCellDom(activeCell);
          return;
        }
        if (e.key === 'Enter' && activeCell) {
          e.preventDefault();
          const next = moveGridCell(
            activeCell,
            e.shiftKey ? 'up' : 'down',
            visibleRowIds,
            visibleColumns
          );
          if (next) selectCell(next, false);
          return;
        }
        return;
      }

      // If focus is on an embedded secondary input (e.g., inline LOD/LOQ limit input), preserve native editing
      if (target.closest('[data-grid-embedded="true"]')) {
        if (e.key === 'Escape' && activeCell) {
          e.preventDefault();
          focusCellDom(activeCell);
        }
        return;
      }

      // If focus is on a native button or checkbox inside a cell, let Space/Enter operate the button
      if (
        target.tagName === 'BUTTON' ||
        (target.tagName === 'INPUT' &&
          (target as HTMLInputElement).type === 'checkbox')
      ) {
        return;
      }

      // --- 2. NAVIGATION MODE SHORTCUTS ---
      if (isMod && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'z') {
          e.preventDefault();
          if (e.shiftKey) triggerRedo();
          else triggerUndo();
          return;
        }
        if (lower === 'y') {
          e.preventDefault();
          triggerRedo();
          return;
        }
        if (lower === 'd') {
          e.preventDefault();
          triggerFillDown();
          return;
        }
        // Ctrl+C and Ctrl+V handled by native onCopy/onPaste events
        return;
      }

      const focusedTd = target.closest('td[data-grid-row][data-grid-col]') as HTMLElement | null;
      const effectiveCell: GridCellCoord | null =
        activeCell ??
        (focusedTd?.dataset.gridRow && focusedTd?.dataset.gridCol
          ? {
              rowId: focusedTd.dataset.gridRow,
              colId: focusedTd.dataset.gridCol,
            }
          : null);

      if (!effectiveCell) return;

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const dir =
          e.key === 'ArrowUp'
            ? 'up'
            : e.key === 'ArrowDown'
              ? 'down'
              : e.key === 'ArrowLeft'
                ? 'left'
                : 'right';
        const next = moveGridCell(
          effectiveCell,
          dir,
          visibleRowIds,
          visibleColumns
        );
        if (next) selectCell(next, e.shiftKey);
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        const next = moveGridCell(
          effectiveCell,
          e.shiftKey ? 'tab_prev' : 'tab_next',
          visibleRowIds,
          visibleColumns
        );
        if (next) selectCell(next, false);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const next = moveGridCell(
          effectiveCell,
          e.shiftKey ? 'up' : 'down',
          visibleRowIds,
          visibleColumns
        );
        if (next) selectCell(next, false);
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        beginEdit(effectiveCell);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (normalizedSelection && normalizedSelection.cellCount > 1) {
          setSelection({ anchor: effectiveCell, focus: effectiveCell });
          setLiveAnnouncement('Range selection cleared.');
        } else {
          setSelection(null);
          setActiveCell(null);
        }
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        const col = findCol(effectiveCell.colId);
        if (col && col.editable && col.kind !== 'select') {
          e.preventDefault();
          // Clear all editable cells in current selection (or active cell)
          const norm = normalizedSelection;
          if (norm && norm.cellCount > 1) {
            const blankMatrix = Array.from({ length: norm.rowCount }, () =>
              Array.from({ length: norm.colCount }, () => '').join('\t')
            ).join('\n');
            handlePasteText(blankMatrix);
          } else {
            commitDirectFieldChange(effectiveCell.rowId, effectiveCell.colId, '');
          }
        }
        return;
      }

      // Printable character immediately enters edit mode (Excel-style rapid data entry)
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const col = findCol(effectiveCell.colId);
        if (col && col.editable && col.kind !== 'select') {
          e.preventDefault();
          beginEdit(effectiveCell, e.key);
        }
      }
    },
    [
      pendingPaste,
      manualPasteOpen,
      editingCell,
      cancelEdit,
      commitEdit,
      activeCell,
      visibleRowIds,
      visibleColumns,
      selectCell,
      focusCellDom,
      triggerUndo,
      triggerRedo,
      triggerFillDown,
      beginEdit,
      normalizedSelection,
      findCol,
      handlePasteText,
      commitDirectFieldChange,
    ]
  );

  return {
    activeCell,
    selection,
    normalizedSelection,
    editingCell,
    editDraft,
    editError,
    pendingPaste,
    manualPasteOpen,
    feedback,
    liveAnnouncement,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undoLabel:
      history.past.length > 0
        ? history.past[history.past.length - 1].label
        : null,
    redoLabel: history.future.length > 0 ? history.future[0].label : null,
    lastCopiedTsv,
    setEditDraft,
    selectCell,
    startPointerSelection,
    extendPointerSelection,
    beginEdit,
    commitEdit,
    cancelEdit,
    commitDirectFieldChange,
    commitCustomRowPatch,
    commitCustomBatchPatch,
    reportValidationError,
    clearSelection,
    clearHistory,
    copySelection,
    handlePasteText,
    triggerToolbarPaste,
    closeManualPaste,
    confirmPendingPaste,
    cancelPendingPaste,
    triggerFillDown,
    triggerUndo,
    triggerRedo,
    dismissFeedback: () => setFeedback(null),
    handleGridKeyDown,
    handleGridCopy,
    handleGridPaste,
  };
}
