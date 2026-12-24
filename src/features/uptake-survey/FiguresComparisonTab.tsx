'use client';

import { projectSurveyDataset } from '../../domain/synthesis/surveyScientificProjection';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Download,
  GitCompare,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChartDisplayMode,
  DatasetComparisonConfig,
  DatasetComparisonRef,
  ErrorBarMode,
  Experiment,
  FigureConfiguration,
  FigurePlotType,
  LegendPosition,
  LineStyle,
  MarkerShape,
  SurveyDataset,
  TickDensity,
} from '../../domain/models/types';
import {
  buildDatasetComparison,
  evaluateFigureReproducibility,
  formatScientificNumber,
} from '../../domain/calculations/seaMath';
import {
  exportComparativeDatasetsCsv,
  serializeSurveyDatasetJson,
  triggerFileDownload,
} from '../../services/import-export/backup';
import {
  InspectedObservation,
  ScientificFigureCanvas,
} from '../../components/charts/ScientificFigureCanvas';
import {
  Button,
  FieldLabel,
  NumericInput,
  PROVENANCE_LABELS,
  Panel,
  formatQualityStatus,
  inputBaseClass,
} from '../../components/ui/Primitives';

const PLOT_TYPE_OPTIONS: { value: FigurePlotType; label: string }[] = [
  { value: 'error_bar', label: 'Uptake vs. pHf (Means + Error Bars)' },
  { value: 'scatter', label: 'Scatter (Discrete Observations)' },
  { value: 'scatter_line', label: 'Scatter + Connecting Line (Sorted X)' },
  { value: 'replicate_means', label: 'Explicit Replicate Group Means' },
  { value: 'pzc_final_vs_initial', label: 'PZC: Final pH vs. Initial pH (1:1)' },
  { value: 'pzc_delta_vs_initial', label: 'PZC: ΔpH vs. Initial pH (ΔpH=0)' },
  { value: 'distribution', label: 'Descriptive Distribution (Bins)' },
  { value: 'box_plot', label: 'Box Plot & Quartile Summary (Q1/Median/Q3/1.5×IQR)' },
  { value: 'comparative', label: 'Comparative Multi-Dataset Overlay' },
];

const DEFAULT_PLOT_TITLE_LABELS: Record<FigurePlotType, string> = {
  error_bar: 'Metal Uptake vs. Final Equilibrium pH',
  scatter: 'Metal Uptake vs. Final Equilibrium pH',
  scatter_line: 'Metal Uptake Profile vs. Final Equilibrium pH',
  replicate_means: 'Replicate Mean Uptake vs. Final Equilibrium pH',
  pzc_final_vs_initial: 'Final pH vs. Initial pH',
  pzc_delta_vs_initial: 'ΔpH vs. Initial pH',
  distribution: 'Observation Frequency Distribution',
  box_plot: 'Quartile & 1.5×IQR Distribution Summary',
  comparative: 'Comparative Multi-Dataset Overlay',
};

function buildSyncedPlotTitle(
  currentTitle: string,
  nextType: FigurePlotType
): string {
  const nextLabel = DEFAULT_PLOT_TITLE_LABELS[nextType];
  const trimmed = (currentTitle || '').trim();
  if (
    nextType === 'pzc_final_vs_initial' ||
    nextType === 'pzc_delta_vs_initial'
  ) {
    const pzcSuffixRe =
      /\(\s*(?:Final\s+pH\s+vs\.?\s+Initial\s+pH|(?:Δ|Delta\s*)pH\s+vs\.?\s+Initial\s+pH)\s*\)/i;
    if (pzcSuffixRe.test(trimmed)) {
      return trimmed.replace(pzcSuffixRe, `(${nextLabel})`);
    }
    const barePzcRe =
      /^(?:Final\s+pH\s+vs\.?\s+Initial\s+pH|(?:Δ|Delta\s*)pH\s+vs\.?\s+Initial\s+pH)$/i;
    if (barePzcRe.test(trimmed)) {
      return nextLabel;
    }
  }
  const parenMatch = trimmed.match(/^(.*?\S)\s*\(([^()]+)\)$/);
  if (
    parenMatch &&
    /(?:pH|ΔpH|Delta\s*pH|Uptake|Distribution|Quartile|Comparative|Scatter|Replicate|pHf)/i.test(
      parenMatch[2]
    )
  ) {
    return `${parenMatch[1]} (${nextLabel})`;
  }
  return nextLabel;
}

