'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Download,
  FileJson,
  GitCompare,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnalyticalComparisonConfig,
  AnalyticalFigureConfiguration,
  AnalyticalFigurePlotType,
  AnalyticalSession,
  CalibrationDataset,
  Experiment,
  LegendPosition,
  LineStyle,
  TickDensity,
} from '../../domain/models/types';
import {
  CalibrationDatasetAnalysis,
  DetectedAnalyticalIssue,
  buildAnalyticalSessionComparison,
  computeAnalyticalReplicateGroups,
  createDefaultAnalyticalFigureConfig,
  evaluateFigureReproducibility,
} from '../../domain/calculations/seaMath';
import {
  exportAnalyticalReplicateStatsCsv,
  exportAnalyticalSessionSamplesCsv,
  exportCalibrationDatasetCsv,
  exportDilutionRecordsCsv,
  exportExploratoryRegressionSummaryCsv,
  exportMeasurementLinkageCsv,
  exportQualityReviewCsv,
  exportRegressionResidualsCsv,
  serializeAnalyticalSessionJson,
  triggerFileDownload,
} from '../../services/import-export/backup';
import { AnalyticalFigureCanvas } from '../../components/charts/AnalyticalFigureCanvas';
import {
  Button,
  FieldLabel,
  NumericInput,
  Panel,
  ProvenanceIndicator,
  inputBaseClass,
} from '../../components/ui/Primitives';

const PLOT_TYPES: Array<{ value: AnalyticalFigurePlotType; label: string }> = [
  { value: 'calibration_regression', label: 'Calibration + Exploratory OLS Fit' },
  { value: 'calibration_scatter', label: 'Calibration Standards Scatter' },
  { value: 'residuals_vs_conc', label: 'Residuals vs. Concentration' },
  { value: 'residuals_vs_fitted', label: 'Residuals vs. Fitted Response' },
  { value: 'replicate_response', label: 'Calibration Replicate Response (±SD)' },
  { value: 'measurement_distribution', label: 'Sample Concentration Distribution' },
  { value: 'concentration_comparison', label: 'Sample Concentration Comparison' },
  { value: 'multi_session_comparison', label: 'Multi-Session Comparative Plot' },
];

export interface AnalyticalFiguresComparisonTabProps {
  experiment: Experiment;
  session: AnalyticalSession;
  activeCalDataset: CalibrationDataset | null;
  calibrationAnalysis: CalibrationDatasetAnalysis | null;
  qualityIssues: DetectedAnalyticalIssue[];
  onUpdateFigureConfig: (patch: Partial<AnalyticalFigureConfiguration>) => void;
  onSaveFigurePreset: (name?: string) => void;
  onLoadFigurePreset: (figureId: string) => void;
  onDeleteFigurePreset: (figureId: string) => void;
  onUpdateComparison: (patch: Partial<AnalyticalComparisonConfig>) => void;
}

