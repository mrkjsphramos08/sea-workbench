'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Copy,
  Database,
  FlaskConical,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  AnalyticalAnalyte,
  AnalyticalComparisonConfig,
  AnalyticalFigureConfiguration,
  AnalyticalQualityIssueCategory,
  AnalyticalReviewStatus,
  ActiveModule,
  AnalyticalSession,
  AnalyticalWorkspaceTab,
  CalibrationDataset,
  CalibrationStandard,
  DataProvenance,
  DilutionRecord,
  Experiment,
  ImportMappingTemplate,
  InstrumentImportRecord,
  InstrumentMeasurement,
  InstrumentType,
  ResearchAnalyticsTab,
  SampleStage,
  SurveyWorkspaceTab,
} from '../../domain/models/types';
import {
  getActiveAnalyte,
  getActiveAnalyticalSession,
  getActiveCalibrationDataset,
} from '../../domain/models/projections';
import {
  analyzeCalibrationDataset,
  detectAnalyticalQualityIssues,
  evaluateAnalyticalSessionOverview,
  evaluateDilutionConsistency,
} from '../../domain/calculations/seaMath';
import { lookupElementReference } from '../../domain/synthesis/synthesisWorksheetEngine';
import { AnalyticalOverviewTab } from './AnalyticalOverviewTab';
import { CalibrationRegressionTab } from './CalibrationRegressionTab';
import { SampleMeasurementsTab } from './SampleMeasurementsTab';
import { DilutionRecordsTab } from './DilutionRecordsTab';
import { QualityReviewTab } from './QualityReviewTab';
import { AnalyticalFiguresComparisonTab } from './AnalyticalFiguresComparisonTab';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Modal,
  handleTabListKeyDown,
  inputBaseClass,
} from '../../components/ui/Primitives';

const INSTRUMENT_TECHNIQUES: InstrumentType[] = [
  'ICP-OES',
  'Flame AAS',
  'Graphite Furnace AAS',
  'AAS',
  'ICP-MS',
  'UV-Vis',
  'Other',
];

const TABS: Array<{ id: AnalyticalWorkspaceTab; label: string }> = [
  { id: 'samples', label: 'Samples' },
  { id: 'calibration', label: 'Calibration' },
  { id: 'dilutions', label: 'Dilutions' },
  { id: 'figures', label: 'Figure' },
  { id: 'quality', label: 'Review' },
  { id: 'overview', label: 'Info' },
];

export interface DilutionStandardsWorkspaceProps {
  experiment: Experiment;
  templates: ImportMappingTemplate[];
  requestedTab?: AnalyticalWorkspaceTab | null;
  requestedSampleFilter?: string | null;
  navigationNonce?: number;
  highlightRecordId?: string | null;
  returnContext?: {
    module: ActiveModule;
    label: string;
    synthesisView?: 'materials' | 'plan' | 'trials' | 'results' | null;
    synthesisTrialId?: string | null;
    synthesisComponentId?: string | null;
    analyticalFilter?: string | null;
  } | null;
  onReturnToOrigin?: () => void;
  onNavigateToContext?: (target: {
    module: ActiveModule;
    surveyDatasetId?: string;
    analyticalSessionId?: string;
    surveyTab?: SurveyWorkspaceTab;
    analyticalTab?: AnalyticalWorkspaceTab;
    analyticsTab?: ResearchAnalyticsTab;
    highlightRecordId?: string | null;
  }) => void;

  // Session Management
  onSelectSession: (sessionId: string) => void;
  onCreateSession: (input: {
    sessionId?: string;
    title: string;
    technique: InstrumentType;
    customTechniqueName?: string;
    analyst?: string;
  }) => void;
  onLoadSyntheticSession: (technique: 'ICP-OES' | 'Flame AAS') => void;
  onUpdateSessionMeta: (
    sessionId: string,
    patch: Partial<
      Pick<
        AnalyticalSession,
        | 'sessionId'
        | 'title'
        | 'technique'
        | 'customTechniqueName'
        | 'instrumentManufacturer'
        | 'instrumentModel'
        | 'instrumentIdentifier'
        | 'methodReference'
        | 'analyst'
        | 'analysisDate'
        | 'matrixDescription'
        | 'conditionsNote'
        | 'observations'
        | 'provenance'
        | 'scientificReviewStatus'
        | 'notes'
        | 'status'
      >
    >
  ) => void;
  onDuplicateSession: (sessionId: string) => void;
  onArchiveSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;

