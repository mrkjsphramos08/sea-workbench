# Phase 10.4B implementation plan — subject to scientific review

Date: 2026-12-04 (Asia/Manila). Proposed plan 0.1. **Design only. No implementation, activation, schema/version change or scientific approval in Phase 10.4A.** The [specification](SEA_SCIENTIFIC_MODEL_SPECIFICATION_PHASE_10_4.md), [reference cases](SEA_MODEL_VALIDATION_REFERENCE_CASES.md) and [decision sheet](SEA_SCIENTIFIC_MODEL_REVIEW_DECISIONS.md) are the scientific contracts for review.

## 1. Verified starting point and preservation

Repository `D:\sea-workbench`, `main`, parent HEAD `900fba0843762fa615e70d0fca5e684bb752cd4e`. The existing hotfix is uncommitted. All 107 saved input hashes match and reproduce `0ceb41e81c822c1bfda525b5582fef0b220461215aee3169d91882efae72becc`. Current app/engine/schema remain RC.4 / `1.0.0-rc.4-phase10.3.1` / 6.0.0. Full preexisting-file hashes were captured before authoring the four new documents so final preservation can be checked separately from the historical manifest.

The earlier 134/134 regressions, 26/26 independent probes, 15/15 synthetic workflow steps, 62/62 browser checks, typecheck/lint/build are **prior execution evidence for the matching artifact**, not newly executed results in this specification phase. No source difference required repeating independent verification. Existing review evidence and uncommitted work must remain untouched; no commit, push, stash, reset, deployment or original workbook modification is authorized.

Review M-01 and direct M-02 concentration branches alongside M-03 method assumptions. M-03 does not require M-01/M-02 implementations if its actual inputs are independently recorded. M-04 follows compatible actual inputs, including independently supported external results where sufficient context exists. Review approval and later implementation authorization are separate gates; this plan itself is neither.

## 2. Exact existing ownership and reuse

| Quantity / existing source | Proposed use and boundary |
| --- | --- |
| `BatchConfiguration.plannedSupportMassG`, `plannedSolutionVolumeMl`, `plannedSurfaceLoadingM2L` | M-01 planning inputs. Explicit solve direction prevents circular updates. Derived answer is projected beside the recorded value; an ordinary edit can accept a planning value without changing actual records. Do not silently replace an existing plan. |
| `supportSnapshot.supportData.betSurfaceArea` and `supportBatchInstance.measuredBetSurfaceAreaM2G`, lot conditions/history | One validated resolver shared by worksheet and new calculations, preserving lot → captured snapshot precedence. Do not read a newly edited global catalog in place of the snapshot. A present invalid lot value blocks. |
| `SynthesisTrialRecord.supportMassG`, `solutionVolumeMl`, `associatedSampleIds`, stable `id` | Actual trial inputs, not the experiment's plan or canonical Trial 1 scalar mirror. A new explicit boundary makes `solutionVolumeMl` the actual initial liquid volume for the supported balance. Existing historical values without that boundary remain unasserted. |
| `SynthesisMetalComponentRecord.atomicWeightGPerMol`, `elementSymbol`, `precursorSnapshot` | Captured component identity; validate against snapshot elemental identity. Do not silently replace rounded historical atomic masses with the current table. |
| Precursor snapshot `formula`, `hydrationState`, `molarMass`, `purity`, `metalWeightFraction`, `references`, conditions | Candidate reagent inputs, normalized once with explicit units/semantics. Snapshot existence is not assay verification. The existing `metalWeightFraction` may be theoretical composition; do not assume elemental CoA assay. |
| Component `precursorForm`, `stockSolutionConcPpm`, `plannedInitialConcPpm`, `plannedSurfaceDensityUmolM2`, `plannedMetalLoadingWtPct`, `targetRatioWrtM1`, `plannedPrecursorMassG` | Keep recorded planning values. Explicit target kind chooses one scientific route. Existing ppm scalars only supply a value after its subject/units/density interpretation is established. `targetRatioWrtM1` remains planned; no fixed 3-metal design. |
| `SynthesisTrialComponentRecord.initialMeasurementIds/finalMeasurementIds/linkedSurveyMeasurementId` | Authoritative source links. Resolve through the corrected integrated rows and matrix, never a new raw-measurement lookup for mass balance. |
| `recordedDepositionMg`, `recordedSurfaceDensityUmolM2`, `recordedWeightLoadingWtPct`, `recordedCompositionRatio`, `recordedRatioBasisLabel`, provenance/notes | Preserve exact recorded/external values. New derived scalar results have distinct quantity keys/result kinds. External reuse by M-04 requires structured context; do not parse scientific truth from free-text notes. |
| `MeasurementUncertaintyRecord`, `ScientificQuantity`, `ScientificReference`, material references, analytical method IDs | Reuse for source/uncertainty evidence rather than parallel catalogs. Use a fully qualified trial/component parameter path as an existing uncertainty target key, with validation. No full uncertainty budget is invented from replicate SD/SEM. |
| `buildConsolidatedResearchResults`, existing result comparisons/CSV, report projection and snapshots | Extend the same authoritative derived projection, carrying units, basis, model provenance, source references and blocked reasons. No persisted second results table. |

