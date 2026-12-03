/**
 * SEA Workbench — Shared Headless Spreadsheet Interaction Engine (Phase 8.2)
 *
 * Pure, DOM-free domain layer powering both Survey Data and Analytical Data tables.
 * Guarantees:
 * - Coordinates and selections always reference stable record IDs and column IDs.
 * - Clipboard TSV serialization preserves valid 0, full numerical precision, missing blanks,
 *   measurement qualifiers, and neutralizes spreadsheet formula injection (CWE-1236).
 * - Clipboard paste validates every cell against visible columns before committing,
 *   never executes formulas/HTML/scripts, never silently coerces invalid values to 0,
 *   never writes to hidden or read-only columns, and never silently appends rows.
 * - Bounded session-local Undo/Redo tracks atomic multi-cell transactions and refuses
 *   to overwrite newer unrelated edits.
 */

import { sanitizeSpreadsheetCell } from '../calculations/researchAnalytics';

export interface GridCellCoord {
  rowId: string;
  colId: string;
}

export interface GridSelectionRange {
  anchor: GridCellCoord;
  focus: GridCellCoord;
}

export interface NormalizedSelection {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
  rowIds: string[];
  colIds: string[];
  rowCount: number;
  colCount: number;
  cellCount: number;
}

export type GridColumnKind =
  | 'text'
  | 'number'
  | 'qualified_number'
  | 'select'
  | 'readonly';

export type CellParseResult<TPatch> =
  | {
      ok: true;
      patch: TPatch;
      previous: TPatch;
      displayOld: string;
      displayNew: string;
      isOverwrite?: boolean;
      isNoOp: boolean;
      warning?: string;
    }
  | {
      ok: false;
      error: string;
      rawValue?: string;
    };

export interface GridColumnSpec<TRow, TContext = unknown> {
  colId: string;
  label: string;
  unit?: string | null;
  kind: GridColumnKind;
  editable: boolean;
  /** Whether Ctrl+D / Cmd+D fill-down may copy values in this column. */
  allowFillDown?: boolean;
  /** Whether direct clipboard paste may target this column (defaults to `editable`). */
  allowPaste?: boolean;
  /** Optional select choices for keyboard/select cells. */
  selectOptions?: Array<{ value: string; label: string }>;
  /** Formatted display value for rendering inside the table cell. */
  getDisplayValue?: (row: TRow, context?: TContext) => string;
  /** Exact text used when entering inline edit mode. */
  getEditValue: (row: TRow, context?: TContext) => string;
  /** Exact clipboard TSV value preserving precision, 0, blanks, and qualifiers. */
  getCopyValue?: (row: TRow, context?: TContext) => string;
  /** Parse and validate raw user/clipboard input into an authoritative row patch + undo snapshot. */
  parseAndValidate: (
    rawText: string,
    row: TRow,
    context?: TContext
  ) => CellParseResult<Partial<TRow>>;
}

export interface GridRowPatch<TRow> {
  rowId: string;
  patch: Partial<TRow>;
  previous: Partial<TRow>;
}

export interface GridTransaction<TRow> {
  id: string;
  label: string;
  timestamp: number;
  entries: Array<GridRowPatch<TRow>>;
  selectionAfter?: GridSelectionRange | null;
}

export interface PasteCellEvaluation<TRow> {
  sourceRow: number;
  sourceCol: number;
  rowId: string | null;
  rowLabel: string;
  colId: string | null;
  colLabel: string;
  colUnit: string | null;
  rawValue: string;
  status:
    | 'valid'
    | 'overwrite'
    | 'noop'
    | 'invalid'
    | 'readonly'
    | 'out_of_bounds_col'
    | 'out_of_bounds_row';
  displayOld: string;
  displayNew: string;
  message?: string;
  patch?: Partial<TRow>;
  previous?: Partial<TRow>;
}

export interface PastePreviewResult<TRow> {
  anchor: GridCellCoord;
  sourceRowCount: number;
  sourceColCount: number;
  destinationRangeLabel: string;
  columnUnits: Array<{ colId: string; label: string; unit: string | null }>;
  cells: Array<PasteCellEvaluation<TRow>>;
  validCount: number;
  overwriteCount: number;
  noopCount: number;
  invalidCount: number;
  readOnlyCount: number;
  outOfBoundsColCount: number;
  extraRowsNeeded: number;
  affectedRowCount: number;
  warningCount: number;
  warnings: string[];
  hasIssues: boolean;
  canCommitCleanly: boolean;
  canPartialCommit: boolean;
  /** Whether paste should pause for explicit user preview confirmation. */
  requiresConfirmation: boolean;
  /** Aggregated atomic row patches for all valid/overwrite cells (used on clean commit or explicit partial commit). */
  validTransaction: GridTransaction<TRow> | null;
  /** Raw matrix retained so the UI can append extra rows on explicit user approval if needed. */
  rawMatrix: string[][];
}

