'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  BatchConfiguration,
  Experiment,
  MetalBalanceBasis,
  ScientificPlanningBasis,
} from '../../domain/models/types';
import {
  buildScientificPlan,
  buildScientificTrialResults,
  defaultBalanceBasis,
  defaultPlanningBasis,
  effectiveBet,
} from '../../domain/synthesis/scientificModelProjection';
import {
  buildIntegratedTrialMeasurementRows,
  buildTrialComponentResultMatrix,
} from '../../domain/synthesis/synthesisWorksheetEngine';
import type { ModelValue } from '../../domain/calculations/synthesisModels';
import { asPercentage } from '../../domain/calculations/synthesisModels';
import { formatScientificNumber } from '../../domain/calculations/numericValidation';
import {
  CalculatedCellPrimitive,
  FormulaInspect,
  inputBaseClass,
  NumericInput,
  tableHeaderBandClass,
  tableRowDenseClass,
} from '../../components/ui/Primitives';

export type LabPrecisionKind =
  | 'volume'
  | 'ph'
  | 'surface_loading'
  | 'concentration'
  | 'salt_mass'
  | 'density'
  | 'mass_mg'
  | 'amount'
  | 'pct'
  | 'ratio'
  | 'default';

/**
 * UI-layer display formatter matching realistic laboratory instrumentation precision.
 * Full IEEE-754 precision is ALWAYS preserved in calculations, state, exports, and hover tooltips.
 */
export function formatLabDisplayNumber(
  value: number | null | undefined,
  kind: LabPrecisionKind = 'default'
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const abs = Math.abs(value);
  switch (kind) {
    case 'volume':
      return value.toFixed(1);
    case 'ph':
      return value.toFixed(2);
    case 'surface_loading':
      return value.toFixed(1);
    case 'concentration':
      if (abs === 0) return '0.0';
      if (abs >= 10) return value.toFixed(1);
      if (abs >= 1) return value.toFixed(2);
      if (abs >= 0.01) return value.toFixed(3);
      return value.toPrecision(3);
    case 'salt_mass':
      return value.toFixed(4);
    case 'density':
      return value.toFixed(2);
    case 'mass_mg':
      return abs >= 10 ? value.toFixed(2) : value.toFixed(3);
    case 'amount':
      return abs >= 10 ? value.toFixed(1) : value.toFixed(2);
    case 'pct':
      return value.toFixed(2);
    case 'ratio':
      return abs >= 10 ? value.toFixed(2) : value.toFixed(3);
    default:
      return formatScientificNumber(value, 3);
  }
}

export function ScientificNumber({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
}) {
  return (
    <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
      <span className="font-medium">{label}</span>
      <span className="w-28">
        <NumericInput
          ariaLabel={label}
          value={value ?? null}
          onChange={onChange}
          compact
        />
      </span>
    </label>
  );
}

export function CalculatedCell({
  result,
  precisionKind = 'default',
  label,
  equationOverride,
  testId,
}: {
  result: ModelValue;
  precisionKind?: LabPrecisionKind;
  label?: string;
  equationOverride?: string;
  testId?: string;
}) {
  return (
    <CalculatedCellPrimitive
      label={label}
      equation={equationOverride || result.equation || 'Derived calculation'}
      inputs={result.inputRefs}
      exactValue={result.value}
      unit={result.unit}
      unavailableReason={result.reason || 'Unavailable'}
      testId={testId}
      display={
        result.value === null ? (
          <span
            aria-label={`Unavailable: ${result.reason}`}
            className="text-[11px]"
          >
            —
          </span>
        ) : (
          formatLabDisplayNumber(result.value, precisionKind)
        )
      }
    />
  );
}

const selectClass = `${inputBaseClass} h-7 text-[11px] max-w-52`;

export function NativeMetalAssessmentInput({
  basis,
  element,
  onChange,
}: {
  basis: MetalBalanceBasis;
  element: string;
  onChange: (patch: Partial<MetalBalanceBasis>) => void;
}) {
  const assessment = basis.nativeMetalAssessment?.[element] ?? {
    conclusion: 'unresolved' as const,
    source: '',
  };
  const update = (patch: Partial<typeof assessment>) =>
    onChange({
      nativeMetalAssessment: {
        ...basis.nativeMetalAssessment,
        [element]: { ...assessment, ...patch },
      },
    });
  return (
    <details className="mt-1 text-[11px]">
      <summary className="cursor-pointer text-[#4B5563] hover:text-[#111827]">
        Native {element} assessment
      </summary>
      <div className="flex flex-wrap items-end gap-2 p-1.5 bg-[#F8FAFC] rounded-[4px] mt-1">
        <label className="flex flex-col gap-0.5">
          <span>Support contribution</span>
          <select
            aria-label={`${element} native-metal assessment`}
            className={selectClass}
            value={assessment.conclusion}
            onChange={(e) =>
              update({
                conclusion: e.target.value as typeof assessment.conclusion,
              })
            }
          >
            <option value="unresolved">Unknown / evidence insufficient</option>
            <option value="negligible_supported">
              Supported negligible contribution
            </option>
            <option value="known_risk">Known native-metal risk</option>
            <option value="absent">Documented absence</option>
          </select>
        </label>
        <label className="flex flex-col gap-0.5">
          <span>Evidence / control / source (or absence)</span>
          <textarea
            aria-label={`${element} native-metal evidence`}
            className={`${inputBaseClass} h-auto py-1 text-[11px] w-64`}
            rows={2}
            placeholder="Control result, method, support lot and source; state when evidence is absent"
            value={assessment.source}
            onChange={(e) => update({ source: e.target.value })}
          />
        </label>
      </div>
      <p className="text-slate-600 mt-1">
        Unknown or known risk blocks new-metal attribution on at-risk supports.
        Negligible / absent requires supporting evidence. Apparent removal stays
        available; no native-metal subtraction is applied.
      </p>
    </details>
  );
}

