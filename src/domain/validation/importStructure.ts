/** Import shape checks run on raw records, before migration can replace malformed
 * values with defaults. These check structure, never scientific eligibility.
 * Nullable quantities remain nullable; frozen historical payloads stay opaque.
 */
type Row = Record<string, unknown>;
type Rule = (value: unknown, path: string, errors: string[]) => void;
const object = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const scalar = (label: string, accepts: (value: unknown) => boolean): Rule =>
  (value, path, errors) => { if (!accepts(value)) errors.push(`${path}: expected ${label}.`); };
const text = scalar('text', value => typeof value === 'string');
const id = scalar('nonempty identifier', value => typeof value === 'string' && !!value.trim());
const bool = scalar('boolean', value => typeof value === 'boolean');
const quantity = scalar('finite number or null', value => value === null || (typeof value === 'number' && Number.isFinite(value)));
const nullable = (rule: Rule): Rule => (value, path, errors) => { if (value !== null) rule(value, path, errors); };
const optional = (rule: Rule): Rule => (value, path, errors) => { if (value !== undefined) rule(value, path, errors); };
const list = (rule: Rule, identity?: string): Rule => (value, path, errors) => {
  if (!Array.isArray(value)) { errors.push(`${path}: expected array.`); return; }
  const seen = new Set<unknown>();
  value.forEach((entry, index) => {
    rule(entry, `${path}[${index}]`, errors);
    if (identity && object(entry)) {
      id(entry[identity], `${path}[${index}].${identity}`, errors);
      if (seen.has(entry[identity])) errors.push(`${path}: duplicate ${identity} ${String(entry[identity])}.`);
      seen.add(entry[identity]);
    }
  });
};
const shape = (fields: Record<string, Rule>): Rule => (value, path, errors) => {
  if (!object(value)) { errors.push(`${path}: expected object.`); return; }
  for (const [key, rule] of Object.entries(fields)) rule(value[key], `${path}.${key}`, errors);
};
const strings = (names: string) => Object.fromEntries(names.split(' ').map(key => [key, text]));
const quantities = (names: string) => Object.fromEntries(names.split(' ').map(key => [key, quantity]));
const provenance = scalar('scientific provenance', value => ['user_entered', 'literature_reference', 'manufacturer_spec', 'measured_experimental', 'theoretical_estimate', 'derived_calculated', 'synthetic_demo', 'unavailable'].includes(String(value)));
const verification = scalar('verification status', value => ['unverified', 'synthetic_fixture', 'internal_check', 'literature_verified'].includes(String(value)));
const quality = scalar('measurement quality status', value => ['valid', 'flagged', 'excluded_by_user', 'pending'].includes(String(value)));
const referenceProperty = shape({ value: quantity, ...strings('unit source conditions notes'), provenance, verificationStatus: verification });
const record = shape({ id });