export interface FillDownEvaluation<TRow> {
  ok: boolean;
  reason?: string;
  skippedColumns: Array<{ colId: string; label: string; reason: string }>;
  errorCells: Array<{ rowId: string; colId: string; error: string }>;
  affectedCellCount: number;
  transaction: GridTransaction<TRow> | null;
}

export interface GridHistoryState<TRow> {
  past: Array<GridTransaction<TRow>>;
  future: Array<GridTransaction<TRow>>;
  maxEntries: number;
}

export const DEFAULT_MAX_HISTORY = 50;

let txCounter = 0;
function nextTxId(prefix: string): string {
  txCounter += 1;
  return `${prefix}-${Date.now()}-${txCounter}`;
}

export function createEmptyHistory<TRow>(
  maxEntries = DEFAULT_MAX_HISTORY
): GridHistoryState<TRow> {
  return { past: [], future: [], maxEntries };
}

/**
 * Resolves rectangular selection bounds using stable visible row and column IDs.
 * Returns null if anchor or focus is no longer visible (safe reconciliation).
 */
export function normalizeSelection(
  range: GridSelectionRange | null,
  visibleRowIds: readonly string[],
  visibleColIds: readonly string[]
): NormalizedSelection | null {
  if (!range) return null;
  const r1 = visibleRowIds.indexOf(range.anchor.rowId);
  const r2 = visibleRowIds.indexOf(range.focus.rowId);
  const c1 = visibleColIds.indexOf(range.anchor.colId);
  const c2 = visibleColIds.indexOf(range.focus.colId);
  if (r1 < 0 || r2 < 0 || c1 < 0 || c2 < 0) return null;

  const minRow = Math.min(r1, r2);
  const maxRow = Math.max(r1, r2);
  const minCol = Math.min(c1, c2);
  const maxCol = Math.max(c1, c2);
  const rowIds = visibleRowIds.slice(minRow, maxRow + 1);
  const colIds = visibleColIds.slice(minCol, maxCol + 1);
  return {
    minRow,
    maxRow,
    minCol,
    maxCol,
    rowIds,
    colIds,
    rowCount: rowIds.length,
    colCount: colIds.length,
    cellCount: rowIds.length * colIds.length,
  };
}

export function isCellInNormalizedSelection(
  rowIndex: number,
  colIndex: number,
  norm: NormalizedSelection | null
): boolean {
  if (!norm) return false;
  return (
    rowIndex >= norm.minRow &&
    rowIndex <= norm.maxRow &&
    colIndex >= norm.minCol &&
    colIndex <= norm.maxCol
  );
}

export type NavigationDirection =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'tab_next'
  | 'tab_prev';

/**
 * Computes next active cell coordinate in the visible grid.
 * - Arrow directions move across all visible cells (allowing selection/copy of read-only cells).
 * - Tab / Shift+Tab move strictly across editable visible cells, wrapping across rows.
 */