const MARKER_SHAPES: MarkerShape[] = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'cross',
];

const COLOR_SWATCHES = [
  { label: 'Cobalt', hex: '#0F52BA' },
  { label: 'Ink', hex: '#111827' },
  { label: 'Emerald', hex: '#065F46' },
  { label: 'Amber', hex: '#B45309' },
  { label: 'Indigo', hex: '#4338CA' },
];

export function FiguresComparisonTab({
  experiment,
  allExperiments,
  dataset,
  onUpdateFigureConfig,
  onSaveFigurePreset,
  onLoadFigurePreset,
  onDeleteFigurePreset,
  onUpdateComparison,
}: {
  experiment: Experiment;
  allExperiments: Experiment[];
  dataset: SurveyDataset;
  onUpdateFigureConfig: (patch: Partial<FigureConfiguration>) => void;
  onSaveFigurePreset: (name?: string) => void;
  onLoadFigurePreset: (figureId: string) => void;
  onDeleteFigurePreset: (figureId: string) => void;
  onUpdateComparison: (patch: Partial<DatasetComparisonConfig>) => void;
}) {
  const { figureConfig } = dataset;
  const { datasetComparison } = experiment;

  const [showCustomize, setShowCustomize] = useState(false);
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState('');
  const [inspectedObs, setInspectedObs] = useState<InspectedObservation | null>(
    null
  );
  const [manualTitleDatasetId, setManualTitleDatasetId] = useState<string | null>(
    null
  );
  const isTitleManuallyEdited = manualTitleDatasetId === dataset.id;

  // Flatten all selectable datasets across the entire workspace (active experiment first)
  const selectableDatasets = useMemo(() => {
    const orderedExps = [
      experiment,
      ...allExperiments.filter((e) => e.uuid !== experiment.uuid),
    ];
    const items: Array<{
      experiment: Experiment;
      dataset: SurveyDataset;
      refKey: string;
    }> = [];
    for (const exp of orderedExps) {
      for (const ds of exp.surveyDatasets) {
        if (ds.status === 'Archived') continue;
        items.push({
          experiment: exp,
          dataset: projectSurveyDataset(exp, ds),
          refKey: `${exp.uuid}:${ds.id}`,
        });
      }
    }
    return items;
  }, [experiment, allExperiments]);

  // Resolve selected comparison refs (fallback to first 2 datasets in active experiment if empty)
  const effectiveComparisonRefs: DatasetComparisonRef[] = useMemo(() => {
    const valid = datasetComparison.selectedRefs.filter((ref) =>
      selectableDatasets.some(
        (item) =>
          item.experiment.uuid === ref.experimentUuid &&
          item.dataset.id === ref.datasetId
      )
    );
    if (valid.length > 0) return valid;
    return selectableDatasets
      .filter((item) => item.experiment.uuid === experiment.uuid)
      .slice(0, 2)
      .map((item) => ({
        experimentUuid: item.experiment.uuid,
        datasetId: item.dataset.id,
      }));
  }, [datasetComparison.selectedRefs, selectableDatasets, experiment.uuid]);

  const comparisonSummary = useMemo(() => {
    const resolved = effectiveComparisonRefs
      .map((ref) =>
        selectableDatasets.find(
          (item) =>
            item.experiment.uuid === ref.experimentUuid &&
            item.dataset.id === ref.datasetId
        )
      )
      .filter(
        (
          item
        ): item is {
          experiment: Experiment;
          dataset: SurveyDataset;
          refKey: string;
        } => Boolean(item)
      );
    return buildDatasetComparison(resolved);
  }, [effectiveComparisonRefs, selectableDatasets]);

  const toggleComparisonRef = (ref: DatasetComparisonRef) => {
    const exists = effectiveComparisonRefs.some(
      (r) =>
        r.experimentUuid === ref.experimentUuid && r.datasetId === ref.datasetId
    );
    const next = exists
      ? effectiveComparisonRefs.filter(
          (r) =>
            !(
              r.experimentUuid === ref.experimentUuid &&
              r.datasetId === ref.datasetId
            )
        )
      : [...effectiveComparisonRefs, ref];
    onUpdateComparison({ selectedRefs: next });
  };

  const handleExportDatasetJson = () => {
    const json = serializeSurveyDatasetJson(experiment, dataset);
    triggerFileDownload(
      json,
      `${experiment.experimentId}-${dataset.datasetId}-survey.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleExportComparativeCsv = () => {
    const csv = exportComparativeDatasetsCsv(comparisonSummary);
    triggerFileDownload(
      csv,
      `${experiment.experimentId}-comparative-datasets.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const comparativeOverlayFigureConfig = useMemo<FigureConfiguration>(
    () => ({
      ...figureConfig,
      plotType: 'comparative',
      title:
        datasetComparison.comparePlotMode === 'uptake_vs_phf'
          ? 'Comparative Uptake Overlay vs. Final Equilibrium pH'
          : datasetComparison.comparePlotMode === 'phf_vs_phi'
            ? 'Comparative pH Shift (Final pH vs. Initial pH)'
            : 'Comparative ΔpH Overlay vs. Initial pH',
      errorBarMode: datasetComparison.errorBarMode,
      showIdentityLine: datasetComparison.comparePlotMode === 'phf_vs_phi',
      showReferenceLine: datasetComparison.comparePlotMode === 'delta_ph_vs_phi',
    }),
    [figureConfig, datasetComparison]
  );

  const isCompareExpanded =
    showComparePanel || figureConfig.plotType === 'comparative';

  return (
    <div className="space-y-3">
      {/* Compact Figure-First Top Toolbar */}
      <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <select
            id="fig-plot-type"
            aria-label="Plot Type"
            value={figureConfig.plotType}
            onChange={(e) => {
              const nextType = e.target.value as FigurePlotType;
              const patch: Partial<FigureConfiguration> = {
                plotType: nextType,
              };
              if (!isTitleManuallyEdited) {
                patch.title = buildSyncedPlotTitle(figureConfig.title, nextType);
              }
              if (nextType === 'pzc_final_vs_initial') {
                patch.xAxisTitle = 'Measured Initial pH';
                patch.xAxisUnit = 'pH';
                patch.yAxisTitle = 'Measured Final pH';
                patch.yAxisUnit = 'pH';
                patch.showIdentityLine = true;
              } else if (nextType === 'pzc_delta_vs_initial') {
                patch.xAxisTitle = 'Measured Initial pH';
                patch.xAxisUnit = 'pH';
                patch.yAxisTitle = 'Recorded ΔpH (pHf − pHi)';
                patch.yAxisUnit = 'pH';
                patch.yMin = null;
                patch.yMax = null;
                patch.showReferenceLine = true;
              } else if (
                nextType === 'scatter' ||
                nextType === 'scatter_line' ||
                nextType === 'replicate_means' ||
                nextType === 'error_bar'
              ) {
                patch.xAxisTitle = 'Final Equilibrium pH';
                patch.xAxisUnit = 'pH';
                patch.yAxisTitle = 'Recorded Metal Uptake';
                patch.yAxisUnit = 'µmol/m²';
                patch.yMin = null;
                patch.yMax = null;
              }
              onUpdateFigureConfig(patch);
            }}
            className="h-7 px-2 text-[12px] font-medium bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827] max-w-[260px]"
          >
            {PLOT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            id="fig-disp-mode"
            aria-label="Series Display"
            value={figureConfig.displayMode}
            onChange={(e) =>
              onUpdateFigureConfig({
                displayMode: e.target.value as ChartDisplayMode,
              })
            }
            className="h-7 px-2 text-[12px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#374151]"
          >
            <option value="both">Points + Means</option>
            <option value="individual">Points Only</option>
            <option value="means">Means Only</option>
          </select>

          <select
            id="fig-err-mode"
            aria-label="Error Bars"
            value={figureConfig.errorBarMode}
            onChange={(e) =>
              onUpdateFigureConfig({
                errorBarMode: e.target.value as ErrorBarMode,
              })
            }
            className="h-7 px-2 text-[12px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#374151]"
          >
            <option value="none">No Error Bars</option>
            <option value="sd">± SD</option>
            <option value="sem">± SEM</option>
          </select>

          <label
            htmlFor="fig-grayscale-quick"
            className="inline-flex items-center gap-1.5 h-7 px-2 text-[11.5px] text-[#374151] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] cursor-pointer select-none"
          >
            <input
              id="fig-grayscale-quick"
              type="checkbox"
              checked={figureConfig.grayscaleMode}
              onChange={(e) =>
                onUpdateFigureConfig({ grayscaleMode: e.target.checked })
              }
              className="accent-[#0F52BA]"
            />
            <span>Grayscale</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {dataset.savedFigures.length > 0 && (
            <select
              aria-label="Load saved figure preset"
              value=""
              onChange={(e) => {
                if (e.target.value) onLoadFigurePreset(e.target.value);
              }}
              className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#374151] max-w-[160px]"
            >
              <option value="">Presets ({dataset.savedFigures.length})</option>
              {dataset.savedFigures.map((fig) => (
                <option key={fig.id} value={fig.id}>
                  {fig.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            aria-expanded={isCompareExpanded}
            onClick={() => setShowComparePanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] font-medium rounded-[5px] border cursor-pointer transition-colors ${
              isCompareExpanded
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F8F9FA]'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Compare ({comparisonSummary.entries.length})</span>
          </button>

          <button
            type="button"
            aria-expanded={showCustomize}
            onClick={() => setShowCustomize((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] font-medium rounded-[5px] border cursor-pointer transition-colors ${
              showCustomize
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F8F9FA]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Customize</span>
          </button>
        </div>
      </div>

      {/* Main Figure Canvas + Collapsible Right Customize Drawer */}
      <div
        className={`grid grid-cols-1 gap-3 items-start ${
          showCustomize ? 'xl:grid-cols-12' : ''
        }`}
      >
        <div className={showCustomize ? 'xl:col-span-8 space-y-3' : 'space-y-3'}>
          <ScientificFigureCanvas
            dataset={dataset}
            figureConfig={figureConfig}
            experimentId={experiment.experimentId}
            referencePzcMarkers={dataset.referencePzcMarkers}
            comparison={
              figureConfig.plotType === 'comparative' ? comparisonSummary : null
            }
            comparePlotMode={datasetComparison.comparePlotMode}
            compareShowGroupMeans={datasetComparison.showGroupMeans}
            height={410}
            onInspectObservation={setInspectedObs}
          />

          {/* Interactive Point Inspector (only shown when user clicks a point) */}
          {inspectedObs && (
            <div className="bg-white border border-[#BFDBFE] rounded-[6px] p-3 text-[12px]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] uppercase tracking-[0.05em] font-semibold text-[#0F52BA]">
                    Point Inspector
                  </span>
                  <span className="font-mono font-semibold text-[#111827]">
                    {inspectedObs.sampleId} · {inspectedObs.datasetId}
                  </span>
                  <span className="font-mono text-[11.5px] text-[#4B5563]">
                    ({formatScientificNumber(inspectedObs.xValue, 2)},{' '}
                    {formatScientificNumber(inspectedObs.yValue, 3)})
                  </span>
                  <span className="text-[11px] text-[#6B7280]">
                    {inspectedObs.sampleGroupId}
                    {inspectedObs.replicateId ? ` / ${inspectedObs.replicateId}` : ''} ·{' '}
                    {PROVENANCE_LABELS[inspectedObs.provenance]}
                    {inspectedObs.qualityStatus
                      ? ` · ${formatQualityStatus(inspectedObs.qualityStatus)}`
                      : ''}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close observation inspector"
                  onClick={() => setInspectedObs(null)}
                  className="p-0.5 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
              {(inspectedObs.notes || inspectedObs.exclusionReason) && (
                <div className="mt-1.5 text-[11.5px] text-[#4B5563] flex flex-wrap gap-3">
                  {inspectedObs.notes && <span>Notes: {inspectedObs.notes}</span>}
                  {inspectedObs.exclusionReason && (
                    <span className="text-[#92400E]">
                      Flag/Exclusion: {inspectedObs.exclusionReason}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Right Customize Drawer */}
        {showCustomize && (
          <Panel className="xl:col-span-4">
            <div className="px-3 py-2 border-b border-[#E5E7EB] flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#111827]">
                Figure Settings &amp; Presets
              </span>
              <button
                type="button"
                aria-label="Close figure customization"
                onClick={() => setShowCustomize(false)}
                className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-3 space-y-3 text-[12px] max-h-[560px] overflow-y-auto">
              <div>
                <FieldLabel htmlFor="fig-title">Figure Title</FieldLabel>
                <input
                  id="fig-title"
                  type="text"
                  value={figureConfig.title}
                  onChange={(e) => {
                    setManualTitleDatasetId(dataset.id);
                    onUpdateFigureConfig({ title: e.target.value });
                  }}
                  className={inputBaseClass}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <FieldLabel htmlFor="fig-x-title">X-Axis Title</FieldLabel>
                  <input
                    id="fig-x-title"
                    type="text"
                    value={figureConfig.xAxisTitle}
                    onChange={(e) =>
                      onUpdateFigureConfig({ xAxisTitle: e.target.value })
                    }
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-x-unit">Unit</FieldLabel>
                  <input
                    id="fig-x-unit"
                    type="text"
                    value={figureConfig.xAxisUnit}
                    onChange={(e) =>
                      onUpdateFigureConfig({ xAxisUnit: e.target.value })
                    }
                    className={`${inputBaseClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <FieldLabel htmlFor="fig-y-title">Y-Axis Title</FieldLabel>
                  <input
                    id="fig-y-title"
                    type="text"
                    value={figureConfig.yAxisTitle}
                    onChange={(e) =>
                      onUpdateFigureConfig({ yAxisTitle: e.target.value })
                    }
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-y-unit">Unit</FieldLabel>
                  <input
                    id="fig-y-unit"
                    type="text"
                    value={figureConfig.yAxisUnit}
                    onChange={(e) =>
                      onUpdateFigureConfig({ yAxisUnit: e.target.value })
                    }
                    className={`${inputBaseClass} font-mono`}
                  />
                </div>
              </div>

              {/* Axis Bounds */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E5E7EB]">
                <div>
                  <FieldLabel htmlFor="fig-xmin">X Min</FieldLabel>
                  <NumericInput
                    id="fig-xmin"
                    value={figureConfig.xMin}
                    onChange={(v) => onUpdateFigureConfig({ xMin: v })}
                    placeholder="Auto"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-xmax">X Max</FieldLabel>
                  <NumericInput
                    id="fig-xmax"
                    value={figureConfig.xMax}
                    onChange={(v) => onUpdateFigureConfig({ xMax: v })}
                    placeholder="Auto"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-ymin">Y Min</FieldLabel>
                  <NumericInput
                    id="fig-ymin"
                    value={figureConfig.yMin}
                    onChange={(v) => onUpdateFigureConfig({ yMin: v })}
                    placeholder="Auto"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-ymax">Y Max</FieldLabel>
                  <NumericInput
                    id="fig-ymax"
                    value={figureConfig.yMax}
                    onChange={(v) => onUpdateFigureConfig({ yMax: v })}
                    placeholder="Auto"
                  />
                </div>
              </div>

              {/* Ticks, Precision, Legend */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <FieldLabel htmlFor="fig-ticks">Ticks</FieldLabel>
                  <select
                    id="fig-ticks"
                    value={figureConfig.tickDensity}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        tickDensity: e.target.value as TickDensity,
                      })
                    }
                    className={inputBaseClass}
                  >
                    <option value="compact">Compact</option>
                    <option value="standard">Standard</option>
                    <option value="dense">Dense</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="fig-prec">Decimals</FieldLabel>
                  <select
                    id="fig-prec"
                    value={figureConfig.numericPrecision}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        numericPrecision: Number(e.target.value),
                      })
                    }
                    className={`${inputBaseClass} font-mono`}
                  >
                    <option value={0}>0</option>
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="fig-legend">Legend</FieldLabel>
                  <select
                    id="fig-legend"
                    value={figureConfig.legendPosition}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        legendPosition: e.target.value as LegendPosition,
                      })
                    }
                    className={inputBaseClass}
                  >
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="none">Hidden</option>
                  </select>
                </div>
              </div>

              {/* Marker Shape, Size, Line Style */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <FieldLabel htmlFor="fig-shape">Marker</FieldLabel>
                  <select
                    id="fig-shape"
                    value={figureConfig.markerShape}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        markerShape: e.target.value as MarkerShape,
                      })
                    }
                    className={inputBaseClass}
                  >
                    {MARKER_SHAPES.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="fig-size">Size (px)</FieldLabel>
                  <NumericInput
                    id="fig-size"
                    value={figureConfig.markerSize}
                    onChange={(v) =>
                      onUpdateFigureConfig({
                        markerSize: v !== null ? Math.max(3, Math.min(10, v)) : 6,
                      })
                    }
                    min={3}
                    max={10}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-line-style">Line</FieldLabel>
                  <select
                    id="fig-line-style"
                    value={figureConfig.lineStyle}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        lineStyle: e.target.value as LineStyle,
                      })
                    }
                    className={inputBaseClass}
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>
                </div>
              </div>

              {/* Color Swatches & Visibility Flags */}
              <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-[0.04em] font-medium text-[#4B5563]">
                    Series Color
                  </span>
                  <div className="flex items-center gap-1.5">
                    {COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        disabled={figureConfig.grayscaleMode}
                        onClick={() =>
                          onUpdateFigureConfig({ primaryColor: sw.hex })
                        }
                        title={sw.label}
                        aria-label={`Set color to ${sw.label}`}
                        className={`w-5 h-5 rounded-[4px] border cursor-pointer disabled:opacity-40 ${
                          figureConfig.primaryColor === sw.hex &&
                          !figureConfig.grayscaleMode
                            ? 'ring-2 ring-offset-1 ring-[#0F52BA] border-[#111827]'
                            : 'border-[#D1D5DB]'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11.5px] text-[#374151]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={figureConfig.showGridlines}
                      onChange={(e) =>
                        onUpdateFigureConfig({ showGridlines: e.target.checked })
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span>Gridlines</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={figureConfig.showLines}
                      onChange={(e) =>
                        onUpdateFigureConfig({ showLines: e.target.checked })
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span>Connect Line</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={figureConfig.showReferenceLine}
                      onChange={(e) =>
                        onUpdateFigureConfig({
                          showReferenceLine: e.target.checked,
                        })
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span>Ref / PZC Lines</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={figureConfig.showIdentityLine}
                      onChange={(e) =>
                        onUpdateFigureConfig({ showIdentityLine: e.target.checked })
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span>1:1 Identity Line</span>
                  </label>
                </div>
              </div>

              {/* Export Dimensions */}
              <div className="pt-2 border-t border-[#E5E7EB] grid grid-cols-3 gap-2">
                <div>
                  <FieldLabel htmlFor="fig-exp-w">Width (px)</FieldLabel>
                  <NumericInput
                    id="fig-exp-w"
                    value={figureConfig.exportWidthPx}
                    onChange={(v) =>
                      onUpdateFigureConfig({
                        exportWidthPx: v !== null && v >= 480 ? v : 960,
                      })
                    }
                    min={480}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-exp-h">Height (px)</FieldLabel>
                  <NumericInput
                    id="fig-exp-h"
                    value={figureConfig.exportHeightPx}
                    onChange={(v) =>
                      onUpdateFigureConfig({
                        exportHeightPx: v !== null && v >= 300 ? v : 540,
                      })
                    }
                    min={300}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="fig-exp-scale">PNG Scale</FieldLabel>
                  <select
                    id="fig-exp-scale"
                    value={figureConfig.exportScale}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        exportScale: Number(e.target.value) as 1 | 2 | 3,
                      })
                    }
                    className={`${inputBaseClass} font-mono`}
                  >
                    <option value={1}>1×</option>
                    <option value={2}>2×</option>
                    <option value={3}>3×</option>
                  </select>
                </div>
              </div>

              {/* Save & Manage Presets */}
              <div className="pt-2 border-t border-[#E5E7EB] space-y-2">
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="fig-preset-name">
                    Saved Presets ({dataset.savedFigures.length})
                  </FieldLabel>
                  <button
                    type="button"
                    onClick={handleExportDatasetJson}
                    className="inline-flex items-center gap-1 text-[11px] text-[#0F52BA] hover:underline cursor-pointer"
                  >
                    <Download className="w-3 h-3" strokeWidth={1.75} />
                    Survey JSON
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    id="fig-preset-name"
                    type="text"
                    value={presetNameDraft}
                    onChange={(e) => setPresetNameDraft(e.target.value)}
                    placeholder="Preset name for A4 report..."
                    className={inputBaseClass}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      onSaveFigurePreset(presetNameDraft.trim() || undefined);
                      setPresetNameDraft('');
                    }}
                  >
                    <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Save
                  </Button>
                </div>
                {dataset.savedFigures.length > 0 && (
                  <div className="space-y-1.5">
                    {dataset.savedFigures.map((fig) => {
                      const repro = evaluateFigureReproducibility(
                        experiment,
                        'survey',
                        fig,
                        dataset.id
                      );
                      return (
                        <div
                          key={fig.id}
                          className="p-2 border border-[#E5E7EB] rounded-[5px] bg-[#F8F9FA] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onLoadFigurePreset(fig.id)}
                              className="text-[11.5px] font-semibold text-[#111827] hover:text-[#0F52BA] truncate flex items-center gap-1 cursor-pointer max-w-full"
                            >
                              <Bookmark
                                className="w-3 h-3 text-[#0F52BA] shrink-0"
                                strokeWidth={1.75}
                              />
                              <span className="truncate">{fig.name}</span>
                            </button>
                            <div className="text-[10px] font-mono text-[#6B7280] mt-0.5 flex flex-wrap items-center gap-1">
                              <span>
                                {fig.grayscaleMode ? 'Gray' : 'Color'} · {fig.exportScale}×
                              </span>
                              <span
                                title={repro.message}
                                className={`px-1 border text-[9.5px] ${
                                  repro.status === 'saved_current'
                                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                                    : repro.status === 'legacy_untracked'
                                      ? 'bg-[#F3F4F6] border-[#E5E7EB] text-[#4B5563]'
                                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                                }`}
                              >
                                {repro.label}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete preset ${fig.name}`}
                            onClick={() => onDeleteFigurePreset(fig.id)}
                            className="p-1 text-[#6B7280] hover:text-[#991B1B] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </Panel>
        )}
      </div>

      {/* Collapsible Multi-Dataset Comparative Panel */}
      {isCompareExpanded && (
        <Panel>
          <div className="px-3 py-2 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#111827]">
              <GitCompare className="w-3.5 h-3.5 text-[#0F52BA]" strokeWidth={1.75} />
              <span>Multi-Dataset Overlay ({comparisonSummary.entries.length} selected)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Comparative overlay plot mode"
                value={datasetComparison.comparePlotMode}
                onChange={(e) =>
                  onUpdateComparison({
                    comparePlotMode: e.target
                      .value as DatasetComparisonConfig['comparePlotMode'],
                  })
                }
                className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px]"
              >
                <option value="uptake_vs_phf">Uptake vs. Final pH</option>
                <option value="phf_vs_phi">Final pH vs. Initial pH</option>
                <option value="delta_ph_vs_phi">ΔpH vs. Initial pH</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={datasetComparison.showGroupMeans}
                  onChange={(e) =>
                    onUpdateComparison({ showGroupMeans: e.target.checked })
                  }
                  className="accent-[#0F52BA]"
                />
                <span>Group Means</span>
              </label>
              <Button
                variant="secondary"
                size="sm"
                disabled={comparisonSummary.entries.length === 0}
                onClick={handleExportComparativeCsv}
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                CSV
              </Button>
            </div>
          </div>

          <div className="p-3 space-y-3">
            {/* Compact Dataset Selection Grid */}
            <div className="flex flex-wrap gap-1.5">
              {selectableDatasets.map(({ experiment: exp, dataset: ds, refKey }) => {
                const checked = effectiveComparisonRefs.some(
                  (r) =>
                    r.experimentUuid === exp.uuid && r.datasetId === ds.id
                );
                return (
                  <label
                    key={refKey}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 border rounded-[5px] cursor-pointer text-[11.5px] transition-colors ${
                      checked
                        ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA] font-medium'
                        : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#374151] hover:bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleComparisonRef({
                          experimentUuid: exp.uuid,
                          datasetId: ds.id,
                        })
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span className="font-mono">
                      {exp.experimentId}/{ds.datasetId}
                    </span>
                    <span className="truncate max-w-[140px]">{ds.title}</span>
                  </label>
                );
              })}
            </div>

            {!comparisonSummary.unitsCompatible && (
              <div className="px-3 py-2 bg-[#FEF2F2] border border-[#FECACA] rounded-[5px] text-[12px] text-[#991B1B] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <strong>Incompatible Units:</strong>{' '}
                  {comparisonSummary.unitIncompatibilityReason}
                </div>
              </div>
            )}

            {comparisonSummary.conditionDifferences.length > 0 && (
              <div className="px-3 py-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-[5px] text-[11.5px] text-[#92400E] flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <strong>Condition differences:</strong>{' '}
                  {comparisonSummary.conditionDifferences.join(' · ')}
                </div>
              </div>
            )}

            {figureConfig.plotType !== 'comparative' &&
              comparisonSummary.entries.length > 0 && (
                <ScientificFigureCanvas
                  dataset={dataset}
                  figureConfig={comparativeOverlayFigureConfig}
                  experimentId={experiment.experimentId}
                  comparison={comparisonSummary}
                  comparePlotMode={datasetComparison.comparePlotMode}
                  compareShowGroupMeans={datasetComparison.showGroupMeans}
                  height={300}
                  onInspectObservation={setInspectedObs}
                />
              )}

            {comparisonSummary.entries.length > 0 && (
              <div
                tabIndex={0}
                role="region"
                aria-label="Comparative datasets statistics table"
                className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]"
              >
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                      <th scope="col" className="py-1.5 px-2.5">Dataset</th>
                      <th scope="col" className="py-1.5 px-2.5">Conditions</th>
                      <th scope="col" className="py-1.5 px-2.5 text-right">n</th>
                      <th scope="col" className="py-1.5 px-2.5 text-right">Mean pHf</th>
                      <th scope="col" className="py-1.5 px-2.5 text-right">Mean ΔpH</th>
                      <th scope="col" className="py-1.5 px-2.5 text-right">Mean Uptake</th>
                      <th scope="col" className="py-1.5 px-2.5 text-right">SD</th>
                      <th scope="col" className="py-1.5 px-2.5">Provenance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {comparisonSummary.entries.map((entry) => (
                      <tr key={`${entry.experimentUuid}:${entry.dataset.id}`}>
                        <td className="py-1.5 px-2.5">
                          <span className="font-mono font-semibold text-[#0F52BA]">
                            {entry.experimentId}/{entry.dataset.datasetId}
                          </span>{' '}
                          <span className="text-[11.5px] text-[#374151]">
                            {entry.dataset.title}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px] text-[#4B5563] font-mono">
                          {entry.supportName} · SL{' '}
                          {entry.dataset.config.targetSurfaceLoadingM2L ?? '—'} m²/L
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                          {entry.analysis.includedRows}/{entry.analysis.totalRows}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                          {formatScientificNumber(
                            entry.analysis.finalPhStats.value.mean,
                            2
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                          {formatScientificNumber(
                            entry.analysis.deltaPhStats.value.mean,
                            3
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold">
                          {formatScientificNumber(
                            entry.analysis.uptakeStats.value.mean,
                            3
                          )}{' '}
                          <span className="text-[10.5px] font-normal text-[#6B7280]">
                            {entry.uptakeUnit}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums">
                          {formatScientificNumber(
                            entry.analysis.uptakeStats.value.sampleStdDev,
                            3
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px] text-[#4B5563]">
                          {PROVENANCE_LABELS[entry.dataset.provenance]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
