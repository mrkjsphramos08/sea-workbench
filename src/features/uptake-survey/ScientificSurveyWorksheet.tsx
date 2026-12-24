'use client';
import React, { useState } from 'react';
import type {
  Experiment,
  SurveyDataset,
  SurveyMeasurement,
} from '../../domain/models/types';
import { buildSurveyScientificResults } from '../../domain/synthesis/surveyScientificProjection';
import { defaultBalanceBasis } from '../../domain/synthesis/scientificModelProjection';
import {
  BalanceInputs,
  CalculatedCell,
  NativeMetalAssessmentInput,
} from '../batch-synthesis/ScientificWorksheet';

export function ScientificSurveyWorksheet({
  experiment,
  dataset,
  onUpdateRow,
}: {
  experiment: Experiment;
  dataset: SurveyDataset;
  onUpdateRow: (id: string, patch: Partial<SurveyMeasurement>) => void;
}) {
  const results =
    dataset.mode === 'uptake'
      ? buildSurveyScientificResults(experiment, dataset)
      : [];
  const inferredCount = results.filter(
    (r) => r.density.value !== null || r.inferredMass.value !== null
  ).length;
  const sourceMode = dataset.config.uptakeResultSource ?? 'recorded';
  const defaultOpen = sourceMode === 'inferred' && inferredCount > 0;
  const defaultKey = `${dataset.id}:${sourceMode}:${inferredCount > 0}`;

  const [expandOverride, setExpandOverride] = useState<{
    key: string;
    open: boolean;
  } | null>(null);
  const expanded =
    expandOverride?.key === defaultKey ? expandOverride.open : defaultOpen;

  if (dataset.mode !== 'uptake') return null;

  return (
    <section
      aria-label="Survey calculated uptake"
      className="border border-[#E5E7EB] rounded-[6px] bg-white text-xs overflow-hidden"
    >
      <button
        type="button"
        onClick={() =>
          setExpandOverride({ key: defaultKey, open: !expanded })
        }
        aria-expanded={expanded}
        data-testid="toggle-inferred-survey-density"
        className="w-full bg-[#F8FAFC] hover:bg-[#F1F5F9] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827]">
          <span className="font-mono text-[10.5px] text-[#4B5563]">
            {expanded ? '▾' : '▸'}
          </span>
          <span>Live inferred survey density</span>
          <span className="font-normal text-[11px] text-[#6B7280]">
            · recorded values remain in the worksheet
          </span>
        </span>
        <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#4B5563] tabular-nums">
          <span>
            {inferredCount}/{results.length} inferred
          </span>
          <span className="px-1.5 py-0.5 rounded-[3px] bg-white border border-[#E5E7EB] text-[#374151]">
            {sourceMode === 'inferred' ? 'Source: Live inferred' : 'Source: Recorded'}
          </span>
          <span className="text-[#0F52BA] font-sans font-medium">
            {expanded ? 'Collapse' : 'Expand'}
          </span>
        </span>
      </button>

      {expanded && (
        <div className="overflow-x-auto border-t border-[#E5E7EB]">
          <table className="w-full">
            <thead className="bg-[#F8FAFC] text-[11px] text-[#4B5563] border-b border-[#E5E7EB]">
              <tr>
                {[
                  'Sample / boundary',
                  'Apparent mg',
                  'Inferred mg',
                  'Γ µmol/m²',
                  'Remaining mL',
                ].map((h) => (
                  <th className="text-left p-1.5 font-semibold" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr
                  key={r.source.id}
                  className="border-t border-[#E5E7EB] align-top"
                >
                  <td className="p-1.5">
                    <details>
                      <summary className="cursor-pointer font-mono text-[#111827]">
                        {r.source.sampleId} · sampling basis
                      </summary>
                      <div className="mt-1.5 p-2 rounded-[4px] bg-[#FAFBFC] border border-[#E5E7EB]">
                        <BalanceInputs
                          basis={
                            r.source.metalBalanceBasis ?? defaultBalanceBasis()
                          }
                          onChange={(p) =>
                            onUpdateRow(r.source.id, {
                              metalBalanceBasis: {
                                ...(r.source.metalBalanceBasis ??
                                  defaultBalanceBasis()),
                                ...p,
                              },
                            })
                          }
                        />
                        <NativeMetalAssessmentInput
                          element={
                            dataset.precursorSnapshot?.precursorData
                              ?.metalIdentity ?? 'Unknown'
                          }
                          basis={
                            r.source.metalBalanceBasis ?? defaultBalanceBasis()
                          }
                          onChange={(p) =>
                            onUpdateRow(r.source.id, {
                              metalBalanceBasis: {
                                ...(r.source.metalBalanceBasis ??
                                  defaultBalanceBasis()),
                                ...p,
                              },
                            })
                          }
                        />
                      </div>
                    </details>
                  </td>
                  <td className="p-1.5">
                    <CalculatedCell
                      result={r.apparent}
                      precisionKind="mass_mg"
                    />
                  </td>
                  <td className="p-1.5">
                    <CalculatedCell
                      result={r.inferredMass}
                      precisionKind="mass_mg"
                    />
                  </td>
                  <td className="p-1.5">
                    <CalculatedCell
                      result={r.density}
                      precisionKind="density"
                    />
                  </td>
                  <td className="p-1.5">
                    <CalculatedCell
                      result={r.volumes.remaining}
                      precisionKind="volume"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