export function AnalyticalFiguresComparisonTab({
  experiment,
  session,
  activeCalDataset,
  calibrationAnalysis,
  qualityIssues,
  onUpdateFigureConfig,
  onSaveFigurePreset,
  onLoadFigurePreset,
  onDeleteFigurePreset,
  onUpdateComparison,
}: AnalyticalFiguresComparisonTabProps) {
  const [showCustomize, setShowCustomize] = useState(false);
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [showExportsPanel, setShowExportsPanel] = useState(false);
  const [presetName, setPresetName] = useState('');

  const selectedComparisonSessions = useMemo(() => {
    const ids = new Set(
      experiment.analyticalComparison?.selectedSessionIds ?? []
    );
    const matches = (experiment.analyticalSessions ?? []).filter((s) =>
      ids.has(s.id)
    );
    return matches.length > 0 ? matches : [session];
  }, [experiment.analyticalSessions, experiment.analyticalComparison, session]);

  const comparison = useMemo(
    () =>
      buildAnalyticalSessionComparison(
        experiment,
        selectedComparisonSessions,
        experiment.analyticalComparison?.compareAnalyteSymbol
      ),
    [experiment, selectedComparisonSessions]
  );

  const replicateGroups = useMemo(
    () => computeAnalyticalReplicateGroups(session.sampleMeasurements),
    [session.sampleMeasurements]
  );

  const toggleSessionInComparison = (sessionId: string) => {
    const current = new Set(
      experiment.analyticalComparison?.selectedSessionIds ?? []
    );
    if (current.has(sessionId)) {
      if (current.size > 1) current.delete(sessionId);
    } else {
      current.add(sessionId);
    }
    onUpdateComparison({ selectedSessionIds: Array.from(current) });
  };

  const handlePlotTypeChange = (nextType: AnalyticalFigurePlotType) => {
    const defaults = createDefaultAnalyticalFigureConfig(
      nextType,
      session.figureConfig.title
    );
    onUpdateFigureConfig({
      plotType: nextType,
      xAxisTitle: defaults.xAxisTitle,
      xAxisUnit:
        activeCalDataset &&
        (nextType === 'calibration_scatter' ||
          nextType === 'calibration_regression' ||
          nextType === 'residuals_vs_conc')
          ? activeCalDataset.concUnit
          : defaults.xAxisUnit,
      yAxisTitle: defaults.yAxisTitle,
      yAxisUnit:
        activeCalDataset &&
        (nextType === 'calibration_scatter' ||
          nextType === 'calibration_regression' ||
          nextType === 'residuals_vs_conc' ||
          nextType === 'residuals_vs_fitted')
          ? activeCalDataset.responseUnit
          : defaults.yAxisUnit,
    });
  };

  const cfg = session.figureConfig;
  const isCompareExpanded =
    showComparePanel || cfg.plotType === 'multi_session_comparison';

  return (
    <div className="space-y-3">
      {/* Compact Figure-First Top Toolbar */}
      <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <select
            id="ana-fig-plot-type"
            aria-label="Analytical plot type"
            value={cfg.plotType}
            onChange={(e) =>
              handlePlotTypeChange(e.target.value as AnalyticalFigurePlotType)
            }
            className="h-7 px-2 text-[12px] font-medium bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827] max-w-[270px]"
          >
            {PLOT_TYPES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 h-7 px-2 text-[11.5px] text-[#374151] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={cfg.grayscaleMode}
              onChange={(e) =>
                onUpdateFigureConfig({ grayscaleMode: e.target.checked })
              }
              className="accent-[#0F52BA]"
            />
            <span>Grayscale</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {session.savedFigures.length > 0 && (
            <select
              aria-label="Load saved analytical figure preset"
              value=""
              onChange={(e) => {
                if (e.target.value) onLoadFigurePreset(e.target.value);
              }}
              className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#374151] max-w-[160px]"
            >
              <option value="">Presets ({session.savedFigures.length})</option>
              {session.savedFigures.map((fig) => (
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
            <span>Compare ({comparison.entries.length})</span>
          </button>

          <button
            type="button"
            aria-expanded={showExportsPanel}
            onClick={() => setShowExportsPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] font-medium rounded-[5px] border cursor-pointer transition-colors ${
              showExportsPanel
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F8F9FA]'
            }`}
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Data Exports</span>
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
          showCustomize ? 'lg:grid-cols-12' : ''
        }`}
      >
        <div className={showCustomize ? 'lg:col-span-8' : ''}>
          <AnalyticalFigureCanvas
            session={session}
            calibrationDataset={activeCalDataset}
            calibrationAnalysis={calibrationAnalysis}
            config={cfg}
            comparison={comparison}
            height={420}
            filePrefix={`${experiment.experimentId}-${session.sessionId}`}
          />
        </div>

        {showCustomize && (
          <Panel className="lg:col-span-4">
            <div className="px-3 py-2 border-b border-[#E5E7EB] flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[#111827]">
                Figure Settings &amp; Presets
              </span>
              <button
                type="button"
                aria-label="Close analytical figure settings"
                onClick={() => setShowCustomize(false)}
                className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-3 space-y-3 text-[12px] max-h-[540px] overflow-y-auto">
              <div>
                <FieldLabel htmlFor="ana-fig-title">Figure Title</FieldLabel>
                <input
                  id="ana-fig-title"
                  type="text"
                  value={cfg.title}
                  onChange={(e) => onUpdateFigureConfig({ title: e.target.value })}
                  className={inputBaseClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-x-title">X-Axis Title</FieldLabel>
                  <input
                    id="ana-fig-x-title"
                    type="text"
                    value={cfg.xAxisTitle}
                    onChange={(e) =>
                      onUpdateFigureConfig({ xAxisTitle: e.target.value })
                    }
                    className={inputBaseClass}
                  />
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-x-unit">X Unit</FieldLabel>
                  <input
                    id="ana-fig-x-unit"
                    type="text"
                    value={cfg.xAxisUnit}
                    onChange={(e) =>
                      onUpdateFigureConfig({ xAxisUnit: e.target.value })
                    }
                    className={`${inputBaseClass} font-mono`}
                  />
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-y-title">Y-Axis Title</FieldLabel>
                  <input
                    id="ana-fig-y-title"
                    type="text"
                    value={cfg.yAxisTitle}
                    onChange={(e) =>
                      onUpdateFigureConfig({ yAxisTitle: e.target.value })
                    }
                    className={inputBaseClass}
                  />
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-y-unit">Y Unit</FieldLabel>
                  <input
                    id="ana-fig-y-unit"
                    type="text"
                    value={cfg.yAxisUnit}
                    onChange={(e) =>
                      onUpdateFigureConfig({ yAxisUnit: e.target.value })
                    }
                    className={`${inputBaseClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E5E7EB]">
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-xmin">X Min</FieldLabel>
                  <NumericInput
                    id="ana-fig-xmin"
                    value={cfg.xMin}
                    onChange={(v) => onUpdateFigureConfig({ xMin: v })}
                    placeholder="Auto"
                  />
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-xmax">X Max</FieldLabel>
                  <NumericInput
                    id="ana-fig-xmax"
                    value={cfg.xMax}
                    onChange={(v) => onUpdateFigureConfig({ xMax: v })}
                    placeholder="Auto"
                  />
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-ymin">Y Min</FieldLabel>
                  <NumericInput
                    id="ana-fig-ymin"
                    value={cfg.yMin}
                    onChange={(v) => onUpdateFigureConfig({ yMin: v })}
                    placeholder="Auto"
                  />
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-ymax">Y Max</FieldLabel>
                  <NumericInput
                    id="ana-fig-ymax"
                    value={cfg.yMax}
                    onChange={(v) => onUpdateFigureConfig({ yMax: v })}
                    placeholder="Auto"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-ticks">Ticks</FieldLabel>
                  <select
                    id="ana-fig-ticks"
                    value={cfg.tickDensity}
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
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-line-style">Line</FieldLabel>
                  <select
                    id="ana-fig-line-style"
                    value={cfg.lineStyle}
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
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-legend">Legend</FieldLabel>
                  <select
                    id="ana-fig-legend"
                    value={cfg.legendPosition}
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

              <div className="grid grid-cols-2 gap-2 items-end">
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-scale">Export Scale</FieldLabel>
                  <select
                    id="ana-fig-scale"
                    value={cfg.exportScale}
                    onChange={(e) =>
                      onUpdateFigureConfig({
                        exportScale: Number(e.target.value) as 1 | 2 | 3,
                      })
                    }
                    className={inputBaseClass}
                  >
                    <option value={1}>1× (Screen)</option>
                    <option value={2}>2× (High DPI)</option>
                    <option value={3}>3× (Print)</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <FieldLabel htmlFor="ana-fig-color">Accent Color</FieldLabel>
                  <div className="flex items-center gap-2 h-8 px-1.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px]">
                    <input
                      id="ana-fig-color"
                      type="color"
                      value={cfg.primaryColor}
                      onChange={(e) =>
                        onUpdateFigureConfig({ primaryColor: e.target.value })
                      }
                      className="w-6 h-5 p-0 bg-transparent border-0 cursor-pointer shrink-0"
                    />
                    <span className="font-mono text-[11px] text-[#374151] uppercase truncate">
                      {cfg.primaryColor}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 text-[11.5px] text-[#374151]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.showGridlines}
                    onChange={(e) =>
                      onUpdateFigureConfig({ showGridlines: e.target.checked })
                    }
                    className="accent-[#0F52BA]"
                  />
                  Gridlines
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.grayscaleMode}
                    onChange={(e) =>
                      onUpdateFigureConfig({ grayscaleMode: e.target.checked })
                    }
                    className="accent-[#0F52BA]"
                  />
                  Grayscale
                </label>
              </div>

              {/* Saved Presets */}
              <div className="pt-2 border-t border-[#E5E7EB] space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="Analytical figure preset name"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Preset name for A4 report..."
                    className={`${inputBaseClass} flex-1`}
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      onSaveFigurePreset(presetName);
                      setPresetName('');
                    }}
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save
                  </Button>
                </div>
                {session.savedFigures.length > 0 && (
                  <div className="space-y-1">
                    {session.savedFigures.map((fig) => {
                      const repro = evaluateFigureReproducibility(
                        experiment,
                        'analytical',
                        fig,
                        session.id
                      );
                      return (
                        <div
                          key={fig.id}
                          className="flex items-center justify-between gap-2 px-2 py-1 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[11.5px]"
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onLoadFigurePreset(fig.id)}
                              className="text-left font-medium text-[#111827] hover:text-[#0F52BA] truncate cursor-pointer"
                            >
                              {fig.name}
                            </button>
                            <span
                              title={repro.message}
                              className={`px-1 border text-[9.5px] font-mono shrink-0 ${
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
                          <button
                            type="button"
                            aria-label={`Delete preset ${fig.name}`}
                            onClick={() => onDeleteFigurePreset(fig.id)}
                            className="p-0.5 text-[#6B7280] hover:text-[#991B1B] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Collapsible Multi-Session Comparison Table */}
      {isCompareExpanded && (
        <Panel>
          <div className="px-3 py-2 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] uppercase font-semibold text-[#6B7280]">
                Sessions:
              </span>
              {(experiment.analyticalSessions ?? []).map((s) => {
                const checked = selectedComparisonSessions.some(
                  (sel) => sel.id === s.id
                );
                return (
                  <label
                    key={s.id}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] border text-[11.5px] cursor-pointer ${
                      checked
                        ? 'border-[#0F52BA] bg-[#EFF6FF]/40 text-[#111827] font-medium'
                        : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSessionInComparison(s.id)}
                      className="accent-[#0F52BA]"
                    />
                    <span className="font-mono">{s.sessionId}</span> ({s.technique})
                  </label>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="ana-cmp-analyte-filter"
                className="text-[11.5px] text-[#6B7280]"
              >
                Analyte:
              </label>
              <input
                id="ana-cmp-analyte-filter"
                type="text"
                value={experiment.analyticalComparison?.compareAnalyteSymbol ?? ''}
                onChange={(e) =>
                  onUpdateComparison({ compareAnalyteSymbol: e.target.value })
                }
                placeholder="e.g. Pt"
                className="h-7 px-2 text-[11.5px] font-mono bg-[#F3F4F6] border border-[#E5E7EB] rounded-[5px] w-20 placeholder:text-[#6B7280]"
              />
            </div>
          </div>

          <div className="p-3 space-y-2.5">
            {comparison.warnings.length > 0 && (
              <div className="space-y-1">
                {comparison.warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="px-2.5 py-1.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-[5px] text-[11.5px] text-[#92400E] flex items-start gap-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            <div
              tabIndex={0}
              role="region"
              aria-label="Comparative analytical session summary table"
              className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]"
            >
              <table className="w-full text-[12px] border-collapse">
                <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB]">
                  <tr className="text-left text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                    <th scope="col" className="px-2.5 py-1.5">Session</th>
                    <th scope="col" className="px-2.5 py-1.5">Technique</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right">n</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right">Mean ± SD</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right">Cal. R²</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right">Max |Res|</th>
                    <th scope="col" className="px-2.5 py-1.5 text-right">Issues</th>
                    <th scope="col" className="px-2.5 py-1.5">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {comparison.entries.map((entry) => (
                    <tr key={entry.sessionId}>
                      <td className="px-2.5 py-1.5">
                        <span className="font-mono font-semibold text-[#111827]">
                          {entry.sessionCode}
                        </span>{' '}
                        <span className="text-[11px] text-[#6B7280]">
                          {entry.instrumentLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5">
                        {entry.technique} ·{' '}
                        <span className="font-mono">
                          {entry.analyteSymbol}
                          {entry.wavelengthNm ? ` ${entry.wavelengthNm} nm` : ''}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-right tabular-nums">
                        {entry.includedSampleCount}/{entry.sampleCount}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-right tabular-nums">
                        {entry.concentrationStats.value.mean !== null
                          ? `${entry.concentrationStats.value.mean.toFixed(2)} ± ${
                              entry.concentrationStats.value.sampleStdDev !== null
                                ? entry.concentrationStats.value.sampleStdDev.toFixed(2)
                                : '—'
                            } ${entry.concUnit}`
                          : '—'}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-right tabular-nums">
                        {entry.calibrationR2 !== null
                          ? entry.calibrationR2.toFixed(6)
                          : '—'}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-right tabular-nums">
                        {entry.calibrationResidualMaxAbs !== null
                          ? entry.calibrationResidualMaxAbs.toFixed(2)
                          : '—'}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono text-right tabular-nums">
                        {entry.openQualityIssues}
                      </td>
                      <td className="px-2.5 py-1.5">
                        <ProvenanceIndicator provenance={entry.provenance} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      )}

      {/* Collapsible Traceable Analytical Exports Drawer */}
      {showExportsPanel && (
        <Panel>
          <div className="px-3 py-2 border-b border-[#E5E7EB] flex items-center justify-between">
            <span className="text-[12px] font-semibold text-[#111827]">
              Analytical Data Exports (CSV &amp; JSON)
            </span>
            <button
              type="button"
              aria-label="Close analytical exports"
              onClick={() => setShowExportsPanel(false)}
              className="p-0.5 text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() =>
                triggerFileDownload(
                  exportAnalyticalSessionSamplesCsv(
                    { experimentId: experiment.experimentId },
                    session
                  ),
                  `${experiment.experimentId}-${session.sessionId}-samples.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Sample Measurements (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              disabled={!activeCalDataset}
              onClick={() =>
                activeCalDataset &&
                triggerFileDownload(
                  exportCalibrationDatasetCsv(
                    { experimentId: experiment.experimentId },
                    session,
                    activeCalDataset
                  ),
                  `${experiment.experimentId}-${activeCalDataset.calibrationId}-standards.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Calibration Standards (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              disabled={!activeCalDataset || !calibrationAnalysis}
              onClick={() =>
                activeCalDataset &&
                calibrationAnalysis &&
                triggerFileDownload(
                  exportExploratoryRegressionSummaryCsv(
                    experiment.experimentId,
                    session,
                    activeCalDataset,
                    calibrationAnalysis
                  ),
                  `${experiment.experimentId}-${activeCalDataset.calibrationId}-regression.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Regression Summary (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              disabled={!activeCalDataset || !calibrationAnalysis}
              onClick={() =>
                activeCalDataset &&
                calibrationAnalysis &&
                triggerFileDownload(
                  exportRegressionResidualsCsv(
                    experiment.experimentId,
                    session,
                    activeCalDataset,
                    calibrationAnalysis
                  ),
                  `${experiment.experimentId}-${activeCalDataset.calibrationId}-residuals.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Regression Residuals (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() =>
                triggerFileDownload(
                  exportAnalyticalReplicateStatsCsv(
                    experiment.experimentId,
                    session,
                    replicateGroups
                  ),
                  `${experiment.experimentId}-${session.sessionId}-replicates.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Replicate Stats (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() =>
                triggerFileDownload(
                  exportDilutionRecordsCsv(experiment.experimentId, session),
                  `${experiment.experimentId}-${session.sessionId}-dilutions.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Dilution Records (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() =>
                triggerFileDownload(
                  exportQualityReviewCsv(
                    experiment.experimentId,
                    session,
                    qualityIssues
                  ),
                  `${experiment.experimentId}-${session.sessionId}-quality-review.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Quality Review (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() =>
                triggerFileDownload(
                  exportMeasurementLinkageCsv(experiment),
                  `${experiment.experimentId}-measurement-linkage.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className="w-3.5 h-3.5 text-[#0F52BA]" />
              Survey–Analytical Links (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="justify-start"
              onClick={() =>
                triggerFileDownload(
                  serializeAnalyticalSessionJson(experiment, session),
                  `${experiment.experimentId}-${session.sessionId}.json`,
                  'application/json;charset=utf-8'
                )
              }
            >
              <FileJson className="w-3.5 h-3.5 text-[#0F52BA]" />
              Full Session (JSON)
            </Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