  // Multi-Analyte Management
  onSelectAnalyte: (analyteId: string) => void;
  onAddAnalyte: (analyte: Omit<AnalyticalAnalyte, 'id'>) => void;
  onUpdateAnalyte: (analyteId: string, patch: Partial<AnalyticalAnalyte>) => void;
  onDeleteAnalyte: (analyteId: string) => void;

  // Multi-Calibration Dataset Management
  onSelectCalDataset: (calId: string) => void;
  onCreateCalDataset: (input: {
    calibrationId?: string;
    title: string;
    analyteId: string | null;
    concUnit: string;
    responseUnit: string;
    referenceMethod?: string;
  }) => void;
  onDuplicateCalDataset: (calId: string) => void;
  onUpdateCalDatasetMeta: (
    calId: string,
    patch: Partial<
      Pick<
        CalibrationDataset,
        | 'calibrationId'
        | 'title'
        | 'analyteId'
        | 'referenceMethod'
        | 'concUnit'
        | 'responseUnit'
        | 'analyst'
        | 'analysisDate'
        | 'provenance'
        | 'notes'
      >
    >
  ) => void;
  onDeleteCalDataset: (calId: string) => void;
  onAddStandard: (calId: string, initial?: Partial<CalibrationStandard>) => void;
  onAddStandardsBulk: (calId: string, standards: CalibrationStandard[]) => void;
  onUpdateStandard: (
    calId: string,
    stdId: string,
    patch: Partial<CalibrationStandard>
  ) => void;
  onDeleteStandard: (calId: string, stdId: string) => void;

  // Sample Measurements & Bulk Import
  onAddSample: (stage?: SampleStage) => void;
  onAddSamplesBulk: (
    rows: InstrumentMeasurement[],
    importRecord?: InstrumentImportRecord
  ) => void;
  onDuplicateSamples: (rowIds: string[]) => void;
  onBulkUpdateSamples: (
    rowIds: string[],
    patch: Partial<InstrumentMeasurement>
  ) => void;
  onUpdateSample: (rowId: string, patch: Partial<InstrumentMeasurement>) => void;
  onApplySamplePatches: (
    patches: Array<{ rowId: string; patch: Partial<InstrumentMeasurement> }>
  ) => void;
  onDeleteSample: (rowId: string) => void;
  onDeleteSamplesBulk: (rowIds: string[]) => void;

  // Import Mapping Templates
  onSaveTemplate: (
    template: Omit<ImportMappingTemplate, 'id' | 'createdAt'>
  ) => void;
  onDeleteTemplate: (templateId: string) => void;

  // Survey <-> Analytical Linkage
  onLinkToSurvey: (params: {
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
    instrumentMeasurementId: string;
  }) => void;
  onUnlinkFromSurvey: (params: {
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
  }) => void;
  onApplyAnalyticalToSurvey: (params: {
    surveyDatasetId: string;
    surveyMeasurementId: string;
    stage: 'Initial' | 'Final';
    effectiveConcPpm: number;
  }) => void;

  // Dilution Records
  onAddDilutionRecord: (record: Omit<DilutionRecord, 'id'>) => void;
  onUpdateDilutionRecord: (
    recordId: string,
    patch: Partial<DilutionRecord>
  ) => void;
  onDeleteDilutionRecord: (recordId: string) => void;

  // Quality Review Workflow
  onUpdateReviewStatus: (input: {
    issueKey: string;
    category: AnalyticalQualityIssueCategory;
    recordId: string;
    recordLabel: string;
    description: string;
    provenance: DataProvenance;
    status: AnalyticalReviewStatus;
    researcherNotes: string;
    author: string;
  }) => void;