## 3. Minimal proposed scientific input contracts

The existing structures represent the main scalar quantities, but notes and naked `ppm` numbers cannot safely encode several necessary scientific relationships. **Small optional typed input extensions are justified; no new result store, material catalog or top-level workspace is justified.** These names are proposals for implementation review, not existing source fields.

| Owning record / proposed optional extension | Necessary content and reason; initial scope |
| --- | --- |
| `BatchConfiguration.scientificPlanningBasis` | M-01 solve direction, selected support basis (lot or explicit snapshot estimate), dry/conditioning reference, liquid volume convention and specification/method reference. Existing numeric fields are reused; do not duplicate m_s/V/SL. Persisting intent prevents a reload from changing solve direction or converting a catalog estimate to a measured lot claim. |
| `SynthesisMetalComponentRecord.precursorQuantityBasis` | Tagged target kind/subject and loading denominator; exact ν and formula/snapshot reference when needed; **tagged alternative** identity purity versus direct elemental assay, including original value/unit, interpretation, reagent lot/CoA reference and uncertainty; stock subject/unit/source/lot and density convention. Reuse existing concentration scalar when representable; an optional `ScientificQuantity` is needed for a stock/target unit not expressible by the ppm field. Never store both as independently authoritative values. Loading η is only present for an explicitly reviewed branch, with method applicability/source. |
| `SynthesisTrialRecord.metalBalanceBasis` | Initial-volume convention tied to existing `solutionVolumeMl`; selected `equal_volume_no_net_transfers` or `explicit_inventory` mode; optional **distinct finalLiquidVolumeMl** where needed; source/method IDs establishing boundary, sample/state and permitted uptake interpretation. Equal-volume mode records a reviewed assumption, not a second copy of V. Unknown is default. Generic sampling/loss ledger is a future branch: do not add its full schema in the first slice if unsupported. |
| `SynthesisTrialComponentRecord.recordedResultContexts` | Only for automatically consuming external values: per-existing-quantity subject, unit/representation, denominator/ratio orientation and reference ID, sample/parent and specimen state, origin (measured/researcher/external), external source and uncertainty reference. Current one provenance enum for the row cannot establish distinct lineages for mass, density and ratio. The values remain in their existing `recorded*` fields. Absence preserves display but blocks automated reuse; do not backfill facts from labels. This extension can be deferred if the first slice supports only application-derived M-04 inputs. |
| Trial `compositionReportingBasis` (or part of `metalBalanceBasis`) | Stable reference component ID, actual quantity selection per component (derived or a particular eligible recorded value), ratio basis and declared component set for fractions. Current M1 order/`recordedRatioBasisLabel` cannot guarantee reference identity after reordering or give independent per-component sources. Selection is input metadata, not a copied result. |

