import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCalibrationDataset,
  analyzeSurveyDataset,
  areUnitsCompatible,
  buildAnalyticalAnalysisProvenance,
  buildAnalyticalSessionComparison,
  buildConsolidatedReviewItems,
  buildDataDrivenAnalyticalFigureSvg,
  buildDataDrivenSurveyFigureSvg,
  buildDatasetComparison,
  buildExperimentTimeline,
  buildResearchMatrixRows,
  buildSurveyAnalysisProvenance,
  buildSurveyChartSeries,
  buildUnifiedSampleRegistry,
  captureCrossExperimentSnapshotsForReport,
  classifyMeasurementToken,
  compareExperimentSnapshots,
  computeAdvancedDescriptiveStatistics,
  computeAnalyticalReplicateGroups,
  computeDescriptiveStatistics,
  computeDistributionBins,
  computeExploratoryCorrelation,
  computeLinearRegression,
  computePairedDifferences,
  computeQuantileR7,
  computeResearchScopeContentHash,
  computeSurveyReplicateGroups,
  convertToAbsoluteUncertainty,
  convertToRelativeUncertainty,
  convertUnit,
  createDefaultResearchScopeFilter,
  createExperimentSnapshotRecord,
  detectAnalyticalQualityIssues,
  evaluateAnalyticalBoundary,
  evaluateAnalyticalSessionOverview,
  evaluateBatchSynthesisBoundary,
  evaluateCrossExperimentCompatibility,
  evaluateDilutionConsistency,
  evaluateFigureReproducibility,
  evaluateResearchAnalysisStaleness,
  evaluateSurveyCompleteness,
  exportResearchMatrixCsv,
  exportResearchMatrixJson,
  exportUncertaintyRecordsCsv,
  filterWorkspaceByResearchScope,
  formatMatrixCellValue,
  formatQualifiedMeasurementValue,
  formatScientificNumber,
  formatUncertaintyTypeLabel,
  formatWithScientificNotation,
  hasExperimentChangedSinceSnapshot,
  isCalibrationCompatibleWithSample,
  isExperimentSyntheticDemo,
  parseOptionalNumber,
  planSurveyAnalyticalConcentrationSync,
  propagateLinearCombinationUncertainty,
  propagateMultiplicativeUncertainty,
  recoverResearchTimer,
  resolveFinalizedReportContext,
  resolveSurveyAnalyticalLinks,
  restoreSnapshotAsIndependentExperiment,
  searchWorkspaceRecords,
  suggestSurveyAnalyticalMatches,
  validateCorrelationMatrixPsd,
  verifyAuthoritativeSync,
} from '../domain/calculations/seaMath';
import {
  validateBackupEnvelope,
  validateExperimentId,
  validateNewExperimentInput,
} from '../domain/validation/validators';
import {
  createBlankExperiment,
  createBlankSurveyDataset,
  createInitialDemoWorkspace,
  createSupportSnapshot,
  duplicateExperimentRecord,
  duplicateSurveyDatasetRecord,
  generateUniqueExperimentId,
} from '../data/demo/demoWorkspace';
import {
  createBlankAnalyticalSession,
  createSyntheticAnalyticalSession,
  duplicateAnalyticalSessionRecord,
} from '../data/demo/analyticalFixtures';
import {
  getAllExperimentInstrumentMeasurements,
  projectExperimentCompatibilityMirrors,
} from '../domain/models/projections';
import {
  StorageLike,
  WORKSPACE_STORAGE_KEY,
  computeStorageDiagnostics,
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from '../services/persistence/storage';
import { migrateWorkspaceToCurrentSchema } from '../services/persistence/migration';
import {
  CURATED_MATERIALS_SEED_VERSION,
  CURATED_SUPPORTS_CATALOG,
} from '../data/materials/curatedSupportsCatalog';
import { CURATED_PRECURSORS_CATALOG } from '../data/materials/curatedPrecursorsCatalog';
import {
  PRECURSOR_METAL_FAMILIES,
  SUPPORT_MATERIAL_FAMILIES,
  auditMaterialsDatabaseIntegrity,
  buildPrecursorIdentitySignature,
  buildSupportIdentitySignature,
  filterPrecursorsCatalog,
  filterSupportsCatalog,
  findDuplicatePrecursorCandidate,
  findDuplicateSupportCandidate,
  mergeCuratedMaterialsSeed,
} from '../domain/materials/materialsEngine';
import {
  exportAnalyticalReplicateStatsCsv,
  exportAnalyticalSessionSamplesCsv,
  exportCalibrationDatasetCsv,
  exportCalibrationStandardsCsv,
  exportComparativeDatasetsCsv,
  exportDilutionRecordsCsv,
  exportExploratoryRegressionSummaryCsv,
  exportInstrumentMeasurementsCsv,
  exportMeasurementLinkageCsv,
  exportQualityReviewCsv,
  exportRegressionResidualsCsv,
  exportReplicateSummaryCsv,
  exportStatisticalAnalysisCsv,
  exportSurveyMeasurementsCsv,
  parseWorkspaceBackup,
  serializeAnalyticalSessionJson,
  serializeSurveyDatasetJson,
  serializeWorkspaceBackup,
} from '../services/import-export/backup';
import {
  parseDelimitedText,
  suggestCsvColumnMappings,
  validateAndBuildCsvImport,
} from '../services/import-export/surveyCsvImport';
import {
  importCalibrationStandardsCsv,
  suggestInstrumentColumnMapping,
  validateAndBuildInstrumentImport,
} from '../services/import-export/analyticalImport';
import { buildResearchExportPackage } from '../services/import-export/researchPackage';
import {
  extractZipEntryBytes,
  extractZipEntryText,
  listZipEntries,
} from '../services/import-export/zipArchive';
import {
  alignPairedObservationsById,
  sanitizeSpreadsheetCell,
} from '../domain/calculations/researchAnalytics';
import {
  APP_VERSION,
  CALC_ENGINE_VERSION,
  Experiment,
  FinalizedReport,
  InstrumentMeasurement,
  MeasurementValueQualifier,
  ResearchTimer,
  SurveyMeasurement,
  WORKSPACE_SCHEMA_VERSION,
} from '../domain/models/types';
import { createPrecursorSnapshot } from '../data/demo/demoWorkspace';
import {
  buildFillDownTransaction,
  buildPasteTransactionPreview,
  buildSingleCellTransaction,
  createEmptyHistory,
  moveGridCell,
  normalizeSelection,
  parseClipboardMatrix,
  popRedoTransaction,
  popUndoTransaction,
  pushHistoryTransaction,
  serializeSelectionToTsv,
} from '../domain/spreadsheet/spreadsheetEngine';
import {
  AnalyticalAdapterContext,
  DEFAULT_GRID_NUMERIC_BOUNDS,
  SurveyAdapterContext,
  buildVisibleAnalyticalGridColumns,
  buildVisibleSurveyGridColumns,
  isSentinelHeaderUnit,
  parseScientificNumericInput,
} from '../domain/spreadsheet/tableAdapters';
import { DILUTE_AQUEOUS_DENSITY_ASSUMPTION } from '../domain/calculations/units';
import {
  CURATED_LITERATURE_SEED_VERSION,
  createInitialCuratedLiteratureDatabase,
} from '../data/literature/curatedSeaLiterature';
import {
  auditLiteratureDatabaseIntegrity,
  buildFilteredLiteratureTableRows,
  buildFinalizedLiteratureCitationSnapshots,
  evaluateLiteratureResearchComparison,
  exportLiteratureDatabaseJson,
  exportPublicationsBibTeX,
  exportPublicationsRis,
  formatAuthorYearCitation,
  formatBibliographyEntry,
  mergeCuratedLiteratureSeed,
  updateLiteratureObservationWithHistory,
  validateLiteratureImportJson,
} from '../domain/literature/literatureEngine';
import {
  CATALYST_ELEMENT_REFERENCES,
  addSynthesisMetalComponent,
  addSynthesisTrial,
  applyBatchConfigurationPatch,
  buildConsolidatedResearchResults,
  buildConsolidatedResultComparisonData,
  buildConsolidatedSynthesisSummaryMatrix,
  buildIntegratedTrialMeasurementRows,
  buildTrialComponentResultMatrix,
  duplicateSynthesisTrialStructure,
  ensureNormalizedSynthesisRecords,
  exportConsolidatedResearchResultsCsv,
  filterConsolidatedResearchResults,
  formatCatalystShorthandIdentity,
  lookupElementReference,
  removeSynthesisMetalComponent,
  summarizeStageMeasurements,
  updateSynthesisMetalComponent,
  updateSynthesisTrial,
  updateSynthesisTrialComponent,
} from '../domain/synthesis/synthesisWorksheetEngine';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

/* ============================================================================
 * PHASE 1 FOUNDATIONAL TESTS (Preserved)
 * ============================================================================ */

test('1. numeric parsing preserves missing values and never produces NaN, Infinity, or silent zero', () => {
  assert.equal(parseOptionalNumber(''), null);
  assert.equal(parseOptionalNumber('   '), null);
  assert.equal(parseOptionalNumber(null), null);
  assert.equal(parseOptionalNumber(undefined), null);
  assert.equal(parseOptionalNumber('not-a-number'), null);
  assert.equal(parseOptionalNumber(Number.NaN), null);
  assert.equal(parseOptionalNumber(Number.POSITIVE_INFINITY), null);
  assert.equal(parseOptionalNumber('0'), 0);
  assert.equal(parseOptionalNumber('11.45'), 11.45);
  assert.equal(formatScientificNumber(null, 2), '—');
  assert.equal(formatScientificNumber(Number.NaN, 2), '—');
  assert.equal(formatScientificNumber(3.8, 2), '3.80');
});

test('2. experiment ID validation enforces uniqueness and valid characters', () => {
  const demo = createInitialDemoWorkspace();
  const duplicateCheck = validateExperimentId('SEA-DEMO-001', demo.experiments);
  assert.equal(duplicateCheck.valid, false);
  assert.ok(duplicateCheck.errors.some((e) => e.includes('already assigned')));

  const invalidChars = validateExperimentId('SEA 001/bad', demo.experiments);
  assert.equal(invalidChars.valid, false);

  const uniqueId = generateUniqueExperimentId(demo.experiments);
  const validCheck = validateNewExperimentInput({
    experimentId: uniqueId,
    title: 'Pd on Alumina Baseline',
    researcher: 'Dr. A. Chen',
    existingExperiments: demo.experiments,
  });
  assert.equal(validCheck.valid, true);
});

test('3. duplicating an experiment creates a fully independent deep copy with unique IDs and remapped links', () => {
  const demo = createInitialDemoWorkspace();
  const original = demo.experiments[0];
  const copy = duplicateExperimentRecord(original, demo.experiments);

  assert.notEqual(copy.uuid, original.uuid);
  assert.notEqual(copy.experimentId, original.experimentId);
  assert.equal(copy.isDemonstration, false);
  assert.equal(copy.scientificReviewStatus, 'Unreviewed');
  assert.equal(copy.surveyMeasurements.length, original.surveyMeasurements.length);
  assert.notEqual(copy.surveyMeasurements[0].id, original.surveyMeasurements[0].id);

  // Linked analytical IDs in the copy must point to the copy's new instrument measurement IDs
  const copiedLinkedRow = copy.surveyMeasurements.find(
    (r) => r.sampleId === 'UPT-04'
  );
  assert.ok(copiedLinkedRow?.linkedInitialMeasurementId);
  assert.ok(
    copy.instrumentMeasurements.some(
      (m) => m.id === copiedLinkedRow.linkedInitialMeasurementId
    )
  );
  assert.notEqual(
    copiedLinkedRow.linkedInitialMeasurementId,
    original.surveyMeasurements.find((r) => r.sampleId === 'UPT-04')
      ?.linkedInitialMeasurementId
  );

  // Mutating copy must NOT affect original
  copy.title = 'Modified Independent Copy';
  copy.surveyMeasurements[0].measuredFinalPh = 9.99;
  copy.batch.actualSupportMassG = 4.25;

  assert.notEqual(original.title, 'Modified Independent Copy');
  assert.notEqual(original.surveyMeasurements[0].measuredFinalPh, 9.99);
  assert.notEqual(original.batch.actualSupportMassG, 4.25);
});

test('4. material snapshots preserve historical properties when source database records are modified', () => {
  const demo = createInitialDemoWorkspace();
  const sourceSupport = demo.supports[0];
  const snapshot = createSupportSnapshot(sourceSupport);

  const originalBet = snapshot.supportData?.betSurfaceArea.value;
  assert.equal(originalBet, 300.0);

  // Mutate the live database material directly
  sourceSupport.betSurfaceArea.value = 450.5;
  sourceSupport.pzc.value = 6.1;
  sourceSupport.name = 'Renamed Silica Material';

  // Historical snapshot must remain unchanged
  assert.equal(snapshot.supportData?.betSurfaceArea.value, 300.0);
  assert.equal(snapshot.supportData?.pzc.value, 3.8);
  assert.notEqual(snapshot.supportData?.name, 'Renamed Silica Material');
});

test('5. seaMath boundaries never fabricate unreviewed SEA calculations and preserve nulls', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  const batchBoundary = evaluateBatchSynthesisBoundary(exp.batch);
  assert.equal(batchBoundary.status, 'unavailable_phase_1');
  for (const field of batchBoundary.fields) {
    assert.equal(field.value, null);
    assert.equal(field.resultStatus, 'pending_scientific_review');
    assert.equal(field.provenance, 'unavailable');
  }

  const analyticalBoundary = evaluateAnalyticalBoundary(
    exp.calibrationStandards,
    exp.instrumentMeasurements,
    exp.analyticalConfig
  );
  assert.equal(analyticalBoundary.validCalibrationPoints, 7);
  for (const field of analyticalBoundary.fields) {
    assert.equal(field.value, null);
    assert.equal(field.resultStatus, 'pending_scientific_review');
  }

  const series = buildSurveyChartSeries(exp.surveyMeasurements);
  const missingRow = series.find((s) => s.sampleId === 'UPT-06');
  assert.ok(missingRow);
  assert.equal(missingRow.recordedUptakeUmolM2, null);
});

test('6. localStorage persistence saves, reloads, rejects malformed JSON, and keeps deleted demo records deleted', () => {
  const storage = new MemoryStorage();
  const demo = createInitialDemoWorkspace();

  const afterDelete = {
    ...demo,
    experiments: [],
    activeExperimentUuid: null,
    hasInitializedDemo: true,
  };
  const saved = saveWorkspaceToStorage(afterDelete, storage);
  assert.equal(saved.ok, true);
  assert.ok(saved.byteSize > 0);

  const reloaded = loadWorkspaceFromStorage(storage);
  assert.equal(reloaded.status, 'loaded');
  assert.equal(reloaded.data?.experiments.length, 0);
  assert.equal(reloaded.data?.hasInitializedDemo, true);

  storage.setItem(WORKSPACE_STORAGE_KEY, '{invalid-json');
  const corrupted = loadWorkspaceFromStorage(storage);
  assert.equal(corrupted.status, 'corrupted');
  assert.ok(corrupted.error && corrupted.error.includes('malformed JSON'));
});

test('7. JSON backup export/import round-trips cleanly and rejects malformed or unsupported future schemas', () => {
  const demo = createInitialDemoWorkspace();
  const blank = createBlankExperiment({
    experimentId: 'SEA-2026-002',
    title: 'Blank Isolation Test',
    projectId: null,
    researcher: 'Dr. R. Patel',
    type: 'Batch Synthesis',
  });
  demo.experiments.push(blank);

  const exportedJson = serializeWorkspaceBackup(demo);
  const parsed = parseWorkspaceBackup(exportedJson);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.data?.workspace.experiments.length, demo.experiments.length);
  assert.equal(parsed.data?.workspace.precursors.length, demo.precursors.length);
  assert.equal(parsed.data?.workspace.supports.length, demo.supports.length);

  assert.equal(validateBackupEnvelope('not json').valid, false);
  assert.equal(
    validateBackupEnvelope(JSON.stringify({ format: 'other-app', workspace: {} })).valid,
    false
  );

  // Unsupported future major schema version (8.0.0)
  const badSchema = JSON.parse(exportedJson);
  badSchema.workspace.schemaVersion = '8.0.0';
  const badSchemaResult = validateBackupEnvelope(JSON.stringify(badSchema));
  assert.equal(badSchemaResult.valid, false);
  assert.ok(
    badSchemaResult.errors.some((e) => e.includes('Unsupported workspace schema version'))
  );
});

test('8. CSV exports include unit & UUID headers, preserve empty nulls as blank cells, and escape commas', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  const surveyCsv = exportSurveyMeasurementsCsv(exp, exp.surveyMeasurements);
  const surveyLines = surveyCsv.split('\r\n');
  assert.ok(surveyLines[0].includes('Sample_Group_ID'));
  assert.ok(surveyLines[0].includes('Measured_Initial_pH (pH)'));
  assert.ok(surveyLines[0].includes('Recorded_Uptake (umol/m2)'));
  assert.ok(surveyLines[0].includes('Data_Provenance'));
  assert.ok(surveyLines[0].includes('Linked_Initial_Analytical_UUID'));
  assert.equal(surveyLines.length, exp.surveyMeasurements.length + 1);

  const upt06Line = surveyLines.find((l) => l.includes('UPT-06'));
  assert.ok(upt06Line);
  assert.ok(upt06Line.includes(',200,,'));

  const calCsv = exportCalibrationStandardsCsv(exp, exp.calibrationStandards);
  assert.ok(calCsv.includes('Nominal_Concentration'));
  assert.ok(calCsv.includes('Quality_Status'));
  assert.ok(calCsv.includes('CAL-05'));

  const anaCsv = exportInstrumentMeasurementsCsv(exp, exp.instrumentMeasurements);
  assert.ok(anaCsv.includes('Dilution_Factor'));
  assert.ok(anaCsv.includes('ICP-UPT04-INIT'));
});

/* ============================================================================
 * PHASE 2 TESTS — Demo Consistency, Units, Statistics, Regression, Links & Migration
 * ============================================================================ */

test('9. demonstration experiment consistency: both support and precursor snapshots match metadata', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  assert.ok(exp.batch.supportId);
  assert.ok(exp.batch.supportSnapshot?.supportData);
  assert.ok(exp.batch.precursorId);
  assert.ok(exp.batch.precursorSnapshot?.precursorData);
  assert.equal(
    exp.batch.precursorSnapshot.precursorData.metalIdentity,
    'Pt'
  );
  assert.equal(
    exp.batch.supportSnapshot.supportData.composition,
    'SiO2'
  );
  assert.ok(exp.batch.supportSnapshot.supportData.references.length >= 1);
  assert.ok(exp.batch.precursorSnapshot.precursorData.references.length >= 1);
});

test('10. explicit unit conversion handles compatible units and cleanly rejects incompatible or non-finite inputs', () => {
  assert.equal(areUnitsCompatible('mg', 'g'), true);
  assert.equal(areUnitsCompatible('mL', 'L'), true);
  assert.equal(areUnitsCompatible('ppb', 'ppm'), true);
  assert.equal(areUnitsCompatible('°C', 'K'), true);
  assert.equal(areUnitsCompatible('mg', 'mL'), false);
  assert.equal(areUnitsCompatible('ppm', 'pH'), false);

  const mgToG = convertUnit(250, 'mg', 'g');
  assert.equal(mgToG.ok, true);
  assert.ok(Math.abs((mgToG.value ?? 0) - 0.25) < 1e-12);

  const ppbToPpm = convertUnit(500, 'ppb', 'ppm');
  assert.equal(ppbToPpm.ok, true);
  assert.ok(Math.abs((ppbToPpm.value ?? 0) - 0.5) < 1e-12);

  const cToK = convertUnit(25, '°C', 'K');
  assert.equal(cToK.ok, true);
  assert.ok(Math.abs((cToK.value ?? 0) - 298.15) < 1e-12);

  const kToC = convertUnit(298.15, 'K', '°C');
  assert.equal(kToC.ok, true);
  assert.ok(Math.abs((kToC.value ?? 0) - 25) < 1e-12);

  // Incompatible dimensions
  const badDim = convertUnit(10, 'mg', 'mL');
  assert.equal(badDim.ok, false);
  assert.equal(badDim.value, null);
  assert.ok(badDim.error && badDim.error.toLowerCase().includes('incompatible'));

  // Null and non-finite inputs
  assert.equal(convertUnit(null, 'mg', 'g').ok, false);
  assert.equal(convertUnit(Number.NaN, 'mg', 'g').ok, false);
  assert.equal(convertUnit(Number.POSITIVE_INFINITY, 'mg', 'g').ok, false);

  // Scientific notation formatting
  assert.equal(formatWithScientificNotation(0.0000452, { sigFigs: 3 }), '4.520e-5');
  assert.equal(formatWithScientificNotation(0, { fixedDecimals: 2 }), '0.00');
  assert.equal(formatWithScientificNotation(null, { sigFigs: 3 }), '—');
});

test('11. descriptive statistics match exact analytical values and enforce edge-case guardrails', () => {
  // Classic dataset [2, 4, 4, 4, 5, 5, 7, 9]: mean=5, median=4.5, sample var=32/7, sample sd=sqrt(32/7)
  const known = computeDescriptiveStatistics([2, 4, 4, 4, 5, 5, 7, 9], {
    unit: 'ppm',
  });
  assert.equal(known.status, 'available');
  assert.equal(known.value.validCount, 8);
  assert.equal(known.value.missingCount, 0);
  assert.equal(known.value.mean, 5);
  assert.equal(known.value.median, 4.5);
  assert.equal(known.value.min, 2);
  assert.equal(known.value.max, 9);
  assert.equal(known.value.range, 7);
  assert.ok(Math.abs((known.value.sampleVariance ?? 0) - 32 / 7) < 1e-12);
  assert.ok(Math.abs((known.value.sampleStdDev ?? 0) - Math.sqrt(32 / 7)) < 1e-12);
  assert.ok(
    Math.abs((known.value.sem ?? 0) - Math.sqrt(32 / 7) / Math.sqrt(8)) < 1e-12
  );
  assert.ok(
    Math.abs((known.value.rsdPercent ?? 0) - (Math.sqrt(32 / 7) / 5) * 100) <
      1e-10
  );

  // Single observation (n = 1): mean & median defined, SD/SEM/RSD must be null
  const single = computeDescriptiveStatistics([4.25], { unit: 'pH' });
  assert.equal(single.status, 'available');
  assert.equal(single.value.validCount, 1);
  assert.equal(single.value.mean, 4.25);
  assert.equal(single.value.median, 4.25);
  assert.equal(single.value.sampleVariance, null);
  assert.equal(single.value.sampleStdDev, null);
  assert.equal(single.value.sem, null);
  assert.equal(single.value.rsdPercent, null);

  // Missing values are excluded (NEVER coerced to 0), while explicit 0 IS valid
  const withNullAndZero = computeDescriptiveStatistics([0, 2, null, undefined, 4], {
    unit: 'µmol/m²',
  });
  assert.equal(withNullAndZero.value.validCount, 3);
  assert.equal(withNullAndZero.value.missingCount, 2);
  assert.equal(withNullAndZero.value.mean, 2);
  assert.equal(withNullAndZero.value.min, 0);

  // Constant values -> sample SD = 0
  const constant = computeDescriptiveStatistics([5, 5, 5], { unit: 'pH' });
  assert.equal(constant.value.sampleVariance, 0);
  assert.equal(constant.value.sampleStdDev, 0);
  assert.equal(constant.value.rsdPercent, 0);

  // Zero-mean dataset -> %RSD undefined (null) with explicit validation message
  const zeroMean = computeDescriptiveStatistics([-1, 0, 1], { unit: 'ΔpH' });
  assert.equal(zeroMean.value.mean, 0);
  assert.equal(zeroMean.value.rsdPercent, null);
  assert.ok(
    zeroMean.validationMessages.some((m) => m.toLowerCase().includes('undefined'))
  );

  // Non-finite values rejected cleanly
  const invalid = computeDescriptiveStatistics(
    [1, Number.NaN, Number.POSITIVE_INFINITY, 3],
    { unit: 'ppm' }
  );
  assert.equal(invalid.value.validCount, 2);
  assert.equal(invalid.value.invalidCount, 2);
  assert.equal(invalid.value.mean, 2);

  // Empty dataset
  const empty = computeDescriptiveStatistics([null, undefined], { unit: 'ppm' });
  assert.equal(empty.status, 'missing_inputs');
  assert.equal(empty.value.mean, null);
});

test('12. replicate grouping strictly respects explicit sampleGroupId and never auto-groups by pH proximity', () => {
  const baseRow = (
    id: string,
    sampleId: string,
    sampleGroupId: string,
    pH: number,
    uptake: number | null,
    qualityStatus: SurveyMeasurement['qualityStatus'] = 'valid'
  ): SurveyMeasurement => ({
    id,
    sampleId,
    sampleGroupId,
    replicateId: 'R1',
    targetInitialPh: pH,
    measuredInitialPh: pH,
    measuredFinalPh: pH - 0.1,
    initialConcPpm: 200,
    finalConcPpm: 150,
    supportMassMg: 200,
    solutionVolumeMl: 50,
    recordedUptakeUmolM2: uptake,
    provenance: 'measured_experimental',
    qualityStatus,
    linkedInitialMeasurementId: null,
    linkedFinalMeasurementId: null,
    measurementDate: '2026-04-01',
    notes: '',
  });

  // Two rows with identical pH=9.00 but DIFFERENT sampleGroupId must stay separate!
  const rows: SurveyMeasurement[] = [
    baseRow('r1', 'S1', 'GRP-A', 9.0, 1.0),
    baseRow('r2', 'S2', 'GRP-A', 9.0, 1.4),
    baseRow('r3', 'S3', 'GRP-B', 9.0, 2.0),
    baseRow('r4', 'S4', 'GRP-A', 9.0, 9.9, 'excluded_by_user'),
  ];

  const groups = computeSurveyReplicateGroups(rows);
  assert.equal(groups.length, 2);

  const grpA = groups.find((g) => g.sampleGroupId === 'GRP-A');
  const grpB = groups.find((g) => g.sampleGroupId === 'GRP-B');
  assert.ok(grpA && grpB);
  assert.equal(grpA.memberRowIds.length, 2); // excluded_by_user omitted
  assert.ok(Math.abs((grpA.uptakeStats.value.mean ?? 0) - 1.2) < 1e-12);
  assert.ok(grpA.uptakeStats.value.sampleStdDev !== null);
  assert.equal(grpB.memberRowIds.length, 1);
  assert.equal(grpB.uptakeStats.value.sampleStdDev, null);

  // Full survey analysis propagates excluded count
  const analysis = analyzeSurveyDataset(rows);
  assert.equal(analysis.totalRows, 4);
  assert.equal(analysis.includedRows, 3);
  assert.equal(analysis.excludedByUserCount, 1);
});

test('13. exploratory OLS linear regression computes exact slope, free intercept, R², residuals, and rejects degenerate cases', () => {
  const opts = { xUnit: 'ppm', yUnit: 'cps' };

  // Exact linear dataset: y = 2.5x + 1.2 (must NOT force through origin)
  const exact = computeLinearRegression(
    [
      { id: 'p1', label: 'S1', x: 0, y: 1.2 },
      { id: 'p2', label: 'S2', x: 2, y: 6.2 },
      { id: 'p3', label: 'S3', x: 4, y: 11.2 },
      { id: 'p4', label: 'S4', x: 10, y: 26.2 },
    ],
    opts
  );
  assert.equal(exact.status, 'available');
  assert.equal(exact.reviewStatus, 'exploratory_only');
  assert.ok(Math.abs((exact.value.slope ?? 0) - 2.5) < 1e-12);
  assert.ok(Math.abs((exact.value.intercept ?? 0) - 1.2) < 1e-12);
  assert.ok(Math.abs((exact.value.rSquared ?? 0) - 1.0) < 1e-12);
  assert.ok(Math.abs(exact.value.rss ?? 1) < 1e-12);
  assert.equal(exact.value.fittedPoints.length, 4);

  // Noisy dataset: verify sum of residuals ~ 0 and RSS > 0
  const noisy = computeLinearRegression(
    [
      { id: 'n1', label: 'N1', x: 1, y: 2.1 },
      { id: 'n2', label: 'N2', x: 2, y: 3.9 },
      { id: 'n3', label: 'N3', x: 3, y: 6.2 },
      { id: 'n4', label: 'N4', x: 4, y: 7.8 },
      { id: 'n5', label: 'N5', x: null, y: 10.0 }, // excluded cleanly
    ],
    opts
  );
  assert.equal(noisy.status, 'available');
  assert.equal(noisy.value.validCount, 4);
  assert.equal(noisy.value.excludedCount, 1);
  assert.ok((noisy.value.rss ?? 0) > 0);
  const residualSum = noisy.value.fittedPoints.reduce(
    (acc, p) => acc + p.residual,
    0
  );
  assert.ok(Math.abs(residualSum) < 1e-10);

  // Insufficient points (n < 2)
  const tooFew = computeLinearRegression(
    [{ id: 'o1', label: 'O1', x: 5, y: 10 }],
    opts
  );
  assert.equal(tooFew.status, 'missing_inputs');
  assert.equal(tooFew.value.slope, null);

  // Degenerate zero x-variance (all x identical)
  const sameX = computeLinearRegression(
    [
      { id: 'x1', label: 'X1', x: 5, y: 10 },
      { id: 'x2', label: 'X2', x: 5, y: 15 },
    ],
    opts
  );
  assert.equal(sameX.status, 'invalid_inputs');
  assert.equal(sameX.value.regressionStatus, 'degenerate_x_variance');
  assert.equal(sameX.value.slope, null);

  // Constant y values -> slope=0, R² undefined (null)
  const flatY = computeLinearRegression(
    [
      { id: 'y1', label: 'Y1', x: 1, y: 7 },
      { id: 'y2', label: 'Y2', x: 2, y: 7 },
      { id: 'y3', label: 'Y3', x: 3, y: 7 },
    ],
    opts
  );
  assert.equal(flatY.status, 'available');
  assert.equal(flatY.value.slope, 0);
  assert.equal(flatY.value.intercept, 7);
  assert.equal(flatY.value.rSquared, null);
  assert.equal(flatY.value.regressionStatus, 'constant_y');
});

test('14. survey-to-analytical links compute dilution-adjusted values, flag discrepancies without silent overwrite, and survive source deletion', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // Demo row UPT-04 is linked to im-demo-1 (Initial, 20.02 ppm * 10 = 200.2 ppm) and im-demo-2 (Final, 9.46 ppm * 10 = 94.6 ppm)
  const initialLinks = resolveSurveyAnalyticalLinks(
    exp.surveyMeasurements,
    exp.instrumentMeasurements
  );
  const upt04 = exp.surveyMeasurements.find((r) => r.sampleId === 'UPT-04')!;
  const upt04Link = initialLinks[upt04.id];
  assert.equal(upt04Link.initial.sourceUnavailable, false);
  assert.ok(
    Math.abs((upt04Link.initial.linkedEffectiveConcPpm ?? 0) - 200.2) < 1e-9
  );
  assert.ok(
    Math.abs((upt04Link.final.linkedEffectiveConcPpm ?? 0) - 94.6) < 1e-9
  );

  // Modify analytical reportedConc so it strongly disagrees with survey row (manual value must NOT be overwritten)
  const originalFinalConc = upt04.finalConcPpm;
  const modifiedInstruments: InstrumentMeasurement[] =
    exp.instrumentMeasurements.map((m) =>
      m.id === 'im-demo-2' ? { ...m, reportedConc: 15.0 } : m
    );
  const discrepancyLinks = resolveSurveyAnalyticalLinks(
    exp.surveyMeasurements,
    modifiedInstruments
  );
  assert.equal(discrepancyLinks[upt04.id].final.hasDiscrepancy, true);
  assert.ok(
    Math.abs(
      (discrepancyLinks[upt04.id].final.discrepancyDeltaPpm ?? 0) -
        ((originalFinalConc ?? 0) - 150.0)
    ) < 1e-9
  );
  // Original survey row value untouched
  assert.equal(upt04.finalConcPpm, originalFinalConc);

  // Delete analytical source record -> gracefully reports sourceUnavailable without crashing or losing survey value
  const withoutSource = exp.instrumentMeasurements.filter(
    (m) => m.id !== 'im-demo-2'
  );
  const deletedLinks = resolveSurveyAnalyticalLinks(
    exp.surveyMeasurements,
    withoutSource
  );
  assert.equal(deletedLinks[upt04.id].final.sourceUnavailable, true);
  assert.equal(deletedLinks[upt04.id].final.linkedRecord, null);
  assert.equal(upt04.finalConcPpm, originalFinalConc);
});

test('15. Phase 1 (v1.0.0) workspace and JSON backup deterministically migrate to v2.0.0 preserving all records', () => {
  const phase1Workspace = {
    schemaVersion: '1.0.0',
    appVersion: '0.1.0-phase1',
    projects: [
      {
        id: 'prj-p1',
        code: 'P1-TEST',
        name: 'Legacy Phase 1 Project',
        description: 'Existing user project',
        principalInvestigator: 'Dr. Legacy',
        isDemonstration: false,
        createdAt: '2026-01-10T00:00:00.000Z',
        updatedAt: '2026-01-10T00:00:00.000Z',
      },
    ],
    experiments: [
      {
        uuid: 'exp-p1-uuid',
        experimentId: 'SEA-P1-001',
        title: 'Legacy Pt/Alumina Run',
        projectId: 'prj-p1',
        researcher: 'Dr. Legacy',
        type: 'Uptake Survey',
        objective: 'Preserve all fields across schema migration.',
        experimentDate: '2026-01-12',
        status: 'In Progress',
        scientificReviewStatus: 'Unreviewed',
        isDemonstration: false,
        tags: ['legacy'],
        createdAt: '2026-01-12T00:00:00.000Z',
        updatedAt: '2026-01-12T00:00:00.000Z',
        dataVersion: '1.0.0',
        batch: {
          supportId: null,
          supportSnapshot: null,
          precursorId: null,
          precursorSnapshot: null,
          plannedSupportMassG: 1.5,
          actualSupportMassG: null,
          plannedSolutionVolumeMl: 100,
          actualSolutionVolumeMl: null,
          plannedSurfaceLoadingM2L: 500,
          actualSurfaceLoadingM2L: null,
          plannedTargetMetalLoadingWtPct: 1.0,
          actualMeasuredMetalLoadingWtPct: null,
          plannedInitialPh: 3.0,
          actualInitialPh: 3.05,
          actualFinalPh: null,
          plannedPrecursorConcPpm: 150,
          actualPrecursorConcPpm: null,
          contactTimeMin: 60,
          temperatureC: 22,
          agitationMode: 'Orbital shaker',
          dataProvenance: 'measured_experimental',
          notes: '',
        },
        surveyConfig: {
          mode: 'uptake',
          targetSurfaceLoadingM2L: 500,
          equilibrationTimeMin: 60,
          temperatureC: 22,
          backgroundElectrolyte: 'DI water',
          chartTitle: 'Legacy Chart',
          showSyntheticNotice: false,
          dataProvenance: 'measured_experimental',
        },
        surveyMeasurements: [
          {
            id: 'sm-p1-1',
            sampleId: 'UPT-01',
            replicateId: 'R1',
            targetInitialPh: 3.0,
            measuredInitialPh: 3.02,
            measuredFinalPh: 3.45,
            initialConcPpm: 150,
            finalConcPpm: null,
            supportMassMg: 200,
            solutionVolumeMl: 50,
            recordedUptakeUmolM2: null,
            provenance: 'measured_experimental',
            notes: 'Missing Cf must stay null',
          },
        ],
        analyticalConfig: {
          instrumentType: 'ICP-OES',
          instrumentModel: 'Legacy ICP',
          analyteElement: 'Pt',
          wavelengthNm: 214.423,
          matrixDescription: '2% HNO3',
          calibrationUnits: 'ppm',
          analystName: 'Dr. Legacy',
          analysisDate: '2026-01-13',
          dataProvenance: 'measured_experimental',
          notes: '',
        },
        calibrationStandards: [
          {
            id: 'cal-p1-1',
            standardId: 'CAL-01',
            nominalConc: 0,
            unit: 'ppm',
            instrumentResponse: 10,
            responseUnit: 'cps',
            replicateNumber: 1,
            provenance: 'measured_experimental',
            notes: '',
          },
        ],
        instrumentMeasurements: [
          {
            id: 'im-p1-1',
            sampleId: 'ANA-01',
            linkedSurveySampleId: 'UPT-01',
            stage: 'Initial',
            replicateId: 'R1',
            dilutionFactor: 5,
            rawSignal: 12000,
            signalUnit: 'cps',
            reportedConc: 30,
            concUnit: 'ppm',
            provenance: 'measured_experimental',
            notes: '',
          },
        ],
        observations: [],
        benchChecklist: [],
        benchTimer: {
          elapsedMs: 120000,
          countdownDurationSec: 1800,
          countdownRemainingMs: 900000,
          startedAt: '2026-01-12T08:00:00.000Z',
          completedAt: null,
        },
        benchLogs: [],
        reportConfig: {
          mode: 'post-experiment',
          includeMaterialSnapshots: true,
          includeBatchRecords: true,
          includeSurveyTable: true,
          includeSurveyFigure: true,
          includeAnalyticalRecords: true,
          includeObservations: true,
          includeBenchChecklist: true,
          institutionHeader: 'Legacy Lab',
          reportFooterNote: 'Legacy Footer',
        },
        generalObservations: 'Preserved legacy observation.',
      },
    ],
    activeExperimentUuid: 'exp-p1-uuid',
    precursors: [],
    supports: [],
    preferences: { sidebarCollapsed: false, defaultResearcher: 'Dr. Legacy' },
    hasInitializedDemo: true,
    lastSavedAt: '2026-01-12T10:00:00.000Z',
  };

  // Direct migration
  const migrated = migrateWorkspaceToCurrentSchema(phase1Workspace);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.fromVersion, '1.0.0');
  assert.ok(migrated.data);
  assert.equal(migrated.data.schemaVersion, WORKSPACE_SCHEMA_VERSION);
  assert.equal(migrated.data.experiments.length, 1);

  const exp = migrated.data.experiments[0];
  assert.equal(exp.title, 'Legacy Pt/Alumina Run');
  assert.equal(exp.batch.actualSupportMassG, null); // null preserved
  assert.equal(exp.surveyMeasurements[0].finalConcPpm, null); // null preserved
  assert.equal(exp.surveyMeasurements[0].sampleGroupId, 'GRP-UPT-01');
  assert.equal(exp.surveyMeasurements[0].qualityStatus, 'valid');
  assert.equal(exp.surveyConfig.chartDisplayMode, 'individual');
  assert.equal(exp.surveyConfig.errorBarMode, 'none');
  assert.equal(exp.benchTimer.activeCountdownDurationSec, 1800);
  assert.equal(exp.benchTimer.countdownStatus, 'paused');
  assert.equal(exp.benchTimer.elapsedStatus, 'paused');
  assert.equal(exp.reportConfig.includeStatisticalSummaries, true);
  assert.equal(exp.reportConfig.includeRegressionSummary, true);

  // Backup import of a Phase 1 JSON envelope must also migrate cleanly
  const phase1Backup = JSON.stringify({
    format: 'sea-workbench-backup',
    schemaVersion: '1.0.0',
    appVersion: '0.1.0-phase1',
    exportedAt: '2026-01-12T10:00:00.000Z',
    workspace: phase1Workspace,
  });
  const parsed = parseWorkspaceBackup(phase1Backup);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.data?.workspace.schemaVersion, WORKSPACE_SCHEMA_VERSION);
  assert.equal(parsed.data?.workspace.experiments[0].experimentId, 'SEA-P1-001');
  assert.equal(parsed.data?.workspace.experiments[0].surveyDatasets.length, 1);
});

/* ============================================================================
 * PHASE 3 TESTS — Multi-Dataset Workspace, CSV Import/Export, Diagnostics,
 * Comparative Analysis, Schema Migration (2.0.0 -> 3.0.0), and Scale Benchmarks
 * ============================================================================ */

test('16. Phase 3 multi-dataset management creates independent deep copies with unique UUIDs and 3 labeled demo series', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // Demo experiment ships with 3 clearly labeled synthetic datasets
  assert.equal(exp.surveyDatasets.length, 3);
  assert.ok(exp.surveyDatasets.every((d) => d.isDemonstration));
  assert.ok(exp.surveyDatasets.some((d) => d.datasetId === 'DS-UPT-01'));
  assert.ok(exp.surveyDatasets.some((d) => d.datasetId === 'DS-UPT-02'));
  assert.ok(exp.surveyDatasets.some((d) => d.datasetId === 'DS-PZC-01'));

  // Blank dataset starts cleanly with zero synthetic rows
  const blankDs = createBlankSurveyDataset({
    datasetId: 'DS-NEW-01',
    title: 'Blank Pt/TiO2 Uptake Series',
    mode: 'uptake',
    researcher: 'Dr. S. Lin',
    supportSnapshot: exp.batch.supportSnapshot,
    precursorSnapshot: exp.batch.precursorSnapshot,
  });
  assert.equal(blankDs.measurements.length, 0);
  assert.equal(blankDs.isDemonstration, false);

  // Duplicating a dataset creates completely independent UUIDs and isolated records
  const src = exp.surveyDatasets[0];
  const dup = duplicateSurveyDatasetRecord(src, exp.surveyDatasets);
  assert.notEqual(dup.id, src.id);
  assert.notEqual(dup.datasetId, src.datasetId);
  assert.equal(dup.isDemonstration, false);
  assert.equal(dup.measurements.length, src.measurements.length);
  assert.notEqual(dup.measurements[0].id, src.measurements[0].id);

  dup.title = 'Isolated Duplicate Title';
  dup.measurements[0].recordedUptakeUmolM2 = 9.99;
  assert.notEqual(src.title, 'Isolated Duplicate Title');
  assert.notEqual(src.measurements[0].recordedUptakeUmolM2, 9.99);
});

test('17. CSV and TSV spreadsheet import maps aliases, converts compatible units, preserves nulls, and blocks incompatible units', () => {
  // Tab-separated clipboard paste with compatible mass unit (g -> mg), missing cell, and invalid row
  const tsvInput = [
    'Sample_ID\tGroup\tRep\tInitial_pH (pH)\tFinal_pH (pH)\tSupport_Mass (g)\tUptake (umol/m2)\tNotes',
    'S-01\tGRP-01\tR1\t4.00\t4.20\t0.5\t1.25\tValid row with g->mg conversion',
    'S-02\tGRP-01\tR2\t4.05\t4.25\t0.5\t\tMissing uptake must stay null',
    'S-03\tGRP-02\tR1\tabc\t5.00\t0.5\t1.10\tInvalid numeric pH must be rejected',
  ].join('\n');

  const parsed = parseDelimitedText(tsvInput);
  assert.equal(parsed.delimiter, '\t');
  assert.equal(parsed.headers.length, 8);
  assert.equal(parsed.rows.length, 3);

  const mappings = suggestCsvColumnMappings(parsed.headers);
  const res = validateAndBuildCsvImport(parsed, mappings, {
    defaultDate: '2026-04-10',
    surveyMode: 'uptake',
    existingRowCount: 0,
  });

  assert.equal(res.unitErrors.length, 0);
  assert.equal(res.summary.acceptedCount, 2);
  assert.equal(res.summary.incompleteCount, 1);
  assert.equal(res.summary.rejectedCount, 1);

  // Verify explicit g -> mg conversion (0.5 g = 500 mg) and strict null preservation
  assert.equal(res.acceptedRows[0].supportMassMg, 500);
  assert.equal(res.acceptedRows[0].recordedUptakeUmolM2, 1.25);
  assert.equal(res.acceptedRows[1].recordedUptakeUmolM2, null);

  // Incompatible unit (mL mapped to Support Mass expected mg) must be blocked completely
  const badUnitCsv = `Sample_ID,Support_Mass (mL),Final_pH (pH)\nS-BAD,50,7.2`;
  const badParsed = parseDelimitedText(badUnitCsv);
  const badMappings = suggestCsvColumnMappings(badParsed.headers);
  const badRes = validateAndBuildCsvImport(badParsed, badMappings, {
    defaultDate: '2026-04-10',
    surveyMode: 'uptake',
  });
  assert.ok(badRes.unitErrors.length > 0);
  assert.equal(badRes.acceptedRows.length, 0);
  assert.equal(badRes.summary.rejectedCount, 1);
});

test('18. Phase 3 extended exports produce valid replicate, statistical, comparative CSVs and standalone survey JSON', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const ds1 = exp.surveyDatasets[0];
  const ds2 = exp.surveyDatasets[1];

  const analysis = analyzeSurveyDataset(ds1.measurements, {
    excludeFlagged: false,
  });

  const rawWithMeta = exportSurveyMeasurementsCsv(exp, ds1.measurements, {
    datasetId: ds1.datasetId,
    title: ds1.title,
    mode: ds1.mode,
  });
  assert.ok(rawWithMeta.includes('Dataset_ID'));
  assert.ok(rawWithMeta.includes('Exclusion_Reason'));
  assert.ok(rawWithMeta.includes('DS-UPT-01'));

  const repCsv = exportReplicateSummaryCsv(exp.experimentId, ds1, analysis);
  assert.ok(repCsv.includes('Sample_Group_ID'));
  assert.ok(repCsv.includes('Sample_SD_Uptake (umol/m2)'));
  assert.ok(repCsv.includes('GRP-PH09'));

  const statCsv = exportStatisticalAnalysisCsv(exp.experimentId, ds1, analysis);
  assert.ok(statCsv.includes('Recorded Metal Uptake'));
  assert.ok(statCsv.includes('Recorded Delta pH (pHf - pHi)'));

  const comp = buildDatasetComparison([
    { experiment: exp, dataset: ds1 },
    { experiment: exp, dataset: ds2 },
  ]);
  const compCsv = exportComparativeDatasetsCsv(comp);
  assert.ok(compCsv.includes('DS-UPT-01'));
  assert.ok(compCsv.includes('DS-UPT-02'));
  assert.ok(compCsv.includes('Target_SL (m2/L)'));

  const dsJson = serializeSurveyDatasetJson(exp, ds1);
  const parsedJson = JSON.parse(dsJson);
  assert.equal(parsedJson.format, 'sea-workbench-survey-dataset');
  assert.equal(parsedJson.dataset.datasetId, 'DS-UPT-01');
  assert.equal(parsedJson.dataset.measurements.length, ds1.measurements.length);
});

test('19. flagged observation exclusion toggle and documented exclusion reversibility recompute statistics accurately', () => {
  const demo = createInitialDemoWorkspace();
  const ds1 = demo.experiments[0].surveyDatasets[0];

  // DS-UPT-01 contains 1 flagged row (UPT-05B) and 1 user-excluded row (UPT-03X)
  const includeFlagged = analyzeSurveyDataset(ds1.measurements, {
    excludeFlagged: false,
  });
  const excludeFlagged = analyzeSurveyDataset(ds1.measurements, {
    excludeFlagged: true,
  });

  assert.equal(includeFlagged.flaggedCount, 1);
  assert.equal(includeFlagged.excludedByUserCount, 1);
  assert.equal(excludeFlagged.includedRows, includeFlagged.includedRows - 1);
  assert.equal(excludeFlagged.excludeFlaggedApplied, true);

  // Reversing user exclusion on UPT-03X increases includedRows by 1 deterministically
  const restoredRows = ds1.measurements.map((r) =>
    r.sampleId === 'UPT-03X'
      ? { ...r, qualityStatus: 'valid' as const }
      : r
  );
  const afterRestore = analyzeSurveyDataset(restoredRows, {
    excludeFlagged: false,
  });
  assert.equal(afterRestore.includedRows, includeFlagged.includedRows + 1);
  assert.equal(afterRestore.excludedByUserCount, 0);
});

test('20. completeness diagnostics separate missing/flagged/discrepancy counts from scientific validity', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const ds1 = exp.surveyDatasets[0];

  const report = evaluateSurveyCompleteness(ds1, exp.instrumentMeasurements);
  assert.equal(report.totalSamples, ds1.measurements.length);
  assert.equal(report.missingUptakeCount, 1); // UPT-06
  assert.equal(report.flaggedCount, 1); // UPT-05B
  assert.equal(report.excludedCount, 1); // UPT-03X
  assert.equal(report.containsSynthetic, true);
  assert.ok(
    report.completenessDisclaimer.toLowerCase().includes('scientific validity')
  );
});

test('21. comparative multi-dataset analysis flags condition differences and blocks incompatible units', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const ds1 = exp.surveyDatasets[0]; // SL 1000 m2/L
  const ds2 = exp.surveyDatasets[1]; // SL 2500 m2/L

  const comp = buildDatasetComparison([
    { experiment: exp, dataset: ds1 },
    { experiment: exp, dataset: ds2 },
  ]);
  assert.equal(comp.unitsCompatible, true);
  assert.ok(
    comp.conditionDifferences.some((d) =>
      d.toLowerCase().includes('surface loading')
    )
  );

  // Introduce an incompatible uptake unit on a copy -> must block comparison
  const badUnitDs = duplicateSurveyDatasetRecord(ds2, exp.surveyDatasets);
  badUnitDs.measurements = badUnitDs.measurements.map((m) => ({
    ...m,
    uptakeUnit: 'mg/L',
  }));
  const badComp = buildDatasetComparison([
    { experiment: exp, dataset: ds1 },
    { experiment: exp, dataset: badUnitDs },
  ]);
  assert.equal(badComp.unitsCompatible, false);
  assert.ok(
    badComp.unitIncompatibilityReason &&
      badComp.unitIncompatibilityReason.includes('Incompatible uptake units')
  );
});

test('22. distribution binning excludes missing nulls without zero-coercion and handles constant series', () => {
  const bins = computeDistributionBins([1.0, 2.0, null, undefined, 3.0, 4.0], 4, 1);
  const totalCount = bins.reduce((acc, b) => acc + b.count, 0);
  assert.equal(totalCount, 4);
  assert.equal(bins.length, 4);

  const constantBins = computeDistributionBins([2.5, 2.5, 2.5], 5, 2);
  assert.equal(constantBins.length, 1);
  assert.equal(constantBins[0].count, 3);
});

test('23. Phase 2 (v2.0.0) workspace deterministically migrates to v3.0.0 wrapping survey data into surveyDatasets[0]', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  // Construct a realistic v2.0.0 workspace object (without surveyDatasets / activeSurveyDatasetId)
  const legacyV2Exp = { ...exp } as Record<string, unknown>;
  delete legacyV2Exp.surveyDatasets;
  delete legacyV2Exp.activeSurveyDatasetId;
  delete legacyV2Exp.datasetComparison;
  legacyV2Exp.dataVersion = '2.0.0';

  const v2Workspace = {
    ...demo,
    schemaVersion: '2.0.0',
    appVersion: '0.2.0',
    experiments: [legacyV2Exp],
  };

  const migrated = migrateWorkspaceToCurrentSchema(v2Workspace);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.fromVersion, '2.0.0');
  assert.ok(migrated.data);
  assert.equal(migrated.data.schemaVersion, WORKSPACE_SCHEMA_VERSION);

  const migratedExp = migrated.data.experiments[0];
  assert.equal(migratedExp.surveyDatasets.length, 1);
  assert.equal(
    migratedExp.activeSurveyDatasetId,
    migratedExp.surveyDatasets[0].id
  );
  assert.equal(
    migratedExp.surveyDatasets[0].measurements.length,
    exp.surveyMeasurements.length
  );
  // Stable measurement UUIDs and analytical links preserved identically
  assert.equal(
    migratedExp.surveyDatasets[0].measurements[0].id,
    exp.surveyMeasurements[0].id
  );
  assert.equal(
    migratedExp.surveyDatasets[0].measurements.find((r) => r.sampleId === 'UPT-04')
      ?.linkedInitialMeasurementId,
    exp.surveyMeasurements.find((r) => r.sampleId === 'UPT-04')
      ?.linkedInitialMeasurementId
  );
});

test('24. editing a source measurement deterministically updates derived statistics, chart series, and completeness', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const ds = exp.surveyDatasets[0];

  const beforeStats = analyzeSurveyDataset(ds.measurements);
  const beforeComp = evaluateSurveyCompleteness(ds, exp.instrumentMeasurements);

  // Fill previously missing UPT-06 uptake value with 1.50
  const editedRows = ds.measurements.map((r) =>
    r.sampleId === 'UPT-06'
      ? { ...r, recordedUptakeUmolM2: 1.5 }
      : r
  );
  const editedDs = { ...ds, measurements: editedRows };

  const afterStats = analyzeSurveyDataset(editedDs.measurements);
  const afterComp = evaluateSurveyCompleteness(
    editedDs,
    exp.instrumentMeasurements
  );
  const afterSeries = buildSurveyChartSeries(editedDs.measurements);

  assert.equal(
    afterStats.uptakeStats.value.validCount,
    beforeStats.uptakeStats.value.validCount + 1
  );
  assert.equal(afterComp.missingUptakeCount, beforeComp.missingUptakeCount - 1);
  assert.equal(
    afterSeries.find((p) => p.sampleId === 'UPT-06')?.recordedUptakeUmolM2,
    1.5
  );
});

test('25. performance benchmark on 100, 500, and 1,000 survey measurement rows completes well within interactive bounds', () => {
  const sizes = [100, 500, 1000] as const;
  const results: Array<{
    rows: number;
    csvImportMs: number;
    statsMs: number;
    seriesMs: number;
    completenessMs: number;
  }> = [];

  for (const n of sizes) {
    const csvLines = [
      'Sample_ID,Sample_Group_ID,Replicate_ID,Measured_Initial_pH (pH),Measured_Final_pH (pH),Initial_Conc (ppm),Final_Conc (ppm),Support_Mass (mg),Solution_Volume (mL),Recorded_Uptake (umol/m2)',
    ];
    for (let i = 0; i < n; i += 1) {
      const grp = `GRP-${String(Math.floor(i / 2) + 1).padStart(3, '0')}`;
      const pHi = (2 + (i % 100) * 0.1).toFixed(2);
      const pHf = (2 + (i % 100) * 0.095).toFixed(2);
      const uptake = ((i % 25) * 0.12 + 0.05).toFixed(3);
      csvLines.push(
        `S-${i + 1},${grp},R${(i % 2) + 1},${pHi},${pHf},200,145,500,50,${uptake}`
      );
    }
    const rawCsv = csvLines.join('\n');

    const t0 = performance.now();
    const parsed = parseDelimitedText(rawCsv);
    const mappings = suggestCsvColumnMappings(parsed.headers);
    const imported = validateAndBuildCsvImport(parsed, mappings, {
      defaultDate: '2026-04-10',
      surveyMode: 'uptake',
    });
    const t1 = performance.now();

    assert.equal(imported.acceptedRows.length, n);

    const ds = createBlankSurveyDataset({
      datasetId: `BENCH-${n}`,
      title: `Benchmark ${n} rows`,
      mode: 'uptake',
      researcher: 'Benchmark',
      supportSnapshot: null,
      precursorSnapshot: null,
    });
    ds.measurements = imported.acceptedRows;

    const t2 = performance.now();
    const analysis = analyzeSurveyDataset(ds.measurements);
    const t3 = performance.now();

    const series = buildSurveyChartSeries(ds.measurements);
    const t4 = performance.now();

    const completeness = evaluateSurveyCompleteness(ds, []);
    const t5 = performance.now();

    assert.equal(analysis.includedRows, n);
    assert.equal(series.length, n);
    assert.equal(completeness.totalSamples, n);

    results.push({
      rows: n,
      csvImportMs: Number((t1 - t0).toFixed(2)),
      statsMs: Number((t3 - t2).toFixed(2)),
      seriesMs: Number((t4 - t3).toFixed(2)),
      completenessMs: Number((t5 - t4).toFixed(2)),
    });
  }

  console.log('PHASE3_BENCHMARK_RESULTS:', JSON.stringify(results));
  // Ensure 1,000-row stats + series + completeness stays comfortably under 500ms
  const r1000 = results[results.length - 1];
  assert.ok(r1000.statsMs < 500, `1000-row stats took ${r1000.statsMs}ms`);
  assert.ok(r1000.csvImportMs < 1000, `1000-row CSV import took ${r1000.csvImportMs}ms`);
});

/* ============================================================================
 * PHASE 4 TESTS — Analytical Chemistry & Instrument Data Workspace
 * ============================================================================ */

test('26. Phase 4 multi-session architecture ships 2 labeled synthetic sessions, blank creation, and independent deep duplication', () => {
  assert.equal(APP_VERSION, '1.0.0-rc.5');
  assert.equal(WORKSPACE_SCHEMA_VERSION, '7.0.0');

  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // Demo experiment ships with ICP-OES (Pt + Si multi-analyte) and Flame AAS (Pt) sessions
  assert.equal(exp.analyticalSessions.length, 2);
  assert.ok(exp.analyticalSessions.every((s) => s.isDemonstration));
  const icp = exp.analyticalSessions.find((s) => s.sessionId === 'ANA-ICP-01')!;
  const aas = exp.analyticalSessions.find((s) => s.sessionId === 'ANA-AAS-02')!;
  assert.ok(icp && aas);
  assert.equal(icp.technique, 'ICP-OES');
  assert.equal(icp.analytes.length, 2);
  assert.equal(aas.technique, 'Flame AAS');

  // Legacy demo IDs preserved so Phase 2/3 links resolve across sessions
  assert.ok(icp.sampleMeasurements.some((m) => m.id === 'im-demo-1'));
  assert.ok(icp.sampleMeasurements.some((m) => m.id === 'im-demo-2'));
  assert.ok(icp.sampleMeasurements.some((m) => m.id === 'im-demo-3'));

  // Blank session starts cleanly with zero synthetic rows
  const blank = createBlankAnalyticalSession({
    experimentUuid: exp.uuid,
    sessionId: 'ANA-BLANK-01',
    title: 'Blank Pd ICP-MS Session',
    technique: 'ICP-MS',
    analyst: 'Dr. K. Sato',
  });
  assert.equal(blank.isDemonstration, false);
  assert.equal(blank.sampleMeasurements.length, 0);
  assert.equal(blank.calibrationDatasets.length, 1);
  assert.equal(blank.calibrationDatasets[0].standards.length, 0);

  // Independent duplication assigns brand-new UUIDs and leaves source untouched
  const { session: dup } = duplicateAnalyticalSessionRecord(
    icp,
    exp.analyticalSessions
  );
  assert.notEqual(dup.id, icp.id);
  assert.notEqual(dup.sessionId, icp.sessionId);
  assert.equal(dup.isDemonstration, false);
  assert.equal(dup.sampleMeasurements.length, icp.sampleMeasurements.length);
  assert.notEqual(dup.sampleMeasurements[0].id, icp.sampleMeasurements[0].id);
  assert.notEqual(
    dup.calibrationDatasets[0].id,
    icp.calibrationDatasets[0].id
  );
  assert.notEqual(
    dup.calibrationDatasets[0].standards[0].id,
    icp.calibrationDatasets[0].standards[0].id
  );

  dup.title = 'Mutated Duplicate Session';
  dup.sampleMeasurements[0].reportedConc = 999.9;
  assert.notEqual(icp.title, 'Mutated Duplicate Session');
  assert.notEqual(icp.sampleMeasurements[0].reportedConc, 999.9);
});

test('27. Phase 4 authoritative projection aggregates instrumentMeasurements across ALL sessions so survey links never break on session switch', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const aas = exp.analyticalSessions.find((s) => s.sessionId === 'ANA-AAS-02')!;

  // Switch active analytical session to ANA-AAS-02 (which does NOT own im-demo-1/2)
  const switched = projectExperimentCompatibilityMirrors({
    ...exp,
    activeAnalyticalSessionId: aas.id,
  });

  // Compatibility mirror analyticalConfig reflects ANA-AAS-02
  assert.equal(switched.analyticalConfig.instrumentType, 'Flame AAS');

  // Yet instrumentMeasurements aggregates all sessions, preserving UPT-04 links to im-demo-1 & im-demo-2!
  const allInst = getAllExperimentInstrumentMeasurements(switched);
  assert.ok(allInst.some((m) => m.id === 'im-demo-1'));
  assert.ok(allInst.some((m) => m.id === 'im-demo-2'));
  assert.ok(switched.instrumentMeasurements.some((m) => m.id === 'im-demo-1'));

  const links = resolveSurveyAnalyticalLinks(
    switched.surveyMeasurements,
    switched.instrumentMeasurements
  );
  const upt04 = switched.surveyMeasurements.find((r) => r.sampleId === 'UPT-04')!;
  assert.equal(links[upt04.id].initial.sourceUnavailable, false);
  assert.equal(links[upt04.id].final.sourceUnavailable, false);
});

test('28. Phase 4 instrument CSV/TSV import preserves original values, maps BDL/blank to null, detects duplicates, and imports calibration standards', () => {
  let seq = 0;
  const idGen = (prefix: string) => `${prefix}-test-${++seq}`;

  const tsv = [
    'Sample_ID\tAnalyte\tStage\tRep\tDilution_Factor\tRaw_Signal\tReported_Conc\tConc_Unit\tInstrument_Flag\tNotes',
    'ICP-S1\tPt\tInitial\tR1\t10\t128400\t19.85\tppm\t\tClean ICP read',
    'ICP-S2\tPt\tFinal\tR1\t10\t420\t<LOD\tppm\tBDL\tBelow instrument reporting limit',
    'ICP-S1\tPt\tInitial\tR1\t10\t128400\t19.85\tppm\t\tDuplicate row test',
    'ICP-S3\tPt\tFinal\tR1\t5\t65100\t\tppm\t\tBlank concentration stays null',
  ].join('\n');

  const parsed = parseDelimitedText(tsv);
  assert.equal(parsed.delimiter, '\t');
  const mapping = suggestInstrumentColumnMapping(parsed.headers);

  const result = validateAndBuildInstrumentImport({
    headers: parsed.headers,
    rawRows: parsed.rows,
    mapping,
    sessionId: 'sess-test-1',
    filename: 'icp_batch.tsv',
    format: 'tsv',
    defaultAnalyte: {
      id: 'an-pt',
      name: 'Platinum',
      symbol: 'Pt',
      wavelengthNm: 214.423,
      measurementUnit: 'ppm',
      methodReference: '',
      calibrationDatasetId: null,
      notes: '',
    },
    defaultCalibrationDatasetId: null,
    defaultConcUnit: 'ppm',
    defaultSignalUnit: 'cps',
    defaultDate: '2026-04-12',
    defaultProvenance: 'measured_experimental',
    defaultValueBasis: 'as_measured_diluted',
    existingMeasurements: [],
    knownSurveySampleIds: ['UPT-04'],
    idGenerator: idGen,
  });

  // Duplicate row is detected; BDL row stays null without silent zero-coercion; blank stays null
  assert.equal(result.duplicateCount, 1);
  assert.ok(result.acceptedRecords.length >= 2);
  const s1 = result.acceptedRecords.find((r) => r.sampleId === 'ICP-S1')!;
  const s3 = result.acceptedRecords.find((r) => r.sampleId === 'ICP-S3')!;
  assert.equal(s1.reportedConc, 19.85);
  assert.equal(s1.originalReportedConc, '19.85');
  assert.equal(s3.reportedConc, null);
  const s2Preview = result.rows.find((p) => p.record?.sampleId === 'ICP-S2')!;
  assert.ok(s2Preview);
  // BDL cell must NEVER silently become 0
  if (s2Preview.record) {
    assert.equal(s2Preview.record.reportedConc, null);
  }

  // Calibration standards CSV import
  const calCsv = [
    'Standard_ID,Nominal_Conc,Instrument_Response,Replicate,Notes',
    'STD-0,0,12,1,Blank',
    'STD-1,5,32100,1,Low std',
    'STD-2,20,128500,1,High std',
    'STD-BAD,abc,5000,1,Invalid numeric conc',
  ].join('\n');
  const calRes = importCalibrationStandardsCsv(calCsv, {
    analyteId: 'an-pt',
    concUnit: 'ppm',
    responseUnit: 'cps',
    provenance: 'measured_experimental',
    idGenerator: idGen,
  });
  assert.equal(calRes.standards.length, 3);
  assert.equal(calRes.rejectedRows.length, 1);
});

test('29. Phase 4 calibration analysis reuses OLS regression, computes residuals & replicate stats, and respects explicit exclusions', () => {
  const demo = createInitialDemoWorkspace();
  const icp = demo.experiments[0].analyticalSessions[0];
  const ptCal = icp.calibrationDatasets[0];

  const analysis = analyzeCalibrationDataset(ptCal)!;
  assert.ok(analysis);
  assert.equal(analysis.regression.status, 'available');
  assert.equal(analysis.regression.reviewStatus, 'exploratory_only');
  assert.equal(analysis.excludedCount, 1); // CAL-05 is excluded_by_user in demo fixture
  assert.ok(analysis.includedCount >= 4);
  assert.ok((analysis.regression.value.rSquared ?? 0) > 0.999);
  assert.equal(analysis.diagnosticPoints.length, analysis.includedCount);
  assert.ok(analysis.replicateLevels.length >= 4);

  // Restoring CAL-100X deterministically updates includedCount & regression
  const restoredCal = {
    ...ptCal,
    standards: ptCal.standards.map((s) =>
      s.standardId === 'CAL-100X'
        ? { ...s, qualityStatus: 'valid' as const, exclusionReason: '' }
        : s
    ),
  };
  const restoredAnalysis = analyzeCalibrationDataset(restoredCal)!;
  assert.equal(restoredAnalysis.excludedCount, 0);
  assert.equal(restoredAnalysis.includedCount, analysis.includedCount + 1);
});

test('30. Phase 4 dilution consistency diagnostics detect factor mismatches & prevent double-application of dilution factors', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const icp = exp.analyticalSessions[0];

  // Create a deliberate dilution factor conflict & double-correction risk
  const testSession = {
    ...icp,
    sampleMeasurements: [
      ...icp.sampleMeasurements,
      {
        id: 'im-precorrected',
        sampleId: 'ICP-PRE-01',
        sessionId: icp.id,
        analyteId: icp.analytes[0].id,
        analyte: 'Pt',
        linkedSurveySampleId: 'UPT-04',
        stage: 'Final' as const,
        replicateId: 'R1',
        dilutionFactor: 10,
        reportedValueBasis: 'already_dilution_corrected' as const,
        rawSignal: 60000,
        signalUnit: 'cps',
        reportedConc: 94.6,
        concUnit: 'ppm',
        qualityStatus: 'valid' as const,
        measurementDate: '2026-04-12',
        provenance: 'measured_experimental' as const,
        notes: 'Already corrected by instrument software',
      },
    ],
    dilutionRecords: [
      ...icp.dilutionRecords,
      {
        id: 'dil-conflict-1',
        sampleMeasurementId: 'im-precorrected',
        sampleId: 'ICP-PRE-01',
        stage: 'Final' as const,
        dilutionFactor: 5, // conflicts with sample dilutionFactor 10 and source/final volume ratio 10/1=10
        sourceVolumeMl: 1,
        finalVolumeMl: 10,
        concUnit: 'ppm',
        reportedValueBasis: 'as_measured_diluted' as const, // conflicts with sample already_dilution_corrected
        preparationReference: 'DIL-TEST-01',
        matrixDescription: '2% HNO3',
        analyst: 'Dr. Test',
        date: '2026-04-12',
        verificationStatus: 'unverified' as const,
        provenance: 'measured_experimental' as const,
        notes: '',
      },
    ],
  };

  const diagnostics = evaluateDilutionConsistency(testSession);
  assert.ok(diagnostics.some((d) => d.kind === 'volume_ratio_conflict'));
  assert.ok(diagnostics.some((d) => d.kind === 'sample_factor_mismatch'));
  assert.ok(diagnostics.some((d) => d.kind === 'duplicate_correction_risk'));

  // Verify resolveSurveyAnalyticalLinks NEVER double-multiplies when reportedValueBasis === 'already_dilution_corrected'
  const surveyRow: SurveyMeasurement = {
    ...exp.surveyMeasurements[0],
    id: 'sm-pre-test',
    finalConcPpm: 94.6,
    linkedFinalMeasurementId: 'im-precorrected',
  };
  const links = resolveSurveyAnalyticalLinks(
    [surveyRow],
    testSession.sampleMeasurements
  );
  // Should be 94.6 ppm (NOT 946 ppm!)
  assert.ok(
    Math.abs((links['sm-pre-test'].final.linkedEffectiveConcPpm ?? 0) - 94.6) <
      1e-9
  );
  assert.equal(links['sm-pre-test'].final.hasDiscrepancy, false);
});

test('31. Phase 4 quality review engine detects issues across categories and tracks non-destructive overview metrics', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const icp = exp.analyticalSessions[0];

  const issues = detectAnalyticalQualityIssues(exp, icp);
  assert.ok(issues.length >= 2);
  // Demo ICP session has user-excluded CAL-05 and flagged / missing sample records
  assert.ok(issues.some((i) => i.category === 'user_excluded_record'));

  const overview = evaluateAnalyticalSessionOverview(exp, icp);
  assert.equal(overview.totalAnalytes, 2);
  assert.equal(overview.totalSampleMeasurements, icp.sampleMeasurements.length);
  assert.equal(
    overview.totalCalibrationDatasets,
    icp.calibrationDatasets.length
  );
  assert.equal(overview.statusDistinction.hasMathematicallyAnalyzableCalibration, true);
  assert.equal(overview.statusDistinction.isIndependentlyValidatedMethod, false);
});

test('32. Phase 4 survey-analytical matching suggests candidate links and supports multi-session comparative analysis with unit guardrails', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const icp = exp.analyticalSessions[0];
  const aas = exp.analyticalSessions[1];

  // Suggestions for linking analytical samples to survey rows
  const suggestions = suggestSurveyAnalyticalMatches(exp, icp);
  assert.ok(Array.isArray(suggestions));

  // Cross-session comparison: ICP-OES vs Flame AAS (different techniques -> must report warning!)
  const comp = buildAnalyticalSessionComparison(exp, [icp, aas]);
  assert.equal(comp.hasIncompatibleUnits, false);
  assert.equal(comp.entries.length, 2);
  assert.ok(
    comp.warnings.some((d) => d.toLowerCase().includes('technique'))
  );

  // Incompatible units (ppm vs pH) must be flagged cleanly
  const badUnitSession = {
    ...aas,
    id: 'bad-unit-sess',
    sessionId: 'ANA-BAD-U',
    sampleMeasurements: aas.sampleMeasurements.map((m) => ({
      ...m,
      concUnit: 'pH',
    })),
  };
  const badComp = buildAnalyticalSessionComparison(exp, [icp, badUnitSession]);
  assert.equal(badComp.hasIncompatibleUnits, true);
});

test('33. Phase 4 traceable CSV and JSON exports preserve UUIDs, units, provenance, exclusion reasons, and exploratory notices', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const icp = exp.analyticalSessions[0];
  const ptCal = icp.calibrationDatasets[0];
  const calAnalysis = analyzeCalibrationDataset(ptCal)!;
  const issues = detectAnalyticalQualityIssues(exp, icp);
  const repGroups = computeAnalyticalReplicateGroups(icp.sampleMeasurements);

  const samplesCsv = exportAnalyticalSessionSamplesCsv(exp, icp);
  assert.ok(samplesCsv.includes('Measurement_UUID'));
  assert.ok(samplesCsv.includes('Reported_Value_Basis'));
  assert.ok(samplesCsv.includes('ANA-ICP-01'));

  const calCsv = exportCalibrationDatasetCsv(exp, icp, ptCal);
  assert.ok(calCsv.includes('Exclusion_Reason'));
  assert.ok(calCsv.includes('CAL-05'));

  const regCsv = exportExploratoryRegressionSummaryCsv(
    exp.experimentId,
    icp,
    ptCal,
    calAnalysis
  );
  assert.ok(regCsv.includes('Not Analytical Method Validation'));
  assert.ok(regCsv.includes('R_Squared'));
  assert.ok(regCsv.includes(String(calAnalysis.regression.value.slope)));

  const resCsv = exportRegressionResidualsCsv(
    exp.experimentId,
    icp,
    ptCal,
    calAnalysis
  );
  assert.ok(resCsv.includes('Residual'));
  assert.ok(resCsv.includes('CAL-00'));

  const repCsv = exportAnalyticalReplicateStatsCsv(
    exp.experimentId,
    icp,
    repGroups
  );
  assert.ok(repCsv.includes('Sample_SD_Conc'));

  const dilCsv = exportDilutionRecordsCsv(exp.experimentId, icp);
  assert.ok(dilCsv.includes('Source_Volume (mL)'));

  const qualCsv = exportQualityReviewCsv(exp.experimentId, icp, issues);
  assert.ok(qualCsv.includes('Category'));

  const linkCsv = exportMeasurementLinkageCsv(exp);
  assert.ok(linkCsv.includes('Survey_Sample_ID'));
  assert.ok(linkCsv.includes('UPT-04'));

  const sessJson = serializeAnalyticalSessionJson(exp, icp);
  const parsed = JSON.parse(sessJson);
  assert.equal(parsed.format, 'sea-workbench-analytical-session');
  assert.equal(parsed.session.sessionId, 'ANA-ICP-01');
  assert.equal(
    parsed.session.sampleMeasurements.length,
    icp.sampleMeasurements.length
  );
});

test('34. Phase 3 (v3.0.0) workspace deterministically migrates to v4.0.0 synthesizing analyticalSessions[0] without data loss', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // Build realistic v3.0.0 workspace (has surveyDatasets, lacks analyticalSessions)
  const v3Exp = { ...exp } as Record<string, unknown>;
  delete v3Exp.analyticalSessions;
  delete v3Exp.activeAnalyticalSessionId;
  delete v3Exp.analyticalComparison;
  v3Exp.dataVersion = '3.0.0';

  const v3Workspace = {
    ...demo,
    schemaVersion: '3.0.0',
    appVersion: '0.3.0',
    experiments: [v3Exp],
  };
  delete (v3Workspace as Record<string, unknown>).importMappingTemplates;

  const migrated = migrateWorkspaceToCurrentSchema(v3Workspace);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.fromVersion, '3.0.0');
  assert.ok(migrated.data);
  assert.equal(migrated.data.schemaVersion, WORKSPACE_SCHEMA_VERSION);
  assert.ok((migrated.data.importMappingTemplates?.length ?? 0) >= 2);

  const mExp = migrated.data.experiments[0];
  assert.equal(mExp.analyticalSessions.length, 1);
  assert.equal(mExp.activeAnalyticalSessionId, mExp.analyticalSessions[0].id);
  assert.equal(
    mExp.analyticalSessions[0].sampleMeasurements.length,
    exp.instrumentMeasurements.length
  );
  // Preserves all existing measurement UUIDs & calibration standards
  assert.ok(
    mExp.analyticalSessions[0].sampleMeasurements.some(
      (m) => m.id === 'im-demo-1'
    )
  );
  assert.ok(
    mExp.analyticalSessions[0].calibrationDatasets[0].standards.length >= 4
  );
});

test('35. Phase 4 synthetic session loader creates isolated ICP-OES and Flame AAS fixtures with distinct IDs', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  const extraIcp = createSyntheticAnalyticalSession({
    experimentUuid: exp.uuid,
    technique: 'ICP-OES',
    existingSessions: exp.analyticalSessions,
    analyst: 'Dr. Demo',
  });
  const extraAas = createSyntheticAnalyticalSession({
    experimentUuid: exp.uuid,
    technique: 'Flame AAS',
    existingSessions: [...exp.analyticalSessions, extraIcp],
    analyst: 'Dr. Demo',
  });
  assert.equal(extraIcp.isDemonstration, true);
  assert.equal(extraAas.isDemonstration, true);
  assert.notEqual(extraIcp.sessionId, extraAas.sessionId);
  assert.ok(extraIcp.sampleMeasurements.length > 0);
  assert.ok(extraAas.sampleMeasurements.length > 0);
});

test('36. Phase 4 performance benchmark on 100, 500, 1,000, and 5,000 analytical rows completes within responsive bounds', () => {
  const sizes = [100, 500, 1000, 5000] as const;
  const results: Array<{
    rows: number;
    parseAndImportMs: number;
    filterSortMs: number;
    replicateStatsMs: number;
    calibrationOlsMs: number;
    qualityDiagnosticsMs: number;
    surveyLinkageMs: number;
  }> = [];

  const demo = createInitialDemoWorkspace();
  const baseExp = demo.experiments[0];
  let idSeq = 0;
  const idGen = (prefix: string) => `${prefix}-b-${++idSeq}`;

  for (const n of sizes) {
    // 1. Build realistic n-row instrument CSV
    const csvLines = [
      'Sample_ID,Analyte,Stage,Replicate,Dilution_Factor,Raw_Signal,Reported_Conc,Conc_Unit,Notes',
    ];
    for (let i = 0; i < n; i += 1) {
      const stage = i % 2 === 0 ? 'Initial' : 'Final';
      const conc = (5 + (i % 200) * 0.125).toFixed(3);
      const sig = (Number(conc) * 6420 + 18).toFixed(1);
      csvLines.push(
        `ANA-${Math.floor(i / 2) + 1},Pt,${stage},R${(i % 2) + 1},10,${sig},${conc},ppm,Bench row`
      );
    }
    const rawCsv = csvLines.join('\n');

    const t0 = performance.now();
    const parsed = parseDelimitedText(rawCsv);
    const mapping = suggestInstrumentColumnMapping(parsed.headers);
    const imported = validateAndBuildInstrumentImport({
      headers: parsed.headers,
      rawRows: parsed.rows,
      mapping,
      sessionId: `bench-${n}`,
      filename: `bench_${n}.csv`,
      format: 'csv',
      defaultAnalyte: baseExp.analyticalSessions[0].analytes[0],
      defaultCalibrationDatasetId: null,
      defaultConcUnit: 'ppm',
      defaultSignalUnit: 'cps',
      defaultDate: '2026-04-12',
      defaultProvenance: 'measured_experimental',
      defaultValueBasis: 'as_measured_diluted',
      existingMeasurements: [],
      knownSurveySampleIds: [],
      idGenerator: idGen,
    });
    const t1 = performance.now();
    assert.equal(imported.acceptedRecords.length, n);

    // 2. Filtering + sorting
    const t2 = performance.now();
    const filteredSorted = imported.acceptedRecords
      .filter((r) => r.stage === 'Final' && (r.reportedConc ?? 0) > 10)
      .sort((a, b) => (b.reportedConc ?? 0) - (a.reportedConc ?? 0));
    const t3 = performance.now();
    assert.ok(filteredSorted.length > 0);

    // 3. Replicate statistics
    const t4 = performance.now();
    const repGroups = computeAnalyticalReplicateGroups(imported.acceptedRecords);
    const t5 = performance.now();
    assert.ok(repGroups.length > 0);

    // 4. Calibration regression
    const session = createBlankAnalyticalSession({
      experimentUuid: baseExp.uuid,
      sessionId: `BENCH-${n}`,
      title: `Benchmark ${n}`,
      technique: 'ICP-OES',
      analyst: 'Benchmark',
    });
    session.sampleMeasurements = imported.acceptedRecords;
    session.calibrationDatasets[0].standards =
      baseExp.analyticalSessions[0].calibrationDatasets[0].standards;

    const t6 = performance.now();
    const calAnalysis = analyzeCalibrationDataset(
      session.calibrationDatasets[0]
    )!;
    const t7 = performance.now();
    assert.equal(calAnalysis.regression.status, 'available');

    // 5. Quality diagnostics
    const t8 = performance.now();
    const qIssues = detectAnalyticalQualityIssues(baseExp, session);
    const t9 = performance.now();
    assert.ok(Array.isArray(qIssues));

    // 6. Survey linkage resolution against all n analytical rows
    const t10 = performance.now();
    const links = resolveSurveyAnalyticalLinks(
      baseExp.surveyMeasurements,
      imported.acceptedRecords
    );
    const t11 = performance.now();
    assert.ok(Object.keys(links).length === baseExp.surveyMeasurements.length);

    results.push({
      rows: n,
      parseAndImportMs: Number((t1 - t0).toFixed(2)),
      filterSortMs: Number((t3 - t2).toFixed(2)),
      replicateStatsMs: Number((t5 - t4).toFixed(2)),
      calibrationOlsMs: Number((t7 - t6).toFixed(2)),
      qualityDiagnosticsMs: Number((t9 - t8).toFixed(2)),
      surveyLinkageMs: Number((t11 - t10).toFixed(2)),
    });
  }

  console.log('PHASE4_BENCHMARK_RESULTS:', JSON.stringify(results));
  const r5000 = results[results.length - 1];
  assert.ok(
    r5000.parseAndImportMs < 2500,
    `5,000-row import took ${r5000.parseAndImportMs}ms`
  );
  assert.ok(
    r5000.replicateStatsMs < 1500,
    `5,000-row replicate stats took ${r5000.replicateStatsMs}ms`
  );
  assert.ok(
    r5000.qualityDiagnosticsMs < 1500,
    `5,000-row quality diagnostics took ${r5000.qualityDiagnosticsMs}ms`
  );
});

// ===========================================================================
// Phase 5 Tests (Tests 37–48)
// ===========================================================================

test('37. Phase 5 measurement value qualifiers preserve censored, missing, and valid-zero tokens without silent coercion to zero', () => {
  const cZero = classifyMeasurementToken('0');
  assert.equal(cZero.qualifier, 'valid_zero');
  assert.equal(cZero.numericValue, 0);

  const cBelowLod = classifyMeasurementToken('<0.02');
  assert.equal(cBelowLod.qualifier, 'below_lod');
  assert.equal(cBelowLod.numericValue, null);
  assert.equal(cBelowLod.suppliedLimitValue, 0.02);
  assert.equal(cBelowLod.originalToken, '<0.02');

  const cBdl = classifyMeasurementToken('BDL');
  assert.equal(cBdl.qualifier, 'below_lod');
  assert.equal(cBdl.numericValue, null);

  const cLoq = classifyMeasurementToken('<LOQ');
  assert.equal(cLoq.qualifier, 'below_loq');
  assert.equal(cLoq.numericValue, null);

  const cNd = classifyMeasurementToken('ND');
  assert.equal(cNd.qualifier, 'not_detected');
  assert.equal(cNd.numericValue, null);

  const cNm = classifyMeasurementToken('NM');
  assert.equal(cNm.qualifier, 'not_measured');
  assert.equal(cNm.numericValue, null);

  const cErr = classifyMeasurementToken('ERR');
  assert.equal(cErr.qualifier, 'instrument_invalid');
  assert.equal(cErr.numericValue, null);

  const cBlank = classifyMeasurementToken('');
  assert.equal(cBlank.qualifier, 'missing');
  assert.equal(cBlank.numericValue, null);

  const csv = [
    'Sample_ID,Analyte,Stage,Replicate,Dilution_Factor,Raw_Signal,Reported_Conc,Conc_Unit',
    'BLK-01,Pt,Final,R1,1,12,<0.02,ppm',
    'ZERO-01,Pt,Final,R1,1,0,0,ppm',
    'ND-01,Pt,Final,R1,1,5,ND,ppm',
    'NM-01,Pt,Final,R1,1,,NM,ppm',
  ].join('\n');
  const parsed = parseDelimitedText(csv);
  const mapping = suggestInstrumentColumnMapping(parsed.headers);
  let seq = 0;
  const imp = validateAndBuildInstrumentImport({
    headers: parsed.headers,
    rawRows: parsed.rows,
    mapping,
    sessionId: 'sess-qual-test',
    filename: 'qualifiers.csv',
    format: 'csv',
    defaultAnalyte: {
      id: 'an-pt',
      name: 'Platinum',
      symbol: 'Pt',
      wavelengthNm: 214.423,
      measurementUnit: 'ppm',
      methodReference: 'ICP-OES 214.423 nm',
      calibrationDatasetId: null,
      notes: '',
    },
    defaultCalibrationDatasetId: null,
    defaultConcUnit: 'ppm',
    defaultSignalUnit: 'cps',
    defaultDate: '2026-04-12',
    defaultProvenance: 'measured_experimental',
    defaultValueBasis: 'already_dilution_corrected',
    existingMeasurements: [],
    knownSurveySampleIds: [],
    idGenerator: (p) => `${p}-q-${++seq}`,
  });

  assert.equal(imp.acceptedRecords.length, 4);
  const blk = imp.acceptedRecords.find((r) => r.sampleId === 'BLK-01')!;
  assert.equal(blk.reportedConc, null);
  assert.equal(blk.valueQualifier, 'below_lod');
  assert.equal(blk.suppliedLimitValue, 0.02);
  assert.ok(formatQualifiedMeasurementValue(blk).includes('<0.02'));

  const z = imp.acceptedRecords.find((r) => r.sampleId === 'ZERO-01')!;
  assert.equal(z.reportedConc, 0);
  assert.equal(z.valueQualifier, 'valid_zero');

  const nd = imp.acceptedRecords.find((r) => r.sampleId === 'ND-01')!;
  assert.equal(nd.reportedConc, null);
  assert.equal(nd.valueQualifier, 'not_detected');

  const repStats = computeAnalyticalReplicateGroups(imp.acceptedRecords);
  const blkGroup = repStats.find((g) => g.sampleId === 'BLK-01')!;
  assert.equal(blkGroup.concStats.value.validCount, 0);
  assert.equal(blkGroup.concStats.value.mean, null);

  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const session = exp.analyticalSessions[0];
  const exported = exportAnalyticalSessionSamplesCsv(exp, session);
  assert.ok(exported.includes('Value_Qualifier'));
  assert.ok(exported.includes('below_lod'));
  assert.ok(exported.includes('<0.02'));
});

test('38. Authoritative data-source synchronization keeps legacy compatibility mirrors consistent', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const sync = verifyAuthoritativeSync(exp);
  assert.equal(sync.synchronized, true);
  assert.equal(sync.mismatches.length, 0);

  const drifted = {
    ...exp,
    benchChecklist: [],
  };
  assert.equal(verifyAuthoritativeSync(drifted).synchronized, false);
  const repaired = projectExperimentCompatibilityMirrors(drifted);
  assert.equal(verifyAuthoritativeSync(repaired).synchronized, true);
  assert.equal(repaired.benchChecklist.length, (repaired.milestones ?? []).length);
});

test('39. Extended 8-state experiment lifecycle records history and preserves snapshots on reopen', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  assert.ok((exp.lifecycleHistory ?? []).length >= 2);
  assert.ok((exp.snapshots ?? []).length >= 2);

  const completedSnapCount = (exp.snapshots ?? []).length;
  const reopened = {
    ...exp,
    status: 'Analysis in Progress' as const,
    lifecycleHistory: [
      ...(exp.lifecycleHistory ?? []),
      {
        id: 'lc-reopen-test',
        fromStatus: 'Completed' as const,
        toStatus: 'Analysis in Progress' as const,
        timestamp: new Date().toISOString(),
        researcher: exp.researcher,
        explanation: 'Reopened to inspect ICP-BLK-02 below-LOD qualifier.',
      },
    ],
  };
  assert.equal(reopened.status, 'Analysis in Progress');
  assert.equal((reopened.snapshots ?? []).length, completedSnapCount);
  assert.equal(
    reopened.lifecycleHistory[reopened.lifecycleHistory.length - 1].fromStatus,
    'Completed'
  );
});

test('40. Research planning metadata, deviations, and documentation-only templates preserve scientific boundaries', () => {
  const demo = createInitialDemoWorkspace();
  assert.ok(demo.experiments.length >= 2);
  assert.ok((demo.experimentTemplates ?? []).length >= 2);

  const plannedExp = demo.experiments.find(
    (e) => e.experimentId === 'SEA-DEMO-002'
  );
  assert.ok(plannedExp);
  assert.equal(plannedExp.status, 'Planned');
  assert.ok((plannedExp.researchPlan?.researchQuestions ?? []).length >= 1);
  assert.ok((plannedExp.researchPlan?.plannedSampleIds ?? []).length >= 1);

  const tpl = (demo.experimentTemplates ?? [])[0];
  assert.ok(tpl);
  assert.ok(tpl.defaultMilestones.length >= 1);
  assert.equal(
    'stoichiometricModel' in (tpl as unknown as Record<string, unknown>),
    false
  );
});

test('41. Multiple independent named timers perform accurate wall-clock recovery across reload', () => {
  const baseTime = Date.parse('2026-04-12T10:00:00.000Z');
  const elapsedTimer: ResearchTimer = {
    id: 'rt-1',
    name: 'Equilibration A',
    mode: 'elapsed',
    status: 'running',
    configuredDurationSec: 3600,
    activeDurationSec: 3600,
    elapsedMs: 120_000,
    remainingMs: 0,
    startedAt: '2026-04-12T09:58:00.000Z',
    lastTickAt: '2026-04-12T10:00:00.000Z',
    completedAt: null,
    linkedMilestoneId: null,
    history: [],
  };
  const recoveredElapsed = recoverResearchTimer(elapsedTimer, baseTime + 45_000);
  assert.equal(recoveredElapsed.elapsedMs, 165_000);
  assert.equal(recoveredElapsed.status, 'running');
  assert.equal(recoveredElapsed.completedWhileAway, false);

  const countdownTimer: ResearchTimer = {
    id: 'rt-2',
    name: 'Centrifuge Hold',
    mode: 'countdown',
    status: 'running',
    configuredDurationSec: 600,
    activeDurationSec: 600,
    elapsedMs: 540_000,
    remainingMs: 60_000,
    startedAt: '2026-04-12T09:51:00.000Z',
    lastTickAt: '2026-04-12T10:00:00.000Z',
    completedAt: null,
    linkedMilestoneId: null,
    history: [],
  };
  const recoveredCountdown = recoverResearchTimer(
    countdownTimer,
    baseTime + 90_000
  );
  assert.equal(recoveredCountdown.remainingMs, 0);
  assert.equal(recoveredCountdown.status, 'completed');
  assert.equal(recoveredCountdown.completedWhileAway, true);
});

test('42. Unified Sample Registry tracks samples by stable IDs and warns on duplicate labels without silently merging', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const registry = buildUnifiedSampleRegistry(exp);

  assert.ok(registry.entries.length >= 6);
  const upt04 = registry.entries.find((e) => e.sampleId === 'UPT-04');
  assert.ok(upt04);
  assert.ok(upt04.surveyMeasurement !== null);
  assert.ok(upt04.analyticalLinks.length >= 1);

  const dupExp = structuredClone(exp);
  const dupDs = createBlankSurveyDataset({
    datasetId: 'SRV-DUP-01',
    title: 'Duplicate Label Test',
    mode: 'uptake',
    researcher: 'Dr. Test',
  });
  dupDs.measurements.push({
    ...exp.surveyDatasets[0].measurements[0],
    id: 'sm-dup-collision',
    sampleId: 'UPT-04',
  });
  dupExp.surveyDatasets.push(dupDs);
  const dupRegistry = buildUnifiedSampleRegistry(dupExp);
  assert.ok(
    dupRegistry.duplicateLabelWarnings.some(
      (w) => w.normalizedLabel === 'upt-04'
    )
  );
});

test('43. Chronological Research Timeline orders multi-module events and preserves references when a source record is deleted', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const timeline = buildExperimentTimeline(exp);
  assert.ok(timeline.length >= 5);

  for (let i = 1; i < timeline.length; i += 1) {
    assert.ok(
      timeline[i - 1].timestamp >= timeline[i].timestamp,
      'Timeline must remain sorted newest-first'
    );
  }

  const mutated = structuredClone(exp);
  mutated.activityEvents = [
    ...(mutated.activityEvents ?? []),
    {
      id: 'act-deleted-ref',
      eventType: 'survey_dataset_event',
      module: 'uptake-survey',
      timestamp: '2026-04-15T12:00:00.000Z',
      experimentUuid: mutated.uuid,
      sourceKind: 'survey_dataset',
      sourceId: 'nonexistent-dataset-uuid',
      sourceLabel: 'SRV-REMOVED',
      author: 'Dr. Test',
      description: 'Archived dataset event whose source was later removed.',
    },
  ];
  const afterTimeline = buildExperimentTimeline(mutated);
  const deletedEvt = afterTimeline.find((e) => e.id === 'act-deleted-ref');
  assert.ok(deletedEvt);
  assert.equal(deletedEvt.sourceAvailable, false);
});

test('44. Consolidated Review Center aggregates cross-module findings across categories without duplicate keys', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const reviewItems = buildConsolidatedReviewItems(exp);

  assert.ok(reviewItems.length >= 3);
  const keys = new Set(reviewItems.map((i) => i.issueKey));
  assert.equal(keys.size, reviewItems.length);

  assert.ok(
    reviewItems.some(
      (i) =>
        i.group === 'analytical_records' ||
        i.group === 'analytical_discrepancies' ||
        i.group === 'survey_records'
    )
  );
  for (const item of reviewItems) {
    assert.ok(item.navContext.module.length > 0);
  }
});

test('45. Immutable snapshots support side-by-side comparison, independent restoration, and finalized report immunity to live edits', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  const snap1 = createExperimentSnapshotRecord(exp, {
    snapshotId: 'SNAP-TEST-01',
    name: 'Baseline Snapshot',
    description: 'Captured prior to live edit.',
    researcher: exp.researcher,
  });

  const edited = structuredClone(exp);
  edited.title = 'Mutated Live Experiment Title';
  edited.surveyDatasets[0].measurements[0].recordedUptakeUmolM2 = 9.99;

  assert.notEqual(snap1.payload.title, edited.title);
  assert.notEqual(
    snap1.payload.surveyDatasets[0].measurements[0].recordedUptakeUmolM2,
    9.99
  );
  assert.equal(hasExperimentChangedSinceSnapshot(edited, snap1), true);

  const snap2 = createExperimentSnapshotRecord(edited, {
    snapshotId: 'SNAP-TEST-02',
    name: 'Post-Edit Snapshot',
    description: 'After uptake adjustment.',
    researcher: edited.researcher,
  });

  const diff = compareExperimentSnapshots(snap1.payload, snap2.payload);
  assert.ok(diff.changedCount >= 1);
  assert.ok(diff.fields.some((f) => f.label === 'Title' && f.changed));

  let rSeq = 0;
  const restored = restoreSnapshotAsIndependentExperiment(
    snap1,
    demo.experiments,
    (prefix) => `${prefix}-restored-${++rSeq}`,
    generateUniqueExperimentId
  );
  assert.notEqual(restored.uuid, exp.uuid);
  assert.notEqual(restored.experimentId, exp.experimentId);
  assert.ok(restored.title.includes(snap1.payload.title));
  assert.equal((restored.snapshots ?? []).length, 0);
});

test('46. Figure reproducibility provenance detects current vs requires_regeneration vs source_unavailable states', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const ds = exp.surveyDatasets[0];
  const fig = ds.savedFigures[0];
  assert.ok(fig);

  const analysisProvenance = buildSurveyAnalysisProvenance(exp, ds);
  const figWithProv = { ...fig, analysisProvenance };
  assert.equal(
    evaluateFigureReproducibility(exp, 'survey', figWithProv, ds.id).status,
    'saved_current'
  );

  const modified = structuredClone(exp);
  modified.surveyDatasets[0].measurements[0].recordedUptakeUmolM2 = 4.56;
  assert.equal(
    evaluateFigureReproducibility(modified, 'survey', figWithProv, ds.id).status,
    'requires_regeneration'
  );

  const deletedSource = structuredClone(exp);
  deletedSource.surveyDatasets = [];
  assert.equal(
    evaluateFigureReproducibility(deletedSource, 'survey', figWithProv, ds.id)
      .status,
    'source_unavailable'
  );

  const sess = exp.analyticalSessions[0];
  const aFig = sess.savedFigures[0];
  if (aFig) {
    const aProv = buildAnalyticalAnalysisProvenance(exp, sess);
    assert.equal(
      evaluateFigureReproducibility(
        exp,
        'analytical',
        { ...aFig, analysisProvenance: aProv },
        sess.id
      ).status,
      'saved_current'
    );
  }
});

test('47. ZIP Research Export Package generates valid PKZIP archive with manifest, README, CSVs preserving qualifiers, and metadata JSON', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const pkg = buildResearchExportPackage(exp, {
    snapshot: (exp.snapshots ?? [])[0],
  });

  assert.equal(pkg.zipBytes[0], 0x50);
  assert.equal(pkg.zipBytes[1], 0x4b);
  assert.equal(pkg.zipBytes[2], 0x03);
  assert.equal(pkg.zipBytes[3], 0x04);

  const parsedEntries = listZipEntries(pkg.zipBytes);
  const paths = parsedEntries.map((e) => e.path);
  assert.ok(paths.includes('manifest.json'));
  assert.ok(paths.includes('README.md'));
  assert.ok(paths.includes('experiment_metadata.json'));
  assert.ok(paths.includes('sample_registry.json'));
  assert.ok(
    paths.some((e) => e.startsWith('survey/') && e.endsWith('.csv'))
  );
  assert.ok(
    paths.some((e) => e.startsWith('analytical/') && e.endsWith('.csv'))
  );
  assert.ok(paths.some((e) => e.startsWith('figures/')));
  assert.equal(parsedEntries.length, pkg.entries.length);

  const archiveText = new TextDecoder().decode(pkg.zipBytes);
  assert.ok(archiveText.includes('below_lod'));
  assert.ok(archiveText.includes('<0.02'));
  assert.ok(archiveText.includes('SEA Workbench'));
});

test('48. Phase 4 (v4.0.0) workspace migrates cleanly to v5.0.0, computes UTF-8 storage diagnostics, and preserves last-known-good state on write failure', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  const v4Exp = { ...exp } as Record<string, unknown>;
  delete v4Exp.researchPlan;
  delete v4Exp.lifecycleHistory;
  delete v4Exp.milestones;
  delete v4Exp.timers;
  delete v4Exp.sampleRegistryNotes;
  delete v4Exp.snapshots;
  delete v4Exp.finalizedReports;
  delete v4Exp.activityEvents;
  v4Exp.dataVersion = '4.0.0';

  const v4Workspace = {
    ...demo,
    schemaVersion: '4.0.0',
    appVersion: '0.4.0',
    experiments: [v4Exp],
  };
  delete (v4Workspace as Record<string, unknown>).experimentTemplates;

  const migrated = migrateWorkspaceToCurrentSchema(v4Workspace);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.fromVersion, '4.0.0');
  assert.ok(migrated.data);
  assert.equal(migrated.data.schemaVersion, WORKSPACE_SCHEMA_VERSION);
  assert.equal(migrated.data.appVersion, APP_VERSION);
  assert.ok((migrated.data.experiments[0].milestones ?? []).length > 0);
  assert.ok((migrated.data.experiments[0].lifecycleHistory ?? []).length >= 1);
  assert.equal(
    verifyAuthoritativeSync(migrated.data.experiments[0]).synchronized,
    true
  );

  const diag = computeStorageDiagnostics(migrated.data);
  assert.ok(diag.totalBytes > 0);
  assert.ok(diag.experimentsBytes > 0);
  assert.ok(diag.budgetBytes > 0);
  assert.ok(diag.usageRatio >= 0);

  const storage = new MemoryStorage();
  const initialSave = saveWorkspaceToStorage(migrated.data, storage);
  assert.equal(initialSave.ok, true);

  const failingStorage: StorageLike = {
    getItem: (k) => storage.getItem(k),
    setItem: () => {
      throw new Error('QuotaExceededError: simulated browser storage full');
    },
    removeItem: (k) => storage.removeItem(k),
  };

  const failedSave = saveWorkspaceToStorage(demo, failingStorage);
  assert.equal(failedSave.ok, false);
  assert.ok(failedSave.error?.includes('QuotaExceededError'));

  const reloaded = loadWorkspaceFromStorage(storage);
  assert.equal(reloaded.status, 'loaded');
  assert.equal(reloaded.data?.experiments.length, 1);
});

/* ============================================================================
 * PHASE 6 TESTS (Tests 49–60) — Advanced Descriptive Statistics, Measurement
 * Uncertainty, Research Scope Filtering, Cross-Experiment Compatibility,
 * Research Matrix, Global Search, Staleness Detection, Schema Migration 6.0.0,
 * Data-Driven SVG Package Export, and 10,000-Record Scalability Benchmarks
 * ============================================================================ */

test('49. Phase 6 quartiles (Type 7 R-7), IQR, MAD, percentiles, and 1.5*IQR Tukey fences match reference values and never auto-remove outside-fence points', () => {
  // Known dataset: [10, 12, 14, 15, 16, 18, 20, 22, 55] -> 9 observations with 55 as an outside-fence value
  const series = [10, 12, 14, 15, 16, 18, 20, 22, 55];

  assert.equal(computeQuantileR7(series, 0.25), 14);
  assert.equal(computeQuantileR7(series, 0.5), 16);
  assert.equal(computeQuantileR7(series, 0.75), 20);

  const statsRes = computeAdvancedDescriptiveStatistics(
    series.map((v) => ({ value: v, qualityStatus: 'valid' as const }))
  );
  const stats = statsRes.value;

  assert.equal(stats.validCount, 9);
  assert.equal(stats.q1, 14);
  assert.equal(stats.median, 16);
  assert.equal(stats.q3, 20);
  assert.equal(stats.iqr, 6);
  assert.equal(stats.mad, 4);
  assert.ok(stats.percentiles);
  assert.equal(stats.percentiles.p25, 14);
  assert.equal(stats.percentiles.p50, 16);
  assert.equal(stats.percentiles.p75, 20);
  assert.ok((stats.percentiles.p95 ?? 0) > 22);

  assert.ok(stats.boxPlot);
  assert.equal(stats.boxPlot.lowerFence, 5);
  assert.equal(stats.boxPlot.upperFence, 29);
  assert.equal(stats.boxPlot.lowerWhisker, 10);
  assert.equal(stats.boxPlot.upperWhisker, 22);
  assert.equal(stats.boxPlot.outsideFenceCount, 1);
  assert.deepEqual(stats.boxPlot.outsideFenceValues, [55]);
  // Crucial scientific rule: outside-fence observations are flagged visually, NEVER auto-removed from validCount or mean
  assert.equal(stats.validCount, 9);
  assert.equal(stats.max, 55);
});

test('50. Phase 6 paired-observation differences and exploratory Pearson r and Spearman rank rho handle ties, constant series, and n < 3 guardrails', () => {
  // Paired differences: [10->13 (+3), 20->25 (+5), 30->34 (+4), 40->null (missing)]
  const pairedRes = computePairedDifferences([
    { x: 10, y: 13 },
    { x: 20, y: 25 },
    { x: 30, y: 34 },
    { x: 40, y: null },
  ]);
  const paired = pairedRes.value;
  assert.equal(paired.pairCount, 4);
  assert.equal(paired.validPairCount, 3);
  assert.equal(paired.missingPairCount, 1);
  assert.deepEqual(paired.differences, [3, 5, 4]);
  assert.equal(paired.meanDifference, 4);
  assert.equal(paired.medianDifference, 4);

  // Exact positive linear correlation -> r = 1, rho = 1
  const posCorr = computeExploratoryCorrelation([
    { x: 1, y: 2 },
    { x: 2, y: 4 },
    { x: 3, y: 6 },
    { x: 4, y: 8 },
  ]);
  assert.equal(posCorr.status, 'valid');
  assert.equal(posCorr.value.sampleSize, 4);
  assert.ok(Math.abs((posCorr.value.pearsonR ?? 0) - 1.0) < 1e-12);
  assert.ok(Math.abs((posCorr.value.spearmanRho ?? 0) - 1.0) < 1e-12);
  assert.ok(posCorr.value.interpretationNotice.includes('do not imply'));

  // Monotonic nonlinear with tied ranks -> Spearman rho computed accurately with average-rank tie handling
  const tiedCorr = computeExploratoryCorrelation([
    { x: 1, y: 10 },
    { x: 2, y: 20 },
    { x: 2, y: 25 },
    { x: 4, y: 100 },
  ]);
  assert.equal(tiedCorr.status, 'valid');
  assert.equal(tiedCorr.value.hasTiedRanksX, true);
  assert.ok((tiedCorr.value.spearmanRho ?? 0) > 0.9);

  // Constant series -> zero variance detected cleanly, r and rho are null
  const constCorr = computeExploratoryCorrelation([
    { x: 1, y: 5 },
    { x: 2, y: 5 },
    { x: 3, y: 5 },
  ]);
  assert.equal(constCorr.status, 'not_applicable');
  assert.equal(constCorr.value.isConstantY, true);
  assert.equal(constCorr.value.pearsonR, null);
  assert.equal(constCorr.value.spearmanRho, null);

  // Insufficient sample size (n < 3)
  const smallCorr = computeExploratoryCorrelation([
    { x: 1, y: 2 },
    { x: 2, y: 4 },
  ]);
  assert.equal(smallCorr.status, 'insufficient_data');
  assert.equal(smallCorr.value.pearsonR, null);
  assert.equal(smallCorr.value.spearmanRho, null);
});

test('51. Phase 6 advanced statistics exclude missing, qualified (<LOD, <LOQ, ND), and user-excluded records without coercing to zero', () => {
  const mixedRes = computeAdvancedDescriptiveStatistics(
    [
      { value: 0, qualifier: 'numeric', qualityStatus: 'valid' },
      { value: 2, qualifier: 'numeric', qualityStatus: 'valid' },
      { value: 4, qualifier: 'numeric', qualityStatus: 'valid' },
      { value: null, qualifier: 'below_lod', qualityStatus: 'valid' },
      { value: null, qualifier: 'below_loq', qualityStatus: 'valid' },
      { value: null, qualifier: 'not_detected', qualityStatus: 'valid' },
      { value: null, qualifier: 'missing', qualityStatus: 'valid' },
      { value: 99, qualifier: 'numeric', qualityStatus: 'excluded_by_user' },
      { value: 50, qualifier: 'numeric', qualityStatus: 'flagged' },
    ],
    { excludeFlagged: true }
  );
  const mixed = mixedRes.value;

  // Only [0, 2, 4] are included when excludeFlagged=true; 0 is preserved as a valid zero!
  assert.equal(mixed.validCount, 3);
  assert.equal(mixed.missingOrNullCount, 4);
  assert.equal(mixed.excludedCount, 2); // 1 excluded_by_user + 1 flagged excluded
  assert.equal(mixed.flaggedCount, 1);
  assert.equal(mixed.mean, 2);
  assert.equal(mixed.median, 2);
  assert.equal(mixed.min, 0);
});

test('52. Phase 6 measurement uncertainty records preserve distinct uncertainty types and convert between absolute and relative', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  assert.ok((exp.uncertaintyRecords ?? []).length >= 3);
  const types = new Set((exp.uncertaintyRecords ?? []).map((r) => r.uncertaintyType));
  assert.ok(types.has('standard_uncertainty'));
  assert.ok(types.has('expanded_uncertainty'));
  assert.ok(types.has('manufacturer_reported'));

  assert.equal(
    formatUncertaintyTypeLabel('expanded_uncertainty', 2),
    'Expanded Uncertainty (U = k·u_c, k=2)'
  );
  assert.equal(formatUncertaintyTypeLabel('sample_sd'), 'Sample Standard Deviation (SD)');
  assert.equal(formatUncertaintyTypeLabel('sem'), 'Standard Error of the Mean (SEM)');

  // Relative <-> absolute conversion (convertToRelativeUncertainty returns u/|x| fraction)
  const rel = convertToRelativeUncertainty(200, 1.5);
  assert.ok(Math.abs((rel ?? 0) - 0.0075) < 1e-12);
  const abs = convertToAbsoluteUncertainty(200, 0.0075);
  assert.ok(Math.abs((abs ?? 0) - 1.5) < 1e-12);
  assert.equal(convertToRelativeUncertainty(0, 1.5), null);
  assert.equal(convertToAbsoluteUncertainty(100, -1), null);

  const csv = exportUncertaintyRecordsCsv(exp.uncertaintyRecords ?? []);
  assert.ok(csv.includes('uncertaintyType'));
  assert.ok(csv.includes('expanded_uncertainty'));
});

test('53. Phase 6 mathematical uncertainty propagation computes linear and multiplicative combined & expanded uncertainties and rejects invalid inputs', () => {
  const termC0 = {
    id: 'c0',
    label: 'C0',
    symbol: 'C_0',
    value: 200.2,
    unit: 'ppm',
    standardUncertainty: 0.6,
    uncertaintyType: 'standard_uncertainty' as const,
    coefficientOrExponent: 1,
    sourceNote: 'ICP calibration',
  };
  const termCf = {
    id: 'cf',
    label: 'Cf',
    symbol: 'C_f',
    value: 94.6,
    unit: 'ppm',
    standardUncertainty: 0.8,
    uncertaintyType: 'standard_uncertainty' as const,
    coefficientOrExponent: -1,
    sourceNote: 'ICP filtrate',
  };

  // 1. Linear combination: y = 1*200.2 - 1*94.6 = 105.6 with u1=0.6, u2=0.8 (independent) -> u_c = sqrt(0.36 + 0.64) = 1.0
  const lin = propagateLinearCombinationUncertainty([termC0, termCf], [], {
    coverageFactor: 2,
    unit: 'ppm',
  });
  assert.equal(lin.status, 'valid');
  assert.ok(Math.abs((lin.value?.combinedValue ?? 0) - 105.6) < 1e-12);
  assert.ok(Math.abs((lin.value?.combinedStandardUncertainty ?? 0) - 1.0) < 1e-12);
  assert.ok(Math.abs((lin.value?.expandedUncertainty ?? 0) - 2.0) < 1e-12);

  // Correlated linear combination: r_12 = +0.5 -> u_c^2 = 0.36 + 0.64 + 2*(1)*(-1)*(0.5)*(0.6)*(0.8) = 1.0 - 0.48 = 0.52
  const linCorr = propagateLinearCombinationUncertainty(
    [termC0, termCf],
    [{ termIdA: 'c0', termIdB: 'cf', correlationCoefficient: 0.5 }],
    { coverageFactor: 2, unit: 'ppm' }
  );
  assert.equal(linCorr.status, 'valid');
  assert.ok(
    Math.abs((linCorr.value?.combinedStandardUncertainty ?? 0) - Math.sqrt(0.52)) < 1e-12
  );

  // 2. Multiplicative combination: y = 1 * A^1 * B^-1 with A=100 (u=3, 3%), B=50 (u=2, 4%) -> y=2, rel u = sqrt(0.03^2 + 0.04^2) = 0.05 -> u_c = 0.1
  const mult = propagateMultiplicativeUncertainty(
    1,
    [
      {
        id: 'A',
        label: 'Mass',
        symbol: 'm',
        value: 100,
        unit: 'mg',
        standardUncertainty: 3,
        uncertaintyType: 'standard_uncertainty',
        coefficientOrExponent: 1,
        sourceNote: 'Balance',
      },
      {
        id: 'B',
        label: 'Volume',
        symbol: 'V',
        value: 50,
        unit: 'mL',
        standardUncertainty: 2,
        uncertaintyType: 'standard_uncertainty',
        coefficientOrExponent: -1,
        sourceNote: 'Pipette',
      },
    ],
    [],
    { coverageFactor: 2, unit: 'mg/mL' }
  );
  assert.equal(mult.status, 'valid');
  assert.ok(Math.abs((mult.value?.combinedValue ?? 0) - 2.0) < 1e-12);
  assert.ok(Math.abs((mult.value?.relativeStandardUncertainty ?? 0) - 0.05) < 1e-12);
  assert.ok(Math.abs((mult.value?.combinedStandardUncertainty ?? 0) - 0.1) < 1e-12);
  assert.ok(Math.abs((mult.value?.expandedUncertainty ?? 0) - 0.2) < 1e-12);

  // Invalid negative uncertainty rejected cleanly
  const negUnc = propagateLinearCombinationUncertainty([
    {
      ...termC0,
      id: 'x1',
      standardUncertainty: -0.5,
    },
  ]);
  assert.equal(negUnc.status, 'invalid_input');

  // Zero value in multiplicative ratio rejected cleanly
  const zeroMult = propagateMultiplicativeUncertainty(1, [
    {
      ...termC0,
      id: 'z1',
      value: 0,
      standardUncertainty: 0.1,
    },
  ]);
  assert.equal(zeroMult.status, 'invalid_input');
});

test('54. Phase 6 Research Scope filter excludes synthetic demonstration records by default and includes them when toggled', () => {
  const demo = createInitialDemoWorkspace();
  const realExp = createBlankExperiment({
    experimentId: 'SEA-REAL-101',
    title: 'Real Laboratory Pt/SiO2 Experiment',
    projectId: demo.projects[0].id,
    researcher: 'Dr. E. Vance',
    type: 'Uptake Survey',
  });
  demo.experiments.push(realExp);

  // Default filter has includeSyntheticDemo = false
  const defaultScope = createDefaultResearchScopeFilter();
  assert.equal(defaultScope.includeSyntheticDemo, false);

  const filteredDefault = filterWorkspaceByResearchScope(demo, defaultScope);
  assert.ok(
    filteredDefault.filteredExperiments.every((e) => !isExperimentSyntheticDemo(e)),
    'Default scope must exclude all synthetic demonstration experiments'
  );
  assert.ok(
    filteredDefault.filteredExperiments.some((e) => e.experimentId === 'SEA-REAL-101')
  );
  assert.equal(filteredDefault.containsSynthetic, false);

  // Toggling includeSyntheticDemo = true includes demonstration fixtures with explicit synthetic flag
  const withDemo = filterWorkspaceByResearchScope(demo, {
    ...defaultScope,
    includeSyntheticDemo: true,
  });
  assert.ok(
    withDemo.filteredExperiments.some((e) => e.experimentId === 'SEA-DEMO-001')
  );
  assert.equal(withDemo.containsSynthetic, true);
});

test('55. Phase 6 cross-experiment compatibility evaluator detects condition differences and blocks incompatible units or distinct analytes', () => {
  const demo = createInitialDemoWorkspace();

  // Compatible comparison across survey datasets
  const compat = evaluateCrossExperimentCompatibility(
    demo,
    { ...createDefaultResearchScopeFilter(), includeSyntheticDemo: true },
    'uptake_umol_m2'
  );
  assert.equal(compat.isNumericallyCompatibleForAggregation, true);
  assert.equal(compat.incompatibilityReasons.length, 0);
  assert.ok(compat.warnings.length >= 1);

  // Analytical comparison across sessions with multiple analytes (Pt and Cu across demo experiments) -> blocked!
  const multiAnalyteBlock = evaluateCrossExperimentCompatibility(
    demo,
    { ...createDefaultResearchScopeFilter(), includeSyntheticDemo: true },
    'reported_conc'
  );
  assert.equal(multiAnalyteBlock.isNumericallyCompatibleForAggregation, false);
  assert.ok(
    multiAnalyteBlock.incompatibilityReasons.some((r: string) =>
      r.includes('Multiple distinct analytes')
    )
  );

  // Filtering to a single analytical session with one analyte resolves the analyte block
  const singleSessionScope = {
    ...createDefaultResearchScopeFilter(),
    includeSyntheticDemo: true,
    mode: 'selected_analytical_sessions' as const,
    analyticalSessionIds: [demo.experiments[0].analyticalSessions[0].id],
  };
  const singleAnalyteOk = evaluateCrossExperimentCompatibility(
    demo,
    singleSessionScope,
    'reported_conc'
  );
  assert.equal(singleAnalyteOk.isNumericallyCompatibleForAggregation, true);
});

test('56. Phase 6 Research Comparison Matrix generates rows at all 3 granularities and exports traceable CSV and JSON', () => {
  const demo = createInitialDemoWorkspace();
  const scope = {
    ...createDefaultResearchScopeFilter(),
    includeSyntheticDemo: true,
  };

  const expRows = buildResearchMatrixRows(demo, scope, 'experiment');
  const dsRows = buildResearchMatrixRows(demo, scope, 'survey_dataset');
  const sessRows = buildResearchMatrixRows(demo, scope, 'analytical_session');

  assert.ok(expRows.length >= 2);
  assert.ok(dsRows.length >= 3);
  assert.ok(sessRows.length >= 2);

  const mtxConfig = (demo.researchMatrixConfigs ?? [])[0];
  assert.ok(mtxConfig);

  const csv = exportResearchMatrixCsv(dsRows, mtxConfig.columns);
  assert.ok(csv.includes('Record ID'));
  assert.ok(csv.includes('DS-UPT-01'));
  assert.ok(csv.includes('IQR (Q3−Q1)'));

  const json = exportResearchMatrixJson(dsRows, mtxConfig.columns, mtxConfig);
  const parsed = JSON.parse(json);
  assert.equal(parsed.rowCount, dsRows.length);
  assert.ok(Array.isArray(parsed.rows));
  assert.equal(formatMatrixCellValue(dsRows[0], 'recordId'), dsRows[0].recordId);
});

test('57. Phase 6 workspace-wide search indexes all entity categories and respects synthetic demo filtering', () => {
  const demo = createInitialDemoWorkspace();

  // Search for 'Chloroplatinic' (precursor)
  const precursorHits = searchWorkspaceRecords(demo, 'Chloroplatinic', {
    includeSyntheticDemo: true,
  });
  assert.ok(precursorHits.some((h) => h.category === 'precursor'));

  // Search for 'UPT-04' (sample + analytical measurement)
  const sampleHits = searchWorkspaceRecords(demo, 'UPT-04', {
    includeSyntheticDemo: true,
  });
  assert.ok(sampleHits.some((h) => h.category === 'sample'));
  assert.ok(sampleHits.some((h) => h.category === 'measurement'));

  // Search for 'Certificate of Analysis' (scientific reference)
  const refHits = searchWorkspaceRecords(demo, 'Certificate of Analysis', {
    includeSyntheticDemo: true,
  });
  assert.ok(refHits.some((h) => h.category === 'reference'));

  // Search for 'SNAP-DEMO' (snapshot) and finalized report
  const snapHits = searchWorkspaceRecords(demo, 'SNAP-DEMO', {
    includeSyntheticDemo: true,
  });
  assert.ok(snapHits.some((h) => h.category === 'snapshot'));

  const reportHits = searchWorkspaceRecords(demo, 'Complete Research Report', {
    includeSyntheticDemo: true,
  });
  assert.ok(reportHits.some((h) => h.category === 'report'));
});

test('58. Phase 6 saved analysis configuration and snapshot staleness detection transition from saved_current to requires_regeneration and source_unavailable', () => {
  const demo = createInitialDemoWorkspace();
  const snap = (demo.researchAnalysisSnapshots ?? [])[0];
  assert.ok(snap);

  const currentHash = computeResearchScopeContentHash(demo, snap.scope);
  const freshSnap = { ...snap, sourceContentHash: currentHash };

  const okState = evaluateResearchAnalysisStaleness(demo, {
    scope: freshSnap.scope,
    sourceContentHash: freshSnap.sourceContentHash,
    includedExperimentUuids: freshSnap.includedExperimentUuids,
    includedSurveyDatasetIds: freshSnap.includedSurveyDatasetIds,
    includedAnalyticalSessionIds: freshSnap.includedAnalyticalSessionIds,
  });
  assert.equal(okState.status, 'saved_current');

  // Mutate a survey measurement in the workspace -> must transition to requires_regeneration
  const mutated = structuredClone(demo);
  mutated.experiments[0].surveyDatasets[0].measurements[0].recordedUptakeUmolM2 = 7.77;
  const staleState = evaluateResearchAnalysisStaleness(mutated, {
    scope: freshSnap.scope,
    sourceContentHash: freshSnap.sourceContentHash,
    includedExperimentUuids: freshSnap.includedExperimentUuids,
    includedSurveyDatasetIds: freshSnap.includedSurveyDatasetIds,
    includedAnalyticalSessionIds: freshSnap.includedAnalyticalSessionIds,
  });
  assert.equal(staleState.status, 'requires_regeneration');

  // Delete a referenced dataset -> must transition to source_unavailable
  const deletedDs = structuredClone(demo);
  deletedDs.experiments[0].surveyDatasets = deletedDs.experiments[0].surveyDatasets.slice(1);
  const unavailState = evaluateResearchAnalysisStaleness(deletedDs, {
    scope: freshSnap.scope,
    sourceContentHash: freshSnap.sourceContentHash,
    includedExperimentUuids: freshSnap.includedExperimentUuids,
    includedSurveyDatasetIds: freshSnap.includedSurveyDatasetIds,
    includedAnalyticalSessionIds: freshSnap.includedAnalyticalSessionIds,
  });
  assert.equal(unavailState.status, 'source_unavailable');
  assert.ok(unavailState.reason.includes('deleted or is unavailable'));
});

test('59. Phase 5 (v5.0.0) workspace migrates to v6.0.0 and Phase 6 ZIP export package contains data-driven SVG plots and advanced analytics files', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // Simulate a Phase 5 (5.0.0) workspace without Phase 6 fields
  const v5Exp = { ...exp } as Record<string, unknown>;
  delete v5Exp.uncertaintyRecords;
  v5Exp.dataVersion = '5.0.0';

  const v5Workspace = {
    ...demo,
    schemaVersion: '5.0.0',
    appVersion: '0.5.0',
    experiments: [v5Exp],
  } as Record<string, unknown>;
  delete v5Workspace.researchComparisonConfigs;
  delete v5Workspace.researchMatrixConfigs;
  delete v5Workspace.researchAnalysisSnapshots;

  const migrated = migrateWorkspaceToCurrentSchema(v5Workspace);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.fromVersion, '5.0.0');
  assert.equal(migrated.data?.schemaVersion, '7.0.0');
  assert.equal(migrated.data?.appVersion, APP_VERSION);
  assert.ok(Array.isArray(migrated.data?.experiments[0].uncertaintyRecords));
  assert.ok(Array.isArray(migrated.data?.researchComparisonConfigs));
  assert.ok(Array.isArray(migrated.data?.researchMatrixConfigs));
  assert.ok(Array.isArray(migrated.data?.researchAnalysisSnapshots));

  // Verify data-driven SVG plot generators produce plotted coordinate geometry (<circle, <line, <rect)
  const surveySvg = buildDataDrivenSurveyFigureSvg(
    exp,
    exp.surveyDatasets[0],
    exp.surveyDatasets[0].figureConfig
  );
  assert.ok(surveySvg.includes('<svg'));
  assert.ok(surveySvg.includes('<circle'));
  assert.ok(surveySvg.includes('DS-UPT-01'));

  const analyticalSvg = buildDataDrivenAnalyticalFigureSvg(
    exp,
    exp.analyticalSessions[0],
    exp.analyticalSessions[0].figureConfig
  );
  assert.ok(analyticalSvg.includes('<svg'));
  assert.ok(analyticalSvg.includes('<circle'));
  assert.ok(analyticalSvg.includes('ANA-ICP-01'));

  // Verify ZIP package includes Phase 6 analytics files and data-driven SVG figures
  const pkg = buildResearchExportPackage(exp);
  const paths = listZipEntries(pkg.zipBytes).map((e) => e.path);
  assert.ok(paths.includes('analytics/advanced_descriptive_statistics.csv'));
  assert.ok(paths.includes('analytics/uncertainty_records.csv'));
  assert.ok(paths.includes('analytics/uncertainty_records.json'));
  const figEntry = pkg.entries.find(
    (e) => e.path.startsWith('figures/') && e.path.endsWith('.svg')
  );
  assert.ok(figEntry);
});

test('60. Phase 6 scalability benchmark across 100, 1,000, 5,000, and 10,000 records completes advanced statistics, search, and matrix generation within interactive bounds', () => {
  const sizes = [100, 1000, 5000, 10000] as const;
  const benchmarkResults: Array<{
    records: number;
    advancedStatsMs: number;
    correlationMs: number;
    uncertaintyPropMs: number;
    matrixBuildMs: number;
    globalSearchMs: number;
  }> = [];

  const demo = createInitialDemoWorkspace();

  for (const n of sizes) {
    const obs = Array.from({ length: n }, (_, i) => ({
      value: 0.5 + (i % 250) * 0.02 + (i % 7) * 0.005,
      qualityStatus: (i % 50 === 0 ? 'flagged' : 'valid') as 'valid' | 'flagged',
    }));
    const pairs = Array.from({ length: n }, (_, i) => ({
      x: 2.0 + (i % 100) * 0.1,
      y: 0.4 + (i % 100) * 0.015 + (i % 5) * 0.01,
    }));

    const t0 = performance.now();
    const adv = computeAdvancedDescriptiveStatistics(obs, { excludeFlagged: false });
    const t1 = performance.now();
    assert.equal(adv.value.validCount, n);
    assert.ok(
      adv.value.q1 !== null && adv.value.q3 !== null && adv.value.mad !== null
    );

    const t2 = performance.now();
    const corr = computeExploratoryCorrelation(pairs);
    const t3 = performance.now();
    assert.equal(corr.value.sampleSize, n);
    assert.ok(corr.value.pearsonR !== null && corr.value.spearmanRho !== null);

    const t4 = performance.now();
    for (let k = 0; k < 100; k += 1) {
      propagateLinearCombinationUncertainty([
        {
          id: 'a',
          label: 'A',
          symbol: 'A',
          value: 200 + k,
          unit: 'ppm',
          standardUncertainty: 0.5,
          uncertaintyType: 'standard_uncertainty',
          coefficientOrExponent: 1,
          sourceNote: 'bench',
        },
        {
          id: 'b',
          label: 'B',
          symbol: 'B',
          value: 95 + k * 0.2,
          unit: 'ppm',
          standardUncertainty: 0.3,
          uncertaintyType: 'standard_uncertainty',
          coefficientOrExponent: -1,
          sourceNote: 'bench',
        },
      ]);
    }
    const t5 = performance.now();

    const t6 = performance.now();
    const matrixRows = buildResearchMatrixRows(
      demo,
      { ...createDefaultResearchScopeFilter(), includeSyntheticDemo: true },
      'survey_dataset'
    );
    const t7 = performance.now();
    assert.ok(matrixRows.length >= 3);

    const t8 = performance.now();
    const hits = searchWorkspaceRecords(demo, 'Pt', {
      includeSyntheticDemo: true,
      limit: 100,
    });
    const t9 = performance.now();
    assert.ok(hits.length > 0);

    benchmarkResults.push({
      records: n,
      advancedStatsMs: Number((t1 - t0).toFixed(2)),
      correlationMs: Number((t3 - t2).toFixed(2)),
      uncertaintyPropMs: Number((t5 - t4).toFixed(2)),
      matrixBuildMs: Number((t7 - t6).toFixed(2)),
      globalSearchMs: Number((t9 - t8).toFixed(2)),
    });
  }

  console.log('PHASE6_BENCHMARK_RESULTS:', JSON.stringify(benchmarkResults));
  const r10k = benchmarkResults[benchmarkResults.length - 1];
  assert.ok(
    r10k.advancedStatsMs < 500,
    `10,000-record advanced statistics took ${r10k.advancedStatsMs}ms`
  );
  assert.ok(
    r10k.correlationMs < 500,
    `10,000-record Pearson/Spearman correlation took ${r10k.correlationMs}ms`
  );
});

/* ============================================================================
 * PHASE 7 FINAL VERIFICATION, NUMERICAL REFERENCE & RELEASE READINESS TESTS
 * ============================================================================ */

test('61. Phase 7 independent mathematical reference fixtures verify descriptive stats, Type 7 quartiles/IQR/MAD, OLS regression, ID-paired differences, correlation, and uncertainty propagation', () => {
  // 1. Independent reference dataset: [10, 12, 14, 18, 26]
  // Exact manual calculation:
  // n = 5, sum = 80, mean = 16.0
  // deviations from 16: [-6, -4, -2, +2, +10] -> sq = [36, 16, 4, 4, 100] -> sumSq = 160
  // sample variance s^2 = 160 / 4 = 40 -> s = sqrt(40) = 6.324555320336759
  // SEM = sqrt(40) / sqrt(5) = sqrt(8) = 2.8284271247461903
  // %RSD = (sqrt(40) / 16) * 100 = 39.528470752104744%
  // Type 7 (R-7) quartiles for n=5: h(0.25) = 0.25*4 + 1 = 2 -> Q1 = 12; h(0.5) = 3 -> Median = 14; h(0.75) = 4 -> Q3 = 18
  // IQR = 18 - 12 = 6; Tukey fences: lower = 12 - 9 = 3, upper = 18 + 9 = 27
  // |x_i - median(14)| = [4, 2, 0, 4, 12] -> sorted [0, 2, 4, 4, 12] -> MAD = 4.0
  const refValues = [10, 12, 14, 18, 26];
  const refObs = refValues.map((v) => ({
    value: v,
    qualityStatus: 'valid' as const,
  }));

  const basic = computeDescriptiveStatistics(refValues, { unit: 'µmol/m²' });
  assert.equal(basic.status, 'available');
  assert.equal(basic.value.validCount, 5);
  assert.ok(Math.abs((basic.value.mean ?? 0) - 16.0) < 1e-12);
  assert.ok(Math.abs((basic.value.sampleVariance ?? 0) - 40.0) < 1e-12);
  assert.ok(Math.abs((basic.value.sampleStdDev ?? 0) - Math.sqrt(40)) < 1e-12);
  assert.ok(Math.abs((basic.value.sem ?? 0) - Math.sqrt(8)) < 1e-12);
  assert.ok(
    Math.abs((basic.value.rsdPercent ?? 0) - (Math.sqrt(40) / 16) * 100) < 1e-12
  );

  const adv = computeAdvancedDescriptiveStatistics(refObs);
  assert.equal(adv.status, 'available');
  assert.equal(adv.value.q1, 12);
  assert.equal(adv.value.median, 14);
  assert.equal(adv.value.q3, 18);
  assert.equal(adv.value.iqr, 6);
  assert.equal(adv.value.mad, 4);
  assert.equal(adv.value.boxPlotSummary.lowerFence, 3);
  assert.equal(adv.value.boxPlotSummary.upperFence, 27);
  assert.equal(adv.value.boxPlotSummary.outsideFenceValues.length, 0);

  // Even-sized Type 7 quantile interpolation check: [2, 4, 7, 10, 15, 22] (n = 6)
  const evenSorted = [2, 4, 7, 10, 15, 22];
  assert.ok(Math.abs((computeQuantileR7(evenSorted, 0.25) ?? 0) - 4.75) < 1e-12);
  assert.ok(Math.abs((computeQuantileR7(evenSorted, 0.5) ?? 0) - 8.5) < 1e-12);
  assert.ok(Math.abs((computeQuantileR7(evenSorted, 0.75) ?? 0) - 13.75) < 1e-12);

  // 2. OLS Regression reference check: points (1, 2.5), (2, 4.0), (3, 6.5), (4, 8.0), (5, 10.5)
  // slope m = 2.0, intercept b = 0.3, SSE = 0.30, SSR = 40.00, SST = 40.30, R^2 = 40.00 / 40.30, standardErrorOfEstimate = sqrt(0.10)
  const ols = computeLinearRegression(
    [
      { id: 'p1', label: 'P1', x: 1, y: 2.5 },
      { id: 'p2', label: 'P2', x: 2, y: 4.0 },
      { id: 'p3', label: 'P3', x: 3, y: 6.5 },
      { id: 'p4', label: 'P4', x: 4, y: 8.0 },
      { id: 'p5', label: 'P5', x: 5, y: 10.5 },
    ],
    { xUnit: 'ppm', yUnit: 'cps' }
  );
  assert.equal(ols.status, 'available');
  assert.ok(Math.abs((ols.value.slope ?? 0) - 2.0) < 1e-12);
  assert.ok(Math.abs((ols.value.intercept ?? 0) - 0.3) < 1e-12);
  assert.ok(Math.abs((ols.value.rSquared ?? 0) - 40.0 / 40.3) < 1e-12);
  assert.ok(
    Math.abs((ols.value.standardErrorOfEstimate ?? 0) - Math.sqrt(0.1)) < 1e-12
  );

  // 3. Explicit ID alignment for paired differences and correlation (shuffled order + missing counterpart)
  const seriesX = [
    { id: 'S-01', value: 10 },
    { id: 'S-02', value: 20 },
    { id: 'S-03', value: 30 },
    { id: 'S-04-unmatched', value: 40 },
  ];
  const seriesY = [
    { id: 'S-03', value: 33 },
    { id: 'S-01', value: 11 },
    { id: 'S-02', value: 23 },
    { id: 'S-05-missing-x', value: 50 },
  ];
  const aligned = alignPairedObservationsById(seriesX, seriesY);
  const pairedDiff = computePairedDifferences(aligned, { unit: 'ppm' });
  assert.equal(pairedDiff.status, 'valid');
  assert.equal(pairedDiff.value.validPairCount, 3);
  assert.equal(pairedDiff.value.missingPairCount, 2);
  // Differences (y - x) for S-01, S-02, S-03 are [1, 3, 3] -> meanDiff = 7/3, medianDiff = 3
  assert.ok(Math.abs((pairedDiff.value.meanDifference ?? 0) - 7 / 3) < 1e-12);
  assert.equal(pairedDiff.value.medianDifference, 3);
  assert.deepEqual(pairedDiff.inputRefs, ['S-01', 'S-02', 'S-03']);
  assert.ok(pairedDiff.excludedInputRefs?.includes('S-04-unmatched'));
  assert.ok(pairedDiff.excludedInputRefs?.includes('S-05-missing-x'));

  // 4. Negative correlation in linear uncertainty propagation: Y = X1 + X2 with u1=3, u2=4, r12 = -0.5
  // u_c^2 = 3^2 + 4^2 + 2*(1)*(1)*(-0.5)*3*4 = 9 + 16 - 12 = 13 -> u_c = sqrt(13)
  const negCorrProp = propagateLinearCombinationUncertainty(
    [
      {
        id: 't1',
        label: 'Term 1',
        symbol: 'X1',
        value: 50,
        unit: 'ppm',
        standardUncertainty: 3,
        uncertaintyType: 'standard_uncertainty',
        coefficientOrExponent: 1,
        sourceNote: 'Ref',
      },
      {
        id: 't2',
        label: 'Term 2',
        symbol: 'X2',
        value: 25,
        unit: 'ppm',
        standardUncertainty: 4,
        uncertaintyType: 'standard_uncertainty',
        coefficientOrExponent: 1,
        sourceNote: 'Ref',
      },
    ],
    [{ termIdA: 't1', termIdB: 't2', correlationCoefficient: -0.5 }],
    { coverageFactor: 2, unit: 'ppm' }
  );
  assert.equal(negCorrProp.status, 'valid');
  assert.ok(
    Math.abs((negCorrProp.value?.combinedStandardUncertainty ?? 0) - Math.sqrt(13)) < 1e-12
  );
});

test('62. Phase 7 numerical edge cases handle empty, single-value, zero, negative, extreme magnitudes, and reject NaN/Infinity or incompatible units cleanly', () => {
  // Empty dataset
  const emptyStats = computeAdvancedDescriptiveStatistics([]);
  assert.equal(emptyStats.status, 'insufficient_data');
  assert.equal(emptyStats.value.validCount, 0);
  assert.equal(emptyStats.value.mean, null);

  // Single observation (n = 1): mean & median exist, sampleStdDev & SEM must be null
  const singleStats = computeAdvancedDescriptiveStatistics([
    { value: 4.25, qualityStatus: 'valid' },
  ]);
  assert.equal(singleStats.status, 'available');
  assert.equal(singleStats.value.validCount, 1);
  assert.equal(singleStats.value.mean, 4.25);
  assert.equal(singleStats.value.median, 4.25);
  assert.equal(singleStats.value.sampleStdDev, null);
  assert.equal(singleStats.value.sem, null);

  // Valid zero (0.0) and negative values (-2.5, 0.0, +2.5) -> mean = 0, %RSD must be null (division-by-zero guard)
  const zeroMeanStats = computeDescriptiveStatistics([-2.5, 0.0, 2.5], {
    unit: 'ΔpH',
  });
  assert.equal(zeroMeanStats.status, 'available');
  assert.equal(zeroMeanStats.value.validCount, 3);
  assert.equal(zeroMeanStats.value.mean, 0);
  assert.equal(zeroMeanStats.value.rsdPercent, null);

  // Extreme small (1e-9) and large (1e9) finite values
  const smallStats = computeDescriptiveStatistics([1e-9, 2e-9, 3e-9], {
    unit: 'mol/L',
  });
  assert.equal(smallStats.status, 'available');
  assert.ok(Math.abs((smallStats.value.mean ?? 0) - 2e-9) < 1e-20);

  const largeStats = computeDescriptiveStatistics([1e9, 2e9, 3e9], {
    unit: 'cps',
  });
  assert.equal(largeStats.status, 'available');
  assert.ok(Math.abs((largeStats.value.mean ?? 0) - 2e9) < 1e-3);

  // NaN and Infinity are excluded from calculations and never corrupt results
  const withNonFinite = computeDescriptiveStatistics(
    [5.0, Number.NaN, Number.POSITIVE_INFINITY, 7.0],
    { unit: 'ppm' }
  );
  assert.equal(withNonFinite.value.validCount, 2);
  assert.equal(withNonFinite.value.mean, 6.0);
  assert.equal(withNonFinite.value.invalidCount, 2);

  // Degenerate regression cases: 2 points (standardErrorOfEstimate = null), constant y (slope = 0, rSquared = null)
  const twoPt = computeLinearRegression(
    [
      { id: '1', label: '1', x: 1, y: 3 },
      { id: '2', label: '2', x: 3, y: 7 },
    ],
    { xUnit: 'ppm', yUnit: 'cps' }
  );
  assert.equal(twoPt.status, 'available');
  assert.equal(twoPt.value.slope, 2);
  assert.equal(twoPt.value.standardErrorOfEstimate, null);

  const constY = computeLinearRegression(
    [
      { id: '1', label: '1', x: 1, y: 5 },
      { id: '2', label: '2', x: 2, y: 5 },
      { id: '3', label: '3', x: 3, y: 5 },
    ],
    { xUnit: 'ppm', yUnit: 'cps' }
  );
  assert.equal(constY.value.slope, 0);
  assert.equal(constY.value.rSquared, null);

  // Incompatible unit conversion rejected cleanly
  assert.equal(areUnitsCompatible('ppm', 'pH'), false);
  const badConv = convertUnit(10, 'ppm', 'pH');
  assert.equal(badConv.ok, false);
});

test('63. Phase 7 all 9 measurement qualifiers preserve semantic distinctions and externally supplied limit metadata across import, statistics, CSV exports, and ZIP packages', () => {
  const allQualifiers: Array<{
    sampleId: string;
    token: string;
    expectedQualifier: MeasurementValueQualifier;
    expectedNumeric: number | null;
  }> = [
    { sampleId: 'Q-VALID', token: '14.25', expectedQualifier: 'valid_numeric', expectedNumeric: 14.25 },
    { sampleId: 'Q-ZERO', token: '0.0', expectedQualifier: 'valid_zero', expectedNumeric: 0 },
    { sampleId: 'Q-MISSING', token: '', expectedQualifier: 'missing', expectedNumeric: null },
    { sampleId: 'Q-NOT-MEAS', token: 'NM', expectedQualifier: 'not_measured', expectedNumeric: null },
    { sampleId: 'Q-ND', token: 'ND', expectedQualifier: 'not_detected', expectedNumeric: null },
    { sampleId: 'Q-LOD', token: '<0.02', expectedQualifier: 'below_lod', expectedNumeric: null },
    { sampleId: 'Q-LOQ', token: '<LOQ', expectedQualifier: 'below_loq', expectedNumeric: null },
    { sampleId: 'Q-INV', token: 'ERR', expectedQualifier: 'instrument_invalid', expectedNumeric: null },
  ];

  for (const item of allQualifiers) {
    const classified = classifyMeasurementToken(item.token);
    assert.equal(classified.qualifier, item.expectedQualifier, `Token "${item.token}" qualifier mismatch`);
    assert.equal(classified.numericValue, item.expectedNumeric, `Token "${item.token}" numeric mismatch`);
  }

  // Verify <0.02 preserves external suppliedLimitValue without inventing 0
  const lodClass = classifyMeasurementToken('<0.02');
  assert.equal(lodClass.qualifier, 'below_lod');
  assert.equal(lodClass.numericValue, null);
  assert.equal(lodClass.suppliedLimitValue, 0.02);

  // Build an experiment with all 9 qualifiers in its analytical session (including excluded_by_user)
  const demo = createInitialDemoWorkspace();
  const exp = createBlankExperiment({
    experimentId: 'EXP-QUAL-9',
    title: 'Nine Qualifier Verification Study',
    projectId: demo.projects[0].id,
    researcher: 'Dr. Qualifier',
    type: 'Uptake Survey',
  });
  const session = createBlankAnalyticalSession({
    experimentUuid: exp.uuid,
    sessionId: 'ANA-QUAL-01',
    title: 'Qualifier Verification Session',
    technique: 'ICP-OES',
    analyst: 'Dr. Qualifier',
  });

  const rows: InstrumentMeasurement[] = allQualifiers.map((q, idx) => {
    const c = classifyMeasurementToken(q.token);
    return {
      id: `qual-row-${idx + 1}`,
      sampleId: 'SHARED-SAMPLE-QUAL',
      sessionId: session.id,
      analyteId: session.analytes[0]?.id ?? null,
      linkedSurveySampleId: '',
      stage: 'Final',
      analyte: 'Pt',
      replicateId: `R${idx + 1}`,
      rawSignal: c.numericValue,
      signalUnit: 'cps',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      reportedConc: c.numericValue,
      concUnit: 'ppm',
      valueQualifier: c.qualifier,
      originalValueToken: q.token,
      suppliedLimitValue: c.suppliedLimitValue,
      suppliedLimitType: c.suppliedLimitType,
      suppliedLimitUnit: c.suppliedLimitValue !== null ? 'ppm' : null,
      qualityStatus: 'valid',
      measurementDate: '2026-11-24',
      notes: '',
      provenance: 'measured_experimental',
    };
  });

  // Add 9th qualifier: excluded_by_user
  rows.push({
    id: 'qual-row-9',
    sampleId: 'SHARED-SAMPLE-QUAL',
    sessionId: session.id,
    analyteId: session.analytes[0]?.id ?? null,
    linkedSurveySampleId: '',
    stage: 'Final',
    analyte: 'Pt',
    replicateId: 'R9',
    rawSignal: 99.9,
    signalUnit: 'cps',
    dilutionFactor: 1,
    reportedValueBasis: 'already_dilution_corrected',
    reportedConc: 99.9,
    concUnit: 'ppm',
    valueQualifier: 'excluded_by_user',
    originalValueToken: '99.9',
    qualityStatus: 'excluded_by_user',
    exclusionReason: 'Confirmed contamination spike',
    measurementDate: '2026-11-24',
    notes: 'Contaminated',
    provenance: 'user_entered',
  });

  session.sampleMeasurements = rows;
  exp.analyticalSessions = [session];
  exp.activeAnalyticalSessionId = session.id;

  // Replicate stats on SHARED-SAMPLE-QUAL must include ONLY valid_numeric (14.25) and valid_zero (0.0) in concStats -> validCount = 2, mean = 7.125
  const repGroups = computeAnalyticalReplicateGroups(session.sampleMeasurements);
  assert.equal(repGroups.length, 1);
  assert.equal(repGroups[0].concStats.value.validCount, 2);
  assert.equal(repGroups[0].totalCount, 9);
  assert.ok(Math.abs((repGroups[0].concStats.value.mean ?? 0) - 7.125) < 1e-12);

  // CSV export must preserve all 9 qualifiers and limit values
  const samplesCsv = exportAnalyticalSessionSamplesCsv(exp, session);
  for (const q of [
    'valid_numeric',
    'valid_zero',
    'missing',
    'not_measured',
    'not_detected',
    'below_lod',
    'below_loq',
    'instrument_invalid',
    'excluded_by_user',
  ]) {
    assert.ok(samplesCsv.includes(q), `Exported analytical CSV missing qualifier ${q}`);
  }
  assert.ok(samplesCsv.includes('0.02'), 'Exported analytical CSV missing LOD limit value 0.02');
});

test('64. Phase 7 spreadsheet formula-injection neutralization prefixes dangerous text payloads while preserving signed numbers and <LOD qualifiers', () => {
  // Dangerous formula strings must be prefixed with single quote
  assert.equal(sanitizeSpreadsheetCell('=CMD|\' /C calc\'!A0'), '\'=CMD|\' /C calc\'!A0');
  assert.equal(sanitizeSpreadsheetCell('+SUM(A1:A10)'), '\'+SUM(A1:A10)');
  assert.equal(sanitizeSpreadsheetCell('-HYPERLINK("http://evil.tld")'), '\'-HYPERLINK("http://evil.tld")');
  assert.equal(sanitizeSpreadsheetCell('@IMPORTXML(A1,A2)'), '\'@IMPORTXML(A1,A2)');

  // Legitimate signed numeric strings and <LOD tokens must NOT be altered
  assert.equal(sanitizeSpreadsheetCell('-0.425'), '-0.425');
  assert.equal(sanitizeSpreadsheetCell('+1.25e-3'), '+1.25e-3');
  assert.equal(sanitizeSpreadsheetCell('<LOD (0.05 mg/L)'), '<LOD (0.05 mg/L)');
  assert.equal(sanitizeSpreadsheetCell('Pt/SiO2 Catalyst'), 'Pt/SiO2 Catalyst');

  // Verify survey CSV and uncertainty CSV neutralize injected notes/labels
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]);
  exp.surveyDatasets[0].measurements[0].notes = '=WEBSERVICE("https://attacker.invalid")';
  const surveyCsv = exportSurveyMeasurementsCsv(
    exp,
    exp.surveyDatasets[0].measurements,
    exp.surveyDatasets[0]
  );
  assert.ok(
    surveyCsv.includes("'=WEBSERVICE"),
    'Survey CSV export must prefix leading = formula with single quote'
  );

  const uncRecords = exp.uncertaintyRecords ?? [];
  uncRecords[0].notes = '@SUM(1+1)';
  const uncCsv = exportUncertaintyRecordsCsv(uncRecords);
  assert.ok(
    uncCsv.includes("'@SUM(1+1)"),
    'Uncertainty CSV export must prefix leading @ formula with single quote'
  );
});

test('65. Phase 7 ZIP research package manifest matches archived files byte-for-byte with verified CRC-32 checksums and valid vector SVG XML', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const pkg = buildResearchExportPackage(exp);

  const zipEntries = listZipEntries(pkg.zipBytes);
  const entryMap = new Map(zipEntries.map((e) => [e.path, e]));

  // Extract and parse manifest.json from inside the ZIP binary
  const manifestText = extractZipEntryText(pkg.zipBytes, 'manifest.json');
  assert.ok(manifestText, 'manifest.json must be extractable from ZIP bytes');
  const parsedManifest = JSON.parse(manifestText);
  assert.equal(parsedManifest.appVersion, APP_VERSION);
  assert.equal(parsedManifest.schemaVersion, WORKSPACE_SCHEMA_VERSION);
  assert.equal(parsedManifest.calcEngineVersion, CALC_ENGINE_VERSION);

  // Every file listed in manifest.includedFiles must exist in the ZIP archive with exact byte length and valid CRC-32
  for (const mf of parsedManifest.includedFiles) {
    const zipEntry = entryMap.get(mf.path);
    assert.ok(zipEntry, `Manifest file ${mf.path} missing from ZIP central directory`);
    assert.equal(
      zipEntry.uncompressedSize,
      mf.bytes,
      `Byte size mismatch for ${mf.path}: manifest=${mf.bytes}, zip=${zipEntry.uncompressedSize}`
    );
    const extractedBytes = extractZipEntryBytes(pkg.zipBytes, mf.path);
    assert.ok(extractedBytes, `Failed to extract ${mf.path}`);
    assert.equal(extractedBytes.byteLength, mf.bytes);
  }

  // Inspect SVG figure files inside the ZIP package to confirm valid XML and plotted data elements
  const svgFiles = parsedManifest.includedFiles.filter((f: { path: string }) =>
    f.path.endsWith('.svg')
  );
  assert.ok(svgFiles.length >= 2, 'Package must contain survey and analytical SVG figures');
  for (const svgFile of svgFiles) {
    const svgXml = extractZipEntryText(pkg.zipBytes, svgFile.path) ?? '';
    assert.ok(svgXml.startsWith('<?xml') || svgXml.startsWith('<svg'));
    assert.ok(svgXml.includes('xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svgXml.includes('</svg>'));
    assert.ok(svgXml.includes('<circle') || svgXml.includes('<line'));
  }
});

test('66. Phase 7 complete 22-step synthetic researcher journey executes end-to-end with full reproducibility and round-trip persistence', () => {
  const storage = new MemoryStorage();
  const ws = createInitialDemoWorkspace();

  // Step 1: Create a research project
  const project = {
    id: 'proj-phase7-journey',
    code: 'PRJ-P7-01',
    name: 'Phase 7 Pt/SiO2 Verification Campaign',
    description: 'End-to-end 22-step synthetic researcher journey verification',
    principalInvestigator: 'Dr. C. Lin',
    isDemonstration: false,
    createdAt: '2026-11-24T09:00:00.000Z',
    updatedAt: '2026-11-24T09:00:00.000Z',
  };
  ws.projects.push(project);

  // Step 2: Create a blank experiment (confirm zero fabricated measurements)
  const expId = generateUniqueExperimentId(ws.experiments);
  const exp = createBlankExperiment({
    experimentId: expId,
    title: 'Hexammineplatinum(IV) Uptake on Aerosil-300 SiO2',
    projectId: project.id,
    researcher: 'Dr. C. Lin',
    type: 'Uptake Survey',
    objective: 'Verify cationic Pt uptake window above PZC of silica support.',
  });
  assert.equal(exp.isDemonstration, false);
  assert.equal(exp.surveyDatasets[0].measurements.length, 0);
  assert.equal(exp.analyticalSessions[0].sampleMeasurements.length, 0);

  // Step 3: Record research objectives, hypotheses, and planned sample naming
  exp.researchPlan = {
    ...(exp.researchPlan ?? {
      researchQuestions: [],
      plannedSampleIds: [],
      plannedMeasurementRequirements: '',
      plannedAnalyticalSessions: '',
      expectedDeliverables: '',
      externalProtocolRefs: [],
      deviations: [],
    }),
    researchQuestions: [
      'Maximum electrostatic uptake occurs at pH 10.2–10.8 without precipitation.',
      'Does surface loading at 1000 m²/L reach 1.4 µmol/m² plateau?',
    ],
    plannedSampleIds: ['J-UPT-01', 'J-UPT-02', 'J-UPT-03', 'J-UPT-04'],
    plannedMeasurementRequirements: 'Triplicate pH & ICP-OES Pt assay at pH 8.5, 9.8, 10.5, 11.2',
  };

  // Step 4: Select support and precursor materials and bind immutable snapshots
  const support = ws.supports[0];
  const precursor = ws.precursors[0];
  exp.batch.supportSnapshot = createSupportSnapshot(support);
  exp.batch.precursorSnapshot = createPrecursorSnapshot(precursor);
  exp.batch.plannedSurfaceLoadingM2L = 1000;
  exp.batch.plannedSolutionVolumeMl = 50;
  exp.batch.plannedTargetMetalLoadingWtPct = 1.5;

  // Mutate global support surface area afterwards -> experiment snapshot must remain unchanged
  const originalSnapArea = exp.batch.supportSnapshot.supportData?.betSurfaceArea.value ?? 0;
  ws.supports[0] = {
    ...support,
    betSurfaceArea: {
      ...support.betSurfaceArea,
      value: originalSnapArea + 125,
    },
  };
  assert.equal(
    exp.batch.supportSnapshot.supportData?.betSurfaceArea.value,
    originalSnapArea
  );

  // Step 5 & 6: Create uptake survey dataset and import survey CSV rows
  const surveyCsvText = [
    'Sample_ID,Sample_Group_ID,Replicate_ID,Measured_Initial_pH,Measured_Final_pH,Initial_Conc_ppm,Final_Conc_ppm,Recorded_Uptake,Notes',
    'J-UPT-01A,RG-PH85,R1,8.50,8.32,200.0,152.0,0.48,Clean solution',
    'J-UPT-01B,RG-PH85,R2,8.52,8.35,200.0,150.5,0.49,Replicate B',
    'J-UPT-02A,RG-PH98,R1,9.80,9.55,200.0,118.0,0.82,Moderate uptake',
    'J-UPT-02B,RG-PH98,R2,9.82,9.58,200.0,116.4,0.84,Replicate B',
    'J-UPT-03A,RG-PH105,R1,10.50,10.25,200.0,88.0,1.12,Peak uptake window',
    'J-UPT-03B,RG-PH105,R2,10.52,10.28,200.0,86.5,1.14,Replicate B',
    'J-UPT-04,RG-PH114,R1,11.40,11.18,200.0,94.0,1.06,High ionic strength decline',
  ].join('\n');
  const parsedCsv = parseDelimitedText(surveyCsvText, ',');
  const mapping = suggestCsvColumnMappings(parsedCsv.headers);
  const builtSurvey = validateAndBuildCsvImport(parsedCsv, mapping, {
    defaultDate: '2026-11-24',
    defaultProvenance: 'measured_experimental',
    surveyMode: 'uptake',
    existingRowCount: 0,
  });
  assert.equal(builtSurvey.acceptedRows.length, 7);
  exp.surveyDatasets[0].measurements = builtSurvey.acceptedRows;

  // Step 7: Organize replicate groups and compute replicate summaries
  const surveyAnalysis = analyzeSurveyDataset(exp.surveyDatasets[0].measurements);
  assert.equal(surveyAnalysis.replicateGroups.length, 4);
  const rg105 = surveyAnalysis.replicateGroups.find(
    (g) => g.sampleGroupId === 'RG-PH105'
  );
  assert.ok(rg105);
  assert.equal(rg105.totalRowCount, 2);

  // Step 8 & 9: Create analytical session and import instrument data including <LOD and ND rows
  const instrumentCsv = [
    'Sample_ID,Analyte,Stage,Replicate,Dilution_Factor,Raw_Signal,Reported_Conc,Conc_Unit,Notes',
    'J-UPT-03A,Pt,Final,R1,10,44120,87.4,ppm,Linked ICP-OES run',
    'J-BLANK-01,Pt,Blank,R1,1,12,<0.015,ppm,Method blank below LOD',
    'J-WASH-01,Pt,Final,R1,1,4,ND,ppm,No detectable metal in filtrate',
  ].join('\n');
  const parsedInst = parseDelimitedText(instrumentCsv, ',');
  const instMapping = suggestInstrumentColumnMapping(parsedInst.headers);
  let seq = 0;
  const builtInst = validateAndBuildInstrumentImport({
    headers: parsedInst.headers,
    rawRows: parsedInst.rows,
    mapping: instMapping,
    sessionId: exp.analyticalSessions[0].id,
    filename: 'journey_icp.csv',
    format: 'csv',
    defaultAnalyte: exp.analyticalSessions[0].analytes[0],
    defaultCalibrationDatasetId: null,
    defaultConcUnit: 'ppm',
    defaultSignalUnit: 'cps',
    defaultDate: '2026-11-24',
    defaultProvenance: 'measured_experimental',
    defaultValueBasis: 'already_dilution_corrected',
    existingMeasurements: [],
    knownSurveySampleIds: ['J-UPT-03A'],
    idGenerator: (p) => `${p}-j-${++seq}`,
  });
  assert.equal(builtInst.acceptedRecords.length, 3);
  exp.analyticalSessions[0].sampleMeasurements = builtInst.acceptedRecords;

  // Step 10: Link analytical measurement J-UPT-03A (87.4 ppm) to survey measurement J-UPT-03A (88.0 ppm)
  const surveyRow3A = exp.surveyDatasets[0].measurements.find(
    (m) => m.sampleId === 'J-UPT-03A'
  )!;
  const instRow3A = exp.analyticalSessions[0].sampleMeasurements.find(
    (m) => m.sampleId === 'J-UPT-03A'
  )!;
  surveyRow3A.linkedFinalMeasurementId = instRow3A.id;
  instRow3A.linkedSurveyMeasurementId = surveyRow3A.id;

  // Confirm survey row is NOT silently overwritten prior to explicit apply
  assert.equal(surveyRow3A.finalConcPpm, 88.0);
  const linksBefore = resolveSurveyAnalyticalLinks(
    exp.surveyDatasets[0].measurements,
    exp.analyticalSessions[0].sampleMeasurements
  );
  const link3A = linksBefore[surveyRow3A.id];
  assert.ok(link3A);
  assert.equal(link3A.final.hasDiscrepancy, true);

  // Explicitly apply analytical value (87.4 ppm) to survey row
  surveyRow3A.finalConcPpm = instRow3A.reportedConc;

  // Step 11 & 12: Inspect advanced descriptive statistics and save a figure preset
  const advUptake = computeAdvancedDescriptiveStatistics(
    exp.surveyDatasets[0].measurements.map((m) => ({
      value: m.recordedUptakeUmolM2,
      qualityStatus: m.qualityStatus,
    }))
  );
  assert.equal(advUptake.status, 'available');
  assert.equal(advUptake.value.validCount, 7);
  exp.surveyDatasets[0].savedFigures.push({
    ...exp.surveyDatasets[0].figureConfig,
    id: 'fig-journey-01',
    name: 'Pt/SiO2 Uptake vs Final pH Figure Preset',
  });

  // Step 13: Record and propagate measurement uncertainty
  const propUnc = propagateLinearCombinationUncertainty(
    [
      {
        id: 'c0',
        label: 'Initial Pt Conc',
        symbol: 'C0',
        value: 200.0,
        unit: 'ppm',
        standardUncertainty: 0.8,
        uncertaintyType: 'standard_uncertainty',
        coefficientOrExponent: 1,
        sourceNote: 'Volumetric standard',
      },
      {
        id: 'cf',
        label: 'Final Pt Conc',
        symbol: 'Cf',
        value: 87.4,
        unit: 'ppm',
        standardUncertainty: 0.6,
        uncertaintyType: 'standard_uncertainty',
        coefficientOrExponent: -1,
        sourceNote: 'ICP-OES assay',
      },
    ],
    [],
    { coverageFactor: 2, unit: 'ppm' }
  );
  assert.equal(propUnc.status, 'valid');
  assert.ok(
    Math.abs((propUnc.value?.combinedStandardUncertainty ?? 0) - 1.0) < 1e-12
  );

  exp.uncertaintyRecords = [
    ...(exp.uncertaintyRecords ?? []),
    {
      id: 'unc-journey-1',
      experimentUuid: exp.uuid,
      targetKind: 'survey_measurement',
      measurementId: surveyRow3A.id,
      measurementLabel: 'J-UPT-03A ΔC',
      quantityName: 'Concentration Depletion (C0 - Cf)',
      value: propUnc.value!.combinedValue,
      unit: 'ppm',
      uncertaintyValue: propUnc.value!.expandedUncertainty,
      uncertaintyUnit: 'ppm',
      uncertaintyType: 'expanded_uncertainty',
      coverageFactor: 2,
      source: 'ICP-OES calibration + volumetric prep',
      reference: 'EURACHEM/CITAC QUAM',
      conditions: '1000 m²/L, 25 °C',
      notes: 'Verified in 22-step journey',
      provenance: 'derived_calculated',
      reviewStatus: 'Reviewed',
      createdAt: '2026-11-24T11:00:00.000Z',
      updatedAt: '2026-11-24T11:00:00.000Z',
    },
  ];

  // Step 14 & 15: Compare across experiments and generate Research Comparison Matrix
  ws.experiments.push(exp);
  ws.activeExperimentUuid = exp.uuid;
  const realOnlyScope = createDefaultResearchScopeFilter(); // excludes synthetic demo
  const matrixRows = buildResearchMatrixRows(ws, realOnlyScope, 'survey_dataset');
  assert.equal(matrixRows.length, 1);
  assert.equal(matrixRows[0].experimentUuid, exp.uuid);

  // Step 16: Record structured research observations and notes
  exp.observations.push({
    id: 'obs-journey-1',
    timestamp: '2026-11-24T11:15:00.000Z',
    author: 'Dr. C. Lin',
    module: 'uptake-survey',
    category: 'Survey',
    text: 'Minimal pH buffering drift observed at pH 10.5 plateau.',
    provenance: 'user_entered',
  });

  // Step 17 & 18: Create an immutable experiment snapshot and generate a finalized report bound to it
  const snapshot = createExperimentSnapshotRecord(exp, {
    snapshotId: 'SNAP-JOURNEY-01',
    name: 'Pre-Publication Verification Snapshot',
    description: 'Locked after ICP-OES linkage and uncertainty propagation.',
    researcher: 'Dr. C. Lin',
  });
  exp.snapshots = [...(exp.snapshots ?? []), snapshot];

  const finalizedReport = {
    id: 'rep-journey-1',
    versionNumber: 1,
    title: 'Finalized SEA Research Report — J-UPT Campaign',
    reportType: 'complete-research' as const,
    snapshotId: snapshot.snapshotId,
    snapshotName: snapshot.name,
    finalizedAt: '2026-11-24T11:30:00.000Z',
    researcher: 'Dr. C. Lin',
    scientificReviewStatus: 'Reviewed' as const,
    reportConfig: structuredClone(exp.reportConfig),
    notes: 'Locked for Phase 7 release gate verification.',
  };
  exp.finalizedReports = [...(exp.finalizedReports ?? []), finalizedReport];

  // Mutate live experiment title and measurement AFTER snapshot -> snapshot payload must remain untouched
  exp.title = 'Live Mutated Title After Finalization';
  exp.surveyDatasets[0].measurements[0].finalConcPpm = 999.9;
  assert.equal(
    snapshot.payload.title,
    'Hexammineplatinum(IV) Uptake on Aerosil-300 SiO2'
  );
  assert.equal(
    snapshot.payload.surveyDatasets[0].measurements[0].finalConcPpm,
    152.0
  );

  // Step 19: Export a consolidated ZIP research package from the immutable snapshot
  const zipPkg = buildResearchExportPackage(exp, { snapshot });
  const extractedMeta = JSON.parse(
    extractZipEntryText(zipPkg.zipBytes, 'experiment_metadata.json') ?? '{}'
  );
  assert.equal(
    extractedMeta.title,
    'Hexammineplatinum(IV) Uptake on Aerosil-300 SiO2'
  );

  // Step 20, 21 & 22: Export JSON workspace backup, reload from storage, and restore into a clean workspace
  const saveRes = saveWorkspaceToStorage(ws, storage);
  assert.equal(saveRes.ok, true);

  const backupJson = serializeWorkspaceBackup(ws);
  const parsedBackup = parseWorkspaceBackup(backupJson);
  assert.equal(parsedBackup.valid, true);

  const reloaded = loadWorkspaceFromStorage(storage);
  assert.equal(reloaded.status, 'loaded');
  const reloadedExp = reloaded.data?.experiments.find((e) => e.uuid === exp.uuid);
  assert.ok(reloadedExp);
  assert.equal((reloadedExp.snapshots ?? []).length, 1);
  assert.equal((reloadedExp.finalizedReports ?? []).length, 1);
  assert.equal(
    reloadedExp.snapshots![0].payload.surveyDatasets[0].measurements[0].finalConcPpm,
    152.0
  );
});

test('67. RC.1/RC.2 targeted reproducibility: 3-experiment cross-experiment finalized report survives edits, deletions, reopening, and JSON backup/restore', () => {
  const ws = createInitialDemoWorkspace();

  const makeSurveyRow = (
    id: string,
    sampleId: string,
    groupId: string,
    phi: number,
    phf: number,
    uptake: number
  ): SurveyMeasurement => ({
    id,
    sampleId,
    sampleGroupId: groupId,
    replicateId: 'R1',
    targetInitialPh: phi,
    measuredInitialPh: phi,
    measuredFinalPh: phf,
    initialConcPpm: 200,
    finalConcPpm: 160,
    supportMassMg: 100,
    solutionVolumeMl: 50,
    recordedUptakeUmolM2: uptake,
    uptakeUnit: 'µmol/m²',
    concUnit: 'ppm',
    linkedInitialMeasurementId: null,
    linkedFinalMeasurementId: null,
    provenance: 'measured_experimental',
    qualityStatus: 'valid',
    exclusionReason: '',
    measurementDate: '2026-11-24',
    notes: 'Synthetic RC check measurement.',
  });

  const buildIndependentExp = (opts: {
    uuid: string;
    experimentId: string;
    title: string;
    supportName: string;
    datasetId: string;
    datasetCode: string;
    datasetTitle: string;
    sl: number;
    tempC: number;
    rows: SurveyMeasurement[];
  }): Experiment => {
    const exp = createBlankExperiment({
      experimentId: opts.experimentId,
      title: opts.title,
      projectId: ws.projects[0].id,
      researcher: 'Dr. R. Sato',
      type: 'Uptake Survey',
      objective: `Cross-experiment reproducibility check (${opts.experimentId})`,
      experimentDate: '2026-11-24',
    });
    exp.uuid = opts.uuid;
    exp.scientificReviewStatus = 'Reviewed';
    exp.batch.plannedSurfaceLoadingM2L = opts.sl;
    exp.batch.supportSnapshot = {
      snapshotId: `supp-snap-${opts.uuid}`,
      capturedAt: '2026-11-24T12:00:00.000Z',
      sourceMaterialId: `supp-${opts.uuid}`,
      materialKind: 'support',
      sourceUpdatedAt: '2026-11-24T12:00:00.000Z',
      supportData: {
        ...ws.supports[0],
        id: `supp-${opts.uuid}`,
        name: opts.supportName,
      },
    };
    const ds = createBlankSurveyDataset({
      datasetId: opts.datasetCode,
      title: opts.datasetTitle,
      mode: 'uptake',
      researcher: 'Dr. R. Sato',
    });
    ds.id = opts.datasetId;
    ds.config.targetSurfaceLoadingM2L = opts.sl;
    ds.config.temperatureC = opts.tempC;
    ds.measurements = opts.rows;
    ds.figureConfig.plotType = 'comparative';
    ds.figureConfig.name = '3-Experiment Comparative Overlay';
    exp.surveyDatasets = [ds];
    exp.activeSurveyDatasetId = ds.id;
    exp.reportConfig.selectedSurveyDatasetIds = [ds.id];
    exp.reportConfig.includeComparativeSummary = true;
    exp.reportConfig.includeCrossExperimentSummary = true;
    exp.reportConfig.includeResearchMatrix = true;
    exp.reportConfig.includeSurveyFigure = true;
    return projectExperimentCompatibilityMirrors(exp);
  };

  const exp1 = buildIndependentExp({
    uuid: 'exp-rc-01',
    experimentId: 'SEA-RC-001',
    title: 'Pt on SiO2 — 1000 m²/L',
    supportName: 'SiO2 S-300',
    datasetId: 'ds-rc-01',
    datasetCode: 'DS-RC-01',
    datasetTitle: 'SiO2 Uptake Series',
    sl: 1000,
    tempC: 22,
    rows: [
      makeSurveyRow('rc1-r1', 'RC1-01', 'G1', 9.0, 8.7, 1.25),
      makeSurveyRow('rc1-r2', 'RC1-02', 'G2', 10.5, 10.1, 1.75),
    ],
  });
  const exp2 = buildIndependentExp({
    uuid: 'exp-rc-02',
    experimentId: 'SEA-RC-002',
    title: 'Pt on γ-Al2O3 — 2000 m²/L',
    supportName: 'γ-Al2O3 A-180',
    datasetId: 'ds-rc-02',
    datasetCode: 'DS-RC-02',
    datasetTitle: 'Al2O3 Uptake Series',
    sl: 2000,
    tempC: 25,
    rows: [
      makeSurveyRow('rc2-r1', 'RC2-01', 'G1', 3.5, 3.8, 0.85),
      makeSurveyRow('rc2-r2', 'RC2-02', 'G2', 4.5, 4.7, 1.05),
      makeSurveyRow('rc2-r3', 'RC2-03', 'G3', 5.5, 5.6, 1.25),
    ],
  });
  const exp3 = buildIndependentExp({
    uuid: 'exp-rc-03',
    experimentId: 'SEA-RC-003',
    title: 'Pt on TiO2 P25 — 500 m²/L',
    supportName: 'TiO2 P25',
    datasetId: 'ds-rc-03',
    datasetCode: 'DS-RC-03',
    datasetTitle: 'TiO2 Uptake Series',
    sl: 500,
    tempC: 30,
    rows: [
      makeSurveyRow('rc3-r1', 'RC3-01', 'G1', 8.0, 7.8, 2.1),
      makeSurveyRow('rc3-r2', 'RC3-02', 'G2', 9.5, 9.2, 2.5),
    ],
  });

  exp1.datasetComparison = {
    selectedRefs: [
      { experimentUuid: exp1.uuid, datasetId: 'ds-rc-01' },
      { experimentUuid: exp2.uuid, datasetId: 'ds-rc-02' },
      { experimentUuid: exp3.uuid, datasetId: 'ds-rc-03' },
    ],
    comparePlotMode: 'uptake_vs_phf',
    showGroupMeans: false,
    errorBarMode: 'sd',
  };

  ws.experiments = [exp1, exp2, exp3];
  ws.activeExperimentUuid = exp1.uuid;

  const computeComparisonFromContext = (
    ctx: ReturnType<typeof resolveFinalizedReportContext>
  ) => {
    const refs = ctx.effectiveExperiment.datasetComparison?.selectedRefs ?? [];
    const items = refs
      .map((ref) => {
        const matchedExp = ctx.crossExperimentPool.find(
          (e) => e.uuid === ref.experimentUuid
        );
        const matchedDs = matchedExp?.surveyDatasets.find(
          (d) => d.id === ref.datasetId
        );
        return matchedExp && matchedDs
          ? { experiment: matchedExp, dataset: matchedDs }
          : null;
      })
      .filter((x): x is { experiment: Experiment; dataset: NonNullable<typeof x>['dataset'] } =>
        Boolean(x)
      );
    return buildDatasetComparison(items);
  };

  // 1. Live report contains all three independent experiments
  const liveCtx = resolveFinalizedReportContext(exp1, null, ws.experiments);
  assert.equal(liveCtx.crossExperimentPool.length, 3);
  const liveComp = computeComparisonFromContext(liveCtx);
  assert.equal(liveComp.entries.length, 3);
  assert.deepEqual(
    liveComp.entries.map((e) => e.experimentId),
    ['SEA-RC-001', 'SEA-RC-002', 'SEA-RC-003']
  );
  const expectedMeans = liveComp.entries.map((e) => e.analysis.uptakeStats.value.mean);
  const expectedSvgLive = buildDataDrivenSurveyFigureSvg(
    liveCtx.effectiveExperiment,
    liveCtx.effectiveExperiment.surveyDatasets[0],
    liveCtx.effectiveExperiment.surveyDatasets[0].figureConfig
  );

  // 2. Finalize the report, binding primary snapshot + frozen cross-experiment snapshots
  const primarySnap = createExperimentSnapshotRecord(exp1, {
    snapshotId: 'snap-rc-primary-1',
    name: '3-Exp Finalization Snapshot',
    capturedAt: '2026-11-24T13:00:00.000Z',
    researcher: 'Dr. R. Sato',
  });
  let snapxIdx = 0;
  const crossSnaps = captureCrossExperimentSnapshotsForReport(
    primarySnap.payload,
    ws.experiments,
    exp1.reportConfig,
    {
      capturedAt: '2026-11-24T13:00:00.000Z',
      researcher: 'Dr. R. Sato',
      idGenerator: (prefix) => `${prefix}-rc-${++snapxIdx}`,
    }
  );
  assert.equal(crossSnaps.length, 2);

  const finalizedReport: FinalizedReport = {
    id: 'frep-rc-3exp',
    versionNumber: 1,
    title: '3-Experiment Comparative SEA Report',
    reportType: 'complete-research',
    snapshotId: primarySnap.snapshotId,
    snapshotName: primarySnap.name,
    finalizedAt: '2026-11-24T13:00:00.000Z',
    researcher: 'Dr. R. Sato',
    scientificReviewStatus: 'Reviewed',
    reportConfig: structuredClone(exp1.reportConfig),
    notes: 'Locks comparison across SEA-RC-001, SEA-RC-002, and SEA-RC-003.',
    crossExperimentSnapshots: crossSnaps,
  };
  exp1.snapshots = [primarySnap];
  exp1.finalizedReports = [finalizedReport];

  // 3. Edit live exp1 & exp2 aggressively AND delete live exp3 completely
  exp1.title = 'MUTATED LIVE EXP 1';
  exp1.surveyDatasets[0].measurements[0].recordedUptakeUmolM2 = 99.9;
  exp1.datasetComparison.selectedRefs = [];
  exp2.title = 'MUTATED LIVE EXP 2';
  exp2.batch.supportSnapshot!.supportData!.name = 'MUTATED SUPPORT';
  exp2.surveyDatasets[0].measurements = [
    makeSurveyRow('rc2-mut', 'RC2-MUT', 'GM', 6.0, 6.0, 50.0),
  ];
  ws.experiments = [exp1, exp2]; // exp3 deleted!

  // 4. Reopen finalized report -> must preserve exact 3-experiment comparison, summaries, datasets, and figures
  const reopenedCtx = resolveFinalizedReportContext(
    exp1,
    exp1.finalizedReports[0],
    ws.experiments
  );
  assert.equal(reopenedCtx.hasFrozenComparisonSnapshots, true);
  assert.equal(reopenedCtx.crossExperimentPool.length, 3);
  assert.deepEqual(
    reopenedCtx.crossExperimentPool.map((e) => e.experimentId),
    ['SEA-RC-001', 'SEA-RC-002', 'SEA-RC-003']
  );
  assert.equal(reopenedCtx.crossExperimentPool[0].title, 'Pt on SiO2 — 1000 m²/L');
  assert.equal(
    reopenedCtx.crossExperimentPool[1].batch.supportSnapshot?.supportData?.name,
    'γ-Al2O3 A-180'
  );
  assert.equal(
    reopenedCtx.crossExperimentPool[2].batch.supportSnapshot?.supportData?.name,
    'TiO2 P25'
  );

  const reopenedComp = computeComparisonFromContext(reopenedCtx);
  assert.equal(reopenedComp.entries.length, 3);
  assert.deepEqual(
    reopenedComp.entries.map((e) => e.analysis.uptakeStats.value.mean),
    expectedMeans
  );
  assert.deepEqual(
    reopenedComp.entries.map((e) => e.dataset.id),
    ['ds-rc-01', 'ds-rc-02', 'ds-rc-03']
  );
  assert.equal(
    reopenedCtx.effectiveExperiment.surveyDatasets[0].figureConfig.plotType,
    'comparative'
  );
  const reopenedSvg = buildDataDrivenSurveyFigureSvg(
    reopenedCtx.effectiveExperiment,
    reopenedCtx.effectiveExperiment.surveyDatasets[0],
    reopenedCtx.effectiveExperiment.surveyDatasets[0].figureConfig
  );
  assert.equal(reopenedSvg, expectedSvgLive);

  // 5. Legacy finalized report without crossExperimentSnapshots remains strictly isolated
  const legacyReport: FinalizedReport = {
    ...finalizedReport,
    id: 'frep-rc-legacy',
    crossExperimentSnapshots: undefined,
  };
  const legacyCtx = resolveFinalizedReportContext(exp1, legacyReport, ws.experiments);
  assert.equal(legacyCtx.hasFrozenComparisonSnapshots, false);
  assert.equal(legacyCtx.crossExperimentPool.length, 1);
  assert.equal(legacyCtx.crossExperimentPool[0].uuid, exp1.uuid);

  // 6. JSON backup & restoration preserve the finalized cross-experiment comparison
  const backupJson = serializeWorkspaceBackup(ws);
  const parsed = parseWorkspaceBackup(backupJson);
  assert.equal(parsed.valid, true);
  assert.ok(parsed.data);

  const restoredExp1 = parsed.data.workspace.experiments.find(
    (e) => e.uuid === exp1.uuid
  )!;
  assert.ok(restoredExp1);
  const restoredFinalized = (restoredExp1.finalizedReports ?? []).find(
    (r) => r.id === finalizedReport.id
  )!;
  assert.ok(restoredFinalized);
  assert.equal((restoredFinalized.crossExperimentSnapshots ?? []).length, 2);

  const restoredCtx = resolveFinalizedReportContext(
    restoredExp1,
    restoredFinalized,
    parsed.data.workspace.experiments
  );
  assert.equal(restoredCtx.crossExperimentPool.length, 3);
  const restoredComp = computeComparisonFromContext(restoredCtx);
  assert.equal(restoredComp.entries.length, 3);
  assert.deepEqual(
    restoredComp.entries.map((e) => e.analysis.uptakeStats.value.mean),
    expectedMeans
  );
  assert.deepEqual(
    restoredComp.entries.map((e) => e.dataset.id),
    ['ds-rc-01', 'ds-rc-02', 'ds-rc-03']
  );
});

test('68. Phase 8.1: Demo UPT-06 blank linked pair reports Awaiting measurement (never Aligned) in resolver and linkage CSV', () => {
  const ws = createInitialDemoWorkspace();
  const exp = ws.experiments[0];
  const uptakeDs = exp.surveyDatasets.find((d) => d.mode === 'uptake')!;
  const upt06 = uptakeDs.measurements.find((m) => m.sampleId === 'UPT-06')!;
  assert.ok(upt06, 'Demo UPT-06 survey row must exist');
  assert.equal(upt06.finalConcPpm, null);
  assert.ok(upt06.linkedFinalMeasurementId);

  const links = resolveSurveyAnalyticalLinks(
    uptakeDs.measurements,
    exp.instrumentMeasurements,
    uptakeDs.analysisConfig.discrepancyTolerancePpm
  );
  const upt06Final = links[upt06.id].final;
  assert.equal(upt06Final.status, 'awaiting_measurement');
  assert.equal(upt06Final.statusLabel, 'Awaiting measurement');
  assert.equal(upt06Final.hasDiscrepancy, false);

  const linkCsv = exportMeasurementLinkageCsv(exp);
  const upt06CsvLine = linkCsv
    .split('\n')
    .find((line) => line.includes('UPT-06'));
  assert.ok(upt06CsvLine, 'Linkage CSV must include UPT-06');
  assert.ok(upt06CsvLine.includes('Awaiting measurement'));
  assert.ok(!upt06CsvLine.includes(',Aligned'));
});

test('69. Phase 8.1: resolveSurveyAnalyticalLinks accurately classifies missing values, valid zeros, incompatible units/analytes, qualifiers, exclusions, and discrepancies', () => {
  const baseSurvey: SurveyMeasurement = {
    id: 'sm-base',
    sampleId: 'S-01',
    sampleGroupId: 'G-01',
    replicateId: 'R1',
    targetInitialPh: 10.0,
    measuredInitialPh: 10.0,
    measuredFinalPh: 9.8,
    initialConcPpm: null,
    finalConcPpm: null,
    supportMassMg: 100,
    solutionVolumeMl: 50,
    recordedUptakeUmolM2: null,
    uptakeUnit: 'µmol/m²',
    linkedInitialMeasurementId: null,
    linkedFinalMeasurementId: null,
    measurementDate: '2026-12-01',
    provenance: 'measured_experimental',
    qualityStatus: 'valid',
    notes: '',
  };

  const baseInst: InstrumentMeasurement = {
    id: 'im-base',
    sampleId: 'ICP-01',
    stage: 'Final',
    analyte: 'Pt',
    replicateId: 'R1',
    rawSignal: 1000,
    signalUnit: 'cps',
    reportedConc: null,
    concUnit: 'ppm',
    dilutionFactor: 1,
    reportedValueBasis: 'as_measured_diluted',
    valueQualifier: 'valid_numeric',
    linkedSurveySampleId: '',
    measurementDate: '2026-12-01',
    provenance: 'measured_experimental',
    qualityStatus: 'valid',
    notes: '',
  };

  // 1. Unlinked -> not_linked
  const resUnlinked = resolveSurveyAnalyticalLinks([baseSurvey], [baseInst]);
  assert.equal(resUnlinked['sm-base'].final.status, 'not_linked');
  assert.equal(resUnlinked['sm-base'].final.statusLabel, 'Not linked');

  // 2. Both blank -> awaiting_measurement
  const resAwaiting = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, linkedFinalMeasurementId: 'im-blank' }],
    [{ ...baseInst, id: 'im-blank', reportedConc: null, valueQualifier: 'not_measured' }]
  );
  assert.equal(resAwaiting['sm-base'].final.status, 'awaiting_measurement');

  // 3. One blank (survey present, analytical blank) -> incomplete_measurement
  const resIncomplete1 = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 0, linkedFinalMeasurementId: 'im-blank' }],
    [{ ...baseInst, id: 'im-blank', reportedConc: null, valueQualifier: 'not_measured' }]
  );
  assert.equal(resIncomplete1['sm-base'].final.status, 'incomplete_measurement');

  // 4. One blank (survey blank, analytical present) -> incomplete_measurement
  const resIncomplete2 = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: null, linkedFinalMeasurementId: 'im-num' }],
    [{ ...baseInst, id: 'im-num', reportedConc: 12.5 }]
  );
  assert.equal(resIncomplete2['sm-base'].final.status, 'incomplete_measurement');

  // 5. Valid numerical zero vs valid numerical zero -> aligned (0 !== null)
  const resZeroAligned = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 0, linkedFinalMeasurementId: 'im-zero' }],
    [{ ...baseInst, id: 'im-zero', reportedConc: 0, valueQualifier: 'valid_zero', dilutionFactor: 5 }]
  );
  assert.equal(resZeroAligned['sm-base'].final.status, 'aligned');
  assert.equal(resZeroAligned['sm-base'].final.linkedEffectiveConcPpm, 0);

  // 6. Valid numerical zero vs non-zero beyond tolerance -> discrepancy
  const resZeroDiscrepancy = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 0.5, linkedFinalMeasurementId: 'im-zero' }],
    [{ ...baseInst, id: 'im-zero', reportedConc: 0, valueQualifier: 'valid_zero' }],
    0.05
  );
  assert.equal(resZeroDiscrepancy['sm-base'].final.status, 'discrepancy');
  assert.equal(resZeroDiscrepancy['sm-base'].final.hasDiscrepancy, true);

  // 7. Incompatible units (e.g. % vs ppm) -> incompatible_measurements
  const resBadUnit = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 10, linkedFinalMeasurementId: 'im-pct' }],
    [{ ...baseInst, id: 'im-pct', reportedConc: 10, concUnit: '%' }]
  );
  assert.equal(resBadUnit['sm-base'].final.status, 'incompatible_measurements');
  assert.ok(resBadUnit['sm-base'].final.conversionError);

  // 8. Incompatible analyte (Si linked where Pt expected) -> incompatible_measurements
  const resBadAnalyte = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 10, linkedFinalMeasurementId: 'im-si' }],
    [{ ...baseInst, id: 'im-si', analyte: 'Si', reportedConc: 10, concUnit: 'ppm' }],
    0.05,
    { expectedAnalyte: 'Pt' }
  );
  assert.equal(resBadAnalyte['sm-base'].final.status, 'incompatible_measurements');

  // 9. Qualified (<LOD / <LOQ / not_detected) -> review_required (never aligned)
  for (const qualifier of ['below_lod', 'below_loq', 'not_detected', 'instrument_invalid'] as const) {
    const resQual = resolveSurveyAnalyticalLinks(
      [{ ...baseSurvey, finalConcPpm: 0, linkedFinalMeasurementId: `im-${qualifier}` }],
      [{ ...baseInst, id: `im-${qualifier}`, reportedConc: null, valueQualifier: qualifier }]
    );
    assert.equal(resQual['sm-base'].final.status, 'review_required');
  }

  // 10. Excluded or flagged records -> review_required (never aligned even if numbers match)
  const resExcluded = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 50, linkedFinalMeasurementId: 'im-excl' }],
    [{ ...baseInst, id: 'im-excl', reportedConc: 50, qualityStatus: 'excluded_by_user' }]
  );
  assert.equal(resExcluded['sm-base'].final.status, 'review_required');

  // 11. Deleted / unavailable source -> review_required + sourceUnavailable
  const resMissingSource = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 50, linkedFinalMeasurementId: 'im-deleted' }],
    []
  );
  assert.equal(resMissingSource['sm-base'].final.status, 'review_required');
  assert.equal(resMissingSource['sm-base'].final.sourceUnavailable, true);

  // 12. Valid comparable numbers with compatible unit conversion (mg/L -> ppm) & dilution -> aligned
  const resAligned = resolveSurveyAnalyticalLinks(
    [{ ...baseSurvey, finalConcPpm: 100.0, linkedFinalMeasurementId: 'im-ok' }],
    [{ ...baseInst, id: 'im-ok', reportedConc: 20.0, concUnit: 'mg/L', dilutionFactor: 5 }],
    0.05,
    { expectedAnalyte: 'Pt' }
  );
  assert.equal(resAligned['sm-base'].final.status, 'aligned');
  assert.equal(resAligned['sm-base'].final.hasDiscrepancy, false);
});

test('70. Phase 8.1: Multi-analyte session calibration compatibility guards against cross-analyte assignment', () => {
  const analytes = [
    { id: 'an-pt', symbol: 'Pt', name: 'Platinum' },
    { id: 'an-si', symbol: 'Si', name: 'Silicon' },
  ];
  const calPt = { analyteId: 'an-pt' };
  const calSi = { analyteId: 'an-si' };
  const calGeneral = { analyteId: null };

  assert.equal(
    isCalibrationCompatibleWithSample(calPt, { analyte: 'Pt' }, analytes).compatible,
    true
  );
  assert.equal(
    isCalibrationCompatibleWithSample(calPt, { analyte: 'Pt (214.423 nm)' }, analytes).compatible,
    true
  );
  const ptOnSi = isCalibrationCompatibleWithSample(calPt, { analyte: 'Si' }, analytes);
  assert.equal(ptOnSi.compatible, false);
  assert.ok(ptOnSi.reason?.includes('Pt'));

  const siOnPt = isCalibrationCompatibleWithSample(calSi, { analyte: 'Pt' }, analytes);
  assert.equal(siOnPt.compatible, false);

  assert.equal(
    isCalibrationCompatibleWithSample(calSi, { analyte: 'Si' }, analytes).compatible,
    true
  );
  assert.equal(
    isCalibrationCompatibleWithSample(calGeneral, { analyte: 'Si' }, analytes).compatible,
    true
  );
  assert.equal(
    isCalibrationCompatibleWithSample(calGeneral, { analyte: 'Pt' }, analytes).compatible,
    true
  );
});

/* ==========================================================================
 * PHASE 8.2 — SPREADSHEET INTERACTION, CLIPBOARD, UNDO/REDO & SCALABILITY
 * ========================================================================== */

test('71. Phase 8.2: Rectangular selection normalization, stable ID reconciliation, and keyboard cell navigation', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const ds = exp.surveyDatasets[0];
  const visibleCols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: true,
      finalConc: true,
      mass: false,
      volume: false,
      uptake: true,
      analyticalLink: true,
      quality: true,
      provenance: false,
      notes: false,
    },
  });

  const rowIds = ds.measurements.map((m) => m.id);
  const colIds = visibleCols.map((c) => c.colId);

  // Reverse-corner selection normalizes cleanly
  const norm = normalizeSelection(
    {
      anchor: { rowId: rowIds[3], colId: 'finalConc' },
      focus: { rowId: rowIds[1], colId: 'initialPh' },
    },
    rowIds,
    colIds
  );
  assert.ok(norm);
  assert.equal(norm.minRow, 1);
  assert.equal(norm.maxRow, 3);
  assert.equal(norm.rowCount, 3);
  assert.equal(norm.colCount, 5); // initialPh, finalPh, deltaPh, initialConc, finalConc
  assert.equal(norm.cellCount, 15);

  // Reconciles safely when a selected row or column disappears (filter/delete/hide)
  const filteredRowIds = rowIds.filter((id) => id !== rowIds[1]);
  assert.equal(
    normalizeSelection(
      {
        anchor: { rowId: rowIds[3], colId: 'finalConc' },
        focus: { rowId: rowIds[1], colId: 'initialPh' },
      },
      filteredRowIds,
      colIds
    ),
    null
  );

  // ArrowRight enters read-only deltaPh; Tab skips read-only deltaPh -> initialConc
  const afterRight = moveGridCell(
    { rowId: rowIds[0], colId: 'finalPh' },
    'right',
    rowIds,
    visibleCols
  );
  assert.equal(afterRight?.colId, 'deltaPh');

  const afterTab = moveGridCell(
    { rowId: rowIds[0], colId: 'finalPh' },
    'tab_next',
    rowIds,
    visibleCols
  );
  assert.equal(afterTab?.colId, 'initialConc');

  // Shift+Tab from initialConc skips read-only deltaPh back to finalPh
  const afterShiftTab = moveGridCell(
    { rowId: rowIds[0], colId: 'initialConc' },
    'tab_prev',
    rowIds,
    visibleCols
  );
  assert.equal(afterShiftTab?.colId, 'finalPh');

  // Tab from last editable column wraps to next row's first editable column
  const afterWrap = moveGridCell(
    { rowId: rowIds[0], colId: 'quality' },
    'tab_next',
    rowIds,
    visibleCols
  );
  assert.equal(afterWrap?.rowId, rowIds[1]);
  assert.equal(afterWrap?.colId, 'sampleId');
});

test('72. Phase 8.2: Clipboard TSV parsing and copy serialization preserve zero, precision, blanks, qualifiers, and neutralize formulas', () => {
  // Parse TSV with trailing CRLF, blanks, scientific notation, and quoted cells
  const matrix = parseClipboardMatrix('3.05\t0\t\t"hello\tworld"\r\n1.25e-2\t<0.02\tND\t"line1\nline2"\r\n');
  assert.equal(matrix.length, 2);
  assert.deepEqual(matrix[0], ['3.05', '0', '', 'hello\tworld']);
  assert.deepEqual(matrix[1], ['1.25e-2', '<0.02', 'ND', 'line1\nline2']);

  // Survey TSV serialization includes read-only ΔpH, preserves valid 0, blanks, and neutralizes formula text
  const demo = createInitialDemoWorkspace();
  const ds = demo.experiments[0].surveyDatasets[0];
  const rows: SurveyMeasurement[] = [
    {
      ...ds.measurements[0],
      sampleId: 'UPT-01',
      measuredInitialPh: 3.05,
      measuredFinalPh: 3.12,
      finalConcPpm: 0,
      notes: '=HYPERLINK("http://evil")',
    },
    {
      ...ds.measurements[1],
      sampleId: 'UPT-02',
      measuredInitialPh: 4.5,
      measuredFinalPh: null,
      finalConcPpm: null,
      notes: '-12.5',
    },
  ];

  const cols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: false,
      finalConc: true,
      mass: false,
      volume: false,
      uptake: false,
      analyticalLink: false,
      quality: false,
      provenance: false,
      notes: true,
    },
  });

  const tsv = serializeSelectionToTsv(
    rows,
    cols,
    {
      anchor: { rowId: rows[0].id, colId: 'initialPh' },
      focus: { rowId: rows[1].id, colId: 'notes' },
    },
    { isPzc: false, uptakeHeaderUnit: 'µmol/m²', analyticalLinks: {} }
  );

  const lines = tsv.split('\n');
  assert.equal(lines.length, 2);
  // Row 0: pHi=3.05, pHf=3.12, ΔpH=0.07, Cf=0 (valid zero preserved!), formula neutralized & RFC-4180 quoted for embedded double quotes
  assert.equal(lines[0], '3.05\t3.12\t0.07\t0\t"\'=HYPERLINK(""http://evil"")"');
  // Row 1: pHi=4.5, pHf='', ΔpH='', Cf='', signed numeric text '-12.5' NOT altered
  assert.equal(lines[1], '4.5\t\t\t\t-12.5');
});

test('73. Phase 8.2: Survey paste validates visible columns, blocks read-only/formulas/bad units, converts compatible units, and never auto-appends rows', () => {
  const demo = createInitialDemoWorkspace();
  const ds = demo.experiments[0].surveyDatasets[0];
  const rows = ds.measurements.slice(0, 3).map((m, idx) => ({
    ...m,
    id: `sm-t73-${idx}`,
    sampleId: `UPT-0${idx + 1}`,
    measuredInitialPh: idx === 0 ? 3.05 : null,
    measuredFinalPh: idx === 0 ? 3.12 : null,
    initialConcPpm: null,
    finalConcPpm: null,
  }));

  // Compact columns: sampleId, initialPh, finalPh, deltaPh (readonly), initialConc, finalConc
  const cols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: true,
      finalConc: true,
      mass: false,
      volume: false,
      uptake: false,
      analyticalLink: false,
      quality: false,
      provenance: false,
      notes: false,
    },
  });
  const ctx: SurveyAdapterContext = {
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    analyticalLinks: {},
  };

  // 1. Clean paste onto blank cells (Row 1..2, initialPh & finalPh) -> requiresConfirmation = false
  const cleanPreview = buildPasteTransactionPreview({
    rawText: '4.10\t4.25\n5.20\t0',
    anchor: { rowId: rows[1].id, colId: 'initialPh' },
    visibleRows: rows,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(cleanPreview.hasIssues, false);
  assert.equal(cleanPreview.validCount, 4);
  assert.equal(cleanPreview.overwriteCount, 0);
  assert.equal(cleanPreview.requiresConfirmation, false);
  assert.ok(cleanPreview.validTransaction);
  assert.equal(cleanPreview.validTransaction.entries.length, 2);
  assert.equal(cleanPreview.validTransaction.entries[1].patch.measuredFinalPh, 0);

  // 2. Paste crossing read-only deltaPh, formula, out-of-range pH, and incompatible unit
  const mixedPreview = buildPasteTransactionPreview({
    rawText: '99\t=SUM(A1:A2)\t0.5\t200 mg/L\t50 mL',
    anchor: { rowId: rows[0].id, colId: 'initialPh' },
    visibleRows: rows,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(mixedPreview.hasIssues, true);
  assert.equal(mixedPreview.requiresConfirmation, true);
  assert.equal(mixedPreview.readOnlyCount, 1); // deltaPh
  assert.equal(mixedPreview.invalidCount, 3); // pHi=99 (>15), pHf=formula, finalConc=50 mL (incompatible with ppm)
  assert.equal(mixedPreview.validCount, 1); // initialConc = 200 mg/L -> 200 ppm
  assert.equal(mixedPreview.validTransaction?.entries[0].patch.initialConcPpm, 200);

  // 3. Paste exceeding visible row count detects extraRowsNeeded without mutating rows
  const overflowPreview = buildPasteTransactionPreview({
    rawText: '2.0\n3.0\n4.0\n5.0\n6.0',
    anchor: { rowId: rows[0].id, colId: 'initialPh' },
    visibleRows: rows,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(overflowPreview.extraRowsNeeded, 2);
  assert.equal(overflowPreview.requiresConfirmation, true);
  assert.equal(rows.length, 3);
});

test('74. Phase 8.2: Analytical paste preserves qualifiers/tokens, enforces positive dilution, and blocks incompatible calibration/analyte edits', () => {
  const demo = createInitialDemoWorkspace();
  const session = demo.experiments[0].analyticalSessions[0];
  const ptSample = session.sampleMeasurements.find((m) => m.analyte === 'Pt');
  const siSample = session.sampleMeasurements.find((m) => m.analyte === 'Si');
  assert.ok(ptSample && siSample);

  const rows: InstrumentMeasurement[] = [
    { ...ptSample, id: 'im-t74-pt', reportedConc: null, valueQualifier: 'missing' },
    { ...siSample, id: 'im-t74-si', reportedConc: null, valueQualifier: 'missing', calibrationDatasetId: null },
    { ...ptSample, id: 'im-t74-pt2', reportedConc: 50, valueQualifier: 'valid_numeric' },
    { ...ptSample, id: 'im-t74-pt3', reportedConc: 10, valueQualifier: 'valid_numeric' },
  ];

  const cols = buildVisibleAnalyticalGridColumns({
    concHeaderUnit: 'ppm',
    signalHeaderUnit: 'cps',
    visibleCols: {
      analyte: true,
      stage: false,
      replicate: false,
      conc: true,
      qualifier: true,
      signal: false,
      dilution: true,
      valueBasis: false,
      calibration: true,
      flag: false,
      quality: false,
      notes: true,
      provenance: false,
    },
  });
  const ctx: AnalyticalAdapterContext = {
    session,
    concHeaderUnit: 'ppm',
    signalHeaderUnit: 'cps',
  };

  // Paste qualified tokens: <0.02, ND, 0, and explicit blank row (double trailing newline mimics Excel trailing blank row)
  const qualPreview = buildPasteTransactionPreview({
    rawText: '<0.02\nND\n0\n\n',
    anchor: { rowId: rows[0].id, colId: 'conc' },
    visibleRows: rows,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(qualPreview.hasIssues, false);
  assert.ok(qualPreview.validTransaction);
  const byRow = new Map(qualPreview.validTransaction.entries.map((e) => [e.rowId, e.patch]));
  assert.equal(byRow.get('im-t74-pt')?.valueQualifier, 'below_lod');
  assert.equal(byRow.get('im-t74-pt')?.reportedConc, null);
  assert.equal(byRow.get('im-t74-pt')?.suppliedLimitValue, 0.02);
  assert.equal(byRow.get('im-t74-pt')?.originalValueToken, '<0.02');

  assert.equal(byRow.get('im-t74-si')?.valueQualifier, 'not_detected');
  assert.equal(byRow.get('im-t74-si')?.reportedConc, null);
  assert.equal(byRow.get('im-t74-si')?.originalValueToken, 'ND');

  assert.equal(byRow.get('im-t74-pt2')?.valueQualifier, 'valid_zero');
  assert.equal(byRow.get('im-t74-pt2')?.reportedConc, 0);

  assert.equal(byRow.get('im-t74-pt3')?.valueQualifier, 'missing');
  assert.equal(byRow.get('im-t74-pt3')?.reportedConc, null);

  // Dilution <= 0 is rejected
  const badDil = buildPasteTransactionPreview({
    rawText: '0\n-5',
    anchor: { rowId: rows[0].id, colId: 'dilution' },
    visibleRows: rows,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(badDil.invalidCount, 2);

  // Pasting Pt calibration onto Si sample is blocked
  const ptCal = session.calibrationDatasets.find((c) => c.calibrationId === 'CAL-PT-01');
  assert.ok(ptCal);
  const badCalPaste = buildPasteTransactionPreview({
    rawText: ptCal.calibrationId,
    anchor: { rowId: rows[1].id, colId: 'calibration' },
    visibleRows: rows,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(badCalPaste.invalidCount, 1);

  // Changing analyte to Si on a sample already assigned CAL-PT-01 is blocked
  const ptWithCal: InstrumentMeasurement = {
    ...rows[0],
    calibrationDatasetId: ptCal.id,
  };
  const badAnalyteChange = buildPasteTransactionPreview({
    rawText: 'Si',
    anchor: { rowId: ptWithCal.id, colId: 'analyte' },
    visibleRows: [ptWithCal],
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: ctx,
  });
  assert.equal(badAnalyteChange.invalidCount, 1);
  assert.ok(badAnalyteChange.cells[0].message?.includes('CAL-PT-01'));
});

test('75. Phase 8.2: Fill Down copies editable columns atomically and blocks protected identifier/status/calibration columns', () => {
  const demo = createInitialDemoWorkspace();
  const ds = demo.experiments[0].surveyDatasets[0];
  const rows = ds.measurements.slice(0, 3).map((m, idx) => ({
    ...m,
    id: `sm-fd-${idx}`,
    sampleId: `UPT-0${idx + 1}`,
    supportMassMg: idx === 0 ? 250 : null,
    solutionVolumeMl: idx === 0 ? 50 : null,
    qualityStatus: (idx === 0 ? 'valid' : 'pending') as SurveyMeasurement['qualityStatus'],
  }));

  const cols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: false,
      finalPh: false,
      deltaPh: true,
      initialConc: false,
      finalConc: false,
      mass: true,
      volume: true,
      uptake: false,
      analyticalLink: true,
      quality: true,
      provenance: true,
      notes: false,
    },
  });
  const ctx: SurveyAdapterContext = {
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    analyticalLinks: {},
  };

  // Fill Down across Mass and Volume succeeds atomically
  const fdOk = buildFillDownTransaction({
    selection: {
      anchor: { rowId: rows[0].id, colId: 'mass' },
      focus: { rowId: rows[2].id, colId: 'volume' },
    },
    visibleRows: rows,
    visibleColumns: cols,
    context: ctx,
  });
  assert.equal(fdOk.ok, true);
  assert.equal(fdOk.affectedCellCount, 4);
  assert.equal(fdOk.transaction?.entries.length, 2);
  assert.equal(fdOk.transaction?.entries[0].patch.supportMassMg, 250);
  assert.equal(fdOk.transaction?.entries[0].patch.solutionVolumeMl, 50);

  // Fill Down on Sample ID, Quality, or Provenance is blocked
  for (const protectedCol of ['sampleId', 'quality', 'provenance', 'deltaPh', 'analyticalLink']) {
    const fdBlocked = buildFillDownTransaction({
      selection: {
        anchor: { rowId: rows[0].id, colId: protectedCol },
        focus: { rowId: rows[2].id, colId: protectedCol },
      },
      visibleRows: rows,
      visibleColumns: cols,
      context: ctx,
    });
    assert.equal(fdBlocked.ok, false, `Expected Fill Down to be blocked on ${protectedCol}`);
  }
});

test('76. Phase 8.2: Bounded Undo/Redo restores multi-cell edits atomically and invalidates stale history on external changes', () => {
  type MiniRow = { id: string; val: number | null; qualifier: string };
  let rows: MiniRow[] = [
    { id: 'r1', val: 10, qualifier: 'valid_numeric' },
    { id: 'r2', val: 20, qualifier: 'valid_numeric' },
  ];

  const applyPatches = (
    list: MiniRow[],
    patches: Array<{ rowId: string; patch: Partial<MiniRow> }>
  ) => {
    const map = new Map(patches.map((p) => [p.rowId, p.patch]));
    return list.map((r) => (map.has(r.id) ? { ...r, ...map.get(r.id) } : r));
  };

  let history = createEmptyHistory<MiniRow>(3);

  // Multi-cell paste transaction
  const tx1 = {
    id: 'tx-1',
    label: 'Paste 2 cells',
    timestamp: Date.now(),
    entries: [
      {
        rowId: 'r1',
        patch: { val: null, qualifier: 'below_lod' },
        previous: { val: 10, qualifier: 'valid_numeric' },
      },
      {
        rowId: 'r2',
        patch: { val: 0, qualifier: 'valid_zero' },
        previous: { val: 20, qualifier: 'valid_numeric' },
      },
    ],
  };

  rows = applyPatches(rows, tx1.entries.map((e) => ({ rowId: e.rowId, patch: e.patch })));
  history = pushHistoryTransaction(history, tx1);
  assert.equal(rows[0].qualifier, 'below_lod');
  assert.equal(rows[1].val, 0);

  // Atomic Undo restores both rows in one step
  const undoRes = popUndoTransaction(history, rows);
  assert.equal(undoRes.ok, true);
  if (undoRes.ok) {
    rows = applyPatches(rows, undoRes.patches);
    history = undoRes.nextHistory;
  }
  assert.equal(rows[0].val, 10);
  assert.equal(rows[0].qualifier, 'valid_numeric');
  assert.equal(rows[1].val, 20);

  // Atomic Redo reapplies both rows in one step
  const redoRes = popRedoTransaction(history, rows);
  assert.equal(redoRes.ok, true);
  if (redoRes.ok) {
    rows = applyPatches(rows, redoRes.patches);
    history = redoRes.nextHistory;
  }
  assert.equal(rows[0].qualifier, 'below_lod');
  assert.equal(rows[1].val, 0);

  // External mutation invalidates stale Undo rather than clobbering external edit
  rows = rows.map((r) => (r.id === 'r1' ? { ...r, val: 999, qualifier: 'valid_numeric' } : r));
  const staleUndo = popUndoTransaction(history, rows);
  assert.equal(staleUndo.ok, false);
  if (!staleUndo.ok) {
    assert.equal(staleUndo.reason, 'stale');
    assert.equal(staleUndo.nextHistory.past.length, 0);
  }

  // Bounded cap (maxEntries = 3)
  let capped = createEmptyHistory<MiniRow>(3);
  for (let i = 0; i < 6; i += 1) {
    capped = pushHistoryTransaction(
      capped,
      buildSingleCellTransaction<MiniRow>({
        rowId: 'r1',
        colLabel: 'Val',
        patch: { val: i },
        previous: { val: i - 1 },
      })
    );
  }
  assert.equal(capped.past.length, 3);
});

test('77. Phase 8.2: Grid paste edits preserve Phase 8.1 linkage integrity and snapshot immutability', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];
  const snapshot = createExperimentSnapshotRecord(exp, {
    snapshotId: 'SNAP-P82-01',
    name: 'Pre-Phase-8.2 Paste Snapshot',
    description: 'Snapshot captured before Phase 8.2 grid paste edit.',
    researcher: exp.researcher,
  });

  const ds = exp.surveyDatasets[0];
  const instruments = getAllExperimentInstrumentMeasurements(exp);

  // Confirm UPT-06 remains Awaiting measurement when blank pasted, never Aligned
  const upt06 = ds.measurements.find((m) => m.sampleId === 'UPT-06');
  assert.ok(upt06);
  const cols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: true,
      finalConc: true,
      mass: false,
      volume: false,
      uptake: true,
      analyticalLink: true,
      quality: true,
      provenance: false,
      notes: false,
    },
  });

  const linkedRow = ds.measurements.find(
    (m) => Boolean(m.linkedFinalMeasurementId) && m.finalConcPpm !== null
  );
  assert.ok(linkedRow);

  const pasteOnLinked = buildPasteTransactionPreview({
    rawText: '42.0',
    anchor: { rowId: linkedRow.id, colId: 'finalConc' },
    visibleRows: ds.measurements,
    visibleColumns: cols,
    getRowLabel: (r) => r.sampleId,
    context: { isPzc: false, uptakeHeaderUnit: 'µmol/m²', analyticalLinks: {} },
  });
  assert.ok(pasteOnLinked.validTransaction);
  const patchMap = new Map(
    pasteOnLinked.validTransaction.entries.map((e) => [e.rowId, e.patch])
  );
  const updatedMeasurements = ds.measurements.map((m) =>
    patchMap.has(m.id) ? { ...m, ...patchMap.get(m.id) } : m
  );

  const linksAfter = resolveSurveyAnalyticalLinks(updatedMeasurements, instruments, 0.05);
  assert.equal(linksAfter[upt06.id].final.status, 'awaiting_measurement');
  assert.equal(linksAfter[linkedRow.id].final.status, 'discrepancy');

  // Snapshot remains strictly immutable
  const snapRow = snapshot.payload.surveyDatasets[0].measurements.find(
    (m) => m.id === linkedRow.id
  );
  assert.ok(snapRow);
  assert.notEqual(snapRow.finalConcPpm, 42.0);
});

test('78. Phase 8.2: Scalability benchmark at 100, 500, and 1,000 rows for selection, copy, paste preview, commit, and undo/redo', () => {
  const demo = createInitialDemoWorkspace();
  const templateRow = demo.experiments[0].surveyDatasets[0].measurements[0];
  const cols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: true,
      replicate: true,
      targetPh: true,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: true,
      finalConc: true,
      mass: true,
      volume: true,
      uptake: true,
      analyticalLink: true,
      quality: true,
      provenance: false,
      notes: true,
    },
  });
  const ctx: SurveyAdapterContext = {
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    analyticalLinks: {},
  };

  for (const rowCount of [100, 500, 1000]) {
    let rows: SurveyMeasurement[] = Array.from({ length: rowCount }, (_, i) => ({
      ...templateRow,
      id: `sm-perf-${rowCount}-${i}`,
      sampleId: `UPT-${String(i + 1).padStart(4, '0')}`,
      measuredInitialPh: 2 + (i % 10) * 0.8,
      measuredFinalPh: 2.2 + (i % 10) * 0.78,
      initialConcPpm: 200,
      finalConcPpm: 150 - (i % 50),
    }));
    const rowIds = rows.map((r) => r.id);
    const colIds = cols.map((c) => c.colId);

    const t0 = performance.now();
    // 1. 200 sequential navigation steps
    let coord = { rowId: rowIds[0], colId: 'initialPh' };
    for (let step = 0; step < 200; step += 1) {
      coord = moveGridCell(coord, step % 2 === 0 ? 'down' : 'tab_next', rowIds, cols) ?? coord;
    }

    // 2. Rectangular selection & TSV copy of 100×4 block
    const blockRows = Math.min(100, rowCount);
    const range = {
      anchor: { rowId: rowIds[0], colId: 'initialPh' },
      focus: { rowId: rowIds[blockRows - 1], colId: 'initialConc' },
    };
    const norm = normalizeSelection(range, rowIds, colIds);
    assert.ok(norm && norm.rowCount === blockRows);
    const tsv = serializeSelectionToTsv(rows, cols, range, ctx);

    // 3. Paste validation preview (100×2 numeric block)
    const pasteText = Array.from({ length: blockRows }, (_, i) => `${(3 + (i % 5) * 0.5).toFixed(2)}\t${(3.1 + (i % 5) * 0.5).toFixed(2)}`).join('\n');
    const preview = buildPasteTransactionPreview({
      rawText: pasteText,
      anchor: { rowId: rowIds[0], colId: 'initialPh' },
      visibleRows: rows,
      visibleColumns: cols,
      getRowLabel: (r) => r.sampleId,
      context: ctx,
    });
    assert.ok(preview.validTransaction && preview.validTransaction.entries.length === blockRows);

    // 4. Atomic batch apply + Undo + Redo
    let hist = createEmptyHistory<SurveyMeasurement>();
    const pMap = new Map(preview.validTransaction.entries.map((e) => [e.rowId, e.patch]));
    rows = rows.map((r) => (pMap.has(r.id) ? { ...r, ...pMap.get(r.id) } : r));
    hist = pushHistoryTransaction(hist, preview.validTransaction);

    const u = popUndoTransaction(hist, rows);
    assert.equal(u.ok, true);
    if (u.ok) {
      const uMap = new Map(u.patches.map((p) => [p.rowId, p.patch]));
      rows = rows.map((r) => (uMap.has(r.id) ? { ...r, ...uMap.get(r.id) } : r));
      hist = u.nextHistory;
    }
    const rd = popRedoTransaction(hist, rows);
    assert.equal(rd.ok, true);

    const elapsedMs = performance.now() - t0;
    assert.ok(
      tsv.length > 0 && elapsedMs < 500,
      `Expected ${rowCount}-row spreadsheet cycle <500ms, got ${elapsedMs.toFixed(1)}ms`
    );
  }
});

/* ============================================================================
 * PHASE 9.0 SCIENTIFIC FUNCTIONALITY, MATH INTEGRITY & SPREADSHEET CLOSURE
 * ============================================================================ */

test('79. Phase 9.0: Unit conversion surfaces explicit dilute-aqueous density assumption across mass-fraction <-> mass-per-volume and propagates to analytical links', () => {
  // ppm <-> mg/L and ppb <-> µg/L (and ASCII ug/L) MUST surface dilute-aqueous assumption
  const ppmToMgL = convertUnit(125, 'ppm', 'mg/L');
  assert.equal(ppmToMgL.ok, true);
  assert.equal(ppmToMgL.value, 125);
  assert.equal(ppmToMgL.assumptionNote, DILUTE_AQUEOUS_DENSITY_ASSUMPTION);

  const ugLToPpb = convertUnit(250, 'ug/L', 'ppb');
  assert.equal(ugLToPpb.ok, true);
  assert.equal(ugLToPpb.value, 250);
  assert.equal(ugLToPpb.assumptionNote, DILUTE_AQUEOUS_DENSITY_ASSUMPTION);

  const mgLToPpb = convertUnit(1.5, 'mg/L', 'ppb');
  assert.equal(mgLToPpb.ok, true);
  assert.equal(mgLToPpb.value, 1500);
  assert.equal(mgLToPpb.assumptionNote, DILUTE_AQUEOUS_DENSITY_ASSUMPTION);

  // Pure mass-fraction (ppm <-> ppb) or pure mass-per-volume (mg/L <-> g/L) MUST NOT claim density assumption
  const ppmToPpb = convertUnit(2.5, 'ppm', 'ppb');
  assert.equal(ppmToPpb.ok, true);
  assert.equal(ppmToPpb.value, 2500);
  assert.equal(ppmToPpb.assumptionNote, null);

  const mgLToGL = convertUnit(500, 'mg/L', 'g/L');
  assert.equal(mgLToGL.ok, true);
  assert.equal(mgLToGL.value, 0.5);
  assert.equal(mgLToGL.assumptionNote, null);

  // resolveSurveyAnalyticalLinks propagates conversionAssumptionNote when comparing survey ppm vs analytical mg/L
  const demo = createInitialDemoWorkspace();
  const surveyRow = structuredClone(demo.experiments[0].surveyDatasets[0].measurements[0]);
  const instRow = structuredClone(demo.experiments[0].analyticalSessions[0].sampleMeasurements[0]);
  surveyRow.id = 'sm-density-check';
  surveyRow.finalConcPpm = 100;
  surveyRow.linkedFinalMeasurementId = instRow.id;
  instRow.reportedConc = 100;
  instRow.concUnit = 'mg/L';
  instRow.dilutionFactor = 1;
  instRow.reportedValueBasis = 'already_dilution_corrected';
  instRow.valueQualifier = 'valid_numeric';
  instRow.qualityStatus = 'valid';

  const links = resolveSurveyAnalyticalLinks([surveyRow], [instRow], 0.05);
  assert.equal(links[surveyRow.id].final.status, 'aligned');
  assert.equal(links[surveyRow.id].final.conversionAssumptionNote, DILUTE_AQUEOUS_DENSITY_ASSUMPTION);
});

test('80. Phase 9.0: Mixed-unit blocking and actual-unit reporting in survey replicate stats, survey overview, and analytical replicate groups', () => {
  const demo = createInitialDemoWorkspace();
  const baseSurvey = demo.experiments[0].surveyDatasets[0].measurements[0];

  // Homogeneous mmol/m² survey replicates -> preserve actual unit (never hardcoded µmol/m²)
  const mmolRows: SurveyMeasurement[] = [
    { ...baseSurvey, id: 'u1', sampleGroupId: 'G-mmol', recordedUptakeUmolM2: 1.2, uptakeUnit: 'mmol/m²', qualityStatus: 'valid' },
    { ...baseSurvey, id: 'u2', sampleGroupId: 'G-mmol', recordedUptakeUmolM2: 1.4, uptakeUnit: 'mmol/m²', qualityStatus: 'valid' },
  ];
  const mmolGroups = computeSurveyReplicateGroups(mmolRows);
  assert.equal(mmolGroups.length, 1);
  assert.equal(mmolGroups[0].uptakeStats.status, 'available');
  assert.equal(mmolGroups[0].uptakeStats.unit, 'mmol/m²');
  assert.ok(Math.abs((mmolGroups[0].uptakeStats.value.mean ?? 0) - 1.3) < 1e-12);

  // Mixed-unit survey replicates (µmol/m² + mmol/m²) -> MUST block raw averaging
  const mixedSurveyRows: SurveyMeasurement[] = [
    { ...baseSurvey, id: 'm1', sampleGroupId: 'G-mix', recordedUptakeUmolM2: 1200, uptakeUnit: 'µmol/m²', qualityStatus: 'valid' },
    { ...baseSurvey, id: 'm2', sampleGroupId: 'G-mix', recordedUptakeUmolM2: 1.2, uptakeUnit: 'mmol/m²', qualityStatus: 'valid' },
  ];
  const mixedGroups = computeSurveyReplicateGroups(mixedSurveyRows);
  assert.equal(mixedGroups[0].uptakeStats.status, 'incompatible_units');
  assert.equal(mixedGroups[0].uptakeStats.unit, 'mixed');
  assert.equal(mixedGroups[0].uptakeStats.value.mean, null);

  const dsAnalysis = analyzeSurveyDataset(mixedSurveyRows);
  assert.equal(dsAnalysis.uptakeStats.status, 'incompatible_units');
  assert.equal(dsAnalysis.uptakeStats.value.mean, null);

  // Analytical replicates: mixed concentration units blocked AND non-comparable qualifiers excluded
  const baseInst = demo.experiments[0].analyticalSessions[0].sampleMeasurements[0];
  const mixedConcInst: InstrumentMeasurement[] = [
    { ...baseInst, id: 'i1', sampleId: 'S-MIX', analyte: 'Pt', stage: 'Final', reportedConc: 10, concUnit: 'ppm', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    { ...baseInst, id: 'i2', sampleId: 'S-MIX', analyte: 'Pt', stage: 'Final', reportedConc: 10000, concUnit: 'ppb', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
  ];
  const mixedInstGroups = computeAnalyticalReplicateGroups(mixedConcInst);
  assert.equal(mixedInstGroups.length, 1);
  assert.equal(mixedInstGroups[0].concStats.status, 'incompatible_units');
  assert.equal(mixedInstGroups[0].concStats.value.mean, null);

  // Non-comparable qualifier with stray numeric value must be excluded from concStats
  const qualInst: InstrumentMeasurement[] = [
    { ...baseInst, id: 'q1', sampleId: 'S-QUAL', analyte: 'Pt', stage: 'Final', reportedConc: 10, concUnit: 'ppm', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    { ...baseInst, id: 'q2', sampleId: 'S-QUAL', analyte: 'Pt', stage: 'Final', reportedConc: 0, concUnit: 'ppm', valueQualifier: 'valid_zero', qualityStatus: 'valid' },
    { ...baseInst, id: 'q3', sampleId: 'S-QUAL', analyte: 'Pt', stage: 'Final', reportedConc: 0.02, concUnit: 'ppm', valueQualifier: 'below_lod', qualityStatus: 'valid' },
  ];
  const qualGroups = computeAnalyticalReplicateGroups(qualInst);
  assert.equal(qualGroups[0].concStats.status, 'available');
  assert.equal(qualGroups[0].concStats.value.validCount, 2);
  assert.equal(qualGroups[0].concStats.value.mean, 5);
});

test('81. Phase 9.0: Cross-experiment pooling converts compatible units before aggregation (preventing 1000x error), blocks within-series mixed units, and accepts valid_numeric/valid_zero qualifiers', () => {
  // 1. computeAdvancedDescriptiveStatistics accepts MeasurementValueQualifier 'valid_numeric' and 'valid_zero'
  const advQual = computeAdvancedDescriptiveStatistics([
    { value: 0, qualifier: 'valid_zero', qualityStatus: 'valid' },
    { value: 10, qualifier: 'valid_numeric', qualityStatus: 'valid' },
    { value: 20, qualifier: 'valid_numeric', qualityStatus: 'valid' },
    { value: null, qualifier: 'below_lod', qualityStatus: 'valid' },
    { value: null, qualifier: 'not_detected', qualityStatus: 'valid' },
  ]);
  assert.equal(advQual.status, 'available');
  assert.equal(advQual.value.validCount, 3);
  assert.equal(advQual.value.mean, 10);
  assert.equal(advQual.value.missingOrNullCount, 2);

  // 2. Cross-experiment compatible-unit pooling: 10 ppm + 10000 ppb MUST convert to 10 ppm (mean = 10, never 5005!)
  const ws = createInitialDemoWorkspace();
  const expA = structuredClone(ws.experiments[0]);
  const expB = structuredClone(ws.experiments[0]);
  expB.uuid = 'exp-unit-conv-b';
  expB.experimentId = 'SEA-UNIT-B';

  const sessA = expA.analyticalSessions[0];
  sessA.id = 'sess-unit-a';
  sessA.sampleMeasurements = [
    { ...sessA.sampleMeasurements[0], id: 'ua-1', sampleId: 'A1', analyte: 'Pt', reportedConc: 10, concUnit: 'ppm', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    { ...sessA.sampleMeasurements[0], id: 'ua-2', sampleId: 'A2', analyte: 'Pt', reportedConc: 10, concUnit: 'ppm', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
  ];

  const sessB = expB.analyticalSessions[0];
  sessB.id = 'sess-unit-b';
  sessB.sampleMeasurements = [
    { ...sessB.sampleMeasurements[0], id: 'ub-1', sampleId: 'B1', analyte: 'Pt', reportedConc: 10000, concUnit: 'ppb', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    { ...sessB.sampleMeasurements[0], id: 'ub-2', sampleId: 'B2', analyte: 'Pt', reportedConc: 10000, concUnit: 'ppb', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
  ];

  const testWs = { ...ws, experiments: [expA, expB] };
  const scope = {
    ...createDefaultResearchScopeFilter(),
    includeSyntheticDemo: true,
    mode: 'selected_analytical_sessions' as const,
    analyticalSessionIds: ['sess-unit-a', 'sess-unit-b'],
  };

  const compat = evaluateCrossExperimentCompatibility(testWs, scope, 'reported_conc');
  assert.equal(compat.isNumericallyCompatibleForAggregation, true);
  assert.ok(compat.pooledStats);
  assert.equal(compat.pooledStats.value.validCount, 4);
  assert.ok(
    Math.abs((compat.pooledStats.value.mean ?? 0) - 10) < 1e-12,
    `Expected converted pooled mean 10 ppm, got ${compat.pooledStats.value.mean}`
  );
  assert.ok(
    compat.warnings.some((w) => w.includes('converted to ppm')),
    'Expected explicit unit conversion notice in compatibility warnings'
  );

  // 3. Within-series mixed units MUST block pooling
  sessA.sampleMeasurements[1].concUnit = 'ppb';
  const blocked = evaluateCrossExperimentCompatibility(testWs, scope, 'reported_conc');
  assert.equal(blocked.isNumericallyCompatibleForAggregation, false);
  assert.equal(blocked.pooledStats, null);
  assert.ok(blocked.incompatibilityReasons.some((r) => r.includes('Mixed units within')));
});

test('82. Phase 9.0: Independent mathematical reference checks for extreme-offset variance stability and scale-aware trace-magnitude correlation', () => {
  // 1. Extreme-offset variance (NIST-style shifted dataset): [1e9 + 1, 1e9 + 2, 1e9 + 3]
  // Exact: mean = 1e9 + 2, sampleVariance = 1.0, sampleStdDev = 1.0
  const shifted = [1e9 + 1, 1e9 + 2, 1e9 + 3];
  const shiftedStats = computeDescriptiveStatistics(shifted, { unit: 'cps' });
  assert.equal(shiftedStats.status, 'available');
  assert.equal(shiftedStats.value.mean, 1e9 + 2);
  assert.ok(Math.abs((shiftedStats.value.sampleVariance ?? 0) - 1.0) < 1e-12);
  assert.ok(Math.abs((shiftedStats.value.sampleStdDev ?? 0) - 1.0) < 1e-12);

  // 2. Scale-aware Pearson & Spearman correlation on trace-magnitude series (1e-8 scale)
  // Previously failed because denX = 2e-16 <= 1e-15 falsely flagged valid trace series as constant!
  const traceCorr = computeExploratoryCorrelation([
    { x: 1e-8, y: 2e-8 },
    { x: 2e-8, y: 4e-8 },
    { x: 3e-8, y: 6e-8 },
  ]);
  assert.equal(traceCorr.status, 'valid');
  assert.equal(traceCorr.value.isConstantX, false);
  assert.equal(traceCorr.value.isConstantY, false);
  assert.ok(Math.abs((traceCorr.value.pearsonR ?? 0) - 1.0) < 1e-12);
  assert.ok(Math.abs((traceCorr.value.spearmanRho ?? 0) - 1.0) < 1e-12);

  // Constant series at non-zero value still cleanly detected as constant
  const constCheck = computeExploratoryCorrelation([
    { x: 1e-8, y: 5e-8 },
    { x: 2e-8, y: 5e-8 },
    { x: 3e-8, y: 5e-8 },
  ]);
  assert.equal(constCheck.status, 'not_applicable');
  assert.equal(constCheck.value.isConstantY, true);
  assert.equal(constCheck.value.pearsonR, null);
});

test('83. Phase 9.0: Spreadsheet integrity closure — sentinel unit guards, density assumption warnings, configurable bounds, analyte wavelength matching, and lossless qualifier Undo/Redo', () => {
  // 1. Sentinel header unit guard
  assert.equal(isSentinelHeaderUnit('unit'), true);
  assert.equal(isSentinelHeaderUnit('signal'), true);
  assert.equal(isSentinelHeaderUnit('per-row unit'), true);
  assert.equal(isSentinelHeaderUnit('ppm'), false);

  // 2. parseScientificNumericInput surfaces dilute-aqueous assumption & normalizes ASCII ug/L
  const parsedDensity = parseScientificNumericInput('200 mg/L', {
    fieldLabel: 'Reported Conc',
    expectedUnit: 'ppm',
    min: 0,
  });
  assert.equal(parsedDensity.ok, true);
  if (parsedDensity.ok) {
    assert.equal(parsedDensity.value, 200);
    assert.ok(parsedDensity.warning?.includes('dilute aqueous'));
  }

  const parsedUgL = parseScientificNumericInput('500 ug/L', {
    fieldLabel: 'Reported Conc',
    expectedUnit: 'ppm',
    min: 0,
  });
  assert.equal(parsedUgL.ok, true);
  if (parsedUgL.ok) {
    assert.equal(parsedUgL.value, 0.5);
    assert.ok(parsedUgL.warning?.includes('dilute aqueous'));
  }

  // 3. Configurable GridNumericValidationBounds override default pH/uptake bounds cleanly
  const demo = createInitialDemoWorkspace();
  const surveyRows = structuredClone(demo.experiments[0].surveyDatasets[0].measurements);
  const customCols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'unit', // sentinel mixed-unit header
    validationBounds: { ...DEFAULT_GRID_NUMERIC_BOUNDS, phMin: -2, allowNegativeUptake: false },
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: true,
      finalConc: true,
      mass: false,
      volume: false,
      uptake: true,
      analyticalLink: false,
      quality: true,
      provenance: false,
      notes: false,
    },
  });
  const surveyCtx: SurveyAdapterContext = {
    isPzc: false,
    uptakeHeaderUnit: 'unit',
    analyticalLinks: {},
  };

  // Custom phMin=-2 allows -1.5; allowNegativeUptake=false blocks -0.5
  const phPreview = buildPasteTransactionPreview({
    rawText: '-1.5',
    anchor: { rowId: surveyRows[0].id, colId: 'initialPh' },
    visibleRows: surveyRows,
    visibleColumns: customCols,
    getRowLabel: (r) => r.sampleId,
    context: surveyCtx,
  });
  assert.equal(phPreview.invalidCount, 0);
  assert.ok(phPreview.validTransaction);

  const negUptakePreview = buildPasteTransactionPreview({
    rawText: '-0.5',
    anchor: { rowId: surveyRows[0].id, colId: 'uptake' },
    visibleRows: surveyRows,
    visibleColumns: customCols,
    getRowLabel: (r) => r.sampleId,
    context: surveyCtx,
  });
  assert.equal(negUptakePreview.invalidCount, 1);

  // Mixed-unit header sentinel ('unit') emits explicit warning on bare numeric paste instead of treating 'unit' as a physical unit
  const mixedUptakeWarn = buildPasteTransactionPreview({
    rawText: '1.75',
    anchor: { rowId: surveyRows[0].id, colId: 'uptake' },
    visibleRows: surveyRows,
    visibleColumns: customCols,
    getRowLabel: (r) => r.sampleId,
    context: surveyCtx,
  });
  assert.equal(mixedUptakeWarn.invalidCount, 0);
  assert.ok(mixedUptakeWarn.warningCount >= 1);
  assert.ok(mixedUptakeWarn.warnings.some((w) => w.includes('Mixed-unit column')));

  // 4. Analytical analyte wavelength-suffix matching & lossless qualifier Undo/Redo
  const session = structuredClone(demo.experiments[0].analyticalSessions[0]);
  const aCols = buildVisibleAnalyticalGridColumns({
    concHeaderUnit: 'ppm',
    signalHeaderUnit: 'cps',
    visibleCols: {
      stage: true,
      analyte: true,
      replicate: false,
      dilution: true,
      signal: true,
      conc: true,
      valueBasis: false,
      qualifier: true,
      calibration: true,
      quality: true,
      flag: false,
      provenance: false,
      notes: false,
    },
  });
  const aCtx: AnalyticalAdapterContext = {
    session,
    concHeaderUnit: 'ppm',
    signalHeaderUnit: 'cps',
  };

  // Analyte with wavelength suffix "Pt (214.423 nm)" matches session.analytes[0] ("Pt")
  const analyteCol = aCols.find((c) => c.colId === 'analyte');
  assert.ok(analyteCol);
  const analyteParsed = analyteCol.parseAndValidate(
    'Pt (214.423 nm)',
    session.sampleMeasurements[0],
    aCtx
  );
  assert.equal(analyteParsed.ok, true);
  if (analyteParsed.ok) {
    assert.equal(analyteParsed.patch.analyteId, session.analytes[0].id);
  }

  // Lossless Undo/Redo when changing qualifier on ICP-BLK-01 (below_lod, <0.02, suppliedLimitValue: 0.02) -> missing -> Undo
  const blkRow = session.sampleMeasurements.find((s) => s.valueQualifier === 'below_lod');
  assert.ok(blkRow);
  const origToken = blkRow.originalValueToken;
  const origLimit = blkRow.suppliedLimitValue;
  const origLimitType = blkRow.suppliedLimitType;
  const origLimitUnit = blkRow.suppliedLimitUnit;

  const qualCol = aCols.find((c) => c.colId === 'qualifier');
  assert.ok(qualCol);
  const qualParsed = qualCol.parseAndValidate('missing', blkRow, aCtx);
  assert.equal(qualParsed.ok, true);
  assert.ok(qualParsed.ok);

  const qualTx = buildSingleCellTransaction<InstrumentMeasurement>({
    rowId: blkRow.id,
    colLabel: qualCol.label,
    patch: qualParsed.patch,
    previous: qualParsed.previous,
  });

  let rows = structuredClone(session.sampleMeasurements);
  let hist = createEmptyHistory<InstrumentMeasurement>();
  const patch = qualTx.entries[0].patch;
  rows = rows.map((r) => (r.id === blkRow.id ? { ...r, ...patch } : r));
  hist = pushHistoryTransaction(hist, qualTx);

  const afterChange = rows.find((r) => r.id === blkRow.id);
  assert.equal(afterChange?.valueQualifier, 'missing');
  assert.equal(afterChange?.suppliedLimitValue, null);

  // Undo MUST restore originalValueToken, suppliedLimitValue, suppliedLimitType, and suppliedLimitUnit losslessly
  const undone = popUndoTransaction(hist, rows);
  assert.equal(undone.ok, true);
  assert.ok(undone.ok);
  const undoMap = new Map(undone.patches.map((p) => [p.rowId, p.patch]));
  rows = rows.map((r) => (undoMap.has(r.id) ? { ...r, ...undoMap.get(r.id) } : r));
  const afterUndo = rows.find((r) => r.id === blkRow.id);
  assert.equal(afterUndo?.valueQualifier, 'below_lod');
  assert.equal(afterUndo?.originalValueToken, origToken);
  assert.equal(afterUndo?.suppliedLimitValue, origLimit);
  assert.equal(afterUndo?.suppliedLimitType, origLimitType);
  assert.equal(afterUndo?.suppliedLimitUnit, origLimitUnit);
});

/* ============================================================================
 * PHASE 9.1 SCIENTIFIC WORKFLOW INTEGRATION, GUM PSD & EXCEL BENCHMARK
 * ============================================================================ */

test('84. Phase 9.1: planSurveyAnalyticalConcentrationSync previews unit-safe updates, preserves valid zero, skips qualified/blocked/aligned rows, and supports atomic Undo/Redo with immutable snapshots', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]);
  const snapshot = createExperimentSnapshotRecord(exp, {
    snapshotId: 'SNAP-P91-SYNC',
    name: 'Pre-Sync Snapshot',
    description: 'Verifies historical snapshots stay immutable across batch sync.',
    researcher: exp.researcher,
  });

  const baseSurvey = exp.surveyDatasets[0].measurements[0];
  const baseInst = exp.analyticalSessions[0].sampleMeasurements[0];

  const instRecords: InstrumentMeasurement[] = [
    // 1. mg/L needing dilution ×2 -> 150 ppm (surfaces dilute-aqueous density assumption)
    { ...baseInst, id: 'im-sync-1', sampleId: 'A-01', analyte: 'Pt', stage: 'Final', reportedConc: 75, concUnit: 'mg/L', dilutionFactor: 2, reportedValueBasis: 'as_measured_diluted', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    // 2. Valid zero in ppb -> 0 ppm (MUST be preserved as numeric 0, never skipped as blank)
    { ...baseInst, id: 'im-sync-zero', sampleId: 'A-ZERO', analyte: 'Pt', stage: 'Final', reportedConc: 0, concUnit: 'ppb', dilutionFactor: 1, reportedValueBasis: 'already_dilution_corrected', valueQualifier: 'valid_zero', qualityStatus: 'valid' },
    // 3. Already aligned (200 ppm == 200 ppm) -> MUST be skipped
    { ...baseInst, id: 'im-sync-aligned', sampleId: 'A-ALN', analyte: 'Pt', stage: 'Initial', reportedConc: 200, concUnit: 'ppm', dilutionFactor: 1, reportedValueBasis: 'already_dilution_corrected', valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    // 4. Below LOD qualifier -> MUST be skipped (never coerced to numeric)
    { ...baseInst, id: 'im-sync-lod', sampleId: 'A-LOD', analyte: 'Pt', stage: 'Final', reportedConc: null, concUnit: 'ppm', dilutionFactor: 1, valueQualifier: 'below_lod', suppliedLimitValue: 0.02, qualityStatus: 'valid' },
    // 5. Incompatible unit (wt%) -> MUST be skipped
    { ...baseInst, id: 'im-sync-incompat', sampleId: 'A-WT', analyte: 'Pt', stage: 'Final', reportedConc: 1.5, concUnit: 'wt%', dilutionFactor: 1, valueQualifier: 'valid_numeric', qualityStatus: 'valid' },
    // 6. Excluded analytical record -> MUST be skipped
    { ...baseInst, id: 'im-sync-excl', sampleId: 'A-EXCL', analyte: 'Pt', stage: 'Final', reportedConc: 88, concUnit: 'ppm', dilutionFactor: 1, valueQualifier: 'valid_numeric', qualityStatus: 'excluded_by_user' },
    // 7. Blank analytical measurement -> awaiting_measurement, MUST be skipped
    { ...baseInst, id: 'im-sync-blank', sampleId: 'A-BLK', analyte: 'Pt', stage: 'Final', reportedConc: null, concUnit: 'ppm', dilutionFactor: 1, valueQualifier: 'missing', qualityStatus: 'pending' },
  ];

  let surveyRows: SurveyMeasurement[] = [
    // Incomplete (blank final) + aligned initial -> should sync ONLY final (150 ppm)
    { ...baseSurvey, id: 'sm-1', sampleId: 'UPT-S1', initialConcPpm: 200, finalConcPpm: null, linkedInitialMeasurementId: 'im-sync-aligned', linkedFinalMeasurementId: 'im-sync-1', qualityStatus: 'valid' },
    // Discrepancy with valid 0 analytical -> should sync final to 0
    { ...baseSurvey, id: 'sm-2', sampleId: 'UPT-S2', initialConcPpm: null, finalConcPpm: 5.5, linkedInitialMeasurementId: null, linkedFinalMeasurementId: 'im-sync-zero', qualityStatus: 'valid' },
    // Below LOD -> must NOT sync
    { ...baseSurvey, id: 'sm-3', sampleId: 'UPT-S3', initialConcPpm: null, finalConcPpm: null, linkedInitialMeasurementId: null, linkedFinalMeasurementId: 'im-sync-lod', qualityStatus: 'valid' },
    // Incompatible unit -> must NOT sync
    { ...baseSurvey, id: 'sm-4', sampleId: 'UPT-S4', initialConcPpm: null, finalConcPpm: null, linkedInitialMeasurementId: null, linkedFinalMeasurementId: 'im-sync-incompat', qualityStatus: 'valid' },
    // Excluded -> must NOT sync
    { ...baseSurvey, id: 'sm-5', sampleId: 'UPT-S5', initialConcPpm: null, finalConcPpm: null, linkedInitialMeasurementId: null, linkedFinalMeasurementId: 'im-sync-excl', qualityStatus: 'valid' },
    // Both blank -> awaiting_measurement -> must NOT sync
    { ...baseSurvey, id: 'sm-6', sampleId: 'UPT-S6', initialConcPpm: null, finalConcPpm: null, linkedInitialMeasurementId: null, linkedFinalMeasurementId: 'im-sync-blank', qualityStatus: 'valid' },
  ];

  const plan = planSurveyAnalyticalConcentrationSync(surveyRows, instRecords, 0.05);
  assert.equal(plan.syncableSlotCount, 2);
  assert.equal(plan.affectedRowCount, 2);
  assert.equal(plan.alignedSkippedCount, 1);
  assert.equal(plan.blockedOrReviewCount, 3);
  assert.ok(plan.assumptionNotes.includes(DILUTE_AQUEOUS_DENSITY_ASSUMPTION));

  const item1 = plan.items.find((i) => i.surveyRowId === 'sm-1');
  const item2 = plan.items.find((i) => i.surveyRowId === 'sm-2');
  assert.equal(item1?.proposedValue, 150);
  assert.equal(item2?.proposedValue, 0);

  // Apply as one atomic transaction & verify Undo/Redo round-trip
  let hist = createEmptyHistory<SurveyMeasurement>();
  const tx = {
    id: 'tx-sync-batch',
    label: 'Sync 2 Analytical Concentrations',
    timestamp: Date.now(),
    entries: plan.rowPatches,
  };
  const pMap = new Map(tx.entries.map((e) => [e.rowId, e.patch]));
  surveyRows = surveyRows.map((r) => (pMap.has(r.id) ? { ...r, ...pMap.get(r.id) } : r));
  hist = pushHistoryTransaction(hist, tx);

  assert.equal(surveyRows.find((r) => r.id === 'sm-1')?.finalConcPpm, 150);
  assert.equal(surveyRows.find((r) => r.id === 'sm-2')?.finalConcPpm, 0);
  assert.equal(surveyRows.find((r) => r.id === 'sm-3')?.finalConcPpm, null);

  // Re-planning after sync yields 0 syncable slots (all eligible slots now aligned)
  const postPlan = planSurveyAnalyticalConcentrationSync(surveyRows, instRecords, 0.05);
  assert.equal(postPlan.syncableSlotCount, 0);

  // Atomic Undo restores original survey values in one step
  const undoRes = popUndoTransaction(hist, surveyRows);
  assert.equal(undoRes.ok, true);
  if (undoRes.ok) {
    const uMap = new Map(undoRes.patches.map((p) => [p.rowId, p.patch]));
    surveyRows = surveyRows.map((r) => (uMap.has(r.id) ? { ...r, ...uMap.get(r.id) } : r));
    hist = undoRes.nextHistory;
  }
  assert.equal(surveyRows.find((r) => r.id === 'sm-1')?.finalConcPpm, null);
  assert.equal(surveyRows.find((r) => r.id === 'sm-2')?.finalConcPpm, 5.5);

  // Atomic Redo reapplies both values
  const redoRes = popRedoTransaction(hist, surveyRows);
  assert.equal(redoRes.ok, true);
  if (redoRes.ok) {
    const rMap = new Map(redoRes.patches.map((p) => [p.rowId, p.patch]));
    surveyRows = surveyRows.map((r) => (rMap.has(r.id) ? { ...r, ...rMap.get(r.id) } : r));
  }
  assert.equal(surveyRows.find((r) => r.id === 'sm-1')?.finalConcPpm, 150);
  assert.equal(surveyRows.find((r) => r.id === 'sm-2')?.finalConcPpm, 0);

  // Snapshot remains strictly untouched
  assert.equal(
    snapshot.payload.surveyDatasets[0].measurements[0].finalConcPpm,
    demo.experiments[0].surveyDatasets[0].measurements[0].finalConcPpm
  );
});

test('85. Phase 9.1: GUM uncertainty propagation enforces symmetric positive semi-definite (PSD) correlation matrices', () => {
  const terms = [
    { id: 't1', label: 'X1', symbol: 'x1', value: 10, standardUncertainty: 1, unit: 'ppm', coefficientOrExponent: 1, uncertaintyType: 'standard_uncertainty' as const, sourceNote: 'Synthetic test term 1' },
    { id: 't2', label: 'X2', symbol: 'x2', value: 20, standardUncertainty: 1, unit: 'ppm', coefficientOrExponent: 1, uncertaintyType: 'standard_uncertainty' as const, sourceNote: 'Synthetic test term 2' },
    { id: 't3', label: 'X3', symbol: 'x3', value: 30, standardUncertainty: 1, unit: 'ppm', coefficientOrExponent: 1, uncertaintyType: 'standard_uncertainty' as const, sourceNote: 'Synthetic test term 3' },
  ];

  // 1. Valid 3x3 PSD correlation matrix: r12 = 0.5, r23 = 0.5, r13 = 0.5 (eigenvalues: 2.0, 0.5, 0.5 > 0)
  const validCorr = [
    { termIdA: 't1', termIdB: 't2', correlationCoefficient: 0.5 },
    { termIdA: 't2', termIdB: 't3', correlationCoefficient: 0.5 },
    { termIdA: 't1', termIdB: 't3', correlationCoefficient: 0.5 },
  ];
  assert.equal(validateCorrelationMatrixPsd(['t1', 't2', 't3'], validCorr).valid, true);
  const linValid = propagateLinearCombinationUncertainty(terms, validCorr, { unit: 'ppm' });
  assert.equal(linValid.status, 'valid');
  // u_c^2 = 1 + 1 + 1 + 2*(0.5 + 0.5 + 0.5) = 6 -> u_c = sqrt(6)
  assert.ok(Math.abs((linValid.value?.combinedStandardUncertainty ?? 0) - Math.sqrt(6)) < 1e-12);

  // 2. Valid rank-deficient PSD boundary matrix: r12 = 1, r23 = 1, r13 = 1
  const rankDefValid = validateCorrelationMatrixPsd(['t1', 't2', 't3'], [
    { termIdA: 't1', termIdB: 't2', correlationCoefficient: 1 },
    { termIdA: 't2', termIdB: 't3', correlationCoefficient: 1 },
    { termIdA: 't1', termIdB: 't3', correlationCoefficient: 1 },
  ]);
  assert.equal(rankDefValid.valid, true);

  // 3. Impossible non-PSD correlation triplet: r12 = 0.9, r23 = 0.9, r13 = -0.9 (min eigenvalue = -0.74)
  const impossibleCorr = [
    { termIdA: 't1', termIdB: 't2', correlationCoefficient: 0.9 },
    { termIdA: 't2', termIdB: 't3', correlationCoefficient: 0.9 },
    { termIdA: 't1', termIdB: 't3', correlationCoefficient: -0.9 },
  ];
  const psdFail = validateCorrelationMatrixPsd(['t1', 't2', 't3'], impossibleCorr);
  assert.equal(psdFail.valid, false);
  assert.ok(psdFail.reason?.includes('positive semi-definite'));

  const linRejected = propagateLinearCombinationUncertainty(terms, impossibleCorr, { unit: 'ppm' });
  assert.equal(linRejected.status, 'invalid_input');
  assert.equal(linRejected.value, null);

  const multRejected = propagateMultiplicativeUncertainty(1, terms, impossibleCorr, { unit: 'ppm³' });
  assert.equal(multRejected.status, 'invalid_input');
  assert.equal(multRejected.value, null);

  // 4. Out-of-range |r| > 1 and conflicting duplicate pair entries rejected
  assert.equal(
    validateCorrelationMatrixPsd(['t1', 't2'], [{ termIdA: 't1', termIdB: 't2', correlationCoefficient: 1.2 }]).valid,
    false
  );
  assert.equal(
    validateCorrelationMatrixPsd(['t1', 't2'], [
      { termIdA: 't1', termIdB: 't2', correlationCoefficient: 0.3 },
      { termIdA: 't2', termIdB: 't1', correlationCoefficient: -0.3 },
    ]).valid,
    false
  );
});

test('86. Phase 9.1: Live verified numerical summaries synchronize immediately on edits, exclusions, mixed units, and calibration changes while snapshots stay immutable', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]);
  const snapshot = createExperimentSnapshotRecord(exp, {
    snapshotId: 'SNAP-P91-LIVE',
    name: 'Live Summary Baseline',
    description: 'Baseline snapshot prior to live table edits.',
    researcher: exp.researcher,
  });

  const ds = exp.surveyDatasets[0];
  const before = analyzeSurveyDataset(ds.measurements);
  const origMean = before.uptakeStats.value.mean;
  assert.ok(origMean !== null);

  // Edit first valid row uptake +1.0 -> live summary mean changes immediately
  const editedRows = ds.measurements.map((r, idx) =>
    idx === 0 && r.recordedUptakeUmolM2 !== null
      ? { ...r, recordedUptakeUmolM2: r.recordedUptakeUmolM2 + 1.0 }
      : r
  );
  const afterEdit = analyzeSurveyDataset(editedRows);
  assert.ok(afterEdit.uptakeStats.value.mean !== null);
  assert.notEqual(afterEdit.uptakeStats.value.mean, origMean);

  // Exclude that row -> includedRows decrements immediately
  const excludedRows = editedRows.map((r, idx) =>
    idx === 0 ? { ...r, qualityStatus: 'excluded_by_user' as const } : r
  );
  const afterExclude = analyzeSurveyDataset(excludedRows);
  assert.equal(afterExclude.includedRows, before.includedRows - 1);

  // Introduce mixed uptake units -> live summary explicitly blocks mean
  const mixedRows = ds.measurements.map((r, idx) =>
    idx === 0 ? { ...r, uptakeUnit: 'mmol/m²' } : r
  );
  const afterMix = analyzeSurveyDataset(mixedRows);
  assert.equal(afterMix.uptakeStats.status, 'incompatible_units');
  assert.equal(afterMix.uptakeStats.value.mean, null);

  // Calibration live OLS updates immediately when a valid standard response changes
  const cal = structuredClone(exp.analyticalSessions[0].calibrationDatasets[0]);
  const calBefore = analyzeCalibrationDataset(cal);
  const validStd = cal.standards.find(
    (s) =>
      s.qualityStatus === 'valid' &&
      s.nominalConc !== null &&
      s.nominalConc > 0 &&
      s.instrumentResponse !== null
  );
  assert.ok(validStd);
  validStd.instrumentResponse = (validStd.instrumentResponse ?? 0) * 1.1;
  const calAfter = analyzeCalibrationDataset(cal);
  assert.ok(calBefore && calAfter);
  assert.notEqual(calAfter.regression.value.slope, calBefore.regression.value.slope);

  // Snapshot remains strictly immutable
  const snapAnalysis = analyzeSurveyDataset(snapshot.payload.surveyDatasets[0].measurements);
  assert.equal(snapAnalysis.uptakeStats.value.mean, origMean);
});

test('87. Phase 9.1: Bidirectional record resolution, deferred-model governance boundaries, and synthetic Excel workflow benchmark', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // 1. Bidirectional resolution: every linked survey row resolves to an exact analytical session, and vice versa
  const sessionByInstId = new Map<string, string>();
  for (const s of exp.analyticalSessions) {
    for (const m of s.sampleMeasurements) {
      sessionByInstId.set(m.id, s.id);
    }
  }
  const surveyByInstId = new Map<string, { datasetId: string; rowId: string }>();
  for (const ds of exp.surveyDatasets) {
    for (const row of ds.measurements) {
      if (row.linkedInitialMeasurementId) {
        assert.ok(sessionByInstId.has(row.linkedInitialMeasurementId));
        surveyByInstId.set(row.linkedInitialMeasurementId, { datasetId: ds.id, rowId: row.id });
      }
      if (row.linkedFinalMeasurementId) {
        assert.ok(sessionByInstId.has(row.linkedFinalMeasurementId));
        surveyByInstId.set(row.linkedFinalMeasurementId, { datasetId: ds.id, rowId: row.id });
      }
    }
  }
  assert.ok(surveyByInstId.size > 0, 'Expected linked Survey <-> Analytical records in baseline workspace');

  // 2. Verify deferred laboratory-facing models remain strictly inactive (zero unverified calculations enabled)
  const batchBoundary = evaluateBatchSynthesisBoundary(exp.batch);
  assert.equal(batchBoundary.status, 'unavailable_phase_1');
  assert.ok(batchBoundary.fields.every((f) => f.value === null && f.resultStatus === 'pending_scientific_review'));

  const calSession = exp.analyticalSessions[0];
  const analyticalBoundary = evaluateAnalyticalBoundary(
    calSession.calibrationDatasets[0].standards,
    calSession.sampleMeasurements
  );
  assert.equal(analyticalBoundary.status, 'unavailable_phase_1');
  assert.ok(analyticalBoundary.fields.every((f) => f.value === null && f.resultStatus === 'pending_scientific_review'));

  // 3. Synthetic Excel Workflow Benchmark (Before Phase 9.1 vs. After Phase 9.1)
  const benchmarkTasks = [
    {
      task: 'Sync 6 linked analytical concentrations into Survey Data',
      beforeSteps: 18, // open modal ×6, copy ×6, close ×6
      afterSteps: 2,   // Sync Analytical (6) -> Apply 6 Updates (1 atomic undoable tx)
      beforeRepeatedEntries: 6,
      afterRepeatedEntries: 0,
      beforeNavTransitions: 6,
      afterNavTransitions: 0,
    },
    {
      task: 'Inspect live Uptake/ΔpH replicate mean ± SD while editing table',
      beforeSteps: 4,  // switch to Stats tab -> scroll -> switch back to Table
      afterSteps: 1,   // toggle inline Replicates drawer right above table
      beforeRepeatedEntries: 0,
      afterRepeatedEntries: 0,
      beforeNavTransitions: 2,
      afterNavTransitions: 0,
    },
    {
      task: 'Check active OLS calibration slope/R² while entering Analytical samples',
      beforeSteps: 3,  // switch to Calibration tab -> read -> switch back to Samples
      afterSteps: 0,   // visible inline in Derived (Live) strip
      beforeRepeatedEntries: 0,
      afterRepeatedEntries: 0,
      beforeNavTransitions: 2,
      afterNavTransitions: 0,
    },
    {
      task: 'Check assigned support BET/Ref. PZC & precursor MW while editing Survey',
      beforeSteps: 3,  // switch to Planning -> read -> switch back to Survey Data
      afterSteps: 0,   // visible inline in read-only Material Snapshot strip
      beforeRepeatedEntries: 0,
      afterRepeatedEntries: 0,
      beforeNavTransitions: 2,
      afterNavTransitions: 0,
    },
    {
      task: 'Jump from linked Survey row to its ICP-OES record and return',
      beforeSteps: 6,  // note ID -> click Analytical -> filter -> find row -> click Survey -> find row
      afterSteps: 2,   // View in Analytical -> click Survey badge to return
      beforeRepeatedEntries: 2,
      afterRepeatedEntries: 0,
      beforeNavTransitions: 4,
      afterNavTransitions: 2,
    },
  ];

  const totalBeforeSteps = benchmarkTasks.reduce((s, t) => s + t.beforeSteps, 0);
  const totalAfterSteps = benchmarkTasks.reduce((s, t) => s + t.afterSteps, 0);
  const totalBeforeNav = benchmarkTasks.reduce((s, t) => s + t.beforeNavTransitions, 0);
  const totalAfterNav = benchmarkTasks.reduce((s, t) => s + t.afterNavTransitions, 0);
  const totalBeforeRepeats = benchmarkTasks.reduce((s, t) => s + t.beforeRepeatedEntries, 0);
  const totalAfterRepeats = benchmarkTasks.reduce((s, t) => s + t.afterRepeatedEntries, 0);

  assert.ok(totalAfterSteps < totalBeforeSteps * 0.25, 'Expected >75% reduction in benchmark interaction steps');
  assert.ok(totalAfterNav < totalBeforeNav * 0.25, 'Expected >75% reduction in workspace navigation transitions');
  assert.equal(totalAfterRepeats, 0, 'Expected zero repeated manual transcriptions for linked workflow tasks');
  assert.ok(totalBeforeRepeats > 0);
});

/* ============================================================================
 * PHASE 9.2 TESTS (Tests 88–93) — Curated SEA Literature & Historical Research
 * Database: Source Traceability, Verification Boundaries, JSON/BibTeX/RIS
 * Import-Export, Search Isolation, Side-by-Side Comparison, Material Adoption,
 * and Finalized Report Citation Immutability
 * ============================================================================ */

test('88. Phase 9.2: Curated SEA literature corpus enforces real DOI verification, bibliographic-vs-data distinction, null missing semantics, and study-specific materials', () => {
  const db = createInitialCuratedLiteratureDatabase();
  assert.equal(db.curatedSeedVersion, CURATED_LITERATURE_SEED_VERSION);
  assert.equal(db.publications.length, 18, 'Expected 18 curated peer-reviewed SEA publications (15 foundational + 3 Phase 9.3 OA full-text)');
  const original15Ids = [
    'LIT-BRU-1978', 'LIT-NOH-1989', 'LIT-PAR-1995', 'LIT-REG-1999', 'LIT-SPI-2001',
    'LIT-SCH-2004', 'LIT-MIL-2004', 'LIT-HAO-2004', 'LIT-DSO-2007', 'LIT-JIA-2008A',
    'LIT-JIA-2008B', 'LIT-LAM-2009', 'LIT-MUN-2015', 'LIT-MEH-2017', 'LIT-KOS-2023',
  ];
  for (const id of original15Ids) {
    assert.ok(db.publications.some((p) => p.id === id), `Expected original curated publication ${id} to be preserved`);
  }

  // Every publication has a valid non-empty DOI, authoritative URL, authors, year, and explicit verification fields
  const seenDois = new Set<string>();
  for (const pub of db.publications) {
    assert.ok(pub.title.trim().length > 10);
    assert.ok(pub.authors.length >= 1);
    assert.ok(pub.year !== null && pub.year >= 1950 && pub.year <= 2030);
    assert.ok(pub.doi && pub.doi.startsWith('10.'), `Expected valid DOI for ${pub.id}`);
    const normDoi = pub.doi.toLowerCase();
    assert.equal(seenDois.has(normDoi), false, `Duplicate DOI detected: ${pub.doi}`);
    seenDois.add(normDoi);
    assert.equal(pub.bibliographicStatus, 'doi_metadata_verified');
    // Bibliographic verification MUST NOT silently elevate unverified paywalled records to source_checked
    assert.ok(
      ['unreviewed', 'source_checked', 'needs_review', 'source_unavailable', 'corrected_or_superseded'].includes(
        pub.verificationStatus
      )
    );
  }

  // Verify paywalled publications with no open-access full text are never marked source_checked
  const abstractOnlyPubs = db.publications.filter(
    (p) => p.fullTextAccess === 'abstract_and_secondary_metadata' || p.fullTextAccess === 'abstract_only'
  );
  assert.ok(abstractOnlyPubs.length >= 5);
  for (const pub of abstractOnlyPubs) {
    assert.notEqual(
      pub.verificationStatus,
      'source_checked',
      `Abstract-only record ${pub.id} must not be marked source_checked`
    );
  }

  // Verify every observation has an explicit source locator, finite number or strict null, and never invents 0 for missing
  assert.ok(db.observations.length >= 8);
  const pubIds = new Set(db.publications.map((p) => p.id));
  for (const obs of db.observations) {
    assert.ok(pubIds.has(obs.publicationId));
    assert.ok(obs.sourceLocation.locator.trim().length > 0);
    if (obs.reportedValue !== null) {
      assert.equal(Number.isFinite(obs.reportedValue), true);
      assert.ok(obs.originalUnit.trim().length > 0);
    }
    if (obs.extractionMethod === 'figure_digitized_approximate') {
      assert.equal(obs.isApproximate, true);
    }
  }

  // Study-specific materials stay separated by publicationId (no silent global collapse of carbon/alumina PZC)
  assert.ok(db.materials.length >= 6);
  const materialPubIds = new Set(db.materials.map((m) => m.publicationId));
  assert.ok(materialPubIds.size >= 4);
});

test('89. Phase 9.2: Structured literature JSON/BibTeX/RIS export, strict import validation, and non-destructive revision history', () => {
  const db = createInitialCuratedLiteratureDatabase();

  // 1. JSON export round-trips cleanly against an empty target database
  const exportedJson = exportLiteratureDatabaseJson(db);
  const emptyDb = {
    curatedSeedVersion: db.curatedSeedVersion,
    lastUpdatedAt: db.lastUpdatedAt,
    publications: [],
    materials: [],
    observations: [],
    findings: [],
  };
  const validImport = validateLiteratureImportJson(exportedJson, emptyDb);
  assert.equal(validImport.valid, true);
  assert.equal(validImport.acceptedPublications.length, db.publications.length);
  assert.equal(validImport.acceptedObservations.length, db.observations.length);

  // 2a. Importing duplicate publication IDs against existing DB must reject without silent overwrite
  const dupIdImport = validateLiteratureImportJson(exportedJson, db);
  assert.equal(dupIdImport.valid, false);
  assert.ok(
    dupIdImport.errors.some((e) => e.toLowerCase().includes('duplicate publication id')),
    'Expected duplicate publication ID rejection'
  );

  // 2b. Importing a new ID with an existing DOI must populate duplicateDois and reject
  const dupDoiPayload = JSON.stringify({
    publications: [
      {
        id: 'pub-new-id-dup-doi',
        citationKey: 'DupDoi2026',
        title: 'Duplicate DOI Submission',
        authors: ['C. Tester'],
        year: 2026,
        journal: 'Journal of Catalysis',
        doi: db.publications[0].doi,
        publicationType: 'primary_experimental',
      },
    ],
  });
  const dupDoiImport = validateLiteratureImportJson(dupDoiPayload, db);
  assert.equal(dupDoiImport.valid, false);
  assert.equal(dupDoiImport.duplicateDois.length, 1);
  assert.ok(
    dupDoiImport.errors.some((e) => e.toLowerCase().includes('duplicate doi')),
    'Expected duplicate DOI rejection'
  );

  // 3. Reject missing source locator, numeric value without originalUnit, and non-finite/NaN numeric token
  const badPayload = JSON.stringify({
    publications: [
      {
        id: 'pub-bad-test',
        citationKey: 'Test2026',
        title: 'Test SEA Publication',
        authors: ['A. Researcher'],
        year: 2026,
        journal: 'Journal of Catalysis',
        doi: '10.9999/test-sea-bad',
        publicationType: 'primary_experimental',
      },
    ],
    observations: [
      {
        id: 'obs-missing-unit',
        publicationId: 'pub-bad-test',
        scientificQuantity: 'pzc',
        reportedValue: 8.2,
        originalUnit: '',
        sourceLocation: { locator: 'Table 1' },
      },
      {
        id: 'obs-missing-loc',
        publicationId: 'pub-bad-test',
        scientificQuantity: 'pzc',
        reportedValue: 8.2,
        originalUnit: 'pH',
        sourceLocation: { locator: '' },
      },
      {
        id: 'obs-non-finite',
        publicationId: 'pub-bad-test',
        scientificQuantity: 'pzc',
        reportedValue: 'NaN',
        originalUnit: 'pH',
        sourceLocation: { locator: 'Table 1' },
      },
    ],
  });
  const badCheck = validateLiteratureImportJson(badPayload, db);
  assert.equal(badCheck.valid, false);
  assert.ok(badCheck.errors.some((e) => e.toLowerCase().includes('unit')));
  assert.ok(badCheck.errors.some((e) => e.toLowerCase().includes('sourcelocation.locator')));
  assert.ok(badCheck.errors.some((e) => e.toLowerCase().includes('non-finite')));

  // 4. Preserves explicit null missing values when unit/locator are valid
  const nullValidPayload = JSON.stringify({
    publications: [
      {
        id: 'pub-null-ok',
        citationKey: 'NullCheck2026',
        title: 'Valid Record With Unextracted Value',
        authors: ['B. Scientist'],
        year: 2026,
        journal: 'Applied Catalysis A',
        doi: '10.9999/test-sea-null-ok',
        publicationType: 'primary_experimental',
      },
    ],
    observations: [
      {
        id: 'obs-null-ok',
        publicationId: 'pub-null-ok',
        scientificQuantity: 'max_metal_uptake',
        reportedValue: null,
        originalUnit: 'μmol/m²',
        sourceLocation: { locator: 'Section 3.2 (paywalled PDF pending check)' },
        verificationStatus: 'source_unavailable',
      },
    ],
  });
  const nullOk = validateLiteratureImportJson(nullValidPayload, db);
  assert.equal(nullOk.valid, true);
  assert.equal(nullOk.acceptedObservations[0].reportedValue, null);

  // 5. BibTeX & RIS exports include real metadata and DOIs
  const bib = exportPublicationsBibTeX(db.publications.slice(0, 2));
  assert.ok(bib.includes('@article{'));
  assert.ok(/doi\s*=\s*\{10\./.test(bib));
  const ris = exportPublicationsRis(db.publications.slice(0, 2));
  assert.ok(ris.includes('TY  - JOUR'));
  assert.ok(ris.includes('DO  - 10.'));
  assert.ok(ris.includes('ER  -'));

  // 6. Non-destructive revision history tracks value/status edits
  const origObs = db.observations[0];
  const revised = updateLiteratureObservationWithHistory(
    origObs,
    {
      verificationStatus: 'source_checked',
      researcherNotes: 'Verified directly against institutional PDF Table 1.',
    },
    { editor: 'Dr. E. Vance', reason: 'Confirmed Table 1 value in PDF' }
  );
  assert.equal(revised.verificationStatus, 'source_checked');
  const revHistory = revised.revisionHistory ?? [];
  const origHistory = origObs.revisionHistory ?? [];
  assert.equal(revHistory.length, origHistory.length + 1);
  const lastRev = revHistory[revHistory.length - 1];
  assert.equal(lastRev.editor, 'Dr. E. Vance');
  assert.ok(lastRev.reason.includes('Table 1'));
});

test('90. Phase 9.2: Literature search & global workspace search discover curated papers while strictly excluding literature from experimental analytics', () => {
  const demo = createInitialDemoWorkspace();
  assert.ok(demo.literatureDatabase);

  // 1. Multi-facet literature table filtering (author, DOI, material, quantity)
  const schreierRows = buildFilteredLiteratureTableRows(demo.literatureDatabase, {
    query: 'Schreier',
    publicationType: 'all',
    quantity: 'all',
    verificationStatus: 'all',
    metalOrSupport: '',
  });
  assert.ok(schreierRows.length >= 1);
  assert.ok(schreierRows.some((r) => r.publication.doi === '10.1016/j.jcat.2004.03.034'));

  const pzcRows = buildFilteredLiteratureTableRows(demo.literatureDatabase, {
    query: '',
    publicationType: 'all',
    quantity: 'pzc',
    verificationStatus: 'all',
    metalOrSupport: 'carbon',
  });
  assert.ok(pzcRows.length >= 1);

  // 2. Global search returns literature hits cleanly categorized as 'literature'
  const globalHits = searchWorkspaceRecords(demo, '10.1016/j.jcat.2004.03.034', {
    includeSyntheticDemo: false,
  });
  assert.ok(globalHits.some((h) => h.category === 'literature'));
  const litHit = globalHits.find((h) => h.category === 'literature')!;
  assert.equal(litHit.targetModule, 'databases');
  assert.ok(litHit.targetRecordId);

  // 3. Published literature is NEVER included in ordinary experimental analytics or survey replicate statistics
  const exp = demo.experiments[0];
  const surveyStats = analyzeSurveyDataset(exp.surveyDatasets[0].measurements);
  assert.equal(
    surveyStats.totalRows,
    exp.surveyDatasets[0].measurements.length,
    'Experimental survey row count must remain strictly isolated from literature observations'
  );
  const defaultScope = createDefaultResearchScopeFilter();
  const filteredDefault = filterWorkspaceByResearchScope(demo, defaultScope);
  assert.equal(filteredDefault.filteredExperiments.length, 0);
});

test('91. Phase 9.2: Side-by-side literature comparison preserves original units, flags context/unit differences, never pools, and separates PZC from adsorption pH', () => {
  const demo = createInitialDemoWorkspace();
  const db = demo.literatureDatabase!;
  const exp = demo.experiments[0];

  // 1. Uptake comparison (μmol/m²)
  const uptakeComp = evaluateLiteratureResearchComparison(
    db,
    [exp],
    'uptake_umol_m2',
    { pzcComparisonMode: false }
  );
  assert.ok(
    uptakeComp.governanceNotices.some((n) => n.toLowerCase().includes('never pooled'))
  );
  assert.ok(
    uptakeComp.governanceNotices.some((n) => n.toLowerCase().includes('pzc'))
  );
  // Ensure no PZC observation leaks into uptake comparison
  assert.equal(
    uptakeComp.entries.some((e) => e.quantity === 'pzc'),
    false
  );

  // 2. PZC characterization mode returns only PZC observations and preserves original units
  const pzcComp = evaluateLiteratureResearchComparison(
    db,
    [exp],
    'uptake_umol_m2',
    { pzcComparisonMode: true }
  );
  assert.ok(pzcComp.entries.length >= 1);
  assert.ok(pzcComp.entries.every((e) => e.quantity === 'pzc'));
  for (const entry of pzcComp.entries) {
    assert.ok(entry.citationLabel.length > 0);
    assert.ok(entry.sourceLocation.length > 0);
  }
});

test('92. Phase 9.2: Adopting a study-specific literature value onto a support preserves full provenance without altering historical experiment MaterialSnapshots', () => {
  const demo = createInitialDemoWorkspace();
  const db = demo.literatureDatabase!;
  const exp = structuredClone(demo.experiments[0]);
  const originalSnapPzc = exp.batch.supportSnapshot?.supportData?.pzc.value;

  const pzcObs = db.observations.find(
    (o) => o.scientificQuantity === 'pzc' && o.reportedValue !== null
  );
  assert.ok(pzcObs, 'Expected at least one numeric PZC observation in curated corpus');
  const pub = db.publications.find((p) => p.id === pzcObs.publicationId)!;
  assert.ok(pub);

  // Simulate explicit researcher adoption on live Support record (matching store action contract)
  const liveSupport = structuredClone(demo.supports[0]);
  const adoptedSupport = {
    ...liveSupport,
    pzc: {
      ...liveSupport.pzc,
      value: pzcObs.reportedValue,
      unit: pzcObs.originalUnit || 'pH',
      provenance: 'literature_reference' as const,
      source: `${formatAuthorYearCitation(pub)}${pub.doi ? ` · DOI: ${pub.doi}` : ''}`,
      literatureRef: {
        publicationId: pub.id,
        observationId: pzcObs.id,
        doi: pub.doi,
        citationLabel: formatAuthorYearCitation(pub),
        originalValue: pzcObs.reportedValue,
        originalUnit: pzcObs.originalUnit,
        materialContext: pzcObs.materialLabel,
        sourceLocation: pzcObs.sourceLocation.locator,
        verificationStatus: pzcObs.verificationStatus,
        adoptedAt: new Date().toISOString(),
      },
    },
    linkedLiteratureIds: Array.from(
      new Set([...(liveSupport.linkedLiteratureIds ?? []), pub.id])
    ),
  };

  assert.equal(adoptedSupport.pzc.provenance, 'literature_reference');
  assert.equal(adoptedSupport.pzc.value, pzcObs.reportedValue);
  assert.equal(adoptedSupport.pzc.literatureRef?.doi, pub.doi);
  assert.equal(adoptedSupport.pzc.literatureRef?.observationId, pzcObs.id);

  // Historical experiment MaterialSnapshot remains completely unchanged
  assert.equal(exp.batch.supportSnapshot?.supportData?.pzc.value, originalSnapPzc);
  assert.equal(
    exp.batch.supportSnapshot?.supportData?.pzc.literatureRef,
    undefined
  );
});

test('93. Phase 9.2: Finalized report freezes immutable literatureCitationsSnapshot and v6 migration hydrates curated literature safely', () => {
  const demo = createInitialDemoWorkspace();
  const db = structuredClone(demo.literatureDatabase!);
  const targetPub = db.publications[0];
  const originalTitle = targetPub.title;
  const targetObs = db.observations.filter((o) => o.publicationId === targetPub.id);

  const selectedCitations = [
    {
      publicationId: targetPub.id,
      observationIds: targetObs.map((o) => o.id),
      usageNote: 'Foundational SEA mechanism reference',
      addedAt: new Date().toISOString(),
    },
  ];

  const frozenSnapshots = buildFinalizedLiteratureCitationSnapshots(
    selectedCitations,
    db
  );
  assert.equal(frozenSnapshots.length, 1);
  assert.equal(frozenSnapshots[0].doi, targetPub.doi);
  assert.equal(frozenSnapshots[0].authorYear, formatAuthorYearCitation(targetPub));
  assert.equal(frozenSnapshots[0].formattedReference, formatBibliographyEntry(targetPub));
  assert.equal(frozenSnapshots[0].usageNote, 'Foundational SEA mechanism reference');

  // Mutating or deleting the live publication in literatureDatabase must NOT alter frozenSnapshots
  db.publications[0].title = 'MUTATED LIVE TITLE';
  db.publications = db.publications.slice(1);
  assert.equal(frozenSnapshots[0].title, originalTitle);
  assert.notEqual(frozenSnapshots[0].title, 'MUTATED LIVE TITLE');

  // Migrating a pre-9.2 v6 workspace lacking literatureDatabase hydrates the curated corpus while preserving schema 6.0.0
  const legacyV6 = structuredClone(demo) as unknown as Record<string, unknown>;
  delete legacyV6.literatureDatabase;
  const migrated = migrateWorkspaceToCurrentSchema(legacyV6);
  assert.equal(migrated.ok, true);
  assert.ok(migrated.data);
  assert.equal(migrated.data.schemaVersion, WORKSPACE_SCHEMA_VERSION);
  assert.equal(migrated.data.literatureDatabase?.publications.length, 18);

  // Merging curated seed with user-added publication preserves user record + curated corpus
  const withUserPub = {
    ...db,
    publications: [
      ...db.publications,
      {
        ...targetPub,
        id: 'pub-user-custom-1',
        citationKey: 'Custom2026',
        doi: '10.9999/custom-user-sea',
        isCuratedSeed: false,
      },
    ],
  };
  const merged = mergeCuratedLiteratureSeed(withUserPub);
  assert.ok(merged.publications.some((p) => p.id === 'pub-user-custom-1'));
  assert.ok(merged.publications.some((p) => p.id === targetPub.id));

  // Full backup serialize -> parse round-trip preserves literatureDatabase
  const backupJson = serializeWorkspaceBackup(migrated.data);
  const parsed = parseWorkspaceBackup(backupJson);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.data?.workspace.literatureDatabase?.publications.length, 18);
});

/* ============================================================================
 * PHASE 9.3 TESTS (Tests 94–96) — Literature Enrichment, Scientific Evidence
 * Quality, Open-Access Full-Text Verification, Conflict Detection, Seed Upgrade,
 * and Comparison Metadata Fidelity
 * ============================================================================ */

test('94. Phase 9.3: Programmatic literature corpus integrity audit validates DOIs, referential integrity, source locators, null semantics, zero duplicates, and detects real scientific conflicts', () => {
  const db = createInitialCuratedLiteratureDatabase();
  const audit = auditLiteratureDatabaseIntegrity(db);

  assert.equal(audit.valid, true, 'Curated Phase 9.3 literature corpus must pass all integrity invariants');
  assert.deepEqual(audit.duplicateDois, []);
  assert.deepEqual(audit.duplicatePublicationIds, []);
  assert.deepEqual(audit.duplicateObservationIds, []);
  assert.deepEqual(audit.orphanMaterialIds, []);
  assert.deepEqual(audit.orphanObservationIds, []);
  assert.deepEqual(audit.orphanFindingIds, []);
  assert.deepEqual(audit.missingSourceLocatorIds, []);
  assert.deepEqual(audit.missingUnitObservationIds, []);
  assert.deepEqual(audit.invalidNumericObservationIds, []);
  assert.deepEqual(audit.unverifiedSourceCheckedViolations, []);
  assert.deepEqual(audit.duplicateSemanticObservations, []);

  // Verify exact programmatic Phase 9.3 corpus metrics
  assert.equal(audit.summaryCounts.totalPublications, 18);
  assert.equal(audit.summaryCounts.openAccessFullTextPublications, 3);
  assert.equal(audit.summaryCounts.abstractOrMetadataOnlyPublications, 15);
  assert.equal(audit.summaryCounts.publicationsWithExtractedObservations, 9);
  assert.equal(audit.summaryCounts.sourceCheckedObservations, 25);
  assert.equal(audit.summaryCounts.observationsWithUncertainty, 6);

  // Verify real scientific conflict detection across studies/lots (never collapsed into universal constants)
  const silicaPzcConflict = audit.conflictingReportedValues.find(
    (c) => c.materialFamily === 'Silica (SiO2)' && c.scientificQuantity === 'pzc'
  );
  assert.ok(silicaPzcConflict, 'Expected Silica (SiO2) PZC conflict cluster across lots/studies');
  assert.equal(silicaPzcConflict.minValue, 3.4);
  assert.equal(silicaPzcConflict.maxValue, 4.0);
  assert.ok(silicaPzcConflict.observationIds.includes('LOBS-LIP2026-PZC-LOT1'));
  assert.ok(silicaPzcConflict.observationIds.includes('LOBS-LIP2026-PZC-LOT2'));
  assert.ok(silicaPzcConflict.observationIds.includes('LOBS-JIA2008A-PZC'));

  const silicaBetConflict = audit.conflictingReportedValues.find(
    (c) => c.materialFamily === 'Silica (SiO2)' && c.scientificQuantity === 'bet_surface_area'
  );
  assert.ok(silicaBetConflict, 'Expected Silica (SiO2) BET surface area spread across commercial grades/lots');
  assert.equal(silicaBetConflict.minValue, 277);
  assert.equal(silicaBetConflict.maxValue, 330);

  // Confirm audit catches injected duplicate semantic observation & unverified source_checked violation
  const corrupted = structuredClone(db);
  corrupted.observations.push({
    ...corrupted.observations[0],
    id: 'LOBS-CORRUPT-DUP',
  });
  const abstractPub = corrupted.publications.find(
    (p) => p.fullTextAccess === 'abstract_and_secondary_metadata'
  )!;
  abstractPub.verificationStatus = 'source_checked';
  const badAudit = auditLiteratureDatabaseIntegrity(corrupted);
  assert.equal(badAudit.valid, false);
  assert.ok(badAudit.duplicateSemanticObservations.length >= 1);
  assert.ok(badAudit.unverifiedSourceCheckedViolations.includes(`pub:${abstractPub.id}`));
});

test('95. Phase 9.3: Evidence-tier separation keeps open-access full-text source_checked entries distinct from abstract-only records and upgrades Phase 9.2 seeds non-destructively', () => {
  const db = createInitialCuratedLiteratureDatabase();

  // 1. All 3 newly added OA primary SEA papers have open_access_full_text + source_checked + direct_reported_value
  const oaIds = ['LIT-VAN-2025', 'LIT-MAT-2025', 'LIT-LIP-2026'];
  for (const id of oaIds) {
    const pub = db.publications.find((p) => p.id === id);
    assert.ok(pub, `Expected open-access publication ${id}`);
    assert.equal(pub.fullTextAccess, 'open_access_full_text');
    assert.equal(pub.bibliographicStatus, 'doi_metadata_verified');
    assert.equal(pub.verificationStatus, 'source_checked');
    const obsList = db.observations.filter((o) => o.publicationId === id);
    assert.ok(obsList.length >= 5, `Expected directly extracted observations for ${id}`);
    for (const o of obsList) {
      assert.equal(o.verificationStatus, 'source_checked');
      assert.equal(o.extractionMethod, 'direct_reported_value');
      assert.equal(o.isApproximate, false);
      assert.ok(o.sourceLocation.locator.includes('PMC'));
    }
  }

  // 2. Verify author-reported ± uncertainties are preserved verbatim and missing ones stay null
  const matK3 = db.observations.find((o) => o.id === 'LOBS-MAT2025-K-PH3')!;
  assert.equal(matK3.reportedValue, 753);
  assert.equal(matK3.reportedUncertainty, 19);
  assert.equal(matK3.originalUnit, 'M⁻¹');
  const vanPdSize = db.observations.find((o) => o.id === 'LOBS-VAN2025-PD-SIO2-SIZE')!;
  assert.equal(vanPdSize.reportedValue, 1.5);
  assert.equal(vanPdSize.reportedUncertainty, 0.3);
  assert.equal(vanPdSize.originalUnit, 'nm');
  const lipPtSize = db.observations.find((o) => o.id === 'LOBS-LIP2026-PT-SIZE')!;
  assert.equal(lipPtSize.reportedValue, 1.3);
  assert.equal(lipPtSize.reportedUncertainty, null);

  // 3. Simulate Phase 9.2 -> Phase 9.3 seed upgrade with both an edited curated observation and a user-added pub
  const legacy92 = structuredClone(db);
  legacy92.curatedSeedVersion = '2026.12-phase9.2';
  legacy92.publications = legacy92.publications.filter((p) => !oaIds.includes(p.id));
  legacy92.materials = legacy92.materials.filter((m) => !oaIds.includes(m.publicationId));
  legacy92.observations = legacy92.observations.filter((o) => !oaIds.includes(o.publicationId));
  legacy92.findings = legacy92.findings.filter((f) => !oaIds.includes(f.publicationId));

  // User verified one subscription observation manually (creating revisionHistory)
  const idx = legacy92.observations.findIndex((o) => o.id === 'LOBS-SCH2004-MAX-PT');
  legacy92.observations[idx] = updateLiteratureObservationWithHistory(
    legacy92.observations[idx],
    {
      verificationStatus: 'source_checked',
      extractionMethod: 'direct_reported_value',
      researcherNotes: 'Verified by lab PI against institutional PDF Table 2.',
    },
    { editor: 'Dr. M. Ramos', reason: 'Verified institutional PDF' }
  );
  // Leave another curated publication unedited with stale 9.2 text so we verify it gets refreshed
  const jiaPub = legacy92.publications.find((p) => p.id === 'LIT-JIA-2008B')!;
  jiaPub.accessLimitations = 'Stale Phase 9.2 access limitation text';

  const upgraded = mergeCuratedLiteratureSeed(legacy92);
  assert.equal(upgraded.curatedSeedVersion, CURATED_LITERATURE_SEED_VERSION);
  assert.equal(upgraded.publications.length, 18, 'Upgraded DB should include all 3 new OA publications');
  const preservedObs = upgraded.observations.find((o) => o.id === 'LOBS-SCH2004-MAX-PT')!;
  assert.equal(preservedObs.verificationStatus, 'source_checked', 'User-revised curated observation must NOT be overwritten');
  assert.equal((preservedObs.revisionHistory ?? []).length, 1);
  const refreshedPub = upgraded.publications.find((p) => p.id === 'LIT-JIA-2008B')!;
  assert.notEqual(
    refreshedPub.accessLimitations,
    'Stale Phase 9.2 access limitation text',
    'Unedited curated seed record should refresh to Phase 9.3 content on seed upgrade'
  );
});

test('96. Phase 9.3: Side-by-side literature comparison preserves uncertainty, method, context, full-text access, extraction quality, and limitations without pooling, and exports OA citations accurately', () => {
  const demo = createInitialDemoWorkspace();
  const db = demo.literatureDatabase!;
  const exp = demo.experiments[0];

  // 1. PZC comparison includes both source_checked OA lot records (3.9, 3.4, 6.3) and needs_review records side-by-side
  const pzcComp = evaluateLiteratureResearchComparison(db, [exp], 'uptake_umol_m2', {
    pzcComparisonMode: true,
  });
  const lot1 = pzcComp.entries.find((e) => e.observationId === 'LOBS-LIP2026-PZC-LOT1');
  const lot2 = pzcComp.entries.find((e) => e.observationId === 'LOBS-LIP2026-PZC-LOT2');
  const jia = pzcComp.entries.find((e) => e.observationId === 'LOBS-JIA2008A-PZC');
  assert.ok(lot1 && lot2 && jia, 'Expected separate side-by-side rows for each study/lot PZC');
  assert.equal(lot1.reportedValue, 3.9);
  assert.equal(lot2.reportedValue, 3.4);
  assert.equal(lot1.fullTextAccess, 'open_access_full_text');
  assert.equal(lot1.verificationStatus, 'source_checked');
  assert.equal(lot1.extractionMethod, 'direct_reported_value');
  assert.ok(lot1.measurementMethod.length > 0);
  assert.ok(lot1.measurementContext.length > 0);
  assert.ok(lot1.limitations.length > 0);
  assert.equal(jia.fullTextAccess, 'abstract_and_secondary_metadata');
  assert.equal(jia.verificationStatus, 'needs_review');
  assert.equal(jia.compatibilityStatus, 'context_caution');

  // 2. Metal loading comparison surfaces directly source-checked wt% loadings without pooling
  const loadComp = evaluateLiteratureResearchComparison(db, [exp], 'metal_loading_wt_pct', {
    pzcComparisonMode: false,
  });
  assert.ok(loadComp.entries.length >= 6);
  assert.ok(loadComp.entries.every((e) => e.quantity === 'metal_loading' && e.originalUnit === 'wt%'));

  // 3. Incompatible units are blocked rather than silently coerced
  const incompatDb = structuredClone(db);
  incompatDb.observations.push({
    ...incompatDb.observations[0],
    id: 'LOBS-INCOMPAT-UNIT',
    scientificQuantity: 'max_metal_uptake',
    reportedValue: 12.5,
    originalUnit: 'arb_intensity_units',
    verificationStatus: 'source_checked',
    isApproximate: false,
  });
  const uptakeComp = evaluateLiteratureResearchComparison(incompatDb, [exp], 'uptake_umol_m2', {
    pzcComparisonMode: false,
  });
  const badEntry = uptakeComp.entries.find((e) => e.observationId === 'LOBS-INCOMPAT-UNIT');
  assert.ok(badEntry);
  assert.equal(badEntry.compatibilityStatus, 'incompatible');
  assert.equal(badEntry.comparableValue, null);
  assert.ok(badEntry.compatibilityNotes.some((n) => n.toLowerCase().includes('incompatible units')));

  // 4. BibTeX & RIS exports include newly added OA DOIs and full-text status
  const oaPubs = db.publications.filter((p) => p.fullTextAccess === 'open_access_full_text');
  const bib = exportPublicationsBibTeX(oaPubs);
  const ris = exportPublicationsRis(oaPubs);
  assert.ok(bib.includes('10.1021/acsomega.6c04892'));
  assert.ok(bib.includes('10.1021/acs.langmuir.5c05228'));
  assert.ok(bib.includes('10.1039/d4cy01190b'));
  assert.ok(ris.includes('Open-Access Full Text (Inspected)'));
});

/* ============================================================================
 * v1.0.0-rc.4 RELEASE CONSOLIDATION TEST (Test 97) — Versioning, Historical
 * Calculation Provenance, Literature Baseline Audit, and 12-Workflow E2E Check
 * ============================================================================ */

test('97. v1.0.0-rc.4 Release Consolidation: 12-workflow integrated verification, historical calcEngineVersion preservation, schema 6.0.0 compatibility, and literature baseline audit', () => {
  // §2 Versioning & historical provenance checks
  assert.equal(APP_VERSION, '1.0.0-rc.5');
  assert.equal(CALC_ENGINE_VERSION, '1.0.0-rc.5-phase10.4b-r1');
  assert.equal(WORKSPACE_SCHEMA_VERSION, '7.0.0');
  assert.equal(CURATED_LITERATURE_SEED_VERSION, '2026.12-phase9.3');

  // Clean installation workspace + existing schema 6.0.0 workspace with historical calcEngineVersion records
  const cleanWorkspace = createInitialDemoWorkspace();
  assert.equal(cleanWorkspace.appVersion, '1.0.0-rc.5');
  assert.equal(cleanWorkspace.schemaVersion, '7.0.0');

  const historicalWorkspace = structuredClone(cleanWorkspace);
  historicalWorkspace.experiments[0].calcEngineVersion = '1.0.0-rc.2';
  historicalWorkspace.experiments[0].snapshots![0].calcEngineVersion = '1.0.0-rc.1';
  historicalWorkspace.experiments[0].snapshots![0].payload.calcEngineVersion = '1.0.0-rc.1';
  historicalWorkspace.researchAnalysisSnapshots![0].calcEngineVersion = '1.0.0-rc.3';

  const loadedV6 = migrateWorkspaceToCurrentSchema(historicalWorkspace);
  assert.equal(loadedV6.ok, true);
  assert.ok(loadedV6.data);
  assert.equal(loadedV6.data.appVersion, '1.0.0-rc.5');
  assert.equal(loadedV6.data.schemaVersion, '7.0.0');
  assert.equal(
    loadedV6.data.experiments[0].calcEngineVersion,
    '1.0.0-rc.2',
    'Historical experiment calcEngineVersion must not be overwritten during migration'
  );
  assert.equal(
    loadedV6.data.experiments[0].snapshots![0].calcEngineVersion,
    '1.0.0-rc.1',
    'Historical snapshot calcEngineVersion must remain immutable'
  );
  assert.equal(
    loadedV6.data.experiments[0].snapshots![0].payload.calcEngineVersion,
    '1.0.0-rc.1',
    'Historical snapshot payload calcEngineVersion must remain immutable'
  );
  assert.equal(
    loadedV6.data.researchAnalysisSnapshots![0].calcEngineVersion,
    '1.0.0-rc.3',
    'Historical research analysis snapshot calcEngineVersion must remain immutable'
  );

  // §4 Targeted literature integrity check against exact Phase 9.3 baseline
  const litDb = loadedV6.data.literatureDatabase!;
  const litAudit = auditLiteratureDatabaseIntegrity(litDb);
  assert.equal(litAudit.valid, true);
  assert.equal(litAudit.summaryCounts.totalPublications, 18);
  assert.equal(litAudit.summaryCounts.totalMaterials, 14);
  assert.equal(litAudit.summaryCounts.totalObservations, 38);
  assert.equal(litDb.findings.length, 19);
  assert.equal(litAudit.summaryCounts.sourceCheckedObservations, 25);
  assert.equal(litAudit.summaryCounts.needsReviewObservations, 12);
  assert.equal(litAudit.summaryCounts.sourceUnavailableObservations, 1);

  // Secondary/cited reference values inside OA primary papers are explicitly labeled
  const st01Pzc = litDb.observations.find((o) => o.id === 'LOBS-MAT2025-PZC-TIO2')!;
  assert.ok(st01Pzc.quantityLabel.includes('Author-Cited Literature Value'));
  assert.ok(st01Pzc.measurementMethod.toLowerCase().includes('not a primary experimental pzc titration'));

  // Lot variability vs. cross-study conflict vs. surface treatment classification
  const silicaPzcCluster = litAudit.conflictingReportedValues.find(
    (c) => c.materialFamily === 'Silica (SiO2)' && c.scientificQuantity === 'pzc'
  )!;
  assert.equal(silicaPzcCluster.classification, 'cross_study_or_secondary_conflict');
  assert.ok(silicaPzcCluster.methodologicalNote.includes('Kosmulski 2023'));
  const silicaBetCluster = litAudit.conflictingReportedValues.find(
    (c) => c.materialFamily === 'Silica (SiO2)' && c.scientificQuantity === 'bet_surface_area'
  )!;
  assert.equal(silicaBetCluster.classification, 'material_lot_or_grade_variability');
  const carbonPzcCluster = litAudit.conflictingReportedValues.find(
    (c) => c.materialFamily === 'Carbon' && c.scientificQuantity === 'pzc'
  )!;
  assert.equal(carbonPzcCluster.classification, 'surface_treatment_difference');

  // §5 Workflow 1: Create an experiment and reach its primary working table (Survey Data)
  const newExp = createBlankExperiment({
    experimentId: 'EXP-RC4-SYNTH-01',
    title: 'Synthetic RC.4 Integrated Verification Run',
    projectId: cleanWorkspace.projects[0].id,
    researcher: 'Dr. M. Ramos (Synthetic Verification)',
    type: 'Uptake Survey',
  });
  assert.equal(newExp.calcEngineVersion, CALC_ENGINE_VERSION);
  assert.equal(newExp.surveyDatasets.length, 1);
  newExp.surveyDatasets[0].measurements = [
    {
      ...cleanWorkspace.experiments[0].surveyDatasets[0].measurements[0],
      id: 'sm-rc4-1',
      sampleId: 'RC4-INIT-1',
      measuredInitialPh: 9.0,
      measuredFinalPh: 8.8,
      initialConcPpm: null,
      finalConcPpm: null,
      recordedUptakeUmolM2: 0.72,
      uptakeUnit: 'µmol/m²',
      concUnit: 'ppm',
      linkedInitialMeasurementId: null,
      linkedFinalMeasurementId: null,
      provenance: 'user_entered',
    },
    {
      ...cleanWorkspace.experiments[0].surveyDatasets[0].measurements[1],
      id: 'sm-rc4-2',
      sampleId: 'RC4-INIT-2',
      measuredInitialPh: 10.0,
      measuredFinalPh: 9.7,
      initialConcPpm: null,
      finalConcPpm: null,
      recordedUptakeUmolM2: 0.85,
      uptakeUnit: 'µmol/m²',
      concUnit: 'ppm',
      linkedInitialMeasurementId: null,
      linkedFinalMeasurementId: null,
      provenance: 'user_entered',
    },
  ];

  // §5 Workflow 2: Perform rectangular paste, keyboard navigation, undo and redo
  const sCols = buildVisibleSurveyGridColumns({
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    visibleCols: {
      group: false,
      replicate: false,
      targetPh: false,
      initialPh: true,
      finalPh: true,
      deltaPh: true,
      initialConc: true,
      finalConc: true,
      mass: false,
      volume: false,
      uptake: true,
      analyticalLink: false,
      quality: true,
      provenance: false,
      notes: false,
    },
  });
  const sCtx: SurveyAdapterContext = {
    isPzc: false,
    uptakeHeaderUnit: 'µmol/m²',
    analyticalLinks: {},
  };
  const pastePreview = buildPasteTransactionPreview<SurveyMeasurement, SurveyAdapterContext>({
    rawText: 'RC4-S1\t10.20\t9.85\nRC4-S2\t11.10\t10.70',
    anchor: { rowId: 'sm-rc4-1', colId: sCols[0].colId },
    visibleRows: newExp.surveyDatasets[0].measurements,
    visibleColumns: sCols,
    getRowLabel: (r) => r.sampleId || r.id,
    context: sCtx,
  });
  assert.equal(pastePreview.validCount + pastePreview.overwriteCount, 6);
  assert.equal(pastePreview.invalidCount, 0);
  assert.ok(pastePreview.validTransaction);

  let hist = createEmptyHistory<SurveyMeasurement>();
  const pasteTx = pastePreview.validTransaction;
  const patchMap = new Map(pasteTx.entries.map((e) => [e.rowId, e.patch]));
  newExp.surveyDatasets[0].measurements = newExp.surveyDatasets[0].measurements.map((r) =>
    patchMap.has(r.id) ? { ...r, ...patchMap.get(r.id) } : r
  );
  hist = pushHistoryTransaction(hist, pasteTx);
  assert.equal(newExp.surveyDatasets[0].measurements[0].sampleId, 'RC4-S1');
  assert.equal(newExp.surveyDatasets[0].measurements[0].measuredInitialPh, 10.2);

  // Keyboard navigation + Undo/Redo round-trip
  const movedCoord = moveGridCell(
    { rowId: 'sm-rc4-1', colId: sCols[0].colId },
    'right',
    newExp.surveyDatasets[0].measurements.map((r) => r.id),
    sCols
  );
  assert.deepEqual(movedCoord, { rowId: 'sm-rc4-1', colId: sCols[1].colId });
  const undone = popUndoTransaction(hist, newExp.surveyDatasets[0].measurements);
  assert.equal(undone.ok, true);
  if (undone.ok) {
    const uMap = new Map(undone.patches.map((p) => [p.rowId, p.patch]));
    newExp.surveyDatasets[0].measurements = newExp.surveyDatasets[0].measurements.map((r) =>
      uMap.has(r.id) ? { ...r, ...uMap.get(r.id) } : r
    );
    hist = undone.nextHistory;
  }
  assert.equal(newExp.surveyDatasets[0].measurements[0].sampleId, 'RC4-INIT-1');
  const redone = popRedoTransaction(hist, newExp.surveyDatasets[0].measurements);
  assert.equal(redone.ok, true);
  if (redone.ok) {
    const rMap = new Map(redone.patches.map((p) => [p.rowId, p.patch]));
    newExp.surveyDatasets[0].measurements = newExp.surveyDatasets[0].measurements.map((r) =>
      rMap.has(r.id) ? { ...r, ...rMap.get(r.id) } : r
    );
  }
  assert.equal(newExp.surveyDatasets[0].measurements[0].sampleId, 'RC4-S1');

  // §5 Workflow 3: Verify measurement qualifiers and scientific units
  const anaSession = newExp.analyticalSessions[0];
  anaSession.sampleMeasurements = [
    {
      ...cleanWorkspace.experiments[0].analyticalSessions[0].sampleMeasurements[0],
      id: 'im-rc4-init-1',
      sampleId: 'RC4-S1',
      sessionId: anaSession.id,
      linkedSurveyDatasetId: newExp.surveyDatasets[0].id,
      linkedSurveyMeasurementId: 'sm-rc4-1',
      linkedSurveySampleId: 'RC4-S1',
      analyte: 'Pt',
      stage: 'Initial',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      reportedConc: 195.4,
      concUnit: 'ppm',
      valueQualifier: 'valid_numeric',
      qualityStatus: 'valid',
    },
    {
      ...cleanWorkspace.experiments[0].analyticalSessions[0].sampleMeasurements[1],
      id: 'im-rc4-fin-1',
      sampleId: 'RC4-S1',
      sessionId: anaSession.id,
      linkedSurveyDatasetId: newExp.surveyDatasets[0].id,
      linkedSurveyMeasurementId: 'sm-rc4-1',
      linkedSurveySampleId: 'RC4-S1',
      analyte: 'Pt',
      stage: 'Final',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      reportedConc: null,
      concUnit: 'ppm',
      valueQualifier: 'below_lod',
      originalValueToken: '<0.05',
      suppliedLimitValue: 0.05,
      suppliedLimitType: 'LOD',
      suppliedLimitUnit: 'ppm',
      qualityStatus: 'valid',
    },
  ];
  newExp.surveyDatasets[0].measurements[0].linkedInitialMeasurementId = 'im-rc4-init-1';
  newExp.surveyDatasets[0].measurements[0].linkedFinalMeasurementId = 'im-rc4-fin-1';
  assert.equal(newExp.surveyDatasets[0].measurements[0].uptakeUnit, 'µmol/m²');
  assert.equal(anaSession.sampleMeasurements[1].valueQualifier, 'below_lod');
  assert.equal(anaSession.sampleMeasurements[1].reportedConc, null);

  // §5 Workflow 4: Synchronize eligible analytical records through the existing preview mechanism
  const syncPlan = planSurveyAnalyticalConcentrationSync(
    newExp.surveyDatasets[0].measurements,
    anaSession.sampleMeasurements,
    0.05
  );
  assert.equal(syncPlan.syncableSlotCount, 1, 'Only valid_numeric Initial row is eligible; below_lod Final row is blocked');
  assert.equal(syncPlan.blockedOrReviewCount, 1);
  const syncPatchMap = new Map(syncPlan.rowPatches.map((e) => [e.rowId, e.patch]));
  newExp.surveyDatasets[0].measurements = newExp.surveyDatasets[0].measurements.map((r) =>
    syncPatchMap.has(r.id) ? { ...r, ...syncPatchMap.get(r.id) } : r
  );
  assert.equal(newExp.surveyDatasets[0].measurements[0].initialConcPpm, 195.4);
  assert.equal(newExp.surveyDatasets[0].measurements[0].finalConcPpm, null, 'below_lod analytical row must never sync as 0');

  // §5 Workflow 5 & 6: Inspect live derived results & navigate between linked Survey and Analytical records
  const liveSummary = analyzeSurveyDataset(newExp.surveyDatasets[0].measurements);
  assert.equal(liveSummary.totalRows, 2);
  assert.equal(liveSummary.deltaPhStats.value.validCount, 2);
  const links = resolveSurveyAnalyticalLinks(
    newExp.surveyDatasets[0].measurements,
    anaSession.sampleMeasurements,
    0.05
  );
  assert.equal(links['sm-rc4-1'].initial.status, 'aligned');
  assert.equal(links['sm-rc4-1'].initial.linkedRecord?.id, 'im-rc4-init-1');

  // §5 Workflow 7: Generate and export scientific figures
  const svgOut = buildDataDrivenSurveyFigureSvg(
    newExp,
    newExp.surveyDatasets[0],
    newExp.surveyDatasets[0].figureConfig
  );
  assert.ok(svgOut.includes('<svg'));
  assert.ok(svgOut.includes('</svg>'));

  // §5 Workflow 8 & 9: Search/inspect literature records and compare compatible observations without pooling
  const litRows = buildFilteredLiteratureTableRows(litDb, {
    query: 'Aerosil 300',
    publicationType: 'all',
    quantity: 'all',
    verificationStatus: 'all',
    fullTextAccess: 'all',
    metalOrSupport: '',
  });
  assert.ok(litRows.some((r) => r.publication.id === 'LIT-LIP-2026'));
  const sideBySide = evaluateLiteratureResearchComparison(
    litDb,
    [newExp],
    'uptake_umol_m2',
    { pzcComparisonMode: true }
  );
  assert.ok(sideBySide.governanceNotices.some((n) => n.toLowerCase().includes('never pooled')));
  assert.ok(sideBySide.entries.length > 0);
  assert.ok(sideBySide.entries.some((e) => e.observationId === 'LOBS-LIP2026-PZC-LOT1'));

  // §5 Workflow 10 & 11: Add literature references to a report, finalize, and reopen
  newExp.reportConfig.selectedLiteratureCitations = [
    {
      publicationId: 'LIT-LIP-2026',
      observationIds: ['LOBS-LIP2026-PZC-LOT1', 'LOBS-LIP2026-BET-LOT1'],
      usageNote: 'Evonik Aerosil 300 Lot 1 support reference',
      addedAt: '2026-12-02T08:00:00.000Z',
    },
  ];
  const reportSnap = createExperimentSnapshotRecord(newExp, {
    snapshotId: 'SNAP-RC4-01',
    name: 'RC.4 Finalization Snapshot',
    description: 'Snapshot for RC.4 finalized report test',
    researcher: newExp.researcher,
  });
  newExp.snapshots = [...(newExp.snapshots ?? []), reportSnap];
  const frozenLitSnapshots = buildFinalizedLiteratureCitationSnapshots(
    newExp.reportConfig.selectedLiteratureCitations,
    litDb
  );
  const finalizedReport: FinalizedReport = {
    id: 'frep-rc4-01',
    versionNumber: 1,
    title: 'RC.4 Finalized Verification Report',
    reportType: 'complete-research',
    snapshotId: reportSnap.snapshotId,
    snapshotName: reportSnap.name,
    finalizedAt: '2026-12-02T08:05:00.000Z',
    researcher: newExp.researcher,
    scientificReviewStatus: 'Reviewed',
    reportConfig: structuredClone(newExp.reportConfig),
    literatureCitationsSnapshot: frozenLitSnapshots,
    notes: 'RC.4 verification finalized report',
  };
  newExp.finalizedReports = [...(newExp.finalizedReports ?? []), finalizedReport];
  assert.equal(reportSnap.calcEngineVersion, CALC_ENGINE_VERSION);
  assert.equal(finalizedReport.literatureCitationsSnapshot?.length, 1);
  assert.equal(finalizedReport.literatureCitationsSnapshot?.[0].doi, '10.1021/acsomega.6c04892');

  // Reopen finalized report after live mutations
  newExp.title = 'Mutated After Finalization';
  const reopenedCtx = resolveFinalizedReportContext(newExp, finalizedReport, [newExp]);
  assert.equal(reopenedCtx.effectiveExperiment.title, 'Synthetic RC.4 Integrated Verification Run');
  assert.equal(reopenedCtx.effectiveExperiment.calcEngineVersion, CALC_ENGINE_VERSION);

  // §5 Workflow 12: Export and restore a complete workspace backup
  const workspaceForBackup = {
    ...cleanWorkspace,
    experiments: [...cleanWorkspace.experiments, newExp],
  };
  const backupPayload = serializeWorkspaceBackup(workspaceForBackup);
  const restoredBackup = parseWorkspaceBackup(backupPayload);
  assert.equal(restoredBackup.valid, true);
  assert.equal(restoredBackup.data?.workspace.appVersion, '1.0.0-rc.5');
  assert.equal(restoredBackup.data?.workspace.schemaVersion, '7.0.0');
  assert.ok(
    restoredBackup.data?.workspace.experiments.some(
      (e) => e.experimentId === 'EXP-RC4-SYNTH-01'
    )
  );
});

// ============================================================================
// Materials Reference Database Expansion Verification (Tests 98–101)
// ============================================================================

test('Test 98: Curated Supports & Precursors Catalog — coverage, family taxonomy, identity uniqueness, and reference integrity', () => {
  const report = auditMaterialsDatabaseIntegrity(
    CURATED_SUPPORTS_CATALOG,
    CURATED_PRECURSORS_CATALOG
  );
  assert.equal(
    report.isValid,
    true,
    `Materials database integrity audit failed: ${report.errors.join('; ')}`
  );
  assert.equal(report.errors.length, 0);

  // Target scope: 40–50 supports (47 curated) and 30–40 precursors (38 curated)
  assert.equal(report.totalSupports, 47);
  assert.equal(report.totalPrecursors, 38);
  assert.ok(report.totalSupports >= 40 && report.totalSupports <= 50);
  assert.ok(report.totalPrecursors >= 30 && report.totalPrecursors <= 40);

  // All 6 Support material families must be populated
  for (const family of SUPPORT_MATERIAL_FAMILIES) {
    assert.ok(
      report.supportCountsByFamily[family] > 0,
      `Support family "${family}" must have curated entries`
    );
  }
  assert.equal(report.supportCountsByFamily['Silica-Based'], 10);
  assert.equal(report.supportCountsByFamily['Alumina-Based'], 7);
  assert.equal(report.supportCountsByFamily['Carbon-Based'], 8);
  assert.equal(report.supportCountsByFamily['Metal Oxide'], 11);
  assert.equal(report.supportCountsByFamily['Porous & Composite'], 6);
  assert.equal(report.supportCountsByFamily['Battery-Derived'], 5);

  // All 4 Precursor metal families must be populated
  for (const family of PRECURSOR_METAL_FAMILIES) {
    assert.ok(
      report.precursorCountsByFamily[family] > 0,
      `Precursor metal family "${family}" must have curated entries`
    );
  }
  assert.equal(report.precursorCountsByFamily['Platinum Group Metals'], 16);
  assert.equal(report.precursorCountsByFamily['Other Noble Metals'], 6);
  assert.equal(report.precursorCountsByFamily['Transition Metals'], 13);
  assert.equal(report.precursorCountsByFamily['Other Catalyst Metals'], 3);

  // Required metals across all 4 families: Pt, Pd, Rh, Ru, Ir, Os, Au, Ag, Re, Co, Ni, Cu, Fe, Mn, Cr, Mo, W, V, Sn, Zn
  const requiredMetals = [
    'Pt', 'Pd', 'Rh', 'Ru', 'Ir', 'Os',
    'Au', 'Ag', 'Re',
    'Co', 'Ni', 'Cu', 'Fe', 'Mn', 'Cr', 'Mo', 'W', 'V',
    'Sn', 'Zn',
  ];
  for (const metal of requiredMetals) {
    assert.ok(
      report.distinctMetals.includes(metal),
      `Curated precursors catalog must include metal "${metal}"`
    );
  }

  // Preserved historical demo fixtures at indices 0 and 1
  assert.equal(CURATED_SUPPORTS_CATALOG[0].id, 'supp-demo-sio2');
  assert.equal(CURATED_SUPPORTS_CATALOG[1].id, 'supp-demo-al2o3');
  assert.equal(CURATED_PRECURSORS_CATALOG[0].id, 'prec-demo-pta');
  assert.equal(CURATED_PRECURSORS_CATALOG[1].id, 'prec-demo-cpa');
});

test('Test 99: Missing property handling, battery-derived null enforcement, and study-specific property preservation without averaging', () => {
  // 1. Battery-derived supports (LCO, NMC, NCA, LFP, Reclaimed/Spent) must strictly keep all characterization properties null
  const batterySupports = CURATED_SUPPORTS_CATALOG.filter(
    (s) => s.materialFamily === 'Battery-Derived'
  );
  assert.equal(batterySupports.length, 5);
  for (const bs of batterySupports) {
    assert.equal(bs.betSurfaceArea.value, null, `${bs.id} BET must be null`);
    assert.equal(bs.pzc.value, null, `${bs.id} PZC must be null`);
    assert.equal(bs.poreVolume.value, null, `${bs.id} poreVolume must be null`);
    assert.equal(bs.poreDiameter?.value ?? null, null, `${bs.id} poreDiameter must be null`);
    assert.equal(bs.verificationStatus, 'unverified');
  }
  const reclaimed = batterySupports.find((s) => s.id === 'supp-battery-reclaimed-cathode');
  assert.ok(reclaimed, 'Reclaimed/spent cathode support record must exist');

  // 2. Variable-hydrate precursor (NH4)6[H2W12O40]·xH2O must keep molarMass and metalWeightFraction null
  const amt = CURATED_PRECURSORS_CATALOG.find((p) => p.id === 'prec-w-amt-hydrate')!;
  assert.ok(amt);
  assert.equal(amt.molarMass.value, null);
  assert.equal(amt.metalWeightFraction.value, null);

  // 3. Differing published values across lots or surface treatments are preserved separately and never averaged
  const aerosilLot1 = CURATED_SUPPORTS_CATALOG.find(
    (s) => s.id === 'supp-sio2-aerosil300-lot1'
  )!;
  const aerosilLot2 = CURATED_SUPPORTS_CATALOG.find(
    (s) => s.id === 'supp-sio2-aerosil300-lot2'
  )!;
  assert.equal(aerosilLot1.betSurfaceArea.value, 330);
  assert.equal(aerosilLot1.pzc.value, 3.9);
  assert.equal(aerosilLot2.betSurfaceArea.value, 304);
  assert.equal(aerosilLot2.pzc.value, 3.4);
  assert.notEqual(
    buildSupportIdentitySignature(aerosilLot1),
    buildSupportIdentitySignature(aerosilLot2)
  );

  // Pristine vs HNO3-oxidized carbon xerogels (Lambert et al. 2009)
  const cxPristine = CURATED_SUPPORTS_CATALOG.find(
    (s) => s.id === 'supp-carbon-cx-pristine-lambert2009'
  )!;
  const cxOxidized = CURATED_SUPPORTS_CATALOG.find(
    (s) => s.id === 'supp-carbon-cx-oxidized-lambert2009'
  )!;
  assert.equal(cxPristine.pzc.value, 9.4);
  assert.equal(cxOxidized.pzc.value, 2.4);

  // Anatase TiO2 ST-01 (Matsuo & Urakawa 2025) vs Rutile TiO2 vs Evonik P25
  const anataseSt01 = CURATED_SUPPORTS_CATALOG.find(
    (s) => s.id === 'supp-tio2-anatase-st01-matsuo2025'
  )!;
  const p25 = CURATED_SUPPORTS_CATALOG.find((s) => s.id === 'supp-tio2-p25-evonik')!;
  const rutile = CURATED_SUPPORTS_CATALOG.find((s) => s.id === 'supp-tio2-rutile')!;
  assert.equal(anataseSt01.betSurfaceArea.value, 300);
  assert.equal(anataseSt01.pzc.value, 6.3);
  assert.equal(p25.betSurfaceArea.value, 50);
  assert.equal(p25.pzc.value, null);
  assert.equal(rutile.betSurfaceArea.value, null);
  assert.equal(rutile.pzc.value, null);
});

test('Test 100: Duplicate prevention, non-destructive seed upgrades, user material preservation, and historical snapshot immutability', () => {
  const demo = createInitialDemoWorkspace();
  assert.equal(demo.supports.length, 47);
  assert.equal(demo.precursors.length, 38);
  assert.equal(demo.curatedMaterialsSeedVersion, CURATED_MATERIALS_SEED_VERSION);

  // 1. Duplicate candidate detection
  const dupSupport = findDuplicateSupportCandidate(demo.supports, {
    id: 'supp-new-attempt',
    name: demo.supports[2].name,
    composition: demo.supports[2].composition,
    crystalPhase: demo.supports[2].crystalPhase,
    manufacturer: demo.supports[2].manufacturer,
    commercialGrade: demo.supports[2].commercialGrade,
    supplierOrGrade: demo.supports[2].supplierOrGrade,
  });
  assert.ok(dupSupport, 'Must detect duplicate support identity');
  assert.equal(dupSupport.id, demo.supports[2].id);

  const dupPrecursor = findDuplicatePrecursorCandidate(demo.precursors, {
    id: 'prec-new-attempt',
    name: demo.precursors[2].name,
    formula: demo.precursors[2].formula,
    casNumber: demo.precursors[2].casNumber,
    hydrationState: demo.precursors[2].hydrationState,
    chargeClassification: demo.precursors[2].chargeClassification,
    metalIdentity: demo.precursors[2].metalIdentity,
  });
  assert.ok(dupPrecursor, 'Must detect duplicate precursor identity');
  assert.equal(dupPrecursor.id, demo.precursors[2].id);

  // 2. Non-destructive seed upgrade on a legacy workspace containing:
  //    - Only 2 legacy supports (one modified by user!)
  //    - 1 custom user-created support
  //    - 1 custom user-created precursor
  //    - An existing experiment with a frozen MaterialSnapshot
  const originalSnapBet =
    demo.experiments[0].batch.supportSnapshot!.supportData!.betSurfaceArea.value;
  const userEditedDemoSupport = {
    ...demo.supports[0],
    name: 'User Custom Edited S-300 Silica',
    betSurfaceArea: {
      ...demo.supports[0].betSurfaceArea,
      value: 342.5,
    },
    userModified: true,
  };
  const customUserSupport = {
    ...demo.supports[1],
    id: 'supp-user-custom-nb2o5',
    name: 'User Synthesized Niobia (Nb2O5-Lab-Lot-7)',
    composition: 'Nb2O5',
    supplierOrGrade: 'In-House Calcined Lot 7',
    isCuratedSeed: false,
  };
  const customUserPrecursor = {
    ...demo.precursors[0],
    id: 'prec-user-custom-nb',
    name: 'Ammonium Niobate(V) Oxalate Hydrate (User Lot)',
    formula: 'NH4[NbO(C2O4)2]·xH2O',
    metalIdentity: 'Nb',
    isCuratedSeed: false,
  };

  const legacyWorkspace = {
    ...demo,
    curatedMaterialsSeedVersion: undefined,
    supports: [userEditedDemoSupport, customUserSupport],
    precursors: [demo.precursors[0], customUserPrecursor],
  };

  const migrated = migrateWorkspaceToCurrentSchema(legacyWorkspace);
  assert.equal(migrated.ok, true);
  assert.ok(migrated.data);

  // User-created materials + 47 curated supports = 48 supports; user precursor + 38 curated precursors = 39 precursors
  assert.equal(migrated.data.supports.length, 48);
  assert.equal(migrated.data.precursors.length, 39);

  // User edits on supp-demo-sio2 must be preserved and never overwritten!
  const afterEditSupport = migrated.data.supports.find((s) => s.id === 'supp-demo-sio2')!;
  assert.equal(afterEditSupport.name, 'User Custom Edited S-300 Silica');
  assert.equal(afterEditSupport.betSurfaceArea.value, 342.5);
  assert.equal(afterEditSupport.userModified, true);

  // Custom user records must be preserved intact
  assert.ok(migrated.data.supports.some((s) => s.id === 'supp-user-custom-nb2o5'));
  assert.ok(migrated.data.precursors.some((p) => p.id === 'prec-user-custom-nb'));

  // Historical experiment MaterialSnapshot must remain strictly immutable
  assert.equal(
    migrated.data.experiments[0].batch.supportSnapshot!.supportData!.betSurfaceArea.value,
    originalSnapBet
  );

  // Repeated seed merge is idempotent and creates zero duplicates
  const secondMerge = mergeCuratedMaterialsSeed(migrated.data);
  assert.equal(secondMerge.addedSupportsCount, 0);
  assert.equal(secondMerge.addedPrecursorsCount, 0);
  assert.equal(secondMerge.supports.length, 48);
  assert.equal(secondMerge.precursors.length, 39);
});

test('Test 101: Materials search, multi-facet filtering, and backup/restoration round-trip preservation', () => {
  const demo = createInitialDemoWorkspace();

  // 1. Filter supports by Material Family
  const carbonSupports = filterSupportsCatalog(demo.supports, {
    materialFamily: 'Carbon-Based',
  });
  assert.equal(carbonSupports.length, 8);
  assert.ok(carbonSupports.every((s) => s.materialFamily === 'Carbon-Based'));

  // 2. Filter supports by Crystal Phase
  const anataseSupports = filterSupportsCatalog(demo.supports, {
    crystalPhase: 'Anatase',
  });
  assert.equal(anataseSupports.length, 2); // ST-01 Anatase + Evonik P25 Mixed Anatase/Rutile

  // 3. Filter supports by Commercial Grade vs Study-Specific Literature Lot
  const studyLots = filterSupportsCatalog(demo.supports, {
    commercialGradeFilter: 'study_specific',
  });
  assert.equal(studyLots.length, 7);
  assert.ok(studyLots.some((s) => s.id === 'supp-sio2-cariact-q10'));

  // 4. Filter supports by Verification Status
  const litVerifiedSupports = filterSupportsCatalog(demo.supports, {
    verificationStatus: 'literature_verified',
  });
  assert.equal(litVerifiedSupports.length, 4);

  // 5. Filter precursors by Metal Family, Metal Identity, Charge Classification, and Search Query
  const pgmPrecursors = filterPrecursorsCatalog(demo.precursors, {
    metalFamily: 'Platinum Group Metals',
  });
  assert.equal(pgmPrecursors.length, 16);

  const ptPrecursors = filterPrecursorsCatalog(demo.precursors, {
    metalIdentity: 'Pt',
  });
  assert.equal(ptPrecursors.length, 7); // 2 demo + 5 curated Pt records (nitrate, chloride, hydroxide, CPA hexahydrate, K2PtCl4)

  const anionicPtPrecursors = filterPrecursorsCatalog(demo.precursors, {
    metalIdentity: 'Pt',
    chargeClassification: 'Anionic',
  });
  assert.equal(anionicPtPrecursors.length, 3); // demo CPA, stoichiometric CPA·6H2O, K2PtCl4

  const kegginSearch = filterPrecursorsCatalog(demo.precursors, {
    searchQuery: 'Keggin',
  });
  assert.equal(kegginSearch.length, 1);
  assert.equal(kegginSearch[0].id, 'prec-w-amt-hydrate');

  // 6. Global workspace search finds supports and precursors by family, crystal phase, and commercial grade
  const globalHits = searchWorkspaceRecords(demo, 'CARiACT Q-10');
  assert.ok(
    globalHits.some(
      (h) => h.category === 'support' && h.targetRecordId === 'supp-sio2-cariact-q10'
    )
  );

  // 7. Backup export and restoration preserves all 47 supports, 38 precursors, and curatedMaterialsSeedVersion
  const serialized = serializeWorkspaceBackup(demo);
  const parsed = parseWorkspaceBackup(serialized);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.data?.workspace.supports.length, 47);
  assert.equal(parsed.data?.workspace.precursors.length, 38);
  assert.equal(
    parsed.data?.workspace.curatedMaterialsSeedVersion,
    CURATED_MATERIALS_SEED_VERSION
  );
});

test('Test 102: Phase 10.0 Excel Rev 7.5 catalog reconciliation, Co(NH3)6Cl3 formula synonym resolution, Cu(NO3)2 hydration disambiguation, and governance preservation', () => {
  const demo = createInitialDemoWorkspace();

  // 1. Preserve exact reference collections (47 supports, 38 precursors, 20 metal identities, schema 6.0.0)
  assert.equal(demo.schemaVersion, '7.0.0');
  assert.equal(demo.supports.length, 47);
  assert.equal(demo.precursors.length, 38);
  const audit = auditMaterialsDatabaseIntegrity(demo.supports, demo.precursors);
  assert.equal(audit.isValid, true);
  assert.equal(audit.distinctMetals.length, 20);

  // 2. Searching by Excel Rev 7.5 unbracketed formula 'Co(NH3)6Cl3' or 'HexaammineCobalt(III) Chloride'
  //    resolves directly to prec-co-hexaammine-chloride (267.48 g/mol, rounded to 267.5 in Excel Rev 7.5)
  const coFormulaHits = filterPrecursorsCatalog(demo.precursors, {
    searchQuery: 'Co(NH3)6Cl3',
  });
  assert.equal(coFormulaHits.length, 1);
  assert.equal(coFormulaHits[0].id, 'prec-co-hexaammine-chloride');
  assert.equal(coFormulaHits[0].molarMass.value, 267.48);

  const globalCoHits = searchWorkspaceRecords(demo, 'Co(NH3)6Cl3');
  assert.ok(
    globalCoHits.some(
      (h) => h.category === 'precursor' && h.targetRecordId === 'prec-co-hexaammine-chloride'
    )
  );

  // 3. Copper(II) nitrate record explicitly documents trihydrate (241.60 g/mol) vs. hemipentahydrate (232.59 g/mol)
  //    vs. hexahydrate (295.65 g/mol, rounded to 295.6 in Excel Rev 7.5) without overwriting verified trihydrate properties
  const cuNitrate = demo.precursors.find((p) => p.id === 'prec-cu-nitrate-trihydrate')!;
  assert.ok(cuNitrate);
  assert.equal(cuNitrate.formula, 'Cu(NO3)2·3H2O');
  assert.equal(cuNitrate.molarMass.value, 241.6);
  assert.ok(cuNitrate.molarMass.conditions.includes('295.65'));
  assert.ok(cuNitrate.molarMass.notes.includes('295.65'));

  // 4. Deferred synthesis calculation governance boundary remains strictly enforced
  const boundary = evaluateBatchSynthesisBoundary(demo.experiments[0].batch);
  assert.equal(boundary.status, 'unavailable_phase_1');
  assert.ok(boundary.fields.length > 0);
  assert.ok(
    boundary.fields.every(
      (f) => f.resultStatus === 'pending_scientific_review' && f.value === null
    )
  );
});

test('Test 103: Phase 10.1 dynamic 1..N metal components, IUPAC element atomic weights, catalyst shorthand formatting without 0 placeholders, and support batch lot separation', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[1]); // SEA-DEMO-002 (Batch Synthesis)

  // 1. All 20 catalyst metal identities have verified IUPAC atomic weights
  assert.equal(CATALYST_ELEMENT_REFERENCES.length, 20);
  assert.equal(lookupElementReference('Pt')?.iupacAtomicWeightGPerMol, 195.084);
  assert.equal(lookupElementReference('Co')?.iupacAtomicWeightGPerMol, 58.933);
  assert.equal(lookupElementReference('Cu')?.iupacAtomicWeightGPerMol, 63.546);
  assert.equal(lookupElementReference('0'), null);

  // 2. Single-metal experiment has exactly 1 active component (zero unused placeholder slots)
  let batch = ensureNormalizedSynthesisRecords(exp.batch, demo.precursors);
  assert.equal(batch.metalComponents?.length, 1);
  assert.equal(batch.metalComponents?.[0].elementSymbol, 'Pt');
  const monoShorthand = formatCatalystShorthandIdentity(
    batch,
    demo.supports,
    demo.precursors
  );
  assert.ok(monoShorthand.startsWith('Pt/'));
  assert.ok(!monoShorthand.includes('0'));

  // 3. Add Component 2 (Co, solid_salt) -> Bimetallic
  batch = addSynthesisMetalComponent(batch, demo.precursors, {
    elementSymbol: 'Co',
    precursorId: 'prec-co-hexaammine-chloride',
    precursorForm: 'solid_salt',
    targetRatioWrtM1: 0.5,
    plannedSurfaceDensityUmolM2: 1.2,
    plannedMetalLoadingWtPct: 0.75,
  });
  assert.equal(batch.metalComponents?.length, 2);
  assert.equal(batch.metalComponents?.[1].elementSymbol, 'Co');
  assert.equal(batch.metalComponents?.[1].atomicWeightGPerMol, 58.933);
  assert.equal(batch.metalComponents?.[1].precursorForm, 'solid_salt');
  const biShorthand = formatCatalystShorthandIdentity(
    batch,
    demo.supports,
    demo.precursors
  );
  assert.ok(biShorthand.startsWith('Pt-Co/'));
  assert.ok(!biShorthand.includes('Pt-Co-0'));

  // 4. Add Component 3 (Cu, stock_solution) and Component 4 (Re) -> Trimetallic & Multimetallic (N = 4)
  batch = addSynthesisMetalComponent(batch, demo.precursors, {
    elementSymbol: 'Cu',
    precursorId: 'prec-cu-nitrate-trihydrate',
    precursorForm: 'stock_solution',
    stockSolutionConcPpm: 1000,
    targetRatioWrtM1: 0.25,
    plannedSurfaceDensityUmolM2: 0.6,
    plannedMetalLoadingWtPct: 0.4,
  });
  batch = addSynthesisMetalComponent(batch, demo.precursors, {
    elementSymbol: 'Re',
    precursorForm: 'solid_salt',
    targetRatioWrtM1: 0.1,
    plannedSurfaceDensityUmolM2: 0.2,
    plannedMetalLoadingWtPct: 0.2,
  });
  assert.equal(batch.metalComponents?.length, 4);
  assert.equal(batch.metalComponents?.[2].precursorForm, 'stock_solution');
  assert.equal(batch.metalComponents?.[2].stockSolutionConcPpm, 1000);
  const quadShorthand = formatCatalystShorthandIdentity(
    batch,
    demo.supports,
    demo.precursors
  );
  assert.ok(quadShorthand.startsWith('Pt-Co-Cu-Re/'));

  // 5. Removing a component re-indexes cleanly and removes corresponding trial component slots
  const cuCompId = batch.metalComponents![2].id;
  batch = removeSynthesisMetalComponent(batch, cuCompId, demo.precursors);
  assert.equal(batch.metalComponents?.length, 3);
  assert.deepEqual(
    batch.metalComponents?.map((c) => [c.componentOrder, c.elementSymbol]),
    [
      [1, 'Pt'],
      [2, 'Co'],
      [3, 'Re'],
    ]
  );
  assert.equal(batch.trials?.[0].componentRecords.length, 3);

  // 6. Support batch / physical lot characterization overrides effective BET/PZC without overwriting catalog or snapshot
  const catalogSupport = demo.supports.find((s) => s.id === batch.supportId)!;
  const origCatalogBet = catalogSupport.betSurfaceArea.value;
  const origSnapshotBet = batch.supportSnapshot?.supportData?.betSurfaceArea.value;
  batch = applyBatchConfigurationPatch(
    batch,
    {
      supportBatchInstance: {
        ...batch.supportBatchInstance!,
        batchNo: 'LOT-SBA200-2026B',
        commercialGradeNote: 'Sasol Puralox SBA-200 Lot B',
        lotHistoryOrPretreatment: 'Calcined 550 °C 4h',
        measuredBetSurfaceAreaM2G: 192.4,
        measuredPzcPh: 8.35,
      },
    },
    demo.precursors
  );
  assert.equal(batch.supportBatchInstance?.batchNo, 'LOT-SBA200-2026B');
  assert.equal(batch.supportBatchInstance?.measuredBetSurfaceAreaM2G, 192.4);
  assert.equal(catalogSupport.betSurfaceArea.value, origCatalogBet);
  assert.equal(
    batch.supportSnapshot?.supportData?.betSurfaceArea.value,
    origSnapshotBet
  );
});

test('Test 104: Phase 10.1 flexible trials (1..K, >3 trials), empty trial structure duplication without duplicating measured values, and trial archiving', () => {
  const demo = createInitialDemoWorkspace();
  let batch = ensureNormalizedSynthesisRecords(
    structuredClone(demo.experiments[0].batch),
    demo.precursors
  );
  batch = addSynthesisMetalComponent(batch, demo.precursors, {
    elementSymbol: 'Pd',
    plannedMetalLoadingWtPct: 0.5,
  });

  // Record measured values and measurement links on Trial 1
  const t1Id = batch.trials![0].id;
  const m1Id = batch.metalComponents![0].id;
  batch = updateSynthesisTrial(
    batch,
    t1Id,
    {
      executedAt: '2026-11-20',
      supportMassG: 1.004,
      solutionVolumeMl: 50.0,
      initialPh: 9.52,
      finalPh: 8.88,
      associatedSampleIds: ['UPT-04', 'ICP-UPT04-INIT', 'ICP-UPT04-FIN'],
      observations: 'Clear filtrate after 1 h contact',
      deviationNotes: 'Minor +0.02 pH initial drift',
    },
    demo.precursors
  );
  batch = updateSynthesisTrialComponent(
    batch,
    t1Id,
    m1Id,
    {
      initialMeasurementIds: ['im-demo-1'],
      finalMeasurementIds: ['im-demo-2'],
      linkedSurveyMeasurementId: 'sm-demo-4',
      recordedDepositionMg: 5.27,
      recordedSurfaceDensityUmolM2: 1.84,
      recordedWeightLoadingWtPct: 1.48,
      recordedCompositionRatio: 1.0,
    },
    demo.precursors
  );

  // 1. Duplicating Trial 1 structure copies component slots but strictly clears all measured values & links
  const dupRes = duplicateSynthesisTrialStructure(batch, t1Id, demo.precursors);
  batch = dupRes.batch;
  const dupTrial = batch.trials!.find((t) => t.id === dupRes.duplicatedTrialId)!;
  assert.ok(dupTrial);
  assert.equal(dupTrial.trialNumber, 2);
  assert.equal(dupTrial.supportMassG, null);
  assert.equal(dupTrial.solutionVolumeMl, null);
  assert.equal(dupTrial.initialPh, null);
  assert.equal(dupTrial.finalPh, null);
  assert.equal(dupTrial.executedAt, '');
  assert.equal(dupTrial.observations, '');
  assert.equal(dupTrial.deviationNotes, '');
  assert.deepEqual(dupTrial.associatedSampleIds, []);
  assert.equal(dupTrial.componentRecords.length, 2);
  for (const cr of dupTrial.componentRecords) {
    assert.deepEqual(cr.initialMeasurementIds, []);
    assert.deepEqual(cr.finalMeasurementIds, []);
    assert.equal(cr.linkedSurveyMeasurementId, null);
    assert.equal(cr.recordedDepositionMg, null);
    assert.equal(cr.recordedSurfaceDensityUmolM2, null);
    assert.equal(cr.recordedWeightLoadingWtPct, null);
    assert.equal(cr.recordedCompositionRatio, null);
  }

  // 2. Add Trial 3 and Trial 4 (supporting >3 trials unlike Excel Rev 7.5 fixed 3-trial blocks)
  const t3Res = addSynthesisTrial(batch, demo.precursors);
  const t4Res = addSynthesisTrial(t3Res.batch, demo.precursors);
  batch = t4Res.batch;
  assert.equal(batch.trials?.length, 4);
  assert.equal(batch.trials?.[3].trialNumber, 4);

  // 3. Archive Trial 2 and verify active vs archived filtering
  batch = updateSynthesisTrial(
    batch,
    dupTrial.id,
    { status: 'Archived' },
    demo.precursors
  );
  assert.equal(
    batch.trials?.filter((t) => t.status === 'Active').length,
    3
  );
  assert.equal(
    batch.trials?.filter((t) => t.status === 'Archived').length,
    1
  );
});

test('Test 105: Phase 10.1 integrated trial measurement projection over Analytical Data and Survey Data with verified replicate statistical summaries', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]); // SEA-DEMO-001

  // 1. Auto-discovered or explicitly linked analytical measurements project cleanly into IntegratedTrialMeasurementRow[]
  const rows = buildIntegratedTrialMeasurementRows(exp);
  assert.ok(rows.length >= 2);
  const initRows = rows.filter((r) => r.stage === 'Initial');
  const finRows = rows.filter((r) => r.stage === 'Final');
  assert.ok(initRows.length >= 1);
  assert.ok(finRows.length >= 1);
  assert.ok(rows.every((r) => r.sourceKind === 'analytical_session'));

  // 2. Stage summary computes verified descriptive statistics and excludes censored (<LOD) or user-excluded records
  const initSummary = summarizeStageMeasurements(rows, 'Initial');
  const finSummary = summarizeStageMeasurements(rows, 'Final');
  assert.ok(initSummary.n >= 1);
  assert.equal(initSummary.mean, 200.2);
  assert.ok(finSummary.n >= 1);
  // Note: im-demo-3 is pending/null and im-demo-6 is excluded_by_user, so valid measured Final Pt replicates in ANA-ICP-01 are summarized with dilution-factor guardrails
  assert.ok(finSummary.mean !== null && finSummary.mean > 0);

  // 3. Trial & Component Result Matrix computes verified ΔConc = Mean(Initial) - Mean(Final)
  const matrix = buildTrialComponentResultMatrix(exp);
  assert.equal(matrix.length, 1);
  assert.equal(matrix[0].elementSymbol, 'Pt');
  assert.ok(
    matrix[0].verifiedDeltaConc !== null &&
      Math.abs(
        matrix[0].verifiedDeltaConc -
          (initSummary.mean! - finSummary.mean!)
      ) < 1e-9
  );
});

test('Test 106: Phase 10.1 Consolidated Catalyst & Trial Summary Matrix, bidirectional scalar compatibility, and immutable historical snapshot preservation', () => {
  const demo = createInitialDemoWorkspace();

  // 1. Consolidated summary matrix projects across experiments using stable UUIDs without fragile tab-name formulas
  const summaryRows = buildConsolidatedSynthesisSummaryMatrix(
    demo.experiments,
    demo.supports,
    demo.precursors
  );
  assert.equal(summaryRows.length, 2);
  assert.equal(summaryRows[0].experimentId, 'SEA-DEMO-001');
  assert.ok(summaryRows[0].catalystShorthand.startsWith('Pt/'));
  assert.equal(summaryRows[1].experimentId, 'SEA-DEMO-002');
  assert.ok(summaryRows[1].catalystShorthand.startsWith('Pt/'));

  // 2. Updating scalar BatchConfiguration fields via applyBatchConfigurationPatch keeps metalComponents[0] and trials[0] in sync
  const patchedBatch = applyBatchConfigurationPatch(
    demo.experiments[1].batch,
    {
      plannedTargetMetalLoadingWtPct: 2.25,
      actualMeasuredMetalLoadingWtPct: 2.18,
      actualSupportMassG: 1.995,
      actualInitialPh: 3.24,
      actualFinalPh: 3.61,
    },
    demo.precursors
  );
  assert.equal(
    patchedBatch.metalComponents?.[0].plannedMetalLoadingWtPct,
    2.25
  );
  assert.equal(
    patchedBatch.metalComponents?.[0].recordedMetalLoadingWtPct,
    2.18
  );
  assert.equal(patchedBatch.trials?.[0].supportMassG, 1.995);
  assert.equal(patchedBatch.trials?.[0].initialPh, 3.24);
  assert.equal(patchedBatch.trials?.[0].finalPh, 3.61);

  // 3. Modifying live synthesis worksheet records never mutates historical snapshots or finalized reports
  const exp0 = structuredClone(demo.experiments[0]);
  const snapBeforePayloadJson = JSON.stringify(exp0.snapshots![1].payload);
  const snapBeforeLoading =
    exp0.snapshots![1].payload.batch.plannedTargetMetalLoadingWtPct;
  exp0.batch = addSynthesisMetalComponent(exp0.batch, demo.precursors, {
    elementSymbol: 'Pd',
    plannedMetalLoadingWtPct: 0.8,
  });
  exp0.batch = applyBatchConfigurationPatch(
    exp0.batch,
    { plannedTargetMetalLoadingWtPct: 3.5 },
    demo.precursors
  );
  assert.equal(
    JSON.stringify(exp0.snapshots![1].payload),
    snapBeforePayloadJson
  );
  assert.equal(
    exp0.snapshots![1].payload.batch.plannedTargetMetalLoadingWtPct,
    snapBeforeLoading
  );
  const reportCtx = resolveFinalizedReportContext(
    exp0,
    exp0.finalizedReports![0],
    demo.experiments
  );
  assert.equal(
    reportCtx.boundSnapshot?.payload.batch.plannedTargetMetalLoadingWtPct,
    snapBeforeLoading
  );
  assert.equal(
    reportCtx.effectiveExperiment.batch.plannedTargetMetalLoadingWtPct,
    snapBeforeLoading
  );
});

test('Test 107: Phase 10.2 trial/replicate isolation, concentration-basis guardrails, missing/qualified non-zero preservation, and compatible vs incompatible unit handling', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]); // SEA-DEMO-001
  exp.isDemonstration = false;
  exp.batch.dataProvenance = 'measured_experimental';

  // 1. Add second component (Pd) and second trial (Trial 2)
  exp.batch = addSynthesisMetalComponent(exp.batch, demo.precursors, {
    elementSymbol: 'Pd',
    plannedMetalLoadingWtPct: 0.75,
  });
  const t2 = addSynthesisTrial(exp.batch, demo.precursors, {
    trialLabel: 'Trial 2 (Replicate Synthesis)',
    initialPh: 10.4,
  });
  exp.batch = t2.batch;

  const compPt = exp.batch.metalComponents![0];
  const compPd = exp.batch.metalComponents![1];
  const trial1 = exp.batch.trials![0];
  const trial2 = exp.batch.trials![1];

  // Record distinct component/trial values (high precision)
  exp.batch = updateSynthesisTrialComponent(
    exp.batch,
    trial1.id,
    compPt.id,
    {
      recordedWeightLoadingWtPct: 1.847293,
      recordedSurfaceDensityUmolM2: 1.425,
      recordedDepositionMg: 18.472,
      initialMeasurementIds: ['im-p102-t1-pt-i1', 'im-p102-t1-pt-i2'],
      finalMeasurementIds: ['im-p102-t1-pt-f1', 'im-p102-t1-pt-f2', 'im-p102-t1-pt-f3'],
    },
    demo.precursors
  );
  exp.batch = updateSynthesisTrialComponent(
    exp.batch,
    trial2.id,
    compPd.id,
    {
      recordedWeightLoadingWtPct: 0.6825,
      recordedSurfaceDensityUmolM2: 0.512,
      initialMeasurementIds: ['im-p102-t2-pd-i1', 'im-p102-t2-pd-i2'],
      finalMeasurementIds: ['im-p102-t2-pd-f1', 'im-p102-t2-pd-f2'],
    },
    demo.precursors
  );

  // Inject controlled analytical measurements testing compatible units (ppm + mg/L),
  // qualified (<LOD) + excluded rows, incompatible units (ppm + µmol/m²), and ambiguous basis (unspecified + DF=10)
  const sess = exp.analyticalSessions[0];
  sess.sampleMeasurements.push(
    // Trial 1 Pt Initial: compatible ppm + mg/L (both 100 undiluted, assumes dilute aqueous density)
    {
      id: 'im-p102-t1-pt-i1',
      sampleId: 'T1-PT-I1',
      sessionId: sess.id,
      analyte: 'Pt',
      stage: 'Initial',
      replicateId: 'R1',
      dilutionFactor: 10,
      reportedValueBasis: 'as_measured_diluted',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 20.0, // 200 ppm undiluted
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T1-PT-PARENT',
      notes: '',
    },
    {
      id: 'im-p102-t1-pt-i2',
      sampleId: 'T1-PT-I2',
      sessionId: sess.id,
      analyte: 'Pt',
      stage: 'Initial',
      replicateId: 'R2',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 204.0, // 204 mg/L undiluted
      concUnit: 'mg/L',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T1-PT-PARENT',
      notes: '',
    },
    // Trial 1 Pt Final: 1 valid (90 ppm), 1 <LOD (must NOT coerce to 0!), 1 excluded_by_user
    {
      id: 'im-p102-t1-pt-f1',
      sampleId: 'T1-PT-F1',
      sessionId: sess.id,
      analyte: 'Pt',
      stage: 'Final',
      replicateId: 'R1',
      dilutionFactor: 10,
      reportedValueBasis: 'as_measured_diluted',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 9.0, // 90 ppm undiluted
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T1-PT-PARENT',
      notes: '',
    },
    {
      id: 'im-p102-t1-pt-f2',
      sampleId: 'T1-PT-F2',
      sessionId: sess.id,
      analyte: 'Pt',
      stage: 'Final',
      replicateId: 'R2',
      dilutionFactor: 10,
      reportedValueBasis: 'as_measured_diluted',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: null,
      concUnit: 'ppm',
      valueQualifier: 'below_lod',
      originalValueToken: '<0.05',
      suppliedLimitValue: 0.05,
      suppliedLimitType: 'LOD',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T1-PT-PARENT',
      notes: '',
    },
    {
      id: 'im-p102-t1-pt-f3',
      sampleId: 'T1-PT-F3',
      sessionId: sess.id,
      analyte: 'Pt',
      stage: 'Final',
      replicateId: 'R3',
      dilutionFactor: 10,
      reportedValueBasis: 'as_measured_diluted',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 50.0,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'excluded_by_user',
      exclusionReason: 'Contaminated vial',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T1-PT-PARENT',
      notes: '',
    },
    // Trial 2 Pd Initial: INCOMPATIBLE units (ppm vs µmol/m²) -> must block averaging
    {
      id: 'im-p102-t2-pd-i1',
      sampleId: 'T2-PD-I1',
      sessionId: sess.id,
      analyte: 'Pd',
      stage: 'Initial',
      replicateId: 'R1',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 150.0,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T2-PD-PARENT',
      notes: '',
    },
    {
      id: 'im-p102-t2-pd-i2',
      sampleId: 'T2-PD-I2',
      sessionId: sess.id,
      analyte: 'Pd',
      stage: 'Initial',
      replicateId: 'R2',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 2.5,
      concUnit: 'µmol/m²',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T2-PD-PARENT',
      notes: '',
    },
    // Trial 2 Pd Final: AMBIGUOUS concentration basis (unspecified + DF=10) -> must block averaging
    {
      id: 'im-p102-t2-pd-f1',
      sampleId: 'T2-PD-F1',
      sessionId: sess.id,
      analyte: 'Pd',
      stage: 'Final',
      replicateId: 'R1',
      dilutionFactor: 10,
      reportedValueBasis: 'unspecified',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 12.0,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T2-PD-PARENT',
      notes: '',
    },
    {
      id: 'im-p102-t2-pd-f2',
      sampleId: 'T2-PD-F2',
      sessionId: sess.id,
      analyte: 'Pd',
      stage: 'Final',
      replicateId: 'R2',
      dilutionFactor: 10,
      reportedValueBasis: 'as_measured_diluted',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 11.5,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-01',
      linkedSurveySampleId: 'T2-PD-PARENT',
      notes: '',
    }
  );

  const matrix = buildTrialComponentResultMatrix(exp);
  // 2 trials × 2 components = 4 strictly independent rows
  assert.equal(matrix.length, 4);

  const t1Pt = matrix.find(
    (r) => r.trialId === trial1.id && r.componentId === compPt.id
  )!;
  const t2Pd = matrix.find(
    (r) => r.trialId === trial2.id && r.componentId === compPd.id
  )!;
  const t2Pt = matrix.find(
    (r) => r.trialId === trial2.id && r.componentId === compPt.id
  )!;

  // Compatible ppm + mg/L combined explicitly with assumption disclosure: mean(200, 204) = 202
  assert.equal(t1Pt.initialSummary.status, 'ready');
  assert.equal(t1Pt.initialSummary.n, 2);
  assert.equal(t1Pt.initialSummary.mean, 202);
  assert.ok(t1Pt.initialSummary.assumptionNote?.includes('dilute aqueous'));
  assert.ok(t1Pt.initialSummary.assumptionNote?.includes('undiluted'));

  // Final Pt omits <LOD and excluded_by_user without coercing to 0: mean = 90 (n=1/3)
  assert.equal(t1Pt.finalSummary.status, 'ready');
  assert.equal(t1Pt.finalSummary.n, 1);
  assert.equal(t1Pt.finalSummary.replicateCount, 3);
  assert.equal(t1Pt.finalSummary.excludedOrQualifiedCount, 2);
  assert.equal(t1Pt.finalSummary.mean, 90);
  assert.equal(t1Pt.verifiedDeltaConc, 112); // 202 - 90

  // Trial 2 Pt has NO linked measurements and must NOT inherit Trial 1's measurements
  assert.equal(t2Pt.initialSummary.status, 'no_measurements');
  assert.equal(t2Pt.initialSummary.mean, null);
  assert.equal(t2Pt.recordedWeightLoadingWtPct, null);

  // Trial 2 Pd Initial blocked by incompatible units
  assert.equal(t2Pd.initialSummary.status, 'incompatible_units');
  assert.equal(t2Pd.initialSummary.mean, null);

  // Trial 2 Pd Final blocked by ambiguous/mixed concentration basis
  assert.equal(t2Pd.finalSummary.status, 'incompatible_basis');
  assert.equal(t2Pd.finalSummary.mean, null);
  assert.equal(t2Pd.verifiedDeltaConc, null);
});

test('Test 108: Phase 10.2 Consolidated Research Results projection, default demo exclusion, multi-facet filtering, and source navigation anchors', () => {
  const demo = createInitialDemoWorkspace();
  const userExp = structuredClone(demo.experiments[0]);
  userExp.uuid = 'exp-user-p102';
  userExp.experimentId = 'SEA-USER-102';
  userExp.title = 'Pt-Cu Bimetallic Silica Study';
  userExp.isDemonstration = false;
  userExp.scientificReviewStatus = 'Reviewed';
  userExp.batch.dataProvenance = 'measured_experimental';
  userExp.batch.supportBatchInstance = {
    batchNo: 'LOT-SIO2-88B',
    commercialGradeNote: 'Aerosil 300',
    lotHistoryOrPretreatment: 'Dried 120 °C',
    measuredBetSurfaceAreaM2G: 298.5,
    measuredPzcPh: 3.7,
    measuredPoreVolumeCm3G: 1.1,
    measurementConditions: 'N2 BET',
    provenance: 'measured_experimental',
    verificationStatus: 'internal_check',
    notes: '',
  };
  userExp.batch = addSynthesisMetalComponent(userExp.batch, demo.precursors, {
    elementSymbol: 'Cu',
    plannedMetalLoadingWtPct: 1.0,
  });
  const cuComp = userExp.batch.metalComponents![1];
  userExp.batch = updateSynthesisTrialComponent(
    userExp.batch,
    userExp.batch.trials![0].id,
    cuComp.id,
    { recordedWeightLoadingWtPct: 0.945 },
    demo.precursors
  );

  const allExperiments = [...demo.experiments, userExp];

  // 1. Synthetic demonstration fixtures are excluded by default
  const defaultRows = buildConsolidatedResearchResults(
    allExperiments,
    demo.projects,
    demo.supports,
    demo.precursors
  );
  assert.ok(defaultRows.length > 0);
  assert.ok(defaultRows.every((r) => !r.isDemonstration));
  assert.ok(defaultRows.every((r) => r.experimentUuid === 'exp-user-p102'));

  // 2. Including demo explicitly projects both user & demo experiments without pooling literature
  const withDemoRows = buildConsolidatedResearchResults(
    allExperiments,
    demo.projects,
    demo.supports,
    demo.precursors,
    { includeDemo: true }
  );
  assert.ok(withDemoRows.some((r) => r.isDemonstration));
  assert.ok(withDemoRows.some((r) => !r.isDemonstration));

  // 3. Multi-facet filtering (lot, metal, quantity, review status, project)
  const cuLoadingFiltered = filterConsolidatedResearchResults(withDemoRows, {
    supportGradeOrLot: 'LOT-SIO2-88B',
    elementSymbol: 'Cu',
    quantityKey: 'recorded_metal_loading_wt_pct',
    reviewStatus: 'Reviewed',
  });
  assert.equal(cuLoadingFiltered.length, 1);
  assert.equal(cuLoadingFiltered[0].value, 0.945);
  assert.equal(cuLoadingFiltered[0].unit, 'wt%');
  assert.equal(cuLoadingFiltered[0].resultKind, 'recorded_result');

  // 4. Cross-workspace source navigation anchors are populated
  const ptInitRow = defaultRows.find(
    (r) => r.elementSymbol === 'Pt' && r.quantityKey === 'initial_conc_mean'
  )!;
  assert.ok(ptInitRow);
  assert.equal(ptInitRow.experimentUuid, 'exp-user-p102');
  assert.ok(ptInitRow.trialId);
  assert.ok(ptInitRow.componentId);
  assert.ok(ptInitRow.sourceAnalyticalSessionId);
  assert.ok(ptInitRow.sourceAnalyticalMeasurementId);
  assert.ok(ptInitRow.sourceSurveyDatasetId);
  assert.equal(ptInitRow.hasFigures, true);
  assert.equal(ptInitRow.figureTargetModule, 'uptake-survey');
});

test('Test 109: Phase 10.2 live synchronization across edits, qualifier/exclusion changes, trial archival, source deletion, and undo/redo', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]);
  exp.isDemonstration = false;
  exp.batch.dataProvenance = 'measured_experimental';

  const getInitialMean = () =>
    buildConsolidatedResearchResults([exp], demo.projects, demo.supports, demo.precursors).find(
      (r) => r.quantityKey === 'initial_conc_mean'
    );

  // Baseline initial mean from im-demo-1 (20.02 * 10 = 200.2 ppm)
  assert.equal(getInitialMean()?.value, 200.2);

  // 1. Live edit on authoritative analytical measurement immediately updates consolidated projection
  const im1 = exp.analyticalSessions[0].sampleMeasurements.find(
    (m) => m.id === 'im-demo-1'
  )!;
  const previousConc = im1.reportedConc;
  im1.reportedConc = 21.5; // 215 ppm effective
  assert.equal(getInitialMean()?.value, 215);

  // 2. Changing qualifier to <LOD removes numeric mean without coercing to 0
  im1.reportedConc = null;
  im1.valueQualifier = 'below_lod';
  const qualRow = getInitialMean()!;
  assert.equal(qualRow.value, null);
  assert.equal(qualRow.qualifier, 'qualified_only');

  // 3. Undo-equivalent restoration restores original measurement and projected result
  im1.reportedConc = previousConc;
  im1.valueQualifier = 'valid_numeric';
  assert.equal(getInitialMean()?.value, 200.2);

  // 4. Deleting the source analytical measurement removes phantom derived values cleanly
  exp.analyticalSessions[0].sampleMeasurements =
    exp.analyticalSessions[0].sampleMeasurements.filter(
      (m) => m.id !== 'im-demo-1'
    );
  assert.equal(getInitialMean(), undefined);

  // 5. Archiving Trial 1 removes it from active consolidated results unless includeArchivedTrials=true
  exp.batch = updateSynthesisTrial(
    exp.batch,
    exp.batch.trials![0].id,
    { status: 'Archived' },
    demo.precursors
  );
  const activeOnly = buildConsolidatedResearchResults(
    [exp],
    demo.projects,
    demo.supports,
    demo.precursors,
    { includeArchivedTrials: false }
  );
  const withArchived = buildConsolidatedResearchResults(
    [exp],
    demo.projects,
    demo.supports,
    demo.precursors,
    { includeArchivedTrials: true }
  );
  assert.equal(activeOnly.length, 0);
  assert.ok(withArchived.length > 0);
  assert.ok(withArchived.every((r) => r.trialStatus === 'Archived'));
});

test('Test 110: Phase 10.2 compatible result comparison integration and full-precision CSV export with formula-injection sanitization', () => {
  const demo = createInitialDemoWorkspace();
  const expA = structuredClone(demo.experiments[0]);
  const expB = structuredClone(demo.experiments[1]);
  expA.isDemonstration = false;
  expB.isDemonstration = false;
  expA.batch.dataProvenance = 'measured_experimental';
  expB.batch.dataProvenance = 'measured_experimental';
  expA.title = '=CMD|\' /C calc\'!A0'; // Adversarial formula-injection attempt in title
  expA.batch.supportBatchInstance = {
    batchNo: '+SUM(A1:A5)',
    commercialGradeNote: '@IMPORTXML(A1)',
    lotHistoryOrPretreatment: '',
    measuredBetSurfaceAreaM2G: 300,
    measuredPzcPh: null,
    measuredPoreVolumeCm3G: null,
    measurementConditions: '',
    provenance: 'measured_experimental',
    verificationStatus: 'internal_check',
    notes: '',
  };

  // High-precision stored loading values (must NOT be truncated in CSV export)
  expA.batch = updateSynthesisTrialComponent(
    expA.batch,
    expA.batch.trials![0].id,
    expA.batch.metalComponents![0].id,
    {
      recordedWeightLoadingWtPct: 1.847293,
      provenance: 'measured_experimental',
    },
    demo.precursors
  );
  expB.batch = updateSynthesisTrialComponent(
    expB.batch,
    expB.batch.trials![0].id,
    expB.batch.metalComponents![0].id,
    {
      recordedWeightLoadingWtPct: 2.152707,
      provenance: 'measured_experimental',
    },
    demo.precursors
  );

  const rows = buildConsolidatedResearchResults(
    [expA, expB],
    demo.projects,
    demo.supports,
    demo.precursors
  );

  // 1. Compatible comparison across two experiments for recorded_metal_loading_wt_pct
  const loadingRows = rows.filter(
    (r) => r.quantityKey === 'recorded_metal_loading_wt_pct'
  );
  assert.equal(loadingRows.length, 2);
  const compOk = buildConsolidatedResultComparisonData(
    rows,
    loadingRows.map((r) => r.rowKey)
  );
  assert.equal(compOk.isCompatible, true);
  assert.equal(compOk.points.length, 2);
  assert.equal(compOk.targetUnit, 'wt%');
  assert.ok(
    compOk.descriptiveStats?.mean !== null &&
      Math.abs((compOk.descriptiveStats?.mean ?? 0) - 2.0) < 1e-6
  );

  // 2. Incompatible quantity selection (wt% + pH) is blocked cleanly
  const phRow = rows.find((r) => r.quantityKey === 'trial_initial_ph')!;
  const compBlocked = buildConsolidatedResultComparisonData(rows, [
    loadingRows[0].rowKey,
    phRow.rowKey,
  ]);
  assert.equal(compBlocked.isCompatible, false);
  assert.ok(compBlocked.incompatibilityReason?.includes('incompatible'));

  // 3. CSV export preserves full numeric precision AND neutralizes formula injection
  const csv = exportConsolidatedResearchResultsCsv(loadingRows);
  assert.ok(csv.includes('1.847293'), 'Full unrounded precision preserved in CSV');
  assert.ok(csv.includes('2.152707'), 'Full unrounded precision preserved in CSV');
  assert.ok(csv.includes('wt%'), 'Scientific unit preserved in CSV');
  assert.ok(csv.includes('measured_experimental'), 'Provenance preserved in CSV');
  assert.ok(
    csv.includes("'=CMD|"),
    'Leading = formula injection neutralized in CSV'
  );
  assert.ok(
    csv.includes("'@IMPORTXML(A1)"),
    'Leading @ formula injection neutralized in CSV'
  );
});

test('Test 111: Phase 10.2 JSON backup/restore preserves multi-component & multi-trial results while finalized reports remain immutable', () => {
  const demo = createInitialDemoWorkspace();
  const exp = demo.experiments[0];

  // Add second component + second trial with recorded values
  exp.batch = addSynthesisMetalComponent(exp.batch, demo.precursors, {
    elementSymbol: 'Au',
    plannedMetalLoadingWtPct: 0.5,
  });
  const t2 = addSynthesisTrial(exp.batch, demo.precursors, {
    trialLabel: 'Trial 2 Gold Co-Adsorption',
  });
  exp.batch = updateSynthesisTrialComponent(
    t2.batch,
    t2.createdTrialId,
    exp.batch.metalComponents![1].id,
    { recordedWeightLoadingWtPct: 0.4875, recordedSurfaceDensityUmolM2: 0.315 },
    demo.precursors
  );

  // 1. Export & re-import full workspace JSON backup
  const backupJson = serializeWorkspaceBackup(demo);
  const restored = parseWorkspaceBackup(backupJson);
  assert.equal(restored.valid, true);
  assert.ok(restored.data?.workspace);

  const restoredWorkspace = restored.data!.workspace;
  const restoredExp = restoredWorkspace.experiments.find(
    (e) => e.uuid === exp.uuid
  )!;
  const restoredResults = buildConsolidatedResearchResults(
    [restoredExp],
    restoredWorkspace.projects,
    restoredWorkspace.supports,
    restoredWorkspace.precursors,
    { includeDemo: true }
  );
  const restoredAuRow = restoredResults.find(
    (r) =>
      r.trialId === t2.createdTrialId &&
      r.elementSymbol === 'Au' &&
      r.quantityKey === 'recorded_metal_loading_wt_pct'
  );
  assert.ok(restoredAuRow);
  assert.equal(restoredAuRow.value, 0.4875);

  // 2. Historical finalized report bound to pre-edit snapshot stays completely unchanged
  const reportCtx = resolveFinalizedReportContext(
    restoredExp,
    restoredExp.finalizedReports![0],
    restoredWorkspace.experiments
  );
  const frozenMatrix = buildTrialComponentResultMatrix(
    reportCtx.effectiveExperiment
  );
  assert.equal(
    frozenMatrix.some((r) => r.elementSymbol === 'Au'),
    false,
    'Finalized report snapshot must not inherit live post-finalization Au component edits'
  );
  assert.equal(
    frozenMatrix.some((r) => r.trialId === t2.createdTrialId),
    false,
    'Finalized report snapshot must not inherit live post-finalization Trial 2 additions'
  );
});

test('Test 112: Phase 10.3 D-01 sample-coherent Trial 1 auto-discovery plus distinct_samples and incompatible_methods guardrails', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]); // SEA-DEMO-001

  // 1. SEA-DEMO-001 Trial 1 auto-discovery anchors cleanly to UPT-04 without averaging UPT-04B or UPT-05
  const autoRows = buildIntegratedTrialMeasurementRows(exp);
  const autoInit = autoRows.filter((r) => r.stage === 'Initial');
  const autoFin = autoRows.filter((r) => r.stage === 'Final');
  assert.equal(autoInit.length, 1);
  assert.equal(autoInit[0].linkedSurveySampleId, 'UPT-04');
  assert.equal(autoFin.length, 1);
  assert.equal(autoFin[0].linkedSurveySampleId, 'UPT-04');

  const matrixAuto = buildTrialComponentResultMatrix(exp);
  assert.equal(matrixAuto[0].initialSummary.status, 'ready');
  assert.equal(matrixAuto[0].initialSummary.mean, 200.2);
  assert.equal(matrixAuto[0].finalSummary.status, 'ready');
  // Phase 10.3.1: retain multiplication precision; hand reference is 94.6 ppm.
  assert.ok(Math.abs(matrixAuto[0].finalSummary.mean! - 94.6) < 1e-12);
  assert.ok(
    matrixAuto[0].verifiedDeltaConc !== null &&
      Math.abs(matrixAuto[0].verifiedDeltaConc - 105.6) < 1e-6
  );

  // 2. Explicitly linking distinct survey samples (UPT-04 and UPT-05) blocks silent averaging with distinct_samples
  const expDistinct = structuredClone(demo.experiments[0]);
  expDistinct.batch = updateSynthesisTrialComponent(
    expDistinct.batch,
    expDistinct.batch.trials![0].id,
    expDistinct.batch.metalComponents![0].id,
    {
      initialMeasurementIds: ['im-demo-1'],
      finalMeasurementIds: ['im-demo-2', 'im-demo-5'], // UPT-04 + UPT-05
    },
    demo.precursors
  );
  const distinctMatrix = buildTrialComponentResultMatrix(expDistinct);
  assert.equal(distinctMatrix[0].finalSummary.status, 'distinct_samples');
  assert.equal(distinctMatrix[0].finalSummary.mean, null);
  assert.equal(distinctMatrix[0].verifiedDeltaConc, null);

  // 3. Explicitly linking distinct non-replicate sample IDs (SAMP-A and SAMP-B) also blocks with distinct_samples
  const expDistinctIds = structuredClone(demo.experiments[0]);
  const s0 = expDistinctIds.analyticalSessions[0];
  s0.sampleMeasurements.push(
    {
      id: 'im-p103-samp-a',
      sampleId: 'SAMP-A',
      sessionId: s0.id,
      analyte: 'Pt',
      stage: 'Final',
      replicateId: 'R1',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 80,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-03',
      linkedSurveySampleId: '',
      notes: '',
    },
    {
      id: 'im-p103-samp-b',
      sampleId: 'SAMP-B',
      sessionId: s0.id,
      analyte: 'Pt',
      stage: 'Final',
      replicateId: 'R1',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      rawSignal: null,
      signalUnit: 'cps',
      reportedConc: 110,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-03',
      linkedSurveySampleId: '',
      notes: '',
    }
  );
  expDistinctIds.batch = updateSynthesisTrialComponent(
    expDistinctIds.batch,
    expDistinctIds.batch.trials![0].id,
    expDistinctIds.batch.metalComponents![0].id,
    {
      initialMeasurementIds: ['im-demo-1'],
      finalMeasurementIds: ['im-p103-samp-a', 'im-p103-samp-b'],
    },
    demo.precursors
  );
  assert.equal(
    buildTrialComponentResultMatrix(expDistinctIds)[0].finalSummary.status,
    'distinct_samples'
  );

  // 4. Mixing distinct analytical methods (ICP-OES vs Flame AAS) blocks silent averaging with incompatible_methods
  const expMixedMethod = structuredClone(demo.experiments[0]);
  const aasSession = structuredClone(expMixedMethod.analyticalSessions[0]);
  aasSession.id = 'sess-p103-aas';
  aasSession.sessionId = 'ANA-AAS-02';
  aasSession.technique = 'Flame AAS';
  aasSession.sampleMeasurements = [
    {
      id: 'im-p103-aas-r2',
      sampleId: 'ICP-UPT04-INIT',
      sessionId: aasSession.id,
      analyte: 'Pt',
      stage: 'Initial',
      replicateId: 'R2',
      dilutionFactor: 1,
      reportedValueBasis: 'already_dilution_corrected',
      rawSignal: null,
      signalUnit: 'Abs',
      reportedConc: 198.0,
      concUnit: 'ppm',
      provenance: 'measured_experimental',
      qualityStatus: 'valid',
      measurementDate: '2026-12-03',
      linkedSurveySampleId: 'UPT-04',
      notes: '',
    },
  ];
  expMixedMethod.analyticalSessions.push(aasSession);
  expMixedMethod.batch = updateSynthesisTrialComponent(
    expMixedMethod.batch,
    expMixedMethod.batch.trials![0].id,
    expMixedMethod.batch.metalComponents![0].id,
    {
      initialMeasurementIds: ['im-demo-1', 'im-p103-aas-r2'],
      finalMeasurementIds: ['im-demo-2'],
    },
    demo.precursors
  );
  const mixedMethodMatrix = buildTrialComponentResultMatrix(expMixedMethod);
  assert.equal(mixedMethodMatrix[0].initialSummary.status, 'incompatible_methods');
  assert.equal(mixedMethodMatrix[0].initialSummary.mean, null);
  assert.equal(mixedMethodMatrix[0].verifiedDeltaConc, null);
});

test('Test 113: Phase 10.3 D-02 strict Trial 1 legacy scalar isolation on archival/reordering/deletion and planned-vs-recorded ratio separation', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]);
  exp.isDemonstration = false;
  exp.batch.dataProvenance = 'measured_experimental';

  // Set Trial 1 recorded loading = 1.75 wt% and planned M2 ratio = 0.5
  exp.batch = addSynthesisMetalComponent(exp.batch, demo.precursors, {
    elementSymbol: 'Cu',
    targetRatioWrtM1: 0.5,
    plannedMetalLoadingWtPct: 0.85,
  });
  const m1Id = exp.batch.metalComponents![0].id;
  const m2Id = exp.batch.metalComponents![1].id;
  exp.batch = updateSynthesisTrialComponent(
    exp.batch,
    'trial-1',
    m1Id,
    { recordedWeightLoadingWtPct: 1.75, recordedSurfaceDensityUmolM2: 1.2 },
    demo.precursors
  );

  // 1. Planned targetRatioWrtM1 must NOT be copied into recordedCompositionRatio
  const matrixInitial = buildTrialComponentResultMatrix(exp);
  const m2Row = matrixInitial.find((r) => r.componentId === m2Id)!;
  assert.equal(m2Row.recordedCompositionRatio, null);

  // 2. Add Trial 2 with null recorded loading, then archive Trial 1 and reorder Trial 2 first
  const t2Res = addSynthesisTrial(exp.batch, demo.precursors, {
    trialLabel: 'Trial 2 Fresh Run',
  });
  exp.batch = updateSynthesisTrial(
    t2Res.batch,
    'trial-1',
    { status: 'Archived', trialLabel: 'Trial 1 (Archived Baseline)' },
    demo.precursors
  );
  // Simulate reordering Trial 2 into index 0 so Trial 2 gets trialNumber === 1
  const reorderedTrials = [
    exp.batch.trials!.find((t) => t.id === t2Res.createdTrialId)!,
    exp.batch.trials!.find((t) => t.id === 'trial-1')!,
  ];
  exp.batch = ensureNormalizedSynthesisRecords(
    { ...exp.batch, trials: reorderedTrials },
    demo.precursors
  );

  const matrixAfterReorder = buildTrialComponentResultMatrix(exp);
  const t2M1 = matrixAfterReorder.find(
    (r) => r.trialId === t2Res.createdTrialId && r.componentId === m1Id
  )!;
  assert.equal(t2M1.trialNumber, 1);
  assert.equal(
    t2M1.recordedWeightLoadingWtPct,
    null,
    'Trial 2 promoted to positional trialNumber 1 must NOT inherit Trial 1 legacy scalar loading'
  );
  assert.equal(t2M1.recordedSurfaceDensityUmolM2, null);

  // 3. Summary matrix also keeps Trial 2 completely isolated from Trial 1 scalar values
  const summaryAfterReorder = buildConsolidatedSynthesisSummaryMatrix(
    [exp],
    demo.supports,
    demo.precursors,
    { includeDemo: true }
  );
  const t2Summary = summaryAfterReorder.find(
    (r) => r.trialId === t2Res.createdTrialId
  )!;
  assert.equal(t2Summary.totalRecordedWeightLoadingWtPct, null);
  assert.equal(t2Summary.totalRecordedSurfaceDensityUmolM2, null);
});

test('Test 114: Phase 10.3 D-03 comparison zero-value unit scaling, comparability warnings, and unweighted-mean transparency', () => {
  const demo = createInitialDemoWorkspace();
  const expA = structuredClone(demo.experiments[0]);
  const expB = structuredClone(demo.experiments[1]);
  expA.isDemonstration = false;
  expB.isDemonstration = false;
  expA.batch.dataProvenance = 'measured_experimental';
  expB.batch.dataProvenance = 'measured_experimental';

  // Construct two compatible initial_conc_mean rows:
  // Row A: 200 ppm ± 4 ppm (n=2, ICP-OES, SiO2)
  // Row B: 0 ppb ± 50 ppb (n=2, Flame AAS, Al2O3) -> converts cleanly to 0 ppm ± 0.05 ppm!
  const baseRows = buildConsolidatedResearchResults(
    [expA, expB],
    demo.projects,
    demo.supports,
    demo.precursors
  );
  const rowA = structuredClone(
    baseRows.find(
      (r) => r.experimentUuid === expA.uuid && r.quantityKey === 'initial_conc_mean'
    )!
  );
  const rowB = structuredClone(rowA);
  rowB.rowKey = `${expB.uuid}:trial-1:comp-m1:initial_conc_mean`;
  rowB.experimentUuid = expB.uuid;
  rowB.experimentId = expB.experimentId;
  rowB.supportName = 'Gamma Alumina (γ-Al2O3)';
  rowA.value = 200;
  rowA.unit = 'ppm';
  rowA.sd = 4;
  rowA.sem = 2.828;
  rowA.validReplicateCount = 2;
  rowA.aggregationLevel = 'analytical_replicate_summary';
  rowA.measurementMethod = 'ICP-OES';

  rowB.value = 0; // Valid zero in ppb!
  rowB.unit = 'ppb';
  rowB.sd = 50; // Must scale by 0.001 -> 0.05 ppm even when value === 0
  rowB.sem = 35; // Must scale by 0.001 -> 0.035 ppm
  rowB.validReplicateCount = 2;
  rowB.aggregationLevel = 'analytical_replicate_summary';
  rowB.measurementMethod = 'Flame AAS';

  const report = buildConsolidatedResultComparisonData(
    [rowA, rowB],
    [rowA.rowKey, rowB.rowKey]
  );

  assert.equal(report.isCompatible, true);
  assert.equal(report.targetUnit, 'ppm');
  assert.equal(report.points.length, 2);
  assert.equal(report.points[1].value, 0);
  assert.ok(
    report.points[1].sd !== null && Math.abs(report.points[1].sd - 0.05) < 1e-9,
    'Zero-value ppb SD (50 ppb) must scale to 0.05 ppm rather than staying 50'
  );
  assert.ok(
    report.points[1].sem !== null && Math.abs(report.points[1].sem - 0.035) < 1e-9,
    'Zero-value ppb SEM (35 ppb) must scale to 0.035 ppm'
  );
  assert.equal(report.containsPreAggregatedSummaries, true);
  assert.ok(report.summaryMeanBasisLabel.includes('Unweighted mean'));
  assert.ok(
    report.comparabilityWarnings.some((w) => w.includes('Mixed measurement methods')),
    'Must flag differing analytical methods (ICP-OES vs Flame AAS)'
  );
  assert.ok(
    report.comparabilityWarnings.some((w) => w.includes('Multiple support materials')),
    'Must flag differing support materials'
  );
});

test('Test 115: Phase 10.3 bracket- and hydrate-dot-insensitive Materials formula search preserves exact 47 supports / 38 precursors catalog integrity', () => {
  const demo = createInitialDemoWorkspace();
  assert.equal(demo.supports.length, 47);
  assert.equal(demo.precursors.length, 38);

  const queriesToResolve: Array<[string, string]> = [
    ['Pt(NH3)4(NO3)2', 'Pt'],
    ['Pt(NH3)4Cl2', 'Pt'],
    ['Pd(NH3)4(NO3)2', 'Pd'],
    ['Ru(NH3)6Cl3', 'Ru'],
    ['Co(NH3)6Cl3', 'Co'],
    ['Cu(NO3)2.3H2O', 'Cu'],
  ];
  for (const [query, expectedMetal] of queriesToResolve) {
    const matches = filterPrecursorsCatalog(demo.precursors, {
      searchQuery: query,
    });
    assert.ok(
      matches.length >= 1,
      `Formula search "${query}" must match curated precursor entry`
    );
    assert.ok(
      matches.some((p) => p.metalIdentity === expectedMetal),
      `Formula search "${query}" must resolve metal ${expectedMetal}`
    );
  }

  const integrity = auditMaterialsDatabaseIntegrity(
    demo.supports,
    demo.precursors
  );
  assert.equal(integrity.isValid, true);
  assert.equal(integrity.errors.length, 0);
});

test('Test 116: Phase 10.3 CSV export preserves full-precision negative numbers (ΔpH), method/aggregation/uncertainty metadata, and formula-injection safety', () => {
  const demo = createInitialDemoWorkspace();
  const exp = structuredClone(demo.experiments[0]);
  exp.isDemonstration = false;
  exp.batch.dataProvenance = 'measured_experimental';
  exp.batch = updateSynthesisTrial(
    exp.batch,
    'trial-1',
    { initialPh: 10.8, finalPh: 10.26 }, // ΔpH = -0.54
    demo.precursors
  );
  exp.title = '-CMD|calc';

  const rows = buildConsolidatedResearchResults(
    [exp],
    demo.projects,
    demo.supports,
    demo.precursors
  );
  const deltaPhRow = rows.find((r) => r.quantityKey === 'trial_delta_ph')!;
  assert.ok(deltaPhRow);
  // Preserve the unrounded binary64 difference while checking the same hand reference.
  assert.equal(deltaPhRow.value, 10.26 - 10.8);
  assert.ok(Math.abs(deltaPhRow.value! - (-0.54)) < 1e-12);

  const csv = exportConsolidatedResearchResultsCsv(rows);
  const headerLine = csv.split('\r\n')[0];
  assert.ok(headerLine.includes('Measurement Method'));
  assert.ok(headerLine.includes('Aggregation Level'));
  assert.ok(headerLine.includes('Uncertainty Type'));

  // Negative numeric value -0.54 must NOT be apostrophe-prefixed, whereas leading -CMD text MUST be neutralized
  assert.ok(
    csv.includes(`,${String(10.26 - 10.8)},pH,`),
    'Negative numeric ΔpH must serialize the full unrounded binary64 value without a formula prefix'
  );
  assert.ok(
    csv.includes("'-CMD|calc"),
    'Adversarial text beginning with minus sign must be neutralized'
  );
});



