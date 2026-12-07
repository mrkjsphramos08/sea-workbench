'use client';
import React from 'react';
import type { Experiment, SurveyDataset, SurveyMeasurement } from '../../domain/models/types';
import { buildSurveyScientificResults } from '../../domain/synthesis/surveyScientificProjection';
import { defaultBalanceBasis } from '../../domain/synthesis/scientificModelProjection';
import { BalanceInputs, CalculatedCell, NativeMetalAssessmentInput } from '../batch-synthesis/ScientificWorksheet';

export function ScientificSurveyWorksheet({ experiment, dataset, onUpdateRow }: { experiment: Experiment; dataset: SurveyDataset; onUpdateRow: (id: string, patch: Partial<SurveyMeasurement>) => void }) {
  if (dataset.mode !== 'uptake') return null;
  const results = buildSurveyScientificResults(experiment, dataset);
  return <section aria-label="Survey calculated uptake" className="border rounded bg-white text-xs">
    <div className="bg-slate-50 px-2 py-1 font-semibold">Live inferred survey density · recorded values remain in the worksheet</div>
    <div className="overflow-x-auto"><table className="w-full"><thead><tr>{['Sample / boundary','Apparent mg','Inferred mg','Γ µmol/m²','Remaining mL'].map(h => <th className="text-left p-1" key={h}>{h}</th>)}</tr></thead><tbody>{results.map(r => <React.Fragment key={r.source.id}><tr className="border-t align-top"><td className="p-1"><details><summary className="cursor-pointer">{r.source.sampleId} · sampling basis</summary><BalanceInputs basis={r.source.metalBalanceBasis ?? defaultBalanceBasis()} onChange={p => onUpdateRow(r.source.id, { metalBalanceBasis: { ...(r.source.metalBalanceBasis ?? defaultBalanceBasis()), ...p } })}/><NativeMetalAssessmentInput element={dataset.precursorSnapshot?.precursorData?.metalIdentity ?? "Unknown"} basis={r.source.metalBalanceBasis ?? defaultBalanceBasis()} onChange={p => onUpdateRow(r.source.id, { metalBalanceBasis: { ...(r.source.metalBalanceBasis ?? defaultBalanceBasis()), ...p } })}/></details></td>{[r.apparent,r.inferredMass,r.density,r.volumes.remaining].map((v,i) => <td key={i} className="p-1"><CalculatedCell result={v}/></td>)}</tr></React.Fragment>)}</tbody></table></div>
  </section>;
}