export function moveGridCell<TRow, TContext>(
  current: GridCellCoord | null,
  direction: NavigationDirection,
  visibleRowIds: readonly string[],
  visibleColumns: ReadonlyArray<GridColumnSpec<TRow, TContext>>
): GridCellCoord | null {
  if (visibleRowIds.length === 0 || visibleColumns.length === 0) return null;
  const colIds = visibleColumns.map((c) => c.colId);

  if (!current) {
    return { rowId: visibleRowIds[0], colId: colIds[0] };
  }

  let rIdx = visibleRowIds.indexOf(current.rowId);
  let cIdx = colIds.indexOf(current.colId);
  if (rIdx < 0) rIdx = 0;
  if (cIdx < 0) cIdx = 0;

  if (direction === 'up') {
    return {
      rowId: visibleRowIds[Math.max(0, rIdx - 1)],
      colId: colIds[cIdx],
    };
  }
  if (direction === 'down') {
    return {
      rowId: visibleRowIds[Math.min(visibleRowIds.length - 1, rIdx + 1)],
      colId: colIds[cIdx],
    };
  }
  if (direction === 'left') {
    return {
      rowId: visibleRowIds[rIdx],
      colId: colIds[Math.max(0, cIdx - 1)],
    };
  }
  if (direction === 'right') {
    return {
      rowId: visibleRowIds[rIdx],
      colId: colIds[Math.min(colIds.length - 1, cIdx + 1)],
    };
  }

  // Tab / Shift+Tab: advance strictly through editable visible columns
  const editableColIndices = visibleColumns
    .map((c, idx) => (c.editable ? idx : -1))
    .filter((idx) => idx >= 0);

  if (editableColIndices.length === 0) {
    return current;
  }

  const totalSlots = visibleRowIds.length * editableColIndices.length;
  // Find nearest slot
  if (direction === 'tab_next') {
    let nextEditableInRow = editableColIndices.find((idx) => idx > cIdx);
    if (nextEditableInRow !== undefined) {
      return { rowId: visibleRowIds[rIdx], colId: colIds[nextEditableInRow] };
    }
    if (rIdx + 1 < visibleRowIds.length) {
      return {
        rowId: visibleRowIds[rIdx + 1],
        colId: colIds[editableColIndices[0]],
      };
    }
    return current;
  }

  // tab_prev
  if (totalSlots > 0) {
    const prevCandidates = editableColIndices.filter((idx) => idx < cIdx);
    if (prevCandidates.length > 0) {
      return {
        rowId: visibleRowIds[rIdx],
        colId: colIds[prevCandidates[prevCandidates.length - 1]],
      };
    }
    if (rIdx - 1 >= 0) {
      return {
        rowId: visibleRowIds[rIdx - 1],
        colId: colIds[editableColIndices[editableColIndices.length - 1]],
      };
    }
  }
  return current;
}

/**
 * RFC-4180 compliant clipboard TSV parser.
 * - Handles quoted cells with embedded tabs, quotes, and newlines.
 * - Preserves intentional blank cells and blank interior rows.
 * - Trims only the single trailing newline Excel/Google Sheets appends on copy.
 * - Does not evaluate formulas, HTML, or scripts.
 */
export function parseClipboardMatrix(rawText: string): string[][] {
  if (!rawText) return [];
  let text = rawText.replace(/^\uFEFF/, '');
  // Excel/Sheets append a single trailing CRLF or LF
  if (text.endsWith('\r\n')) text = text.slice(0, -2);
  else if (text.endsWith('\n') || text.endsWith('\r')) text = text.slice(0, -1);
  if (text.length === 0) return [['']];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.length === 0) {
      inQuotes = true;
    } else if (ch === '\t') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);

  // Normalize rectangular width by padding ragged trailing cells with ''
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  return rows.map((r) =>
    r.length < maxCols ? [...r, ...Array<string>(maxCols - r.length).fill('')] : r
  );
}

/**
 * Escapes a single cell for clipboard TSV export while retaining CWE-1236 formula-injection
 * protection for non-numeric text and preserving valid signed numbers, zero, and `<LOD` tokens.
 */
