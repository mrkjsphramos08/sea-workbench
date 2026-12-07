'use client';
import React from 'react';
import type { BatchConfiguration, Experiment, MetalBalanceBasis, ScientificPlanningBasis } from '../../domain/models/types';
import { buildScientificPlan, buildScientificTrialResults, defaultBalanceBasis, defaultPlanningBasis, effectiveBet } from '../../domain/synthesis/scientificModelProjection';
import { buildIntegratedTrialMeasurementRows, buildTrialComponentResultMatrix } from '../../domain/synthesis/synthesisWorksheetEngine';
import type { ModelValue } from '../../domain/calculations/synthesisModels';
import { asPercentage } from '../../domain/calculations/synthesisModels';
import { formatScientificNumber } from '../../domain/calculations/numericValidation';
import { inputBaseClass, NumericInput } from '../../components/ui/Primitives';

export function ScientificNumber({ label, value, onChange }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void }) {
  return <label className="inline-flex flex-col gap-0.5 text-[11px] text-slate-600">{label}<span className="w-28"><NumericInput ariaLabel={label} value={value ?? null} onChange={onChange} compact /></span></label>;
}
export function CalculatedCell({ result }: { result: ModelValue }) {
  return <span title={result.reason || `${result.equation}\n${result.inputRefs.join('; ')}`} className={result.value === null ? 'text-slate-500' : 'tabular-nums text-blue-800'}>{result.value === null ? <span aria-label={`Unavailable: ${result.reason}`} className="text-[11px]">—</span> : formatScientificNumber(result.value, 5)}</span>;
}
const selectClass = `${inputBaseClass} h-7 text-[11px] max-w-52`;

export function NativeMetalAssessmentInput({ basis, element, onChange }: { basis: MetalBalanceBasis; element: string; onChange: (patch: Partial<MetalBalanceBasis>) => void }) {
  const assessment = basis.nativeMetalAssessment?.[element] ?? { conclusion: 'unresolved' as const, source: '' };
  const update = (patch: Partial<typeof assessment>) => onChange({ nativeMetalAssessment: { ...basis.nativeMetalAssessment, [element]: { ...assessment, ...patch } } });
  return <details className="mt-1 text-[11px]">
    <summary className="cursor-pointer">Native {element} assessment</summary>
    <div className="flex flex-wrap items-end gap-2 p-1">
      <label>Support contribution<select aria-label={`${element} native-metal assessment`} className={selectClass} value={assessment.conclusion} onChange={e => update({ conclusion: e.target.value as typeof assessment.conclusion })}>
        <option value="unresolved">Unknown / evidence insufficient</option>
        <option value="negligible_supported">Supported negligible contribution</option>
        <option value="known_risk">Known native-metal risk</option>
        <option value="absent">Documented absence</option>
      </select></label>
      <label>Evidence / control / source (or absence)<textarea aria-label={`${element} native-metal evidence`} className={`${inputBaseClass} text-[11px] w-64`} rows={2} placeholder="Control result, method, support lot and source; state when evidence is absent" value={assessment.source} onChange={e => update({ source: e.target.value })}/></label>
    </div>
    <p className="text-slate-600">Unknown or known risk blocks new-metal attribution on at-risk supports. Negligible / absent requires supporting evidence. Apparent removal stays available; no native-metal subtraction is applied.</p>
  </details>;
}

