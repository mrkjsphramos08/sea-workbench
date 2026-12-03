'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardPaste, ShieldAlert } from 'lucide-react';
import { PastePreviewResult } from '../../domain/spreadsheet/spreadsheetEngine';
import { Button, Modal } from '../ui/Primitives';

export function PastePreviewModal<TRow>({
  preview,
  canAppendRows,
  onConfirm,
  onCancel,
}: {
  preview: PastePreviewResult<TRow> | null;
  canAppendRows: boolean;
  onConfirm: (mode: 'clean' | 'partial' | 'append_and_apply') => void;
  onCancel: () => void;
}) {
  if (!preview) return null;

  const issueCells = preview.cells.filter(
    (c) =>
      c.status === 'invalid' ||
      c.status === 'readonly' ||
      c.status === 'out_of_bounds_col' ||
      c.status === 'out_of_bounds_row'
  );
  const actionableCells = preview.cells.filter(
    (c) => c.status === 'valid' || c.status === 'overwrite'
  );
  // Prioritize displaying issues first, followed by overwrites and valid updates (capped at 30 rows)
  const displayCells = [
    ...issueCells,
    ...actionableCells.filter((c) => c.status === 'overwrite'),
    ...actionableCells.filter((c) => c.status === 'valid'),
  ].slice(0, 30);

  const totalBlocked =
    preview.invalidCount + preview.readOnlyCount + preview.outOfBoundsColCount;
  const totalActionable = preview.validCount + preview.overwriteCount;

  const onlyExtraRowsIssue =
    preview.extraRowsNeeded > 0 &&
    preview.invalidCount === 0 &&
    preview.readOnlyCount === 0 &&
    preview.outOfBoundsColCount === 0;

  return (
    <Modal
      open={Boolean(preview)}
      onClose={onCancel}
      title="Validate Clipboard Paste"
      description={`Destination: ${preview.destinationRangeLabel}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-3.5 text-[12px]">
        {/* Compact Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] font-mono text-[11.5px] text-[#374151]">
          <span>
            Range: <strong>{preview.sourceRowCount}×{preview.sourceColCount}</strong>
          </span>
          <span>
            Rows affected: <strong>{preview.affectedRowCount}</strong>
          </span>
          <span className="text-[#065F46]">
            Valid: <strong>{totalActionable}</strong>
          </span>
          {preview.overwriteCount > 0 && (
            <span className="text-[#92400E]">
              Overwrites: <strong>{preview.overwriteCount}</strong>
            </span>
          )}
          {totalBlocked > 0 && (
            <span className="text-[#991B1B]">
              Invalid / Blocked: <strong>{totalBlocked}</strong>
            </span>
          )}
          {preview.extraRowsNeeded > 0 && (
            <span className="text-[#92400E]">
              Extra rows needed: <strong>+{preview.extraRowsNeeded}</strong>
            </span>
          )}
        </div>

        {/* Established Column Units Reminder */}
        {preview.columnUnits.some((u) => u.unit) && (
          <div className="text-[11.5px] text-[#4B5563] flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#111827]">Destination units:</span>
            {preview.columnUnits
              .filter((u) => u.unit)
              .map((u) => (
                <span key={u.colId} className="font-mono">
                  {u.label}
                </span>
              ))}
          </div>
        )}

        {/* Explicit Issue Callout */}
        {preview.hasIssues && (
          <div
            role="alert"
            className="px-3 py-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div className="space-y-0.5">
              <div className="font-semibold">
                {onlyExtraRowsIssue
                  ? `Paste requires ${preview.extraRowsNeeded} additional row${preview.extraRowsNeeded === 1 ? '' : 's'} beyond the current table.`
                  : 'Validation issues detected — transaction not committed automatically.'}
              </div>
              <div className="text-[11.5px]">
                {onlyExtraRowsIssue
                  ? 'New rows are never created silently. Approve adding validated rows below or paste into existing rows only.'
                  : 'Invalid, read-only, or out-of-bounds cells are never silently coerced or discarded. Review below, cancel, or explicitly commit valid cells only.'}
              </div>
            </div>
          </div>
        )}

        {!preview.hasIssues && preview.overwriteCount > 0 && (
          <div className="px-3 py-2 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <span>
              This paste will replace <strong>{preview.overwriteCount}</strong> existing recorded value{preview.overwriteCount === 1 ? '' : 's'}. You can undo the entire paste with <span className="font-mono">Ctrl+Z</span>.
            </span>
          </div>
        )}

        {preview.warnings && preview.warnings.length > 0 && (
          <div className="px-3 py-2 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] space-y-1 text-[11.5px]">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              Unit &amp; Conversion Notice
            </div>
            <ul className="list-disc pl-5 space-y-0.5">
              {preview.warnings.slice(0, 4).map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Compact Cell-Level Preview Table */}
        <div className="border border-[#E5E7EB] rounded-[6px] overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left border-collapse text-[11.5px]">
            <thead className="sticky top-0 bg-[#F8F9FA] border-b border-[#E5E7EB] text-[#4B5563] text-[10.5px] font-semibold">
              <tr>
                <th className="py-1.5 px-2">Row</th>
                <th className="py-1.5 px-2">Column</th>
                <th className="py-1.5 px-2 text-right">Current</th>
                <th className="py-1.5 px-2 text-right">Pasted</th>
                <th className="py-1.5 px-2">Status / Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {displayCells.map((cell, idx) => {
                const isError =
                  cell.status === 'invalid' ||
                  cell.status === 'readonly' ||
                  cell.status === 'out_of_bounds_col' ||
                  cell.status === 'out_of_bounds_row';
                const statusLabel =
                  cell.status === 'valid'
                    ? 'Valid (New)'
                    : cell.status === 'overwrite'
                      ? 'Valid (Replace)'
                      : cell.status === 'readonly'
                        ? 'Blocked (Read-only)'
                        : cell.status === 'out_of_bounds_col'
                          ? 'Blocked (Beyond columns)'
                          : cell.status === 'out_of_bounds_row'
                            ? 'Needs new row'
                            : 'Invalid';
                return (
                  <tr
                    key={`${cell.sourceRow}-${cell.sourceCol}-${idx}`}
                    className={
                      isError
                        ? 'bg-[#FEF2F2]/70'
                        : cell.status === 'overwrite'
                          ? 'bg-[#FFFBEB]/60'
                          : ''
                    }
                  >
                    <td className="py-1.5 px-2 font-mono text-[#111827] whitespace-nowrap">
                      {cell.rowLabel}
                    </td>
                    <td className="py-1.5 px-2 text-[#374151] whitespace-nowrap">
                      {cell.colLabel}
                    </td>
                    <td className="py-1.5 px-2 font-mono tabular-nums text-right text-[#6B7280]">
                      {cell.displayOld}
                    </td>
                    <td className="py-1.5 px-2 font-mono tabular-nums text-right text-[#111827]">
                      {cell.displayNew}
                    </td>
                    <td className="py-1.5 px-2">
                      <span
                        className={`font-medium ${
                          isError
                            ? 'text-[#991B1B]'
                            : cell.status === 'overwrite'
                              ? 'text-[#92400E]'
                              : 'text-[#065F46]'
                        }`}
                      >
                        {statusLabel}
                      </span>
                      {cell.message && (
                        <span className="block text-[11px] text-[#4B5563]">
                          {cell.message}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {preview.cells.length > displayCells.length && (
            <div className="px-2.5 py-1.5 bg-[#F8F9FA] border-t border-[#E5E7EB] text-[11px] text-[#6B7280]">
              Showing {displayCells.length} of {preview.cells.length} cells in preview.
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          {onlyExtraRowsIssue && canAppendRows && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onConfirm('append_and_apply')}
            >
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Add {preview.extraRowsNeeded} Row{preview.extraRowsNeeded === 1 ? '' : 's'} &amp; Apply
            </Button>
          )}
          {preview.canCommitCleanly && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onConfirm('clean')}
            >
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Apply Paste ({totalActionable} cell{totalActionable === 1 ? '' : 's'})
            </Button>
          )}
          {preview.canPartialCommit && (
            <Button
              variant={onlyExtraRowsIssue && canAppendRows ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => onConfirm('partial')}
            >
              Commit {totalActionable} Valid Cell{totalActionable === 1 ? '' : 's'} Only
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

/**
 * Compact fallback modal used only when a user clicks the toolbar "Paste" button
 * in a browser environment that restricts programmatic `navigator.clipboard.readText()`.
 */
export function ManualPasteDialog({
  open,
  onSubmit,
  onClose,
}: {
  open: boolean;
  onSubmit: (rawText: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={() => {
        setText('');
        onClose();
      }}
      title="Paste Tab-Separated Cells"
      description="Press Ctrl+V / Cmd+V directly on a selected table cell, or paste spreadsheet cells below."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3">
        <textarea
          aria-label="Tab-separated clipboard cells"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste tab-separated rows copied from Excel or Google Sheets..."
          className="w-full p-2.5 text-[12px] font-mono bg-[#F8F9FA] border border-[#D1D5DB] rounded-[6px] focus:bg-white focus:border-[#0F52BA] outline-none"
        />
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setText('');
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!text.trim()}
            onClick={() => {
              const payload = text;
              setText('');
              onClose();
              onSubmit(payload);
            }}
          >
            <ClipboardPaste className="w-3.5 h-3.5" strokeWidth={1.75} />
            Validate &amp; Paste
          </Button>
        </div>
      </div>
    </Modal>
  );
}
