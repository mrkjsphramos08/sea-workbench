'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { X } from 'lucide-react';
import { useWorkbenchStore } from '../store/useWorkbenchStore';
import { TopBar } from '../components/layout/TopBar';
import { Sidebar } from '../components/layout/Sidebar';
import { Button, EmptyState } from '../components/ui/Primitives';
import { ExperimentLibrary } from '../features/experiments/ExperimentLibrary';

const WorkspaceLoading = () => (
  <div className="bg-white border border-[#E5E7EB] rounded-[8px] px-4 py-8 text-center text-[12px] text-[#6B7280] font-mono">
    Loading workspace module…
  </div>
);

const NewExperimentModal = dynamic(
  () =>
    import('../features/experiments/NewExperimentModal').then(
      (m) => m.NewExperimentModal
    ),
  { ssr: false }
);

const WorkspaceTransferModal = dynamic(
  () =>
    import('../features/experiments/WorkspaceTransferModal').then(
      (m) => m.WorkspaceTransferModal
    ),
  { ssr: false }
);

const ExperimentOverviewWorkspace = dynamic(
  () =>
    import('../features/overview/ExperimentOverviewWorkspace').then(
      (m) => m.ExperimentOverviewWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const BatchSynthesisWorkspace = dynamic(
  () =>
    import('../features/batch-synthesis/BatchSynthesisWorkspace').then(
      (m) => m.BatchSynthesisWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const UptakeSurveyWorkspace = dynamic(
  () =>
    import('../features/uptake-survey/UptakeSurveyWorkspace').then(
      (m) => m.UptakeSurveyWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const DilutionStandardsWorkspace = dynamic(
  () =>
    import('../features/analytical/DilutionStandardsWorkspace').then(
      (m) => m.DilutionStandardsWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const BenchRunnerWorkspace = dynamic(
  () =>
    import('../features/bench-runner/BenchRunnerWorkspace').then(
      (m) => m.BenchRunnerWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const LabReportWorkspace = dynamic(
  () =>
    import('../features/reports/LabReportWorkspace').then(
      (m) => m.LabReportWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const DatabasesWorkspace = dynamic(
  () =>
    import('../features/databases/DatabasesWorkspace').then(
      (m) => m.DatabasesWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const ResearchAnalyticsWorkspace = dynamic(
  () =>
    import('../features/analytics/ResearchAnalyticsWorkspace').then(
      (m) => m.ResearchAnalyticsWorkspace
    ),
  { ssr: false, loading: WorkspaceLoading }
);

const WorkspaceSearchModal = dynamic(
  () =>
    import('../features/search/WorkspaceSearchModal').then(
      (m) => m.WorkspaceSearchModal
    ),
  { ssr: false }
);

const DocumentationModal = dynamic(
  () =>
    import('../features/documentation/DocumentationModal').then(
      (m) => m.DocumentationModal
    ),
  { ssr: false }
);

export function SEAWorkbenchApp() {
  const store = useWorkbenchStore();
  const [newExpOpen, setNewExpOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [docOpen, setDocOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    store.hydrateFromStorage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      } else if (e.key === 'Escape' && docOpen) {
        setDocOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchOpen, docOpen]);

  const bannerType = store.statusBanner?.type ?? null;
  const bannerMessage = store.statusBanner?.message ?? null;

  useEffect(() => {
    if (!bannerType || bannerType === 'error') return;
    const timer = window.setTimeout(() => {
      useWorkbenchStore.getState().dismissBanner();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [bannerType, bannerMessage]);

  useEffect(() => {
    const currentBanner = useWorkbenchStore.getState().statusBanner;
    if (
      currentBanner &&
      (currentBanner.type === 'success' || currentBanner.type === 'info')
    ) {
      useWorkbenchStore.getState().dismissBanner();
    }
  }, [store.activeModule]);

  const activeExperiment =
    store.experiments.find((e) => e.uuid === store.activeExperimentUuid) ?? null;

  const activeProject = activeExperiment?.projectId
    ? store.projects.find((p) => p.id === activeExperiment.projectId) ?? null
    : null;

  const handlePrintReport = () => {
    if (!activeExperiment) return;
    if (store.activeModule !== 'lab-report') {
      store.setActiveModule('lab-report');
      window.setTimeout(() => window.print(), 180);
    } else {
      window.print();
    }
  };

  if (!store.hydrated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center text-[13px] text-[#4B5563] font-mono">
        Initializing SEA Workbench workspace...
      </div>
    );
  }

  const requiresActiveExperiment =
    store.activeModule !== 'library' &&
    store.activeModule !== 'databases' &&
    store.activeModule !== 'research-analytics';

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-[#F8F9FA] text-[#111827] print:h-auto print:overflow-visible">
      <a
        href="#workbench-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-2 focus:bg-white focus:text-[#111827] focus:border focus:border-[#0F52BA] focus:rounded-[6px] focus:text-[12.5px] focus:font-medium no-print"
      >
        Skip to main content
      </a>

      <TopBar
        activeExperiment={activeExperiment}
        experiments={store.experiments}
        sidebarCollapsed={store.preferences.sidebarCollapsed}
        saveStatus={store.saveStatus}
        lastSavedAt={store.lastSavedAt}
        onToggleSidebar={store.toggleSidebar}
        onOpenMobileMenu={() => setMobileNavOpen(true)}
        onSelectExperiment={(uuid) => store.openExperiment(uuid)}
        onUpdateTitle={(title) => {
          if (activeExperiment) {
            store.updateExperimentMeta(activeExperiment.uuid, { title });
          }
        }}
        onUpdateStatus={(status) => {
          if (activeExperiment) {
            store.transitionExperimentStatus(
              activeExperiment.uuid,
              status,
              'Status updated from workspace top bar.'
            );
          }
        }}
        onOpenOverview={() =>
          store.navigateToContext({ module: 'overview', overviewTab: 'summary' })
        }
        onOpenSearch={() => setSearchOpen(true)}
        onOpenNewExperiment={() => setNewExpOpen(true)}
        onSaveRun={() => {
          store.saveNow();
        }}
        onOpenLoadRun={() => setTransferOpen(true)}
        onPrintReport={handlePrintReport}
        onOpenDocumentation={() => setDocOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden print:overflow-visible">
        <Sidebar
          activeModule={store.activeModule}
          collapsed={store.preferences.sidebarCollapsed}
          mobileOpen={mobileNavOpen}
          storageBytes={store.storageBytes}
          storageError={store.storageError}
          storageDiagnostics={store.storageDiagnostics}
          experimentCount={store.experiments.length}
          hasActiveExperiment={Boolean(activeExperiment)}
          onSelectModule={store.setActiveModule}
          onCloseMobile={() => setMobileNavOpen(false)}
          onOpenBackup={() => setTransferOpen(true)}
          onSaveRun={() => {
            store.saveNow();
          }}
          onPrintReport={handlePrintReport}
          onOpenDocumentation={() => setDocOpen(true)}
        />

        <main
          id="workbench-main"
          tabIndex={-1}
          className="flex-1 min-w-0 overflow-y-auto px-3 sm:px-5 py-3 print:overflow-visible print:p-0 focus:outline-none"
        >
          {/* Status / Error Banner */}
          {store.statusBanner && (
            <div
              role="status"
              className={`mb-4 px-3.5 py-2.5 rounded-[6px] border text-[12.5px] flex items-center justify-between gap-3 no-print ${
                store.statusBanner.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : store.statusBanner.type === 'warning'
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    : store.statusBanner.type === 'success'
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
              }`}
            >
              <span>{store.statusBanner.message}</span>
              <button
                type="button"
                onClick={store.dismissBanner}
                aria-label="Dismiss notification"
                className="p-0.5 opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {/* Module Content */}
          <div className="max-w-[1600px] mx-auto">
            {activeExperiment && store.activeModule === 'overview' && (
              <div
                role="tablist"
                aria-label="Synthesis workflow stages"
                className="mb-3.5 bg-white border border-[#E5E7EB] rounded-[8px] p-1 flex flex-wrap items-center justify-between gap-1.5 no-print"
              >
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'materials', label: '1. Materials & Plan' },
                      { id: 'trials', label: '2. Trials & Bench' },
                      { id: 'results', label: '3. Results' },
                    ] as const
                  ).map((stage) => (
                    <button
                      key={stage.id}
                      type="button"
                      role="tab"
                      aria-selected={false}
                      onClick={() => {
                        store.setExperimentPlanningView(
                          activeExperiment.uuid,
                          stage.id
                        );
                        store.setActiveModule('batch-synthesis');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12.5px] font-medium text-[#374151] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {stage.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={true}
                    onClick={() => store.setActiveModule('overview')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12.5px] font-medium bg-[#0F52BA] text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Overview &amp; History</span>
                    {(activeExperiment.snapshots?.length ?? 0) > 0 && (
                      <span className="px-1.5 py-0.2 rounded-[4px] font-mono text-[10.5px] bg-white/20 text-white">
                        {activeExperiment.snapshots?.length ?? 0}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}
            {store.activeModule === 'library' && (
              <ExperimentLibrary
                experiments={store.experiments}
                projects={store.projects}
                activeExperimentUuid={store.activeExperimentUuid}
                onOpenNewExperiment={() => setNewExpOpen(true)}
                onOpenExperiment={store.openExperiment}
                onRenameExperiment={(uuid, title) =>
                  store.updateExperimentMeta(uuid, { title })
                }
                onDuplicateExperiment={(uuid) => {
                  store.duplicateExperiment(uuid);
                }}
                onArchiveExperiment={store.archiveExperiment}
                onDeleteExperiment={store.deleteExperiment}
                onCreateProject={store.createProject}
                onDeleteProject={store.deleteProject}
              />
            )}

            {store.activeModule === 'databases' && (
              <DatabasesWorkspace
                precursors={store.precursors}
                supports={store.supports}
                literatureDatabase={store.literatureDatabase}
                requestedTab={store.navigationContext.databasesTab}
                navigationNonce={store.navigationContext.navigationNonce}
                highlightRecordId={store.navigationContext.highlightRecordId}
                onAddPrecursor={store.addPrecursor}
                onUpdatePrecursor={store.updatePrecursor}
                onDeletePrecursor={store.deletePrecursor}
                onAddSupport={store.addSupport}
                onUpdateSupport={store.updateSupport}
                onDeleteSupport={store.deleteSupport}
                onAddLiteraturePublication={store.addLiteraturePublication}
                onUpdateLiteraturePublication={store.updateLiteraturePublication}
                onDeleteLiteraturePublication={store.deleteLiteraturePublication}
                onAddLiteratureObservation={store.addLiteratureObservation}
                onUpdateLiteratureObservation={store.updateLiteratureObservation}
                onImportLiteratureRecords={store.importLiteratureRecords}
                onAdoptLiteratureReferenceForSupport={
                  store.adoptLiteratureReferenceForSupport
                }
              />
            )}

            {store.activeModule === 'research-analytics' && (
              <ResearchAnalyticsWorkspace />
            )}

            {requiresActiveExperiment && !activeExperiment && (
              <EmptyState
                title="No Active Experiment Selected"
                description="Select an experiment from the Experiment Library or create a new blank experiment to work in this module."
                action={
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => store.setActiveModule('library')}
                    >
                      Go to Experiment Library
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => setNewExpOpen(true)}
                    >
                      New Blank Experiment
                    </Button>
                  </div>
                }
              />
            )}

            {activeExperiment && store.activeModule === 'overview' && (
              <ExperimentOverviewWorkspace
                experiment={activeExperiment}
                project={activeProject}
                supports={store.supports}
                precursors={store.precursors}
                activeTab={store.navigationContext.overviewTab}
                onChangeTab={store.setOverviewTab}
                onTransitionStatus={(newStatus, explanation, options) =>
                  store.transitionExperimentStatus(
                    activeExperiment.uuid,
                    newStatus,
                    explanation,
                    options
                  )
                }
                onUpdateSampleNote={(note) =>
                  store.updateSampleRegistryNote(activeExperiment.uuid, note)
                }
                onUpdateAnalyticalReview={(sessionId, payload) => {
                  if (
                    sessionId &&
                    sessionId !== activeExperiment.activeAnalyticalSessionId
                  ) {
                    store.selectAnalyticalSession(
                      activeExperiment.uuid,
                      sessionId
                    );
                  }
                  store.updateAnalyticalReviewStatus(activeExperiment.uuid, {
                    ...payload,
                    provenance: 'user_entered',
                  });
                }}
                onCreateSnapshot={(input) =>
                  store.createExperimentSnapshot(activeExperiment.uuid, {
                    ...input,
                    researcher: activeExperiment.researcher || 'Researcher',
                  })
                }
                onDeleteSnapshot={(snapshotId) =>
                  store.deleteExperimentSnapshot(
                    activeExperiment.uuid,
                    snapshotId
                  )
                }
                onRestoreSnapshot={(snapshotId) =>
                  store.restoreExperimentSnapshot(
                    activeExperiment.uuid,
                    snapshotId
                  )
                }
                onNavigate={(target) =>
                  store.navigateToContext({
                    ...target,
                    experimentUuid: activeExperiment.uuid,
                  })
                }
              />
            )}

            {activeExperiment &&
              (store.activeModule === 'batch-synthesis' ||
                store.activeModule === 'bench-runner') && (
              <BatchSynthesisWorkspace
                experiment={activeExperiment}
                projects={store.projects}
                supports={store.supports}
                precursors={store.precursors}
                experimentTemplates={store.experimentTemplates ?? []}
                saveStatus={store.saveStatus}
                activeView={
                  store.activeModule === 'bench-runner'
                    ? 'trials'
                    : (store.planningViewByExperiment[activeExperiment.uuid] ??
                      'materials')
                }
                onChangeView={(view) => {
                  store.setExperimentPlanningView(activeExperiment.uuid, view);
                  if (store.activeModule === 'bench-runner') {
                    store.setActiveModule('batch-synthesis');
                  }
                }}
                defaultBenchDrawerOpen={store.activeModule === 'bench-runner'}
                onOpenOverview={() => store.setActiveModule('overview')}
                benchDrawerContent={
                  <BenchRunnerWorkspace
                    key={activeExperiment.uuid}
                    compact
                    experiment={activeExperiment}
                    onAddChecklistItem={(label, plannedTime) =>
                      store.addChecklistItem(
                        activeExperiment.uuid,
                        label,
                        plannedTime
                      )
                    }
                    onUpdateChecklistItem={(itemId, patch) =>
                      store.updateChecklistItem(
                        activeExperiment.uuid,
                        itemId,
                        patch
                      )
                    }
                    onToggleChecklistItem={(itemId) =>
                      store.toggleChecklistItem(activeExperiment.uuid, itemId)
                    }
                    onDeleteChecklistItem={(itemId) =>
                      store.deleteChecklistItem(activeExperiment.uuid, itemId)
                    }
                    onUpdateTimer={(patch, logMessage) =>
                      store.updateBenchTimer(
                        activeExperiment.uuid,
                        patch,
                        logMessage
                      )
                    }
                    onAddObservation={(text, options) =>
                      store.addObservation(activeExperiment.uuid, {
                        module: 'bench-runner',
                        category: options?.category ?? 'General observation',
                        author: activeExperiment.researcher || 'Researcher',
                        text,
                        provenance: 'user_entered',
                        references: options?.references,
                      })
                    }
                    onDeleteObservation={(obsId) =>
                      store.deleteObservation(activeExperiment.uuid, obsId)
                    }
                    onAddMilestone={(input) =>
                      store.addMilestone(activeExperiment.uuid, input)
                    }
                    onUpdateMilestone={(milestoneId, patch) =>
                      store.updateMilestone(
                        activeExperiment.uuid,
                        milestoneId,
                        patch
                      )
                    }
                    onReorderMilestone={(milestoneId, direction) =>
                      store.reorderMilestone(
                        activeExperiment.uuid,
                        milestoneId,
                        direction
                      )
                    }
                    onDuplicateMilestone={(milestoneId) =>
                      store.duplicateMilestone(activeExperiment.uuid, milestoneId)
                    }
                    onSetMilestoneStatus={(milestoneId, status) =>
                      store.setMilestoneStatus(
                        activeExperiment.uuid,
                        milestoneId,
                        status
                      )
                    }
                    onDeleteMilestone={(milestoneId) =>
                      store.deleteMilestone(activeExperiment.uuid, milestoneId)
                    }
                    onAddResearchTimer={(input) =>
                      store.addResearchTimer(activeExperiment.uuid, input)
                    }
                    onUpdateResearchTimer={(
                      timerId,
                      patch,
                      historyAction,
                      detail
                    ) =>
                      store.updateResearchTimer(
                        activeExperiment.uuid,
                        timerId,
                        patch,
                        historyAction
                          ? { action: historyAction, detail: detail ?? '' }
                          : undefined
                      )
                    }
                    onDeleteResearchTimer={(timerId) =>
                      store.deleteResearchTimer(activeExperiment.uuid, timerId)
                    }
                  />
                }
                onUpdateAnalyticalSamples={(patches) =>
                  store.applyExperimentAnalyticalSamplePatches(
                    activeExperiment.uuid,
                    patches
                  )
                }
                onCreateSnapshot={(input) =>
                  store.createExperimentSnapshot(activeExperiment.uuid, input)
                }
                requestedView={store.navigationContext.synthesisView}
                requestedTrialId={store.navigationContext.synthesisTrialId}
                requestedComponentId={
                  store.navigationContext.synthesisComponentId
                }
                navigationNonce={store.navigationContext.navigationNonce}
                highlightRecordId={store.navigationContext.highlightRecordId}
                onNavigateToContext={(target) =>
                  store.navigateToContext({
                    ...target,
                    experimentUuid: activeExperiment.uuid,
                  })
                }
                onUpdateMeta={(patch) =>
                  store.updateExperimentMeta(activeExperiment.uuid, patch)
                }
                onUpdateBatch={(patch) =>
                  store.updateBatchConfig(activeExperiment.uuid, patch)
                }
                onAssignSupport={(supportId) =>
                  store.assignSupportToExperiment(
                    activeExperiment.uuid,
                    supportId
                  )
                }
                onAssignPrecursor={(precursorId) =>
                  store.assignPrecursorToExperiment(
                    activeExperiment.uuid,
                    precursorId
                  )
                }
                onRefreshSnapshot={(kind) =>
                  store.refreshMaterialSnapshot(activeExperiment.uuid, kind)
                }
                onAddObservation={(text) =>
                  store.addObservation(activeExperiment.uuid, {
                    module: 'batch-synthesis',
                    category: 'Synthesis',
                    author: activeExperiment.researcher || 'Researcher',
                    text,
                    provenance: 'user_entered',
                  })
                }
                onDeleteObservation={(obsId) =>
                  store.deleteObservation(activeExperiment.uuid, obsId)
                }
                onUpdateResearchPlan={(patch) =>
                  store.updateResearchPlan(activeExperiment.uuid, patch)
                }
                onAddPlanDeviation={(dev) =>
                  store.addPlanDeviation(activeExperiment.uuid, {
                    ...dev,
                    author: activeExperiment.researcher || 'Researcher',
                  })
                }
                onDeletePlanDeviation={(deviationId) =>
                  store.deletePlanDeviation(activeExperiment.uuid, deviationId)
                }
                onApplyTemplate={(templateId) =>
                  store.applyExperimentTemplate(
                    activeExperiment.uuid,
                    templateId
                  )
                }
                onSaveTemplate={(name, description) =>
                  store.saveExperimentTemplate({
                    name,
                    description,
                    experimentType: activeExperiment.type,
                    defaultObjective: activeExperiment.objective,
                    researchQuestions: [
                      ...(activeExperiment.researchPlan?.researchQuestions ?? []),
                    ],
                    sampleNamingConvention: (
                      activeExperiment.researchPlan?.plannedSampleIds ?? []
                    ).join(', '),
                    plannedMeasurementRequirements:
                      activeExperiment.researchPlan
                        ?.plannedMeasurementRequirements ?? '',
                    plannedAnalyticalSessions:
                      activeExperiment.researchPlan
                        ?.plannedAnalyticalSessions ?? '',
                    expectedDeliverables:
                      activeExperiment.researchPlan?.expectedDeliverables ?? '',
                    externalProtocolRefs: [
                      ...(activeExperiment.researchPlan?.externalProtocolRefs ??
                        []),
                    ],
                    defaultMilestones: (activeExperiment.milestones ?? []).map(
                      (m) => ({
                        title: m.title,
                        description: m.description,
                        plannedDateTime: m.plannedDateTime,
                      })
                    ),
                    preferredReportType:
                      activeExperiment.reportConfig.reportType ??
                      'complete-research',
                  })
                }
                onDeleteTemplate={store.deleteExperimentTemplate}
              />
            )}

            {activeExperiment && store.activeModule === 'uptake-survey' && (
              <UptakeSurveyWorkspace
                experiment={activeExperiment}
                allExperiments={store.experiments}
                requestedTab={
                  store.navigationContext.surveyTab as
                    | 'overview'
                    | 'data'
                    | 'analysis'
                    | 'figures'
                    | 'interpretation'
                    | null
                }
                navigationNonce={store.navigationContext.navigationNonce}
                highlightRecordId={store.navigationContext.highlightRecordId}
                onNavigateToContext={(target) =>
                  store.navigateToContext({
                    ...target,
                    highlightRecordId: target.highlightRecordId ?? undefined,
                    experimentUuid: activeExperiment.uuid,
                  })
                }
                onSelectDataset={(datasetId) =>
                  store.selectSurveyDataset(activeExperiment.uuid, datasetId)
                }
                onCreateDataset={(input) =>
                  store.createSurveyDataset(activeExperiment.uuid, input)
                }
                onLoadSyntheticDataset={(mode) =>
                  store.loadSyntheticSurveyDataset(activeExperiment.uuid, mode)
                }
                onUpdateDatasetMeta={(datasetId, patch) =>
                  store.updateSurveyDatasetMeta(
                    activeExperiment.uuid,
                    datasetId,
                    patch
                  )
                }
                onDuplicateDataset={(datasetId) =>
                  store.duplicateSurveyDataset(activeExperiment.uuid, datasetId)
                }
                onArchiveDataset={(datasetId) =>
                  store.archiveSurveyDataset(activeExperiment.uuid, datasetId)
                }
                onDeleteDataset={(datasetId) =>
                  store.deleteSurveyDataset(activeExperiment.uuid, datasetId)
                }
                onUpdateConfig={(patch) =>
                  store.updateSurveyConfig(activeExperiment.uuid, patch)
                }
                onUpdateAnalysisConfig={(patch) =>
                  store.updateSurveyAnalysisConfig(activeExperiment.uuid, patch)
                }
                onAddRow={() => store.addSurveyMeasurement(activeExperiment.uuid)}
                onAddRowsBulk={(rows) =>
                  store.addSurveyMeasurementsBulk(activeExperiment.uuid, rows)
                }
                onDuplicateRows={(rowIds) =>
                  store.duplicateSurveyMeasurements(
                    activeExperiment.uuid,
                    rowIds
                  )
                }
                onUpdateRow={(rowId, patch) =>
                  store.updateSurveyMeasurement(
                    activeExperiment.uuid,
                    rowId,
                    patch
                  )
                }
                onApplyRowPatches={(patches) =>
                  store.applySurveyMeasurementPatches(
                    activeExperiment.uuid,
                    patches
                  )
                }
                onDeleteRow={(rowId) =>
                  store.deleteSurveyMeasurement(activeExperiment.uuid, rowId)
                }
                onDeleteRowsBulk={(rowIds) =>
                  store.deleteSurveyMeasurementsBulk(
                    activeExperiment.uuid,
                    rowIds
                  )
                }
                onCreateReplicateGroup={(group) =>
                  store.createReplicateGroupMeta(activeExperiment.uuid, group)
                }
                onRenameReplicateGroup={(oldGroupId, newGroupId) =>
                  store.renameReplicateGroup(
                    activeExperiment.uuid,
                    oldGroupId,
                    newGroupId
                  )
                }
                onUpdateReplicateGroupMeta={(groupId, patch) =>
                  store.updateReplicateGroupMeta(
                    activeExperiment.uuid,
                    groupId,
                    patch
                  )
                }
                onAssignRowsToGroup={(rowIds, targetGroupId) =>
                  store.assignRowsToReplicateGroup(
                    activeExperiment.uuid,
                    rowIds,
                    targetGroupId
                  )
                }
                onRemoveRowFromGroup={(rowId) =>
                  store.removeRowFromReplicateGroup(
                    activeExperiment.uuid,
                    rowId
                  )
                }
                onAddReferencePzcMarker={(marker) =>
                  store.addReferencePzcMarker(activeExperiment.uuid, marker)
                }
                onDeleteReferencePzcMarker={(markerId) =>
                  store.deleteReferencePzcMarker(
                    activeExperiment.uuid,
                    markerId
                  )
                }
                onUpdateFigureConfig={(patch) =>
                  store.updateFigureConfig(activeExperiment.uuid, patch)
                }
                onSaveFigurePreset={(name) =>
                  store.saveFigurePreset(activeExperiment.uuid, name)
                }
                onLoadFigurePreset={(figureId) =>
                  store.loadFigurePreset(activeExperiment.uuid, figureId)
                }
                onDeleteFigurePreset={(figureId) =>
                  store.deleteFigurePreset(activeExperiment.uuid, figureId)
                }
                onUpdateComparison={(patch) =>
                  store.updateDatasetComparison(activeExperiment.uuid, patch)
                }
                onAddAnnotation={(annotation) =>
                  store.addResearchAnnotation(activeExperiment.uuid, annotation)
                }
                onUpdateAnnotation={(annotationId, patch) =>
                  store.updateResearchAnnotation(
                    activeExperiment.uuid,
                    annotationId,
                    patch
                  )
                }
                onDeleteAnnotation={(annotationId) =>
                  store.deleteResearchAnnotation(
                    activeExperiment.uuid,
                    annotationId
                  )
                }
              />
            )}

            {activeExperiment && store.activeModule === 'analytical' && (
              <DilutionStandardsWorkspace
                experiment={activeExperiment}
                templates={store.importMappingTemplates ?? []}
                requestedTab={
                  store.navigationContext.analyticalTab as
                    | 'overview'
                    | 'calibration'
                    | 'samples'
                    | 'dilutions'
                    | 'quality'
                    | 'figures'
                    | null
                }
                navigationNonce={store.navigationContext.navigationNonce}
                highlightRecordId={store.navigationContext.highlightRecordId}
                requestedSampleFilter={store.navigationContext.analyticalFilter}
                returnContext={store.navigationContext.returnContext}
                onReturnToOrigin={() => {
                  const ctx = store.navigationContext.returnContext;
                  if (!ctx) return;
                  store.navigateToContext({
                    module: ctx.module,
                    experimentUuid: activeExperiment.uuid,
                    synthesisView: ctx.synthesisView ?? undefined,
                    synthesisTrialId: ctx.synthesisTrialId ?? undefined,
                    synthesisComponentId: ctx.synthesisComponentId ?? undefined,
                    returnContext: null,
                  });
                }}
                onNavigateToContext={(target) =>
                  store.navigateToContext({
                    ...target,
                    highlightRecordId: target.highlightRecordId ?? undefined,
                    experimentUuid: activeExperiment.uuid,
                  })
                }
                onSelectSession={(sessionId) =>
                  store.selectAnalyticalSession(activeExperiment.uuid, sessionId)
                }
                onCreateSession={(input) =>
                  store.createAnalyticalSession(activeExperiment.uuid, input)
                }
                onLoadSyntheticSession={(technique) =>
                  store.loadSyntheticAnalyticalSession(
                    activeExperiment.uuid,
                    technique
                  )
                }
                onUpdateSessionMeta={(sessionId, patch) =>
                  store.updateAnalyticalSessionMeta(
                    activeExperiment.uuid,
                    sessionId,
                    patch
                  )
                }
                onDuplicateSession={(sessionId) =>
                  store.duplicateAnalyticalSession(
                    activeExperiment.uuid,
                    sessionId
                  )
                }
                onArchiveSession={(sessionId) =>
                  store.archiveAnalyticalSession(
                    activeExperiment.uuid,
                    sessionId
                  )
                }
                onDeleteSession={(sessionId) =>
                  store.deleteAnalyticalSession(activeExperiment.uuid, sessionId)
                }
                onSelectAnalyte={(analyteId) =>
                  store.selectAnalyticalAnalyte(activeExperiment.uuid, analyteId)
                }
                onAddAnalyte={(analyte) =>
                  store.addAnalyticalAnalyte(activeExperiment.uuid, analyte)
                }
                onUpdateAnalyte={(analyteId, patch) =>
                  store.updateAnalyticalAnalyte(
                    activeExperiment.uuid,
                    analyteId,
                    patch
                  )
                }
                onDeleteAnalyte={(analyteId) =>
                  store.deleteAnalyticalAnalyte(activeExperiment.uuid, analyteId)
                }
                onSelectCalDataset={(calId) =>
                  store.selectCalibrationDataset(activeExperiment.uuid, calId)
                }
                onCreateCalDataset={(input) =>
                  store.createCalibrationDataset(activeExperiment.uuid, input)
                }
                onDuplicateCalDataset={(calId) =>
                  store.duplicateCalibrationDataset(activeExperiment.uuid, calId)
                }
                onUpdateCalDatasetMeta={(calId, patch) =>
                  store.updateCalibrationDatasetMeta(
                    activeExperiment.uuid,
                    calId,
                    patch
                  )
                }
                onDeleteCalDataset={(calId) =>
                  store.deleteCalibrationDataset(activeExperiment.uuid, calId)
                }
                onAddStandard={(calId, initial) =>
                  store.addCalibrationStandardToDataset(
                    activeExperiment.uuid,
                    calId,
                    initial
                  )
                }
                onAddStandardsBulk={(calId, standards) =>
                  store.addCalibrationStandardsBulk(
                    activeExperiment.uuid,
                    calId,
                    standards
                  )
                }
                onUpdateStandard={(calId, stdId, patch) =>
                  store.updateCalibrationStandardInDataset(
                    activeExperiment.uuid,
                    calId,
                    stdId,
                    patch
                  )
                }
                onDeleteStandard={(calId, stdId) =>
                  store.deleteCalibrationStandardInDataset(
                    activeExperiment.uuid,
                    calId,
                    stdId
                  )
                }
                onAddSample={(stage) =>
                  store.addInstrumentMeasurement(activeExperiment.uuid, stage)
                }
                onAddSamplesBulk={(rows, importRecord) =>
                  store.addAnalyticalSamplesBulk(
                    activeExperiment.uuid,
                    rows,
                    importRecord
                  )
                }
                onDuplicateSamples={(rowIds) =>
                  store.duplicateAnalyticalSamples(activeExperiment.uuid, rowIds)
                }
                onBulkUpdateSamples={(rowIds, patch) =>
                  store.bulkUpdateAnalyticalSamples(
                    activeExperiment.uuid,
                    rowIds,
                    patch
                  )
                }
                onUpdateSample={(rowId, patch) =>
                  store.updateInstrumentMeasurement(
                    activeExperiment.uuid,
                    rowId,
                    patch
                  )
                }
                onApplySamplePatches={(patches) =>
                  store.applyAnalyticalSamplePatches(
                    activeExperiment.uuid,
                    patches
                  )
                }
                onDeleteSample={(rowId) =>
                  store.deleteInstrumentMeasurement(activeExperiment.uuid, rowId)
                }
                onDeleteSamplesBulk={(rowIds) =>
                  store.deleteAnalyticalSamplesBulk(
                    activeExperiment.uuid,
                    rowIds
                  )
                }
                onSaveTemplate={store.saveImportMappingTemplate}
                onDeleteTemplate={store.deleteImportMappingTemplate}
                onLinkToSurvey={(params) =>
                  store.linkAnalyticalToSurveyMeasurement(
                    activeExperiment.uuid,
                    params
                  )
                }
                onUnlinkFromSurvey={(params) =>
                  store.unlinkAnalyticalFromSurveyMeasurement(
                    activeExperiment.uuid,
                    params
                  )
                }
                onApplyAnalyticalToSurvey={(params) =>
                  store.applyAnalyticalValueToSurvey(
                    activeExperiment.uuid,
                    params
                  )
                }
                onAddDilutionRecord={(record) =>
                  store.addDilutionRecord(activeExperiment.uuid, record)
                }
                onUpdateDilutionRecord={(recordId, patch) =>
                  store.updateDilutionRecord(
                    activeExperiment.uuid,
                    recordId,
                    patch
                  )
                }
                onDeleteDilutionRecord={(recordId) =>
                  store.deleteDilutionRecord(activeExperiment.uuid, recordId)
                }
                onUpdateReviewStatus={(input) =>
                  store.updateAnalyticalReviewStatus(
                    activeExperiment.uuid,
                    input
                  )
                }
                onUpdateFigureConfig={(patch) =>
                  store.updateAnalyticalFigureConfig(
                    activeExperiment.uuid,
                    patch
                  )
                }
                onSaveFigurePreset={(name) =>
                  store.saveAnalyticalFigurePreset(activeExperiment.uuid, name)
                }
                onLoadFigurePreset={(figureId) =>
                  store.loadAnalyticalFigurePreset(
                    activeExperiment.uuid,
                    figureId
                  )
                }
                onDeleteFigurePreset={(figureId) =>
                  store.deleteAnalyticalFigurePreset(
                    activeExperiment.uuid,
                    figureId
                  )
                }
                onUpdateComparison={(patch) =>
                  store.updateAnalyticalComparison(activeExperiment.uuid, patch)
                }
              />
            )}

            {activeExperiment && store.activeModule === 'lab-report' && (
              <LabReportWorkspace
                experiment={activeExperiment}
                allExperiments={store.experiments}
                projects={store.projects}
                literatureDatabase={store.literatureDatabase}
                onUpdateReportConfig={(patch) =>
                  store.updateReportConfig(activeExperiment.uuid, patch)
                }
                onCreateFinalizedReport={(input) =>
                  store.createFinalizedReport(activeExperiment.uuid, input)
                }
                onDeleteFinalizedReport={(reportId) =>
                  store.deleteFinalizedReport(activeExperiment.uuid, reportId)
                }
              />
            )}
          </div>
        </main>
      </div>

      {/* Global Modals (mounted lazily when opened) */}
      {newExpOpen && (
        <NewExperimentModal
          open={newExpOpen}
          onClose={() => setNewExpOpen(false)}
          projects={store.projects}
          existingExperiments={store.experiments}
          defaultResearcher={store.preferences.defaultResearcher}
          onCreate={(input) => {
            store.createExperiment(input);
            const targetModule =
              input.type === 'Batch Synthesis'
                ? 'batch-synthesis'
                : 'uptake-survey';
            store.setActiveModule(targetModule);
          }}
        />
      )}

      {transferOpen && (
        <WorkspaceTransferModal
          open={transferOpen}
          onClose={() => setTransferOpen(false)}
          getSerializableWorkspace={store.getSerializableWorkspace}
          onImportWorkspace={store.replaceWorkspace}
          onMergeExperiments={store.mergeExperimentsFromBackup}
          storageDiagnostics={store.storageDiagnostics}
          onBackupExported={store.markBackupExported}
          recoveryJson={store.storageRecoveryJson}
        />
      )}

      {searchOpen && (
        <WorkspaceSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {docOpen && (
        <DocumentationModal
          open={docOpen}
          onClose={() => setDocOpen(false)}
        />
      )}
    </div>
  );
}
