'use client';

import { projectSurveyDataset } from '../../domain/synthesis/surveyScientificProjection';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Copy,
  FileSpreadsheet,
  FlaskConical,
  Info,
  LineChart,
  MoreHorizontal,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AnalyticalWorkspaceTab,
  DatasetComparisonConfig,
  Experiment,
  FigureConfiguration,
  ReferencePzcMarker,
  ReplicateGroupMeta,
  ActiveModule,
  ResearchAnalyticsTab,
  ResearchAnnotation,
  SurveyAnalysisConfiguration,
  SurveyConfiguration,
  SurveyDataset,
  SurveyMeasurement,
  SurveyMode,
  SurveyWorkspaceTab,
} from '../../domain/models/types';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Modal,
  handleTabListKeyDown,
  inputBaseClass,
} from '../../components/ui/Primitives';
import { SurveyOverviewTab } from './SurveyOverviewTab';
import { MeasurementDataTab } from './MeasurementDataTab';
import { StatisticalAnalysisTab } from './StatisticalAnalysisTab';
import { FiguresComparisonTab } from './FiguresComparisonTab';
import { ResearchInterpretationTab } from './ResearchInterpretationTab';

export interface UptakeSurveyWorkspaceProps {
  experiment: Experiment;
  allExperiments: Experiment[];
  requestedTab?: SurveyWorkspaceTab | null;
  navigationNonce?: number;
  highlightRecordId?: string | null;
  onNavigateToContext?: (target: {
    module: ActiveModule;
    surveyDatasetId?: string;
    analyticalSessionId?: string;
    surveyTab?: SurveyWorkspaceTab;
    analyticalTab?: AnalyticalWorkspaceTab;
    analyticsTab?: ResearchAnalyticsTab;
    highlightRecordId?: string | null;
  }) => void;
  onSelectDataset: (datasetId: string) => void;
  onCreateDataset: (input: {
    datasetId?: string;
    title: string;
    mode: SurveyMode;
    objective?: string;
  }) => void;
  onLoadSyntheticDataset: (mode: SurveyMode) => void;
  onUpdateDatasetMeta: (
    datasetId: string,
    patch: Partial<
      Pick<
        SurveyDataset,
        | 'datasetId'
        | 'title'
        | 'mode'
        | 'objective'
        | 'researcher'
        | 'provenance'
        | 'scientificReviewStatus'
        | 'notes'
        | 'status'
        | 'supportAreaBasis'
      >
    >
  ) => void;
  onDuplicateDataset: (datasetId: string) => void;
  onArchiveDataset: (datasetId: string) => void;
  onDeleteDataset: (datasetId: string) => void;
  onUpdateConfig: (patch: Partial<SurveyConfiguration>) => void;
  onUpdateAnalysisConfig: (patch: Partial<SurveyAnalysisConfiguration>) => void;
  onAddRow: () => void;
  onAddRowsBulk: (rows: SurveyMeasurement[]) => void;
  onDuplicateRows: (rowIds: string[]) => void;
  onUpdateRow: (rowId: string, patch: Partial<SurveyMeasurement>) => void;
  onApplyRowPatches: (
    patches: Array<{ rowId: string; patch: Partial<SurveyMeasurement> }>
  ) => void;
  onDeleteRow: (rowId: string) => void;
  onDeleteRowsBulk: (rowIds: string[]) => void;
  onCreateReplicateGroup: (group: ReplicateGroupMeta) => void;
  onRenameReplicateGroup: (oldGroupId: string, newGroupId: string) => void;
  onUpdateReplicateGroupMeta: (
    groupId: string,
    patch: Partial<ReplicateGroupMeta>
  ) => void;
  onAssignRowsToGroup: (rowIds: string[], targetGroupId: string) => void;
  onRemoveRowFromGroup: (rowId: string) => void;
  onAddReferencePzcMarker: (marker: Omit<ReferencePzcMarker, 'id'>) => void;
  onDeleteReferencePzcMarker: (markerId: string) => void;
  onUpdateFigureConfig: (patch: Partial<FigureConfiguration>) => void;
  onSaveFigurePreset: (name?: string) => void;
  onLoadFigurePreset: (figureId: string) => void;
  onDeleteFigurePreset: (figureId: string) => void;
  onUpdateComparison: (patch: Partial<DatasetComparisonConfig>) => void;
  onAddAnnotation: (
    annotation: Omit<ResearchAnnotation, 'id' | 'createdAt' | 'updatedAt'>
  ) => void;
  onUpdateAnnotation: (
    annotationId: string,
    patch: Partial<ResearchAnnotation>
  ) => void;
  onDeleteAnnotation: (annotationId: string) => void;
}