export function formatTsvCell(raw: string, isNumericLike = false): string {
  if (raw === '') return '';
  const safe = isNumericLike ? raw : sanitizeSpreadsheetCell(raw);
  if (/[\t\r\n"]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Serializes the selected rectangular region into Excel/Google Sheets compatible TSV.
 */
export function serializeSelectionToTsv<TRow extends { id: string }, TContext>(
  visibleRows: readonly TRow[],
  visibleColumns: ReadonlyArray<GridColumnSpec<TRow, TContext>>,
  selection: GridSelectionRange | null,
  context?: TContext
): string {
  const rowIds = visibleRows.map((r) => r.id);
  const colIds = visibleColumns.map((c) => c.colId);
  const norm = normalizeSelection(selection, rowIds, colIds);
  if (!norm) return '';

  const lines: string[] = [];
  for (let r = norm.minRow; r <= norm.maxRow; r += 1) {
    const row = visibleRows[r];
    const lineCells: string[] = [];
    for (let c = norm.minCol; c <= norm.maxCol; c += 1) {
      const col = visibleColumns[c];
      const raw = (col.getCopyValue ?? col.getEditValue ?? col.getDisplayValue)?.(row, context) ?? '';
      const isNum =
        col.kind === 'number' ||
        (col.kind === 'qualified_number' &&
          /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw.trim()));
      lineCells.push(formatTsvCell(raw, isNum));
    }
    lines.push(lineCells.join('\t'));
  }
  return lines.join('\n');
}

/**
 * Validates a full rectangular clipboard paste against visible rows and visible columns
 * without mutating any state, producing a transparent preview and an atomic transaction.
 */
export function buildPasteTransactionPreview<
  TRow extends { id: string },
  TContext,
>(params: {
  rawText: string;
  anchor: GridCellCoord;
  visibleRows: readonly TRow[];
  visibleColumns: ReadonlyArray<GridColumnSpec<TRow, TContext>>;
  getRowLabel: (row: TRow) => string;
  context?: TContext;
}): PastePreviewResult<TRow> {
  const { rawText, anchor, visibleRows, visibleColumns, getRowLabel, context } =
    params;
  const matrix = parseClipboardMatrix(rawText);
  const rowIds = visibleRows.map((r) => r.id);
  const colIds = visibleColumns.map((c) => c.colId);
  const startRow = rowIds.indexOf(anchor.rowId);
  const startCol = colIds.indexOf(anchor.colId);

  if (matrix.length === 0 || startRow < 0 || startCol < 0) {
    return {
      anchor,
      sourceRowCount: matrix.length,
      sourceColCount: matrix[0]?.length ?? 0,
      destinationRangeLabel: 'Unavailable destination',
      columnUnits: [],
      cells: [],
      validCount: 0,
      overwriteCount: 0,
      noopCount: 0,
      invalidCount: 0,
      readOnlyCount: 0,
      outOfBoundsColCount: 0,
      extraRowsNeeded: 0,
      affectedRowCount: 0,
      warningCount: 0,
      warnings: [],
      hasIssues: true,
      canCommitCleanly: false,
      canPartialCommit: false,
      requiresConfirmation: true,
      validTransaction: null,
      rawMatrix: matrix,
    };
  }

  const sourceRowCount = matrix.length;
  const sourceColCount = matrix[0]?.length ?? 0;
  const extraRowsNeeded = Math.max(0, startRow + sourceRowCount - visibleRows.length);

  const cells: Array<PasteCellEvaluation<TRow>> = [];
  const rowPatchMap = new Map<
    string,
    { patch: Partial<TRow>; previous: Partial<TRow> }
  >();
  const touchedColumnMap = new Map<
    string,
    { colId: string; label: string; unit: string | null }
  >();

  let validCount = 0;
  let overwriteCount = 0;
  let noopCount = 0;
  let invalidCount = 0;
  let readOnlyCount = 0;
  let outOfBoundsColCount = 0;
  let warningCount = 0;
  const uniqueWarnings = new Set<string>();

  let lastValidRowIdx = startRow;
  let lastValidColIdx = startCol;

  for (let dr = 0; dr < sourceRowCount; dr += 1) {
    const targetRowIdx = startRow + dr;
    const targetRow = visibleRows[targetRowIdx];

    for (let dc = 0; dc < sourceColCount; dc += 1) {
      const targetColIdx = startCol + dc;
      const targetCol = visibleColumns[targetColIdx];
      const rawValue = matrix[dr]?.[dc] ?? '';

      if (!targetRow) {
        cells.push({
          sourceRow: dr,
          sourceCol: dc,
          rowId: null,
          rowLabel: `Row +${targetRowIdx - visibleRows.length + 1} (beyond grid)`,
          colId: targetCol?.colId ?? null,
          colLabel: targetCol?.label ?? `Column +${targetColIdx - visibleColumns.length + 1}`,
          colUnit: targetCol?.unit ?? null,
          rawValue,
          status: 'out_of_bounds_row',
          displayOld: '—',
          displayNew: rawValue || '—',
          message:
            'Exceeds existing visible rows. Approve adding new rows or trim the pasted range.',
        });
        continue;
      }

      const rowLabel = getRowLabel(targetRow);

      if (!targetCol) {
        outOfBoundsColCount += 1;
        cells.push({
          sourceRow: dr,
          sourceCol: dc,
          rowId: targetRow.id,
          rowLabel,
          colId: null,
          colLabel: `Beyond visible columns (+${targetColIdx - visibleColumns.length + 1})`,
          colUnit: null,
          rawValue,
          status: 'out_of_bounds_col',
          displayOld: '—',
          displayNew: rawValue || '—',
          message:
            'Exceeds visible columns. Hidden columns are never written silently.',
        });
        continue;
      }

      lastValidRowIdx = Math.max(lastValidRowIdx, targetRowIdx);
      lastValidColIdx = Math.max(lastValidColIdx, targetColIdx);
      if (!touchedColumnMap.has(targetCol.colId)) {
        touchedColumnMap.set(targetCol.colId, {
          colId: targetCol.colId,
          label: targetCol.label,
          unit: targetCol.unit ?? null,
        });
      }

      const allowPaste = targetCol.allowPaste ?? targetCol.editable;
      if (!targetCol.editable || !allowPaste) {
        readOnlyCount += 1;
        cells.push({
          sourceRow: dr,
          sourceCol: dc,
          rowId: targetRow.id,
          rowLabel,
          colId: targetCol.colId,
          colLabel: targetCol.label,
          colUnit: targetCol.unit ?? null,
          rawValue,
          status: 'readonly',
          displayOld:
            (targetCol.getCopyValue ??
              targetCol.getEditValue ??
              targetCol.getDisplayValue)?.(targetRow, context) || '—',
          displayNew: rawValue || '—',
          message: `${targetCol.label} is read-only and cannot be overwritten by paste.`,
        });
        continue;
      }

      // Compute effective row state if an earlier column in the same paste already modified this row
      // (e.g. changing Analyte and Calibration in the same row).
      const priorAccum = rowPatchMap.get(targetRow.id);
      const effectiveRow = priorAccum
        ? ({ ...targetRow, ...priorAccum.patch } as TRow)
        : targetRow;

      const parsed = targetCol.parseAndValidate(rawValue, effectiveRow, context);
      if (!parsed.ok) {
        invalidCount += 1;
        cells.push({
          sourceRow: dr,
          sourceCol: dc,
          rowId: targetRow.id,
          rowLabel,
          colId: targetCol.colId,
          colLabel: targetCol.label,
          colUnit: targetCol.unit ?? null,
          rawValue,
          status: 'invalid',
          displayOld:
            (targetCol.getCopyValue ??
              targetCol.getEditValue ??
              targetCol.getDisplayValue)?.(targetRow, context) || '—',
          displayNew: rawValue || '—',
          message: parsed.error,
        });
        continue;
      }

      if (parsed.isNoOp) {
        noopCount += 1;
        cells.push({
          sourceRow: dr,
          sourceCol: dc,
          rowId: targetRow.id,
          rowLabel,
          colId: targetCol.colId,
          colLabel: targetCol.label,
          colUnit: targetCol.unit ?? null,
          rawValue,
          status: 'noop',
          displayOld: parsed.displayOld,
          displayNew: parsed.displayNew,
          message: parsed.warning,
        });
        continue;
      }

      if (parsed.isOverwrite) {
        overwriteCount += 1;
      } else {
        validCount += 1;
      }

      if (parsed.warning) {
        warningCount += 1;
        uniqueWarnings.add(parsed.warning);
      }

      cells.push({
        sourceRow: dr,
        sourceCol: dc,
        rowId: targetRow.id,
        rowLabel,
        colId: targetCol.colId,
        colLabel: targetCol.label,
        colUnit: targetCol.unit ?? null,
        rawValue,
        status: parsed.isOverwrite ? 'overwrite' : 'valid',
        displayOld: parsed.displayOld,
        displayNew: parsed.displayNew,
        message: parsed.warning,
        patch: parsed.patch,
        previous: parsed.previous,
      });

      const existingEntry = rowPatchMap.get(targetRow.id);
      if (existingEntry) {
        // Preserve the original `previous` values for keys already recorded
        const mergedPrevious = { ...parsed.previous, ...existingEntry.previous };
        existingEntry.patch = { ...existingEntry.patch, ...parsed.patch };
        existingEntry.previous = mergedPrevious;
      } else {
        rowPatchMap.set(targetRow.id, {
          patch: { ...parsed.patch },
          previous: { ...parsed.previous },
        });
      }
    }
  }

  const entries: Array<GridRowPatch<TRow>> = Array.from(rowPatchMap.entries()).map(
    ([rowId, { patch, previous }]) => ({ rowId, patch, previous })
  );

  const totalActionable = validCount + overwriteCount;
  const hasIssues =
    invalidCount > 0 ||
    readOnlyCount > 0 ||
    outOfBoundsColCount > 0 ||
    extraRowsNeeded > 0;
  const canCommitCleanly = !hasIssues && totalActionable > 0;
  const canPartialCommit = hasIssues && totalActionable > 0;

  const firstRowLabel = getRowLabel(visibleRows[startRow]);
  const lastRowLabel = getRowLabel(visibleRows[lastValidRowIdx]);
  const firstColLabel = visibleColumns[startCol].label;
  const lastColLabel = visibleColumns[lastValidColIdx].label;

  const rowRange =
    startRow === lastValidRowIdx
      ? firstRowLabel
      : `${firstRowLabel} → ${lastRowLabel}`;
  const colRange =
    startCol === lastValidColIdx
      ? firstColLabel
      : `${firstColLabel} → ${lastColLabel}`;

  const selectionAfter: GridSelectionRange = {
    anchor,
    focus: {
      rowId: visibleRows[lastValidRowIdx].id,
      colId: visibleColumns[lastValidColIdx].colId,
    },
  };

  const validTransaction: GridTransaction<TRow> | null =
    entries.length > 0
      ? {
          id: nextTxId('paste'),
          label: `Paste ${sourceRowCount}×${sourceColCount} (${totalActionable} cell${totalActionable === 1 ? '' : 's'})`,
          timestamp: Date.now(),
          entries,
          selectionAfter,
        }
      : null;

  // Lightweight confirmation rule (§9):
  // - If clean (zero errors/read-only/OOB/extra-rows) AND zero overwrites of existing non-empty values
  //   (or a clean 1×1 single-cell paste): commit directly without interrupting workflow.
  // - If any issue exists OR a multi-cell paste overwrites existing recorded values: show compact preview modal.
  const isSingleCell = sourceRowCount === 1 && sourceColCount === 1;
  const requiresConfirmation =
    hasIssues || (!isSingleCell && overwriteCount > 0);

  return {
    anchor,
    sourceRowCount,
    sourceColCount,
    destinationRangeLabel: `${rowRange} · ${colRange}`,
    columnUnits: Array.from(touchedColumnMap.values()),
    cells,
    validCount,
    overwriteCount,
    noopCount,
    invalidCount,
    readOnlyCount,
    outOfBoundsColCount,
    extraRowsNeeded,
    affectedRowCount: entries.length,
    warningCount,
    warnings: Array.from(uniqueWarnings),
    hasIssues,
    canCommitCleanly,
    canPartialCommit,
    requiresConfirmation,
    validTransaction,
    rawMatrix: matrix,
  };
}

/**
 * Evaluates a validated Ctrl+D / Cmd+D fill-down transaction from the top row of
 * the current rectangular selection downward. Never copies non-fillable fields
 * (Sample IDs, calibrations, verification/quality statuses, provenance, or read-only cells).
 */
export function buildFillDownTransaction<
  TRow extends { id: string },
  TContext,
>(params: {
  selection: GridSelectionRange | null;
  visibleRows: readonly TRow[];
  visibleColumns: ReadonlyArray<GridColumnSpec<TRow, TContext>>;
  context?: TContext;
}): FillDownEvaluation<TRow> {
  const { selection, visibleRows, visibleColumns, context } = params;
  const rowIds = visibleRows.map((r) => r.id);
  const colIds = visibleColumns.map((c) => c.colId);
  const norm = normalizeSelection(selection, rowIds, colIds);

  if (!norm || norm.rowCount < 2) {
    return {
      ok: false,
      reason: 'Select at least 2 rows vertically to use Fill Down (Ctrl+D).',
      skippedColumns: [],
      errorCells: [],
      affectedCellCount: 0,
      transaction: null,
    };
  }

  const sourceRow = visibleRows[norm.minRow];
  const skippedColumns: Array<{ colId: string; label: string; reason: string }> =
    [];
  const errorCells: Array<{ rowId: string; colId: string; error: string }> = [];
  const rowPatchMap = new Map<
    string,
    { patch: Partial<TRow>; previous: Partial<TRow> }
  >();
  let affectedCellCount = 0;

  for (let c = norm.minCol; c <= norm.maxCol; c += 1) {
    const col = visibleColumns[c];
    if (!col.editable) {
      skippedColumns.push({
        colId: col.colId,
        label: col.label,
        reason: 'Read-only column',
      });
      continue;
    }
    if (col.allowFillDown === false) {
      skippedColumns.push({
        colId: col.colId,
        label: col.label,
        reason: 'Protected field (not auto-filled to preserve record integrity)',
      });
      continue;
    }

    const sourceValue = (col.getCopyValue ?? col.getEditValue ?? col.getDisplayValue)?.(sourceRow, context) ?? '';
    for (let r = norm.minRow + 1; r <= norm.maxRow; r += 1) {
      const targetRow = visibleRows[r];
      const priorAccum = rowPatchMap.get(targetRow.id);
      const effectiveRow = priorAccum
        ? ({ ...targetRow, ...priorAccum.patch } as TRow)
        : targetRow;
      const parsed = col.parseAndValidate(sourceValue, effectiveRow, context);
      if (!parsed.ok) {
        errorCells.push({
          rowId: targetRow.id,
          colId: col.colId,
          error: parsed.error,
        });
        continue;
      }
      if (parsed.isNoOp) continue;
      affectedCellCount += 1;

      const existing = rowPatchMap.get(targetRow.id);
      if (existing) {
        existing.previous = { ...parsed.previous, ...existing.previous };
        existing.patch = { ...existing.patch, ...parsed.patch };
      } else {
        rowPatchMap.set(targetRow.id, {
          patch: { ...parsed.patch },
          previous: { ...parsed.previous },
        });
      }
    }
  }

  if (errorCells.length > 0) {
    return {
      ok: false,
      reason: `Fill Down blocked: ${errorCells[0].error}`,
      skippedColumns,
      errorCells,
      affectedCellCount: 0,
      transaction: null,
    };
  }

  const entries: Array<GridRowPatch<TRow>> = Array.from(rowPatchMap.entries()).map(
    ([rowId, { patch, previous }]) => ({ rowId, patch, previous })
  );

  if (entries.length === 0) {
    const reason =
      skippedColumns.length > 0 && skippedColumns.length === norm.colCount
        ? `Fill Down is disabled for ${skippedColumns.map((s) => s.label).join(', ')} to protect record integrity.`
        : 'All destination cells already match the top cell.';
    return {
      ok: false,
      reason,
      skippedColumns,
      errorCells: [],
      affectedCellCount: 0,
      transaction: null,
    };
  }

  return {
    ok: true,
    skippedColumns,
    errorCells: [],
    affectedCellCount,
    transaction: {
      id: nextTxId('filldown'),
      label: `Fill Down (${affectedCellCount} cell${affectedCellCount === 1 ? '' : 's'})`,
      timestamp: Date.now(),
      entries,
      selectionAfter: selection,
    },
  };
}

/**
 * Creates an atomic single-cell transaction (e.g., inline edit via Enter / blur).
 */
export function buildSingleCellTransaction<TRow>(params: {
  rowId: string;
  colLabel: string;
  patch: Partial<TRow>;
  previous: Partial<TRow>;
  selectionAfter?: GridSelectionRange | null;
}): GridTransaction<TRow> {
  return {
    id: nextTxId('edit'),
    label: `Edit ${params.colLabel}`,
    timestamp: Date.now(),
    entries: [
      {
        rowId: params.rowId,
        patch: params.patch,
        previous: params.previous,
      },
    ],
    selectionAfter: params.selectionAfter ?? null,
  };
}

/**
 * Pushes a validated transaction onto the bounded undo history and clears redo stack.
 */
export function pushHistoryTransaction<TRow>(
  history: GridHistoryState<TRow>,
  tx: GridTransaction<TRow>
): GridHistoryState<TRow> {
  const nextPast = [...history.past, tx];
  const trimmed =
    nextPast.length > history.maxEntries
      ? nextPast.slice(nextPast.length - history.maxEntries)
      : nextPast;
  return {
    ...history,
    past: trimmed,
    future: [],
  };
}

function shallowFieldsMatch<TRow>(
  row: TRow,
  expected: Partial<TRow>
): boolean {
  for (const key of Object.keys(expected) as Array<keyof TRow>) {
    if (!Object.is(row[key], expected[key])) {
      return false;
    }
  }
  return true;
}

/**
 * Pops the top undo transaction if and only if every affected row still exists
 * and its current values still match the recorded transaction output (preventing
 * undo from silently clobbering newer unrelated changes).
 */
export function popUndoTransaction<TRow extends { id: string }>(
  history: GridHistoryState<TRow>,
  allCurrentRows: readonly TRow[]
):
  | {
      ok: true;
      nextHistory: GridHistoryState<TRow>;
      transaction: GridTransaction<TRow>;
      patches: Array<{ rowId: string; patch: Partial<TRow> }>;
    }
  | {
      ok: false;
      reason: 'empty' | 'stale';
      nextHistory: GridHistoryState<TRow>;
    } {
  if (history.past.length === 0) {
    return { ok: false, reason: 'empty', nextHistory: history };
  }
  const tx = history.past[history.past.length - 1];
  const rowMap = new Map(allCurrentRows.map((r) => [r.id, r]));

  for (const entry of tx.entries) {
    const current = rowMap.get(entry.rowId);
    if (!current || !shallowFieldsMatch(current, entry.patch)) {
      // Stale history: invalidate incompatible history so newer unrelated changes are never overwritten
      return {
        ok: false,
        reason: 'stale',
        nextHistory: createEmptyHistory<TRow>(history.maxEntries),
      };
    }
  }

  return {
    ok: true,
    nextHistory: {
      ...history,
      past: history.past.slice(0, -1),
      future: [tx, ...history.future].slice(0, history.maxEntries),
    },
    transaction: tx,
    patches: tx.entries.map((e) => ({ rowId: e.rowId, patch: e.previous })),
  };
}

/**
 * Reapplies the top redo transaction if and only if every affected row still exists
 * and matches the pre-transaction state.
 */
export function popRedoTransaction<TRow extends { id: string }>(
  history: GridHistoryState<TRow>,
  allCurrentRows: readonly TRow[]
):
  | {
      ok: true;
      nextHistory: GridHistoryState<TRow>;
      transaction: GridTransaction<TRow>;
      patches: Array<{ rowId: string; patch: Partial<TRow> }>;
    }
  | {
      ok: false;
      reason: 'empty' | 'stale';
      nextHistory: GridHistoryState<TRow>;
    } {
  if (history.future.length === 0) {
    return { ok: false, reason: 'empty', nextHistory: history };
  }
  const tx = history.future[0];
  const rowMap = new Map(allCurrentRows.map((r) => [r.id, r]));

  for (const entry of tx.entries) {
    const current = rowMap.get(entry.rowId);
    if (!current || !shallowFieldsMatch(current, entry.previous)) {
      return {
        ok: false,
        reason: 'stale',
        nextHistory: { ...history, future: [] },
      };
    }
  }

  return {
    ok: true,
    nextHistory: {
      ...history,
      past: [...history.past, tx].slice(-history.maxEntries),
      future: history.future.slice(1),
    },
    transaction: tx,
    patches: tx.entries.map((e) => ({ rowId: e.rowId, patch: e.patch })),
  };
}

/**
 * Parses and validates a spreadsheet numeric cell token while preserving explicit 0,
 * rejecting NaN/Infinity/non-numeric strings, and enforcing optional min/max bounds.
 */
export function parseSpreadsheetNumericToken(
  rawText: string,
  options: {
    label: string;
    min?: number;
    max?: number;
    unit?: string;
    allowNull?: boolean;
  }
):
  | { ok: true; value: number | null; warning?: string }
  | { ok: false; error: string; rawValue: string } {
  const trimmed = rawText.trim();
  if (trimmed === '' || trimmed === '—' || trimmed.toLowerCase() === 'null') {
    if (options.allowNull === false) {
      return {
        ok: false,
        error: `${options.label} requires a finite number.`,
        rawValue: rawText,
      };
    }
    return { ok: true, value: null };
  }

  // Strip optional trailing unit if user pasted e.g. "2.5 wt%"
  let cleaned = trimmed.replace(/,/g, '');
  if (options.unit && cleaned.toLowerCase().endsWith(options.unit.toLowerCase())) {
    cleaned = cleaned.slice(0, cleaned.length - options.unit.length).trim();
  }

  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) {
    return {
      ok: false,
      error: `${options.label}: "${trimmed}" is not a valid numeric value.`,
      rawValue: rawText,
    };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return {
      ok: false,
      error: `${options.label}: value must be finite.`,
      rawValue: rawText,
    };
  }

  if (options.min !== undefined && num < options.min) {
    return {
      ok: false,
      error: `${options.label} must be ≥ ${options.min}${options.unit ? ` ${options.unit}` : ''}.`,
      rawValue: rawText,
    };
  }

  if (options.max !== undefined && num > options.max) {
    return {
      ok: false,
      error: `${options.label} must be ≤ ${options.max}${options.unit ? ` ${options.unit}` : ''}.`,
      rawValue: rawText,
    };
  }

  return { ok: true, value: num };
}

