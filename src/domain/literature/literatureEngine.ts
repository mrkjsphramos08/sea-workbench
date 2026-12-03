import {
  ComparisonQuantityKey,
  Experiment,
  ExperimentLiteratureCitation,
  FinalizedLiteratureCitationSnapshot,
  LiteratureBibliographicStatus,
  LiteratureDatabaseState,
  LiteratureExtractionMethod,
  LiteratureFullTextAccess,
  LiteratureMaterialRecord,
  LiteratureObservation,
  LiteraturePublication,
  LiteraturePublicationType,
  LiteratureQuantityKey,
  LiteratureResearchFinding,
  LiteratureSourceLocation,
  LiteratureVerificationStatus,
} from '../models/types';
import { convertUnit } from '../calculations/units';
import { createInitialCuratedLiteratureDatabase } from '../../data/literature/curatedSeaLiterature';

// ============================================================================
// Display Labels & Formatting Helpers
// ============================================================================

export const LITERATURE_VERIFICATION_LABELS: Record<
  LiteratureVerificationStatus,
  string
> = {
  unreviewed: 'Unreviewed',
  source_checked: 'Source checked',
  needs_review: 'Needs review',
  source_unavailable: 'Source unavailable',
  corrected_or_superseded: 'Corrected / superseded',
};

export const LITERATURE_PUBLICATION_TYPE_LABELS: Record<
  LiteraturePublicationType,
  string
> = {
  primary_experimental: 'Primary Experimental',
  review: 'Review',
  methods_standard: 'Methods / Standard',
  reference_compilation: 'Reference Compilation',
  modeling_study: 'Modeling Study',
};

export const LITERATURE_FULL_TEXT_ACCESS_LABELS: Record<
  LiteratureFullTextAccess,
  string
> = {
  open_access_full_text: 'Open-Access Full Text (Inspected)',
  institutional_or_subscription_pdf: 'Subscription PDF (User Verified)',
  abstract_and_secondary_metadata: 'Abstract & Metadata Only',
  abstract_only: 'Abstract Only',
  unavailable: 'Source Unavailable',
};

export const LITERATURE_FULL_TEXT_SHORT_LABELS: Record<
  LiteratureFullTextAccess,
  string
> = {
  open_access_full_text: 'OA full text',
  institutional_or_subscription_pdf: 'Sub. PDF',
  abstract_and_secondary_metadata: 'Abstract/meta',
  abstract_only: 'Abstract only',
  unavailable: 'Unavailable',
};

export const LITERATURE_EXTRACTION_LABELS: Record<
  LiteratureExtractionMethod,
  string
> = {
  direct_reported_value: 'Directly reported value',
  published_supplementary_data: 'Published supplementary data',
  figure_digitized_approximate: 'Approximate figure-digitized value',
  qualitative_author_statement: 'Qualitative author statement',
  abstract_or_secondary_summary: 'Abstract / secondary summary (verify PDF)',
  externally_supplied_record: 'Externally supplied literature record',
};

export const LITERATURE_QUANTITY_LABELS: Record<LiteratureQuantityKey, string> = {
  pzc: 'Point of Zero Charge (PZC)',
  bet_surface_area: 'BET Surface Area',
  max_metal_uptake: 'Maximum Metal Uptake',
  metal_uptake: 'Metal Uptake',
  particle_size: 'Metal Particle Size',
  final_ph: 'Final Equilibrium pH',
  delta_ph: 'pH Shift (ΔpH)',
  metal_loading: 'Metal Loading',
  other: 'Other Scientific Property',
};

export function formatAuthorYearCitation(pub: LiteraturePublication): string {
  const yearStr = pub.year !== null ? String(pub.year) : 'n.d.';
  if (!pub.authors || pub.authors.length === 0) {
    return `${pub.citationKey || pub.id} (${yearStr})`;
  }
  const surname = (name: string): string => {
    const trimmed = name.trim();
    if (!trimmed) return 'Unknown';
    if (trimmed.includes(',')) return trimmed.split(',')[0].trim();
    const parts = trimmed.split(/\s+/);
    if (parts.length <= 1) return parts[0];
    const particles = new Set(['van', 'de', 'der', 'den', 'von', 'la', 'le', 'du', 'del', 'da', 'di']);
    let idx = parts.length - 1;
    while (idx > 0 && particles.has(parts[idx - 1].toLowerCase())) {
      idx -= 1;
    }
    return parts.slice(idx).join(' ');
  };
  if (pub.authors.length === 1) {
    return `${surname(pub.authors[0])} (${yearStr})`;
  }
  if (pub.authors.length === 2) {
    return `${surname(pub.authors[0])} & ${surname(pub.authors[1])} (${yearStr})`;
  }
  return `${surname(pub.authors[0])} et al. (${yearStr})`;
}

export function formatBibliographyEntry(pub: LiteraturePublication): string {
  const authorsText =
    pub.authors.length > 0 ? pub.authors.join(', ') : 'Unknown authors';
  const yearText = pub.year !== null ? `(${pub.year})` : '(n.d.)';
  const volIssue = pub.volume
    ? pub.issue
      ? `${pub.volume}(${pub.issue})`
      : pub.volume
    : '';
  const pagesText = pub.pages ? `, ${pub.pages}` : '';
  const journalBlock = [pub.journal, volIssue].filter(Boolean).join(', ');
  const doiText = pub.doi ? ` DOI: ${pub.doi}` : pub.authoritativeUrl ? ` ${pub.authoritativeUrl}` : '';
  return `${authorsText} ${yearText}. ${pub.title}. ${journalBlock}${pagesText}.${doiText}`.trim();
}

export function formatSourceLocation(loc: LiteratureSourceLocation): string {
  const parts: string[] = [];
  if (loc.locator && loc.locator.trim()) {
    parts.push(loc.locator.trim());
  } else if (loc.locationType !== 'unspecified') {
    parts.push(loc.locationType.replace(/_/g, ' '));
  }
  if (loc.pageOrRange && loc.pageOrRange.trim()) {
    parts.push(loc.pageOrRange.trim());
  }
  return parts.length > 0 ? parts.join(' · ') : 'Source location unspecified';
}

export function formatObservationValueDisplay(obs: LiteratureObservation): string {
  const approxPrefix = obs.isApproximate ? '~' : '';
  if (obs.reportedValue !== null && Number.isFinite(obs.reportedValue)) {
    const unc =
      obs.reportedUncertainty !== null && Number.isFinite(obs.reportedUncertainty)
        ? ` ± ${obs.reportedUncertainty}`
        : '';
    const unit = obs.originalUnit ? ` ${obs.originalUnit}` : '';
    return `${approxPrefix}${obs.reportedValue}${unc}${unit}`;
  }
  if (obs.reportedValueRange && obs.reportedValueRange.trim()) {
    const unit = obs.originalUnit ? ` ${obs.originalUnit}` : '';
    return `${approxPrefix}${obs.reportedValueRange.trim()}${unit}`;
  }
  return 'Not extracted';
}

// ============================================================================
// BibTeX, RIS, and Structured JSON Export
// ============================================================================

function sanitizeBibKey(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '') || 'SEARef';
}

export function exportPublicationsBibTeX(
  publications: LiteraturePublication[]
): string {
  return publications
    .map((pub) => {
      const key = sanitizeBibKey(pub.citationKey || pub.id);
      const entryType =
        pub.publicationType === 'review' ||
        pub.publicationType === 'reference_compilation'
          ? 'article'
          : 'article';
      const lines = [
        `@${entryType}{${key},`,
        `  author  = {${pub.authors.join(' and ')}},`,
        `  title   = {{${pub.title}}},`,
        `  journal = {${pub.journal}},`,
        ...(pub.year !== null ? [`  year    = {${pub.year}},`] : []),
        ...(pub.volume ? [`  volume  = {${pub.volume}},`] : []),
        ...(pub.issue ? [`  number  = {${pub.issue}},`] : []),
        ...(pub.pages ? [`  pages   = {${pub.pages}},`] : []),
        ...(pub.doi ? [`  doi     = {${pub.doi}},`] : []),
        ...(pub.authoritativeUrl ? [`  url     = {${pub.authoritativeUrl}},`] : []),
        `  note    = {SEA Workbench status: ${LITERATURE_VERIFICATION_LABELS[pub.verificationStatus]}; Bibliographic: ${pub.bibliographicStatus}}`,
        `}`,
      ];
      return lines.join('\n');
    })
    .join('\n\n');
}