const WORKSPACE_TABS: Array<{
  id: SurveyWorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'data', label: 'Table', icon: FileSpreadsheet },
  { id: 'figures', label: 'Figure', icon: LineChart },
  { id: 'analysis', label: 'Stats', icon: BarChart3 },
  { id: 'interpretation', label: 'Notes', icon: BookOpen },
  { id: 'overview', label: 'Info', icon: Info },
];

export function UptakeSurveyWorkspace(props: UptakeSurveyWorkspaceProps) {
  const { experiment } = props;
  const [tabState, setTabState] = useState<{
    nonce: number | undefined;
    tab: SurveyWorkspaceTab;
  }>({
    nonce: props.navigationNonce,
    tab: props.requestedTab ?? 'data',
  });
  const activeTab: SurveyWorkspaceTab =
    props.requestedTab &&
    props.navigationNonce !== undefined &&
    tabState.nonce !== props.navigationNonce
      ? props.requestedTab
      : tabState.tab;
  const setActiveTab = (tab: SurveyWorkspaceTab) => {
    setTabState({ nonce: props.navigationNonce, tab });
  };
  const [showArchivedDatasets, setShowArchivedDatasets] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const [newDatasetModalOpen, setNewDatasetModalOpen] = useState(false);
  const [newDsTitle, setNewDsTitle] = useState('');
  const [newDsMode, setNewDsMode] = useState<SurveyMode>('uptake');
  const [newDsObjective, setNewDsObjective] = useState('');
  const [deleteDatasetTarget, setDeleteDatasetTarget] =
    useState<SurveyDataset | null>(null);

  useEffect(() => {
    if (!actionsMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        actionsMenuRef.current &&
        !actionsMenuRef.current.contains(e.target as Node)
      ) {
        setActionsMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionsMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [actionsMenuOpen]);

  const activeDataset = useMemo(() => {
    return (
      experiment.surveyDatasets.find(
        (d) => d.id === experiment.activeSurveyDatasetId
      ) ??
      experiment.surveyDatasets[0] ??
      null
    );
  }, [experiment.surveyDatasets, experiment.activeSurveyDatasetId]);

  const archivedCount = useMemo(
    () => experiment.surveyDatasets.filter((d) => d.status === 'Archived').length,
    [experiment.surveyDatasets]
  );

  const visibleDatasets = useMemo(() => {
    return experiment.surveyDatasets.filter((ds) => {
      if (!showArchivedDatasets && ds.status === 'Archived') {
        return activeDataset?.id === ds.id;
      }
      return true;
    });
  }, [experiment.surveyDatasets, showArchivedDatasets, activeDataset]);

  const handleCreateDatasetSubmit = () => {
    if (!newDsTitle.trim()) return;
    props.onCreateDataset({
      title: newDsTitle.trim(),
      mode: newDsMode,
      objective: newDsObjective.trim(),
    });
    setNewDsTitle('');
    setNewDsObjective('');
    setNewDatasetModalOpen(false);
  };

  const derivedDataset = activeDataset ? projectSurveyDataset(experiment, activeDataset) : null;
  if (!activeDataset) {
    return (
      <div className="p-8 bg-white border border-[#E5E7EB] rounded-[8px] text-center space-y-3">
        <h2 className="text-[15px] font-semibold text-[#111827]">
          No Survey Datasets in Experiment
        </h2>
        <p className="text-[13px] text-[#6B7280]">
          Create a new blank Uptake or PZC / pH Shift survey dataset to begin.
        </p>
        <div className="flex justify-center gap-2">
          <Button
            variant="primary"
            onClick={() => setNewDatasetModalOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            New Survey Dataset
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Two-Row Compact Workspace Header: Row 1 Dataset + Views, Row 2 Basis + KPI Strip (F-03) */}
      <div className="bg-white border border-[#E5E7EB] rounded-[6px]">
        {/* Row 1: Dataset Selector + Actions (left) | Segmented View Tabs (right) */}
        <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <h1 className="sr-only">Survey Data — {experiment.experimentId}</h1>
            <select
              aria-label="Select survey dataset"
              value={activeDataset.id}
              onChange={(e) => props.onSelectDataset(e.target.value)}
              className="h-7 w-full max-w-[320px] min-w-[160px] px-2 text-[12px] font-medium text-[#111827] bg-white border border-[#D1D5DB] rounded-[5px] hover:border-[#9CA3AF] focus:bg-white focus:border-[#2563EB] focus:outline-none truncate cursor-pointer"
            >
              {visibleDatasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.datasetId} · {ds.title} ({ds.mode === 'pzc' ? 'PZC' : 'Uptake'})
                  {ds.status === 'Archived' ? ' [Archived]' : ''}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setNewDsMode(activeDataset.mode);
                setNewDatasetModalOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">New</span>
            </Button>

            {/* Compact Dataset Actions Dropdown */}
            <div ref={actionsMenuRef} className="relative shrink-0">
              <Button
                variant="ghost"
                size="sm"
                ariaLabel="Dataset actions"
                aria-expanded={actionsMenuOpen}
                aria-haspopup="menu"
                onClick={() => setActionsMenuOpen((v) => !v)}
                className="px-1.5 border border-[#E5E7EB]"
              >
                <MoreHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
              </Button>

              {actionsMenuOpen && (
                <div
                  role="menu"
                  aria-label="Survey dataset actions"
                  className="absolute left-0 mt-1 w-52 bg-white border border-[#D1D5DB] rounded-[6px] py-1 z-40 shadow-sm text-[12px]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      props.onLoadSyntheticDataset(activeDataset.mode);
                    }}
                    className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-[#4B5563]" />
                    Load Synthetic Demo Series
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      props.onDuplicateDataset(activeDataset.id);
                    }}
                    className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#4B5563]" />
                    Duplicate Dataset
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      props.onArchiveDataset(activeDataset.id);
                    }}
                    className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5 text-[#4B5563]" />
                    {activeDataset.status === 'Archived'
                      ? 'Restore Dataset'
                      : 'Archive Dataset'}
                  </button>
                  {archivedCount > 0 && (
                    <label className="w-full px-3 py-1.5 text-left text-[#4B5563] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showArchivedDatasets}
                        onChange={(e) => setShowArchivedDatasets(e.target.checked)}
                        className="accent-[#0F52BA]"
                      />
                      <span>Show Archived ({archivedCount})</span>
                    </label>
                  )}
                  <div className="my-1 border-t border-[#E5E7EB]" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={experiment.surveyDatasets.length <= 1}
                    onClick={() => {
                      setActionsMenuOpen(false);
                      setDeleteDatasetTarget(activeDataset);
                    }}
                    className="w-full px-3 py-1.5 text-left text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-40 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Dataset
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Segmented Task Views */}
          <nav
            aria-label="Uptake and PZC research views"
            role="tablist"
            className="inline-flex items-center p-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] shrink-0"
          >
            {WORKSPACE_TABS.map((tab, idx) => {
              const Icon = tab.icon;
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
                      WORKSPACE_TABS.map((t) => t.id),
                      idx,
                      setActiveTab
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium rounded-[4px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                      : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{tab.label}</span>
                  {tab.id === 'data' && (
                    <span className="font-mono text-[10.5px] text-[#6B7280]">
                      ({activeDataset.measurements.length})
                    </span>
                  )}
                  {tab.id === 'interpretation' &&
                    activeDataset.annotations.length > 0 && (
                      <span className="font-mono text-[10.5px] text-[#6B7280]">
                        ({activeDataset.annotations.length})
                      </span>
                    )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Row 2: Compact Basis Controls & Dataset KPI Strip */}
        {(() => {
          const snapshotBet =
            activeDataset.supportSnapshot?.supportData?.betSurfaceArea.value ??
            experiment.batch.supportSnapshot?.supportData?.betSurfaceArea.value ??
            null;
          const lotBet =
            experiment.batch.supportBatchInstance?.measuredBetSurfaceAreaM2G ??
            null;
          const hasDifferingLotBet =
            lotBet !== null &&
            (snapshotBet === null || Math.abs(lotBet - snapshotBet) > 1e-6);
          const usingLotBet = Boolean(activeDataset.supportAreaBasis?.experimentLot);
          const flaggedCount = activeDataset.measurements.filter(
            (m) => m.qualityStatus === 'flagged'
          ).length;
          const excludedCount = activeDataset.measurements.filter(
            (m) => m.qualityStatus === 'excluded_by_user'
          ).length;
          return (
            <div
              data-testid="survey-basis-kpi-strip"
              className="px-2.5 py-1.5 border-t border-[#E5E7EB] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
            >
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-[#4B5563]">
                  <span className="font-medium whitespace-nowrap">
                    Survey BET source
                  </span>
                  <select
                    aria-label="Survey BET source"
                    className="h-6.5 px-1.5 text-[11.5px] text-[#111827] bg-white border border-[#D1D5DB] rounded-[4px] focus:border-[#2563EB] focus:outline-none cursor-pointer"
                    value={usingLotBet ? 'lot' : 'snapshot'}
                    onChange={(e) =>
                      props.onUpdateDatasetMeta(activeDataset.id, {
                        supportAreaBasis: {
                          experimentLot: e.target.value === 'lot',
                          lotIdentity:
                            experiment.batch.supportBatchInstance?.batchNo ?? '',
                          measuredBetM2G: null,
                        },
                      })
                    }
                  >
                    <option value="snapshot">
                      Captured supplier / survey area
                    </option>
                    <option value="lot">Linked experiment lot BET</option>
                  </select>
                </label>

                {hasDifferingLotBet && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-mono text-[10.5px]"
                    title="Experiment lot has a measured BET value that differs from the captured snapshot BET"
                  >
                    Lot BET {lotBet.toFixed(1)} m²/g
                    {snapshotBet !== null
                      ? ` vs snapshot ${snapshotBet.toFixed(1)} m²/g`
                      : ''}
                    {usingLotBet ? ' (active)' : ' (available)'}
                  </span>
                )}

                <label className="inline-flex items-center gap-1.5 text-[#4B5563]">
                  <span className="font-medium whitespace-nowrap">
                    Uptake source
                  </span>
                  <select
                    aria-label="Survey uptake source"
                    className="h-6.5 px-1.5 text-[11.5px] text-[#111827] bg-white border border-[#D1D5DB] rounded-[4px] focus:border-[#2563EB] focus:outline-none cursor-pointer"
                    value={activeDataset.config.uptakeResultSource ?? 'recorded'}
                    onChange={(e) =>
                      props.onUpdateConfig({
                        uptakeResultSource: e.target.value as
                          | 'recorded'
                          | 'inferred',
                      })
                    }
                  >
                    <option value="recorded">Recorded</option>
                    <option value="inferred">
                      Live inferred (source-linked)
                    </option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] text-[#4B5563] tabular-nums">
                <span className="px-1.5 py-0.5 rounded-[3px] bg-white border border-[#E5E7EB] text-[#111827]">
                  {activeDataset.mode === 'pzc' ? 'PZC Series' : 'Uptake Series'}
                </span>
                <span>{activeDataset.measurements.length} rows</span>
                {flaggedCount > 0 && (
                  <span className="text-[#92400E]">· {flaggedCount} flagged</span>
                )}
                {excludedCount > 0 && (
                  <span className="text-[#6B7280]">· {excludedCount} excluded</span>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Compact Read-Only Mode & Authoritative Material Snapshot Reference Strip */}
      {(() => {
        const support = experiment.batch.supportSnapshot?.supportData;
        const precursor = experiment.batch.precursorSnapshot?.precursorData;
        const isPzcMode = activeDataset.mode === 'pzc';
        return (
          <div
            data-testid="survey-material-context-strip"
            className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11.5px]"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span
                className={`inline-flex items-center px-1.5 py-0.5 text-[10.5px] font-medium rounded-[4px] border shrink-0 ${
                  isPzcMode
                    ? 'bg-white border-[#D1D5DB] text-[#374151]'
                    : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                }`}
              >
                {isPzcMode
                  ? 'PZC / pH Shift · Support Surface Charge'
                  : 'Uptake Survey · Adsorption Series'}
              </span>
              {support && (
                <span className="text-[#374151] min-w-0">
                  <span className="text-[#6B7280]">Support:</span>{' '}
                  <span className="font-medium text-[#111827]">{support.name}</span>
                  {support.betSurfaceArea?.value !== null &&
                    support.betSurfaceArea?.value !== undefined && (
                      <span className="font-mono text-[#4B5563] whitespace-nowrap">
                        {' '}
                        · BET {support.betSurfaceArea.value}{' '}
                        {support.betSurfaceArea.unit || 'm²/g'}
                      </span>
                    )}
                  {support.pzc?.value !== null &&
                    support.pzc?.value !== undefined && (
                      <span className="font-mono text-[#4B5563] whitespace-nowrap">
                        {' '}
                        · Ref. PZC {support.pzc.value}
                      </span>
                    )}
                </span>
              )}
              {precursor && !isPzcMode && (
                <span className="text-[#374151] min-w-0">
                  <span className="text-[#6B7280]">Precursor:</span>{' '}
                  <span className="font-mono font-medium text-[#111827] whitespace-nowrap">
                    {precursor.formula}
                  </span>
                  <span className="font-mono text-[#4B5563] whitespace-nowrap">
                    {' '}
                    ({precursor.metalIdentity}
                    {precursor.molarMass?.value !== null &&
                    precursor.molarMass?.value !== undefined
                      ? ` · ${precursor.molarMass.value} ${precursor.molarMass.unit || 'g/mol'}`
                      : ''}
                    )
                  </span>
                </span>
              )}
              {!support && !precursor && (
                <span className="text-[#6B7280]">
                  No material snapshot assigned yet.
                </span>
              )}
            </div>
            {props.onNavigateToContext && (
              <button
                type="button"
                onClick={() =>
                  props.onNavigateToContext?.({ module: 'batch-synthesis' })
                }
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0F52BA] hover:underline shrink-0 cursor-pointer"
              >
                <span>Materials</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
              </button>
            )}
          </div>
        );
      })()}

      {/* Active View Panel */}
      <div>
        {activeTab === 'overview' && (
          <SurveyOverviewTab
            experiment={experiment}
            dataset={activeDataset}
            onUpdateDatasetMeta={(patch) =>
              props.onUpdateDatasetMeta(activeDataset.id, patch)
            }
            onUpdateConfig={props.onUpdateConfig}
          />
        )}

        {activeTab === 'data' && (
          <MeasurementDataTab
            experiment={experiment}
            dataset={activeDataset}
            highlightRecordId={props.highlightRecordId}
            navigationNonce={props.navigationNonce}
            onNavigateToContext={props.onNavigateToContext}
            onSwitchSurveyTab={setActiveTab}
            onAddRow={props.onAddRow}
            onAddRowsBulk={props.onAddRowsBulk}
            onDuplicateRows={props.onDuplicateRows}
            onUpdateRow={props.onUpdateRow}
            onApplyRowPatches={props.onApplyRowPatches}
            onDeleteRow={props.onDeleteRow}
            onDeleteRowsBulk={props.onDeleteRowsBulk}
          />
        )}

        {activeTab === 'analysis' && (
          <StatisticalAnalysisTab
            experiment={experiment}
            dataset={derivedDataset ?? activeDataset}
            onUpdateAnalysisConfig={props.onUpdateAnalysisConfig}
            onCreateReplicateGroup={props.onCreateReplicateGroup}
            onRenameReplicateGroup={props.onRenameReplicateGroup}
            onUpdateReplicateGroupMeta={props.onUpdateReplicateGroupMeta}
            onAssignRowsToGroup={props.onAssignRowsToGroup}
            onRemoveRowFromGroup={props.onRemoveRowFromGroup}
            onUpdateRow={props.onUpdateRow}
            onAddReferencePzcMarker={props.onAddReferencePzcMarker}
            onDeleteReferencePzcMarker={props.onDeleteReferencePzcMarker}
          />
        )}

        {activeTab === 'figures' && (
          <FiguresComparisonTab
            experiment={experiment}
            allExperiments={props.allExperiments}
            dataset={derivedDataset ?? activeDataset}
            onUpdateFigureConfig={props.onUpdateFigureConfig}
            onSaveFigurePreset={props.onSaveFigurePreset}
            onLoadFigurePreset={props.onLoadFigurePreset}
            onDeleteFigurePreset={props.onDeleteFigurePreset}
            onUpdateComparison={props.onUpdateComparison}
          />
        )}

        {activeTab === 'interpretation' && (
          <ResearchInterpretationTab
            experiment={experiment}
            dataset={activeDataset}
            onAddAnnotation={props.onAddAnnotation}
            onUpdateAnnotation={props.onUpdateAnnotation}
            onDeleteAnnotation={props.onDeleteAnnotation}
          />
        )}
      </div>

      {/* Create New Survey Dataset Modal */}
      <Modal
        open={newDatasetModalOpen}
        onClose={() => setNewDatasetModalOpen(false)}
        title="Create New Survey Dataset"
        description="Creates an independent, empty experimental series inside the active experiment record."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3.5">
          <div>
            <FieldLabel htmlFor="new-ds-title" required>
              Dataset Title
            </FieldLabel>
            <input
              id="new-ds-title"
              type="text"
              value={newDsTitle}
              onChange={(e) => setNewDsTitle(e.target.value)}
              placeholder="e.g., Pt/SiO2 Uptake Series — 1000 m²/L"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="new-ds-mode" required>
              Survey Type
            </FieldLabel>
            <select
              id="new-ds-mode"
              value={newDsMode}
              onChange={(e) => setNewDsMode(e.target.value as SurveyMode)}
              className={inputBaseClass}
            >
              <option value="uptake">Uptake Survey</option>
              <option value="pzc">PZC / pH Shift Survey</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="new-ds-obj">Research Objective</FieldLabel>
            <textarea
              id="new-ds-obj"
              rows={2}
              value={newDsObjective}
              onChange={(e) => setNewDsObjective(e.target.value)}
              placeholder="Brief experimental question for this series..."
              className="w-full p-2.5 text-[12.5px] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setNewDatasetModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!newDsTitle.trim()}
              onClick={handleCreateDatasetSubmit}
            >
              Create Dataset
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Dataset Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteDatasetTarget)}
        title="Delete Survey Dataset"
        message={`Permanently delete dataset "${deleteDatasetTarget?.datasetId} — ${deleteDatasetTarget?.title}" and all ${deleteDatasetTarget?.measurements.length ?? 0} measurement rows, saved figures, and annotations?`}
        confirmLabel="Delete Dataset"
        variant="danger"
        onConfirm={() => {
          if (deleteDatasetTarget) {
            props.onDeleteDataset(deleteDatasetTarget.id);
          }
          setDeleteDatasetTarget(null);
        }}
        onCancel={() => setDeleteDatasetTarget(null)}
      />
    </div>
  );
}
