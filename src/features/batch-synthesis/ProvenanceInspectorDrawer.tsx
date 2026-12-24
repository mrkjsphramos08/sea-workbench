'use client';

import React, { useMemo } from 'react';
import {
  BookmarkPlus,
  History,
  RefreshCw,
  ShieldCheck,
  X,
  AlertTriangle,
  FlaskConical,
  Sigma,
} from 'lucide-react';
import type {
  BatchConfiguration,
  Experiment,
  Precursor,
  Support,
  SynthesisMetalComponentRecord,
} from '../../domain/models/types';
import { formatScientificNumber } from '../../domain/calculations/seaMath';
import {
  buildBetRevisionTimeline,
  computeBetDeltaSummary,
} from '../../domain/synthesis/resultsMatrixSummary';
import { Button } from '../../components/ui/Primitives';

interface ProvenanceInspectorDrawerProps {
  open: boolean;
  onClose: () => void;
  experiment: Experiment;
  batch: BatchConfiguration;
  metalComponents: SynthesisMetalComponentRecord[];
  liveSupport: Support | null;
  livePrecursor: Precursor | null;
  supportStale: boolean;
  precursorStale: boolean;
  onRefreshSnapshot: (kind: 'support' | 'precursor') => void;
  onRevisePlanBet?: (nextBetM2G: number, nextSource: 'measured lot' | 'supplier snapshot') => void;
  onCreateSnapshot?: (input: { name: string; description: string }) => void;
  onOpenOverview?: () => void;
}