Existing source references may point to captured material properties, stored uncertainty records or documented method records; do not create a model-governance platform. Scientific method acceptance is recorded in the approved specification/method reference, with applicability checked against the input context. A serialized `validated=true`, `approved=true` or review-status enum must never bypass analytical eligibility. Legacy experiments receive **no assumptions by default**. Missing metadata means unavailable for the affected new route, while existing measurements and recorded results continue to render.

Keep old input tokens/units when normalizing so a reviewer can reconstruct the conversion. Resolve duplicate/conflicting scalar versus typed values as an explicit conflict, not a hidden preference. Do not normalize `%` twice. If optional new contracts are persisted, a versioned additive workspace/experiment schema revision is necessary (candidate **6.1.0**, final compatibility choice checked against the real import parser). This is a justified scientific metadata change; none is applied now. A transient-only calculator could avoid persistence but would lose assumptions and reproducibility on reload, so it is not the recommended full workflow. Adding just new pure functions/projection types requires no schema change.

M-01 needs no new numerical scalar. Initial direct M-02 needs ν, assay and stock/target semantics. Initial M-03 equal-volume mode needs explicit physical boundary/interpretation; the general balance additionally needs separate final volume and measured transfers. M-04 derived-only needs a stable reference/source selection; external reuse needs per-result context. Do not implement optional advanced metadata before its branch is authorized.

## 4. Pure functions and projection contracts

Retain `seaMath.ts` as the central calculation entry/export point. A small module, proposed `src/domain/calculations/synthesisModels.ts`, can contain the reviewed pure functions; it is part of the existing calculation layer, not a second engine:

| Proposed pure function | Validated input / output contract |
| --- | --- |
| `calculateSupportSizing` | Tagged solve direction and explicit independent canonical quantities, support/volume basis; returns A_s and solved SL, mass or volume. No store mutation or implicit coupled solve. |
| `calculatePrecursorRequirement` | One target kind, canonical final volume, explicit reagent/stock branch with only its necessary constants, independent composition and identity evidence. Returns target metal amount and salt mass **or** aliquot; a separate group feasibility check validates the sum of all stock aliquots. Loading-to-feed is not enabled without η approval. |
| `calculateApparentMetalRemoval` | Validated stage-pair projection plus actual declared liquid boundary; returns signed apparent mass. For future unequal volumes it uses both concentrations and volumes but still requires the existing pair eligibility. No raw reading reassociation inside the function. |
| `deriveRetainedMetalProperties` | Apparent residual plus eligible method interpretation, M_i/support/BET as required, complete compatible mass set for total basis. Returns a result per quantity; absence of BET blocks Γ only, not valid mass. Negative residual preserves diagnostics and blocks physical retained outputs. |
| `calculateActualComposition` | Dynamic map of selected eligible amounts/masses and their composite identities, explicit reference and component set; returns molar/mass ratios and optionally metal-only fractions with ordered reference IDs. No positional M1 assumption. |

Normalize/resolve inputs in the existing synthesis domain adapter **before** invoking the pure kernels. Canonical quantities carry explicit names and units as in the specification; do not pass an ambiguous `number[]` labelled loading or ratio. Reject contradictory independent inputs or an unsupported balance mode. The adapter obtains scientific eligibility from the current owning projection, not from imported claims. Re-evaluate after any source metadata, link, material, method or quantity edit. Prevent duplicate counting of one element's analytical inventory through multiple precursor/component rows. Initial scope assumes the assigned support lot is shared by its trials; a known lot deviation cannot silently inherit the experiment BET. Unquantified support-containing slurry withdrawals also block final retained-property interpretation.

Reuse `CalculationResult<number | null>` per scalar (`calculationTypes.ts`): calculationId/version, unit, status, inputRefs/excludedInputRefs, provenance, assumptions, validationMessages/warnings and synthetic flag. Return null on missing/invalid inputs. Use existing `missing_inputs`, `invalid_inputs`, `incompatible_units`, `unsupported_model`, `pending_scientific_review` and available/valid statuses as appropriate; add a narrow typed **reason code** plus quantity basis/sample/reference metadata to the projection, rather than manufacturing a number. Analytical failure reasons remain inspectable and are not collapsed to “missing.” A qualified apparent residual can be available while retained-property results are blocked. No global success flag hides per-output dependencies.