export function ScientificPlanWorksheet({
  experiment,
  onUpdateBatch,
}: {
  experiment: Experiment;
  onUpdateBatch: (p: Partial<BatchConfiguration>) => void;
}) {
  const batch = experiment.batch;
  const plan = buildScientificPlan(batch);
  const p = plan.basis;
  const update = (patch: Partial<ScientificPlanningBasis>) =>
    onUpdateBatch({ scientificPlanningBasis: { ...p, ...patch } });
  const comps = useMemo(
    () => batch.metalComponents ?? [],
    [batch.metalComponents]
  );
  const editComp = (id: string, patch: Partial<(typeof comps)[number]>) =>
    onUpdateBatch({
      metalComponents: comps.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });

  // Track reagent-basis drawer expansion per component (F-02):
  // Auto-expand when precursor is present & unconfirmed; auto-collapse once confirmed.
  const [basisExpandedByComp, setBasisExpandedByComp] = useState<
    Record<string, boolean>
  >(() => {
    const init: Record<string, boolean> = {};
    for (const c of comps) {
      const hasPrecursor = Boolean(
        c.precursorId || c.precursorSnapshot?.precursorData?.formula
      );
      const confirmed = Boolean(c.precursorQuantityBasis?.identityConfirmed);
      init[c.id] = hasPrecursor && !confirmed;
    }
    return init;
  });

  const prevPrecursorSigRef = useRef<Record<string, string>>({});
  const prevConfirmedRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    setBasisExpandedByComp((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const c of comps) {
        const sig = `${c.precursorId ?? ''}:${c.precursorSnapshot?.snapshotId ?? ''}`;
        const hasPrecursor = Boolean(
          c.precursorId || c.precursorSnapshot?.precursorData?.formula
        );
        const confirmed = Boolean(c.precursorQuantityBasis?.identityConfirmed);
        const prevSig = prevPrecursorSigRef.current[c.id];
        const prevConf = prevConfirmedRef.current[c.id];

        if (prevSig !== undefined && prevSig !== sig && hasPrecursor && !confirmed) {
          if (!next[c.id]) {
            next[c.id] = true;
            changed = true;
          }
        } else if (prevConf === false && confirmed === true) {
          if (next[c.id]) {
            next[c.id] = false;
            changed = true;
          }
        } else if (next[c.id] === undefined) {
          next[c.id] = hasPrecursor && !confirmed;
          changed = true;
        }
        prevPrecursorSigRef.current[c.id] = sig;
        prevConfirmedRef.current[c.id] = confirmed;
      }
      return changed ? next : prev;
    });
  }, [comps]);

  const openAndFocusReagentBasis = (compId: string) => {
    setBasisExpandedByComp((prev) => ({ ...prev, [compId]: true }));
    window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLInputElement>(
        `input[data-reagent-confirm-id="${CSS.escape(compId)}"]`
      );
      el?.focus();
      el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  return (
    <section
      aria-label="Scientific preparation worksheet"
      className="rounded-[6px] border border-[#E5E7EB] bg-white text-xs"
    >
      <div className="flex flex-wrap items-end gap-2.5 p-2.5 bg-[#F8FAFC] border-b border-[#E5E7EB]">
        {!batch.scientificPlanningBasis && (
          <button
            type="button"
            className="border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-[5px] px-2.5 h-7 text-[#0F52BA] font-medium cursor-pointer"
            onClick={() => update(defaultPlanningBasis(batch))}
          >
            Set preparation basis
          </button>
        )}
        <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
          <span className="font-medium">Solve</span>
          <select
            aria-label="Solve direction"
            className={selectClass}
            value={p.solveFor}
            onChange={(e) =>
              update({
                solveFor: e.target.value as ScientificPlanningBasis['solveFor'],
              })
            }
          >
            <option value="surface_loading">Surface loading</option>
            <option value="support_mass">Support mass</option>
            <option value="adsorption_volume">Adsorption volume</option>
          </select>
        </label>
        <ScientificNumber
          label="Support (g)"
          value={batch.plannedSupportMassG}
          onChange={(v) => onUpdateBatch({ plannedSupportMassG: v })}
        />
        <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
          <span className="font-medium">Volume basis</span>
          <select
            aria-label="Plan volume basis"
            className={selectClass}
            value={p.volumeMode}
            onChange={(e) =>
              update({
                volumeMode: e.target.value as ScientificPlanningBasis['volumeMode'],
              })
            }
          >
            <option value="prepared">Final prepared</option>
            <option value="adsorption">After initial sample</option>
            <option value="pre_stock">Before stock (one stock)</option>
          </select>
        </label>
        <ScientificNumber
          label={
            p.volumeMode === 'adsorption'
              ? 'Plan adsorption (mL)'
              : p.volumeMode === 'pre_stock'
                ? 'Before stock (mL)'
                : 'Prepared (mL)'
          }
          value={
            p.volumeMode === 'adsorption'
              ? batch.plannedSolutionVolumeMl
              : p.preparedVolumeMl
          }
          onChange={(v) =>
            p.volumeMode === 'adsorption'
              ? onUpdateBatch({ plannedSolutionVolumeMl: v })
              : update({ preparedVolumeMl: v })
          }
        />
        <ScientificNumber
          label="Initial sample (mL)"
          value={p.initialSampleMl}
          onChange={(v) => update({ initialSampleMl: v })}
        />
        <ScientificNumber
          label="Target SL (m²/L)"
          value={batch.plannedSurfaceLoadingM2L}
          onChange={(v) => onUpdateBatch({ plannedSurfaceLoadingM2L: v })}
        />
        <ScientificNumber
          label="Measured lot BET (m²/g)"
          value={batch.supportBatchInstance?.measuredBetSurfaceAreaM2G}
          onChange={(v) =>
            onUpdateBatch({
              supportBatchInstance: {
                ...batch.supportBatchInstance!,
                measuredBetSurfaceAreaM2G: v,
              },
            })
          }
        />
        {(() => {
          const curBet = effectiveBet(batch);
          const curBetSource: 'measured lot' | 'supplier snapshot' =
            batch.supportBatchInstance?.measuredBetSurfaceAreaM2G != null
              ? 'measured lot'
              : 'supplier snapshot';
          const betMatchesPlan =
            p.planBetM2G !== null &&
            curBet !== null &&
            Math.abs(p.planBetM2G - curBet) <= 1e-6 &&
            p.planBetSource === curBetSource;
          return (
            <span className="text-[11px] text-[#4B5563] leading-snug">
              Plan BET{' '}
              <span className="font-mono tabular-nums font-medium text-[#111827]">
                {formatLabDisplayNumber(p.planBetM2G, 'surface_loading')}
              </span>{' '}
              m²/g · {p.planBetSource}
              <br />
              Current{' '}
              <span className="font-mono tabular-nums font-medium text-[#111827]">
                {formatLabDisplayNumber(curBet, 'surface_loading')}
              </span>{' '}
              m²/g{' '}
              {!betMatchesPlan && curBet !== null && (
                <button
                  type="button"
                  className="underline text-[#0F52BA] hover:text-[#1E40AF] cursor-pointer"
                  onClick={() =>
                    update({
                      planBetM2G: curBet,
                      planBetSource: curBetSource,
                    })
                  }
                >
                  Revise plan with current BET
                </button>
              )}
            </span>
          );
        })()}
      </div>

      {/* Derived sizing KPI strip */}
      <div className="flex flex-wrap items-center gap-4 px-2.5 py-2 border-b border-[#E2E8F0] bg-white">
        <span className="inline-flex items-center gap-1.5 text-[#475569]">
          Required support (g):{' '}
          <CalculatedCell
            result={plan.sizing.mass}
            precisionKind="salt_mass"
            label="Required Support Mass"
            testId="fx-plan-support-mass"
          />
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#475569]">
          Adsorption (mL):{' '}
          <CalculatedCell
            result={plan.sizing.volume}
            precisionKind="volume"
            label="Adsorption Volume (V_ads)"
            equationOverride={plan.sizing.volume.equation || 'V_ads = V_prepared − V_initial_sample'}
            testId="fx-plan-vads"
          />
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#475569]">
          SL (m²/L):{' '}
          <CalculatedCell
            result={plan.sizing.surfaceLoading}
            precisionKind="surface_loading"
            label="Surface Loading (SL)"
            equationOverride={plan.sizing.surfaceLoading.equation || 'SL = (m_support × SA_BET) / V_ads'}
            testId="fx-plan-sl"
          />
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-2.5 p-2.5 border-b border-[#E5E7EB]">
        <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
          <span className="font-medium">Target</span>
          <select
            aria-label="Target mode"
            className={selectClass}
            value={p.targetMode}
            onChange={(e) =>
              update({
                targetMode: e.target.value as ScientificPlanningBasis['targetMode'],
              })
            }
          >
            <option value="elemental_concentration">Elemental ppm</option>
            <option value="individual_density">Individual offered Γ</option>
            <option value="combined_density">
              Combined offered Γ / molar ratios
            </option>
          </select>
        </label>
        {p.targetMode === 'combined_density' && (
          <ScientificNumber
            label="Combined offered Γ (µmol/m²)"
            value={p.combinedDensityUmolM2}
            onChange={(v) => update({ combinedDensityUmolM2: v })}
          />
        )}
        <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
          <span className="font-medium">Reference</span>
          <select
            aria-label="Reference component"
            className={selectClass}
            value={p.referenceComponentId ?? ''}
            onChange={(e) =>
              update({ referenceComponentId: e.target.value || null })
            }
          >
            <option value="">Select</option>
            {comps.map((c) => (
              <option key={c.id} value={c.id}>
                {c.elementSymbol} ({c.id})
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
          <span className="font-medium">Mode</span>
          <select
            aria-label="SEA mode"
            className={selectClass}
            value={p.synthesisMode}
            onChange={(e) =>
              update({
                synthesisMode: e.target
                  .value as ScientificPlanningBasis['synthesisMode'],
              })
            }
          >
            <option value="simultaneous">
              Simultaneous (proposed for mixtures)
            </option>
            <option value="sequential">
              Sequential — step evidence required
            </option>
          </select>
        </label>
        <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
          <span className="font-medium">ppm basis</span>
          <select
            aria-label="Plan concentration convention"
            className={selectClass}
            value={p.concentrationConvention}
            onChange={(e) =>
              update({
                concentrationConvention: e.target
                  .value as ScientificPlanningBasis['concentrationConvention'],
              })
            }
          >
            <option value="unspecified">Unknown</option>
            <option value="mg_metal_L">mg metal/L</option>
            <option value="dilute_aqueous_ppm">
              Dilute aqueous ppm (ρ≈1 kg/L)
            </option>
          </select>
        </label>
        {p.volumeMode === 'pre_stock' && (
          <label className="inline-flex items-center gap-1.5 h-7 text-[11px] text-[#374151]">
            <input
              type="checkbox"
              checked={p.additiveVolumes}
              onChange={(e) => update({ additiveVolumes: e.target.checked })}
            />
            Additive dilute volumes
          </label>
        )}
        <ScientificNumber
          label="Bulk preparation pH"
          value={p.bulkPreparationPh}
          onChange={(v) => update({ bulkPreparationPh: v })}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className={tableHeaderBandClass}>
            <tr>
              {[
                { label: 'Metal / preparation', align: 'left' },
                { label: 'Elemental ppm', align: 'right' },
                { label: 'Offered Γ µmol/m²', align: 'right' },
                { label: 'Molar ratio to ref', align: 'right' },
                { label: 'Required salt g / stock mL', align: 'right' },
                { label: 'Offered metal mg', align: 'right' },
                { label: 'Prepared metal mg', align: 'right' },
                { label: 'Offered mol / mass ratio', align: 'right' },
              ].map((h) => (
                <th
                  className={`py-2 px-2 whitespace-nowrap ${
                    h.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                  key={h.label}
                >
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((r) => {
              const c = r.component;
              const q = c.precursorQuantityBasis ?? {
                compositionRoute: 'unspecified' as const,
                compositionFraction: null,
                metalAtomsPerFormulaUnit: null,
                identityConfirmed: false,
                compositionSource: '',
              };
              const reqResult =
                c.precursorForm === 'stock_solution'
                  ? r.stockAliquotMl
                  : r.saltMassG;
              const reqPrecision: LabPrecisionKind =
                c.precursorForm === 'stock_solution' ? 'volume' : 'salt_mass';
              const needsReagentBasis =
                reqResult.value === null &&
                (!q.identityConfirmed ||
                  !q.compositionSource.trim() ||
                  (c.precursorForm === 'stock_solution'
                    ? c.stockSolutionConcPpm === null
                    : q.compositionRoute === 'unspecified' ||
                      q.compositionFraction === null ||
                      (q.compositionRoute === 'identity_purity' &&
                        q.metalAtomsPerFormulaUnit === null)));
              const feedComp = plan.feedComposition.find((x) => x.id === c.id)!;

              return (
                <tr key={c.id} className={`${tableRowDenseClass} align-top`}>
                  <td className="p-2">
                    <strong className="text-[#111827]">{c.elementSymbol}</strong>{' '}
                    <select
                      aria-label={`${c.elementSymbol} preparation form`}
                      className={selectClass}
                      value={c.precursorForm}
                      onChange={(e) =>
                        editComp(c.id, {
                          precursorForm: e.target
                            .value as typeof c.precursorForm,
                        })
                      }
                    >
                      <option value="solid_salt">Solid</option>
                      <option value="stock_solution">Stock</option>
                      <option value="unspecified">Unknown</option>
                    </select>
                  </td>
                  <td className="p-2">
                    <ScientificNumber
                      label={`${c.elementSymbol} target ppm metal`}
                      value={c.plannedInitialConcPpm}
                      onChange={(v) =>
                        editComp(c.id, { plannedInitialConcPpm: v })
                      }
                    />
                    <div className="mt-1 text-[10.5px] text-[#4B5563]">
                      Calc. mg metal/L:{' '}
                      <CalculatedCell
                        result={r.concentration}
                        precisionKind="concentration"
                      />
                    </div>
                  </td>
                  <td className="p-2">
                    <ScientificNumber
                      label={`${c.elementSymbol} offered Γ (µmol/m²)`}
                      value={c.plannedSurfaceDensityUmolM2}
                      onChange={(v) =>
                        editComp(c.id, { plannedSurfaceDensityUmolM2: v })
                      }
                    />
                  </td>
                  <td className="p-2">
                    {c.id === p.referenceComponentId ? (
                      <span
                        className="inline-block px-1.5 py-0.5 rounded-[3px] bg-[#F8FAFC] font-mono text-[11px] text-[#374151]"
                        title="Reference component ratio"
                      >
                        1 (reference)
                      </span>
                    ) : (
                      <ScientificNumber
                        label={`${c.elementSymbol} molar ratio`}
                        value={
                          c.id === p.referenceComponentId
                            ? 1
                            : c.targetRatioWrtM1
                        }
                        onChange={(v) =>
                          editComp(c.id, { targetRatioWrtM1: v })
                        }
                      />
                    )}
                  </td>
                  <td className="p-2 text-right">
                    <div className="flex flex-col items-end gap-1">
                      <CalculatedCell
                        result={reqResult}
                        precisionKind={reqPrecision}
                        label={
                          c.precursorForm === 'stock_solution'
                            ? `${c.elementSymbol} Required Stock Aliquot`
                            : `${c.elementSymbol} Required Salt Mass`
                        }
                        testId={`fx-plan-req-${c.id}`}
                      />
                      {needsReagentBasis && (
                        <button
                          type="button"
                          data-testid={`confirm-reagent-basis-${c.id}`}
                          onClick={() => openAndFocusReagentBasis(c.id)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] hover:bg-[#FEF3C7] text-[10.5px] font-medium whitespace-nowrap cursor-pointer"
                          title={
                            reqResult.reason ||
                            'Bottle hydration/assay confirmation required to compute salt mass or stock aliquot'
                          }
                        >
                          ⚠ Confirm reagent basis →
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="p-2 text-right">
                    <CalculatedCell
                      result={r.offeredMetalMg}
                      precisionKind="mass_mg"
                      label={`${c.elementSymbol} Offered Metal Mass`}
                    />
                  </td>
                  <td className="p-2 text-right">
                    <CalculatedCell
                      result={r.preparedMetalMg}
                      precisionKind="mass_mg"
                      label={`${c.elementSymbol} Prepared Metal Mass`}
                    />
                  </td>
                  <td className="p-2 text-right">
                    <div className="inline-flex items-center gap-1 justify-end">
                      <CalculatedCell
                        result={feedComp.molarRatio}
                        precisionKind="ratio"
                        label={`${c.elementSymbol} Offered Molar Ratio`}
                      />
                      <span className="text-[#94A3B8]">/</span>
                      <CalculatedCell
                        result={feedComp.massRatio}
                        precisionKind="ratio"
                        label={`${c.elementSymbol} Offered Mass Ratio`}
                      />
                    </div>
                    <div className="text-[10px] text-[#475569] mt-0.5 space-y-0.5">
                      <div>
                        Metal-only wt%:{' '}
                        <CalculatedCell
                          result={asPercentage(
                            feedComp.massFraction,
                            '% metal-only mass'
                          )}
                          precisionKind="pct"
                          label={`${c.elementSymbol} Metal-Only wt%`}
                        />
                      </div>
                      <div>
                        Metal+support wt%:{' '}
                        <CalculatedCell
                          result={feedComp.loading}
                          precisionKind="pct"
                          label={`${c.elementSymbol} Metal + Support wt%`}
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Full-width reagent-basis strips rendered outside horizontal table scroller */}
      <div className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB]">
        {plan.rows.map((r) => {
          const c = r.component;
          const q = c.precursorQuantityBasis ?? {
            compositionRoute: 'unspecified' as const,
            compositionFraction: null,
            metalAtomsPerFormulaUnit: null,
            identityConfirmed: false,
            compositionSource: '',
          };
          const editQ = (patch: Partial<typeof q>) =>
            editComp(c.id, { precursorQuantityBasis: { ...q, ...patch } });
          const isBasisExpanded = Boolean(basisExpandedByComp[c.id]);

          return (
            <div key={`basis-${c.id}`} className="bg-[#FAFBFC] px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setBasisExpandedByComp((prev) => ({
                      ...prev,
                      [c.id]: !isBasisExpanded,
                    }))
                  }
                  aria-expanded={isBasisExpanded}
                  className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#374151] hover:text-[#111827] cursor-pointer"
                >
                  <span className="font-mono text-[10px]">
                    {isBasisExpanded ? '▾' : '▸'}
                  </span>
                  <span>{c.elementSymbol} reagent basis / source</span>
                  {q.identityConfirmed ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-mono text-[10.5px]">
                      ✓ Confirmed:{' '}
                      {c.precursorSnapshot?.precursorData?.formula ?? 'bottle'}
                      {q.compositionFraction !== null
                        ? ` · assay ${q.compositionFraction}`
                        : ''}
                      {q.compositionSource.trim()
                        ? ` · ${q.compositionSource.trim()}`
                        : ''}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[10.5px]">
                      Bottle confirmation required
                    </span>
                  )}
                </button>
                <span className="font-mono text-[10.5px] text-[#6B7280] whitespace-nowrap">
                  MW{' '}
                  {c.precursorSnapshot?.precursorData?.molarMass.value ?? '—'}{' '}
                  g/mol · M {c.atomicWeightGPerMol ?? '—'} g/mol
                </span>
              </div>

              {isBasisExpanded && (
                <div className="mt-2 pt-2 border-t border-[#E5E7EB] flex flex-wrap items-end gap-2.5">
                  {c.precursorForm === 'stock_solution' ? (
                    <ScientificNumber
                      label={`${c.elementSymbol} stock ppm metal`}
                      value={c.stockSolutionConcPpm}
                      onChange={(v) =>
                        editComp(c.id, { stockSolutionConcPpm: v })
                      }
                    />
                  ) : (
                    <>
                      <ScientificNumber
                        label={`${c.elementSymbol} metal atoms / formula`}
                        value={q.metalAtomsPerFormulaUnit}
                        onChange={(v) =>
                          editQ({ metalAtomsPerFormulaUnit: v })
                        }
                      />
                      <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563]">
                        <span className="font-medium">Assay meaning</span>
                        <select
                          aria-label={`${c.elementSymbol} assay route`}
                          className={selectClass}
                          value={q.compositionRoute}
                          onChange={(e) =>
                            editQ({
                              compositionRoute: e.target
                                .value as typeof q.compositionRoute,
                            })
                          }
                        >
                          <option value="unspecified">Select meaning</option>
                          <option value="identity_purity">
                            Exact-identity purity
                          </option>
                          <option value="elemental_assay">
                            Direct elemental mass assay
                          </option>
                        </select>
                      </label>
                      <ScientificNumber
                        label={`${c.elementSymbol} composition fraction (0–1)`}
                        value={q.compositionFraction}
                        onChange={(v) => editQ({ compositionFraction: v })}
                      />
                    </>
                  )}
                  <label className="inline-flex flex-col gap-0.5 text-[11px] text-[#4B5563] min-w-[200px] flex-1 max-w-[280px]">
                    <span className="font-medium">Source / lot</span>
                    <input
                      aria-label={`${c.elementSymbol} composition source`}
                      className={`${selectClass} w-full`}
                      value={q.compositionSource}
                      placeholder="e.g., Sigma Lot MKBR1234V"
                      onChange={(e) =>
                        editQ({ compositionSource: e.target.value })
                      }
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 h-7 px-2 rounded-[4px] bg-white border border-[#D1D5DB] text-[11px] text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      data-reagent-confirm-id={c.id}
                      checked={q.identityConfirmed}
                      onChange={(e) =>
                        editQ({ identityConfirmed: e.target.checked })
                      }
                    />
                    <span>
                      Bottle identity / hydration matches{' '}
                      <strong className="font-mono">
                        {c.precursorSnapshot?.precursorData?.formula ??
                          'select precursor'}
                      </strong>
                    </span>
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function BalanceInputs({
  basis,
  onChange,
  hidePreparedVolume = false,
}: {
  basis: MetalBalanceBasis;
  onChange: (p: Partial<MetalBalanceBasis>) => void;
  hidePreparedVolume?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2.5 items-end text-[11px]">
      <label className="inline-flex flex-col gap-0.5 text-[#4B5563]">
        <span className="font-medium">Actual volume basis</span>
        <select
          aria-label="Actual volume basis"
          className={selectClass}
          value={basis.volumeMode}
          onChange={(e) =>
            onChange({
              volumeMode: e.target.value as MetalBalanceBasis['volumeMode'],
            })
          }
        >
          <option value="prepared">Prepared minus initial sample</option>
          <option value="adsorption">Recorded adsorption volume</option>
        </select>
      </label>
      {basis.volumeMode === 'prepared' &&
        (hidePreparedVolume ? (
          <div className="inline-flex flex-col gap-0.5 text-[#4B5563]">
            <span className="font-medium">Actual prepared (mL)</span>
            <span className="h-[28px] inline-flex items-center px-2 rounded-[4px] border border-[#E5E7EB] bg-[#F3F4F6] font-mono tabular-nums text-[#374151]">
              {basis.preparedVolumeMl ?? '—'} mL
              <span className="ml-1.5 text-[10px] font-sans text-[#6B7280]">
                (synced above)
              </span>
            </span>
          </div>
        ) : (
          <ScientificNumber
            label="Actual prepared (mL)"
            value={basis.preparedVolumeMl}
            onChange={(v) => onChange({ preparedVolumeMl: v })}
          />
        ))}
      <ScientificNumber
        label="Actual initial sample (mL)"
        value={basis.initialSampleMl}
        onChange={(v) => onChange({ initialSampleMl: v })}
      />
      <ScientificNumber
        label="Final before sample (mL)"
        value={basis.finalBeforeSampleMl}
        onChange={(v) => onChange({ finalBeforeSampleMl: v })}
      />
      <ScientificNumber
        label="Final sample (mL)"
        value={basis.finalSampleMl}
        onChange={(v) => onChange({ finalSampleMl: v })}
      />
      <label className="inline-flex flex-col gap-0.5 text-[#4B5563]">
        <span className="font-medium">ppm basis</span>
        <select
          aria-label="Actual concentration convention"
          className={selectClass}
          value={basis.concentrationConvention}
          onChange={(e) =>
            onChange({
              concentrationConvention: e.target
                .value as MetalBalanceBasis['concentrationConvention'],
            })
          }
        >
          <option value="unspecified">Unknown</option>
          <option value="mg_metal_L">mg metal/L</option>
          <option value="dilute_aqueous_ppm">Dilute aqueous ppm (ρ≈1)</option>
        </select>
      </label>
      <label className="inline-flex flex-col gap-0.5 text-[#4B5563]">
        <span className="font-medium">Filter sequence (µm)</span>
        <input
          aria-label="Analytical filter sequence"
          className={selectClass}
          value={basis.filterSequenceUm?.join(', ') ?? ''}
          placeholder="0.45 or 0.22 or 0.45, 0.22"
          onChange={(e) =>
            onChange({
              filterSequenceUm: e.target.value.trim()
                ? e.target.value.split(',').map(Number)
                : null,
            })
          }
        />
      </label>
      <label className="inline-flex flex-col gap-0.5 text-[#4B5563]">
        <span className="font-medium">Deviation</span>
        <input
          aria-label="Liquid boundary deviation"
          className={selectClass}
          value={basis.deviation}
          onChange={(e) => onChange({ deviation: e.target.value })}
        />
      </label>
      <label className="inline-flex flex-col gap-0.5 text-[#4B5563]">
        <span className="font-medium">Specimen state</span>
        <input
          aria-label="Specimen state"
          className={selectClass}
          value={basis.specimenState}
          onChange={(e) => onChange({ specimenState: e.target.value })}
        />
      </label>
      <div className="w-full flex flex-wrap items-center gap-3 pt-1 text-[#374151]">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={basis.equalVolumeNoTransfers}
            onChange={(e) =>
              onChange({ equalVolumeNoTransfers: e.target.checked })
            }
          />
          No intervening liquid change
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={basis.representativeDissolvedSample}
            onChange={(e) =>
              onChange({ representativeDissolvedSample: e.target.checked })
            }
          />
          Representative dissolved sample
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={basis.negligibleCompetingSinks}
            onChange={(e) =>
              onChange({ negligibleCompetingSinks: e.target.checked })
            }
          />
          Negligible competing sinks
        </label>
      </div>
    </div>
  );
}

export function ScientificResultsTable({
  experiment,
  onUpdateBatch,
  onJumpToTrials,
  onOpenPairModal,
}: {
  experiment: Experiment;
  onUpdateBatch?: (p: Partial<BatchConfiguration>) => void;
  onJumpToTrials?: (trialId: string) => void;
  onOpenPairModal?: (trialId: string, componentId: string) => void;
}) {
  const batch = experiment.batch;
  const matrix = buildTrialComponentResultMatrix(experiment);
  const results = buildScientificTrialResults(
    experiment,
    matrix,
    buildIntegratedTrialMeasurementRows(experiment)
  );
  if (!onUpdateBatch && !results.some((r) => r.basis)) return null;

  const activeTrials = (batch.trials ?? []).filter(
    (t) => t.status === 'Active'
  );

  return (
    <section
      aria-label="Calculated synthesis results"
      className="border border-[#E5E7EB] rounded-[6px] bg-white text-xs overflow-hidden"
    >
      <div className="px-3 py-2 font-semibold bg-[#F8FAFC] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-[#111827]">
        <span>
          Solution-depletion results · primary wt% = metal + support · reference{' '}
          {batch.metalComponents?.find(
            (c) => c.id === batch.scientificPlanningBasis?.referenceComponentId
          )?.elementSymbol ?? 'unassigned'}
        </span>
        <span className="font-normal text-[11px] text-[#6B7280]">
          Liquid-boundary &amp; bench inputs synced read-only from 2. Trials &amp; Bench
        </span>
      </div>

      {/* Read-only Trial Execution & Liquid-Boundary Summary bound directly to 3. Trials (F-06) */}
      {onUpdateBatch && activeTrials.length > 0 && (
        <div className="divide-y divide-[#E5E7EB] border-b border-[#E5E7EB] bg-[#FAFBFC]">
          {activeTrials.map((t) => {
            const b = t.metalBalanceBasis ?? defaultBalanceBasis();
            const ppmBasisLabel =
              b.concentrationConvention === 'mg_metal_L'
                ? 'mg/L'
                : b.concentrationConvention === 'dilute_aqueous_ppm'
                  ? 'ppm (ρ≈1)'
                  : 'basis unset';
            return (
              <div
                key={t.id}
                className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[#374151]">
                  <strong className="font-mono text-[#111827]">
                    {t.trialLabel}
                  </strong>
                  <span className="font-mono tabular-nums">
                    Support:{' '}
                    <span className="text-[#111827]">
                      {formatLabDisplayNumber(t.supportMassG, 'salt_mass')} g
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {b.volumeMode === 'prepared' ? 'Vprep' : 'Vads'}:{' '}
                    <span className="text-[#111827]">
                      {formatLabDisplayNumber(
                        b.volumeMode === 'prepared'
                          ? b.preparedVolumeMl
                          : t.solutionVolumeMl,
                        'volume'
                      )}{' '}
                      mL
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    Init samp:{' '}
                    <span className="text-[#111827]">
                      {formatLabDisplayNumber(b.initialSampleMl, 'volume')} mL
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    Basis: <span className="text-[#111827]">{ppmBasisLabel}</span>
                  </span>
                  {b.filterSequenceUm && b.filterSequenceUm.length > 0 && (
                    <span className="font-mono tabular-nums">
                      Filter: {b.filterSequenceUm.join(', ')} µm
                    </span>
                  )}
                  {(t.temperatureC != null ||
                    t.contactTimeMin != null ||
                    t.agitationRpm != null) && (
                    <span className="font-mono tabular-nums text-[#4B5563]">
                      {[
                        t.temperatureC != null ? `${t.temperatureC}°C` : null,
                        t.contactTimeMin != null
                          ? `${t.contactTimeMin} min`
                          : null,
                        t.agitationRpm != null
                          ? `${t.agitationRpm} RPM`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </div>
                {onJumpToTrials && (
                  <button
                    type="button"
                    onClick={() => onJumpToTrials(t.id)}
                    className="text-[11px] font-medium text-[#0F52BA] hover:underline shrink-0 cursor-pointer"
                  >
                    Edit in 2. Trials &amp; Bench →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className={tableHeaderBandClass}>
            <tr>
              {[
                'Trial / metal',
                'Vads mL',
                'Remaining mL',
                'Actual SL m²/L',
                'Apparent mg',
                'Removal %',
                'Inferred mg',
                'µmol',
                'Γ µmol/m²',
                'Metal+support wt%',
                'Support-only %',
                'Initial mol/mol',
                'Initial g/g',
                'Uptake mol/mol',
                'Uptake g/g',
              ]
                .filter((_, i) => onUpdateBatch || i < 11)
                .map((x, idx) => (
                  <th
                    key={x}
                    className={`py-2 px-1.5 whitespace-nowrap ${
                      idx === 0 ? 'text-left' : 'text-right'
                    }`}
                  >
                    {x}
                  </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const precisions: LabPrecisionKind[] = [
                'volume',
                'volume',
                'surface_loading',
                'mass_mg',
                'pct',
                'mass_mg',
                'amount',
                'density',
                'pct',
                'pct',
                'ratio',
                'ratio',
                'ratio',
                'ratio',
              ];
              const cInit = r.row.initialSummary.mean;
              const cFinal = r.row.finalSummary.mean;
              const removalReady =
                r.row.verifiedDeltaConcStatus === 'ready' &&
                r.row.initialSummary.status === 'ready' &&
                r.row.finalSummary.status === 'ready' &&
                cInit !== null &&
                cFinal !== null &&
                Number.isFinite(cInit) &&
                Number.isFinite(cFinal) &&
                cInit > 0;
              const removalPct = removalReady
                ? ((cInit - cFinal) / cInit) * 100
                : null;
              const removalTitle =
                removalPct !== null
                  ? `Exact: ${String(removalPct)}% ((C_i − C_f) / C_i × 100)`
                  : r.row.verifiedDeltaConcReason ??
                    (cInit !== null && cInit <= 0
                      ? 'Initial concentration C_i must be greater than 0'
                      : 'Unverified or incomplete C_i / C_f pair');
              const isPairingBlocked =
                r.row.verifiedDeltaConcStatus === 'distinct_samples';
              return (
                <tr
                  key={r.row.rowKey}
                  className={`${tableRowDenseClass} align-top hover:bg-[#F8FAFC]/60`}
                >
                  <td className="p-1.5">
                    <div className="font-medium text-[#111827]">
                      {r.row.trialLabel} · {r.row.elementSymbol}
                    </div>
                    <div className="max-w-56 text-[10px] text-[#6B7280]">
                      {r.apparent.reason ||
                        r.inferredMass.reason ||
                        r.density.reason ||
                        r.composition.loading.reason}
                    </div>
                    {isPairingBlocked && onOpenPairModal && (
                      <button
                        type="button"
                        data-testid={`sci-pair-ci-cf-${r.row.trialId}-${r.row.componentId}`}
                        onClick={() =>
                          onOpenPairModal(r.row.trialId, r.row.componentId)
                        }
                        className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#0F52BA] hover:bg-[#DBEAFE] text-[10.5px] font-medium cursor-pointer"
                      >
                        Pair C_i / C_f →
                      </button>
                    )}
                    {onUpdateBatch && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[10px] text-[#4B5563] hover:text-[#111827]">
                          Executed precursor
                        </summary>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {(['precursorMassG', 'stockAliquotMl'] as const).map(
                            (key) => {
                              const trial = batch.trials!.find(
                                (t) => t.id === r.row.trialId
                              )!;
                              const record = trial.componentRecords.find(
                                (c) => c.componentId === r.row.componentId
                              )!;
                              const execution = record.preparationExecution ?? {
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
                                      trials: batch.trials!.map((t) =>
                                        t.id === trial.id
                                          ? {
                                              ...t,
                                              componentRecords:
                                                t.componentRecords.map((c) =>
                                                  c.componentId ===
                                                  record.componentId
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
                        </div>
                      </details>
                    )}
                    {onUpdateBatch && (
                      <NativeMetalAssessmentInput
                        element={r.row.elementSymbol}
                        basis={
                          batch.trials!.find((t) => t.id === r.row.trialId)!
                            .metalBalanceBasis ?? defaultBalanceBasis()
                        }
                        onChange={(patch) =>
                          onUpdateBatch({
                            trials: batch.trials!.map((t) =>
                              t.id === r.row.trialId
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
                    )}
                  </td>
                  {[
                    r.volumes.adsorption,
                    r.volumes.remaining,
                    r.actualSurfaceLoading,
                    r.apparent,
                    null,
                    r.inferredMass,
                    r.amount,
                    r.density,
                    r.composition.loading,
                    r.supportLoading,
                    r.initialComposition.molarRatio,
                    r.initialComposition.massRatio,
                    r.composition.molarRatio,
                    r.composition.massRatio,
                  ]
                    .filter((_, i) => onUpdateBatch || i < 10)
                    .map((v, i) => {
                      const colLabels = [
                        'Adsorption Volume (V_ads)',
                        'Remaining Volume',
                        'Actual Surface Loading (SL)',
                        'Apparent Metal Removed',
                        'Apparent Removal %',
                        'Inferred Uptake Mass',
                        'Molar Uptake (µmol)',
                        'Surface Density (Γ)',
                        'Metal + Support wt%',
                        'Support-Only Loading %',
                        'Initial Molar Ratio',
                        'Initial Mass Ratio',
                        'Uptake Molar Ratio',
                        'Uptake Mass Ratio',
                      ];
                      return (
                        <td
                          key={i}
                          className="p-1.5 whitespace-nowrap text-right font-mono tabular-nums"
                        >
                          {i === 4 ? (
                            <FormulaInspect
                              label={`${r.row.trialLabel} · ${r.row.elementSymbol} Removal %`}
                              equation="Removal % = ((C_i − C_f) / C_i) × 100"
                              inputs={[
                                `C_i = ${cInit !== null ? String(cInit) : '—'} ${r.row.initialSummary.unit || ''}`.trim(),
                                `C_f = ${cFinal !== null ? String(cFinal) : '—'} ${r.row.finalSummary.unit || ''}`.trim(),
                                `Pairing status: ${r.row.verifiedDeltaConcStatus}`,
                              ]}
                              exactValue={removalPct}
                              unit="%"
                              unavailableReason={removalTitle}
                              testId={`removal-pct-${r.row.trialId}-${r.row.componentId}`}
                              className={`px-1.5 py-0.5 rounded-[3px] bg-[#F8FAFC] border border-transparent hover:border-[#E2E8F0] justify-end ${
                                removalPct !== null
                                  ? 'text-[#0F172A] font-medium'
                                  : 'text-[#64748B]'
                              }`}
                            >
                              <span>
                                {removalPct !== null
                                  ? `${removalPct.toFixed(1)}%`
                                  : '—'}
                              </span>
                            </FormulaInspect>
                          ) : (
                            v && (
                              <CalculatedCell
                                result={v}
                                precisionKind={precisions[i] ?? 'default'}
                                label={`${r.row.trialLabel} · ${r.row.elementSymbol} ${colLabels[i]}`}
                                testId={
                                  i === 0
                                    ? `fx-res-vads-${r.row.trialId}-${r.row.componentId}`
                                    : i === 2
                                      ? `fx-res-sl-${r.row.trialId}-${r.row.componentId}`
                                      : i === 7
                                        ? `fx-res-gamma-${r.row.trialId}-${r.row.componentId}`
                                        : i === 8
                                          ? `fx-res-wtpct-${r.row.trialId}-${r.row.componentId}`
                                          : undefined
                                }
                              />
                            )
                          )}
                          {i === 13 && (
                          <div className="text-[10px] text-[#4B5563] mt-0.5 space-y-0.5">
                            <div>
                              Metal-only wt%:{' '}
                              <CalculatedCell
                                result={asPercentage(
                                  r.composition.massFraction,
                                  '% metal-only mass'
                                )}
                                precisionKind="pct"
                              />
                            </div>
                            <div>
                              mol%:{' '}
                              <CalculatedCell
                                result={asPercentage(
                                  r.composition.amountFraction,
                                  '% metal-only amount'
                                )}
                                precisionKind="pct"
                              />
                            </div>
                          </div>
                        )}
                      </td>
                      );
                    })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!onUpdateBatch && (
        <div className="overflow-x-auto border-t border-[#E5E7EB]">
          <table className="w-full">
            <thead className={tableHeaderBandClass}>
              <tr>
                {[
                  'Trial / metal',
                  'Initial mol/mol',
                  'Initial g/g',
                  'Uptake mol/mol',
                  'Uptake g/g',
                  'Metal-only wt%',
                  'Metal-only mol%',
                ].map((h, idx) => (
                  <th
                    key={h}
                    className={`py-2 px-1.5 whitespace-nowrap ${
                      idx === 0 ? 'text-left' : 'text-right'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.row.rowKey} className={tableRowDenseClass}>
                  <td className="p-1.5 text-[#0F172A]">
                    {r.row.trialLabel} · {r.row.elementSymbol}
                  </td>
                  {[
                    r.initialComposition.molarRatio,
                    r.initialComposition.massRatio,
                    r.composition.molarRatio,
                    r.composition.massRatio,
                    asPercentage(
                      r.composition.massFraction,
                      '% metal-only mass'
                    ),
                    asPercentage(
                      r.composition.amountFraction,
                      '% metal-only amount'
                    ),
                  ].map((v, i) => (
                    <td key={i} className="p-1.5 text-right font-mono tabular-nums">
                      <CalculatedCell
                        result={v}
                        precisionKind={i < 4 ? 'ratio' : 'pct'}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