const SEA_FORMULA_REF: Array<{ symbol: string; expr: string; note: string }> = [
  {
    symbol: 'SL',
    expr: '(m_sup × SA_BET) / V_ads',
    note: 'm²/L; V_ads in L',
  },
  {
    symbol: 'ΔC',
    expr: 'C_i − C_f',
    note: 'Same parent sample & unit',
  },
  {
    symbol: 'Removal %',
    expr: '((C_i − C_f) / C_i) × 100',
    note: 'Requires C_i > 0 & verified pair',
  },
  {
    symbol: 'm_app',
    expr: 'ΔC × V_ads',
    note: 'mg removed from solution',
  },
  {
    symbol: 'Γ',
    expr: '(n_M / A_sup) × 10⁶',
    note: 'µmol/m²; A_sup = m_sup × SA_BET',
  },
  {
    symbol: 'wt%',
    expr: 'm_M / (m_M + m_sup) × 100',
    note: 'Metal + support basis',
  },
  {
    symbol: 'SD',
    expr: '√[Σ(xᵢ − x̄)² / (n − 1)]',
    note: 'Bessel; gated to n ≥ 2',
  },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ProvenanceInspectorDrawer({
  open,
  onClose,
  experiment,
  batch,
  metalComponents,
  liveSupport,
  livePrecursor,
  supportStale,
  precursorStale,
  onRefreshSnapshot,
  onRevisePlanBet,
  onCreateSnapshot,
  onOpenOverview,
}: ProvenanceInspectorDrawerProps) {
  const betSummary = useMemo(() => computeBetDeltaSummary(batch), [batch]);
  const betTimeline = useMemo(
    () => buildBetRevisionTimeline(experiment.snapshots),
    [experiment.snapshots]
  );

  const orderedSnapshots = useMemo(
    () =>
      [...(experiment.snapshots ?? [])].sort((a, b) =>
        b.capturedAt.localeCompare(a.capturedAt)
      ),
    [experiment.snapshots]
  );

  if (!open) return null;

  const supportSnap = batch.supportSnapshot ?? null;
  const supportData = supportSnap?.supportData ?? null;
  const canRevisePlanBet =
    Boolean(onRevisePlanBet) &&
    !betSummary.planMatchesCurrent &&
    betSummary.currentBetM2G !== null &&
    (betSummary.currentBetSource === 'measured lot' ||
      betSummary.currentBetSource === 'supplier snapshot');

  return (
    <>
      {/* Backdrop for narrower viewports when drawer overlays */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-[#0F172A]/20 xl:hidden"
      />
      <aside
        data-testid="provenance-inspector-drawer"
        aria-label="Provenance and Context Inspector"
        className="fixed inset-y-0 right-0 z-40 w-[320px] max-w-[92vw] bg-white border-l border-[#E2E8F0] shadow-xl flex flex-col xl:static xl:z-auto xl:w-[320px] xl:max-w-none xl:shadow-none xl:border xl:rounded-[6px] xl:sticky xl:top-3 xl:self-start xl:max-h-[calc(100vh-24px)]"
      >
        {/* Drawer Header */}
        <div className="px-3 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 xl:rounded-t-[6px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck
              className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0"
              strokeWidth={1.8}
            />
            <span className="text-[12px] font-semibold text-[#0F172A] truncate">
              Provenance &amp; Context
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inspector"
            className="p-1 rounded-[4px] text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-3 space-y-4 overflow-y-auto flex-1 text-[11.5px]">
          {/* Section 1: Immutable Material Snapshots & BET Provenance */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#475569]">
              <FlaskConical className="w-3 h-3" strokeWidth={1.8} />
              Material Snapshots
            </div>

            {/* Support Snapshot Card */}
            <div className="p-2.5 rounded-[5px] border border-[#E2E8F0] bg-[#FFFFFF] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-[#0F172A] truncate">
                    {supportData?.name ?? 'No support snapshot'}
                  </div>
                  <div className="text-[10.5px] text-[#64748B] font-mono truncate">
                    {supportSnap?.snapshotId ?? 'unassigned'}
                    {supportSnap?.capturedAt
                      ? ` · ${supportSnap.capturedAt.slice(0, 10)}`
                      : ''}
                  </div>
                </div>
                {liveSupport && (
                  <button
                    type="button"
                    onClick={() => onRefreshSnapshot('support')}
                    title="Refresh locked support snapshot from Materials DB"
                    className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border border-[#CBD5E1] bg-white text-[10.5px] font-medium text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                    Sync
                  </button>
                )}
              </div>

              {supportStale && (
                <div className="px-2 py-1 rounded-[4px] bg-[#FFFBEB] border border-[#FDE68A] text-[10.5px] text-[#B45309] flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Catalog record updated since snapshot capture.</span>
                </div>
              )}

              {/* Supplier vs. Measured BET comparison */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#F1F5F9]">
                <div className="p-1.5 rounded-[4px] bg-[#F8FAFC]">
                  <div className="text-[10px] text-[#64748B]">Supplier BET</div>
                  <div className="font-mono tabular-nums font-medium text-[#0F172A]">
                    {betSummary.supplierBetM2G !== null
                      ? `${formatScientificNumber(betSummary.supplierBetM2G, 1)} m²/g`
                      : '—'}
                  </div>
                </div>
                <div className="p-1.5 rounded-[4px] bg-[#F8FAFC]">
                  <div className="text-[10px] text-[#64748B]">Measured Lot</div>
                  <div className="font-mono tabular-nums font-medium text-[#0F172A]">
                    {betSummary.measuredBetM2G !== null
                      ? `${formatScientificNumber(betSummary.measuredBetM2G, 1)} m²/g`
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#475569]">
                <span>Active basis:</span>
                <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                  {betSummary.currentBetM2G !== null
                    ? `${formatScientificNumber(betSummary.currentBetM2G, 1)} m²/g`
                    : '—'}{' '}
                  <span className="font-sans font-normal text-[#64748B]">
                    ({betSummary.currentBetSource})
                  </span>
                </span>
              </div>
              {betSummary.supplierToMeasuredDelta !== null && (
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#475569]">
                  <span>Lot vs. supplier:</span>
                  <span className="font-mono tabular-nums font-medium text-[#1D4ED8]">
                    {betSummary.supplierToMeasuredDelta >= 0 ? '+' : ''}
                    {formatScientificNumber(betSummary.supplierToMeasuredDelta, 2)} m²/g
                    {betSummary.supplierToMeasuredPct !== null
                      ? ` (${betSummary.supplierToMeasuredPct >= 0 ? '+' : ''}${betSummary.supplierToMeasuredPct.toFixed(1)}%)`
                      : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Active Precursor Snapshots */}
            {metalComponents.length > 0 && (
              <div className="space-y-1.5">
                {metalComponents.map((comp) => {
                  const pSnap = comp.precursorSnapshot ?? null;
                  const pData = pSnap?.precursorData ?? null;
                  const confirmed =
                    comp.precursorQuantityBasis?.identityConfirmed === true;
                  return (
                    <div
                      key={comp.id}
                      className="px-2.5 py-2 rounded-[5px] border border-[#E2E8F0] bg-white flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10.5px] font-semibold text-[#1D4ED8]">
                            M{comp.componentOrder}:{comp.elementSymbol}
                          </span>
                          <span className="text-[11px] font-medium text-[#0F172A] truncate">
                            {pData?.formula || pData?.name || 'No snapshot'}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-[#64748B] truncate">
                          {pSnap?.snapshotId ?? 'unassigned'}
                          {pSnap?.capturedAt ? ` · ${pSnap.capturedAt.slice(0, 10)}` : ''}
                        </div>
                        <div className="text-[10px]">
                          <span
                            className={
                              confirmed
                                ? 'text-[#047857] font-medium'
                                : 'text-[#B45309] font-medium'
                            }
                          >
                            {confirmed
                              ? 'Hydration/assay confirmed'
                              : 'Hydration/assay unconfirmed'}
                          </span>
                        </div>
                      </div>
                      {comp.componentOrder === 1 && livePrecursor && (
                        <button
                          type="button"
                          onClick={() => onRefreshSnapshot('precursor')}
                          title="Refresh locked primary precursor snapshot"
                          className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border text-[10.5px] font-medium cursor-pointer ${
                            precursorStale
                              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                              : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                          }`}
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          Sync
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 2: BET Revision History & Quick Delta Preview */}
          <section className="space-y-2 pt-3 border-t border-[#E2E8F0]">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#475569]">
              BET Revision &amp; Delta
            </div>

            <div className="p-2.5 rounded-[5px] border border-[#E2E8F0] bg-[#F8FAFC] space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#475569]">Plan BET:</span>
                <span className="font-mono tabular-nums text-[#0F172A] font-medium">
                  {betSummary.planBetM2G !== null
                    ? `${formatScientificNumber(betSummary.planBetM2G, 1)} m²/g`
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#475569]">Current BET:</span>
                <span className="font-mono tabular-nums text-[#0F172A] font-medium">
                  {betSummary.currentBetM2G !== null
                    ? `${formatScientificNumber(betSummary.currentBetM2G, 1)} m²/g`
                    : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#E2E8F0]">
                <span className="text-[#475569]">Plan drift:</span>
                {betSummary.planMatchesCurrent ? (
                  <span className="text-[#047857] font-medium text-[10.5px]">
                    Synced
                  </span>
                ) : betSummary.planToCurrentDelta !== null ? (
                  <span className="font-mono tabular-nums font-semibold text-[#B45309]">
                    {betSummary.planToCurrentDelta >= 0 ? '+' : ''}
                    {formatScientificNumber(betSummary.planToCurrentDelta, 2)} m²/g
                    {betSummary.planToCurrentPct !== null
                      ? ` (${betSummary.planToCurrentPct >= 0 ? '+' : ''}${betSummary.planToCurrentPct.toFixed(1)}%)`
                      : ''}
                  </span>
                ) : (
                  <span className="text-[#64748B]">—</span>
                )}
              </div>
              {canRevisePlanBet && onRevisePlanBet && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full mt-1"
                  onClick={() =>
                    onRevisePlanBet(
                      betSummary.currentBetM2G!,
                      betSummary.currentBetSource === 'measured lot'
                        ? 'measured lot'
                        : 'supplier snapshot'
                    )
                  }
                >
                  Revise Plan BET
                </Button>
              )}
            </div>

            {betTimeline.length > 0 ? (
              <ol className="space-y-1.5" aria-label="BET revision timeline">
                {betTimeline.map((rev, idx) => (
                  <li
                    key={rev.id}
                    className="px-2 py-1.5 rounded-[4px] border border-[#E2E8F0] bg-white space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[#0F172A]">
                        {rev.effectiveBetM2G !== null
                          ? `${formatScientificNumber(rev.effectiveBetM2G, 1)} m²/g`
                          : '—'}
                      </span>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        {rev.capturedAt.slice(0, 10)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-[#64748B]">
                      <span className="truncate">
                        {idx === 0 ? 'Baseline · ' : ''}
                        {rev.source}
                      </span>
                      {rev.deltaFromPrevious !== null && (
                        <span className="font-mono tabular-nums text-[#1D4ED8] shrink-0">
                          {rev.deltaFromPrevious >= 0 ? '+' : ''}
                          {formatScientificNumber(rev.deltaFromPrevious, 1)}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="text-[10.5px] text-[#64748B] px-1">
                No snapshot BET revisions recorded yet.
              </div>
            )}
          </section>

          {/* Section 3: Snapshot Audit Timeline */}
          <section className="space-y-2 pt-3 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#475569]">
                <History className="w-3 h-3" strokeWidth={1.8} />
                Audit Timeline ({orderedSnapshots.length})
              </span>
              {onCreateSnapshot && (
                <button
                  type="button"
                  onClick={() =>
                    onCreateSnapshot({
                      name: `Planning Snapshot — ${experiment.experimentId}`,
                      description:
                        'Explicit immutable snapshot captured from Provenance & Context Inspector.',
                    })
                  }
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border border-[#CBD5E1] bg-white text-[10.5px] font-medium text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <BookmarkPlus className="w-2.5 h-2.5" />
                  Capture
                </button>
              )}
            </div>

            {orderedSnapshots.length > 0 ? (
              <ol className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {orderedSnapshots.slice(0, 12).map((snap) => (
                  <li
                    key={snap.snapshotId}
                    className="px-2 py-1.5 rounded-[4px] border border-[#E2E8F0] bg-white space-y-0.5"
                  >
                    <div className="text-[11px] font-medium text-[#0F172A] truncate">
                      {snap.name}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 text-[10px] font-mono text-[#64748B]">
                      <span>{snap.capturedAt.slice(0, 10)}</span>
                      <span>·</span>
                      <span>v{snap.schemaVersion}</span>
                      <span>·</span>
                      <span>{formatBytes(snap.byteSize)}</span>
                    </div>
                    <div className="text-[10px] text-[#64748B] truncate">
                      {snap.researcher || 'Unknown'} · {snap.scientificReviewStatus}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="text-[10.5px] text-[#64748B] px-1">
                No immutable workspace snapshots captured yet.
              </div>
            )}

            {onOpenOverview && (
              <button
                type="button"
                onClick={onOpenOverview}
                className="w-full text-left text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer pt-0.5"
              >
                Open Overview &amp; History →
              </button>
            )}
          </section>

          {/* Section 4: Compact SEA Formula Reference */}
          <section className="space-y-1.5 pt-3 border-t border-[#E2E8F0]">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#475569]">
              <Sigma className="w-3 h-3" strokeWidth={1.8} />
              Formula Reference
            </div>
            <dl className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-[5px] bg-[#F8FAFC]">
              {SEA_FORMULA_REF.map((f) => (
                <div
                  key={f.symbol}
                  className="px-2 py-1.5 flex flex-col gap-0.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="font-mono text-[10.5px] font-semibold text-[#1D4ED8] shrink-0">
                      {f.symbol}
                    </dt>
                    <dd className="font-mono text-[10px] text-[#0F172A] text-right truncate">
                      {f.expr}
                    </dd>
                  </div>
                  <div className="text-[9.5px] text-[#64748B]">{f.note}</div>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </aside>
    </>
  );
}
