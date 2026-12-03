import {
  Precursor,
  PrecursorChargeClass,
  PrecursorMetalFamily,
  ReferenceProperty,
  Support,
  SupportMaterialFamily,
  VerificationStatus,
  WorkspaceStateData,
} from '../models/types';
import {
  CURATED_MATERIALS_SEED_VERSION,
  CURATED_SUPPORTS_CATALOG,
} from '../../data/materials/curatedSupportsCatalog';
import { CURATED_PRECURSORS_CATALOG } from '../../data/materials/curatedPrecursorsCatalog';
import { createInitialCuratedLiteratureDatabase } from '../../data/literature/curatedSeaLiterature';

export const SUPPORT_MATERIAL_FAMILIES: SupportMaterialFamily[] = [
  'Silica-Based',
  'Alumina-Based',
  'Carbon-Based',
  'Metal Oxide',
  'Porous & Composite',
  'Battery-Derived',
];

export const PRECURSOR_METAL_FAMILIES: PrecursorMetalFamily[] = [
  'Platinum Group Metals',
  'Other Noble Metals',
  'Transition Metals',
  'Other Catalyst Metals',
];

function normalizeToken(value: string | undefined | null): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Generates a canonical identity signature for a Support record (§7).
 * Distinguishes polymorphs/crystal phases, commercial grades, and study-specific lots
 * while preventing duplicate identical material identities.
 */
export function buildSupportIdentitySignature(
  support: Pick<
    Support,
    'name' | 'composition' | 'crystalPhase' | 'manufacturer' | 'commercialGrade' | 'supplierOrGrade'
  >
): string {
  return [
    normalizeToken(support.name),
    normalizeToken(support.composition),
    normalizeToken(support.crystalPhase),
    normalizeToken(support.manufacturer),
    normalizeToken(support.commercialGrade || support.supplierOrGrade),
  ].join('||');
}

/**
 * Generates a canonical identity signature for a Precursor record (§7).
 * Distinguishes formula, hydration state, charge classification, and CAS number.
 */
export function buildPrecursorIdentitySignature(
  precursor: Pick<
    Precursor,
    'name' | 'formula' | 'casNumber' | 'hydrationState' | 'chargeClassification' | 'metalIdentity'
  >
): string {
  return [
    normalizeToken(precursor.name),
    normalizeToken(precursor.formula),
    normalizeToken(precursor.casNumber),
    normalizeToken(precursor.hydrationState),
    normalizeToken(precursor.chargeClassification),
    normalizeToken(precursor.metalIdentity),
  ].join('||');
}

/**
 * Checks whether a candidate support duplicates an existing support record
 * (by ID or by canonical identity signature / exact normalized name + grade + phase).
 */