A proposed result envelope should carry:

    modelId + specificationRevision + equationId + calculationEngineVersion
    experimentUuid + trialId + componentId + sampleContextId + specimenState
    quantityKey + unit + quantityBasis + percentRepresentation
    inputRefs (all contributing records/property paths and captured material IDs)
    assumptions/methodReference + excludedInputRefs + blockedReasonCode
    numeratorComponentId/denominatorComponentId or declared component set
    result scalar + uncertainty (or explicit unavailable reason)

This is **runtime projection metadata**, not a persisted authoritative results collection. Existing snapshots capture the owning experiment and input metadata. Frozen/exported reports may carry the computed envelope for audit as part of their existing immutable artifact. Do not assign an engine string alone as proof of approval. Preserve `synthetic_demo` if any input is synthetic; never mark it as measured experimental.

## 5. Files and dependency order for a later authorized change

| Order / exact source integration point | Proposed work |
| --- | --- |
| 1. `src/domain/models/types.ts`; `src/services/persistence/migration.ts`; `src/services/import-export/backup.ts`; `src/domain/validation/validators.ts` | Add only required optional input/projection contracts; validate units/bases/IDs and additive-version compatibility; preserve nulls and absence. No fabricated defaults or migration of frozen snapshots. Existing imported live data must pass current guards. |
| 2. `src/domain/calculations/units.ts`, `numericValidation.ts`, `calculationTypes.ts`; proposed `synthesisModels.ts`; `seaMath.ts` | Reuse finite-number handling and existing conversions; add **scoped** elemental/precursor adapters rather than globally redefining ppm. Guard density even when source/target unit strings match. Add pure reviewed branches and re-export them; replace only the corresponding approved pending fields in `evaluateBatchSynthesisBoundary`. Keep M-05–M-07, electrostatic regime and monolayer boundary disabled. |
| 3. `src/domain/synthesis/synthesisWorksheetEngine.ts` | Preserve `ensureNormalizedSynthesisRecords`, canonical Trial 1 legacy mirroring and component/trial lifecycle. Extend `TrialComponentResultMatrixRow` downstream of `buildIntegratedTrialMeasurementRows`, `summarizeStageMeasurements`, `buildTrialComponentResultMatrix`; retain stage eligibility, inspect qualifiers and add actual-balance eligibility. Extend `buildConsolidatedResearchResults` and quantity metadata for distinct derived model rows and contexts. Do not fill recorded fields. |
| 4. `src/domain/synthesis/synthesisCalculationContext.ts`; `src/domain/calculations/workflowEngine.ts` | Explicit capability/version policy for future model results in frozen contexts; preserve existing pre-hotfix compatibility and prevent imported live engine strings from selecting legacy behavior. See §7. |
| 5. `src/store/useWorkbenchStore.ts`; `src/features/batch-synthesis/BatchSynthesisWorkspace.tsx`; existing `src/domain/spreadsheet/tableAdapters.ts`/`spreadsheetEngine.ts` as needed | Optional input metadata edits through current undo/redo/save flow; compact Plan/Results extensions using existing keyboard table machinery. Keep material search/catalog unchanged. No new primary view. |
| 6. `src/features/analytics/ConsolidatedResearchResultsPanel.tsx`; `src/features/reports/LabReportWorkspace.tsx`; `src/services/import-export/researchPackage.ts`; existing comparison/CSV builders in `synthesisWorksheetEngine.ts` | Distinct derived physical-result kind/quantity keys, context and blocked reasons across views/exports, explicit ratio orientation and loading basis. Expand comparison compatibility beyond unit string to quantity subject/basis/sample/state. No averaging unlike wt% or molar/mass ratios. |
| 7. `src/tests/workbench.test.ts`, `src/tests/scientificIntegrity.test.ts`; proposed `src/tests/synthesisModels.test.ts` | Preserve the current 134-test scientific expectations. Add independently frozen model/adapter/provenance cases; do not derive expected answers from the kernels. Run relevant suite, typecheck, lint and build on the exact artifact after implementation. |