export function exportPublicationsRis(
  publications: LiteraturePublication[]
): string {
  return publications
    .map((pub) => {
      const lines = [
        'TY  - JOUR',
        `ID  - ${pub.id}`,
        `TI  - ${pub.title}`,
        ...pub.authors.map((a) => `AU  - ${a}`),
        `JO  - ${pub.journal}`,
        ...(pub.year !== null ? [`PY  - ${pub.year}`] : []),
        ...(pub.volume ? [`VL  - ${pub.volume}`] : []),
        ...(pub.issue ? [`IS  - ${pub.issue}`] : []),
        ...(pub.pages ? [`SP  - ${pub.pages}`] : []),
        ...(pub.doi ? [`DO  - ${pub.doi}`] : []),
        ...(pub.authoritativeUrl ? [`UR  - ${pub.authoritativeUrl}`] : []),
        `N1  - Verification: ${LITERATURE_VERIFICATION_LABELS[pub.verificationStatus]} | Access: ${LITERATURE_FULL_TEXT_ACCESS_LABELS[pub.fullTextAccess]}`,
        'ER  - ',
      ];
      return lines.join('\n');
    })
    .join('\n\n');
}

export interface LiteratureExportEnvelope {
  format: 'sea-workbench-literature-dataset';
  schemaVersion: '1.0.0';
  exportedAt: string;
  notice: string;
  publications: LiteraturePublication[];
  materials: LiteratureMaterialRecord[];
  observations: LiteratureObservation[];
  findings: LiteratureResearchFinding[];
}

export function exportLiteratureDatabaseJson(
  db: LiteratureDatabaseState,
  options?: { userOnly?: boolean }
): string {
  const userOnly = Boolean(options?.userOnly);
  const envelope: LiteratureExportEnvelope = {
    format: 'sea-workbench-literature-dataset',
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    notice:
      'Published literature records only. Keep separate from researcher experimental measurements. Bibliographic DOI verification does not constitute independent scientific data verification.',
    publications: userOnly
      ? db.publications.filter((p) => !p.isCuratedSeed)
      : db.publications,
    materials: userOnly
      ? db.materials.filter((m) => !m.isCuratedSeed)
      : db.materials,
    observations: userOnly
      ? db.observations.filter((o) => !o.isCuratedSeed)
      : db.observations,
    findings: userOnly
      ? db.findings.filter((f) => !f.isCuratedSeed)
      : db.findings,
  };
  return JSON.stringify(envelope, null, 2);
}

// ============================================================================
// Structured Literature Import Validation (No Silent Merges, Strict Nulls)
// ============================================================================

const VALID_QUANTITIES = new Set<string>([
  'pzc',
  'bet_surface_area',
  'max_metal_uptake',
  'metal_uptake',
  'particle_size',
  'final_ph',
  'delta_ph',
  'metal_loading',
  'other',
]);

const VALID_VERIFICATION = new Set<string>([
  'unreviewed',
  'source_checked',
  'needs_review',
  'source_unavailable',
  'corrected_or_superseded',
]);

const VALID_EXTRACTION = new Set<string>([
  'direct_reported_value',
  'published_supplementary_data',
  'figure_digitized_approximate',
  'qualitative_author_statement',
  'abstract_or_secondary_summary',
  'externally_supplied_record',
]);

export interface LiteratureImportValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  duplicateDois: string[];
  conflictingObservationIds: string[];
  acceptedPublications: LiteraturePublication[];
  acceptedMaterials: LiteratureMaterialRecord[];
  acceptedObservations: LiteratureObservation[];
  acceptedFindings: LiteratureResearchFinding[];
}

function normalizeDoi(doi: string): string {
  return doi
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
}

