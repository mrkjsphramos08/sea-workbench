'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Filter,
  GitCompare,
  Scale,
  Table2,
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Trash2,
  Bookmark,
  RefreshCw,
  ArrowRight,
  Layers,
  Activity,
  Calculator,
  FileSpreadsheet,
  Camera,
  BookOpen,
  ExternalLink,
} from 'lucide-react';
import {
  CALC_ENGINE_VERSION,
  ComparisonQuantityKey,
  DataProvenance,
  ErrorBarMode,
  ExperimentStatus,
  ExperimentType,
  ResearchAnalyticsTab,
  ResearchMatrixColumnId,
  ResearchMatrixGranularity,
  ResearchScopeFilter,
  ResearchScopeMode,
  ScientificReviewStatus,
  UncertaintyCorrelationPair,
  UncertaintyPropagationTerm,
  UncertaintyRecordTargetKind,
  UncertaintyType,
} from '../../domain/models/types';
import {
  DEFAULT_RESEARCH_MATRIX_COLUMNS,
  RESEARCH_MATRIX_COLUMN_LABELS,
  buildResearchMatrixRows,
  computeAdvancedDescriptiveStatistics,
  computeExploratoryCorrelation,
  computePairedDifferences,
  computeResearchScopeContentHash,
  createDefaultResearchScopeFilter,
  evaluateCrossExperimentCompatibility,
  evaluateResearchAnalysisStaleness,
  exportResearchMatrixCsv,
  exportResearchMatrixJson,
  exportUncertaintyRecordsCsv,
  filterWorkspaceByResearchScope,
  formatMatrixCellValue,
  formatScientificNumber,
  formatUncertaintyTypeLabel,
  getComparisonQuantityMeta,
  propagateLinearCombinationUncertainty,
  propagateMultiplicativeUncertainty,
} from '../../domain/calculations/seaMath';
import { buildConsolidatedSynthesisSummaryMatrix } from '../../domain/synthesis/synthesisWorksheetEngine';
import {
  AnalyticsLiteratureScope,
  LITERATURE_EXTRACTION_LABELS,
  LITERATURE_FULL_TEXT_SHORT_LABELS,
  LITERATURE_VERIFICATION_LABELS,
  evaluateLiteratureResearchComparison,
} from '../../domain/literature/literatureEngine';
import { createInitialCuratedLiteratureDatabase } from '../../data/literature/curatedSeaLiterature';
import { triggerTextDownload } from '../../services/import-export/backup';
import { useWorkbenchStore } from '../../store/useWorkbenchStore';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Input,
  Label,
  MATRIX_GRANULARITY_LABELS,
  NoticeBanner,
  STALENESS_LABELS,
  Select,
  TARGET_KIND_LABELS,
  formatProvenanceLabel,
  handleTabListKeyDown,
} from '../../components/ui/Primitives';

const ANALYTICS_TABS: ReadonlyArray<{
  id: ResearchAnalyticsTab;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'comparison', label: 'Comparison', icon: GitCompare },
  { id: 'matrix', label: 'Matrix', icon: Table2 },
  { id: 'uncertainty', label: 'Uncertainty', icon: Scale },
  { id: 'overview', label: 'Summary', icon: BarChart3 },
];

const QUANTITY_OPTIONS: Array<{
  key: ComparisonQuantityKey;
  label: string;
}> = [
  { key: 'uptake_umol_m2', label: 'Recorded Metal Uptake (Γ, µmol/m²)' },
  { key: 'final_ph', label: 'Measured Final pH (pH_f)' },
  { key: 'delta_ph', label: 'Measured pH Shift (ΔpH = pH_f − pH_i)' },
  { key: 'initial_conc_ppm', label: 'Initial Metal Concentration (C_i, ppm)' },
  { key: 'final_conc_ppm', label: 'Final Metal Concentration (C_f, ppm)' },
  { key: 'reported_conc', label: 'Analytical Reported Concentration (ppm)' },
  { key: 'surface_loading_m2_l', label: 'Batch Surface Loading (SL, m²/L)' },
  { key: 'metal_loading_wt_pct', label: 'Batch Measured Metal Loading (wt%)' },
];

const UNCERTAINTY_TYPES: Array<{ value: UncertaintyType; label: string }> = [
  { value: 'sample_sd', label: 'Sample Standard Deviation (SD)' },
  { value: 'sem', label: 'Standard Error of the Mean (SEM)' },
  {
    value: 'standard_uncertainty',
    label: 'Combined / Standard Uncertainty (u_c, 1σ)',
  },
  {
    value: 'expanded_uncertainty',
    label: 'Expanded Uncertainty (U = k·u_c)',
  },
  {
    value: 'researcher_reported',
    label: 'Researcher-Reported Uncertainty',
  },
  {
    value: 'manufacturer_reported',
    label: 'Manufacturer / Certificate Uncertainty',
  },
  { value: 'unknown', label: 'Unspecified / Unknown Uncertainty Type' },
];

const UNCERTAINTY_TYPE_SHORT_LABELS: Record<UncertaintyType, string> = {
  sample_sd: 'Sample SD',
  sem: 'SEM',
  standard_uncertainty: 'Std. Unc (u_c)',
  expanded_uncertainty: 'Expanded (U)',
  researcher_reported: 'Researcher',
  manufacturer_reported: 'Manufacturer',
  unknown: 'Unspecified',
};

const ERROR_BAR_MODE_LABELS: Record<ErrorBarMode, string> = {
  sd: '±1 SD',
  sem: '±1 SEM',
  recorded_uncertainty: 'Recorded Uncertainty',
  none: 'No Error Bars',
};