export function ScientificPlanWorksheet({ experiment, onUpdateBatch }: { experiment: Experiment; onUpdateBatch: (p: Partial<BatchConfiguration>) => void }) {
  const batch = experiment.batch;
  const plan = buildScientificPlan(batch);
  const p = plan.basis;
  const update = (patch: Partial<ScientificPlanningBasis>) => onUpdateBatch({ scientificPlanningBasis: { ...p, ...patch } });
  const comps = batch.metalComponents ?? [];
  const editComp = (id: string, patch: Partial<(typeof comps)[number]>) => onUpdateBatch({ metalComponents: comps.map(c => c.id === id ? { ...c, ...patch } : c) });
  return <section aria-label="Scientific preparation worksheet" className="rounded border border-slate-300 bg-white text-xs">
    <div className="flex flex-wrap items-end gap-2 p-2 bg-slate-50 border-b">
      {!batch.scientificPlanningBasis && <button className="border rounded px-2 h-7 text-blue-800" onClick={() => update(defaultPlanningBasis(batch))}>Set preparation basis</button>}
      <label>Solve <select aria-label="Solve direction" className={selectClass} value={p.solveFor} onChange={e => update({ solveFor: e.target.value as ScientificPlanningBasis['solveFor'] })}><option value="surface_loading">Surface loading</option><option value="support_mass">Support mass</option><option value="adsorption_volume">Adsorption volume</option></select></label>
      <ScientificNumber label="Support (g)" value={batch.plannedSupportMassG} onChange={v => onUpdateBatch({ plannedSupportMassG: v })} />
      <label>Volume basis <select aria-label="Plan volume basis" className={selectClass} value={p.volumeMode} onChange={e => update({ volumeMode: e.target.value as ScientificPlanningBasis['volumeMode'] })}><option value="prepared">Final prepared</option><option value="adsorption">After initial sample</option><option value="pre_stock">Before stock (one stock)</option></select></label>
      <ScientificNumber label={p.volumeMode === 'adsorption' ? 'Plan adsorption (mL)' : p.volumeMode === 'pre_stock' ? 'Before stock (mL)' : 'Prepared (mL)'} value={p.volumeMode === 'adsorption' ? batch.plannedSolutionVolumeMl : p.preparedVolumeMl} onChange={v => p.volumeMode === 'adsorption' ? onUpdateBatch({ plannedSolutionVolumeMl: v }) : update({ preparedVolumeMl: v })} />
      <ScientificNumber label="Initial sample (mL)" value={p.initialSampleMl} onChange={v => update({ initialSampleMl: v })} />
      <ScientificNumber label="Target SL (m²/L)" value={batch.plannedSurfaceLoadingM2L} onChange={v => onUpdateBatch({ plannedSurfaceLoadingM2L: v })} />
      <ScientificNumber label="Measured lot BET (m²/g)" value={batch.supportBatchInstance?.measuredBetSurfaceAreaM2G} onChange={v => onUpdateBatch({ supportBatchInstance: { ...batch.supportBatchInstance!, measuredBetSurfaceAreaM2G: v } })}/>
      <span>Plan BET {formatScientificNumber(p.planBetM2G, 2)} m²/g · {p.planBetSource}<br/>Current {formatScientificNumber(effectiveBet(batch), 2)} m²/g <button className="underline text-blue-700" onClick={() => update({ planBetM2G: effectiveBet(batch), planBetSource: batch.supportBatchInstance?.measuredBetSurfaceAreaM2G != null ? 'measured lot' : 'supplier snapshot' })}>Revise plan with current BET</button></span>
    </div>
    <div className="flex flex-wrap gap-4 p-2 border-b"><span>Required support (g): <CalculatedCell result={plan.sizing.mass}/></span><span>Adsorption (mL): <CalculatedCell result={plan.sizing.volume}/></span><span>SL (m²/L): <CalculatedCell result={plan.sizing.surfaceLoading}/></span></div>
    <div className="flex flex-wrap items-end gap-2 p-2">
      <label>Target <select aria-label="Target mode" className={selectClass} value={p.targetMode} onChange={e => update({ targetMode: e.target.value as ScientificPlanningBasis['targetMode'] })}><option value="elemental_concentration">Elemental ppm</option><option value="individual_density">Individual offered Γ</option><option value="combined_density">Combined offered Γ / molar ratios</option></select></label>
      {p.targetMode === 'combined_density' && <ScientificNumber label="Combined offered Γ (µmol/m²)" value={p.combinedDensityUmolM2} onChange={v => update({ combinedDensityUmolM2: v })}/>}
      <label>Reference <select aria-label="Reference component" className={selectClass} value={p.referenceComponentId ?? ''} onChange={e => update({ referenceComponentId: e.target.value || null })}><option value="">Select</option>{comps.map(c => <option key={c.id} value={c.id}>{c.elementSymbol} ({c.id})</option>)}</select></label>
      <label>Mode <select aria-label="SEA mode" className={selectClass} value={p.synthesisMode} onChange={e => update({ synthesisMode: e.target.value as ScientificPlanningBasis['synthesisMode'] })}><option value="simultaneous">Simultaneous (proposed for mixtures)</option><option value="sequential">Sequential — step evidence required</option></select></label>
      <label>ppm basis <select aria-label="Plan concentration convention" className={selectClass} value={p.concentrationConvention} onChange={e => update({ concentrationConvention: e.target.value as ScientificPlanningBasis['concentrationConvention'] })}><option value="unspecified">Unknown</option><option value="mg_metal_L">mg metal/L</option><option value="dilute_aqueous_ppm">Dilute aqueous ppm (ρ≈1 kg/L)</option></select></label>
      {p.volumeMode === 'pre_stock' && <label><input type="checkbox" checked={p.additiveVolumes} onChange={e => update({ additiveVolumes: e.target.checked })}/> Additive dilute volumes</label>}
      <ScientificNumber label="Bulk preparation pH" value={p.bulkPreparationPh} onChange={v => update({ bulkPreparationPh: v })}/>
    </div>
    <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="bg-slate-50 text-left"><tr>{['Metal / preparation','Elemental ppm','Offered Γ µmol/m²','Molar ratio to reference','Required salt g / stock mL','Offered metal mg','Prepared metal mg','Offered molar / mass ratio'].map(h => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{plan.rows.map(r => {
      const c = r.component;
      const q = c.precursorQuantityBasis ?? { compositionRoute: 'unspecified' as const, compositionFraction: null, metalAtomsPerFormulaUnit: null, identityConfirmed: false, compositionSource: '' };
      const editQ = (patch: Partial<typeof q>) => editComp(c.id, { precursorQuantityBasis: { ...q, ...patch } });
      return <React.Fragment key={c.id}><tr className="border-t align-top"><td className="p-2"><strong>{c.elementSymbol}</strong> <select aria-label={`${c.elementSymbol} preparation form`} className={selectClass} value={c.precursorForm} onChange={e => editComp(c.id, { precursorForm: e.target.value as typeof c.precursorForm })}><option value="solid_salt">Solid</option><option value="stock_solution">Stock</option><option value="unspecified">Unknown</option></select></td>
        <td><ScientificNumber label={`${c.elementSymbol} target ppm metal`} value={c.plannedInitialConcPpm} onChange={v => editComp(c.id, { plannedInitialConcPpm: v })}/><div>Calculated mg metal/L: <CalculatedCell result={r.concentration}/></div></td>
        <td><ScientificNumber label={`${c.elementSymbol} offered Γ (µmol/m²)`} value={c.plannedSurfaceDensityUmolM2} onChange={v => editComp(c.id, { plannedSurfaceDensityUmolM2: v })}/></td>
        <td>{c.id === p.referenceComponentId ? <span className="p-2" title="Reference component ratio">1 (reference)</span> : <ScientificNumber label={`${c.elementSymbol} molar ratio`} value={c.id === p.referenceComponentId ? 1 : c.targetRatioWrtM1} onChange={v => editComp(c.id, { targetRatioWrtM1: v })}/>}</td>
        <td className="p-2"><CalculatedCell result={c.precursorForm === 'stock_solution' ? r.stockAliquotMl : r.saltMassG}/></td><td className="p-2"><CalculatedCell result={r.offeredMetalMg}/></td><td className="p-2"><CalculatedCell result={r.preparedMetalMg}/></td><td className="p-2"><CalculatedCell result={plan.feedComposition.find(x => x.id === c.id)!.molarRatio}/> / <CalculatedCell result={plan.feedComposition.find(x => x.id === c.id)!.massRatio}/><div className="text-[10px] text-slate-600">Metal-only wt%: <CalculatedCell result={asPercentage(plan.feedComposition.find(x => x.id === c.id)!.massFraction, '% metal-only mass')}/><br/>Metal+support wt%: <CalculatedCell result={plan.feedComposition.find(x => x.id === c.id)!.loading}/></div></td></tr>
        <tr><td colSpan={8}><details className="px-2 pb-2"><summary className="cursor-pointer text-slate-600">{c.elementSymbol} reagent basis / source</summary><div className="flex flex-wrap items-end gap-2 p-1">
          {c.precursorForm === 'stock_solution' ? <ScientificNumber label={`${c.elementSymbol} stock ppm metal`} value={c.stockSolutionConcPpm} onChange={v => editComp(c.id, { stockSolutionConcPpm: v })}/> : <>
          <ScientificNumber label={`${c.elementSymbol} metal atoms / formula`} value={q.metalAtomsPerFormulaUnit} onChange={v => editQ({ metalAtomsPerFormulaUnit: v })}/>
          <label>Assay meaning <select aria-label={`${c.elementSymbol} assay route`} className={selectClass} value={q.compositionRoute} onChange={e => editQ({ compositionRoute: e.target.value as typeof q.compositionRoute })}><option value="unspecified">Select meaning</option><option value="identity_purity">Exact-identity purity</option><option value="elemental_assay">Direct elemental mass assay</option></select></label><ScientificNumber label={`${c.elementSymbol} composition fraction (0–1)`} value={q.compositionFraction} onChange={v => editQ({ compositionFraction: v })}/></>}
          <label>Source / lot<input aria-label={`${c.elementSymbol} composition source`} className={selectClass} value={q.compositionSource} onChange={e => editQ({ compositionSource: e.target.value })}/></label>
          <label><input type="checkbox" checked={q.identityConfirmed} onChange={e => editQ({ identityConfirmed: e.target.checked })}/> Bottle identity / hydration matches {c.precursorSnapshot?.precursorData?.formula ?? 'select precursor'}</label>
          <span>MW {c.precursorSnapshot?.precursorData?.molarMass.value ?? '—'} g/mol · M {c.atomicWeightGPerMol ?? '—'} g/mol</span>
        </div></details></td></tr></React.Fragment>;
    })}</tbody></table></div>
  </section>;
}

export function BalanceInputs({ basis, onChange }: { basis: MetalBalanceBasis; onChange: (p: Partial<MetalBalanceBasis>) => void }) {
  return <div className="flex flex-wrap gap-2 items-end text-[11px]">
    <label>Actual volume basis <select aria-label="Actual volume basis" className={selectClass} value={basis.volumeMode} onChange={e => onChange({ volumeMode: e.target.value as MetalBalanceBasis['volumeMode'] })}><option value="prepared">Prepared minus initial sample</option><option value="adsorption">Recorded adsorption volume</option></select></label>
    {basis.volumeMode === 'prepared' && <ScientificNumber label="Actual prepared (mL)" value={basis.preparedVolumeMl} onChange={v => onChange({ preparedVolumeMl: v })}/>}
    <ScientificNumber label="Actual initial sample (mL)" value={basis.initialSampleMl} onChange={v => onChange({ initialSampleMl: v })}/>
    <ScientificNumber label="Final before sample (mL)" value={basis.finalBeforeSampleMl} onChange={v => onChange({ finalBeforeSampleMl: v })}/>
    <ScientificNumber label="Final sample (mL)" value={basis.finalSampleMl} onChange={v => onChange({ finalSampleMl: v })}/>
    <label>ppm basis <select aria-label="Actual concentration convention" className={selectClass} value={basis.concentrationConvention} onChange={e => onChange({ concentrationConvention: e.target.value as MetalBalanceBasis['concentrationConvention'] })}><option value="unspecified">Unknown</option><option value="mg_metal_L">mg metal/L</option><option value="dilute_aqueous_ppm">Dilute aqueous ppm (ρ≈1)</option></select></label>
    <label><input type="checkbox" checked={basis.equalVolumeNoTransfers} onChange={e => onChange({ equalVolumeNoTransfers: e.target.checked })}/> No intervening liquid change</label>
    <label><input type="checkbox" checked={basis.representativeDissolvedSample} onChange={e => onChange({ representativeDissolvedSample: e.target.checked })}/> Representative dissolved sample</label>
    <label><input type="checkbox" checked={basis.negligibleCompetingSinks} onChange={e => onChange({ negligibleCompetingSinks: e.target.checked })}/> Negligible competing sinks</label>
    <label>Filter sequence (µm)<input aria-label="Analytical filter sequence" className={selectClass} value={basis.filterSequenceUm?.join(', ') ?? ''} placeholder="0.45 or 0.22 or 0.45, 0.22" onChange={e => onChange({ filterSequenceUm: e.target.value.trim() ? e.target.value.split(',').map(Number) : null })}/></label>
    <label>Deviation<input aria-label="Liquid boundary deviation" className={selectClass} value={basis.deviation} onChange={e => onChange({ deviation: e.target.value })}/></label>
    <label>Specimen state<input aria-label="Specimen state" className={selectClass} value={basis.specimenState} onChange={e => onChange({ specimenState: e.target.value })}/></label>
  </div>;
}

export function ScientificResultsTable({ experiment, onUpdateBatch }: { experiment: Experiment; onUpdateBatch?: (p: Partial<BatchConfiguration>) => void }) {
  const batch = experiment.batch;
  const matrix = buildTrialComponentResultMatrix(experiment);
  const results = buildScientificTrialResults(experiment, matrix, buildIntegratedTrialMeasurementRows(experiment));
  if (!onUpdateBatch && !results.some(r => r.basis)) return null;
  return <section aria-label="Calculated synthesis results" className="border rounded bg-white text-xs">
    <div className="px-2 py-1 font-semibold bg-slate-50">Solution-depletion results · primary wt% = metal + support · reference {batch.metalComponents?.find(c => c.id === batch.scientificPlanningBasis?.referenceComponentId)?.elementSymbol ?? 'unassigned'}</div>
    {onUpdateBatch && batch.trials?.filter(t => t.status === 'Active').map(t => {
      const b = t.metalBalanceBasis ?? defaultBalanceBasis();
      return <details key={t.id} className="p-2 border-t"><summary className="cursor-pointer">{t.trialLabel} · liquid boundary / analytical sampling</summary><ScientificNumber label="Actual support (g)" value={t.supportMassG} onChange={v => onUpdateBatch({ trials: batch.trials?.map(x => x.id === t.id ? { ...x, supportMassG: v } : x) })}/>{b.volumeMode === 'adsorption' && <ScientificNumber label="Actual adsorption (mL)" value={t.solutionVolumeMl} onChange={v => onUpdateBatch({ trials: batch.trials?.map(x => x.id === t.id ? { ...x, solutionVolumeMl: v } : x) })}/>}<BalanceInputs basis={b} onChange={patch => onUpdateBatch({ trials: batch.trials?.map(x => x.id === t.id ? { ...x, metalBalanceBasis: { ...b, ...patch } } : x) })}/></details>;
    })}
    <div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Trial / metal','Vads mL','Remaining mL','Actual SL m²/L','Apparent mg','Inferred mg','µmol','Γ µmol/m²','Metal+support wt%','Support-only %','Initial mol/mol','Initial g/g','Uptake mol/mol','Uptake g/g'].filter((_,i) => onUpdateBatch || i < 10).map(x => <th key={x} className="p-1 text-left">{x}</th>)}</tr></thead><tbody>{results.map(r => <tr key={r.row.rowKey} className="border-t align-top"><td className="p-1">{r.row.trialLabel} · {r.row.elementSymbol}<div className="max-w-48 text-[10px] text-slate-500">{r.apparent.reason || r.inferredMass.reason || r.density.reason || r.composition.loading.reason}</div>{onUpdateBatch && <details><summary className="cursor-pointer text-[10px]">Executed precursor</summary>{(['precursorMassG','stockAliquotMl'] as const).map(key => {
      const trial = batch.trials!.find(t => t.id === r.row.trialId)!;
      const record = trial.componentRecords.find(c => c.componentId === r.row.componentId)!;
      const execution = record.preparationExecution ?? { precursorMassG: null, stockAliquotMl: null };
      return <ScientificNumber key={key} label={key === 'precursorMassG' ? 'Actual precursor g' : 'Actual stock mL'} value={execution[key]} onChange={value => onUpdateBatch({ trials: batch.trials!.map(t => t.id === trial.id ? { ...t, componentRecords: t.componentRecords.map(c => c.componentId === record.componentId ? { ...c, preparationExecution: { ...execution, [key]: value } } : c) } : t) })}/>;
    })}</details>}{onUpdateBatch && <NativeMetalAssessmentInput element={r.row.elementSymbol} basis={batch.trials!.find(t => t.id === r.row.trialId)!.metalBalanceBasis ?? defaultBalanceBasis()} onChange={patch => onUpdateBatch({ trials: batch.trials!.map(t => t.id === r.row.trialId ? { ...t, metalBalanceBasis: { ...(t.metalBalanceBasis ?? defaultBalanceBasis()), ...patch } } : t) })}/>}</td>{[r.volumes.adsorption,r.volumes.remaining,r.actualSurfaceLoading,r.apparent,r.inferredMass,r.amount,r.density,r.composition.loading,r.supportLoading,r.initialComposition.molarRatio,r.initialComposition.massRatio,r.composition.molarRatio,r.composition.massRatio].filter((_,i) => onUpdateBatch || i < 9).map((v,i) => <td key={i} className="p-1"><CalculatedCell result={v}/>{i === 12 && <div className="text-[10px] text-slate-600">Metal-only wt%: <CalculatedCell result={asPercentage(r.composition.massFraction, '% metal-only mass')}/><br/>mol%: <CalculatedCell result={asPercentage(r.composition.amountFraction, '% metal-only amount')}/></div>}</td>)}</tr>)}</tbody></table></div>
    {!onUpdateBatch && <div className="overflow-x-auto border-t"><table className="w-full"><thead><tr>{['Trial / metal','Initial mol/mol','Initial g/g','Uptake mol/mol','Uptake g/g','Metal-only wt%','Metal-only mol%'].map(h => <th key={h} className="p-1 text-left">{h}</th>)}</tr></thead><tbody>{results.map(r => <tr key={r.row.rowKey} className="border-t"><td className="p-1">{r.row.trialLabel} · {r.row.elementSymbol}</td>{[r.initialComposition.molarRatio,r.initialComposition.massRatio,r.composition.molarRatio,r.composition.massRatio,asPercentage(r.composition.massFraction,'% metal-only mass'),asPercentage(r.composition.amountFraction,'% metal-only amount')].map((v,i) => <td key={i} className="p-1"><CalculatedCell result={v}/></td>)}</tr>)}</tbody></table></div>}
  </section>;
}
