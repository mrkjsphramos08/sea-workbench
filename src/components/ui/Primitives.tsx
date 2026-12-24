'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import {
  AnalysisStalenessStatus,
  DataProvenance,
  ExperimentStatus,
  MeasurementQualityStatus,
  ResearchMatrixGranularity,
  UncertaintyRecordTargetKind,
  VerificationStatus,
} from '../../domain/models/types';
import { parseOptionalNumber } from '../../domain/calculations/seaMath';

export function Panel({
  children,
  className = '',
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section
      className={`bg-white border border-[#E2E8F0] rounded-[6px] ${className}`}
    >
      {title ? (
        <>
          <PanelHeader title={title} subtitle={subtitle} actions={actions} />
          <div className="p-4">{children}</div>
        </>
      ) : (
        children
      )}
    </section>
  );
}

export function PanelHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-[#E2E8F0]">
      <div className="min-w-0 flex items-baseline gap-2">
        <h2 className="text-[12.5px] font-semibold text-[#0F172A] leading-tight">
          {title}
        </h2>
        {subtitle && (
          <span
            className="hidden sm:inline text-[11.5px] text-[#64748B] truncate max-w-md"
            title={subtitle}
          >
            {subtitle}
          </span>
        )}
      </div>
      {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
    </div>
  );
}