export function ResearchAnalyticsWorkspace() {
  const experiments = useWorkbenchStore((s) => s.experiments);
  const projects = useWorkbenchStore((s) => s.projects);
  const supports = useWorkbenchStore((s) => s.supports);
  const precursors = useWorkbenchStore((s) => s.precursors);
  const literatureDatabase = useWorkbenchStore((s) => s.literatureDatabase);
  const activeExperimentUuid = useWorkbenchStore((s) => s.activeExperimentUuid);
  const navigationContext = useWorkbenchStore((s) => s.navigationContext);
  const setAnalyticsTab = useWorkbenchStore((s) => s.setAnalyticsTab);
  const navigateToContext = useWorkbenchStore((s) => s.navigateToContext);
  const getSerializableWorkspace = useWorkbenchStore(
    (s) => s.getSerializableWorkspace
  );

  const researchComparisonConfigs = useWorkbenchStore(
    (s) => s.researchComparisonConfigs
  );
  const researchMatrixConfigs = useWorkbenchStore(
    (s) => s.researchMatrixConfigs
  );
  const researchAnalysisSnapshots = useWorkbenchStore(
    (s) => s.researchAnalysisSnapshots
  );
  const addUncertaintyRecord = useWorkbenchStore((s) => s.addUncertaintyRecord);
  const deleteUncertaintyRecord = useWorkbenchStore(
    (s) => s.deleteUncertaintyRecord
  );
  const saveResearchComparisonConfig = useWorkbenchStore(
    (s) => s.saveResearchComparisonConfig
  );
  const deleteResearchComparisonConfig = useWorkbenchStore(
    (s) => s.deleteResearchComparisonConfig
  );
  const saveResearchMatrixConfig = useWorkbenchStore(
    (s) => s.saveResearchMatrixConfig
  );
  const deleteResearchMatrixConfig = useWorkbenchStore(
    (s) => s.deleteResearchMatrixConfig
  );
  const saveResearchAnalysisSnapshot = useWorkbenchStore(
    (s) => s.saveResearchAnalysisSnapshot
  );
  const deleteResearchAnalysisSnapshot = useWorkbenchStore(
    (s) => s.deleteResearchAnalysisSnapshot
  );

  const activeTab: ResearchAnalyticsTab =
    navigationContext.analyticsTab || 'comparison';

  // Research Scope Filter State — defaults to includeSyntheticDemo: false per Phase 6 §5.2
  const [scope, setScope] = useState<ResearchScopeFilter>(() =>
    createDefaultResearchScopeFilter(false)
  );
  const [showAdvancedScopeFilters, setShowAdvancedScopeFilters] =
    useState(false);

  // Cross-Experiment Comparison State
  const [comparisonQuantity, setComparisonQuantity] =
    useState<ComparisonQuantityKey>('uptake_umol_m2');
  const [excludeFlaggedInComparison, setExcludeFlaggedInComparison] =
    useState(true);
  const [comparisonErrorBarMode, setComparisonErrorBarMode] =
    useState<ErrorBarMode>('sd');
  const [comparisonPresetName, setComparisonPresetName] = useState('');
  const [comparisonPresetDesc, setComparisonPresetDesc] = useState('');

  // Phase 9.2 Literature Comparison Scope — defaults strictly to 'my_research' (literature excluded)
  const [analyticsLiteratureScope, setAnalyticsLiteratureScope] =
    useState<AnalyticsLiteratureScope>('my_research');
  const [litPzcComparisonMode, setLitPzcComparisonMode] = useState(false);

  // Exploratory Correlation & Paired Difference Inspector State
  const [corrQuantityX, setCorrQuantityX] = useState<
    'initialPh' | 'finalPh' | 'initialConc' | 'finalConc'
  >('finalPh');
  const [corrQuantityY, setCorrQuantityY] = useState<
    'uptake' | 'deltaPh' | 'finalConc'
  >('uptake');

  // Measurement Uncertainty Recording Form State
  const [targetExpUuidForUnc, setTargetExpUuidForUnc] = useState<string>(
    () => activeExperimentUuid || experiments[0]?.uuid || ''
  );
  const [uncTargetKind, setUncTargetKind] =
    useState<UncertaintyRecordTargetKind>('survey_measurement');
  const [uncMeasurementId, setUncMeasurementId] = useState('');
  const [uncMeasurementLabel, setUncMeasurementLabel] = useState('');
  const [uncQuantityName, setUncQuantityName] = useState(
    'Recorded Metal Uptake (Γ)'
  );
  const [uncValue, setUncValue] = useState('1.52');
  const [uncUnit, setUncUnit] = useState('µmol/m²');
  const [uncAmount, setUncAmount] = useState('0.07');
  const [uncAmountUnit, setUncAmountUnit] = useState('µmol/m²');
  const [uncType, setUncType] = useState<UncertaintyType>(
    'standard_uncertainty'
  );
  const [uncCoverageK, setUncCoverageK] = useState('1');
  const [uncSource, setUncSource] = useState(
    'External calibration & gravimetric balance propagation'
  );
  const [uncReference, setUncReference] = useState('');
  const [uncConditions, setUncConditions] = useState('22 °C, 1000 m²/L');
  const [uncNotes, setUncNotes] = useState('');

  // Mathematical Uncertainty Propagation Calculator State
  const [propFormulaMode, setPropFormulaMode] = useState<
    'linear' | 'multiplicative'
  >('linear');
  const [propMultiplicativeFactor, setPropMultiplicativeFactor] =
    useState('1.0');
  const [propUnit, setPropUnit] = useState('ppm');
  const [propCoverageK, setPropCoverageK] = useState('2');
  const [propCorrelationR12, setPropCorrelationR12] = useState('0');
  const [propTerms, setPropTerms] = useState<UncertaintyPropagationTerm[]>([
    {
      id: 'term-1',
      label: 'Initial Metal Concentration (C_i)',
      symbol: 'x₁',
      value: 200.0,
      unit: 'ppm',
      standardUncertainty: 1.8,
      uncertaintyType: 'standard_uncertainty',
      coefficientOrExponent: 1.0,
      sourceNote: 'ICP-OES initial stock assay standard uncertainty',
    },
    {
      id: 'term-2',
      label: 'Final Supernatant Concentration (C_f)',
      symbol: 'x₂',
      value: 108.4,
      unit: 'ppm',
      standardUncertainty: 1.2,
      uncertaintyType: 'standard_uncertainty',
      coefficientOrExponent: -1.0,
      sourceNote: 'ICP-OES equilibrium filtrate standard uncertainty',
    },
  ]);

  // Research Comparison Matrix State
  const [matrixGranularity, setMatrixGranularity] =
    useState<ResearchMatrixGranularity>('survey_dataset');
  const [matrixQuantity, setMatrixQuantity] =
    useState<ComparisonQuantityKey>('uptake_umol_m2');
  const [matrixColumns, setMatrixColumns] = useState<ResearchMatrixColumnId[]>(
    () => [...DEFAULT_RESEARCH_MATRIX_COLUMNS]
  );
  const [matrixSortCol, setMatrixSortCol] =
    useState<ResearchMatrixColumnId>('recordId');
  const [matrixSortDir, setMatrixSortDir] = useState<'asc' | 'desc'>('asc');
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixPresetName, setMatrixPresetName] = useState('');
  const [showColumnSelector, setShowColumnSelector] = useState(false);

  const workspace = useMemo(
    () => getSerializableWorkspace(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      experiments,
      projects,
      supports,
      precursors,
      researchComparisonConfigs,
      researchMatrixConfigs,
      researchAnalysisSnapshots,
      getSerializableWorkspace,
    ]
  );

  const scopeSummary = useMemo(
    () => filterWorkspaceByResearchScope(workspace, scope),
    [workspace, scope]
  );

  const compatibilityReport = useMemo(
    () =>
      evaluateCrossExperimentCompatibility(
        workspace,
        scope,
        comparisonQuantity,
        {
          excludeFlagged: excludeFlaggedInComparison,
        }
      ),
    [workspace, scope, comparisonQuantity, excludeFlaggedInComparison]
  );

  const litDb = useMemo(
    () => literatureDatabase ?? createInitialCuratedLiteratureDatabase(),
    [literatureDatabase]
  );

  const literatureComparison = useMemo(
    () =>
      evaluateLiteratureResearchComparison(
        litDb,
        scopeSummary.filteredExperiments,
        comparisonQuantity,
        { pzcComparisonMode: litPzcComparisonMode }
      ),
    [litDb, scopeSummary.filteredExperiments, comparisonQuantity, litPzcComparisonMode]
  );

  // Paired observations & exploratory correlation across active scope survey datasets
  const pairedAndCorrelationSummary = useMemo(() => {
    const surveyMeasurements = scopeSummary.filteredSurveyDatasets.flatMap(
      ({ dataset }) =>
        (dataset.measurements || []).filter(
          (m) => m.qualityStatus !== 'excluded_by_user'
        )
    );
    const containsSynthetic = scopeSummary.containsSynthetic;

    const phPairs = surveyMeasurements.map((m) => ({
      id: m.id,
      x: m.measuredInitialPh,
      y: m.measuredFinalPh,
    }));
    const concPairs = surveyMeasurements.map((m) => ({
      id: m.id,
      x: m.initialConcPpm,
      y: m.finalConcPpm,
    }));

    const phDiffs = computePairedDifferences(phPairs, {
      unit: 'pH',
      containsSynthetic,
    });
    const concDiffs = computePairedDifferences(concPairs, {
      unit: 'ppm',
      containsSynthetic,
    });

    const corrPairs = surveyMeasurements.map((m) => {
      const x =
        corrQuantityX === 'initialPh'
          ? m.measuredInitialPh
          : corrQuantityX === 'finalPh'
            ? m.measuredFinalPh
            : corrQuantityX === 'initialConc'
              ? m.initialConcPpm
              : m.finalConcPpm;
      const y =
        corrQuantityY === 'uptake'
          ? m.recordedUptakeUmolM2
          : corrQuantityY === 'deltaPh'
            ? m.measuredFinalPh !== null && m.measuredInitialPh !== null
              ? m.measuredFinalPh - m.measuredInitialPh
              : null
            : m.finalConcPpm;
      return { id: m.id, x, y };
    });

    const correlation = computeExploratoryCorrelation(corrPairs, {
      containsSynthetic,
    });

    return {
      totalSurveyRows: surveyMeasurements.length,
      phDiffs,
      concDiffs,
      correlation,
    };
  }, [scopeSummary, corrQuantityX, corrQuantityY]);

  // Propagation result
  const propagationResult = useMemo(() => {
    const kVal = Number(propCoverageK);
    const coverageFactor = Number.isFinite(kVal) && kVal > 0 ? kVal : null;
    const r12 = Number(propCorrelationR12);
    const correlations: UncertaintyCorrelationPair[] =
      propTerms.length >= 2 && Number.isFinite(r12) && r12 !== 0
        ? [
            {
              termIdA: propTerms[0].id,
              termIdB: propTerms[1].id,
              correlationCoefficient: Math.max(-1, Math.min(1, r12)),
            },
          ]
        : [];

    if (propFormulaMode === 'linear') {
      return propagateLinearCombinationUncertainty(propTerms, correlations, {
        coverageFactor,
        unit: propUnit,
        containsSynthetic: scopeSummary.containsSynthetic,
      });
    }
    const factor = Number(propMultiplicativeFactor);
    return propagateMultiplicativeUncertainty(
      Number.isFinite(factor) ? factor : 1,
      propTerms,
      correlations,
      {
        coverageFactor,
        unit: propUnit,
        containsSynthetic: scopeSummary.containsSynthetic,
      }
    );
  }, [
    propFormulaMode,
    propMultiplicativeFactor,
    propTerms,
    propCoverageK,
    propCorrelationR12,
    propUnit,
    scopeSummary.containsSynthetic,
  ]);

  // Matrix rows
  const matrixRows = useMemo(() => {
    const rawRows = buildResearchMatrixRows(
      workspace,
      scope,
      matrixGranularity,
      matrixQuantity
    );
    const q = matrixSearch.trim().toLowerCase();
    const filtered = q
      ? rawRows.filter(
          (r) =>
            r.recordId.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.supportName.toLowerCase().includes(q) ||
            r.precursorName.toLowerCase().includes(q) ||
            r.projectCode.toLowerCase().includes(q) ||
            r.status.toLowerCase().includes(q)
        )
      : rawRows;

    return [...filtered].sort((a, b) => {
      const va = formatMatrixCellValue(a, matrixSortCol);
      const vb = formatMatrixCellValue(b, matrixSortCol);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return matrixSortDir === 'asc' ? va - vb : vb - va;
      }
      const cmp = String(va).localeCompare(String(vb));
      return matrixSortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    workspace,
    scope,
    matrixGranularity,
    matrixQuantity,
    matrixSearch,
    matrixSortCol,
    matrixSortDir,
  ]);

  // All uncertainty records in current scope
  const scopedUncertaintyRecords = useMemo(() => {
    return scopeSummary.filteredExperiments.flatMap((exp) =>
      (exp.uncertaintyRecords ?? []).map((u) => ({
        ...u,
        experimentIdLabel: exp.experimentId,
      }))
    );
  }, [scopeSummary.filteredExperiments]);

  // Candidate measurements for the selected experiment in the uncertainty form
  const targetExpForUnc = useMemo(
    () =>
      experiments.find((e) => e.uuid === targetExpUuidForUnc) ||
      experiments[0] ||
      null,
    [experiments, targetExpUuidForUnc]
  );

  const availableMeasurementsForTargetExp = useMemo(() => {
    if (!targetExpForUnc) return [];
    const items: Array<{
      id: string;
      label: string;
      kind: UncertaintyRecordTargetKind;
      value: number | null;
      unit: string;
      quantityName: string;
    }> = [];

    for (const ds of targetExpForUnc.surveyDatasets || []) {
      for (const m of ds.measurements || []) {
        items.push({
          id: m.id,
          label: `${ds.datasetId} · ${m.sampleId} (${m.replicateId})`,
          kind: 'survey_measurement',
          value: m.recordedUptakeUmolM2 ?? m.measuredFinalPh,
          unit:
            m.recordedUptakeUmolM2 !== null
              ? m.uptakeUnit || 'µmol/m²'
              : 'pH',
          quantityName:
            m.recordedUptakeUmolM2 !== null
              ? 'Recorded Metal Uptake (Γ)'
              : 'Measured Final pH',
        });
      }
    }

    for (const sess of targetExpForUnc.analyticalSessions || []) {
      for (const m of sess.sampleMeasurements || []) {
        items.push({
          id: m.id,
          label: `${sess.sessionId} · ${m.sampleId} (${m.analyte})`,
          kind: 'analytical_measurement',
          value: m.reportedConc,
          unit: m.concUnit || 'ppm',
          quantityName: `Analytical Concentration (${m.analyte})`,
        });
      }
    }

    return items;
  }, [targetExpForUnc]);

  const handleSaveComparisonPreset = () => {
    const name =
      comparisonPresetName.trim() ||
      `Comparison — ${getComparisonQuantityMeta(comparisonQuantity).label}`;
    const hash = computeResearchScopeContentHash(
      workspace,
      scope,
      comparisonQuantity
    );
    saveResearchComparisonConfig({
      name,
      description:
        comparisonPresetDesc.trim() ||
        `Cross-experiment comparison of ${getComparisonQuantityMeta(comparisonQuantity).label}`,
      quantityKey: comparisonQuantity,
      scope: structuredClone(scope),
      selectedExperimentUuids: scopeSummary.filteredExperiments.map(
        (e) => e.uuid
      ),
      selectedSurveyDatasetIds: scopeSummary.filteredSurveyDatasets.map(
        (d) => d.dataset.id
      ),
      selectedAnalyticalSessionIds: scopeSummary.filteredAnalyticalSessions.map(
        (s) => s.session.id
      ),
      excludeFlaggedMeasurements: excludeFlaggedInComparison,
      errorBarMode: comparisonErrorBarMode,
      sourceContentHash: hash,
      calcEngineVersion: CALC_ENGINE_VERSION,
    });
    setComparisonPresetName('');
    setComparisonPresetDesc('');
  };

  const handleCaptureAnalysisSnapshot = (
    kind:
      | 'cross_experiment_comparison'
      | 'research_matrix'
      | 'uncertainty_propagation'
      | 'descriptive_statistics',
    titleText: string,
    notesText: string
  ) => {
    const hash = computeResearchScopeContentHash(
      workspace,
      scope,
      comparisonQuantity
    );
    const measurementIds = [
      ...scopeSummary.filteredSurveyDatasets.flatMap((d) =>
        d.dataset.measurements.map((m) => m.id)
      ),
      ...scopeSummary.filteredAnalyticalSessions.flatMap((s) =>
        s.session.sampleMeasurements.map((m) => m.id)
      ),
    ];
    const provenances = Array.from(
      new Set<DataProvenance>([
        ...scopeSummary.filteredExperiments.map((e) => e.batch.dataProvenance),
        ...scopeSummary.filteredSurveyDatasets.map((d) => d.dataset.provenance),
      ])
    );

    saveResearchAnalysisSnapshot({
      title: titleText,
      analysisKind: kind,
      scope: structuredClone(scope),
      includedExperimentUuids: scopeSummary.filteredExperiments.map(
        (e) => e.uuid
      ),
      includedSurveyDatasetIds: scopeSummary.filteredSurveyDatasets.map(
        (d) => d.dataset.id
      ),
      includedAnalyticalSessionIds: scopeSummary.filteredAnalyticalSessions.map(
        (s) => s.session.id
      ),
      includedMeasurementIds: measurementIds,
      exclusionRulesSummary: excludeFlaggedInComparison
        ? 'User-excluded and flagged rows omitted from statistical aggregation.'
        : 'User-excluded rows omitted; flagged rows retained.',
      unitSummary:
        compatibilityReport.distinctUnits.join(', ') ||
        getComparisonQuantityMeta(comparisonQuantity).defaultUnit,
      provenanceSummary: provenances,
      scientificReviewStatus: scopeSummary.containsSynthetic
        ? 'Demonstration Fixture'
        : 'Unreviewed',
      containsSyntheticData: scopeSummary.containsSynthetic,
      sourceContentHash: hash,
      calcEngineVersion: CALC_ENGINE_VERSION,
      summaryNotes: notesText,
    });
  };

  const handleAddUncertaintyRecordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetExpForUnc) return;
    const valNum = uncValue.trim() !== '' ? Number(uncValue) : null;
    const uncNum = uncAmount.trim() !== '' ? Number(uncAmount) : null;
    const kNum = uncCoverageK.trim() !== '' ? Number(uncCoverageK) : null;

    addUncertaintyRecord(targetExpForUnc.uuid, {
      targetKind: uncTargetKind,
      measurementId:
        uncMeasurementId.trim() || `custom-${Date.now().toString(36)}`,
      measurementLabel:
        uncMeasurementLabel.trim() ||
        uncMeasurementId.trim() ||
        'Recorded Quantity',
      quantityName: uncQuantityName.trim() || 'Measured Quantity',
      value: valNum !== null && Number.isFinite(valNum) ? valNum : null,
      unit: uncUnit.trim() || 'µmol/m²',
      uncertaintyValue:
        uncNum !== null && Number.isFinite(uncNum) && uncNum >= 0
          ? uncNum
          : null,
      uncertaintyUnit: uncAmountUnit.trim() || uncUnit.trim() || 'µmol/m²',
      uncertaintyType: uncType,
      source: uncSource.trim() || 'Researcher-supplied uncertainty record',
      reference: uncReference.trim(),
      conditions: uncConditions.trim(),
      coverageFactor: kNum !== null && Number.isFinite(kNum) ? kNum : null,
      provenance: targetExpForUnc.isDemonstration
        ? 'synthetic_demo'
        : 'user_entered',
      reviewStatus: targetExpForUnc.isDemonstration
        ? 'Demonstration Fixture'
        : 'Unreviewed',
      notes: uncNotes.trim(),
    });
    setUncNotes('');
  };

  const handleSaveMatrixPreset = () => {
    const name =
      matrixPresetName.trim() ||
      `Matrix — ${matrixGranularity.replace('_', ' ')} (${matrixQuantity})`;
    const hash = computeResearchScopeContentHash(
      workspace,
      scope,
      matrixQuantity
    );
    saveResearchMatrixConfig({
      name,
      description: `Saved ${matrixGranularity} comparison matrix (${matrixColumns.length} columns)`,
      granularity: matrixGranularity,
      quantityKey: matrixQuantity,
      columns: [...matrixColumns],
      sortColumn: matrixSortCol,
      sortDirection: matrixSortDir,
      searchQuery: matrixSearch,
      scope: structuredClone(scope),
      sourceContentHash: hash,
      calcEngineVersion: CALC_ENGINE_VERSION,
    });
    setMatrixPresetName('');
  };

  const moveMatrixColumn = (col: ResearchMatrixColumnId, dir: -1 | 1) => {
    setMatrixColumns((prev) => {
      const idx = prev.indexOf(col);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const toggleMatrixColumn = (col: ResearchMatrixColumnId) => {
    setMatrixColumns((prev) =>
      prev.includes(col)
        ? prev.length > 2
          ? prev.filter((c) => c !== col)
          : prev
        : [...prev, col]
    );
  };

  const nonDemoExperimentCount = experiments.filter(
    (e) => !e.isDemonstration && e.batch.dataProvenance !== 'synthetic_demo'
  ).length;
  const demoExperimentCount = experiments.length - nonDemoExperimentCount;

  return (
    <div className="min-w-0 space-y-3">
      {/* Compact Unified Analytics Toolbar: Scope + Demo Toggle + Filters + Tabs */}
      <div className="bg-white border border-[#E5E7EB] rounded-[6px] overflow-hidden">
        <div className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <select
              id="analytics-scope-mode"
              value={scope.mode}
              onChange={(e) =>
                setScope((prev) => ({
                  ...prev,
                  mode: e.target.value as ResearchScopeMode,
                }))
              }
              aria-label="Research scope mode"
              className="h-7 px-2 text-[12px] font-medium border border-[#E5E7EB] rounded-[5px] bg-[#F8F9FA] text-[#111827]"
            >
              <option value="all_experiments">All Experiments</option>
              <option value="selected_project">Selected Project</option>
              <option value="selected_experiments">Selected Experiments</option>
              <option value="selected_survey_datasets">Selected Surveys</option>
              <option value="selected_analytical_sessions">Selected Sessions</option>
            </select>

            <label
              htmlFor="analytics-include-demo"
              className="inline-flex items-center gap-1.5 h-7 px-2 text-[11.5px] font-medium text-[#374151] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] cursor-pointer select-none"
            >
              <input
                id="analytics-include-demo"
                type="checkbox"
                checked={scope.includeSyntheticDemo}
                onChange={(e) =>
                  setScope((prev) => ({
                    ...prev,
                    includeSyntheticDemo: e.target.checked,
                  }))
                }
                className="accent-[#0F52BA]"
              />
              <span>Demo ({demoExperimentCount})</span>
            </label>

            <button
              type="button"
              onClick={() => setShowAdvancedScopeFilters((v) => !v)}
              className={`inline-flex items-center gap-1 h-7 px-2 text-[11.5px] font-medium rounded-[5px] border cursor-pointer transition-colors ${
                showAdvancedScopeFilters
                  ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0F52BA]'
                  : 'bg-white border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              <Filter className="w-3 h-3" strokeWidth={1.75} />
              <span>Filters</span>
            </button>

            <span className="hidden lg:inline text-[11px] font-mono text-[#6B7280] pl-1">
              {scopeSummary.counts.experimentCount} exp ·{' '}
              {scopeSummary.counts.surveyDatasetCount} survey ·{' '}
              {scopeSummary.counts.analyticalSessionCount} sess
            </span>
          </div>

          <div
            className="inline-flex flex-nowrap overflow-x-auto overflow-y-hidden max-w-full border border-[#E5E7EB] bg-[#F3F4F6] p-0.5 rounded-[5px] shrink-0"
            role="tablist"
            aria-label="Research Analytics Views"
          >
            {ANALYTICS_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onKeyDown={(e) =>
                    handleTabListKeyDown(
                      e,
                      ANALYTICS_TABS,
                      activeTab,
                      setAnalyticsTab
                    )
                  }
                  onClick={() => setAnalyticsTab(tab.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium rounded-[4px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                      : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Advanced Scope Filter Drawer */}
        {showAdvancedScopeFilters && (
          <CardBody className="bg-white border-b border-[#E5E7EB] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <Label htmlFor="analytics-scope-project">Project Filter</Label>
                <Select
                  id="analytics-scope-project"
                  value={scope.projectIds[0] || ''}
                  onChange={(e) =>
                    setScope((prev) => ({
                      ...prev,
                      projectIds: e.target.value ? [e.target.value] : [],
                    }))
                  }
                >
                  <option value="">All Projects</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="analytics-scope-support">
                  Support Material Association
                </Label>
                <Select
                  id="analytics-scope-support"
                  value={scope.supportIds[0] || ''}
                  onChange={(e) =>
                    setScope((prev) => ({
                      ...prev,
                      supportIds: e.target.value ? [e.target.value] : [],
                    }))
                  }
                >
                  <option value="">All Catalyst Supports</option>
                  {supports.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.composition})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="analytics-scope-precursor">
                  Precursor Material Association
                </Label>
                <Select
                  id="analytics-scope-precursor"
                  value={scope.precursorIds[0] || ''}
                  onChange={(e) =>
                    setScope((prev) => ({
                      ...prev,
                      precursorIds: e.target.value ? [e.target.value] : [],
                    }))
                  }
                >
                  <option value="">All Metal Precursors</option>
                  {precursors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.metalIdentity})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="analytics-scope-type">Experiment Type</Label>
                <Select
                  id="analytics-scope-type"
                  value={scope.experimentTypes[0] || ''}
                  onChange={(e) =>
                    setScope((prev) => ({
                      ...prev,
                      experimentTypes: e.target.value
                        ? [e.target.value as ExperimentType]
                        : [],
                    }))
                  }
                >
                  <option value="">All Experiment Types</option>
                  <option value="Batch Synthesis">Batch Synthesis</option>
                  <option value="Uptake Survey">Uptake Survey</option>
                  <option value="PZC / pH Shift Survey">
                    PZC / pH Shift Survey
                  </option>
                </Select>
              </div>

              <div>
                <Label htmlFor="analytics-scope-status">Lifecycle Status</Label>
                <Select
                  id="analytics-scope-status"
                  value={scope.statuses[0] || ''}
                  onChange={(e) =>
                    setScope((prev) => ({
                      ...prev,
                      statuses: e.target.value
                        ? [e.target.value as ExperimentStatus]
                        : [],
                    }))
                  }
                >
                  <option value="">All Statuses</option>
                  <option value="Draft">Draft</option>
                  <option value="Planned">Planned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Measurements Pending">
                    Measurements Pending
                  </option>
                  <option value="Analysis in Progress">
                    Analysis in Progress
                  </option>
                  <option value="Under Review">Under Review</option>
                  <option value="Completed">Completed</option>
                  <option value="Archived">Archived</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="analytics-scope-review">
                  Scientific Review Status
                </Label>
                <Select
                  id="analytics-scope-review"
                  value={scope.reviewStatuses[0] || ''}
                  onChange={(e) =>
                    setScope((prev) => ({
                      ...prev,
                      reviewStatuses: e.target.value
                        ? [e.target.value as ScientificReviewStatus]
                        : [],
                    }))
                  }
                >
                  <option value="">All Review States</option>
                  <option value="Unreviewed">Unreviewed</option>
                  <option value="Pending Peer Review">
                    Pending Peer Review
                  </option>
                  <option value="Reviewed">Reviewed</option>
                  <option value="Demonstration Fixture">
                    Demonstration Fixture
                  </option>
                </Select>
              </div>

              <div>
                <Label htmlFor="analytics-scope-date-from">
                  Experiment Date From
                </Label>
                <Input
                  id="analytics-scope-date-from"
                  type="date"
                  value={scope.dateFrom}
                  onChange={(e) =>
                    setScope((prev) => ({ ...prev, dateFrom: e.target.value }))
                  }
                />
              </div>

              <div>
                <Label htmlFor="analytics-scope-date-to">
                  Experiment Date To
                </Label>
                <Input
                  id="analytics-scope-date-to"
                  type="date"
                  value={scope.dateTo}
                  onChange={(e) =>
                    setScope((prev) => ({ ...prev, dateTo: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* Experiment / Dataset / Session Multi-Checkboxes when specific mode selected */}
            {scope.mode === 'selected_experiments' && (
              <div className="pt-2 border-t border-[#E5E7EB]">
                <Label>Select Specific Experiments</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {experiments.map((exp) => {
                    const checked = scope.experimentUuids.includes(exp.uuid);
                    return (
                      <label
                        key={exp.uuid}
                        className="inline-flex items-center gap-1.5 text-xs px-2 py-1 border border-[#E5E7EB] bg-[#F8F9FA] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setScope((prev) => ({
                              ...prev,
                              experimentUuids: e.target.checked
                                ? [...prev.experimentUuids, exp.uuid]
                                : prev.experimentUuids.filter(
                                    (id) => id !== exp.uuid
                                  ),
                            }))
                          }
                        />
                        <span className="font-mono">{exp.experimentId}</span>
                        <span className="text-[#4B5563]">{exp.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setScope(
                    createDefaultResearchScopeFilter(scope.includeSyntheticDemo)
                  )
                }
              >
                Reset Scope Filters
              </Button>
            </div>
          </CardBody>
        )}

        {/* Compact Provenance & Synthetic Guardrail Strip (only when records are present in scope) */}
        {scopeSummary.counts.experimentCount > 0 &&
          ((scopeSummary.containsMixedProvenance && nonDemoExperimentCount > 0) ||
            scopeSummary.containsSynthetic) && (
            <div className="px-3 py-1.5 bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              {scopeSummary.containsMixedProvenance &&
              nonDemoExperimentCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[#B45309] font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Mixed Provenance Active: Scope combines user records with synthetic demo fixtures.
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#1E3A8A] font-medium">
                  <Activity className="w-3.5 h-3.5 shrink-0" />
                  Synthetic Demonstration Scope Active
                </span>
              )}
            </div>
          )}
      </div>

      {/* Explicit Source Scope Selector on Comparison Tab (My Research default — Literature never pooled) */}
      {activeTab === 'comparison' && (
        <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#4B5563]">
              Data Scope
            </span>
            <div
              role="radiogroup"
              aria-label="Analytics literature comparison scope"
              className="inline-flex items-center p-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px]"
            >
              {(
                [
                  { id: 'my_research', label: 'My Research' },
                  { id: 'published_literature', label: 'Published Literature' },
                  {
                    id: 'research_and_literature',
                    label: 'Selected Research & Literature',
                  },
                ] as const
              ).map((opt) => {
                const active = analyticsLiteratureScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setAnalyticsLiteratureScope(opt.id)}
                    className={`px-2.5 py-1 text-[11.5px] font-medium rounded-[4px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                        : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          <span className="text-[11px] text-[#6B7280]">
            {analyticsLiteratureScope === 'my_research'
              ? 'Published literature excluded by default.'
              : 'Side-by-side inspection only — published values are never pooled into experimental statistics.'}
          </span>
        </div>
      )}

      {/* Single Concise Empty State when 0 Eligible Experiments Exist in Active Scope */}
      {scopeSummary.counts.experimentCount === 0 &&
        !(
          activeTab === 'comparison' &&
          analyticsLiteratureScope === 'published_literature'
        ) && (
        <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-6 py-10 text-center space-y-3">
          <p className="text-[13px] text-[#374151] max-w-md mx-auto">
            {!scope.includeSyntheticDemo &&
            demoExperimentCount > 0 &&
            nonDemoExperimentCount === 0
              ? `No user experiments in the selected scope. ${demoExperimentCount} synthetic demonstration record(s) are excluded by default.`
              : experiments.length > 0
                ? 'No experiments match the active scope filters.'
                : 'No experiments recorded in this workspace yet.'}
          </p>
          <div>
            {!scope.includeSyntheticDemo &&
            demoExperimentCount > 0 &&
            nonDemoExperimentCount === 0 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  setScope((prev) => ({ ...prev, includeSyntheticDemo: true }))
                }
              >
                Include Demo Data
              </Button>
            ) : experiments.length > 0 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  setScope(
                    createDefaultResearchScopeFilter(scope.includeSyntheticDemo)
                  )
                }
              >
                Reset Scope Filters
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigateToContext({ module: 'library' })}
              >
                Open Experiments
              </Button>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
       * VIEW 1: RESEARCH OVERVIEW (§6)
       * ===================================================================== */}
      {scopeSummary.counts.experimentCount > 0 && activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Factual Portfolio Metric Grid (12 Factual Cards — No Quality Score or Lab Rating) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: 'Scoped Projects',
                value: scopeSummary.counts.projectCount,
                sub: `${projects.length} total in workspace`,
                onClick: () => navigateToContext({ module: 'library' }),
              },
              {
                label: 'Experiments',
                value: scopeSummary.counts.experimentCount,
                sub: `${nonDemoExperimentCount} user · ${demoExperimentCount} demo`,
                onClick: () => navigateToContext({ module: 'library' }),
              },
              {
                label: 'Survey Datasets',
                value: scopeSummary.counts.surveyDatasetCount,
                sub: `${scopeSummary.counts.surveyMeasurementCount} survey points`,
                onClick: () => navigateToContext({ module: 'uptake-survey' }),
              },
              {
                label: 'Analytical Sessions',
                value: scopeSummary.counts.analyticalSessionCount,
                sub: `${scopeSummary.counts.analyticalMeasurementCount} sample assays`,
                onClick: () => navigateToContext({ module: 'analytical' }),
              },
              {
                label: 'Replicate Groups',
                value: scopeSummary.counts.replicateGroupCount,
                sub: 'Explicitly assigned groups',
                onClick: () => setAnalyticsTab('comparison'),
              },
              {
                label: 'Uncertainty Records',
                value: scopeSummary.counts.uncertaintyRecordCount,
                sub: 'Externally supplied records',
                onClick: () => setAnalyticsTab('uncertainty'),
              },
              {
                label: 'Associated Supports',
                value: scopeSummary.counts.associatedSupportCount,
                sub: `${supports.length} in material DB`,
                onClick: () => navigateToContext({ module: 'databases' }),
              },
              {
                label: 'Associated Precursors',
                value: scopeSummary.counts.associatedPrecursorCount,
                sub: `${precursors.length} in material DB`,
                onClick: () => navigateToContext({ module: 'databases' }),
              },
              {
                label: 'Observations Logged',
                value: scopeSummary.counts.observationCount,
                sub: 'Timestamped records',
                onClick: () =>
                  navigateToContext({
                    module: 'overview',
                    overviewTab: 'timeline',
                  }),
              },
              {
                label: 'Saved Figures',
                value: scopeSummary.counts.savedFigureCount,
                sub: 'Survey & analytical presets',
                onClick: () => navigateToContext({ module: 'uptake-survey' }),
              },
              {
                label: 'Open Review Flags',
                value: scopeSummary.counts.openQualityIssueCount,
                sub: 'Flagged rows & open issues',
                onClick: () =>
                  navigateToContext({
                    module: 'overview',
                    overviewTab: 'review',
                  }),
              },
              {
                label: 'Snapshots & Reports',
                value: `${scopeSummary.counts.snapshotCount} / ${scopeSummary.counts.finalizedReportCount}`,
                sub: 'Snapshots / Finalized Reports',
                onClick: () =>
                  navigateToContext({
                    module: 'overview',
                    overviewTab: 'snapshots',
                  }),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="text-left p-3.5 bg-white border border-[#E5E7EB] rounded-[8px] hover:border-[#0F52BA] transition-colors flex flex-col justify-between cursor-pointer"
              >
                <span className="text-[11px] font-medium text-[#4B5563] uppercase tracking-wider leading-snug">
                  {item.label}
                </span>
                <span className="text-xl font-semibold font-mono tabular-nums text-[#111827] mt-1.5">
                  {item.value}
                </span>
                <span className="text-[11px] text-[#6B7280] mt-1 flex items-center justify-between gap-1.5">
                  <span className="whitespace-normal leading-snug">
                    {item.sub}
                  </span>
                  <ArrowRight className="w-3 h-3 text-[#0F52BA] shrink-0" />
                </span>
              </button>
            ))}
          </div>

          {/* §12 Improved Summary Data Functionality (Read-Only Projection Over Stable UUIDs) */}
          {(() => {
            const summaryMatrixRows = buildConsolidatedSynthesisSummaryMatrix(
              scopeSummary.filteredExperiments,
              supports,
              precursors
            );
            return (
              <Card>
                <CardHeader
                  title={`Consolidated Catalyst & Trial Summary Matrix (${summaryMatrixRows.length} Trial Records)`}
                  subtitle="Read-only projection over stable experiment, trial, and component UUIDs (replaces fragile Excel tab-name INDIRECT/VLOOKUP references). Click any row to open its Unified Synthesis Worksheet."
                />
                {summaryMatrixRows.length === 0 ? (
                  <div className="p-4 text-xs text-[#6B7280]">
                    No synthesis trials in current scope.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table
                      aria-label="Consolidated Catalyst and Trial Summary Matrix"
                      className="w-full text-xs text-left border-collapse"
                    >
                      <thead>
                        <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] font-mono text-[11px] font-semibold text-[#4B5563]">
                          <th scope="col" className="py-2 px-2.5">
                            Experiment / Batch
                          </th>
                          <th scope="col" className="py-2 px-2.5">
                            Catalyst Shorthand
                          </th>
                          <th scope="col" className="py-2 px-2.5">
                            Trial
                          </th>
                          <th scope="col" className="py-2 px-2.5">
                            Support &amp; Effective BET
                          </th>
                          <th scope="col" className="py-2 px-2.5">
                            Active Components
                          </th>
                          <th scope="col" className="py-2 px-2.5 text-right">
                            Component Wt%
                          </th>
                          <th scope="col" className="py-2 px-2.5 text-right">
                            Component Γ (µmol/m²)
                          </th>
                          <th scope="col" className="py-2 px-2.5 text-right">
                            Total Wt% / Total Γ
                          </th>
                          <th scope="col" className="py-2 px-2.5">
                            Ratios (wrt M1)
                          </th>
                          <th scope="col" className="py-2 px-2.5 text-right">
                            pH (pHi → pHf)
                          </th>
                          <th scope="col" className="py-2 px-2.5 text-right">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {summaryMatrixRows.map((row) => (
                          <tr
                            key={`${row.experimentUuid}-${row.trialId}`}
                            className="hover:bg-[#F8F9FA]"
                          >
                            <td className="py-2 px-2.5 font-mono whitespace-nowrap">
                              <div className="font-semibold text-[#111827]">
                                {row.experimentId}
                              </div>
                              {(row.batchNumber || row.setNumber) && (
                                <div className="text-[10.5px] text-[#6B7280]">
                                  {[row.batchNumber, row.setNumber]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2.5 font-mono font-semibold text-[#0F52BA] whitespace-nowrap">
                              {row.catalystShorthand}
                            </td>
                            <td className="py-2 px-2.5 font-mono whitespace-nowrap">
                              #{row.trialNumber} {row.trialLabel}
                            </td>
                            <td className="py-2 px-2.5">
                              <div className="font-medium text-[#111827]">
                                {row.supportName}
                              </div>
                              <div className="font-mono text-[10.5px] text-[#6B7280]">
                                {row.supportBatchNo
                                  ? `Lot ${row.supportBatchNo} · `
                                  : ''}
                                BET{' '}
                                {formatScientificNumber(
                                  row.effectiveBetSurfaceAreaM2G,
                                  1
                                )}{' '}
                                m²/g
                              </div>
                            </td>
                            <td className="py-2 px-2.5 font-mono">
                              {row.components
                                .map((c) => `M${c.order}:${c.symbol}`)
                                .join(', ')}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                              {row.components
                                .map(
                                  (c) =>
                                    `${c.symbol}: ${formatScientificNumber(
                                      c.weightLoadingWtPct,
                                      2
                                    )}`
                                )
                                .join(' | ')}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                              {row.components
                                .map(
                                  (c) =>
                                    `${c.symbol}: ${formatScientificNumber(
                                      c.surfaceDensityUmolM2,
                                      2
                                    )}`
                                )
                                .join(' | ')}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                              <div>
                                {formatScientificNumber(
                                  row.totalRecordedWeightLoadingWtPct,
                                  2
                                )}{' '}
                                wt%
                              </div>
                              <div className="text-[10.5px] text-[#6B7280]">
                                {formatScientificNumber(
                                  row.totalRecordedSurfaceDensityUmolM2,
                                  2
                                )}{' '}
                                µmol/m²
                              </div>
                            </td>
                            <td className="py-2 px-2.5 font-mono text-[11px]">
                              {row.components
                                .map(
                                  (c) =>
                                    `${c.symbol}:${formatScientificNumber(
                                      c.ratioWrtM1,
                                      2
                                    )}`
                                )
                                .join(' / ')}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-right whitespace-nowrap">
                              {formatScientificNumber(row.initialPh, 2)} →{' '}
                              {formatScientificNumber(row.finalPh, 2)}
                            </td>
                            <td className="py-2 px-2.5 text-right whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  navigateToContext({
                                    module: 'batch-synthesis',
                                    experimentUuid: row.experimentUuid,
                                  })
                                }
                              >
                                <ExternalLink className="w-3 h-3 mr-1" />
                                Worksheet
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            );
          })()}

          {/* Descriptive Portfolio Distribution Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Lifecycle Status Distribution */}
            <Card>
              <CardHeader
                title="Experiment Status Distribution"
                subtitle="Factual count of scoped experiments by lifecycle stage"
              />
              <CardBody className="space-y-2.5">
                {scopeSummary.filteredExperiments.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">
                    No experiments in current scope.
                  </p>
                ) : (
                  (
                    [
                      'Draft',
                      'Planned',
                      'In Progress',
                      'Measurements Pending',
                      'Analysis in Progress',
                      'Under Review',
                      'Completed',
                      'Archived',
                    ] as ExperimentStatus[]
                  ).map((st) => {
                    const count = scopeSummary.filteredExperiments.filter(
                      (e) => e.status === st
                    ).length;
                    if (count === 0) return null;
                    const pct = Math.round(
                      (count / scopeSummary.filteredExperiments.length) * 100
                    );
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[#111827]">
                            {st}
                          </span>
                          <span className="font-mono tabular-nums text-[#4B5563]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-[#F3F4F6] overflow-hidden">
                          <div
                            className="h-full bg-[#0F52BA]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardBody>
            </Card>

            {/* Measurement Completeness & Qualifier Distribution */}
            <Card>
              <CardHeader
                title="Measurement Completeness & Qualifiers"
                subtitle="Survey and analytical observation completeness in active scope"
              />
              <CardBody className="space-y-2.5">
                {(() => {
                  const surveyRows =
                    scopeSummary.filteredSurveyDatasets.flatMap(
                      (d) => d.dataset.measurements
                    );
                  const anaRows =
                    scopeSummary.filteredAnalyticalSessions.flatMap(
                      (s) => s.session.sampleMeasurements
                    );
                  const validSurvey = surveyRows.filter(
                    (m) =>
                      m.qualityStatus === 'valid' &&
                      (m.recordedUptakeUmolM2 !== null ||
                        m.measuredFinalPh !== null)
                  ).length;
                  const validAna = anaRows.filter(
                    (m) =>
                      m.qualityStatus === 'valid' &&
                      typeof m.reportedConc === 'number'
                  ).length;
                  const belowLimitAna = anaRows.filter(
                    (m) =>
                      m.valueQualifier === 'below_lod' ||
                      m.valueQualifier === 'below_loq' ||
                      m.valueQualifier === 'not_detected'
                  ).length;
                  const excludedTotal =
                    surveyRows.filter(
                      (m) => m.qualityStatus === 'excluded_by_user'
                    ).length +
                    anaRows.filter(
                      (m) => m.qualityStatus === 'excluded_by_user'
                    ).length;
                  const flaggedTotal =
                    surveyRows.filter((m) => m.qualityStatus === 'flagged')
                      .length +
                    anaRows.filter((m) => m.qualityStatus === 'flagged').length;

                  const items = [
                    {
                      label: 'Valid Survey Observations',
                      count: validSurvey,
                      color: 'bg-[#0F52BA]',
                    },
                    {
                      label: 'Valid Analytical Concentrations',
                      count: validAna,
                      color: 'bg-[#15803D]',
                    },
                    {
                      label: 'Below Limit / Qualified (<LOD, <LOQ, ND)',
                      count: belowLimitAna,
                      color: 'bg-[#B45309]',
                    },
                    {
                      label: 'Flagged for Quality Review',
                      count: flaggedTotal,
                      color: 'bg-[#D97706]',
                    },
                    {
                      label: 'Excluded by Researcher (Reason Logged)',
                      count: excludedTotal,
                      color: 'bg-[#6B7280]',
                    },
                  ];
                  const maxCount = Math.max(
                    1,
                    ...items.map((item) => item.count)
                  );

                  return items.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#111827]">{item.label}</span>
                        <span className="font-mono tabular-nums font-medium text-[#111827]">
                          {item.count}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#F3F4F6]">
                        <div
                          className={`h-full ${item.color}`}
                          style={{
                            width: `${Math.round((item.count / maxCount) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ));
                })()}
              </CardBody>
            </Card>

            {/* Data Provenance & Review Status Breakdown */}
            <Card>
              <CardHeader
                title="Data Provenance & Review Breakdown"
                subtitle="Explicit separation of experimental, user-entered, and synthetic records"
              />
              <CardBody className="space-y-2.5 text-xs">
                {(() => {
                  const provCounts = new Map<DataProvenance, number>();
                  for (const { dataset } of scopeSummary.filteredSurveyDatasets) {
                    for (const m of dataset.measurements) {
                      provCounts.set(
                        m.provenance,
                        (provCounts.get(m.provenance) || 0) + 1
                      );
                    }
                  }
                  for (const {
                    session,
                  } of scopeSummary.filteredAnalyticalSessions) {
                    for (const m of session.sampleMeasurements) {
                      provCounts.set(
                        m.provenance,
                        (provCounts.get(m.provenance) || 0) + 1
                      );
                    }
                  }
                  const entries = Array.from(provCounts.entries());
                  if (entries.length === 0) {
                    return (
                      <p className="text-[#6B7280]">
                        No measurements in current scope.
                      </p>
                    );
                  }
                  const total = entries.reduce((a, b) => a + b[1], 0);
                  return entries.map(([prov, cnt]) => (
                    <div
                      key={prov}
                      className="flex items-center justify-between py-1.5 border-b border-[#E5E7EB] last:border-b-0"
                    >
                      <div className="flex items-center gap-2">
                        {prov === 'synthetic_demo' ? (
                          <Badge variant="demo">
                            {formatProvenanceLabel(prov)}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">
                            {formatProvenanceLabel(prov)}
                          </Badge>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-[#111827]">
                        {cnt} pts ({Math.round((cnt / total) * 100)}%)
                      </span>
                    </div>
                  ));
                })()}
              </CardBody>
            </Card>
          </div>

          {/* Scoped Experiments Quick-Launch Table */}
          <Card>
            <CardHeader
              title="Scoped Experiments & Research Records"
              subtitle="Click any experiment, survey dataset, or analytical session to open its source record"
            />
            <div
              tabIndex={0}
              role="region"
              aria-label="Scoped experiments table"
              className="overflow-x-auto"
            >
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[#4B5563] font-mono text-[11px]">
                    <th scope="col" className="py-2.5 px-3 font-medium">
                      Experiment ID
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-medium">
                      Title &amp; Type
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-medium">
                      Support / Precursor
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-3 font-medium text-right"
                    >
                      Survey DS
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-3 font-medium text-right"
                    >
                      Analytical Sess
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-3 font-medium text-right"
                    >
                      Uncertainty Recs
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-medium">
                      Provenance
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-3 font-medium text-right"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {scopeSummary.filteredExperiments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-6 text-center text-[#6B7280]"
                      >
                        No experiments match the active Research Scope filter.
                      </td>
                    </tr>
                  ) : (
                    scopeSummary.filteredExperiments.map((exp) => (
                      <tr key={exp.uuid} className="hover:bg-[#F8F9FA]">
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#0F52BA]">
                          {exp.experimentId}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#111827]">
                            {exp.title}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {exp.type} · {exp.experimentDate}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge variant="neutral">{exp.status}</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-[11px]">
                          <div>
                            Support:{' '}
                            <span className="font-medium text-[#111827]">
                              {exp.batch.supportSnapshot?.supportData?.name ||
                                'Unassigned'}
                            </span>
                          </div>
                          <div>
                            Precursor:{' '}
                            <span className="font-medium text-[#111827]">
                              {exp.batch.precursorSnapshot?.precursorData
                                ?.name || 'Unassigned'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {(exp.surveyDatasets || []).length}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {(exp.analyticalSessions || []).length}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {(exp.uncertaintyRecords || []).length}
                        </td>
                        <td className="py-2.5 px-3">
                          {exp.isDemonstration ? (
                            <Badge variant="demo">Synthetic Demo</Badge>
                          ) : (
                            <Badge variant="info">
                              {formatProvenanceLabel(exp.batch.dataProvenance)}
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              navigateToContext({
                                module: 'overview',
                                experimentUuid: exp.uuid,
                              })
                            }
                          >
                            Open Record
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Saved Reproducible Research Analysis Snapshots (§13) */}
          <Card>
            <CardHeader
              title="Reproducible Research Analysis Snapshots"
              subtitle="Saved cross-experiment analysis records with content-hash staleness detection"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    handleCaptureAnalysisSnapshot(
                      'descriptive_statistics',
                      `Portfolio Scope Snapshot (${scopeSummary.counts.experimentCount} Exp, ${scopeSummary.counts.surveyDatasetCount} DS)`,
                      'Captured from Research Overview.'
                    )
                  }
                >
                  <Camera className="w-3.5 h-3.5 mr-1" />
                  Capture Analysis Snapshot
                </Button>
              }
            />
            <CardBody>
              {(researchAnalysisSnapshots ?? []).length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  No analysis snapshots saved yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {(researchAnalysisSnapshots ?? []).map((snap) => {
                    const staleness = evaluateResearchAnalysisStaleness(
                      workspace,
                      snap
                    );
                    return (
                      <div
                        key={snap.id}
                        className="p-3 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#111827]">
                              {snap.title}
                            </span>
                            <span className="text-[11px] text-[#6B7280] capitalize">
                              {snap.analysisKind.replace(/_/g, ' ')}
                            </span>
                            {staleness.status === 'saved_current' && (
                              <Badge variant="valid">
                                {STALENESS_LABELS.saved_current}
                              </Badge>
                            )}
                            {staleness.status === 'requires_regeneration' && (
                              <Badge variant="warning">
                                {STALENESS_LABELS.requires_regeneration}
                              </Badge>
                            )}
                            {staleness.status === 'source_unavailable' && (
                              <Badge variant="error">
                                {STALENESS_LABELS.source_unavailable}
                              </Badge>
                            )}
                            {snap.containsSyntheticData && (
                              <Badge variant="demo">Contains Synthetic</Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4B5563] mt-0.5">
                            {snap.exclusionRulesSummary} · Units:{' '}
                            {snap.unitSummary} · Engine:{' '}
                            {snap.calcEngineVersion}
                          </p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5">
                            Status note: {staleness.reason}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setScope(structuredClone(snap.scope))}
                          >
                            Apply Scope
                          </Button>
                          <button
                            type="button"
                            onClick={() =>
                              deleteResearchAnalysisSnapshot(snap.id)
                            }
                            className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                            title="Delete analysis snapshot"
                            aria-label={`Delete analysis snapshot ${snap.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* =====================================================================
       * VIEW 2: CROSS-EXPERIMENT COMPARISON & ADVANCED STATISTICS (§7 & §9)
       * ===================================================================== */}
      {activeTab === 'comparison' &&
        (analyticsLiteratureScope === 'published_literature' ||
          analyticsLiteratureScope === 'research_and_literature') && (
          <Card>
            <CardHeader
              title={
                litPzcComparisonMode
                  ? 'Published Literature PZC Reference Comparison (Side-by-Side)'
                  : `Published Literature Side-by-Side Reference — ${getComparisonQuantityMeta(comparisonQuantity).label}`
              }
              subtitle="Non-pooled peer-reviewed observations shown in original reported units with explicit context & verification checks"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="analytics-lit-pzc-mode"
                    className="inline-flex items-center gap-1.5 text-[11.5px] text-[#374151] cursor-pointer select-none"
                  >
                    <input
                      id="analytics-lit-pzc-mode"
                      type="checkbox"
                      checked={litPzcComparisonMode}
                      onChange={(e) =>
                        setLitPzcComparisonMode(e.target.checked)
                      }
                      className="accent-[#0F52BA]"
                    />
                    <span>Compare PZC Characterization (separate from adsorption pH)</span>
                  </label>
                  {!litPzcComparisonMode && (
                    <select
                      aria-label="Published literature comparison quantity"
                      value={comparisonQuantity}
                      onChange={(e) =>
                        setComparisonQuantity(
                          e.target.value as ComparisonQuantityKey
                        )
                      }
                      className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827]"
                    >
                      {QUANTITY_OPTIONS.map((q) => (
                        <option key={q.key} value={q.key}>
                          {q.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              }
            />
            <CardBody className="space-y-3">
              <div className="px-3 py-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[11.5px] text-[#4B5563] space-y-0.5">
                {literatureComparison.governanceNotices.map((notice) => (
                  <div key={notice} className="flex items-start gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#0F52BA] shrink-0 mt-0.5" />
                    <span>{notice}</span>
                  </div>
                ))}
              </div>

              {literatureComparison.entries.length === 0 ? (
                <p className="text-[12px] text-[#6B7280] py-3 text-center">
                  No extracted published literature observations match{' '}
                  <span className="font-medium text-[#111827]">
                    {litPzcComparisonMode
                      ? 'Point of Zero Charge (PZC)'
                      : getComparisonQuantityMeta(comparisonQuantity).label}
                  </span>
                  . Switch to Recorded Metal Uptake, Final pH, or PZC Characterization, or add verified observations in Materials → Literature.
                </p>
              ) : (
                <div className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]">
                  <table className="w-full text-left border-collapse text-[12px] min-w-[780px]">
                    <thead>
                      <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#4B5563]">
                        <th scope="col" className="py-2 px-3 w-[22%]">
                          Study &amp; Source
                        </th>
                        <th scope="col" className="py-2 px-2.5 w-[18%]">
                          Material / Metal
                        </th>
                        <th scope="col" className="py-2 px-2.5 text-right w-[17%]">
                          Reported Value (Original Unit)
                        </th>
                        <th scope="col" className="py-2 px-2.5 w-[11%]">
                          Compatibility
                        </th>
                        <th scope="col" className="py-2 px-2.5 w-[26%]">
                          Context, Verification &amp; Differences
                        </th>
                        <th scope="col" className="py-2 px-2.5 text-right w-[6%]">
                          Inspect
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {literatureComparison.entries.map((entry) => (
                        <tr key={entry.observationId} className="hover:bg-[#F8F9FA]">
                          <td className="py-2.5 px-3 align-top max-w-[230px]">
                            <div className="font-medium text-[#111827] leading-snug">
                              {entry.citationLabel}
                            </div>
                            <div className="text-[10.5px] font-mono text-[#6B7280] leading-snug mt-0.5 break-words">
                              {entry.sourceLocation}
                            </div>
                            {entry.doi && (
                              <a
                                href={`https://doi.org/${entry.doi}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-[10.5px] font-mono text-[#0F52BA] hover:underline mt-0.5 break-all"
                              >
                                {entry.doi}
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              </a>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 align-top max-w-[200px]">
                            <div className="text-[#111827] font-medium leading-snug">
                              {entry.materialLabel}
                            </div>
                            <div className="text-[11px] text-[#6B7280] font-mono mt-0.5">
                              {entry.metalIdentity} · {entry.quantityLabel}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 align-top text-right font-mono tabular-nums">
                            <div className="font-semibold text-[#111827] whitespace-nowrap">
                              {entry.reportedValue !== null
                                ? `${entry.isApproximate ? '~' : ''}${entry.reportedValue}${entry.reportedUncertainty !== null ? ` ± ${entry.reportedUncertainty}` : ''} ${entry.originalUnit}`
                                : entry.reportedValueRange
                                  ? `${entry.isApproximate ? '~' : ''}${entry.reportedValueRange} ${entry.originalUnit}`
                                  : 'null (not extracted)'}
                            </div>
                            <div className="text-[10.5px] text-[#6B7280] mt-0.5">
                              {LITERATURE_VERIFICATION_LABELS[entry.verificationStatus]} ·{' '}
                              {LITERATURE_FULL_TEXT_SHORT_LABELS[entry.fullTextAccess]}
                            </div>
                            <div className="text-[10px] text-[#6B7280] leading-snug">
                              {LITERATURE_EXTRACTION_LABELS[entry.extractionMethod]}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                            {entry.compatibilityStatus === 'compatible_reference' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Compatible ref
                              </span>
                            ) : entry.compatibilityStatus === 'context_caution' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#92400E]">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Context caution
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#991B1B]">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Incompatible
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 align-top text-[11px] text-[#4B5563] max-w-[340px] space-y-0.5">
                            {entry.measurementMethod && (
                              <div className="text-[#111827] leading-snug">
                                <span className="text-[#6B7280]">Method:</span>{' '}
                                {entry.measurementMethod}
                              </div>
                            )}
                            {entry.measurementContext && (
                              <div className="text-[#374151] leading-snug">
                                <span className="text-[#6B7280]">Context:</span>{' '}
                                {entry.measurementContext}
                              </div>
                            )}
                            {entry.compatibilityNotes.length > 0 && (
                              <ul className="list-disc pl-4 mt-0.5 space-y-0.5 text-[#6B7280]">
                                {entry.compatibilityNotes.slice(0, 3).map((n, i) => (
                                  <li key={i}>{n}</li>
                                ))}
                              </ul>
                            )}
                            {entry.limitations.length > 0 && (
                              <div className="text-[10.5px] text-[#92400E] pt-0.5 leading-snug">
                                <span className="font-medium">Limitation:</span>{' '}
                                {entry.limitations[0]}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 align-top text-right whitespace-nowrap">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                navigateToContext({
                                  module: 'databases',
                                  databasesTab: 'literature',
                                  highlightRecordId: entry.publicationId,
                                })
                              }
                            >
                              Source
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        )}

      {scopeSummary.counts.experimentCount > 0 &&
        activeTab === 'comparison' &&
        analyticsLiteratureScope !== 'published_literature' && (
        <div className="space-y-3">
          {/* Compact Inline Comparison Controls Bar */}
          <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="analytics-comp-qty"
                aria-label="Comparison Physical Quantity"
                value={comparisonQuantity}
                onChange={(e) =>
                  setComparisonQuantity(
                    e.target.value as ComparisonQuantityKey
                  )
                }
                className="h-7 px-2 text-[12px] font-medium bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#111827] max-w-[280px]"
              >
                {QUANTITY_OPTIONS.map((q) => (
                  <option key={q.key} value={q.key}>
                    {q.label}
                  </option>
                ))}
              </select>

              <select
                id="analytics-comp-err"
                aria-label="Interval / Error Bar Display"
                value={comparisonErrorBarMode}
                onChange={(e) =>
                  setComparisonErrorBarMode(e.target.value as ErrorBarMode)
                }
                className="h-7 px-2 text-[12px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[#374151]"
              >
                <option value="sd">±1 SD</option>
                <option value="sem">±1 SEM</option>
                <option value="recorded_uncertainty">Recorded Uncertainty</option>
                <option value="none">No Error Bars</option>
              </select>

              <label
                htmlFor="analytics-comp-excl-flagged"
                className="inline-flex items-center gap-1.5 text-[11.5px] text-[#374151] cursor-pointer select-none"
              >
                <input
                  id="analytics-comp-excl-flagged"
                  type="checkbox"
                  checked={excludeFlaggedInComparison}
                  onChange={(e) =>
                    setExcludeFlaggedInComparison(e.target.checked)
                  }
                  className="accent-[#0F52BA]"
                />
                <span>Exclude flagged</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                aria-label="Comparison configuration preset name"
                placeholder="Save preset..."
                value={comparisonPresetName}
                onChange={(e) => setComparisonPresetName(e.target.value)}
                className="h-7 px-2 text-[11.5px] bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] w-36 placeholder:text-[#6B7280]"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={handleSaveComparisonPreset}
              >
                <Bookmark className="w-3.5 h-3.5" />
                Save
              </Button>
            </div>
          </div>

          {/* Compatibility Check Report Banner (§7.3) */}
          {compatibilityReport.incompatibilityReasons.length > 0 ? (
            <NoticeBanner
              variant="error"
              title="Incompatible Numerical Aggregation Blocked — Descriptive Side-by-Side Inspection Only"
            >
              <ul className="list-disc pl-4 space-y-0.5">
                {compatibilityReport.incompatibilityReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </NoticeBanner>
          ) : compatibilityReport.warnings.length > 0 ? (
            <NoticeBanner
              variant="warning"
              title="Cross-Experiment Condition & Provenance Differences Noted"
            >
              <ul className="list-disc pl-4 space-y-0.5">
                {compatibilityReport.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </NoticeBanner>
          ) : null}

          {/* Render distribution & statistics panels only when eligible series exist */}
          {compatibilityReport.seriesSummaries.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-5 py-6 text-center text-[12.5px] text-[#6B7280]">
              No recorded observations for{' '}
              <span className="font-medium text-[#111827]">
                {compatibilityReport.quantityLabel}
              </span>{' '}
              in the active scope. Select another quantity or adjust scope filters.
            </div>
          ) : (
            <>
          {/* Side-by-Side Box-Plot & Interval SVG Visualization */}
          <Card>
            <CardHeader
              title={`Cross-Series Distribution & Interval Comparison — ${compatibilityReport.quantityLabel}`}
              subtitle="Displays 5-number box-plot summary (Min, Q1, Median Q2, Q3, Max, 1.5×IQR fences) and Mean ± Interval bars per series"
            />
            <CardBody>
              <div className="space-y-4">
                <div className="overflow-x-auto border border-[#E5E7EB] bg-white p-4">
                  {(() => {
                      const validSeries =
                        compatibilityReport.seriesSummaries.filter(
                          (s) => s.stats.count > 0
                        );
                      if (validSeries.length === 0) {
                        return (
                          <p className="text-xs text-[#6B7280]">
                            Selected records contain 0 valid numeric
                            observations for {compatibilityReport.quantityLabel}.
                          </p>
                        );
                      }

                      const allMins = validSeries
                        .map((s) => s.stats.min)
                        .filter((v): v is number => v !== null);
                      const allMaxs = validSeries
                        .map((s) => s.stats.max)
                        .filter((v): v is number => v !== null);
                      const globalMin = Math.min(...allMins);
                      const globalMax = Math.max(...allMaxs);
                      const pad = Math.max(
                        0.1,
                        (globalMax - globalMin) * 0.15 || 1
                      );
                      const domainMin = globalMin - pad;
                      const domainMax = globalMax + pad;
                      const span = Math.max(1e-6, domainMax - domainMin);

                      const svgW = 860;
                      const rowH = 54;
                      const svgH = 60 + validSeries.length * rowH;
                      const leftPad = 240;
                      const rightPad = 40;
                      const plotW = svgW - leftPad - rightPad;
                      const toX = (val: number) =>
                        leftPad + ((val - domainMin) / span) * plotW;

                      return (
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto max-h-[420px]"
                          role="img"
                          aria-label="Cross-experiment box plot and uncertainty interval comparison"
                        >
                          <rect
                            x={leftPad}
                            y={20}
                            width={plotW}
                            height={svgH - 50}
                            fill="#F8F9FA"
                            stroke="#E5E7EB"
                          />
                          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                            const v = domainMin + span * t;
                            const x = toX(v);
                            return (
                              <g key={t}>
                                <line
                                  x1={x}
                                  y1={20}
                                  x2={x}
                                  y2={svgH - 30}
                                  stroke="#E5E7EB"
                                  strokeDasharray="3 3"
                                />
                                <text
                                  x={x}
                                  y={svgH - 12}
                                  textAnchor="middle"
                                  fontSize="10"
                                  fontFamily="IBM Plex Mono, monospace"
                                  fill="#4B5563"
                                >
                                  {v.toFixed(2)}
                                </text>
                              </g>
                            );
                          })}

                          {validSeries.map((ser, idx) => {
                            const cy = 46 + idx * rowH;
                            const bp = ser.stats.boxPlotSummary;
                            const q1X = bp.q1 !== null ? toX(bp.q1) : null;
                            const q3X = bp.q3 !== null ? toX(bp.q3) : null;
                            const medX =
                              bp.median !== null ? toX(bp.median) : null;
                            const lwX =
                              bp.lowerWhisker !== null
                                ? toX(bp.lowerWhisker)
                                : null;
                            const uwX =
                              bp.upperWhisker !== null
                                ? toX(bp.upperWhisker)
                                : null;
                            const meanX =
                              ser.stats.mean !== null
                                ? toX(ser.stats.mean)
                                : null;

                            const intervalHalf =
                              comparisonErrorBarMode === 'sd'
                                ? ser.stats.sampleStandardDeviation
                                : comparisonErrorBarMode === 'sem'
                                  ? ser.stats.standardErrorOfMean
                                  : comparisonErrorBarMode ===
                                      'recorded_uncertainty'
                                    ? ser.meanrecordedUncertainty
                                    : null;

                            return (
                              <g key={ser.seriesId}>
                                <title>{ser.label}</title>
                                <text
                                  x={leftPad - 12}
                                  y={cy - 2}
                                  textAnchor="end"
                                  fontSize="11"
                                  fontWeight="600"
                                  fontFamily="IBM Plex Mono, monospace"
                                  fill="#111827"
                                >
                                  {ser.datasetOrSessionId
                                    ? `${ser.experimentId} · ${ser.datasetOrSessionId}`
                                    : ser.label.slice(0, 32)}
                                </text>
                                <text
                                  x={leftPad - 12}
                                  y={cy + 12}
                                  textAnchor="end"
                                  fontSize="9"
                                  fontFamily="IBM Plex Mono, monospace"
                                  fill="#6B7280"
                                >
                                  SL {ser.surfaceLoadingM2L ?? '—'} m²/L · N=
                                  {ser.stats.count} · {ser.unit}
                                </text>

                                {/* Box plot whisker line */}
                                {lwX !== null && uwX !== null && (
                                  <line
                                    x1={lwX}
                                    y1={cy}
                                    x2={uwX}
                                    y2={cy}
                                    stroke="#4B5563"
                                    strokeWidth="1.25"
                                  />
                                )}
                                {/* IQR Box */}
                                {q1X !== null && q3X !== null && (
                                  <rect
                                    x={Math.min(q1X, q3X)}
                                    y={cy - 10}
                                    width={Math.max(2, Math.abs(q3X - q1X))}
                                    height={20}
                                    fill="#DBEAFE"
                                    stroke="#0F52BA"
                                    strokeWidth="1.25"
                                  />
                                )}
                                {/* Median vertical bar */}
                                {medX !== null && (
                                  <line
                                    x1={medX}
                                    y1={cy - 10}
                                    x2={medX}
                                    y2={cy + 10}
                                    stroke="#1E3A8A"
                                    strokeWidth="2.2"
                                  />
                                )}
                                {/* Mean diamond + selected interval bar */}
                                {meanX !== null && (
                                  <>
                                    {intervalHalf !== null &&
                                      intervalHalf > 0 &&
                                      ser.stats.mean !== null && (
                                        <line
                                          x1={toX(
                                            ser.stats.mean - intervalHalf
                                          )}
                                          y1={cy + 14}
                                          x2={toX(
                                            ser.stats.mean + intervalHalf
                                          )}
                                          y2={cy + 14}
                                          stroke="#B45309"
                                          strokeWidth="1.8"
                                        />
                                      )}
                                    <circle
                                      cx={meanX}
                                      cy={cy}
                                      r={3.5}
                                      fill="#B45309"
                                    />
                                  </>
                                )}
                                {/* Points outside 1.5xIQR fences (preserved, flagged visually) */}
                                {bp.outsideFenceValues.map((ov, oIdx) => (
                                  <circle
                                    key={oIdx}
                                    cx={toX(ov)}
                                    cy={cy}
                                    r={3}
                                    fill="none"
                                    stroke="#B91C1C"
                                    strokeWidth="1.5"
                                  />
                                ))}
                              </g>
                            );
                          })}
                        </svg>
                      );
                    })()}
                  </div>
                  <div className="flex flex-wrap items-center justify-between text-[11px] text-[#4B5563]">
                    <span>
                      Legend: Blue Box = Interquartile Range (Q1 to Q3, R-7
                      linear interpolation) · Dark Vertical Line = Median (Q2) ·
                      Amber Dot &amp; Lower Bar = Mean ±{' '}
                      {comparisonErrorBarMode.toUpperCase()} · Open Red Circles
                      = Points outside 1.5×IQR fences (never auto-removed).
                    </span>
                    <span className="font-mono">
                      Engine: {CALC_ENGINE_VERSION}
                    </span>
                  </div>
                </div>
            </CardBody>
          </Card>

          {/* Advanced Descriptive Statistics Table (Quartiles, IQR, MAD, Percentiles) (§9) */}
          <Card>
            <CardHeader
              title="Advanced Descriptive Statistics & Non-Parametric Dispersion Summary"
              subtitle="Reports sample size, missing/excluded counts, Mean, SD, SEM, Q1, Median (Q2), Q3, IQR, MAD, and P5–P95 percentiles"
            />
            <div
              tabIndex={0}
              role="region"
              aria-label="Advanced descriptive statistics table"
              className="overflow-x-auto"
            >
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[#4B5563] font-mono text-[11px]">
                    <th scope="col" className="py-2 px-3 font-medium">
                      Series / Dataset
                    </th>
                    <th scope="col" className="py-2 px-2 font-medium">
                      Support (BET / PZC)
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Valid N
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Miss / Excl
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Mean
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Sample SD
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      SEM
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Q1 (P25)
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Median (Q2)
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      Q3 (P75)
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      IQR
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right"
                    >
                      MAD
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-2 font-medium text-right whitespace-nowrap"
                    >
                      P10 – P90
                    </th>
                    <th scope="col" className="py-2 px-2 font-medium">
                      Unit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] font-mono tabular-nums">
                  {compatibilityReport.seriesSummaries.map((s) => (
                    <tr key={s.seriesId} className="hover:bg-[#F8F9FA]">
                      <td className="py-2 px-3 font-sans">
                        <div className="font-semibold text-[#111827]">
                          {s.label}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">
                          SL: {s.surfaceLoadingM2L ?? '—'} m²/L · T:{' '}
                          {s.temperatureC ?? '—'} °C ·{' '}
                          {s.isSynthetic
                            ? 'Synthetic Demo'
                            : formatProvenanceLabel(s.provenance)}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-sans text-[11px]">
                        <div>{s.supportName}</div>
                        <div className="text-[#6B7280] font-mono">
                          {s.supportBetM2G ?? '—'} m²/g · PZC{' '}
                          {s.supportPzc ?? '—'}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-semibold">
                        {s.validNumericCount}
                      </td>
                      <td className="py-2 px-2 text-right text-[#6B7280]">
                        {s.missingCount + s.qualifiedOrBelowLimitCount} /{' '}
                        {s.excludedCount}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.mean !== null ? s.stats.mean.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.sampleStandardDeviation !== null
                          ? s.stats.sampleStandardDeviation.toFixed(3)
                          : 'N/A (n<2)'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.standardErrorOfMean !== null
                          ? s.stats.standardErrorOfMean.toFixed(3)
                          : 'N/A'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.q1 !== null ? s.stats.q1.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-[#0F52BA]">
                        {s.stats.q2 !== null ? s.stats.q2.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.q3 !== null ? s.stats.q3.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.iqr !== null ? s.stats.iqr.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {s.stats.mad !== null ? s.stats.mad.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right text-[11px] whitespace-nowrap">
                        {s.stats.percentiles.p10 !== null &&
                        s.stats.percentiles.p90 !== null
                          ? `${s.stats.percentiles.p10.toFixed(2)} – ${s.stats.percentiles.p90.toFixed(2)}`
                          : '—'}
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">{s.unit}</td>
                    </tr>
                  ))}

                  {/* Pooled Summary Row (only if compatible!) */}
                  {compatibilityReport.isNumericallyCompatibleForAggregation &&
                    compatibilityReport.pooledStats?.data && (
                      <tr className="bg-[#EFF6FF] font-semibold text-[#1E3A8A] border-t-2 border-[#BFDBFE]">
                        <td className="py-2.5 px-3 font-sans">
                          Pooled Compatible Scope Summary
                        </td>
                        <td className="py-2.5 px-2 font-sans text-[11px]">
                          {compatibilityReport.distinctSupports.join(', ')}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.count}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {
                            compatibilityReport.pooledStats.data
                              .missingOrNullCount
                          }{' '}
                          / —
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.mean?.toFixed(
                            3
                          ) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.sampleStandardDeviation?.toFixed(
                            3
                          ) ?? 'N/A'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.standardErrorOfMean?.toFixed(
                            3
                          ) ?? 'N/A'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.q1?.toFixed(
                            3
                          ) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.q2?.toFixed(
                            3
                          ) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.q3?.toFixed(
                            3
                          ) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.iqr?.toFixed(
                            3
                          ) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {compatibilityReport.pooledStats.data.mad?.toFixed(
                            3
                          ) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right text-[11px] whitespace-nowrap">
                          {compatibilityReport.pooledStats.data.percentiles
                            .p10 !== null &&
                          compatibilityReport.pooledStats.data.percentiles
                            .p90 !== null
                            ? `${compatibilityReport.pooledStats.data.percentiles.p10.toFixed(2)} – ${compatibilityReport.pooledStats.data.percentiles.p90.toFixed(2)}`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          {compatibilityReport.commonUnit || ''}
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
          </Card>
            </>
          )}

          {/* Paired-Observation Differences & Exploratory Correlation Panel (§9.1) — only when survey pairs exist */}
          {((pairedAndCorrelationSummary.phDiffs.data?.validPairCount ?? 0) > 0 ||
            (pairedAndCorrelationSummary.concDiffs.data?.validPairCount ?? 0) > 0 ||
            (pairedAndCorrelationSummary.correlation.data?.sampleSize ?? 0) > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader
                title="Paired-Observation Differences Summary"
                subtitle="Descriptive paired differences d_i = y_i − x_i for matched initial/final survey pairs"
              />
              <CardBody className="space-y-3 text-xs">
                {[
                  {
                    title: 'Paired pH Shift (ΔpH = pH_final − pH_initial)',
                    res: pairedAndCorrelationSummary.phDiffs,
                  },
                  {
                    title:
                      'Paired Concentration Depletion (ΔC = C_final − C_initial)',
                    res: pairedAndCorrelationSummary.concDiffs,
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="p-3 border border-[#E5E7EB] bg-[#F8F9FA] space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111827]">
                        {item.title}
                      </span>
                      <Badge variant="neutral">
                        Valid Pairs: {item.res.data?.validPairCount ?? 0} /{' '}
                        {item.res.data?.pairCount ?? 0}
                      </Badge>
                    </div>
                    {item.res.data ? (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 font-mono tabular-nums pt-1">
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            Mean Δ
                          </div>
                          <div className="font-semibold">
                            {item.res.data.meanDifference?.toFixed(3) ?? '—'}{' '}
                            {item.res.data.unit}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280]">SD Δ</div>
                          <div>
                            {item.res.data.sdDifference?.toFixed(3) ?? 'N/A'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            Median Δ
                          </div>
                          <div>
                            {item.res.data.medianDifference?.toFixed(3) ?? '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            IQR Δ
                          </div>
                          <div>
                            {item.res.data.iqrDifference?.toFixed(3) ?? '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            MAD Δ
                          </div>
                          <div>
                            {item.res.data.madDifference?.toFixed(3) ?? '—'}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[#6B7280]">
                        No complete numeric pairs in current scope.
                      </p>
                    )}
                  </div>
                ))}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Exploratory Correlation Inspector (Pearson r & Spearman ρ)"
                subtitle="Exploratory empirical association with tie-corrected average ranks; non-causal"
              />
              <CardBody className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="analytics-corr-x">Variable X</Label>
                    <Select
                      id="analytics-corr-x"
                      value={corrQuantityX}
                      onChange={(e) =>
                        setCorrQuantityX(
                          e.target.value as
                            | 'initialPh'
                            | 'finalPh'
                            | 'initialConc'
                            | 'finalConc'
                        )
                      }
                    >
                      <option value="finalPh">Measured Final pH (pHf)</option>
                      <option value="initialPh">
                        Measured Initial pH (pHi)
                      </option>
                      <option value="initialConc">
                        Initial Concentration (Ci)
                      </option>
                      <option value="finalConc">
                        Final Concentration (Cf)
                      </option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="analytics-corr-y">Variable Y</Label>
                    <Select
                      id="analytics-corr-y"
                      value={corrQuantityY}
                      onChange={(e) =>
                        setCorrQuantityY(
                          e.target.value as 'uptake' | 'deltaPh' | 'finalConc'
                        )
                      }
                    >
                      <option value="uptake">
                        Recorded Metal Uptake (Γ, µmol/m²)
                      </option>
                      <option value="deltaPh">Measured pH Shift (ΔpH)</option>
                      <option value="finalConc">
                        Final Concentration (Cf, ppm)
                      </option>
                    </Select>
                  </div>
                </div>

                {(() => {
                  const corr = pairedAndCorrelationSummary.correlation.data;
                  if (!corr) return null;
                  return (
                    <div className="p-3 border border-[#E5E7EB] bg-[#F8F9FA] space-y-2">
                      <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            Paired Sample Size (n)
                          </div>
                          <div className="text-sm font-semibold text-[#111827]">
                            n = {corr.sampleSize}{' '}
                            <span className="text-[10px] font-normal text-[#6B7280]">
                              ({corr.missingOrExcludedPairs} omitted)
                            </span>
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            Pearson Linear r
                          </div>
                          <div className="text-sm font-semibold text-[#0F52BA]">
                            {corr.pearsonR !== null
                              ? corr.pearsonR.toFixed(4)
                              : 'N/A (n<3 or const)'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#6B7280]">
                            Spearman Rank ρ
                          </div>
                          <div className="text-sm font-semibold text-[#1E3A8A]">
                            {corr.spearmanRho !== null
                              ? corr.spearmanRho.toFixed(4)
                              : 'N/A (n<3 or const)'}
                          </div>
                        </div>
                      </div>
                      {(corr.hasTiedRanksX || corr.hasTiedRanksY) && (
                        <p className="text-[11px] text-[#B45309]">
                          Tied values detected; Spearman ρ computed with
                          tie-corrected average ranks.
                        </p>
                      )}
                      <p className="text-[11px] text-[#4B5563]">
                        {corr.interpretationNotice}
                      </p>
                    </div>
                  );
                })()}
              </CardBody>
            </Card>
          </div>
          )}

          {/* Saved Comparison Configurations List (§7.4) — render only when presets exist */}
          {(researchComparisonConfigs ?? []).length > 0 && (
          <Card>
            <CardHeader
              title="Saved Cross-Experiment Comparison Configurations"
              subtitle="Reload saved comparison presets or verify staleness against current source records"
            />
            <CardBody>
              <div className="space-y-2">
                {(researchComparisonConfigs ?? []).map((cfg) => {
                    const staleness = evaluateResearchAnalysisStaleness(
                      workspace,
                      cfg
                    );
                    return (
                      <div
                        key={cfg.id}
                        className="p-3 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#111827]">
                              {cfg.name}
                            </span>
                            <Badge variant="info">
                              {getComparisonQuantityMeta(cfg.quantityKey).label}
                            </Badge>
                            {staleness.status === 'saved_current' && (
                              <Badge variant="valid">
                                {STALENESS_LABELS.saved_current}
                              </Badge>
                            )}
                            {staleness.status === 'requires_regeneration' && (
                              <Badge variant="warning">
                                {STALENESS_LABELS.requires_regeneration}
                              </Badge>
                            )}
                            {staleness.status === 'source_unavailable' && (
                              <Badge variant="error">
                                {STALENESS_LABELS.source_unavailable}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4B5563] mt-0.5">
                            {cfg.description} · Error bars:{' '}
                            {ERROR_BAR_MODE_LABELS[cfg.errorBarMode] ??
                              cfg.errorBarMode}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {staleness.reason}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setScope(structuredClone(cfg.scope));
                              setComparisonQuantity(cfg.quantityKey);
                              setExcludeFlaggedInComparison(
                                cfg.excludeFlaggedMeasurements
                              );
                              setComparisonErrorBarMode(cfg.errorBarMode);
                            }}
                          >
                            <RefreshCw className="w-3 h-3 mr-1" />
                            Load Preset
                          </Button>
                          <button
                            type="button"
                            onClick={() =>
                              deleteResearchComparisonConfig(cfg.id)
                            }
                            className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                            title="Delete saved comparison configuration"
                            aria-label={`Delete saved comparison configuration ${cfg.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </CardBody>
          </Card>
          )}
        </div>
      )}

      {/* =====================================================================
       * VIEW 3: MEASUREMENT UNCERTAINTY & PROPAGATION (§8)
       * ===================================================================== */}
      {scopeSummary.counts.experimentCount > 0 && activeTab === 'uncertainty' && (
        <div className="space-y-6">
          <NoticeBanner
            variant="info"
            title="Scientific Uncertainty Representation Boundary"
          >
            Sample Standard Deviation (SD), Standard Error of the Mean (SEM),
            combined standard uncertainty (u_c, 1σ), expanded uncertainty (U =
            k·u_c), and manufacturer datasheet tolerances represent distinct
            statistical and metrological quantities. SEA Workbench preserves
            each recorded uncertainty type explicitly and never treats them as
            interchangeable or fabricates instrument uncertainty budgets.
          </NoticeBanner>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Record Externally Supplied Measurement Uncertainty Form */}
            <div className="lg:col-span-5 min-w-0">
              <Card>
                <CardHeader
                  title="Record Externally Supplied Measurement Uncertainty"
                  subtitle="Attach traceable uncertainty metadata to any measurement or material property"
                />
                <CardBody>
                  <form
                    onSubmit={handleAddUncertaintyRecordSubmit}
                    className="space-y-3 text-xs"
                  >
                    <div className="min-w-0">
                      <Label htmlFor="unc-target-exp">Target Experiment</Label>
                      <Select
                        id="unc-target-exp"
                        value={targetExpForUnc?.uuid || ''}
                        onChange={(e) => {
                          setTargetExpUuidForUnc(e.target.value);
                          setUncMeasurementId('');
                        }}
                      >
                        {experiments.map((exp) => (
                          <option key={exp.uuid} value={exp.uuid}>
                            {exp.experimentId} — {exp.title}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div className="min-w-0">
                        <Label htmlFor="unc-target-kind">
                          Target Record Domain
                        </Label>
                        <Select
                          id="unc-target-kind"
                          value={uncTargetKind}
                          onChange={(e) =>
                            setUncTargetKind(
                              e.target.value as UncertaintyRecordTargetKind
                            )
                          }
                        >
                          <option value="survey_measurement">
                            Survey Measurement
                          </option>
                          <option value="analytical_measurement">
                            Analytical Sample Measurement
                          </option>
                          <option value="batch_parameter">
                            Batch Synthesis Parameter
                          </option>
                          <option value="material_property">
                            Support / Precursor Property
                          </option>
                          <option value="general_quantity">
                            General Recorded Quantity
                          </option>
                        </Select>
                      </div>

                      <div className="min-w-0">
                        <Label htmlFor="unc-existing-meas">
                          Select Existing Measurement (Optional)
                        </Label>
                        <Select
                          id="unc-existing-meas"
                          value={uncMeasurementId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setUncMeasurementId(id);
                            const found =
                              availableMeasurementsForTargetExp.find(
                                (item) => item.id === id
                              );
                            if (found) {
                              setUncTargetKind(found.kind);
                              setUncMeasurementLabel(found.label);
                              setUncQuantityName(found.quantityName);
                              if (found.value !== null) {
                                setUncValue(String(found.value));
                              }
                              setUncUnit(found.unit);
                              setUncAmountUnit(found.unit);
                            }
                          }}
                        >
                          <option value="">— Manual / Custom ID —</option>
                          {availableMeasurementsForTargetExp.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div className="min-w-0">
                        <Label htmlFor="unc-meas-label">
                          Measurement / Sample Label
                        </Label>
                        <Input
                          id="unc-meas-label"
                          value={uncMeasurementLabel}
                          onChange={(e) =>
                            setUncMeasurementLabel(e.target.value)
                          }
                          placeholder="e.g. UPT-05 (pH 10.5 R1)"
                          required
                        />
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="unc-qty-name">Quantity Name</Label>
                        <Input
                          id="unc-qty-name"
                          value={uncQuantityName}
                          onChange={(e) => setUncQuantityName(e.target.value)}
                          placeholder="e.g. Recorded Metal Uptake (Γ)"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                      <div className="min-w-0">
                        <Label htmlFor="unc-value">Recorded Value</Label>
                        <Input
                          id="unc-value"
                          type="number"
                          step="any"
                          value={uncValue}
                          onChange={(e) => setUncValue(e.target.value)}
                        />
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="unc-unit">Value Unit</Label>
                        <Input
                          id="unc-unit"
                          value={uncUnit}
                          onChange={(e) => setUncUnit(e.target.value)}
                        />
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="unc-amount">Uncertainty (±)</Label>
                        <Input
                          id="unc-amount"
                          type="number"
                          step="any"
                          min="0"
                          value={uncAmount}
                          onChange={(e) => setUncAmount(e.target.value)}
                          required
                        />
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="unc-amount-unit">Unc. Unit</Label>
                        <Input
                          id="unc-amount-unit"
                          value={uncAmountUnit}
                          onChange={(e) => setUncAmountUnit(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                      <div className="sm:col-span-2 min-w-0">
                        <Label htmlFor="unc-type">
                          Explicit Uncertainty Type (Required)
                        </Label>
                        <Select
                          id="unc-type"
                          value={uncType}
                          onChange={(e) =>
                            setUncType(e.target.value as UncertaintyType)
                          }
                        >
                          {UNCERTAINTY_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="unc-coverage-k">Coverage Factor k</Label>
                        <Input
                          id="unc-coverage-k"
                          type="number"
                          step="any"
                          min="0"
                          value={uncCoverageK}
                          onChange={(e) => setUncCoverageK(e.target.value)}
                          placeholder="e.g. 1 or 2"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                      <div className="min-w-0">
                        <Label htmlFor="unc-source">Uncertainty Source</Label>
                        <Input
                          id="unc-source"
                          value={uncSource}
                          onChange={(e) => setUncSource(e.target.value)}
                          placeholder="e.g. Balance COA + ICP replicate SD"
                        />
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor="unc-conditions">
                          Conditions / Reference ID
                        </Label>
                        <Input
                          id="unc-conditions"
                          value={uncConditions}
                          onChange={(e) => setUncConditions(e.target.value)}
                          placeholder="e.g. 22 °C, 1000 m²/L"
                        />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <Label htmlFor="unc-notes">Method / Reviewer Notes</Label>
                      <Input
                        id="unc-notes"
                        value={uncNotes}
                        onChange={(e) => setUncNotes(e.target.value)}
                        placeholder="Record explicit basis and assumptions..."
                      />
                    </div>

                    <Button type="submit" variant="primary" className="w-full">
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Record Measurement Uncertainty
                    </Button>
                  </form>
                </CardBody>
              </Card>
            </div>

            {/* General Mathematical Uncertainty Propagation Calculator (§8.3) */}
            <div className="lg:col-span-7 min-w-0">
              <Card>
                <CardHeader
                  title="General Mathematical Uncertainty Propagation Calculator"
                  subtitle="First-order Taylor propagation for linear combinations y = Σ(c_i·x_i) and multiplicative power-law quantities y = k·Π(x_i^p_i)"
                />
                <CardBody className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div className="sm:col-span-2 min-w-0">
                      <Label htmlFor="prop-form">
                        Propagation Mathematical Form
                      </Label>
                      <Select
                        id="prop-form"
                        value={propFormulaMode}
                        onChange={(e) =>
                          setPropFormulaMode(
                            e.target.value as 'linear' | 'multiplicative'
                          )
                        }
                      >
                        <option value="linear">
                          Linear Combination: y = Σ (c_i · x_i)
                        </option>
                        <option value="multiplicative">
                          Multiplicative Power-Law: y = factor · Π (x_i ^ p_i)
                        </option>
                      </Select>
                    </div>

                    {propFormulaMode === 'multiplicative' ? (
                      <div className="min-w-0">
                        <Label htmlFor="prop-prefactor">Prefactor (k)</Label>
                        <Input
                          id="prop-prefactor"
                          type="number"
                          step="any"
                          value={propMultiplicativeFactor}
                          onChange={(e) =>
                            setPropMultiplicativeFactor(e.target.value)
                          }
                        />
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <Label htmlFor="prop-unit">Output Unit</Label>
                        <Input
                          id="prop-unit"
                          value={propUnit}
                          onChange={(e) => setPropUnit(e.target.value)}
                        />
                      </div>
                    )}

                    <div className="min-w-0">
                      <Label htmlFor="prop-coverage-k">
                        Coverage Factor k (U = k·u<sub>c</sub>)
                      </Label>
                      <Input
                        id="prop-coverage-k"
                        type="number"
                        step="any"
                        min="0"
                        value={propCoverageK}
                        onChange={(e) => setPropCoverageK(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Terms Editor */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111827]">
                        Input Quantity Terms (x<sub>i</sub>, u(x<sub>i</sub>),
                        and{' '}
                        {propFormulaMode === 'linear' ? (
                          <>
                            Linear Coefficient c<sub>i</sub>
                          </>
                        ) : (
                          <>
                            Exponent p<sub>i</sub>
                          </>
                        )}
                        )
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setPropTerms((prev) => [
                            ...prev,
                            {
                              id: `term-${Date.now()}`,
                              label: `Quantity x_${prev.length + 1}`,
                              symbol: `x_${prev.length + 1}`,
                              value: 10.0,
                              unit: propUnit,
                              standardUncertainty: 0.2,
                              uncertaintyType: 'standard_uncertainty',
                              coefficientOrExponent: 1.0,
                              sourceNote: '',
                            },
                          ])
                        }
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Add Term
                      </Button>
                    </div>

                    <div
                      tabIndex={0}
                      role="region"
                      aria-label="Uncertainty propagation input terms"
                      className="overflow-x-auto border border-[#E5E7EB] rounded-[6px]"
                    >
                      <table className="w-full min-w-[600px] text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-mono text-[#4B5563]">
                            <th
                              scope="col"
                              className="py-1.5 px-2 font-medium min-w-[150px]"
                            >
                              Label
                            </th>
                            <th
                              scope="col"
                              className="py-1.5 px-2 font-medium min-w-[96px]"
                            >
                              Value (x<sub>i</sub>)
                            </th>
                            <th
                              scope="col"
                              className="py-1.5 px-2 font-medium min-w-[96px]"
                            >
                              Std. Unc u(x<sub>i</sub>)
                            </th>
                            <th
                              scope="col"
                              className="py-1.5 px-2 font-medium min-w-[84px]"
                            >
                              {propFormulaMode === 'linear' ? (
                                <>
                                  Coeff c<sub>i</sub>
                                </>
                              ) : (
                                <>
                                  Exp p<sub>i</sub>
                                </>
                              )}
                            </th>
                            <th
                              scope="col"
                              className="py-1.5 px-2 font-medium min-w-[140px]"
                            >
                              Type
                            </th>
                            <th
                              scope="col"
                              className="py-1.5 px-2 font-medium w-9"
                            >
                              <span className="sr-only">Delete term</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {propTerms.map((term, idx) => (
                            <tr key={term.id}>
                              <td className="py-1.5 px-2 min-w-[150px]">
                                <Input
                                  aria-label={`Term ${idx + 1} label`}
                                  value={term.label}
                                  onChange={(e) =>
                                    setPropTerms((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? { ...t, label: e.target.value }
                                          : t
                                      )
                                    )
                                  }
                                />
                              </td>
                              <td className="py-1.5 px-2 min-w-[96px]">
                                <Input
                                  aria-label={`Term ${idx + 1} value`}
                                  type="number"
                                  step="any"
                                  value={term.value}
                                  onChange={(e) =>
                                    setPropTerms((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? {
                                              ...t,
                                              value: Number(e.target.value),
                                            }
                                          : t
                                      )
                                    )
                                  }
                                />
                              </td>
                              <td className="py-1.5 px-2 min-w-[96px]">
                                <Input
                                  aria-label={`Term ${idx + 1} standard uncertainty`}
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={term.standardUncertainty}
                                  onChange={(e) =>
                                    setPropTerms((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? {
                                              ...t,
                                              standardUncertainty: Number(
                                                e.target.value
                                              ),
                                            }
                                          : t
                                      )
                                    )
                                  }
                                />
                              </td>
                              <td className="py-1.5 px-2 min-w-[84px]">
                                <Input
                                  aria-label={`Term ${idx + 1} ${propFormulaMode === 'linear' ? 'coefficient' : 'exponent'}`}
                                  type="number"
                                  step="any"
                                  value={term.coefficientOrExponent}
                                  onChange={(e) =>
                                    setPropTerms((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? {
                                              ...t,
                                              coefficientOrExponent: Number(
                                                e.target.value
                                              ),
                                            }
                                          : t
                                      )
                                    )
                                  }
                                />
                              </td>
                              <td className="py-1.5 px-2 min-w-[140px]">
                                <Select
                                  aria-label={`Term ${idx + 1} uncertainty type`}
                                  value={term.uncertaintyType}
                                  onChange={(e) =>
                                    setPropTerms((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? {
                                              ...t,
                                              uncertaintyType: e.target
                                                .value as UncertaintyType,
                                            }
                                          : t
                                      )
                                    )
                                  }
                                >
                                  {UNCERTAINTY_TYPES.map((ut) => (
                                    <option key={ut.value} value={ut.value}>
                                      {UNCERTAINTY_TYPE_SHORT_LABELS[ut.value]}
                                    </option>
                                  ))}
                                </Select>
                              </td>
                              <td className="py-1.5 px-2 text-right w-9">
                                {propTerms.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPropTerms((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                    aria-label={`Remove term ${idx + 1}`}
                                    className="text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Optional Pairwise Correlation Input */}
                  {propTerms.length >= 2 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px]">
                      <label
                        htmlFor="prop-corr-r12"
                        className="text-[11px] text-[#4B5563]"
                      >
                        Optional Pairwise Correlation r<sub>12</sub> between
                        Term 1 and Term 2 (-1 to +1; 0 = independent errors):
                      </label>
                      <Input
                        id="prop-corr-r12"
                        type="number"
                        step="0.05"
                        min="-1"
                        max="1"
                        value={propCorrelationR12}
                        onChange={(e) => setPropCorrelationR12(e.target.value)}
                        className="w-24"
                      />
                    </div>
                  )}

                  {/* Propagation Output Summary */}
                  {propagationResult.data ? (
                    <div className="p-3.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-[6px] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#1E3A8A] flex items-center gap-1.5">
                          <Calculator className="w-4 h-4 shrink-0" />
                          Propagated Result (
                          {propagationResult.data.formulaDescription})
                        </span>
                        <Badge variant="info">First-Order Taylor</Badge>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                        <div className="bg-white p-2 border border-[#DBEAFE] rounded-[4px]">
                          <div className="text-[10px] text-[#6B7280]">
                            Combined Value (y)
                          </div>
                          <div className="text-sm font-semibold text-[#111827]">
                            {propagationResult.data.combinedValue?.toFixed(4)}{' '}
                            {propagationResult.data.unit}
                          </div>
                        </div>
                        <div className="bg-white p-2 border border-[#DBEAFE] rounded-[4px]">
                          <div className="text-[10px] text-[#6B7280]">
                            Combined Std. Unc (u<sub>c</sub>)
                          </div>
                          <div className="text-sm font-semibold text-[#0F52BA]">
                            ±
                            {propagationResult.data.combinedStandardUncertainty?.toFixed(
                              4
                            )}{' '}
                            {propagationResult.data.unit}
                          </div>
                        </div>
                        <div className="bg-white p-2 border border-[#DBEAFE] rounded-[4px]">
                          <div className="text-[10px] text-[#6B7280]">
                            Relative Std. Unc (u<sub>c</sub>/|y|)
                          </div>
                          <div className="text-sm font-semibold text-[#111827]">
                            {propagationResult.data
                              .relativeStandardUncertainty !== null
                              ? `${(propagationResult.data.relativeStandardUncertainty * 100).toFixed(2)}%`
                              : 'N/A'}
                          </div>
                        </div>
                        <div className="bg-white p-2 border border-[#DBEAFE] rounded-[4px]">
                          <div className="text-[10px] text-[#6B7280]">
                            Expanded Unc (U, k=
                            {propagationResult.data.coverageFactor ?? '—'})
                          </div>
                          <div className="text-sm font-semibold text-[#1E3A8A]">
                            {propagationResult.data.expandedUncertainty !== null
                              ? `±${propagationResult.data.expandedUncertainty.toFixed(4)}`
                              : 'Not applied'}
                          </div>
                        </div>
                      </div>

                      {/* Variance Contribution Breakdown */}
                      <div className="space-y-1 pt-1">
                        <div className="text-[11px] font-semibold text-[#1E3A8A]">
                          Term Variance Contributions ((∂y/∂x<sub>i</sub> · u(x
                          <sub>i</sub>))²):
                        </div>
                        {propagationResult.data.termContributions.map((tc) => (
                          <div
                            key={tc.termId}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
                          >
                            <span>
                              {tc.label} (∂y/∂x ={' '}
                              {tc.sensitivityCoefficient.toFixed(3)}, u ={' '}
                              {tc.standardUncertainty})
                            </span>
                            <span className="whitespace-nowrap">
                              {tc.varianceSharePct}% of uncorrelated u
                              <sub>c</sub>²
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="text-[11px] text-[#4B5563] border-t border-[#BFDBFE] pt-1.5 space-y-0.5">
                        <div>
                          <strong>Assumptions:</strong>{' '}
                          {propagationResult.data.correlationAssumptions}
                        </div>
                        {propagationResult.data.warnings.map((w) => (
                          <div key={w} className="text-[#B45309] font-medium">
                            Warning: {w}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <NoticeBanner
                      variant="warning"
                      title="Propagation Calculation Incomplete"
                    >
                      {(propagationResult.warnings || []).join(' ')}
                    </NoticeBanner>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>

          {/* Recorded Measurement Uncertainty Table */}
          <Card>
            <CardHeader
              title={`Recorded Measurement Uncertainty Registry (${scopedUncertaintyRecords.length} records in scope)`}
              subtitle="Each record preserves its explicit uncertainty type, coverage factor, source, and reference conditions"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    triggerTextDownload(
                      exportUncertaintyRecordsCsv(scopedUncertaintyRecords),
                      'sea-workbench-uncertainty-records.csv',
                      'text/csv;charset=utf-8'
                    )
                  }
                >
                  <Download className="w-3.5 h-3.5 mr-1" />
                  Export Uncertainty CSV
                </Button>
              }
            />
            <div
              tabIndex={0}
              role="region"
              aria-label="Recorded measurement uncertainty registry"
              className="overflow-x-auto"
            >
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[#4B5563] font-mono text-[11px]">
                    <th scope="col" className="py-2 px-3 font-medium">
                      Experiment
                    </th>
                    <th scope="col" className="py-2 px-3 font-medium">
                      Measurement / Target
                    </th>
                    <th scope="col" className="py-2 px-3 font-medium">
                      Quantity
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-3 font-medium text-right whitespace-nowrap"
                    >
                      Value ± Uncertainty
                    </th>
                    <th scope="col" className="py-2 px-3 font-medium">
                      Explicit Uncertainty Type
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-3 font-medium text-right"
                    >
                      k
                    </th>
                    <th scope="col" className="py-2 px-3 font-medium">
                      Source &amp; Conditions
                    </th>
                    <th scope="col" className="py-2 px-3 font-medium">
                      Provenance
                    </th>
                    <th
                      scope="col"
                      className="py-2 px-3 font-medium text-right"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {scopedUncertaintyRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-6 text-center text-[#6B7280]"
                      >
                        No uncertainty records in active scope. Add an
                        uncertainty record using the form above or enable
                        synthetic demonstration fixtures.
                      </td>
                    </tr>
                  ) : (
                    scopedUncertaintyRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#F8F9FA]">
                        <td className="py-2 px-3 font-mono font-semibold text-[#0F52BA] whitespace-nowrap">
                          {rec.experimentIdLabel}
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium text-[#111827]">
                            {rec.measurementLabel}
                          </div>
                          <div className="text-[11px] font-mono text-[#6B7280]">
                            {TARGET_KIND_LABELS[rec.targetKind] ??
                              rec.targetKind}{' '}
                            · ID: {rec.measurementId}
                          </div>
                        </td>
                        <td className="py-2 px-3">{rec.quantityName}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          {rec.value !== null ? rec.value : '—'} ±{' '}
                          {rec.uncertaintyValue !== null
                            ? rec.uncertaintyValue
                            : '—'}{' '}
                          {rec.uncertaintyUnit || rec.unit}
                        </td>
                        <td className="py-2 px-3">
                          <Badge variant="info">
                            {formatUncertaintyTypeLabel(rec.uncertaintyType)}
                          </Badge>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {rec.coverageFactor ?? '—'}
                        </td>
                        <td className="py-2 px-3 text-[11px]">
                          <div className="text-[#111827]">{rec.source}</div>
                          {rec.conditions && (
                            <div className="text-[#6B7280]">
                              Cond: {rec.conditions}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          {rec.provenance === 'synthetic_demo' ? (
                            <Badge variant="demo">Synthetic Demo</Badge>
                          ) : (
                            <Badge variant="neutral">
                              {formatProvenanceLabel(rec.provenance)}
                            </Badge>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              deleteUncertaintyRecord(
                                rec.experimentUuid,
                                rec.id
                              )
                            }
                            className="p-1 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                            title="Delete uncertainty record"
                            aria-label={`Delete uncertainty record ${rec.measurementLabel}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* =====================================================================
       * VIEW 4: RESEARCH COMPARISON MATRIX (§10)
       * ===================================================================== */}
      {scopeSummary.counts.experimentCount > 0 && activeTab === 'matrix' && (
        <div className="space-y-6">
          {/* Matrix Controls Bar */}
          <Card>
            <CardBody className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-full sm:w-48">
                    <Label htmlFor="matrix-granularity">Row Granularity</Label>
                    <Select
                      id="matrix-granularity"
                      value={matrixGranularity}
                      onChange={(e) =>
                        setMatrixGranularity(
                          e.target.value as ResearchMatrixGranularity
                        )
                      }
                    >
                      <option value="survey_dataset">
                        Survey Datasets (1 row/dataset)
                      </option>
                      <option value="analytical_session">
                        Analytical Sessions (1 row/session)
                      </option>
                      <option value="experiment">
                        Experiments (1 row/experiment)
                      </option>
                    </Select>
                  </div>

                  <div className="w-full sm:w-64">
                    <Label htmlFor="matrix-quantity">
                      Statistical Summary Quantity
                    </Label>
                    <Select
                      id="matrix-quantity"
                      value={matrixQuantity}
                      onChange={(e) =>
                        setMatrixQuantity(
                          e.target.value as ComparisonQuantityKey
                        )
                      }
                    >
                      {QUANTITY_OPTIONS.map((q) => (
                        <option key={q.key} value={q.key}>
                          {q.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="w-full sm:w-56">
                    <Label htmlFor="matrix-search">Search Matrix Rows</Label>
                    <Input
                      id="matrix-search"
                      value={matrixSearch}
                      onChange={(e) => setMatrixSearch(e.target.value)}
                      placeholder="Filter by ID, material, project..."
                    />
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowColumnSelector((v) => !v)}
                  >
                    <Layers className="w-3.5 h-3.5 mr-1" />
                    Columns ({matrixColumns.length})
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label="Matrix configuration preset name"
                    value={matrixPresetName}
                    onChange={(e) => setMatrixPresetName(e.target.value)}
                    placeholder="Matrix config name..."
                    className="w-44"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleSaveMatrixPreset}
                  >
                    <Bookmark className="w-3.5 h-3.5 mr-1" />
                    Save Matrix Config
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      triggerTextDownload(
                        exportResearchMatrixCsv(matrixRows, matrixColumns),
                        `sea-workbench-research-matrix-${matrixGranularity}.csv`,
                        'text/csv;charset=utf-8'
                      )
                    }
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
                    Export CSV
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      triggerTextDownload(
                        exportResearchMatrixJson(matrixRows, matrixColumns, {
                          granularity: matrixGranularity,
                          quantityKey: matrixQuantity,
                        }),
                        `sea-workbench-research-matrix-${matrixGranularity}.json`,
                        'application/json;charset=utf-8'
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5 mr-1" />
                    Export JSON
                  </Button>
                </div>
              </div>

              {/* Column Selection & Reordering Drawer */}
              {showColumnSelector && (
                <div className="pt-3 border-t border-[#E5E7EB] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#111827]">
                      Customize Visible Matrix Columns &amp; Order
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setMatrixColumns([...DEFAULT_RESEARCH_MATRIX_COLUMNS])
                      }
                    >
                      Reset Default Columns
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      Object.keys(
                        RESEARCH_MATRIX_COLUMN_LABELS
                      ) as ResearchMatrixColumnId[]
                    ).map((colId) => {
                      const activeIdx = matrixColumns.indexOf(colId);
                      const isSelected = activeIdx !== -1;
                      return (
                        <div
                          key={colId}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] border rounded-[5px] ${
                            isSelected
                              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                              : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#6B7280]'
                          }`}
                        >
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleMatrixColumn(colId)}
                              className="accent-[#0F52BA]"
                            />
                            <span>{RESEARCH_MATRIX_COLUMN_LABELS[colId]}</span>
                          </label>
                          {isSelected && (
                            <span className="inline-flex items-center gap-0.5 ml-1">
                              <button
                                type="button"
                                onClick={() => moveMatrixColumn(colId, -1)}
                                className="px-1 hover:bg-white cursor-pointer"
                                title="Move column left"
                                aria-label={`Move ${RESEARCH_MATRIX_COLUMN_LABELS[colId]} column left`}
                              >
                                ←
                              </button>
                              <button
                                type="button"
                                onClick={() => moveMatrixColumn(colId, 1)}
                                className="px-1 hover:bg-white cursor-pointer"
                                title="Move column right"
                                aria-label={`Move ${RESEARCH_MATRIX_COLUMN_LABELS[colId]} column right`}
                              >
                                →
                              </button>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Sticky-Header Horizontal-Scroll Comparison Matrix Table */}
          <Card>
            <CardHeader
              title={`Research Comparison Matrix (${matrixRows.length} rows)`}
              subtitle="Click any column header to sort; click any Record ID to open the source record"
            />
            {matrixRows.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-[#6B7280]">
                No matrix rows match the current scope and search filter.
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Research comparison matrix table"
                className="overflow-x-auto max-h-[540px]"
              >
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#F3F4F6] border-b border-[#E5E7EB]">
                    <tr>
                      {matrixColumns.map((colId) => {
                        const isSorted = matrixSortCol === colId;
                        const isStickyId = colId === 'recordId';
                        return (
                          <th
                            key={colId}
                            scope="col"
                            onClick={() => {
                              if (isSorted) {
                                setMatrixSortDir((d) =>
                                  d === 'asc' ? 'desc' : 'asc'
                                );
                              } else {
                                setMatrixSortCol(colId);
                                setMatrixSortDir('asc');
                              }
                            }}
                            className={`py-2.5 px-3 font-mono text-[11px] font-medium text-[#4B5563] whitespace-nowrap cursor-pointer hover:text-[#111827] select-none ${
                              isStickyId
                                ? 'sticky left-0 z-20 bg-[#F3F4F6] border-r border-[#E5E7EB]'
                                : ''
                            }`}
                          >
                            <span className="inline-flex items-center gap-1">
                              {RESEARCH_MATRIX_COLUMN_LABELS[colId]}
                              {isSorted && (
                                <span className="text-[#0F52BA]">
                                  {matrixSortDir === 'asc' ? '▲' : '▼'}
                                </span>
                              )}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {matrixRows.map((row) => (
                      <tr key={row.rowId} className="hover:bg-[#F8F9FA]">
                        {matrixColumns.map((colId) => {
                          const cellVal = formatMatrixCellValue(row, colId);
                          const isNumeric = typeof cellVal === 'number';
                          if (colId === 'recordId') {
                            return (
                              <td
                                key={colId}
                                className="py-2 px-3 font-mono font-semibold whitespace-nowrap sticky left-0 z-10 bg-white border-r border-[#E5E7EB]"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigateToContext({
                                      module:
                                        row.recordKind === 'Survey Dataset'
                                          ? 'uptake-survey'
                                          : row.recordKind ===
                                              'Analytical Session'
                                            ? 'analytical'
                                            : 'overview',
                                      experimentUuid: row.experimentUuid,
                                      surveyDatasetId:
                                        row.datasetId ?? undefined,
                                      analyticalSessionId:
                                        row.sessionId ?? undefined,
                                    })
                                  }
                                  className="text-[#0F52BA] hover:underline cursor-pointer"
                                >
                                  {cellVal}
                                </button>
                              </td>
                            );
                          }
                          if (colId === 'provenance') {
                            return (
                              <td
                                key={colId}
                                className="py-2 px-3 whitespace-nowrap"
                              >
                                {row.isSynthetic ? (
                                  <Badge variant="demo">Synthetic Demo</Badge>
                                ) : (
                                  <Badge variant="neutral">
                                    {formatProvenanceLabel(row.provenance)}
                                  </Badge>
                                )}
                              </td>
                            );
                          }
                          return (
                            <td
                              key={colId}
                              className={`py-2 px-3 whitespace-nowrap ${
                                isNumeric
                                  ? 'font-mono tabular-nums text-right'
                                  : ''
                              }`}
                            >
                              {cellVal !== null && cellVal !== ''
                                ? cellVal
                                : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Saved Matrix Configurations */}
          <Card>
            <CardHeader
              title="Saved Research Matrix Configurations"
              subtitle="Reload saved column layouts, sorting, and scope settings"
            />
            <CardBody>
              {(researchMatrixConfigs ?? []).length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  No matrix configurations saved yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {(researchMatrixConfigs ?? []).map((cfg) => {
                    const staleness = evaluateResearchAnalysisStaleness(
                      workspace,
                      cfg
                    );
                    return (
                      <div
                        key={cfg.id}
                        className="p-3 border border-[#E5E7EB] rounded-[6px] bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#111827]">
                              {cfg.name}
                            </span>
                            <Badge variant="neutral">
                              {MATRIX_GRANULARITY_LABELS[cfg.granularity] ??
                                cfg.granularity}
                            </Badge>
                            <Badge variant="info">
                              {getComparisonQuantityMeta(cfg.quantityKey).label}
                            </Badge>
                            {staleness.status === 'saved_current' && (
                              <Badge variant="valid">
                                {STALENESS_LABELS.saved_current}
                              </Badge>
                            )}
                            {staleness.status === 'requires_regeneration' && (
                              <Badge variant="warning">
                                {STALENESS_LABELS.requires_regeneration}
                              </Badge>
                            )}
                            {staleness.status === 'source_unavailable' && (
                              <Badge variant="error">
                                {STALENESS_LABELS.source_unavailable}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4B5563] mt-0.5">
                            {cfg.description} · {cfg.columns.length} columns
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setMatrixGranularity(cfg.granularity);
                              setMatrixQuantity(cfg.quantityKey);
                              setMatrixColumns([...cfg.columns]);
                              setMatrixSortCol(cfg.sortColumn);
                              setMatrixSortDir(cfg.sortDirection);
                              setMatrixSearch(cfg.searchQuery);
                              setScope(structuredClone(cfg.scope));
                            }}
                          >
                            <RefreshCw className="w-3 h-3 mr-1" />
                            Load Matrix
                          </Button>
                          <button
                            type="button"
                            onClick={() => deleteResearchMatrixConfig(cfg.id)}
                            className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                            title="Delete matrix configuration"
                            aria-label={`Delete matrix configuration ${cfg.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