If implementation discovers that import, report or spreadsheet helpers have different responsibilities than expected, narrow the changes at the owning source rather than introducing a parallel abstraction. No unrelated dependency upgrade or UI redesign belongs in this phase.

## 6. Compact worksheet interaction

Use the existing nested tabs **Planning → Plan** and **Planning → Results**, with trial execution quantities remaining in the existing Trials row. The following is a proposed row layout, not an application screenshot:

| Plan shared basis row | Component preparation row | Results per trial/component row |
| --- | --- | --- |
| Solve [SL / support / volume]; BET 300 m²/g [lot]; support [6] g; liquid [900] mL → SL 2000 m²/L | Cu; target [63.546] mg metal/L; final [1000] mL; solid identity/assay → required salt 0.24160 g; recorded plan [editable] | Initial/final linked means → apparent removed 54 mg; inferred uptake 54 mg [method basis]; Γ 0.6 µmol/m²; support basis 0.9%; metal-plus-support 0.891972…%; recorded/external [editable adjacent column] |

Choose the solve/target/basis inline; automatically update only the derived cells when eligible. Numeric inputs remain immediately visible with units and existing Enter/Tab/arrows, multi-cell paste, validation and undo/redo behavior. Clear a required input to show an em dash plus a short reason such as “Actual volume boundary missing,” “Stock basis unknown,” “Final source analyte changed,” or “Reference Cu has zero amount.” Keep source/analytical navigation at the result. Expand a row's details for equations, contributing IDs, exclusions and assumptions; do not repeat a paragraph under every number.

Distinguish recorded and calculated using column labels, not a wall of badges. Do not silently choose derived over external for a report or ratio: an explicit source/basis choice persists as input metadata. A compact discrepancy indicator can compare a recorded plan/result and derived counterpart without overwriting either. Changing preferred reference changes the explicit ratio label and value; reordering rows does not. A selection of only support-basis loading is allowed when total-basis information is incomplete. No Calculators workspace, large model cards, approval modal or model-governance screen.

## 7. Provenance, persistence and historical reports

Future activation requires a **new calculation-engine revision** identifying the accepted model specification and branches; the app release label is decided only after release checks. Keep this phase's versions untouched. For persisted metadata changes, validate the candidate additive schema/experiment version with old/new JSON import/export and reject unsupported imports clearly; never silently strip the new scientific input basis.

Current `synthesisCalculationContext.ts` recognizes plain pre-hotfix RC.1–RC.4 revisions for its old synthesis policy. That test alone is insufficient for future models: **Phase 10.3.1 snapshots also predate M-01–M-04**, even though they use corrected statistics. Add an explicit captured-version/model capability check so every pre-activation frozen report retains its old content, including the hotfix revision. Unknown captured revisions must not gain new model results by assuming current behavior. Keep the runtime-only resolved-snapshot context; serialized live JSON cannot request a historical calculation policy. Do not retroactively reinterpret stored wt%, ratios or missing assumptions.

New-version snapshots capture input context and model revision; future live edits rederive live values while frozen articles, payloads, provenance and research-package manifests remain unchanged. Existing reports with unsupported/missing contexts remain historically readable; any advisory sits outside the frozen article as already established. Regression tests must include an original RC.4 snapshot, a hotfix snapshot, a new-model snapshot and imported live old-version data. No regenerated historical report is silently substituted.

Analytics, CSV and live Reports consume the same result rows. Add explicit quantity/basis/orientation/source-kind and model provenance, all contributing source references (the current single navigation anchor is not full lineage), actual volume/support/area basis and block reason. Recorded results retain their own keys. Comparisons require matching physical quantity and denominator/orientation; mg/L metal cannot be mixed with mg/L precursor, nor support-basis % with catalyst mass fraction. Keep binary64 numeric tokens, qualified tokens, nulls and formula-injection protection. SD/SEM columns remain source summaries, not invented uncertainty for derived physical properties.

## 8. Acceptance gates and recommended bounded scope