export function WorkspaceHeader({
  title,
  description,
  metadata,
  actions,
}: {
  title: string;
  description?: string;
  metadata?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="pb-2 mb-2.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
        <h1
          className="text-[16px] font-semibold tracking-[-0.015em] text-[#0F172A] leading-tight"
          title={description}
        >
          {title}
        </h1>
        {metadata && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-[#64748B]">
            {metadata}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  unit,
  required,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  unit?: string;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="flex items-baseline justify-between gap-2 text-[11px] uppercase tracking-[0.05em] font-medium text-[#475569] mb-1"
    >
      <span>
        {children}
        {required && <span className="text-[#B91C1C] ml-0.5">*</span>}
      </span>
      {unit && (
        <span className="font-mono normal-case tracking-normal text-[11px] text-[#64748B]">
          {unit}
        </span>
      )}
    </label>
  );
}

export const inputBaseClass =
  'w-full min-w-0 h-8 px-2.5 text-[13px] leading-normal text-[#0F172A] bg-white border border-[#CBD5E1] rounded-[6px] hover:border-[#94A3B8] focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none transition-colors placeholder:text-[#64748B] disabled:opacity-60 disabled:bg-[#F8FAFC] disabled:cursor-not-allowed';

export const compactCellInputClass =
  'w-full min-w-0 h-7 px-2 text-[12px] leading-normal text-[#0F172A] bg-white border border-[#CBD5E1] hover:border-[#94A3B8] focus:bg-white focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#2563EB]/30 focus:outline-none rounded-[4px] transition-colors placeholder:text-[#64748B] disabled:opacity-60 disabled:bg-[#F8FAFC]';

export const tableHeaderBandClass =
  'bg-[#F1F5F9] text-[11px] font-semibold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]';

export const tableRowDenseClass =
  'min-h-[32px] h-[34px] border-t border-[#E2E8F0]';

export function FormulaInspect({
  equation,
  inputs,
  exactValue,
  unit,
  label,
  unavailableReason,
  align = 'right',
  className = '',
  testId,
  children,
}: {
  equation: string;
  inputs?: ReadonlyArray<string>;
  exactValue?: number | string | null;
  unit?: string;
  label?: string;
  unavailableReason?: string;
  align?: 'left' | 'right';
  className?: string;
  testId?: string;
  children: React.ReactNode;
}) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placeAbove: boolean } | null>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const popWidth = 300;
    const popHeightEst = 148;
    const margin = 12;
    const placeAbove = window.innerHeight - rect.bottom < popHeightEst && rect.top > popHeightEst;
    const rawLeft = align === 'right' ? rect.right - popWidth : rect.left;
    const left = Math.max(margin, Math.min(rawLeft, window.innerWidth - popWidth - margin));
    const top = placeAbove ? Math.max(margin, rect.top - 6) : Math.min(window.innerHeight - margin, rect.bottom + 6);
    setCoords({ top, left, placeAbove });
  }, [align]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition]);

  const hasExact =
    exactValue !== null &&
    exactValue !== undefined &&
    (typeof exactValue === 'number' ? Number.isFinite(exactValue) : exactValue.trim() !== '');
  const filteredInputs = (inputs ?? []).filter((item) => item && item.trim().length > 0);

  return (
    <span
      ref={triggerRef}
      tabIndex={0}
      data-testid={testId}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => {
        setOpen(true);
        updatePosition();
      }}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => {
        setOpen(true);
        updatePosition();
      }}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
      className={`group/fx inline-flex items-center gap-1 max-w-full rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 ${className}`}
    >
      {children}
      <span
        aria-hidden="true"
        className="text-[9.5px] leading-none font-mono italic text-[#94A3B8] opacity-55 group-hover/fx:opacity-100 group-hover/fx:text-[#1D4ED8] group-focus-within/fx:opacity-100 group-focus-within/fx:text-[#1D4ED8] transition-opacity select-none shrink-0"
      >
        fx
      </span>
      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            data-testid="formula-inspect-popover"
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              transform: coords.placeAbove ? 'translateY(-100%)' : 'none',
              width: 300,
              zIndex: 9999,
            }}
            className="pointer-events-none rounded-[6px] border border-[#E2E8F0] bg-white p-2.5 text-left text-[11px] leading-snug text-[#0F172A] shadow-md"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#E2E8F0]">
              <span className="font-semibold text-[#0F172A] truncate">
                {label || 'Formula Inspection'}
              </span>
              <span className="font-mono italic text-[10px] text-[#1D4ED8] shrink-0">
                fx
              </span>
            </div>
            <div className="font-mono text-[10.5px] text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] px-2 py-1 break-words">
              {equation}
            </div>
            {filteredInputs.length > 0 && (
              <div className="mt-1.5 space-y-0.5 text-[10.5px] text-[#475569]">
                <div className="text-[9.5px] uppercase tracking-wider font-semibold text-[#64748B]">
                  Inputs / Basis
                </div>
                {filteredInputs.slice(0, 6).map((inp, idx) => (
                  <div key={idx} className="font-mono break-words">
                    {inp}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-1.5 pt-1.5 border-t border-[#E2E8F0] flex items-baseline justify-between gap-2">
              <span className="text-[9.5px] uppercase tracking-wider font-semibold text-[#64748B] shrink-0">
                {hasExact ? 'Exact IEEE-754' : 'Status'}
              </span>
              {hasExact ? (
                <span className="font-mono tabular-nums text-[10.5px] font-medium text-[#1D4ED8] text-right break-all">
                  {String(exactValue)}
                  {unit ? ` ${unit}` : ''}
                </span>
              ) : (
                <span className="text-[10.5px] text-[#B91C1C] text-right break-words">
                  {unavailableReason || 'Unavailable'}
                </span>
              )}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}

export function CalculatedCellPrimitive({
  display,
  exactValue,
  unit,
  equation,
  inputs,
  label,
  unavailableReason,
  align = 'right',
  className = '',
  testId,
}: {
  display: React.ReactNode;
  exactValue?: number | string | null;
  unit?: string;
  equation: string;
  inputs?: ReadonlyArray<string>;
  label?: string;
  unavailableReason?: string;
  align?: 'left' | 'right';
  className?: string;
  testId?: string;
}) {
  const isUnavailable = exactValue === null || exactValue === undefined;
  return (
    <FormulaInspect
      equation={equation}
      inputs={inputs}
      exactValue={exactValue}
      unit={unit}
      label={label}
      unavailableReason={unavailableReason}
      align={align}
      testId={testId}
      className={`px-1.5 py-0.5 rounded-[3px] bg-[#F8FAFC] border border-transparent hover:border-[#E2E8F0] font-mono tabular-nums ${
        isUnavailable ? 'text-[#64748B]' : 'text-[#0F172A] font-medium'
      } ${align === 'right' ? 'justify-end text-right' : 'justify-start text-left'} ${className}`}
    >
      <span>{display}</span>
    </FormulaInspect>
  );
}

export function NumericInput({
  id,
  value,
  onChange,
  unit,
  placeholder = '—',
  step = 'any',
  min,
  max,
  ariaLabel,
  compact = false,
  disabled = false,
}: {
  id?: string;
  value: number | null;
  onChange: (next: number | null) => void;
  unit?: string;
  placeholder?: string;
  step?: string | number;
  min?: number;
  max?: number;
  ariaLabel?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayedValue =
    draft !== null ? draft : value === null ? '' : String(value);

  const handleFocus = () => {
    setDraft(value === null ? '' : String(value));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);
    if (raw.trim() === '') {
      onChange(null);
      return;
    }
    const parsed = parseOptionalNumber(raw);
    if (parsed !== null) {
      if (min !== undefined && parsed < min) return;
      if (max !== undefined && parsed > max) return;
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    const currentDraft = draft ?? '';
    const parsed = parseOptionalNumber(currentDraft);
    if (parsed === null) {
      if (value !== null) onChange(null);
    } else {
      const bounded =
        min !== undefined && parsed < min
          ? min
          : max !== undefined && parsed > max
            ? max
            : parsed;
      if (bounded !== value) onChange(bounded);
    }
    setDraft(null);
  };

  if (compact) {
    return (
      <input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={displayedValue}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        className={`${compactCellInputClass} font-mono tabular-nums text-right`}
      />
    );
  }

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={displayedValue}
        disabled={disabled}
        step={step}
        placeholder={placeholder}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        className={`${inputBaseClass} font-mono tabular-nums text-right ${
          unit ? 'pr-16' : ''
        }`}
      />
      {unit && (
        <span className="pointer-events-none absolute right-2.5 font-mono text-[11px] text-[#6B7280] select-none">
          {unit}
        </span>
      )}
    </div>
  );
}

export const PROVENANCE_LABELS: Record<DataProvenance, string> = {
  user_entered: 'User Entered',
  literature_reference: 'Literature Ref',
  manufacturer_spec: 'Manufacturer Spec',
  measured_experimental: 'Measured Exp.',
  theoretical_estimate: 'Theoretical Est.',
  derived_calculated: 'Derived Calc.',
  synthetic_demo: 'Synthetic Demo',
  unavailable: 'Unavailable',
};

export const QUALITY_STATUS_LABELS: Record<
  MeasurementQualityStatus | 'missing',
  string
> = {
  valid: 'Valid',
  flagged: 'Flagged',
  excluded_by_user: 'Excluded',
  pending: 'Pending',
  missing: 'Missing',
};

export const STALENESS_LABELS: Record<AnalysisStalenessStatus, string> = {
  saved_current: 'Up to Date',
  requires_regeneration: 'Needs Refresh',
  source_unavailable: 'Source Unavailable',
};

export const TARGET_KIND_LABELS: Record<UncertaintyRecordTargetKind, string> = {
  survey_measurement: 'Survey Measurement',
  analytical_measurement: 'Analytical Measurement',
  batch_parameter: 'Batch Parameter',
  material_property: 'Material Property',
  general_quantity: 'General Quantity',
};

export const MATRIX_GRANULARITY_LABELS: Record<
  ResearchMatrixGranularity,
  string
> = {
  survey_dataset: 'Survey Dataset',
  analytical_session: 'Analytical Session',
  experiment: 'Experiment',
};

export function formatQualityStatus(status?: string | null): string {
  if (!status) return 'Pending';
  if (status in QUALITY_STATUS_LABELS) {
    return QUALITY_STATUS_LABELS[status as MeasurementQualityStatus | 'missing'];
  }
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatProvenanceLabel(provenance?: string | null): string {
  if (!provenance) return 'Unavailable';
  if (provenance in PROVENANCE_LABELS) {
    return PROVENANCE_LABELS[provenance as DataProvenance];
  }
  return provenance
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function handleTabListKeyDown<T extends string>(
  e: React.KeyboardEvent,
  tabs: ReadonlyArray<{ id: T }>,
  activeId: T,
  onSelect: (id: T) => void
): void;
export function handleTabListKeyDown<T extends string>(
  e: React.KeyboardEvent,
  tabIds: ReadonlyArray<T>,
  currentIdx: number,
  onSelect: (id: T) => void
): void;
export function handleTabListKeyDown<T extends string>(
  e: React.KeyboardEvent,
  tabsOrIds: ReadonlyArray<{ id: T }> | ReadonlyArray<T>,
  activeIdOrIdx: T | number,
  onSelect: (id: T) => void
) {
  if (tabsOrIds.length === 0) return;
  const ids: T[] = tabsOrIds.map((item) =>
    typeof item === 'string' ? item : item.id
  );
  const currentIdx =
    typeof activeIdOrIdx === 'number'
      ? activeIdOrIdx
      : ids.indexOf(activeIdOrIdx);
  let nextIdx: number | null = null;

  if (e.key === 'ArrowRight') {
    nextIdx = currentIdx >= 0 ? (currentIdx + 1) % ids.length : 0;
  } else if (e.key === 'ArrowLeft') {
    nextIdx =
      currentIdx >= 0
        ? (currentIdx - 1 + ids.length) % ids.length
        : ids.length - 1;
  } else if (e.key === 'Home') {
    nextIdx = 0;
  } else if (e.key === 'End') {
    nextIdx = ids.length - 1;
  } else {
    return;
  }

  e.preventDefault();
  const nextId = ids[nextIdx];
  if (!nextId) return;
  onSelect(nextId);

  const currentEl = e.currentTarget as HTMLElement;
  const tablist =
    currentEl.getAttribute('role') === 'tablist'
      ? currentEl
      : currentEl.closest('[role="tablist"]');
  if (tablist) {
    const tabButtons = tablist.querySelectorAll<HTMLElement>('[role="tab"]');
    const targetBtn = tabButtons[nextIdx];
    if (targetBtn) {
      targetBtn.focus();
      targetBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
}

export function ProvenanceIndicator({
  provenance,
}: {
  provenance: DataProvenance;
}) {
  const tone =
    provenance === 'synthetic_demo'
      ? 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]'
      : provenance === 'unavailable'
        ? 'text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]'
        : provenance === 'measured_experimental'
          ? 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]'
          : provenance === 'derived_calculated'
            ? 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]'
            : 'text-[#475569] bg-[#F8FAFC] border-[#E2E8F0]';

  return (
    <span
      className={`inline-block px-1.5 py-0.5 text-[11px] font-medium leading-none border rounded-[4px] whitespace-nowrap ${tone}`}
    >
      {PROVENANCE_LABELS[provenance]}
    </span>
  );
}

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  unverified: 'Unverified',
  synthetic_fixture: 'Synthetic Fixture',
  internal_check: 'Internal Check',
  literature_verified: 'Literature Verified',
};

export function VerificationIndicator({
  status,
}: {
  status: VerificationStatus;
}) {
  const tone =
    status === 'literature_verified'
      ? 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]'
      : status === 'synthetic_fixture' || status === 'unverified'
        ? 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]'
        : 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]';

  return (
    <span
      className={`inline-block px-1.5 py-0.5 text-[11px] font-medium leading-none border rounded-[4px] whitespace-nowrap ${tone}`}
    >
      {VERIFICATION_LABELS[status]}
    </span>
  );
}

export function StatusText({
  status,
  label,
  tone,
}: {
  status?: ExperimentStatus;
  label?: string;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}) {
  const text = label ?? status ?? '';
  const color = tone
    ? tone === 'success'
      ? 'text-[#047857]'
      : tone === 'info'
        ? 'text-[#1D4ED8]'
        : tone === 'warning'
          ? 'text-[#B45309]'
          : tone === 'danger'
            ? 'text-[#B91C1C]'
            : 'text-[#475569]'
    : text === 'Completed'
      ? 'text-[#047857]'
      : text === 'In Progress' || text === 'Analysis in Progress'
        ? 'text-[#1D4ED8]'
        : text === 'Planned' ||
            text === 'Measurements Pending' ||
            text === 'Under Review'
          ? 'text-[#B45309]'
          : text === 'Archived'
            ? 'text-[#64748B]'
            : 'text-[#475569]';

  return (
    <span className={`text-[12px] font-medium whitespace-nowrap ${color}`}>
      {text}
    </span>
  );
}

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'secondary',
  size = 'md',
  disabled = false,
  className = '',
  ariaLabel,
  title,
}: {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  title?: string;
}) {
  const variantClasses = {
    primary:
      'bg-[#1D4ED8] text-white border border-[#1D4ED8] hover:bg-[#1E40AF] hover:border-[#1E40AF] focus-visible:ring-2 focus-visible:ring-[#2563EB]/30',
    secondary:
      'bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F8FAFC] hover:border-[#94A3B8] focus-visible:ring-2 focus-visible:ring-[#2563EB]/30',
    danger:
      'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2] focus-visible:ring-2 focus-visible:ring-[#B91C1C]/25',
    ghost:
      'bg-transparent text-[#475569] border border-transparent hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#2563EB]/30',
  }[variant];

  const sizeClasses =
    size === 'sm'
      ? 'h-7 px-2.5 text-[12px] gap-1.5'
      : 'h-8 px-3 text-[12.5px] gap-1.5';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
      className={`inline-flex items-center justify-center font-medium rounded-[6px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variantClasses} ${sizeClasses} ${className}`}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="px-6 py-10 text-center bg-white border border-[#E5E7EB] rounded-[8px]">
      <h3 className="text-[14px] font-semibold text-[#111827]">{title}</h3>
      <p className="text-[13px] text-[#6B7280] mt-1 max-w-md mx-auto">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  const headingId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const firstFocusable = panel.querySelector<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (firstFocusable) {
        firstFocusable.focus();
      } else {
        panel.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocusRef.current && previousFocusRef.current.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} bg-white border border-[#E5E7EB] rounded-[8px] max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E5E7EB]">
          <div className="min-w-0">
            <h2
              id={headingId}
              className="text-[15px] font-semibold text-[#111827]"
            >
              {title}
            </h2>
            {description && (
              <p className="text-[12.5px] text-[#6B7280] mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-[#6B7280] hover:text-[#111827] rounded-[6px] hover:bg-[#F3F4F6] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <p className="text-[13px] text-[#4B5563] leading-relaxed">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={variant} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Badge({
  children,
  variant = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  variant?:
    | 'neutral'
    | 'info'
    | 'success'
    | 'valid'
    | 'warning'
    | 'demo'
    | 'danger'
    | 'error';
  className?: string;
}) {
  const tone = {
    neutral: 'text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]',
    info: 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]',
    success: 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]',
    valid: 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]',
    warning: 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]',
    demo: 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]',
    danger: 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]',
    error: 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]',
  }[variant];

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium leading-none border rounded-[4px] whitespace-nowrap ${tone} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-white border border-[#E2E8F0] rounded-[6px] ${className}`}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E2E8F0]">
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold text-[#0F172A] leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[12px] text-[#64748B] mt-0.5 leading-snug">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`p-4 ${className}`}>{children}</div>;
}

export function Label({
  children,
  htmlFor,
  className = '',
}: {
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`block text-[11px] uppercase tracking-[0.05em] font-medium text-[#475569] mb-1 ${className}`}
    >
      {children}
    </label>
  );
}

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputBaseClass} ${className}`} />;
}

export function Select({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={`${inputBaseClass} ${className}`}>
      {children}
    </select>
  );
}

export function NoticeBanner({
  title,
  children,
  variant = 'info',
  className = '',
}: {
  title?: string;
  children: React.ReactNode;
  variant?: 'info' | 'warning' | 'danger' | 'error' | 'success' | 'valid';
  className?: string;
}) {
  const tone = {
    info: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
    warning: 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]',
    danger: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
    error: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
    success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]',
    valid: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]',
  }[variant];

  return (
    <div
      className={`px-3.5 py-2.5 border rounded-[6px] text-[12px] leading-relaxed ${tone} ${className}`}
    >
      {title && <div className="font-semibold mb-0.5">{title}</div>}
      <div>{children}</div>
    </div>
  );
}