export function findDuplicateSupportCandidate(
  existingSupports: Support[],
  candidate: Pick<
    Support,
    'id' | 'name' | 'composition' | 'crystalPhase' | 'manufacturer' | 'commercialGrade' | 'supplierOrGrade'
  >,
  excludeId?: string
): Support | undefined {
  const candidateSig = buildSupportIdentitySignature(candidate);
  const candidateName = normalizeToken(candidate.name);
  return existingSupports.find((s) => {
    if (excludeId && s.id === excludeId) return false;
    if (s.id === candidate.id) return true;
    if (buildSupportIdentitySignature(s) === candidateSig) return true;
    if (
      normalizeToken(s.name) === candidateName &&
      normalizeToken(s.commercialGrade || s.supplierOrGrade) ===
        normalizeToken(candidate.commercialGrade || candidate.supplierOrGrade) &&
      normalizeToken(s.crystalPhase) === normalizeToken(candidate.crystalPhase)
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Checks whether a candidate precursor duplicates an existing precursor record
 * (by ID or by canonical identity signature / exact normalized name + formula + hydration).
 */
export function findDuplicatePrecursorCandidate(
  existingPrecursors: Precursor[],
  candidate: Pick<
    Precursor,
    'id' | 'name' | 'formula' | 'casNumber' | 'hydrationState' | 'chargeClassification' | 'metalIdentity'
  >,
  excludeId?: string
): Precursor | undefined {
  const candidateSig = buildPrecursorIdentitySignature(candidate);
  const candidateName = normalizeToken(candidate.name);
  const candidateFormula = normalizeToken(candidate.formula);
  return existingPrecursors.find((p) => {
    if (excludeId && p.id === excludeId) return false;
    if (p.id === candidate.id) return true;
    if (buildPrecursorIdentitySignature(p) === candidateSig) return true;
    if (
      normalizeToken(p.name) === candidateName &&
      normalizeToken(p.formula) === candidateFormula &&
      normalizeToken(p.hydrationState) === normalizeToken(candidate.hydrationState)
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Determines whether an existing support record has been edited by the user
 * compared against the historical demo defaults or current curated seed.
 */
export function isSupportUserModified(existing: Support, seedMatch?: Support): boolean {
  if (existing.userModified === true) return true;
  if (!seedMatch) return true;
  if (existing.name !== seedMatch.name) return true;
  if (existing.composition !== seedMatch.composition) return true;
  if (existing.supplierOrGrade !== seedMatch.supplierOrGrade) return true;
  if (existing.betSurfaceArea.value !== seedMatch.betSurfaceArea.value) return true;
  if (existing.pzc.value !== seedMatch.pzc.value) return true;
  if (existing.poreVolume.value !== seedMatch.poreVolume.value) return true;
  if (
    existing.poreDiameter !== undefined &&
    (existing.poreDiameter?.value ?? null) !== (seedMatch.poreDiameter?.value ?? null)
  ) {
    return true;
  }
  return false;
}

/**
 * Determines whether an existing precursor record has been edited by the user
 * compared against the historical demo defaults or current curated seed.
 */
export function isPrecursorUserModified(existing: Precursor, seedMatch?: Precursor): boolean {
  if (existing.userModified === true) return true;
  if (!seedMatch) return true;
  if (existing.name !== seedMatch.name) return true;
  if (existing.formula !== seedMatch.formula) return true;
  if (existing.metalIdentity !== seedMatch.metalIdentity) return true;
  if (existing.chargeClassification !== seedMatch.chargeClassification) return true;
  if (existing.molarMass.value !== seedMatch.molarMass.value) return true;
  if (existing.metalWeightFraction.value !== seedMatch.metalWeightFraction.value) return true;
  return false;
}

/**
 * Non-destructively merges the curated Materials Reference Catalog into a workspace (§10):
 * - Preserves all user-created supports and precursors.
 * - Preserves all user-edited fields on curated/demo records (`isSupportUserModified` / `isPrecursorUserModified`),
 *   enriching only missing optional classification fields (`materialFamily`, `metalFamily`, etc.) when absent.
 * - Appends any missing curated supports and precursors without creating duplicates.
 * - Never touches historical experiment `MaterialSnapshot`s or finalized reports.
 */
export function mergeCuratedMaterialsSeed(workspace: WorkspaceStateData): {
  supports: Support[];
  precursors: Precursor[];
  curatedMaterialsSeedVersion: string;
  addedSupportsCount: number;
  addedPrecursorsCount: number;
  preservedUserSupportsCount: number;
  preservedUserPrecursorsCount: number;
} {
  const existingSupports = Array.isArray(workspace.supports) ? workspace.supports : [];
  const existingPrecursors = Array.isArray(workspace.precursors) ? workspace.precursors : [];

  const seedSupportById = new Map<string, Support>(
    CURATED_SUPPORTS_CATALOG.map((s) => [s.id, s])
  );
  const seedPrecursorById = new Map<string, Precursor>(
    CURATED_PRECURSORS_CATALOG.map((p) => [p.id, p])
  );

  let preservedUserSupportsCount = 0;
  const mergedSupports: Support[] = existingSupports.map((existing) => {
    const seedMatch = seedSupportById.get(existing.id);
    if (!seedMatch) {
      preservedUserSupportsCount++;
      return existing;
    }
    if (isSupportUserModified(existing, seedMatch)) {
      preservedUserSupportsCount++;
      return {
        ...existing,
        materialFamily: existing.materialFamily ?? seedMatch.materialFamily,
        crystalPhase: existing.crystalPhase ?? seedMatch.crystalPhase,
        manufacturer: existing.manufacturer ?? seedMatch.manufacturer,
        commercialGrade: existing.commercialGrade ?? seedMatch.commercialGrade,
        materialHistory: existing.materialHistory ?? seedMatch.materialHistory,
        alternativeNames: existing.alternativeNames ?? seedMatch.alternativeNames,
        surfaceCharacterizationNotes:
          existing.surfaceCharacterizationNotes ?? seedMatch.surfaceCharacterizationNotes,
        isCuratedSeed: true,
        curatedSeedVersion: CURATED_MATERIALS_SEED_VERSION,
        userModified: true,
      };
    }
    return {
      ...structuredClone(seedMatch),
      createdAt: existing.createdAt || seedMatch.createdAt,
      updatedAt: existing.updatedAt || seedMatch.updatedAt,
    };
  });

  let addedSupportsCount = 0;
  for (const seedSupport of CURATED_SUPPORTS_CATALOG) {
    const duplicate = findDuplicateSupportCandidate(mergedSupports, seedSupport);
    if (!duplicate) {
      mergedSupports.push(structuredClone(seedSupport));
      addedSupportsCount++;
    }
  }

  let preservedUserPrecursorsCount = 0;
  const mergedPrecursors: Precursor[] = existingPrecursors.map((existing) => {
    const seedMatch = seedPrecursorById.get(existing.id);
    if (!seedMatch) {
      preservedUserPrecursorsCount++;
      return existing;
    }
    if (isPrecursorUserModified(existing, seedMatch)) {
      preservedUserPrecursorsCount++;
      return {
        ...existing,
        metalFamily: existing.metalFamily ?? seedMatch.metalFamily,
        hydrationState: existing.hydrationState ?? seedMatch.hydrationState,
        ionicCharacterNote: existing.ionicCharacterNote ?? seedMatch.ionicCharacterNote,
        alternativeNames: existing.alternativeNames ?? seedMatch.alternativeNames,
        isCuratedSeed: true,
        curatedSeedVersion: CURATED_MATERIALS_SEED_VERSION,
        userModified: true,
      };
    }
    return {
      ...structuredClone(seedMatch),
      createdAt: existing.createdAt || seedMatch.createdAt,
      updatedAt: existing.updatedAt || seedMatch.updatedAt,
    };
  });

  let addedPrecursorsCount = 0;
  for (const seedPrecursor of CURATED_PRECURSORS_CATALOG) {
    const duplicate = findDuplicatePrecursorCandidate(mergedPrecursors, seedPrecursor);
    if (!duplicate) {
      mergedPrecursors.push(structuredClone(seedPrecursor));
      addedPrecursorsCount++;
    }
  }

  return {
    supports: mergedSupports,
    precursors: mergedPrecursors,
    curatedMaterialsSeedVersion: CURATED_MATERIALS_SEED_VERSION,
    addedSupportsCount,
    addedPrecursorsCount,
    preservedUserSupportsCount,
    preservedUserPrecursorsCount,
  };
}

export interface SupportCatalogFilterOptions {
  searchQuery?: string;
  materialFamily?: SupportMaterialFamily | 'all';
  crystalPhase?: string | 'all';
  commercialGradeFilter?: 'all' | 'commercial_grade' | 'study_specific' | 'reference_only';
  verificationStatus?: VerificationStatus | 'all';
}

export interface PrecursorCatalogFilterOptions {
  searchQuery?: string;
  metalFamily?: PrecursorMetalFamily | 'all';
  metalIdentity?: string | 'all';
  chargeClassification?: PrecursorChargeClass | 'all';
  verificationStatus?: VerificationStatus | 'all';
}

function normalizeFormulaForSearch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[·•⋅∙]/g, '.')
    .replace(/[\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterSupportsCatalog(
  supports: Support[],
  filters: SupportCatalogFilterOptions
): Support[] {
  const q = normalizeToken(filters.searchQuery);
  const qFormula = normalizeFormulaForSearch(filters.searchQuery ?? '');
  return supports.filter((s) => {
    if (filters.materialFamily && filters.materialFamily !== 'all') {
      if (s.materialFamily !== filters.materialFamily) return false;
    }
    if (filters.crystalPhase && filters.crystalPhase !== 'all') {
      const phaseNorm = normalizeToken(s.crystalPhase);
      if (!phaseNorm.includes(normalizeToken(filters.crystalPhase))) return false;
    }
    if (filters.commercialGradeFilter && filters.commercialGradeFilter !== 'all') {
      const hasLinkedLit =
        (s.linkedLiteratureIds?.length ?? 0) > 0 &&
        (s.verificationStatus === 'literature_verified' ||
          s.betSurfaceArea.verificationStatus === 'literature_verified' ||
          s.pzc.verificationStatus === 'literature_verified' ||
          Boolean(s.betSurfaceArea.literatureRef) ||
          Boolean(s.pzc.literatureRef));
      const isGenericRef =
        normalizeToken(s.manufacturer).includes('reference') ||
        normalizeToken(s.manufacturer).includes('specimen') ||
        normalizeToken(s.manufacturer).includes('demo');
      if (filters.commercialGradeFilter === 'study_specific' && !hasLinkedLit) return false;
      if (filters.commercialGradeFilter === 'commercial_grade' && isGenericRef) return false;
      if (filters.commercialGradeFilter === 'reference_only' && !isGenericRef) return false;
    }
    if (filters.verificationStatus && filters.verificationStatus !== 'all') {
      const anyPropMatches =
        s.verificationStatus === filters.verificationStatus ||
        s.betSurfaceArea.verificationStatus === filters.verificationStatus ||
        s.pzc.verificationStatus === filters.verificationStatus ||
        s.poreVolume.verificationStatus === filters.verificationStatus;
      if (!anyPropMatches) return false;
    }
    if (q) {
      const haystack = [
        s.name,
        s.composition,
        s.supplierOrGrade,
        s.materialFamily,
        s.crystalPhase,
        s.manufacturer,
        s.commercialGrade,
        s.materialHistory,
        s.measurementConditions,
        s.surfaceCharacterizationNotes,
        s.notes,
        ...(s.alternativeNames ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const identityHaystack = [
        s.name,
        s.composition,
        s.supplierOrGrade,
        s.commercialGrade,
        ...(s.alternativeNames ?? []),
      ]
        .filter(Boolean)
        .join(' ');
      if (
        !haystack.includes(q) &&
        !(
          qFormula &&
          normalizeFormulaForSearch(identityHaystack).includes(qFormula)
        )
      ) {
        return false;
      }
    }
    return true;
  });
}

export function filterPrecursorsCatalog(
  precursors: Precursor[],
  filters: PrecursorCatalogFilterOptions
): Precursor[] {
  const q = normalizeToken(filters.searchQuery);
  const qFormula = normalizeFormulaForSearch(filters.searchQuery ?? '');
  return precursors.filter((p) => {
    if (filters.metalFamily && filters.metalFamily !== 'all') {
      if (p.metalFamily !== filters.metalFamily) return false;
    }
    if (filters.metalIdentity && filters.metalIdentity !== 'all') {
      if (normalizeToken(p.metalIdentity) !== normalizeToken(filters.metalIdentity)) return false;
    }
    if (filters.chargeClassification && filters.chargeClassification !== 'all') {
      if (p.chargeClassification !== filters.chargeClassification) return false;
    }
    if (filters.verificationStatus && filters.verificationStatus !== 'all') {
      const anyPropMatches =
        p.verificationStatus === filters.verificationStatus ||
        p.molarMass.verificationStatus === filters.verificationStatus ||
        p.metalWeightFraction.verificationStatus === filters.verificationStatus;
      if (!anyPropMatches) return false;
    }
    if (q) {
      const haystack = [
        p.name,
        p.formula,
        p.casNumber,
        p.metalIdentity,
        p.metalFamily,
        p.chargeClassification,
        p.hydrationState,
        p.ionicCharacterNote,
        p.solubilityNotes,
        p.notes,
        ...(p.alternativeNames ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const identityHaystack = [
        p.name,
        p.formula,
        p.casNumber,
        ...(p.alternativeNames ?? []),
      ]
        .filter(Boolean)
        .join(' ');
      if (
        !haystack.includes(q) &&
        !(
          qFormula &&
          normalizeFormulaForSearch(identityHaystack).includes(qFormula)
        )
      ) {
        return false;
      }
    }
    return true;
  });
}

export interface MaterialsDatabaseIntegrityReport {
  isValid: boolean;
  totalSupports: number;
  totalPrecursors: number;
  supportCountsByFamily: Record<SupportMaterialFamily, number>;
  precursorCountsByFamily: Record<PrecursorMetalFamily, number>;
  distinctMetals: string[];
  literatureVerifiedSupportsCount: number;
  internalCheckSupportsCount: number;
  unverifiedSupportsCount: number;
  syntheticFixtureSupportsCount: number;
  nullSafetyVerified: boolean;
  batteryDerivedAllNullVerified: boolean;
  errors: string[];
}

function validateReferencePropertyField(
  recordId: string,
  fieldName: string,
  prop: ReferenceProperty<number | null> | undefined,
  validPubIds: Set<string>,
  errors: string[]
) {
  if (!prop) return;
  if (prop.value !== null) {
    if (!Number.isFinite(prop.value)) {
      errors.push(`${recordId}.${fieldName} has non-finite value: ${String(prop.value)}`);
    }
    if (prop.provenance === 'unavailable') {
      errors.push(
        `${recordId}.${fieldName} has numeric value ${prop.value} without valid source attribution (${prop.provenance}/${prop.verificationStatus}).`
      );
    }
    if (!prop.source || !prop.source.trim()) {
      errors.push(`${recordId}.${fieldName} has numeric value ${prop.value} without a source description.`);
    }
    if (prop.literatureRef && !validPubIds.has(prop.literatureRef.publicationId)) {
      errors.push(
        `${recordId}.${fieldName} references unknown publicationId ${prop.literatureRef.publicationId}.`
      );
    }
  } else {
    if (prop.verificationStatus === 'literature_verified') {
      errors.push(`${recordId}.${fieldName} is null but marked literature_verified.`);
    }
  }
}

/**
 * Programmatically audits the curated Supports and Precursors catalogs against
 * all scientific reference integrity, deduplication, and null-safety invariants (§3–§8).
 */
export function auditMaterialsDatabaseIntegrity(
  supports: Support[] = CURATED_SUPPORTS_CATALOG,
  precursors: Precursor[] = CURATED_PRECURSORS_CATALOG
): MaterialsDatabaseIntegrityReport {
  const errors: string[] = [];
  const validPubIds = new Set(
    createInitialCuratedLiteratureDatabase().publications.map((pub) => pub.id)
  );

  const supportIds = new Set<string>();
  const supportSigs = new Set<string>();
  const supportCountsByFamily: Record<SupportMaterialFamily, number> = {
    'Silica-Based': 0,
    'Alumina-Based': 0,
    'Carbon-Based': 0,
    'Metal Oxide': 0,
    'Porous & Composite': 0,
    'Battery-Derived': 0,
  };

  let literatureVerifiedSupportsCount = 0;
  let internalCheckSupportsCount = 0;
  let unverifiedSupportsCount = 0;
  let syntheticFixtureSupportsCount = 0;
  let batteryDerivedAllNullVerified = true;

  for (const s of supports) {
    if (supportIds.has(s.id)) {
      errors.push(`Duplicate support ID: ${s.id}`);
    }
    supportIds.add(s.id);

    const sig = buildSupportIdentitySignature(s);
    if (supportSigs.has(sig)) {
      errors.push(`Duplicate support identity signature for ${s.id}: ${sig}`);
    }
    supportSigs.add(sig);

    if (!s.materialFamily || !(s.materialFamily in supportCountsByFamily)) {
      errors.push(`Support ${s.id} is missing a valid materialFamily.`);
    } else {
      supportCountsByFamily[s.materialFamily]++;
    }

    if (s.verificationStatus === 'literature_verified') literatureVerifiedSupportsCount++;
    else if (s.verificationStatus === 'internal_check') internalCheckSupportsCount++;
    else if (s.verificationStatus === 'synthetic_fixture') syntheticFixtureSupportsCount++;
    else unverifiedSupportsCount++;

    validateReferencePropertyField(s.id, 'betSurfaceArea', s.betSurfaceArea, validPubIds, errors);
    validateReferencePropertyField(s.id, 'pzc', s.pzc, validPubIds, errors);
    validateReferencePropertyField(s.id, 'poreVolume', s.poreVolume, validPubIds, errors);
    validateReferencePropertyField(s.id, 'poreDiameter', s.poreDiameter, validPubIds, errors);

    if (s.materialFamily === 'Battery-Derived') {
      if (
        s.betSurfaceArea.value !== null ||
        s.pzc.value !== null ||
        s.poreVolume.value !== null ||
        (s.poreDiameter && s.poreDiameter.value !== null)
      ) {
        batteryDerivedAllNullVerified = false;
        errors.push(
          `Battery-derived support ${s.id} contains fabricated non-null characterization properties.`
        );
      }
    }

    for (const litId of s.linkedLiteratureIds ?? []) {
      if (!validPubIds.has(litId)) {
        errors.push(`Support ${s.id} links to unknown publication ID ${litId}.`);
      }
    }
  }

  const precursorIds = new Set<string>();
  const precursorSigs = new Set<string>();
  const precursorCountsByFamily: Record<PrecursorMetalFamily, number> = {
    'Platinum Group Metals': 0,
    'Other Noble Metals': 0,
    'Transition Metals': 0,
    'Other Catalyst Metals': 0,
  };
  const distinctMetalsSet = new Set<string>();

  for (const p of precursors) {
    if (precursorIds.has(p.id)) {
      errors.push(`Duplicate precursor ID: ${p.id}`);
    }
    precursorIds.add(p.id);

    const sig = buildPrecursorIdentitySignature(p);
    if (precursorSigs.has(sig)) {
      errors.push(`Duplicate precursor identity signature for ${p.id}: ${sig}`);
    }
    precursorSigs.add(sig);

    if (!p.metalFamily || !(p.metalFamily in precursorCountsByFamily)) {
      errors.push(`Precursor ${p.id} is missing a valid metalFamily.`);
    } else {
      precursorCountsByFamily[p.metalFamily]++;
    }

    distinctMetalsSet.add(p.metalIdentity);

    validateReferencePropertyField(p.id, 'molarMass', p.molarMass, validPubIds, errors);
    validateReferencePropertyField(p.id, 'metalWeightFraction', p.metalWeightFraction, validPubIds, errors);
    validateReferencePropertyField(p.id, 'purity', p.purity, validPubIds, errors);

    if (p.formula.includes('·xH2O') && p.id !== 'prec-demo-cpa') {
      if (p.molarMass.value !== null || p.metalWeightFraction.value !== null) {
        errors.push(
          `Variable hydrate precursor ${p.id} (${p.formula}) must keep molarMass and metalWeightFraction null.`
        );
      }
    }

    for (const litId of p.linkedLiteratureIds ?? []) {
      if (!validPubIds.has(litId)) {
        errors.push(`Precursor ${p.id} links to unknown publication ID ${litId}.`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    totalSupports: supports.length,
    totalPrecursors: precursors.length,
    supportCountsByFamily,
    precursorCountsByFamily,
    distinctMetals: Array.from(distinctMetalsSet),
    literatureVerifiedSupportsCount,
    internalCheckSupportsCount,
    unverifiedSupportsCount,
    syntheticFixtureSupportsCount,
    nullSafetyVerified: errors.length === 0,
    batteryDerivedAllNullVerified,
    errors,
  };
}