export function importStructureErrors(workspace: Row): string[] {
  const errors: string[] = [];
  const current = workspace.schemaVersion === '7.0.0';
  // Fields introduced after Phase 1 may be absent in legacy files, but a
  // supplied malformed value must never be silently normalized away.
  const introduced = (rule: Rule) => current ? rule : optional(rule);
  const material = (kind: 'support' | 'precursor'): Rule => shape({
    id, ...strings('name notes createdAt updatedAt'), provenance, verificationStatus: verification,
    references: list(shape({ id: optional(id), title: optional(text), citation: optional(text) })),
    ...(kind === 'support' ? {
      ...strings('composition supplierOrGrade particleSizeRange measurementConditions'),
      betSurfaceArea: referenceProperty, pzc: referenceProperty, poreVolume: referenceProperty,
      poreDiameter: optional(referenceProperty),
    } : {
      ...strings('formula metalIdentity chargeClassification casNumber solubilityNotes'),
      molarMass: referenceProperty, metalWeightFraction: referenceProperty, purity: referenceProperty,
    }),
  });
  const snapshot = (kind: 'support' | 'precursor'): Rule => (value, path, issues) => {
    if (value === null) return;
    shape({ ...strings('capturedAt sourceUpdatedAt'), snapshotId: id, sourceMaterialId: id,
      materialKind: scalar(kind, v => v === kind),
      [kind === 'support' ? 'supportData' : 'precursorData']: material(kind),
    })(value, path, issues);
    if (object(value)) {
      const data = value[kind === 'support' ? 'supportData' : 'precursorData'];
      if (object(data) && data.id !== value.sourceMaterialId) issues.push(`${path}: snapshot source identity does not match material data.`);
    }
  };
  const measurement = shape({ id, sampleId: text, ...quantities('reportedConc rawSignal dilutionFactor'),
    ...strings('stage replicateId signalUnit concUnit linkedSurveySampleId notes'), measurementDate: introduced(text), provenance,
    qualityStatus: introduced(quality),
    valueQualifier: optional(scalar('measurement qualifier', value => ['valid_numeric', 'valid_zero', 'missing', 'not_measured', 'not_detected', 'below_lod', 'below_loq', 'instrument_invalid', 'excluded_by_user'].includes(String(value)))),
    reportedValueBasis: optional(scalar('reported value basis', value => ['as_measured_diluted', 'already_dilution_corrected', 'unspecified'].includes(String(value)))),
    suppliedLimitValue: optional(quantity),
  });
  const standard = shape({ id, ...strings('standardId unit responseUnit notes'), ...quantities('nominalConc instrumentResponse replicateNumber'), provenance, qualityStatus: introduced(quality) });
  const surveyRow = shape({ id, ...strings('sampleId replicateId notes'),
    ...quantities('targetInitialPh measuredInitialPh measuredFinalPh initialConcPpm finalConcPpm supportMassMg solutionVolumeMl recordedUptakeUmolM2'), provenance, qualityStatus: introduced(quality),
  });
  const surveyConfig = shape({ mode: text, ...quantities('targetSurfaceLoadingM2L equilibrationTimeMin temperatureC'),
    ...strings('backgroundElectrolyte chartTitle'), showSyntheticNotice: bool, dataProvenance: provenance });
  const component = shape({ id, ...strings('elementSymbol elementName role precursorForm notes'),
    ...quantities('componentOrder atomicWeightGPerMol stockSolutionConcPpm targetRatioWrtM1 plannedSurfaceDensityUmolM2 recordedSurfaceDensityUmolM2 plannedMetalLoadingWtPct recordedMetalLoadingWtPct plannedPrecursorMassG recordedPrecursorMassG plannedInitialConcPpm recordedInitialConcPpm'),
    precursorId: nullable(id), precursorSnapshot: snapshot('precursor'), provenance, verificationStatus: verification,
  });
  const trial = shape({ id, ...strings('trialLabel status executedAt postSynthesisTimestamp observations deviationNotes'),
    ...quantities('trialNumber supportMassG solutionVolumeMl initialPh finalPh'), associatedSampleIds: list(text),
    componentRecords: list(shape({ componentId: id, elementSymbol: text, initialMeasurementIds: list(id), finalMeasurementIds: list(id), linkedSurveyMeasurementId: nullable(id),
      ...quantities('recordedDepositionMg recordedSurfaceDensityUmolM2 recordedWeightLoadingWtPct recordedCompositionRatio'), recordedRatioBasisLabel: text, provenance, notes: text,
      preparationExecution: optional(shape(quantities('precursorMassG stockAliquotMl'))),
    }), 'componentId'),
  });
  const batch = shape({ supportId: nullable(id), precursorId: nullable(id), supportSnapshot: snapshot('support'), precursorSnapshot: snapshot('precursor'),
    ...quantities('plannedSupportMassG actualSupportMassG plannedSolutionVolumeMl actualSolutionVolumeMl plannedSurfaceLoadingM2L actualSurfaceLoadingM2L plannedTargetMetalLoadingWtPct actualMeasuredMetalLoadingWtPct plannedInitialPh actualInitialPh actualFinalPh plannedPrecursorConcPpm actualPrecursorConcPpm contactTimeMin temperatureC'),
    agitationMode: text, dataProvenance: provenance,
    metalComponents: optional(list(component, 'id')), trials: optional(list(trial, 'id')),
    supportBatchInstance: optional(shape({ ...strings('batchNo commercialGradeNote lotHistoryOrPretreatment measurementConditions notes'), ...quantities('measuredBetSurfaceAreaM2G measuredPzcPh measuredPoreVolumeCm3G'), provenance, verificationStatus: verification, nativeElementSymbols: optional(list(text)) })),
  });
  const dataset = shape({ id, ...strings('datasetId title mode status objective researcher notes createdAt updatedAt'), provenance, isDemonstration: bool,
    supportSnapshot: snapshot('support'), precursorSnapshot: snapshot('precursor'), config: surveyConfig,
    measurements: list(surveyRow, 'id'), analysisConfig: shape({}), figureConfig: shape({}),
    referencePzcMarkers: list(record, 'id'), replicateGroupMeta: list(shape({ groupId: id, label: text, notes: text })),
    savedFigures: list(record, 'id'), annotations: list(record, 'id'),
  });
  const session = shape({ id, experimentUuid: id, ...strings('sessionId title status technique analyst analysisDate notes createdAt updatedAt'), provenance,
    analytes: list(shape({ id, ...strings('name symbol measurementUnit methodReference notes'), wavelengthNm: quantity, calibrationDatasetId: nullable(id) }), 'id'),
    calibrationDatasets: list(shape({ id, sessionId: id, analyteId: nullable(id), standards: list(standard, 'id') }), 'id'),
    sampleMeasurements: list(measurement, 'id'), dilutionRecords: list(record, 'id'), importHistory: list(record, 'id'), reviewRecords: list(record, 'id'),
    figureConfig: shape({}), savedFigures: list(record, 'id'),
  });
  shape({ projects: list(shape({ id, ...strings('code name description principalInvestigator createdAt updatedAt'), isDemonstration: bool }), 'id'),
    precursors: list(material('precursor'), 'id'), supports: list(material('support'), 'id'),
    preferences: shape({ sidebarCollapsed: bool, defaultResearcher: text }), activeExperimentUuid: nullable(id),
    experiments: list(shape({ uuid: id, experimentId: id, ...strings('title researcher type objective createdAt updatedAt experimentDate status generalObservations scientificReviewStatus'),
      projectId: nullable(id), tags: list(text), isDemonstration: bool, calcEngineVersion: introduced(id), dataVersion: introduced(id),
      batch, surveyConfig, surveyMeasurements: list(surveyRow, 'id'),
      analyticalConfig: shape({ ...strings('instrumentType instrumentModel analyteElement matrixDescription calibrationUnits analystName analysisDate notes'), wavelengthNm: quantity, dataProvenance: provenance }),
      calibrationStandards: list(standard, 'id'), instrumentMeasurements: list(measurement, 'id'),
      observations: list(shape({ id, ...strings('timestamp module category author text'), provenance }), 'id'),
      benchChecklist: list(shape({ id, ...strings('label plannedTime notes'), completed: bool, actualCompletedAt: nullable(text) }), 'id'),
      benchLogs: list(shape({ id, ...strings('timestamp eventType message') }), 'id'),
      surveyDatasets: introduced(list(dataset, 'id')), analyticalSessions: introduced(list(session, 'id')),
      activeSurveyDatasetId: introduced(nullable(id)), activeAnalyticalSessionId: introduced(nullable(id)),
      reportConfig: (value, path, issues) => {
        shape({ mode: text, selectedSurveyDatasetIds: optional(list(text)), selectedFigureIds: optional(list(text)), selectedAnalyticalSessionIds: optional(list(text)), selectedAnalyticalFigureIds: optional(list(text)), sectionOrder: optional(list(text)), selectedLiteratureCitations: optional(list(shape({}))) })(value, path, issues);
        if (object(value)) for (const key of Object.keys(value)) if (key.startsWith('include')) bool(value[key], `${path}.${key}`, issues);
      },
      benchTimer: optional(shape({})), researchPlan: optional(shape({})),
      datasetComparison: optional(shape({ selectedRefs: optional(list(shape({ experimentUuid: id, datasetId: id }))) })),
      analyticalComparison: optional(shape({ selectedSessionIds: optional(list(text)) })),
      snapshots: optional(list(shape({ snapshotId: id, payload: shape({}) }), 'snapshotId')), finalizedReports: optional(list(record, 'id')),
      timers: optional(list(record, 'id')), milestones: optional(list(record, 'id')),
    }), 'uuid'),
  })(workspace, 'workspace', errors);
  if (errors.length) return errors;
  const experiments = workspace.experiments as Row[];
  for (const [index, exp] of experiments.entries()) {
    const path = `workspace.experiments[${index}]`;
    const b = exp.batch as Row;
    const components = (b.metalComponents ?? []) as Row[];
    for (const t of (b.trials ?? []) as Row[]) for (const c of t.componentRecords as Row[]) {
      if (!components.some(component => component.id === c.componentId)) errors.push(`${path}.batch.trials: unknown componentId ${String(c.componentId)}.`);
    }
    for (const s of (exp.analyticalSessions ?? []) as Row[]) {
      // Legacy/application-created sessions can carry a pre-assignment owner
      // UUID. Existing migration explicitly binds them to the containing experiment.
      for (const c of s.calibrationDatasets as Row[]) if (c.sessionId !== s.id) errors.push(`${path}.analyticalSessions: calibration sessionId does not match owner.`);
      for (const m of s.sampleMeasurements as Row[]) if (m.sessionId !== undefined && m.sessionId !== s.id) errors.push(`${path}.analyticalSessions: measurement sessionId does not match owner.`);
    }
    // Measurement/material links may legitimately outlive a deleted live record.
    // They remain unresolved and calculation guards handle them; never relink.
  }
  return errors;
}