  // Analytical Figure Studio & Cross-Session Comparison
  onUpdateFigureConfig: (patch: Partial<AnalyticalFigureConfiguration>) => void;
  onSaveFigurePreset: (name?: string) => void;
  onLoadFigurePreset: (figureId: string) => void;
  onDeleteFigurePreset: (figureId: string) => void;
  onUpdateComparison: (patch: Partial<AnalyticalComparisonConfig>) => void;
}

export function DilutionStandardsWorkspace({
  experiment,
  templates,
  requestedTab,
  requestedSampleFilter = null,
  navigationNonce,
  highlightRecordId,
  returnContext = null,
  onReturnToOrigin,
  onNavigateToContext,
  onSelectSession,
  onCreateSession,
  onLoadSyntheticSession,
  onUpdateSessionMeta,
  onDuplicateSession,
  onArchiveSession,
  onDeleteSession,
  onSelectAnalyte,
  onAddAnalyte,
  onUpdateAnalyte,
  onDeleteAnalyte,
  onSelectCalDataset,
  onCreateCalDataset,
  onDuplicateCalDataset,
  onUpdateCalDatasetMeta,
  onDeleteCalDataset,
  onAddStandard,
  onAddStandardsBulk,
  onUpdateStandard,
  onDeleteStandard,
  onAddSample,
  onAddSamplesBulk,
  onDuplicateSamples,
  onBulkUpdateSamples,
  onUpdateSample,
  onApplySamplePatches,
  onDeleteSample,
  onDeleteSamplesBulk,
  onSaveTemplate,
  onDeleteTemplate,
  onLinkToSurvey,
  onUnlinkFromSurvey,
  onApplyAnalyticalToSurvey,
  onAddDilutionRecord,
  onUpdateDilutionRecord,
  onDeleteDilutionRecord,
  onUpdateReviewStatus,
  onUpdateFigureConfig,
  onSaveFigurePreset,
  onLoadFigurePreset,
  onDeleteFigurePreset,
  onUpdateComparison,
}: DilutionStandardsWorkspaceProps) {
  const [tabState, setTabState] = useState<{
    nonce: number | undefined;
    tab: AnalyticalWorkspaceTab;
  }>({
    nonce: navigationNonce,
    tab: requestedTab ?? 'samples',
  });
  const activeTab: AnalyticalWorkspaceTab =
    requestedTab && navigationNonce !== undefined && tabState.nonce !== navigationNonce
      ? requestedTab
      : tabState.tab;
  const setActiveTab = (tab: AnalyticalWorkspaceTab) => {
    setTabState({ nonce: navigationNonce, tab });
  };
  const [showArchived, setShowArchived] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const sessionMenuRef = useRef<HTMLDivElement>(null);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSessionCode, setNewSessionCode] = useState('');
  const [newTechnique, setNewTechnique] = useState<InstrumentType>('ICP-OES');
  const [newCustomTechnique, setNewCustomTechnique] = useState('');
  const [newAnalyst, setNewAnalyst] = useState(experiment.researcher || '');

  const [deleteSessionTarget, setDeleteSessionTarget] =
    useState<AnalyticalSession | null>(null);

  useEffect(() => {
    if (!sessionMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        sessionMenuRef.current &&
        !sessionMenuRef.current.contains(e.target as Node)
      ) {
        setSessionMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSessionMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [sessionMenuOpen]);

  const sessions = useMemo(
    () => experiment.analyticalSessions ?? [],
    [experiment.analyticalSessions]
  );
  const activeSession = getActiveAnalyticalSession(experiment);
  const activeAnalyte = activeSession ? getActiveAnalyte(activeSession) : null;
  const activeCalDataset = activeSession
    ? getActiveCalibrationDataset(activeSession)
    : null;

  const autoSeededRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!activeSession || activeSession.analytes.length === 0) return;
    const first = activeSession.analytes[0];
    if (first.symbol.trim()) return;
    const key = `${experiment.uuid}:${activeSession.id}:${first.id}`;
    if (autoSeededRef.current.has(key)) return;
    const m1 = experiment.batch.metalComponents?.[0];
    const fallbackMetal =
      experiment.batch.precursorSnapshot?.precursorData?.metalIdentity?.trim() ||
      '';
    const candidateSymbol =
      m1?.elementSymbol?.trim() ||
      fallbackMetal.split(/[\s(,]/)[0]?.trim() ||
      '';
    if (!candidateSymbol) return;
    const elRef = lookupElementReference(candidateSymbol);
    const symbol = elRef?.symbol || candidateSymbol;
    const isPlaceholderName =
      !first.name.trim() ||
      /^primary\s+analyte$/i.test(first.name.trim()) ||
      /^analyte\s*1$/i.test(first.name.trim());
    const name = isPlaceholderName
      ? m1?.elementName?.trim() || elRef?.name || symbol
      : first.name;
    autoSeededRef.current.add(key);
    onUpdateAnalyte(first.id, { symbol, name });
  }, [
    activeSession,
    experiment.uuid,
    experiment.batch.metalComponents,
    experiment.batch.precursorSnapshot,
    onUpdateAnalyte,
  ]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (!showArchived && s.status === 'Archived') {
        if (!activeSession || s.id !== activeSession.id) return false;
      }
      return true;
    });
  }, [sessions, showArchived, activeSession]);

  // Derived shared Phase 4 calculations (single source of truth)
  const calibrationAnalysis = useMemo(
    () =>
      activeCalDataset ? analyzeCalibrationDataset(activeCalDataset) : null,
    [activeCalDataset]
  );

  const dilutionDiagnostics = useMemo(
    () => (activeSession ? evaluateDilutionConsistency(activeSession) : []),
    [activeSession]
  );

  const qualityIssues = useMemo(
    () =>
      activeSession
        ? detectAnalyticalQualityIssues(experiment, activeSession)
        : [],
    [activeSession, experiment]
  );

  const overview = useMemo(
    () =>
      activeSession
        ? evaluateAnalyticalSessionOverview(experiment, activeSession)
        : null,
    [activeSession, experiment]
  );

  const openQualityCount = overview?.openQualityIssueCount ?? 0;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `${newTechnique} Analytical Session`;
    onCreateSession({
      sessionId: newSessionCode.trim() || undefined,
      title,
      technique: newTechnique,
      customTechniqueName:
        newTechnique === 'Other' ? newCustomTechnique.trim() : undefined,
      analyst: newAnalyst.trim() || experiment.researcher,
    });
    setNewModalOpen(false);
    setNewTitle('');
    setNewSessionCode('');
    setNewCustomTechnique('');
    setActiveTab('samples');
  };

  const archivedCount = sessions.filter((s) => s.status === 'Archived').length;

  return (
    <div className="space-y-2.5">
      {/* Unified Compact Analytical Bar: Return Pill + Session + Analyte + Actions + Segmented Views */}
      <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
          <h1 className="sr-only">Analytical Data — {experiment.experimentId}</h1>
          {returnContext && onReturnToOrigin && (
            <button
              type="button"
              data-testid="return-to-origin-pill"
              onClick={onReturnToOrigin}
              className="inline-flex items-center gap-1 h-7 px-2.5 text-[12px] font-semibold text-[#0F52BA] bg-[#EFF6FF] border border-[#93C5FD] rounded-[5px] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>{returnContext.label}</span>
            </button>
          )}
          <select
            id="analytical-session-selector"
            aria-label="Select analytical session"
            value={activeSession?.id ?? ''}
            onChange={(e) => onSelectSession(e.target.value)}
            className={`h-7 min-w-[140px] px-2 text-[12px] font-medium text-[#111827] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] hover:border-[#D1D5DB] focus:bg-white focus:border-[#0F52BA] truncate cursor-pointer ${
              returnContext
                ? 'max-w-[190px] xl:max-w-[220px]'
                : 'max-w-[260px] sm:max-w-[320px]'
            }`}
          >
            {filteredSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.sessionId} · {s.technique} — {s.title}
                {s.status === 'Archived' ? ' [Archived]' : ''}
              </option>
            ))}
            {filteredSessions.length === 0 && (
              <option value="">No sessions</option>
            )}
          </select>

          {activeSession && activeSession.analytes.length > 0 && (
            <div className="inline-flex items-center gap-1 h-7 pl-2 pr-1 bg-[#EFF6FF] border border-[#BFDBFE] rounded-[5px]">
              <label
                htmlFor="analytical-active-analyte-selector"
                className="text-[10.5px] font-medium text-[#1E40AF] whitespace-nowrap"
                title="Active analyte for calibration curves, regression diagnostics, and analytical figures (independent of the sample table analyte filter)"
              >
                Cal. Analyte:
              </label>
              <select
                id="analytical-active-analyte-selector"
                aria-label="Calibration active analyte"
                title="Active analyte for calibration curves, regression diagnostics, and analytical figures (independent of the sample table analyte filter)"
                value={activeAnalyte?.id ?? ''}
                onChange={(e) => onSelectAnalyte(e.target.value)}
                className="h-6 pr-1 text-[12px] font-mono text-[#0F52BA] bg-transparent border-0 focus:outline-none cursor-pointer"
              >
                {activeSession.analytes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.symbol}
                    {a.wavelengthNm !== null ? ` (${a.wavelengthNm} nm)` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setNewAnalyst(experiment.researcher || '');
              setNewModalOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">New</span>
          </Button>

          {/* Session Actions Menu */}
          <div ref={sessionMenuRef} className="relative">
            <Button
              variant="ghost"
              size="sm"
              ariaLabel="Session actions"
              aria-expanded={sessionMenuOpen}
              aria-haspopup="menu"
              onClick={() => setSessionMenuOpen((v) => !v)}
              className="px-1.5 border border-[#E5E7EB]"
            >
              <MoreHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Button>

            {sessionMenuOpen && (
              <div
                role="menu"
                aria-label="Analytical session actions"
                className="absolute left-0 mt-1 w-52 bg-white border border-[#D1D5DB] rounded-[6px] py-1 z-40 shadow-sm text-[12px]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSessionMenuOpen(false);
                    onLoadSyntheticSession('ICP-OES');
                  }}
                  className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-[#4B5563]" />
                  Load Demo ICP-OES
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSessionMenuOpen(false);
                    onLoadSyntheticSession('Flame AAS');
                  }}
                  className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#4B5563]" />
                  Load Demo Flame AAS
                </button>
                {activeSession && (
                  <>
                    <div className="my-1 border-t border-[#E5E7EB]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSessionMenuOpen(false);
                        onDuplicateSession(activeSession.id);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#4B5563]" />
                      Duplicate Session
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSessionMenuOpen(false);
                        onArchiveSession(activeSession.id);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[#111827] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer"
                    >
                      {activeSession.status === 'Archived' ? (
                        <RotateCcw className="w-3.5 h-3.5 text-[#4B5563]" />
                      ) : (
                        <Archive className="w-3.5 h-3.5 text-[#4B5563]" />
                      )}
                      {activeSession.status === 'Archived'
                        ? 'Restore Session'
                        : 'Archive Session'}
                    </button>
                    {archivedCount > 0 && (
                      <label className="w-full px-3 py-1.5 text-left text-[#4B5563] hover:bg-[#F3F4F6] flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showArchived}
                          onChange={(e) => setShowArchived(e.target.checked)}
                          className="accent-[#0F52BA]"
                        />
                        <span>Show Archived ({archivedCount})</span>
                      </label>
                    )}
                    <div className="my-1 border-t border-[#E5E7EB]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSessionMenuOpen(false);
                        setDeleteSessionTarget(activeSession);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[#991B1B] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Session
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Segmented Analytical Views */}
        {activeSession && overview && (
          <div
            role="tablist"
            aria-label="Analytical chemistry workspace views"
            className="inline-flex items-center p-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] overflow-x-auto max-w-full"
          >
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) =>
                    handleTabListKeyDown(
                      e,
                      TABS.map((t) => t.id),
                      idx,
                      setActiveTab
                    )
                  }
                  className={`px-2.5 py-1 text-[12px] font-medium rounded-[4px] whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    selected
                      ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                      : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.id === 'samples' && (
                    <span className="font-mono text-[10.5px] text-[#6B7280]">
                      ({activeSession.sampleMeasurements.length})
                    </span>
                  )}
                  {tab.id === 'quality' && openQualityCount > 0 && (
                    <span className="font-mono text-[10px] px-1 rounded-[3px] bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                      {openQualityCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty State if all sessions were deleted */}
      {!activeSession || !overview ? (
        <EmptyState
          title="No Analytical Sessions Recorded"
          description="Create a blank ICP-OES, AAS, ICP-MS, or UV-Vis analytical session, or load a synthetic demonstration session."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" onClick={() => setNewModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                New Analytical Session
              </Button>
              <Button
                variant="secondary"
                onClick={() => onLoadSyntheticSession('ICP-OES')}
              >
                Load Synthetic ICP-OES Demo
              </Button>
            </div>
          }
        />
      ) : (
        <>

          {/* Active Sub-View */}
          {activeTab === 'overview' && (
            <AnalyticalOverviewTab
              session={activeSession}
              overview={overview}
              onUpdateSessionMeta={(patch) =>
                onUpdateSessionMeta(activeSession.id, patch)
              }
              onSelectAnalyte={onSelectAnalyte}
              onAddAnalyte={onAddAnalyte}
              onUpdateAnalyte={onUpdateAnalyte}
              onDeleteAnalyte={onDeleteAnalyte}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'calibration' && (
            <CalibrationRegressionTab
              experimentId={experiment.experimentId}
              session={activeSession}
              activeCalDataset={activeCalDataset}
              calibrationAnalysis={calibrationAnalysis}
              onSelectCalDataset={onSelectCalDataset}
              onCreateCalDataset={onCreateCalDataset}
              onDuplicateCalDataset={onDuplicateCalDataset}
              onUpdateCalDatasetMeta={onUpdateCalDatasetMeta}
              onDeleteCalDataset={onDeleteCalDataset}
              onAddStandard={onAddStandard}
              onAddStandardsBulk={onAddStandardsBulk}
              onUpdateStandard={onUpdateStandard}
              onDeleteStandard={onDeleteStandard}
            />
          )}

          {activeTab === 'samples' && (
            <SampleMeasurementsTab
              experiment={experiment}
              session={activeSession}
              activeAnalyte={activeAnalyte}
              activeCalDataset={activeCalDataset}
              calibrationAnalysis={calibrationAnalysis}
              highlightRecordId={highlightRecordId}
              requestedSampleFilter={requestedSampleFilter}
              navigationNonce={navigationNonce}
              onNavigateToContext={onNavigateToContext}
              onSwitchAnalyticalTab={setActiveTab}
              templates={templates}
              onAddSample={onAddSample}
              onAddSamplesBulk={onAddSamplesBulk}
              onDuplicateSamples={onDuplicateSamples}
              onBulkUpdateSamples={onBulkUpdateSamples}
              onUpdateSample={onUpdateSample}
              onApplySamplePatches={onApplySamplePatches}
              onDeleteSample={onDeleteSample}
              onDeleteSamplesBulk={onDeleteSamplesBulk}
              onSaveTemplate={onSaveTemplate}
              onDeleteTemplate={onDeleteTemplate}
              onLinkToSurvey={onLinkToSurvey}
              onUnlinkFromSurvey={onUnlinkFromSurvey}
              onApplyAnalyticalToSurvey={onApplyAnalyticalToSurvey}
            />
          )}

          {activeTab === 'dilutions' && (
            <DilutionRecordsTab
              experimentId={experiment.experimentId}
              session={activeSession}
              diagnostics={dilutionDiagnostics}
              onAddDilutionRecord={onAddDilutionRecord}
              onUpdateDilutionRecord={onUpdateDilutionRecord}
              onDeleteDilutionRecord={onDeleteDilutionRecord}
            />
          )}

          {activeTab === 'quality' && (
            <QualityReviewTab
              experimentId={experiment.experimentId}
              session={activeSession}
              issues={qualityIssues}
              analystName={activeSession.analyst || experiment.researcher || 'Analyst'}
              onUpdateReviewStatus={onUpdateReviewStatus}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'figures' && (
            <AnalyticalFiguresComparisonTab
              experiment={experiment}
              session={activeSession}
              activeCalDataset={activeCalDataset}
              calibrationAnalysis={calibrationAnalysis}
              qualityIssues={qualityIssues}
              onUpdateFigureConfig={onUpdateFigureConfig}
              onSaveFigurePreset={onSaveFigurePreset}
              onLoadFigurePreset={onLoadFigurePreset}
              onDeleteFigurePreset={onDeleteFigurePreset}
              onUpdateComparison={onUpdateComparison}
            />
          )}
        </>
      )}

      {/* New Blank Analytical Session Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="New Blank Analytical Session"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <p className="text-[12.5px] text-[#4B5563]">
            Create a clean, empty analytical session with no fabricated
            standards or sample concentrations. Configure analytes, calibrations,
            and measurements manually or via CSV/TSV import.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="new-ana-code">
                Session Code (Optional)
              </FieldLabel>
              <input
                id="new-ana-code"
                type="text"
                value={newSessionCode}
                onChange={(e) => setNewSessionCode(e.target.value)}
                placeholder="Auto-assigned (e.g. ANA-003)"
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="new-ana-technique">
                Analytical Technique
              </FieldLabel>
              <select
                id="new-ana-technique"
                value={newTechnique}
                onChange={(e) =>
                  setNewTechnique(e.target.value as InstrumentType)
                }
                className={inputBaseClass}
              >
                {INSTRUMENT_TECHNIQUES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {newTechnique === 'Other' && (
            <div>
              <FieldLabel htmlFor="new-ana-custom-tech">
                Custom Technique Label
              </FieldLabel>
              <input
                id="new-ana-custom-tech"
                type="text"
                value={newCustomTechnique}
                onChange={(e) => setNewCustomTechnique(e.target.value)}
                placeholder="e.g., Ion Chromatography, XRF"
                className={inputBaseClass}
              />
            </div>
          )}

          <div>
            <FieldLabel htmlFor="new-ana-title">Session Title</FieldLabel>
            <input
              id="new-ana-title"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., ICP-OES Post-Contact Pt & Support Leaching Run"
              className={inputBaseClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="new-ana-analyst">Analyst Name</FieldLabel>
            <input
              id="new-ana-analyst"
              type="text"
              value={newAnalyst}
              onChange={(e) => setNewAnalyst(e.target.value)}
              placeholder="Analyst / Researcher"
              className={inputBaseClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNewModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Blank Session
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Session Confirmation */}
      <ConfirmDialog
        open={deleteSessionTarget !== null}
        onCancel={() => setDeleteSessionTarget(null)}
        onConfirm={() => {
          if (deleteSessionTarget) {
            onDeleteSession(deleteSessionTarget.id);
            setDeleteSessionTarget(null);
          }
        }}
        title="Delete Analytical Session"
        message={
          deleteSessionTarget
            ? `Permanently delete analytical session ${deleteSessionTarget.sessionId} (“${deleteSessionTarget.title}”) along with its ${deleteSessionTarget.calibrationDatasets.length} calibration dataset(s) and ${deleteSessionTarget.sampleMeasurements.length} sample measurement(s)? Any linked survey measurements will retain their manual values and display a source-unavailable warning.`
            : ''
        }
        confirmLabel="Delete Session"
        variant="danger"
      />
    </div>
  );
}
