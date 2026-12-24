'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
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
      className={`bg-white border border-[#E5E7EB] rounded-[8px] ${className}`}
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
    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-[#E5E7EB]">
      <div className="min-w-0 flex items-baseline gap-2">
        <h2 className="text-[12.5px] font-semibold text-[#111827] leading-tight">
          {title}
        </h2>
        {subtitle && (
          <span
            className="hidden sm:inline text-[11.5px] text-[#6B7280] truncate max-w-md"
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
    <div className="pb-2 mb-2.5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
        <h1
          className="text-[16px] font-semibold tracking-[-0.015em] text-[#111827] leading-tight"
          title={description}
        >
          {title}
        </h1>
        {metadata && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-[#6B7280]">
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
      className="flex items-baseline justify-between gap-2 text-[11px] uppercase tracking-[0.05em] font-medium text-[#4B5563] mb-1"
    >
      <span>
        {children}
        {required && <span className="text-[#991B1B] ml-0.5">*</span>}
      </span>
      {unit && (
        <span className="font-mono normal-case tracking-normal text-[11px] text-[#6B7280]">
          {unit}
        </span>
      )}
    </label>
  );
}

export const inputBaseClass =
  'w-full min-w-0 h-8 px-2.5 text-[13px] leading-normal text-[#111827] bg-white border border-[#D1D5DB] rounded-[6px] hover:border-[#9CA3AF] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none transition-colors placeholder:text-[#6B7280] disabled:opacity-60 disabled:bg-[#F8FAFC] disabled:cursor-not-allowed';

export const compactCellInputClass =
  'w-full min-w-0 h-7 px-2 text-[12px] leading-normal text-[#111827] bg-white border border-[#D1D5DB] hover:border-[#9CA3AF] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none rounded-[4px] transition-colors placeholder:text-[#6B7280] disabled:opacity-60 disabled:bg-[#F8FAFC]';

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
      ? 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]'
      : provenance === 'unavailable'
        ? 'text-[#6B7280] bg-[#F3F4F6] border-[#E5E7EB]'
        : provenance === 'measured_experimental'
          ? 'text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]'
          : provenance === 'derived_calculated'
            ? 'text-[#0F52BA] bg-[#EFF6FF] border-[#BFDBFE]'
            : 'text-[#4B5563] bg-[#F8F9FA] border-[#E5E7EB]';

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
      ? 'text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]'
      : status === 'synthetic_fixture' || status === 'unverified'
        ? 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]'
        : 'text-[#0F52BA] bg-[#EFF6FF] border-[#BFDBFE]';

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
      ? 'text-[#065F46]'
      : tone === 'info'
        ? 'text-[#0F52BA]'
        : tone === 'warning'
          ? 'text-[#92400E]'
          : tone === 'danger'
            ? 'text-[#991B1B]'
            : 'text-[#4B5563]'
    : text === 'Completed'
      ? 'text-[#065F46]'
      : text === 'In Progress' || text === 'Analysis in Progress'
        ? 'text-[#0F52BA]'
        : text === 'Planned' ||
            text === 'Measurements Pending' ||
            text === 'Under Review'
          ? 'text-[#92400E]'
          : text === 'Archived'
            ? 'text-[#6B7280]'
            : 'text-[#4B5563]';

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
      'bg-[#111827] text-white border border-[#111827] hover:bg-[#1F2937] hover:border-[#1F2937]',
    secondary:
      'bg-white text-[#111827] border border-[#E5E7EB] hover:bg-[#F8F9FA] hover:border-[#D1D5DB]',
    danger:
      'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] hover:bg-[#FEE2E2]',
    ghost:
      'bg-transparent text-[#4B5563] border border-transparent hover:bg-[#F3F4F6] hover:text-[#111827]',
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
    neutral: 'text-[#4B5563] bg-[#F3F4F6] border-[#E5E7EB]',
    info: 'text-[#0F52BA] bg-[#EFF6FF] border-[#BFDBFE]',
    success: 'text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]',
    valid: 'text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]',
    warning: 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]',
    demo: 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]',
    danger: 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]',
    error: 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]',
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
      className={`bg-white border border-[#E5E7EB] rounded-[8px] ${className}`}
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
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#E5E7EB]">
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold text-[#111827] leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[12px] text-[#6B7280] mt-0.5 leading-snug">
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
      className={`block text-[11px] uppercase tracking-[0.05em] font-medium text-[#4B5563] mb-1 ${className}`}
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
    info: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]',
    warning: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    danger: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    error: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    valid: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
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

