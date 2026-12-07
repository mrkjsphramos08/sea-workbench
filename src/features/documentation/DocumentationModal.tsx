'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  FileArchive,
  Layers,
  Lock,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  CALC_ENGINE_VERSION,
  WORKSPACE_SCHEMA_VERSION,
} from '../../domain/models/types';
import {
  Badge,
  Button,
  handleTabListKeyDown,
} from '../../components/ui/Primitives';

type DocTabId =
  | 'getting-started'
  | 'data-management'
  | 'reproducibility'
  | 'statistical-scope'
  | 'release-scope';

const DOC_TABS: Array<{ id: DocTabId; label: string }> = [
  { id: 'getting-started', label: '1. Getting Started & Demo Notice' },
  { id: 'data-management', label: '2. Research Data & Qualifiers' },
  { id: 'reproducibility', label: '3. Snapshots, Reports & Exports' },
  { id: 'statistical-scope', label: '4. Statistical & Uncertainty Scope' },
  { id: 'release-scope', label: '5. Release Notes & Deferred Scope' },
];

export function DocumentationModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<DocTabId>('getting-started');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousActiveRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      if (
        previousActiveRef.current &&
        document.contains(previousActiveRef.current)
      ) {
        previousActiveRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sea-doc-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#D1D5DB] rounded-[8px] shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-4 bg-[#F8F9FA]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[#0F52BA]" strokeWidth={1.75} />
            <div>
              <h2
                id="sea-doc-modal-title"
                className="text-[14px] font-semibold tracking-[-0.01em] text-[#111827]"
              >
                SEA Workbench — Researcher User Guide &amp; Release Scope
              </h2>
              <p className="text-[11px] font-mono text-[#6B7280]">
                Release Candidate v{APP_VERSION} · Schema {WORKSPACE_SCHEMA_VERSION} · Calc Engine {CALC_ENGINE_VERSION}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="info">Local-First Research Platform</Badge>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close documentation modal"
              className="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[#4B5563] hover:text-[#111827] hover:bg-[#E5E7EB] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div
          className="px-5 pt-2.5 border-b border-[#E5E7EB] bg-white flex flex-nowrap overflow-x-auto overflow-y-hidden gap-1.5"
          role="tablist"
          aria-label="Documentation sections"
        >
          {DOC_TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) =>
                  handleTabListKeyDown(
                    e,
                    DOC_TABS.map((t) => t.id),
                    idx,
                    setActiveTab
                  )
                }
                className={`px-3 py-1.5 text-[12px] font-medium rounded-t-[6px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#0F52BA] text-[#0F52BA] bg-[#EFF6FF]/60'
                    : 'border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5 text-[12.5px] leading-relaxed text-[#374151]">
          {activeTab === 'getting-started' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="space-y-1">
                  <div className="font-semibold text-[12.5px]">
                    Synthetic Demonstration Data Notice
                  </div>
                  <p className="text-[12px]">
                    Experiments, survey datasets, and analytical sessions labeled{' '}
                    <span className="font-mono font-semibold">Synthetic Demo</span> are pre-loaded demonstration records for workflow verification and software evaluation. They must never be cited or interpreted as empirical literature catalyst data. Create a <strong>New Blank Experiment</strong> to record real laboratory research.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] space-y-1.5">
                  <div className="font-semibold text-[#111827] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#0F52BA]" />
                    Creating Projects &amp; Blank Experiments
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Use <strong>Experiments</strong> to organize studies into Research Projects, or click <strong>New Experiment</strong> in the top bar to initialize a clean, zero-fabricated-value experiment record that opens directly into <strong>Survey Data</strong>.
                  </p>
                </div>

                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] space-y-1.5">
                  <div className="font-semibold text-[#111827] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#0F52BA]" />
                    Materials, Immutable Snapshots &amp; Curated Literature
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Assign supports and metal precursors in <strong>Planning</strong> or the experiment header. SEA Workbench captures an immutable material snapshot at assignment time so later edits or literature PZC/BET adoptions in <strong>Materials</strong> never silently alter historical experiments.
                  </p>
                </div>
              </div>

              <div className="border border-[#E5E7EB] rounded-[6px] p-4 space-y-2">
                <div className="font-semibold text-[#111827]">
                  End-to-End Research Workflow (7 Core Workspaces)
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[12px] text-[#4B5563]">
                  <li>
                    <strong>Experiments &amp; Planning:</strong> Select support and precursor snapshots, calculate support sizing and solid/stock preparation in Plan, and record actual quantities in Trials. Results separates apparent depletion from qualified inferred uptake, surface density, weight loading and composition. Electrostatic predictions remain deferred.
                  </li>
                  <li>
                    <strong>Survey Data:</strong> Create, paste, or import pH and concentration survey datasets with Excel-familiar keyboard/clipboard navigation, atomic Undo/Redo, inline live derived summaries (<span className="font-mono">n</span>, <span className="font-mono">ΔpH</span>, replicate groups), and publication-grade SVG/PNG figures.
                  </li>
                  <li>
                    <strong>Analytical Data:</strong> Manage ICP-OES / AAS sessions, exploratory OLS calibration curves, dilution records, 9-state measurement qualifiers, inline live calibration/replicate summaries, bidirectional Survey ↔ Analytical row navigation, and preview-first batch concentration synchronization (<span className="font-mono">C₀, Cf</span>).
                  </li>
                  <li>
                    <strong>Materials &amp; SEA Literature Database:</strong> Browse 18 DOI-verified SEA and PZC publications (38 value-level observations across 4 evidence dimensions), export BibTeX/RIS citations, and adopt study/lot-specific literature PZC or BET values onto Support records with full provenance.
                  </li>
                  <li>
                    <strong>Analytics:</strong> Compare datasets across experiments, evaluate Type 7 quartiles/IQR/unscaled MAD, inspect ID-paired differences, propagate measurement uncertainty, and compare experimental results side-by-side with published literature without statistical pooling.
                  </li>
                  <li>
                    <strong>Reports, Snapshots &amp; ZIP Packages:</strong> Capture immutable experiment snapshots (via the top-bar <strong>Snapshots</strong> drawer), attach literature citations, lock finalized A4 reports with frozen <span className="font-mono">literatureCitationsSnapshot</span> records, and export self-documenting ZIP or JSON archives.
                  </li>
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'data-management' && (
            <div className="space-y-4">
              <div className="border border-[#E5E7EB] rounded-[6px] p-4 space-y-2">
                <div className="font-semibold text-[#111827]">
                  Explicit Measurement Provenance &amp; Qualifiers
                </div>
                <p className="text-[12px] text-[#4B5563]">
                  SEA Workbench never converts missing, unmeasured, or censored analytical values into numeric zero (<span className="font-mono">0</span>). Every measurement preserves its explicit provenance (<span className="font-mono">user_entered</span>, <span className="font-mono">imported</span>, <span className="font-mono">calculated</span>, <span className="font-mono">synthetic_demo</span>) and value qualifier across calculations, charts, reports, and exports:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11.5px] font-mono">
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#065F46]">valid_numeric</span> · Finite measured value
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#065F46]">valid_zero</span> · True measured 0.0
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#6B7280]">missing</span> · Blank / unrecorded
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#6B7280]">not_measured</span> · Pending assay
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#92400E]">not_detected</span> · ND (Excluded from mean)
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#92400E]">below_lod</span> · &lt;LOD (Limit preserved)
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#92400E]">below_loq</span> · &lt;LOQ (Limit preserved)
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#991B1B]">instrument_invalid</span> · Hardware/QC fault
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-semibold text-[#991B1B]">excluded_by_user</span> · User-flagged outlier
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] space-y-1.5">
                  <div className="font-semibold text-[#111827]">
                    CSV / TSV Import &amp; Formula Sanitization
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Survey and analytical importers validate every row before insertion, surface line-by-line diagnostics, and preserve raw tokens (<span className="font-mono">ND</span>, <span className="font-mono">&lt;LOD</span>, <span className="font-mono">&lt;0.05</span>, <span className="font-mono">N/A</span>). All CSV exports neutralize spreadsheet formula injection (<span className="font-mono">=</span>, <span className="font-mono">+</span>, <span className="font-mono">-</span>, <span className="font-mono">@</span> on text cells) while keeping signed numeric values lossless.
                  </p>
                </div>

                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] space-y-1.5">
                  <div className="font-semibold text-[#111827]">
                    Explicit Survey–Analytical Linking &amp; Sync
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Linking an ICP-OES or AAS sample measurement to a Survey Data row compares the recorded survey concentration against the analytical concentration (<span className="font-mono">Aligned</span>, <span className="font-mono">Discrepancy</span>, <span className="font-mono">Awaiting Survey Entry</span>, <span className="font-mono">Analytical Value Missing</span>). Preview-first batch sync (<span className="font-mono">Sync Analytical</span>) updates linked survey rows with full atomic Undo/Redo support.
                  </p>
                </div>
              </div>

              <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] space-y-2">
                <div className="font-semibold text-[#111827]">
                  Spreadsheet Keyboard Shortcuts &amp; Clipboard Safety
                </div>
                <p className="text-[12px] text-[#4B5563]">
                  Both the <strong>Survey Data</strong> and <strong>Analytical Data</strong> tables share Excel-familiar navigation, rectangular selection, validated clipboard paste, Fill Down, and bounded session-local Undo/Redo (cleared when switching datasets, sessions, or restoring a workspace).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-0.5 text-[11.5px]">
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Arrow Keys</span> · Move active cell
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Tab / Shift+Tab</span> · Next / previous editable cell
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Enter / Shift+Enter</span> · Commit &amp; move down / up
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">F2 / Double-click / Type</span> · Enter edit mode
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Escape</span> · Cancel edit or clear selection
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Shift+Click / Shift+Arrow / Drag</span> · Rectangular range
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Ctrl/Cmd+C</span> · Copy selected range as TSV
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Ctrl/Cmd+V</span> · Validated paste from Excel/Sheets
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA]">
                    <span className="font-mono font-semibold text-[#111827]">Ctrl/Cmd+D</span> · Fill Down (editable columns only)
                  </div>
                  <div className="p-2 border border-[#E5E7EB] rounded bg-[#F8F9FA] sm:col-span-2 lg:col-span-3">
                    <span className="font-mono font-semibold text-[#111827]">Ctrl/Cmd+Z</span> /{' '}
                    <span className="font-mono font-semibold text-[#111827]">Ctrl/Cmd+Shift+Z</span> · Undo / Redo single edits, multi-cell pastes, Fill Down, and analytical sync atomically. Read-only cells, formulas (<span className="font-mono">=...</span>), incompatible units, and mismatched calibrations are blocked before commit.
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reproducibility' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] space-y-1.5">
                  <div className="font-semibold text-[#111827] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#0F52BA]" />
                    Experiment Snapshots
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Capture immutable point-in-time snapshots via the top-bar <strong>Snapshots</strong> drawer or before finalizing reports. Snapshots deep-clone all planning, survey, analytical, and observation payloads and preserve their original calculation engine version.
                  </p>
                </div>

                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] space-y-1.5">
                  <div className="font-semibold text-[#111827] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0F52BA]" />
                    Finalized A4 Lab Reports
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Finalized reports bind permanently to a specific immutable snapshot ID, calculation engine version, and frozen <span className="font-mono">literatureCitationsSnapshot</span>. Subsequent edits to live experiments or the literature database never alter a finalized historical report.
                  </p>
                </div>

                <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] space-y-1.5">
                  <div className="font-semibold text-[#111827] flex items-center gap-1.5">
                    <FileArchive className="w-3.5 h-3.5 text-[#0F52BA]" />
                    ZIP Research Packages &amp; Backups
                  </div>
                  <p className="text-[12px] text-[#4B5563]">
                    Export complete JSON workspace backups via the sidebar footer (<strong>Export JSON Backup</strong> / <strong>Import / Restore</strong>), or export a self-documenting PKZIP archive containing <span className="font-mono">manifest.json</span>, <span className="font-mono">README.md</span>, CSV datasets, JSON metadata, and vector SVG figures.
                  </p>
                </div>
              </div>

              <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] space-y-1.5">
                <div className="font-semibold text-[#111827]">
                  Curated SEA Literature Evidence Governance
                </div>
                <p className="text-[12px] text-[#4B5563]">
                  Every record in <strong>Materials → Literature</strong> (seed <span className="font-mono">2026.12-phase9.3</span>: 18 publications, 14 study/lot-specific materials, 38 observations, 19 findings) separates bibliographic DOI confirmation (<span className="font-mono">doi_metadata_verified</span>), full-text inspection (<span className="font-mono">open_access_full_text</span> vs. <span className="font-mono">abstract_and_secondary_metadata</span>), extraction method (<span className="font-mono">direct_reported_value</span> vs. <span className="font-mono">abstract_or_secondary_summary</span>), and observation verification (<span className="font-mono">25 source_checked</span>, <span className="font-mono">12 needs_review</span>, <span className="font-mono">1 source_unavailable</span> null gap marker). Author-cited reference values inside primary papers are explicitly distinguished from primary experimental measurements.
                </p>
              </div>

              <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] space-y-1.5">
                <div className="font-semibold text-[#111827]">
                  Browser Storage Diagnostics &amp; Quota Safety
                </div>
                <p className="text-[12px] text-[#4B5563]">
                  SEA Workbench stores workspace state locally in your browser under key <span className="font-mono">sea_workbench_workspace_v1</span> with atomic rollback protection. If browser storage approaches quota limits, the active in-memory workspace and previous valid persisted state are preserved without corruption, and a warning prompts you to export a JSON backup.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'statistical-scope' && (
            <div className="space-y-4">
              <div className="border border-[#E5E7EB] rounded-[6px] p-4 space-y-2.5">
                <div className="font-semibold text-[#111827] flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-[#0F52BA]" />
                  Mathematical &amp; Statistical Conventions
                </div>
                <ul className="list-disc list-inside space-y-1.5 text-[12px] text-[#4B5563]">
                  <li>
                    <strong>Sample vs. Population Spread:</strong> Sample standard deviation (<span className="font-mono">s</span>, denominator <span className="font-mono">n - 1</span>, requires <span className="font-mono">n ≥ 2</span>) and standard error of the mean (<span className="font-mono">SEM = s / √n</span>) are always labeled distinctly from population SD (<span className="font-mono">σ</span>, denominator <span className="font-mono">n</span>).
                  </li>
                  <li>
                    <strong>Quartiles &amp; Non-Parametric Summaries:</strong> Quartiles (<span className="font-mono">Q1, Median Q2, Q3</span>), interquartile range (<span className="font-mono">IQR = Q3 - Q1</span>), unscaled median absolute deviation (<span className="font-mono">MAD = median(|xᵢ − x̃|)</span>; normal-consistent <span className="font-mono">1.4826 × MAD</span> scaling is not applied), and percentiles use the explicit <strong>Type 7 (R-7 / NumPy / Excel PERCENTILE.INC)</strong> linear interpolation convention: <span className="font-mono">h = p(n - 1) + 1</span>.
                  </li>
                  <li>
                    <strong>Exploratory Correlation &amp; Paired Differences:</strong> Paired analyses align observations by explicit measurement IDs (<span className="font-mono">alignPairedObservationsById</span>) and exclude incomplete pairs transparently. Pearson <span className="font-mono">r</span> and Spearman rank <span className="font-mono">ρ</span> are provided as exploratory descriptive indicators without automated p-value significance claims.
                  </li>
                  <li>
                    <strong>First-Order Uncertainty Propagation:</strong> Linear (<span className="font-mono">Y = Σ cᵢXᵢ</span>) and multiplicative (<span className="font-mono">Y = k · Π Xᵢ^pᵢ</span>) uncertainty calculators propagate first-order Taylor series standard uncertainties with user-specified correlation coefficients <span className="font-mono">rᵢⱼ ∈ [-1, 1]</span> validated for symmetric positive semi-definiteness (PSD). Propagated values are clearly distinguished from formal ISO/IEC 17025 or GUM laboratory accreditation.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'release-scope' && (
            <div className="space-y-4">
              <div className="p-3.5 border border-[#A7F3D0] bg-[#ECFDF5] rounded-[6px] text-[#065F46] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="space-y-1 text-[12px]">
                  <div className="font-semibold">
                    Release Classification: Release Candidate v{APP_VERSION} (Schema {WORKSPACE_SCHEMA_VERSION} · Calc Engine {CALC_ENGINE_VERSION})
                  </div>
                  <p>
                    Preserves the bounded Phase 10.4B M-01–M-04 calculations with native-metal evidence controls, supplier-to-measured BET refinement and frozen-report compatibility. This candidate is for actual researcher acceptance testing; software verification does not establish experimental validation or full Excel replacement.
                  </p>
                </div>
              </div>

              <div className="border border-[#E5E7EB] rounded-[6px] p-4 space-y-2">
                <div className="font-semibold text-[#111827]">
                  Release Notes &amp; Changelog — v{APP_VERSION}
                </div>
                <ul className="list-disc list-inside space-y-1 text-[12px] text-[#4B5563]">
                  <li><strong>RC.5 acceptance workflow:</strong> Use Plan → Trials → Results with authoritative analytical links and the existing Survey Data worksheet. Record per-element native-metal evidence in Results or survey sampling details; unknown/risk preserves apparent removal while blocking new-metal attribution. Schema 7 prevents older readers from silently losing scientific context; keep schema-7 backups in RC.5. Historical snapshots retain their captured versions.</li>
                  <li>
                    <strong>Simplified Data-First Interface (Phases 8 &amp; 8.1):</strong> Consolidated navigation to 7 primary workspaces (<span className="font-mono">Experiments</span>, <span className="font-mono">Planning</span>, <span className="font-mono">Survey Data</span>, <span className="font-mono">Analytical Data</span>, <span className="font-mono">Analytics</span>, <span className="font-mono">Reports</span>, <span className="font-mono">Materials</span>), opening experiments directly into <span className="font-mono">Survey Data</span> and relocating Snapshots, Sample Registry, Review Center, and Timeline into on-demand drawers.
                  </li>
                  <li>
                    <strong>Spreadsheet Interaction &amp; Atomic Undo/Redo Engine (Phases 8.2 &amp; 9.0):</strong> Added Excel-style keyboard navigation, rectangular selection, <span className="font-mono">Ctrl/Cmd+D</span> Fill Down, TSV clipboard copy, validated paste preview modal, physical domain bounds (<span className="font-mono">pH ∈ [0, 14]</span>, non-negative quantities, positive dilution factors), and 50-step atomic Undo/Redo (<span className="font-mono">Ctrl/Cmd+Z</span> / <span className="font-mono">Ctrl/Cmd+Y</span>).
                  </li>
                  <li>
                    <strong>Scientific Workflow Integration &amp; Live Summaries (Phase 9.1):</strong> Added preview-first individual and batch synchronization of eligible analytical concentrations (<span className="font-mono">C₀, Cf</span>) into linked Survey Data rows, collapsible live derived summary strips, and one-click bidirectional row navigation.
                  </li>
                  <li>
                    <strong>Curated SEA Literature Database &amp; Evidence Quality (Phases 9.2 &amp; 9.3):</strong> Added curated corpus (<span className="font-mono">2026.12-phase9.3</span>: 18 DOI-verified publications, 14 study/lot-specific materials, 38 observations, 19 findings) with 4-dimension evidence classification (<span className="font-mono">25 source_checked</span> from open-access Europe PMC full-text XML, <span className="font-mono">12 needs_review</span>, <span className="font-mono">1 source_unavailable</span> null gap marker), explicit distinction of author-cited reference values vs. primary measurements, non-pooled side-by-side comparison, support property adoption, BibTeX/RIS export, and frozen <span className="font-mono">literatureCitationsSnapshot</span> records in finalized reports.
                  </li>
                </ul>
              </div>

              <div className="border border-[#E5E7EB] rounded-[6px] p-4 space-y-2">
                <div className="font-semibold text-[#111827]">
                  Known Limitations &amp; Deferred Scientific Scope Register
                </div>
                <p className="text-[12px] text-[#4B5563]">
                  To maintain strict scientific honesty and avoid unverified physicochemical extrapolation, the following capabilities are intentionally bounded or deferred for independent domain specialist review:
                </p>
                <table className="w-full text-left border-collapse text-[11.5px] border border-[#E5E7EB] mt-2">
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[#4B5563] text-[11px] font-semibold tracking-[0.01em]">
                      <th scope="col" className="py-1.5 px-2.5">Domain Area</th>
                      <th scope="col" className="py-1.5 px-2.5">Current v{APP_VERSION} Boundary</th>
                      <th scope="col" className="py-1.5 px-2.5">Specialist Review / Deferred Scope</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    <tr>
                      <td className="py-1.5 px-2.5 font-medium text-[#111827]">
                        Electrostatic Adsorption Modeling
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        Recorded uptake remains separate from source-linked, qualified inferred uptake (<span className="font-mono">µmol/m²</span>). Bounded support sizing, surface loading, elemental solid/stock dosing, depletion, weight loading and explicit molar/mass ratios are implemented. Missing evidence blocks dependent results.
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        M-05–M-07, PZC interpolation, monolayer prediction, general volume/source/sink corrections, native-metal correction/digestion, sequential aggregates and full covariance-aware uptake/ratio uncertainty remain unavailable. Actual method validation and researcher acceptance remain pending.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-2.5 font-medium text-[#111827]">
                        Analytical Calibration &amp; Censored Data (&lt;LOD / &lt;LOQ)
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        Exploratory OLS calibration regression (<span className="font-mono">y = mx + b, R², SEE, residuals</span>); preserves exact 9-state qualifiers and externally supplied detection limits; excludes censored tokens from parametric means.
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        Unknown sample back-calculation, standard <span className="font-mono">% Recovery</span>, blank subtraction, automated MDL/LOD/LOQ estimation, and Kaplan-Meier/Tobit imputation are deferred.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-2.5 font-medium text-[#111827]">
                        Hypothesis Testing &amp; Literature Comparison
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        Descriptive statistics, Type 7 quartiles, unscaled MAD, exploratory Pearson/Spearman correlation, and non-pooled side-by-side literature comparison.
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        Automated NHST p-values, ANOVA, statistical pooling of experimental and literature values, and non-linear isotherm solvers (Langmuir/Freundlich iterative fits) are deferred.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-2.5 font-medium text-[#111827]">
                        Storage &amp; Deployment Architecture
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        100% local-first browser storage (<span className="font-mono">localStorage</span>) with JSON backup and ZIP research package export.
                      </td>
                      <td className="py-1.5 px-2.5 text-[#4B5563]">
                        Multi-user cloud sync, LIMS database connectors, and 21 CFR Part 11 electronic signature trails are out of scope.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-[#E5E7EB] bg-[#F8F9FA] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#6B7280] font-mono">
            Reference docs: /docs/RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md · /docs/RELEASE_NOTES_v{APP_VERSION}.md
          </span>
          <Button variant="primary" size="sm" onClick={onClose}>
            Close Guide
          </Button>
        </div>
      </div>
    </div>
  );
}
