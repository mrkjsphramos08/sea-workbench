'use client';

import React, { useEffect, useRef } from 'react';
import { GridCellCoord } from '../../domain/spreadsheet/spreadsheetEngine';

export interface SpreadsheetCellProps {
  rowId: string;
  colId: string;
  ariaLabel: string;
  isActive: boolean;
  isSelected: boolean;
  isEditing: boolean;
  isReadOnly?: boolean;
  align?: 'left' | 'right';
  mono?: boolean;
  stickyLeftClass?: string;
  className?: string;
  editDraft?: string;
  editError?: string | null;
  editInputMode?: 'text' | 'decimal';
  editPlaceholder?: string;
  onEditDraftChange?: (val: string) => void;
  onCommitEdit?: () => void;
  onMouseDown: (coord: GridCellCoord, e: React.MouseEvent) => void;
  onMouseEnter: (coord: GridCellCoord) => void;
  onDoubleClick?: (coord: GridCellCoord) => void;
  children: React.ReactNode;
}

/**
 * Shared accessible spreadsheet table cell supporting distinct Navigation Mode
 * (cobalt active ring, subtle range highlight, roving tabindex) and Edit Mode
 * (native text/numeric input preserving caret movement and Escape cancellation).
 */
export function SpreadsheetCell({
  rowId,
  colId,
  ariaLabel,
  isActive,
  isSelected,
  isEditing,
  isReadOnly = false,
  align = 'left',
  mono = false,
  stickyLeftClass = '',
  className = '',
  editDraft = '',
  editError = null,
  editInputMode = 'text',
  editPlaceholder = '',
  onEditDraftChange,
  onCommitEdit,
  onMouseDown,
  onMouseEnter,
  onDoubleClick,
  children,
}: SpreadsheetCellProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      // Place caret at end so typing a printable character appends naturally
      const len = inputRef.current.value.length;
      inputRef.current.setSelectionRange(len, len);
    }
  }, [isEditing]);

  const coord: GridCellCoord = { rowId, colId };

  const stateBg = editError && isEditing
    ? 'bg-[#FEF2F2]'
    : isSelected
      ? 'bg-[#EFF6FF]'
      : '';

  const activeRing = isActive
    ? editError && isEditing
      ? 'ring-2 ring-inset ring-[#DC2626] z-10'
      : 'ring-2 ring-inset ring-[#0F52BA] z-10'
    : '';

  return (
    <td
      data-grid-row={rowId}
      data-grid-col={colId}
      data-grid-active={isActive ? 'true' : undefined}
      data-grid-selected={isSelected ? 'true' : undefined}
      data-grid-editing={isEditing ? 'true' : undefined}
      data-grid-readonly={isReadOnly ? 'true' : undefined}
      tabIndex={isEditing ? -1 : !isReadOnly || isActive ? 0 : -1}
      aria-label={ariaLabel}
      aria-readonly={isReadOnly ? true : undefined}
      aria-selected={isSelected ? true : undefined}
      aria-invalid={editError && isEditing ? true : undefined}
      onMouseDown={(e) => {
        const target = e.target as HTMLElement | null;
        const isInteractiveChild = Boolean(
          target &&
            (target.closest('button') ||
              target.closest('a') ||
              target.closest('[data-grid-embedded="true"]') ||
              target.tagName === 'SELECT' ||
              target.tagName === 'INPUT')
        );
        if (!isInteractiveChild && !isEditing) {
          e.preventDefault();
          e.currentTarget.focus({ preventScroll: true });
        }
        onMouseDown(coord, e);
      }}
      onClick={(e) => {
        const target = e.target as HTMLElement | null;
        const isInteractiveChild = Boolean(
          target &&
            (target.closest('button') ||
              target.closest('a') ||
              target.closest('[data-grid-embedded="true"]') ||
              target.tagName === 'SELECT' ||
              target.tagName === 'INPUT')
        );
        if (
          !isInteractiveChild &&
          !isEditing &&
          document.activeElement !== e.currentTarget
        ) {
          e.currentTarget.focus({ preventScroll: true });
        }
      }}
      onMouseEnter={() => onMouseEnter(coord)}
      onDoubleClick={() => {
        if (!isReadOnly && onDoubleClick) {
          onDoubleClick(coord);
        }
      }}
      className={`py-1 px-2 outline-none select-none align-middle scroll-ml-[160px] ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${mono ? 'font-mono tabular-nums' : ''} ${stickyLeftClass} ${stateBg} ${activeRing} ${className}`}
    >
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          inputMode={editInputMode}
          aria-label={`Edit ${ariaLabel}`}
          aria-invalid={editError ? true : undefined}
          value={editDraft}
          placeholder={editPlaceholder}
          onChange={(e) => onEditDraftChange?.(e.target.value)}
          onBlur={() => {
            onCommitEdit?.();
          }}
          className={`w-full min-w-0 h-7 px-1.5 text-[12px] leading-normal text-[#111827] bg-white border rounded-[3px] outline-none select-text scroll-ml-[160px] ${
            editError ? 'border-[#DC2626]' : 'border-[#0F52BA]'
          } ${mono ? 'font-mono tabular-nums' : ''} ${
            align === 'right' ? 'text-right' : 'text-left'
          }`}
        />
      ) : (
        children
      )}
    </td>
  );
}