export function validateLiteratureImportJson(
  rawJson: string,
  existingDb: LiteratureDatabaseState
): LiteratureImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const duplicateDois: string[] = [];
  const conflictingObservationIds: string[] = [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      errors: ['Selected file is not valid JSON.'],
      warnings: [],
      duplicateDois: [],
      conflictingObservationIds: [],
      acceptedPublications: [],
      acceptedMaterials: [],
      acceptedObservations: [],
      acceptedFindings: [],
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      valid: false,
      errors: ['Literature import root must be a JSON object.'],
      warnings: [],
      duplicateDois: [],
      conflictingObservationIds: [],
      acceptedPublications: [],
      acceptedMaterials: [],
      acceptedObservations: [],
      acceptedFindings: [],
    };
  }

  const root = parsed as Record<string, unknown>;
  const rawPubs = Array.isArray(root.publications) ? root.publications : [];
  const rawMats = Array.isArray(root.materials) ? root.materials : [];
  const rawObs = Array.isArray(root.observations) ? root.observations : [];
  const rawFindings = Array.isArray(root.findings) ? root.findings : [];

  if (
    rawPubs.length === 0 &&
    rawMats.length === 0 &&
    rawObs.length === 0 &&
    rawFindings.length === 0
  ) {
    errors.push(
      'Import JSON contains no publications, materials, observations, or findings.'
    );
  }

  const existingPubIds = new Set(existingDb.publications.map((p) => p.id));
  const existingDois = new Set(
    existingDb.publications.map((p) => normalizeDoi(p.doi)).filter(Boolean)
  );
  const existingObsIds = new Set(existingDb.observations.map((o) => o.id));
  const seenImportPubIds = new Set<string>();
  const seenImportDois = new Set<string>();

  const acceptedPublications: LiteraturePublication[] = [];
  const acceptedMaterials: LiteratureMaterialRecord[] = [];
  const acceptedObservations: LiteratureObservation[] = [];
  const acceptedFindings: LiteratureResearchFinding[] = [];

  rawPubs.forEach((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      errors.push(`Publication at index ${idx} is not a valid object.`);
      return;
    }
    const p = item as Record<string, unknown>;
    const id = typeof p.id === 'string' ? p.id.trim() : '';
    const title = typeof p.title === 'string' ? p.title.trim() : '';
    const doi = typeof p.doi === 'string' ? p.doi.trim() : '';
    const url =
      typeof p.authoritativeUrl === 'string' ? p.authoritativeUrl.trim() : '';

    if (!id) {
      errors.push(`Publication at index ${idx} is missing a stable id.`);
      return;
    }
    if (!title) {
      errors.push(`Publication "${id}" is missing a title.`);
      return;
    }
    if (!doi && !url) {
      errors.push(
        `Publication "${id}" must provide a DOI or authoritative source URL.`
      );
      return;
    }
    if (existingPubIds.has(id) || seenImportPubIds.has(id)) {
      errors.push(
        `Duplicate publication ID "${id}" detected (existing records are never silently overwritten).`
      );
      return;
    }
    const normDoi = normalizeDoi(doi);
    if (normDoi && (existingDois.has(normDoi) || seenImportDois.has(normDoi))) {
      duplicateDois.push(doi);
      errors.push(
        `Duplicate DOI "${doi}" on publication "${id}" conflicts with an existing publication.`
      );
      return;
    }

    const verStatus =
      typeof p.verificationStatus === 'string' &&
      VALID_VERIFICATION.has(p.verificationStatus)
        ? (p.verificationStatus as LiteratureVerificationStatus)
        : 'unreviewed';

    seenImportPubIds.add(id);
    if (normDoi) seenImportDois.add(normDoi);

    acceptedPublications.push({
      id,
      citationKey:
        typeof p.citationKey === 'string' && p.citationKey.trim()
          ? p.citationKey.trim()
          : id,
      title,
      authors: Array.isArray(p.authors)
        ? p.authors.map((a) => String(a).trim()).filter(Boolean)
        : [],
      year:
        typeof p.year === 'number' && Number.isFinite(p.year) ? p.year : null,
      journal: typeof p.journal === 'string' ? p.journal.trim() : '',
      volume: typeof p.volume === 'string' ? p.volume.trim() : undefined,
      issue: typeof p.issue === 'string' ? p.issue.trim() : undefined,
      pages: typeof p.pages === 'string' ? p.pages.trim() : undefined,
      doi,
      authoritativeUrl: url || (normDoi ? `https://doi.org/${normDoi}` : ''),
      publicationType:
        (typeof p.publicationType === 'string'
          ? (p.publicationType as LiteraturePublicationType)
          : 'primary_experimental') || 'primary_experimental',
      topicTags: Array.isArray(p.topicTags)
        ? p.topicTags.map((t) => String(t).trim()).filter(Boolean)
        : [],
      fullTextAccess:
        (typeof p.fullTextAccess === 'string'
          ? (p.fullTextAccess as LiteratureFullTextAccess)
          : 'abstract_only') || 'abstract_only',
      bibliographicStatus:
        p.bibliographicStatus === 'doi_metadata_verified' ||
        p.bibliographicStatus === 'url_verified'
          ? p.bibliographicStatus
          : 'unverified',
      verificationStatus: verStatus,
      researchRelevance:
        typeof p.researchRelevance === 'string' ? p.researchRelevance : '',
      sourceAccessDate:
        typeof p.sourceAccessDate === 'string' && p.sourceAccessDate.trim()
          ? p.sourceAccessDate.trim()
          : new Date().toISOString().slice(0, 10),
      accessLimitations:
        typeof p.accessLimitations === 'string' ? p.accessLimitations : '',
      isCuratedSeed: false,
      revisionHistory: Array.isArray(p.revisionHistory)
        ? (p.revisionHistory as LiteraturePublication['revisionHistory'])
        : [],
    });
  });

  const validPubIds = new Set([...existingPubIds, ...seenImportPubIds]);

  rawMats.forEach((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      errors.push(`Material record at index ${idx} is not a valid object.`);
      return;
    }
    const m = item as Record<string, unknown>;
    const id = typeof m.id === 'string' ? m.id.trim() : '';
    const publicationId =
      typeof m.publicationId === 'string' ? m.publicationId.trim() : '';
    if (!id || !publicationId || !validPubIds.has(publicationId)) {
      errors.push(
        `Literature material "${id || idx}" references missing or unknown publicationId "${publicationId}".`
      );
      return;
    }
    const locObj =
      typeof m.sourceLocation === 'object' && m.sourceLocation !== null
        ? (m.sourceLocation as Record<string, unknown>)
        : null;
    const locator =
      locObj && typeof locObj.locator === 'string' ? locObj.locator.trim() : '';
    if (!locator) {
      errors.push(
        `Literature material "${id}" must specify a sourceLocation.locator.`
      );
      return;
    }
    acceptedMaterials.push({
      id,
      publicationId,
      reportedMaterialIdentity:
        typeof m.reportedMaterialIdentity === 'string'
          ? m.reportedMaterialIdentity.trim()
          : 'Unspecified material',
      materialCategory:
        (m.materialCategory as LiteratureMaterialRecord['materialCategory']) ??
        'support',
      chemicalComposition:
        typeof m.chemicalComposition === 'string'
          ? m.chemicalComposition.trim()
          : '',
      reportedBetSurfaceArea:
        typeof m.reportedBetSurfaceArea === 'number' &&
        Number.isFinite(m.reportedBetSurfaceArea)
          ? m.reportedBetSurfaceArea
          : null,
      reportedBetUnit:
        typeof m.reportedBetUnit === 'string' ? m.reportedBetUnit.trim() : 'm²/g',
      reportedPzc:
        typeof m.reportedPzc === 'number' && Number.isFinite(m.reportedPzc)
          ? m.reportedPzc
          : null,
      reportedPzcMethod:
        typeof m.reportedPzcMethod === 'string' ? m.reportedPzcMethod.trim() : '',
      otherCharacterization:
        typeof m.otherCharacterization === 'string'
          ? m.otherCharacterization
          : '',
      sourceLocation: {
        locationType:
          (locObj?.locationType as LiteratureSourceLocation['locationType']) ??
          'unspecified',
        locator,
        pageOrRange:
          typeof locObj?.pageOrRange === 'string'
            ? locObj.pageOrRange
            : undefined,
        note: typeof locObj?.note === 'string' ? locObj.note : undefined,
      },
      measurementContext:
        typeof m.measurementContext === 'string' ? m.measurementContext : '',
      extractionMethod:
        typeof m.extractionMethod === 'string' &&
        VALID_EXTRACTION.has(m.extractionMethod)
          ? (m.extractionMethod as LiteratureExtractionMethod)
          : 'externally_supplied_record',
      verificationStatus:
        typeof m.verificationStatus === 'string' &&
        VALID_VERIFICATION.has(m.verificationStatus)
          ? (m.verificationStatus as LiteratureVerificationStatus)
          : 'unreviewed',
      notes: typeof m.notes === 'string' ? m.notes : '',
      isCuratedSeed: false,
      revisionHistory: [],
    });
  });

  rawObs.forEach((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      errors.push(`Observation at index ${idx} is not a valid object.`);
      return;
    }
    const o = item as Record<string, unknown>;
    const id = typeof o.id === 'string' ? o.id.trim() : '';
    const publicationId =
      typeof o.publicationId === 'string' ? o.publicationId.trim() : '';
    const quantity =
      typeof o.scientificQuantity === 'string' ? o.scientificQuantity.trim() : '';

    if (!id) {
      errors.push(`Observation at index ${idx} is missing a stable id.`);
      return;
    }
    if (existingObsIds.has(id)) {
      conflictingObservationIds.push(id);
      errors.push(
        `Observation ID "${id}" already exists (conflicting observations are never silently merged).`
      );
      return;
    }
    if (!publicationId || !validPubIds.has(publicationId)) {
      errors.push(
        `Observation "${id}" references missing or unknown publicationId "${publicationId}".`
      );
      return;
    }
    if (!VALID_QUANTITIES.has(quantity)) {
      errors.push(
        `Observation "${id}" has unsupported scientificQuantity "${quantity}".`
      );
      return;
    }

    // Strict missing-value semantics: null/undefined stays null; non-numeric strings rejected
    let reportedValue: number | null = null;
    if (o.reportedValue === null || o.reportedValue === undefined || o.reportedValue === '') {
      reportedValue = null;
    } else if (
      typeof o.reportedValue === 'number' &&
      Number.isFinite(o.reportedValue)
    ) {
      reportedValue = o.reportedValue;
    } else {
      errors.push(
        `Observation "${id}" has non-finite or non-numeric reportedValue (missing values must be null).`
      );
      return;
    }

    const originalUnit =
      typeof o.originalUnit === 'string' ? o.originalUnit.trim() : '';
    if (reportedValue !== null && !originalUnit) {
      errors.push(
        `Observation "${id}" reports a numeric value (${reportedValue}) without an originalUnit.`
      );
      return;
    }

    const locObj =
      typeof o.sourceLocation === 'object' && o.sourceLocation !== null
        ? (o.sourceLocation as Record<string, unknown>)
        : null;
    const locator =
      locObj && typeof locObj.locator === 'string' ? locObj.locator.trim() : '';
    if (!locator) {
      errors.push(
        `Observation "${id}" is missing required sourceLocation.locator (value-level traceability required).`
      );
      return;
    }

    const verStatus =
      typeof o.verificationStatus === 'string' &&
      VALID_VERIFICATION.has(o.verificationStatus)
        ? (o.verificationStatus as LiteratureVerificationStatus)
        : 'unreviewed';
    if (verStatus === 'source_checked') {
      warnings.push(
        `Imported observation "${id}" carried status "source_checked"; verify against original source before citing.`
      );
    }

    const extractionMethod =
      typeof o.extractionMethod === 'string' &&
      VALID_EXTRACTION.has(o.extractionMethod)
        ? (o.extractionMethod as LiteratureExtractionMethod)
        : 'externally_supplied_record';

    acceptedObservations.push({
      id,
      publicationId,
      materialRecordId:
        typeof o.materialRecordId === 'string' ? o.materialRecordId : null,
      materialLabel:
        typeof o.materialLabel === 'string' && o.materialLabel.trim()
          ? o.materialLabel.trim()
          : 'Unspecified material',
      metalIdentity:
        typeof o.metalIdentity === 'string' ? o.metalIdentity.trim() : 'Unspecified',
      scientificQuantity: quantity as LiteratureQuantityKey,
      quantityLabel:
        typeof o.quantityLabel === 'string' && o.quantityLabel.trim()
          ? o.quantityLabel.trim()
          : LITERATURE_QUANTITY_LABELS[quantity as LiteratureQuantityKey],
      reportedValue,
      reportedValueRange:
        typeof o.reportedValueRange === 'string' ? o.reportedValueRange : null,
      originalUnit,
      reportedUncertainty:
        typeof o.reportedUncertainty === 'number' &&
        Number.isFinite(o.reportedUncertainty)
          ? o.reportedUncertainty
          : null,
      uncertaintyUnit:
        typeof o.uncertaintyUnit === 'string' ? o.uncertaintyUnit : null,
      measurementMethod:
        typeof o.measurementMethod === 'string' ? o.measurementMethod : '',
      measurementContext:
        typeof o.measurementContext === 'string' ? o.measurementContext : '',
      sourceLocation: {
        locationType:
          (locObj?.locationType as LiteratureSourceLocation['locationType']) ??
          'unspecified',
        locator,
        pageOrRange:
          typeof locObj?.pageOrRange === 'string'
            ? locObj.pageOrRange
            : undefined,
        note: typeof locObj?.note === 'string' ? locObj.note : undefined,
      },
      extractionMethod,
      isApproximate:
        extractionMethod === 'figure_digitized_approximate'
          ? true
          : Boolean(o.isApproximate),
      verificationStatus: verStatus,
      researcherNotes:
        typeof o.researcherNotes === 'string' ? o.researcherNotes : '',
      isCuratedSeed: false,
      revisionHistory: [],
    });
  });

  rawFindings.forEach((item, idx) => {
    if (typeof item !== 'object' || item === null) return;
    const f = item as Record<string, unknown>;
    const id = typeof f.id === 'string' ? f.id.trim() : `LFND-IMP-${idx + 1}`;
    const publicationId =
      typeof f.publicationId === 'string' ? f.publicationId.trim() : '';
    const text =
      typeof f.paraphrasedFinding === 'string'
        ? f.paraphrasedFinding.trim()
        : '';
    if (!publicationId || !validPubIds.has(publicationId) || !text) return;
    const locObj =
      typeof f.supportingSourceLocation === 'object' &&
      f.supportingSourceLocation !== null
        ? (f.supportingSourceLocation as Record<string, unknown>)
        : null;
    acceptedFindings.push({
      id,
      publicationId,
      paraphrasedFinding: text,
      researchTopic:
        typeof f.researchTopic === 'string' ? f.researchTopic : 'General SEA',
      supportingSourceLocation: {
        locationType:
          (locObj?.locationType as LiteratureSourceLocation['locationType']) ??
          'abstract',
        locator:
          locObj && typeof locObj.locator === 'string' && locObj.locator.trim()
            ? locObj.locator.trim()
            : 'Unspecified source section',
        pageOrRange:
          typeof locObj?.pageOrRange === 'string'
            ? locObj.pageOrRange
            : undefined,
      },
      authorStatedLimitations:
        typeof f.authorStatedLimitations === 'string'
          ? f.authorStatedLimitations
          : '',
      evidenceType:
        (f.evidenceType as LiteratureResearchFinding['evidenceType']) ??
        'primary_experimental',
      verificationStatus:
        typeof f.verificationStatus === 'string' &&
        VALID_VERIFICATION.has(f.verificationStatus)
          ? (f.verificationStatus as LiteratureVerificationStatus)
          : 'unreviewed',
      isCuratedSeed: false,
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    duplicateDois,
    conflictingObservationIds,
    acceptedPublications,
    acceptedMaterials,
    acceptedObservations,
    acceptedFindings,
  };
}

// ============================================================================
// Provenance-Preserving Revision Helpers
// ============================================================================

export function updateLiteratureObservationWithHistory(
  obs: LiteratureObservation,
  patch: Partial<
    Pick<
      LiteratureObservation,
      | 'reportedValue'
      | 'reportedValueRange'
      | 'originalUnit'
      | 'reportedUncertainty'
      | 'measurementMethod'
      | 'measurementContext'
      | 'sourceLocation'
      | 'extractionMethod'
      | 'isApproximate'
      | 'verificationStatus'
      | 'researcherNotes'
    >
  >,
  meta: { editor: string; reason: string }
): LiteratureObservation {
  const prevSummary = `${formatObservationValueDisplay(obs)} [${obs.verificationStatus} | ${formatSourceLocation(obs.sourceLocation)}]`;
  const next: LiteratureObservation = {
    ...obs,
    ...patch,
    sourceLocation: patch.sourceLocation
      ? { ...obs.sourceLocation, ...patch.sourceLocation }
      : obs.sourceLocation,
    isApproximate:
      (patch.extractionMethod ?? obs.extractionMethod) ===
      'figure_digitized_approximate'
        ? true
        : (patch.isApproximate ?? obs.isApproximate),
  };
  const newSummary = `${formatObservationValueDisplay(next)} [${next.verificationStatus} | ${formatSourceLocation(next.sourceLocation)}]`;
  return {
    ...next,
    revisionHistory: [
      ...(obs.revisionHistory ?? []),
      {
        timestamp: new Date().toISOString(),
        editor: meta.editor || 'Researcher',
        field: 'observation_record',
        previousSummary: prevSummary,
        newSummary,
        reason: meta.reason.trim() || 'Manual source inspection / correction',
      },
    ],
  };
}

// ============================================================================
// Search & Filtering for Literature Table
// ============================================================================

export interface LiteratureFilterCriteria {
  query: string;
  publicationType: LiteraturePublicationType | 'all';
  quantity: LiteratureQuantityKey | 'all';
  verificationStatus: LiteratureVerificationStatus | 'all';
  fullTextAccess?: LiteratureFullTextAccess | 'all';
  metalOrSupport: string;
}

export interface LiteratureTableRow {
  publication: LiteraturePublication;
  authorYear: string;
  materials: LiteratureMaterialRecord[];
  observations: LiteratureObservation[];
  findings: LiteratureResearchFinding[];
  primaryMaterialSummary: string;
  reportedPropertySummary: string;
  numericObservationCount: number;
}

export function buildFilteredLiteratureTableRows(
  db: LiteratureDatabaseState,
  criteria: LiteratureFilterCriteria
): LiteratureTableRow[] {
  const q = criteria.query.trim().toLowerCase();
  const matFilter = criteria.metalOrSupport.trim().toLowerCase();

  const rows: LiteratureTableRow[] = [];

  for (const pub of db.publications) {
    if (
      criteria.publicationType !== 'all' &&
      pub.publicationType !== criteria.publicationType
    ) {
      continue;
    }

    const pubMaterials = db.materials.filter((m) => m.publicationId === pub.id);
    const pubObs = db.observations.filter((o) => o.publicationId === pub.id);
    const pubFindings = db.findings.filter((f) => f.publicationId === pub.id);

    if (criteria.quantity !== 'all') {
      const hasQty = pubObs.some((o) => o.scientificQuantity === criteria.quantity);
      if (!hasQty) continue;
    }

    if (criteria.verificationStatus !== 'all') {
      const matchesStatus =
        pub.verificationStatus === criteria.verificationStatus ||
        pubObs.some((o) => o.verificationStatus === criteria.verificationStatus);
      if (!matchesStatus) continue;
    }

    if (criteria.fullTextAccess && criteria.fullTextAccess !== 'all') {
      if (pub.fullTextAccess !== criteria.fullTextAccess) continue;
    }

    if (matFilter) {
      const matHaystack = [
        ...pubMaterials.flatMap((m) => [
          m.reportedMaterialIdentity,
          m.chemicalComposition,
          m.materialCategory,
        ]),
        ...pubObs.flatMap((o) => [o.materialLabel, o.metalIdentity]),
        ...pub.topicTags,
        pub.title,
      ]
        .join(' ')
        .toLowerCase();
      if (!matHaystack.includes(matFilter)) continue;
    }

    if (q) {
      const haystack = [
        pub.id,
        pub.citationKey,
        pub.title,
        pub.authors.join(' '),
        pub.year !== null ? String(pub.year) : '',
        pub.journal,
        pub.doi,
        pub.topicTags.join(' '),
        pub.researchRelevance,
        ...pubMaterials.flatMap((m) => [
          m.reportedMaterialIdentity,
          m.chemicalComposition,
          m.measurementContext,
        ]),
        ...pubObs.flatMap((o) => [
          o.materialLabel,
          o.metalIdentity,
          o.quantityLabel,
          o.measurementMethod,
          o.researcherNotes,
        ]),
        ...pubFindings.map((f) => `${f.researchTopic} ${f.paraphrasedFinding}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    const primaryMaterialSummary =
      pubMaterials.length > 0
        ? pubMaterials
            .map((m) => m.chemicalComposition || m.reportedMaterialIdentity)
            .filter((v, i, arr) => arr.indexOf(v) === i)
            .slice(0, 2)
            .join(', ')
        : pub.topicTags.slice(0, 2).join(', ') || 'General SEA';

    const numericObs = pubObs.filter(
      (o) =>
        (o.reportedValue !== null && Number.isFinite(o.reportedValue)) ||
        Boolean(o.reportedValueRange)
    );
    const reportedPropertySummary =
      numericObs.length > 0
        ? numericObs
            .slice(0, 2)
            .map((o) => {
              const label =
                o.scientificQuantity === 'pzc'
                  ? 'PZC'
                  : o.scientificQuantity === 'bet_surface_area'
                    ? 'BET'
                    : o.scientificQuantity === 'max_metal_uptake'
                      ? 'Max Uptake'
                      : o.scientificQuantity === 'particle_size'
                        ? o.metalIdentity && o.metalIdentity !== 'Support-only'
                          ? `${o.metalIdentity} size`
                          : 'Particle size'
                        : o.scientificQuantity === 'metal_loading'
                          ? o.metalIdentity && o.metalIdentity !== 'Support-only'
                            ? `${o.metalIdentity} load`
                            : 'Loading'
                          : o.quantityLabel;
              return `${label}: ${formatObservationValueDisplay(o)}`;
            })
            .join(' · ')
        : pub.publicationType === 'review' ||
            pub.publicationType === 'reference_compilation'
          ? 'Review / bibliographic reference'
          : 'No numeric values extracted (PDF required)';

    rows.push({
      publication: pub,
      authorYear: formatAuthorYearCitation(pub),
      materials: pubMaterials,
      observations: pubObs,
      findings: pubFindings,
      primaryMaterialSummary,
      reportedPropertySummary,
      numericObservationCount: numericObs.length,
    });
  }

  return rows.sort((a, b) => (b.publication.year ?? 0) - (a.publication.year ?? 0));
}

// ============================================================================
// Literature vs. Researcher Data Comparison (Strict Non-Pooling Safeguards)
// ============================================================================

export type AnalyticsLiteratureScope =
  | 'my_research'
  | 'published_literature'
  | 'research_and_literature';

export interface LiteratureComparisonEntry {
  observationId: string;
  publicationId: string;
  citationLabel: string;
  doi: string;
  bibliographicStatus: LiteratureBibliographicStatus;
  fullTextAccess: LiteratureFullTextAccess;
  materialLabel: string;
  metalIdentity: string;
  quantity: LiteratureQuantityKey;
  quantityLabel: string;
  reportedValue: number | null;
  reportedValueRange?: string | null;
  originalUnit: string;
  comparableValue: number | null;
  comparableUnit: string | null;
  reportedUncertainty: number | null;
  uncertaintyUnit: string | null;
  measurementMethod: string;
  measurementContext: string;
  sourceLocation: string;
  extractionMethod: LiteratureExtractionMethod;
  isApproximate: boolean;
  verificationStatus: LiteratureVerificationStatus;
  limitations: string[];
  compatibilityStatus: 'compatible_reference' | 'context_caution' | 'incompatible';
  compatibilityNotes: string[];
}

export interface LiteratureResearchComparisonResult {
  quantityKey: ComparisonQuantityKey;
  targetUnit: string;
  entries: LiteratureComparisonEntry[];
  compatibleCount: number;
  cautionCount: number;
  incompatibleCount: number;
  governanceNotices: string[];
}

function mapComparisonQuantityToLiterature(
  key: ComparisonQuantityKey
): { allowedQuantities: LiteratureQuantityKey[]; targetUnit: string } {
  switch (key) {
    case 'uptake_umol_m2':
      return {
        allowedQuantities: ['max_metal_uptake', 'metal_uptake'],
        targetUnit: 'µmol/m²',
      };
    case 'final_ph':
      return {
        allowedQuantities: ['final_ph'],
        targetUnit: 'pH',
      };
    case 'delta_ph':
      return {
        allowedQuantities: ['delta_ph'],
        targetUnit: 'pH',
      };
    case 'metal_loading_wt_pct':
      return {
        allowedQuantities: ['metal_loading'],
        targetUnit: 'wt%',
      };
    default:
      return { allowedQuantities: [], targetUnit: '' };
  }
}

/**
 * Evaluates side-by-side comparability between selected researcher experiments and
 * curated/imported literature observations without ever pooling across studies.
 *
 * Strictly preserves separation between PZC characterization and adsorption pH selection.
 */
export function evaluateLiteratureResearchComparison(
  db: LiteratureDatabaseState,
  experiments: Experiment[],
  quantityKey: ComparisonQuantityKey,
  options?: {
    pzcComparisonMode?: boolean;
    selectedPublicationIds?: string[];
  }
): LiteratureResearchComparisonResult {
  const pubMap = new Map(db.publications.map((p) => [p.id, p]));
  const pzcMode = Boolean(options?.pzcComparisonMode);
  const selectedPubSet =
    options?.selectedPublicationIds && options.selectedPublicationIds.length > 0
      ? new Set(options.selectedPublicationIds)
      : null;

  const { allowedQuantities, targetUnit } = pzcMode
    ? { allowedQuantities: ['pzc' as LiteratureQuantityKey], targetUnit: 'pH' }
    : mapComparisonQuantityToLiterature(quantityKey);

  // Extract researcher support/metal context for explicit difference notices
  const researcherSupports = Array.from(
    new Set(
      experiments
        .map(
          (e) =>
            e.batch.supportSnapshot?.supportData?.composition ||
            e.batch.supportSnapshot?.supportData?.name ||
            ''
        )
        .filter(Boolean)
    )
  );
  const researcherMetals = Array.from(
    new Set(
      experiments
        .map((e) => e.batch.precursorSnapshot?.precursorData?.metalIdentity || '')
        .filter(Boolean)
    )
  );

  const governanceNotices: string[] = [
    'Published literature observations are displayed strictly side-by-side and are NEVER pooled with experimental datasets or across different publications.',
    'Do not infer optimal adsorption operating pH from published PZC values; PZC characterization remains separate from uptake survey analysis.',
    'Bibliographic DOI verification does not imply full-text numerical verification; inspect extraction method, full-text access, reported uncertainty, and study limitations before comparison.',
  ];

  const entries: LiteratureComparisonEntry[] = [];

  for (const obs of db.observations) {
    if (selectedPubSet && !selectedPubSet.has(obs.publicationId)) continue;
    const pub = pubMap.get(obs.publicationId);
    if (!pub) continue;

    // Only include quantities relevant to the selected comparison axis (or PZC mode)
    if (allowedQuantities.length > 0 && !allowedQuantities.includes(obs.scientificQuantity)) {
      continue;
    }
    if (allowedQuantities.length === 0) continue;

    const notes: string[] = [];
    let status: LiteratureComparisonEntry['compatibilityStatus'] =
      'compatible_reference';
    let comparableValue: number | null = null;
    let comparableUnit: string | null = targetUnit || obs.originalUnit || null;

    if (obs.reportedValue === null || !Number.isFinite(obs.reportedValue)) {
      status = 'incompatible';
      notes.push(
        obs.reportedValueRange
          ? `Reported as range (${obs.reportedValueRange} ${obs.originalUnit}) rather than a single numeric point.`
          : 'Numeric value not yet extracted from source publication.'
      );
    } else if (targetUnit && obs.originalUnit) {
      if (
        obs.originalUnit.trim().toLowerCase() === targetUnit.trim().toLowerCase() ||
        (targetUnit === 'pH' && obs.originalUnit.trim().toLowerCase() === 'ph')
      ) {
        comparableValue = obs.reportedValue;
        comparableUnit = targetUnit;
      } else {
        const conv = convertUnit(obs.reportedValue, obs.originalUnit, targetUnit);
        if (conv.ok && conv.value !== null) {
          comparableValue = conv.value;
          comparableUnit = targetUnit;
          notes.push(
            `Converted for side-by-side display from ${obs.reportedValue} ${obs.originalUnit} → ${conv.value.toPrecision(4)} ${targetUnit} (original unit preserved).`
          );
          if (conv.assumptionNote) {
            notes.push(conv.assumptionNote);
            if (status === 'compatible_reference') status = 'context_caution';
          }
        } else {
          status = 'incompatible';
          comparableUnit = obs.originalUnit;
          notes.push(
            `Incompatible units: literature reports "${obs.originalUnit}" vs. comparison axis "${targetUnit}".`
          );
        }
      }
    }

    if (obs.verificationStatus !== 'source_checked') {
      if (status === 'compatible_reference') status = 'context_caution';
      notes.push(
        `Verification status: ${LITERATURE_VERIFICATION_LABELS[obs.verificationStatus]} (${LITERATURE_EXTRACTION_LABELS[obs.extractionMethod]}).`
      );
    }
    if (obs.isApproximate) {
      if (status === 'compatible_reference') status = 'context_caution';
      notes.push('Value marked approximate; verify original publication figure/table.');
    }
    if (obs.reportedUncertainty === null) {
      notes.push('No author-reported uncertainty recorded.');
    }

    // Material / metal context mismatch check against selected researcher experiments
    if (experiments.length > 0) {
      const obsMatLower = obs.materialLabel.toLowerCase();
      if (
        researcherSupports.length > 0 &&
        !researcherSupports.some((s) => {
          const sl = s.toLowerCase();
          return (
            obsMatLower.includes(sl) ||
            (sl.includes('sio2') && obsMatLower.includes('silica')) ||
            (sl.includes('silica') && obsMatLower.includes('sio2')) ||
            (sl.includes('al2o3') && obsMatLower.includes('alumina')) ||
            (sl.includes('alumina') && obsMatLower.includes('al2o3')) ||
            (sl.includes('carbon') && obsMatLower.includes('carbon'))
          );
        })
      ) {
        if (status === 'compatible_reference') status = 'context_caution';
        notes.push(
          `Different support material family vs. selected research (${researcherSupports.join(', ')}).`
        );
      }

      if (
        !pzcMode &&
        obs.metalIdentity &&
        obs.metalIdentity !== 'Support-only' &&
        researcherMetals.length > 0 &&
        !researcherMetals.some(
          (m) => m.toLowerCase() === obs.metalIdentity.toLowerCase()
        )
      ) {
        if (status === 'compatible_reference') status = 'context_caution';
        notes.push(
          `Different metal identity (${obs.metalIdentity}) vs. selected research (${researcherMetals.join(', ')}).`
        );
      }
    }

    const pubFindings = db.findings.filter(
      (f) => f.publicationId === pub.id && f.authorStatedLimitations.trim().length > 0
    );
    const limitations: string[] = [];
    if (pub.accessLimitations && pub.accessLimitations.trim()) {
      limitations.push(pub.accessLimitations.trim());
    }
    if (obs.researcherNotes && obs.researcherNotes.trim()) {
      limitations.push(obs.researcherNotes.trim());
    }
    for (const f of pubFindings.slice(0, 1)) {
      const lim = f.authorStatedLimitations.trim();
      if (lim && !limitations.includes(lim)) {
        limitations.push(lim);
      }
    }

    entries.push({
      observationId: obs.id,
      publicationId: obs.publicationId,
      citationLabel: formatAuthorYearCitation(pub),
      doi: pub.doi,
      bibliographicStatus: pub.bibliographicStatus,
      fullTextAccess: pub.fullTextAccess,
      materialLabel: obs.materialLabel,
      metalIdentity: obs.metalIdentity,
      quantity: obs.scientificQuantity,
      quantityLabel: obs.quantityLabel,
      reportedValue: obs.reportedValue,
      reportedValueRange: obs.reportedValueRange ?? null,
      originalUnit: obs.originalUnit,
      comparableValue,
      comparableUnit,
      reportedUncertainty: obs.reportedUncertainty,
      uncertaintyUnit: obs.uncertaintyUnit ?? null,
      measurementMethod: obs.measurementMethod,
      measurementContext: obs.measurementContext,
      sourceLocation: formatSourceLocation(obs.sourceLocation),
      extractionMethod: obs.extractionMethod,
      isApproximate: obs.isApproximate,
      verificationStatus: obs.verificationStatus,
      limitations,
      compatibilityStatus: status,
      compatibilityNotes: notes,
    });
  }

  return {
    quantityKey,
    targetUnit,
    entries,
    compatibleCount: entries.filter((e) => e.compatibilityStatus === 'compatible_reference')
      .length,
    cautionCount: entries.filter((e) => e.compatibilityStatus === 'context_caution')
      .length,
    incompatibleCount: entries.filter((e) => e.compatibilityStatus === 'incompatible')
      .length,
    governanceNotices,
  };
}

// ============================================================================
// Finalized Report Immutable Citation Snapshot Builder
// ============================================================================

export function buildFinalizedLiteratureCitationSnapshots(
  citations: ExperimentLiteratureCitation[] | undefined,
  db: LiteratureDatabaseState | undefined
): FinalizedLiteratureCitationSnapshot[] {
  if (!citations || citations.length === 0 || !db) return [];
  const pubMap = new Map(db.publications.map((p) => [p.id, p]));
  const obsMap = new Map(db.observations.map((o) => [o.id, o]));

  const snapshots: FinalizedLiteratureCitationSnapshot[] = [];
  for (const cite of citations) {
    const pub = pubMap.get(cite.publicationId);
    if (!pub) continue;
    const citedObs = (cite.observationIds ?? [])
      .map((id) => obsMap.get(id))
      .filter((o): o is LiteratureObservation => Boolean(o))
      .map((o) => ({
        observationId: o.id,
        materialLabel: o.materialLabel,
        quantityLabel: o.quantityLabel,
        reportedValue: o.reportedValue,
        reportedValueRange: o.reportedValueRange ?? null,
        originalUnit: o.originalUnit,
        sourceLocation: formatSourceLocation(o.sourceLocation),
        extractionMethod: o.extractionMethod,
        isApproximate: o.isApproximate,
        verificationStatus: o.verificationStatus,
      }));

    snapshots.push({
      publicationId: pub.id,
      citationKey: pub.citationKey,
      authorYear: formatAuthorYearCitation(pub),
      formattedReference: formatBibliographyEntry(pub),
      title: pub.title,
      authors: [...pub.authors],
      year: pub.year,
      journal: pub.journal,
      doi: pub.doi,
      authoritativeUrl: pub.authoritativeUrl,
      publicationType: pub.publicationType,
      bibliographicStatus: pub.bibliographicStatus,
      verificationStatus: pub.verificationStatus,
      usageNote: cite.usageNote,
      citedObservations: citedObs,
    });
  }
  return snapshots;
}

// ============================================================================
// Phase 9.3: Literature Corpus Integrity, Provenance & Conflict Audit
// ============================================================================

export type LiteratureSpreadClassification =
  | 'material_lot_or_grade_variability'
  | 'cross_study_or_secondary_conflict'
  | 'surface_treatment_difference';

export interface LiteratureConflictCluster {
  materialFamily: string;
  scientificQuantity: LiteratureQuantityKey;
  unit: string;
  minValue: number;
  maxValue: number;
  spread: number;
  observationIds: string[];
  publicationIds: string[];
  classification: LiteratureSpreadClassification;
  methodologicalNote: string;
  summary: string;
}

export interface LiteratureIntegrityAuditResult {
  valid: boolean;
  duplicateDois: string[];
  duplicatePublicationIds: string[];
  duplicateObservationIds: string[];
  orphanMaterialIds: string[];
  orphanObservationIds: string[];
  orphanFindingIds: string[];
  missingSourceLocatorIds: string[];
  missingUnitObservationIds: string[];
  invalidNumericObservationIds: string[];
  unverifiedSourceCheckedViolations: string[];
  duplicateSemanticObservations: Array<{
    key: string;
    observationIds: string[];
  }>;
  conflictingReportedValues: LiteratureConflictCluster[];
  summaryCounts: {
    totalPublications: number;
    openAccessFullTextPublications: number;
    abstractOrMetadataOnlyPublications: number;
    publicationsWithExtractedObservations: number;
    totalMaterials: number;
    totalObservations: number;
    numericOrRangeObservations: number;
    sourceCheckedObservations: number;
    approximateObservations: number;
    needsReviewObservations: number;
    sourceUnavailableObservations: number;
    observationsWithUncertainty: number;
    observationsByQuantity: Record<LiteratureQuantityKey, number>;
  };
}

function classifyMaterialFamily(label: string): string | null {
  const lower = label.toLowerCase();
  if (lower.includes('sba-15') || lower.includes('sio2') || lower.includes('silica') || lower.includes('aerosil')) {
    return 'Silica (SiO2)';
  }
  if (lower.includes('al2o3') || lower.includes('alumina')) {
    return 'Alumina (Al2O3)';
  }
  if (lower.includes('tio2') || lower.includes('titania')) {
    return 'Titania (TiO2)';
  }
  if (lower.includes('carbon') || lower.includes('xerogel')) {
    return 'Carbon';
  }
  return null;
}

export function auditLiteratureDatabaseIntegrity(
  db: LiteratureDatabaseState
): LiteratureIntegrityAuditResult {
  const duplicateDois: string[] = [];
  const duplicatePublicationIds: string[] = [];
  const duplicateObservationIds: string[] = [];
  const orphanMaterialIds: string[] = [];
  const orphanObservationIds: string[] = [];
  const orphanFindingIds: string[] = [];
  const missingSourceLocatorIds: string[] = [];
  const missingUnitObservationIds: string[] = [];
  const invalidNumericObservationIds: string[] = [];
  const unverifiedSourceCheckedViolations: string[] = [];

  const seenPubIds = new Set<string>();
  const seenDois = new Set<string>();
  const pubMap = new Map<string, LiteraturePublication>();

  for (const pub of db.publications) {
    if (seenPubIds.has(pub.id)) {
      duplicatePublicationIds.push(pub.id);
    } else {
      seenPubIds.add(pub.id);
      pubMap.set(pub.id, pub);
    }
    const norm = normalizeDoi(pub.doi);
    if (norm) {
      if (seenDois.has(norm)) {
        duplicateDois.push(pub.doi);
      } else {
        seenDois.add(norm);
      }
    }
    if (
      pub.isCuratedSeed &&
      pub.verificationStatus === 'source_checked' &&
      pub.fullTextAccess !== 'open_access_full_text' &&
      pub.fullTextAccess !== 'institutional_or_subscription_pdf'
    ) {
      unverifiedSourceCheckedViolations.push(`pub:${pub.id}`);
    }
  }

  for (const mat of db.materials) {
    if (!pubMap.has(mat.publicationId)) {
      orphanMaterialIds.push(mat.id);
    }
    if (!mat.sourceLocation?.locator?.trim()) {
      missingSourceLocatorIds.push(`mat:${mat.id}`);
    }
  }

  const seenObsIds = new Set<string>();
  const semanticBuckets = new Map<string, string[]>();
  const conflictBuckets = new Map<
    string,
    {
      materialFamily: string;
      scientificQuantity: LiteratureQuantityKey;
      unit: string;
      items: Array<{ id: string; pubId: string; value: number; label: string }>;
    }
  >();

  const observationsByQuantity: Record<LiteratureQuantityKey, number> = {
    pzc: 0,
    bet_surface_area: 0,
    max_metal_uptake: 0,
    metal_uptake: 0,
    particle_size: 0,
    final_ph: 0,
    delta_ph: 0,
    metal_loading: 0,
    other: 0,
  };

  const pubsWithExtractedObs = new Set<string>();

  for (const obs of db.observations) {
    observationsByQuantity[obs.scientificQuantity] =
      (observationsByQuantity[obs.scientificQuantity] ?? 0) + 1;

    if (seenObsIds.has(obs.id)) {
      duplicateObservationIds.push(obs.id);
    } else {
      seenObsIds.add(obs.id);
    }

    const parentPub = pubMap.get(obs.publicationId);
    if (!parentPub) {
      orphanObservationIds.push(obs.id);
    }

    if (!obs.sourceLocation?.locator?.trim()) {
      missingSourceLocatorIds.push(`obs:${obs.id}`);
    }

    if (obs.reportedValue !== null) {
      if (typeof obs.reportedValue !== 'number' || !Number.isFinite(obs.reportedValue)) {
        invalidNumericObservationIds.push(obs.id);
      } else if (!obs.originalUnit?.trim()) {
        missingUnitObservationIds.push(obs.id);
      }
    }

    if (
      obs.reportedValue !== null ||
      (obs.reportedValueRange !== null &&
        obs.reportedValueRange !== undefined &&
        obs.reportedValueRange.trim().length > 0)
    ) {
      pubsWithExtractedObs.add(obs.publicationId);
    }

    if (
      obs.isCuratedSeed &&
      obs.verificationStatus === 'source_checked' &&
      parentPub &&
      parentPub.fullTextAccess !== 'open_access_full_text' &&
      parentPub.fullTextAccess !== 'institutional_or_subscription_pdf'
    ) {
      unverifiedSourceCheckedViolations.push(`obs:${obs.id}`);
    }

    const semKey = [
      obs.publicationId,
      obs.materialLabel.trim().toLowerCase(),
      obs.metalIdentity.trim().toLowerCase(),
      obs.scientificQuantity,
      obs.reportedValue ?? obs.reportedValueRange ?? 'null',
      obs.originalUnit.trim().toLowerCase(),
      obs.sourceLocation.locator.trim().toLowerCase(),
    ].join('|');
    const bucket = semanticBuckets.get(semKey) ?? [];
    bucket.push(obs.id);
    semanticBuckets.set(semKey, bucket);

    // Track comparable numeric ranges within a material family for scientific conflict detection
    if (
      obs.reportedValue !== null &&
      Number.isFinite(obs.reportedValue) &&
      (obs.scientificQuantity === 'pzc' ||
        obs.scientificQuantity === 'bet_surface_area' ||
        obs.scientificQuantity === 'max_metal_uptake')
    ) {
      const fam = classifyMaterialFamily(obs.materialLabel);
      if (fam) {
        const cKey = `${fam}|${obs.scientificQuantity}|${obs.originalUnit.trim().toLowerCase()}`;
        const existingBucket = conflictBuckets.get(cKey) ?? {
          materialFamily: fam,
          scientificQuantity: obs.scientificQuantity,
          unit: obs.originalUnit.trim(),
          items: [],
        };
        existingBucket.items.push({
          id: obs.id,
          pubId: obs.publicationId,
          value: obs.reportedValue,
          label: obs.materialLabel,
        });
        conflictBuckets.set(cKey, existingBucket);
      }
    }
  }

  for (const fnd of db.findings) {
    if (!pubMap.has(fnd.publicationId)) {
      orphanFindingIds.push(fnd.id);
    }
    if (!fnd.supportingSourceLocation?.locator?.trim()) {
      missingSourceLocatorIds.push(`fnd:${fnd.id}`);
    }
  }

  const duplicateSemanticObservations = Array.from(semanticBuckets.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([key, observationIds]) => ({ key, observationIds }));

  const conflictingReportedValues: LiteratureConflictCluster[] = [];
  for (const cluster of conflictBuckets.values()) {
    if (cluster.items.length < 2) continue;
    const vals = cluster.items.map((i) => i.value);
    const minValue = Math.min(...vals);
    const maxValue = Math.max(...vals);
    const spread = Number((maxValue - minValue).toFixed(4));
    const threshold =
      cluster.scientificQuantity === 'pzc'
        ? 0.4
        : cluster.scientificQuantity === 'bet_surface_area'
          ? 20
          : 0.2;
    if (spread >= threshold) {
      const pubIds = Array.from(new Set(cluster.items.map((i) => i.pubId)));
      let classification: LiteratureSpreadClassification =
        'material_lot_or_grade_variability';
      let methodologicalNote =
        'Reflects lot-to-lot or commercial grade variability across distinct support batches; preserve study- and lot-specific records without averaging.';

      if (cluster.materialFamily === 'Carbon' && cluster.scientificQuantity === 'pzc') {
        classification = 'surface_treatment_difference';
        methodologicalNote =
          'Reflects intentional surface chemical oxidation (pristine basic carbon xerogel PZC 9.4 vs. oxidized acidic carbon xerogel PZC 2.4 in Lambert et al. 2009).';
      } else if (
        cluster.materialFamily === 'Silica (SiO2)' &&
        cluster.scientificQuantity === 'pzc'
      ) {
        classification = 'cross_study_or_secondary_conflict';
        methodologicalNote =
          'Combines commercial lot-to-lot variability (Evonik Aerosil 300 Lot 1 PZC 3.9 vs. Lot 2 PZC 3.4 via high-solid pH-shift in Lipp et al. 2026) with cross-study secondary summary values (~4.0 pH in Jiao & Regalbuto 2008a/b) and methodological differences between thick-slurry pH shift, mass titration, and multi-ionic-strength CIP potentiometric titration (Kosmulski 2023).';
      } else if (
        cluster.materialFamily === 'Silica (SiO2)' &&
        cluster.scientificQuantity === 'bet_surface_area'
      ) {
        classification = 'material_lot_or_grade_variability';
        methodologicalNote =
          'Reflects commercial silica grade and lot-to-lot surface area differences (Fuji Silysia CARiACT Q-10 at 277 m²/g in van de Poll et al. 2025 vs. Evonik Aerosil 300 Lot 2 at 304 m²/g and Lot 1 at 330 m²/g in Lipp et al. 2026).';
      }

      conflictingReportedValues.push({
        materialFamily: cluster.materialFamily,
        scientificQuantity: cluster.scientificQuantity,
        unit: cluster.unit,
        minValue,
        maxValue,
        spread,
        observationIds: cluster.items.map((i) => i.id),
        publicationIds: pubIds,
        classification,
        methodologicalNote,
        summary: `${cluster.materialFamily} ${LITERATURE_QUANTITY_LABELS[cluster.scientificQuantity]} spans ${minValue}–${maxValue} ${cluster.unit} across ${cluster.items.length} study/lot records (do not collapse into a single universal constant).`,
      });
    }
  }

  const valid =
    duplicateDois.length === 0 &&
    duplicatePublicationIds.length === 0 &&
    duplicateObservationIds.length === 0 &&
    orphanMaterialIds.length === 0 &&
    orphanObservationIds.length === 0 &&
    orphanFindingIds.length === 0 &&
    missingSourceLocatorIds.length === 0 &&
    missingUnitObservationIds.length === 0 &&
    invalidNumericObservationIds.length === 0 &&
    unverifiedSourceCheckedViolations.length === 0 &&
    duplicateSemanticObservations.length === 0;

  return {
    valid,
    duplicateDois,
    duplicatePublicationIds,
    duplicateObservationIds,
    orphanMaterialIds,
    orphanObservationIds,
    orphanFindingIds,
    missingSourceLocatorIds,
    missingUnitObservationIds,
    invalidNumericObservationIds,
    unverifiedSourceCheckedViolations,
    duplicateSemanticObservations,
    conflictingReportedValues,
    summaryCounts: {
      totalPublications: db.publications.length,
      openAccessFullTextPublications: db.publications.filter(
        (p) => p.fullTextAccess === 'open_access_full_text'
      ).length,
      abstractOrMetadataOnlyPublications: db.publications.filter(
        (p) =>
          p.fullTextAccess === 'abstract_and_secondary_metadata' ||
          p.fullTextAccess === 'abstract_only'
      ).length,
      publicationsWithExtractedObservations: pubsWithExtractedObs.size,
      totalMaterials: db.materials.length,
      totalObservations: db.observations.length,
      numericOrRangeObservations: db.observations.filter(
        (o) =>
          o.reportedValue !== null ||
          Boolean(o.reportedValueRange && o.reportedValueRange.trim())
      ).length,
      sourceCheckedObservations: db.observations.filter(
        (o) => o.verificationStatus === 'source_checked'
      ).length,
      approximateObservations: db.observations.filter(
        (o) =>
          o.isApproximate ||
          o.extractionMethod === 'figure_digitized_approximate'
      ).length,
      needsReviewObservations: db.observations.filter(
        (o) => o.verificationStatus === 'needs_review'
      ).length,
      sourceUnavailableObservations: db.observations.filter(
        (o) => o.verificationStatus === 'source_unavailable'
      ).length,
      observationsWithUncertainty: db.observations.filter(
        (o) => o.reportedUncertainty !== null
      ).length,
      observationsByQuantity,
    },
  };
}

// ============================================================================
// Backward-Compatible Seed Merge for Migration & Hydration
// ============================================================================

export function mergeCuratedLiteratureSeed(
  existing: LiteratureDatabaseState | undefined | null
): LiteratureDatabaseState {
  const seed = createInitialCuratedLiteratureDatabase();
  if (!existing || !Array.isArray(existing.publications)) {
    return seed;
  }

  const seedUpgrade = existing.curatedSeedVersion !== seed.curatedSeedVersion;
  const seedPubMap = new Map(seed.publications.map((p) => [p.id, p]));
  const seedMatMap = new Map(seed.materials.map((m) => [m.id, m]));
  const seedObsMap = new Map(seed.observations.map((o) => [o.id, o]));
  const seedFndMap = new Map(seed.findings.map((f) => [f.id, f]));

  // Keep every user-added record AND any user-edited curated record (with revisionHistory) untouched.
  // When upgrading curatedSeedVersion (e.g. phase9.2 -> phase9.3), refresh unedited curated seed entries
  // and append newly introduced curated seed IDs.
  const upgradedPublications = existing.publications.map((p) => {
    if (
      seedUpgrade &&
      p.isCuratedSeed &&
      (!p.revisionHistory || p.revisionHistory.length === 0) &&
      seedPubMap.has(p.id)
    ) {
      return seedPubMap.get(p.id)!;
    }
    return p;
  });
  const upgradedMaterials = (existing.materials ?? []).map((m) => {
    if (
      seedUpgrade &&
      m.isCuratedSeed &&
      (!m.revisionHistory || m.revisionHistory.length === 0) &&
      seedMatMap.has(m.id)
    ) {
      return seedMatMap.get(m.id)!;
    }
    return m;
  });
  const upgradedObservations = (existing.observations ?? []).map((o) => {
    if (
      seedUpgrade &&
      o.isCuratedSeed &&
      (!o.revisionHistory || o.revisionHistory.length === 0) &&
      seedObsMap.has(o.id)
    ) {
      return seedObsMap.get(o.id)!;
    }
    return o;
  });
  const upgradedFindings = (existing.findings ?? []).map((f) => {
    if (seedUpgrade && f.isCuratedSeed && seedFndMap.has(f.id)) {
      return seedFndMap.get(f.id)!;
    }
    return f;
  });

  const pubIds = new Set(upgradedPublications.map((p) => p.id));
  const matIds = new Set(upgradedMaterials.map((m) => m.id));
  const obsIds = new Set(upgradedObservations.map((o) => o.id));
  const fndIds = new Set(upgradedFindings.map((f) => f.id));

  return {
    curatedSeedVersion: seed.curatedSeedVersion,
    publications: [
      ...upgradedPublications,
      ...seed.publications.filter((p) => !pubIds.has(p.id)),
    ],
    materials: [
      ...upgradedMaterials,
      ...seed.materials.filter((m) => !matIds.has(m.id)),
    ],
    observations: [
      ...upgradedObservations,
      ...seed.observations.filter((o) => !obsIds.has(o.id)),
    ],
    findings: [
      ...upgradedFindings,
      ...seed.findings.filter((f) => !fndIds.has(f.id)),
    ],
    lastUpdatedAt: existing.lastUpdatedAt ?? seed.lastUpdatedAt,
  };
}