Before implementation: qualified reviewers check the four documents, independently verify expected numbers, resolve the applicable D1–D9 method choices, and document a branch-specific accepted specification and validity domain. Do not infer consent from elapsed time, a software test pass or a scientist's unrelated review status. The user can then authorize implementation of that concrete accepted scope.

Recommended initial scope after those gates:

1. M-01 three directions with explicit support/volume basis and partial-output behavior.
2. M-02 direct elemental/precursor concentration or amount → solid mass or stock aliquot; identity/assay/stock semantics and multi-stock feasibility. Loading-to-feed remains disabled until a supported retention interpretation is approved.
3. M-03 explicit equal-volume/no-net-transfer balance for approved methods, signed apparent residual first; inferred retained outputs only within the accepted method domain. Block differing/unknown volumes, unaccounted sampling/losses, censoring and unsupported uptake attribution. General inventory ledgers are a separately authorized increment after method data exist.
4. M-04 explicit component/reference molar and mass ratios from eligible actual quantities; complete-set fractions where supported. Initially prefer derived actual quantities; enable external reuse only with the necessary per-result context.

Implementation acceptance requires all applicable independent reference rows/variants and integrity cases to pass, no changed existing scientific expectations except a separately reviewed specification change, and typecheck, lint and production build passing. Exercise worksheet Plan/Results, links, edits, keyboard/paste/undo, >3 components and >3 trials; verify the same derived/blocked values in Analytics/Reports/CSV, JSON reload and frozen history. Repeat independent hotfix probes only where implementation touches their paths or unresolved regression evidence warrants it; do not substitute new same-kernel tests for the original independent assertions. Record the exact tested path/hash manifest, commands, versions and outputs; do not claim any of these future checks already passed.

Then execute the historical/method study and researcher comparative protocol for the declared release claim. A direct-concentration first slice may be accepted within its bounded domain, but it does not close full Excel replacement while essential retained-loading or actual-result branches remain unsupported. No historical case, approval or acceptance result is generated by this plan.

## 9. Phase 10.4A completion and remaining blockers

Exactly four repository deliverables are added: this plan, `SEA_SCIENTIFIC_MODEL_SPECIFICATION_PHASE_10_4.md`, `SEA_MODEL_VALIDATION_REFERENCE_CASES.md`, and `SEA_SCIENTIFIC_MODEL_REVIEW_DECISIONS.md`. Existing application implementation and evidence documents are not edited. Workspace-only evidence contains the matched baseline hashes, recovered Excel observations and final preservation/document checks.

Phase 10.4A document verification: all **113 preexisting repository files** retain their initial SHA-256 values, including the untracked hotfix and review evidence; the 107-file hotfix fingerprint matches. The only repository additions are these four documents. The reference inventory contains 68 unique IDs (10/19/23/16 by model); relative companion links resolve. A document-only arithmetic audit checked 30 explicit rational identities and recorded high-precision decimal expansions. These checks do not execute the disabled models, validate a laboratory method or stand in for an independent scientific review. Evidence is in the workspace `outputs\phase10-4\completion-checks.json` and `reference-arithmetic-check.json`; no application tests/build/browser exercise was rerun for this documentation-only change.

Remaining blockers are qualified acceptance of the method-specific choices; actual reagent/stock/volume/sample evidence where the current records are insufficient; independent review of the proposed numerical oracle; real historical validation/blank/recovery evidence; and observed researcher acceptance for any replacement claim. No universal arithmetic definition is waiting on a laboratory preference. No scientific source gap blocks definition of M-01 or M-04; M-02 loading-to-feed and M-03 deposition attribution lack the necessary **method evidence** for general use.

| Model | Individual readiness decision |
| --- | --- |
| M-01 | **SPECIFICATION READY FOR REVIEW** |
| M-02 | **PARTIALLY SPECIFIED — DECISIONS REQUIRED** |
| M-03 | **PARTIALLY SPECIFIED — DECISIONS REQUIRED** |
| M-04 | **SPECIFICATION READY FOR REVIEW** |

These labels describe reviewability, not approval or implementation readiness. Nothing in this phase activates M-01–M-04, implements M-05–M-07, changes a real research record, or certifies full Excel parity.
