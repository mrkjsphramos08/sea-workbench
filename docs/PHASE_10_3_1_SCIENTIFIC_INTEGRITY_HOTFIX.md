# SEA Workbench — Phase 10.3.1 Scientific Integrity Hotfix

Verification date: 2026-12-04 (Asia/Manila).

**CONDITIONAL GO — demonstrated software blockers resolved; scientific model review and researcher acceptance remain.** This is a local, uncommitted hotfix on RC.4, not an RC.5 release or full Excel replacement approval.

## Starting state and exact tested artifact

Repository: `D:\sea-workbench`. Branch `main`, tracking `origin/main`; parent HEAD `900fba0843762fa615e70d0fca5e684bb752cd4e`. The authorized earlier fast-forward pull had already supplied the independently reviewed Phase 10.3 baseline. At the start of this hotfix, tracked source was clean and four untracked review files were present: `INDEPENDENT_VERIFICATION_PHASE_10_3.md`, `DEFERRED_MODEL_REVIEW_PLAN.md`, `RC5_READINESS_GATE.md`, and `REPOSITORY_SYNCHRONIZATION_EVIDENCE.txt` under `docs/`. They were preserved. No additional pull, commit, push, deployment or model activation was performed during this hotfix.

Implementation and execution used an isolated source copy under the chat workspace's `work/phase10-3`, then the verified files were applied to the original repository with baseline/hash preconditions. `verification/repository-application.json` records the applied paths and matching hashes. The original independent report, deferred review plan and synchronization evidence remain byte-identical. The original readiness gate remains an exact prefix of its appended version.

The tested input fingerprint is **`0ceb41e81c822c1bfda525b5582fef0b220461215aee3169d91882efae72becc`**. `verification/tested-input-manifest.json` lists every covered path and SHA-256, the parent commit and the fingerprint algorithm. It covers all 107 listed inputs: the baseline tracked inputs plus the two new code/test files; generated tracked `tsconfig.tsbuildinfo` is excluded and is not applied to the original repo. The two review deliverable documents are identified separately in the complete evidence manifest to avoid a self-referential hash. The evidence source tree and patch reproduce the uncommitted implementation; the parent commit alone does not identify the hotfix.

## Root causes and implemented corrections

| Finding | Root cause at the reviewed baseline | Implemented correction |
| --- | --- | --- |
| F-01 / P0 / D01–D02 | Explicit IDs bypassed current source context validation; target analyte/stage could conceal contradictory metadata | Resolve within the owning experiment and validate session ownership, optional measurement session/analyte references, current source analyte/stage, trial sample restriction, existence and duplicate instrument IDs. Preserve actual source metadata, original IDs and invalid associations for inspection. Re-evaluate on each projection after metadata edits. Missing source placeholders preserve reasons without creating measurements or zero values. |
| F-02 / P0 / D03,D05 | Individually ready stages were subtracted without an established common sample; missing automatic anchors could fall back to unrelated samples | Pair only a recorded common `linkedSurveySampleId` parent context or the same literal sample ID. Distinct aliquot IDs are usable with an explicit common parent. No label/stem guessing for live calculations. Anchor misses fail closed with an explicit reason. |
| F-03 / P0 / D06 | One linked observation suppressed identity checks for unlinked observations in the same group | Validate every candidate independently for sample/context/method/basis/unit and source identity. Contradictory included rows block aggregation; existing user exclusions and nonnumeric qualifiers remain explicit. Preserve observed and numerical counts separately; unresolved placeholders are not counted as observations. |
| F-04 / P1 / D04 | No cross-stage method-comparability guard | Require matching identified methods for an unqualified difference. Method identity includes the technique, named custom technique when applicable, and an existing method reference when provided. Missing/unspecified methods block. Different methods/references block by default because no reviewed comparability mechanism exists; valid individual stage means remain visible. No bypass checkbox or approval platform was added. |
| F-05 / P1 / D07 | Six-decimal dilution/ΔC and four-decimal pH rounding occurred inside domain projections | Retain available IEEE-754 binary64 precision in dilution, summaries, differences, pH, totals, comparison inputs and numeric CSV tokens. Presentation uses scientific notation when fixed decimals would turn nonzero into apparent zero. Raw stored measurements and recorded results are untouched. Historical frozen projections retain their old policy. |

The authoritative path remains store → normalized records → integrated measurement rows → stage summaries → trial/component matrix → consolidated results → existing UI, comparison, figures, CSV and reports. No second result database or parallel engine was introduced. Narrow status/reason fields express invalid associations and cross-stage derivation limits.

## Scientific validity and downstream behavior

- Explicit links never override authoritative analyte, stage, ownership or trial sample restrictions. IDs absent from the experiment remain unresolved; they are not looked up in another experiment. Ambiguous duplicate instrument IDs block. Survey rows resolve within the owning experiment's datasets and use the dataset precursor's metal identity; an absent/contradictory identity blocks.
- An explicit parent link establishes that observation's context only. It cannot supply another observation's identity. The current model cannot establish every possible laboratory parent/aliquot relationship; researchers must use the existing recorded relationships or leave the derivation blocked. Scientific identity is not proven by similar labels.
- Stage summaries retain valid means/SD/SEM when only the cross-stage pairing is incompatible. No uncertainty for ΔC is invented. Supported concentration conversions and basis disclosures remain in force. Qualified/excluded readings retain their existing omission semantics; zero remains a valid numerical observation.
- A blocked result has a null numeric value and a specific reason in Planning, results matrices, Analytics, CSV and live reports. It supplies no numeric comparison/figure point. CSV category labels distinguish blocked/unavailable derivations from verified summaries; recorded external results remain separate and unchanged.
- Display decimals do not establish analytical significant figures. Binary64 arithmetic is not arbitrary decimal precision; for example, `9.46 × 10` can serialize as `94.60000000000001`. Very small signed results remain nonzero, genuine zero displays `0.00`, and missing values display an em dash. CSV preserves the available numeric token and existing injection protection.

## Independent verification — every original case

Baseline: **19/26 passing**. Hotfix: **26/26 passing**, zero remaining independent failures. The seven original D-case expectations were retained.

| Case | Independent purpose | Before | After |
| --- | --- | --- | --- |
| N01 | hand reference [0,2,4]: mean2, sample SD2, SEM2/sqrt3 | PASS | PASS |
| N02 | single observation retains zero; SD and SEM unavailable | PASS | PASS |
| N03 | null/nonfinite observations excluded rather than zeroed | PASS | PASS |
| G01 | coherent single-method sample gives Delta C60 | PASS | PASS |
| G02 | same-stage distinct linked samples blocked | PASS | PASS |
| G03 | same-stage mixed methods blocked | PASS | PASS |
| G04 | dilution [2*10,22] yields mean21 SDsqrt2 SEM1 | PASS | PASS |
| G05 | unspecified DF10 blocked | PASS | PASS |
| G06 | qualified LOD/LOQ/excluded/invalid observations do not become zero | PASS | PASS |
| G07 | compatible ppm/ppb conversions preserve replicate statistics | PASS | PASS |
| G08 | incompatible concentration/uptake units blocked | PASS | PASS |
| G09 | measurement ID from another experiment cannot resolve locally | PASS | PASS |
| C01 | zero-value ppb SD/SEM convert independently of the value | PASS | PASS |
| C02 | selected summary means remain unweighted and explicitly labeled | PASS | PASS |
| D01 | wrong analyte explicit association must not yield a component result | FAIL | PASS |
| D02 | editing associated measurement stage must invalidate old stage link | FAIL | PASS |
| D03 | cross-stage different samples must block Delta C | FAIL | PASS |
| D04 | cross-stage different methods must block or explicitly qualify Delta C | FAIL | PASS |
| D05 | auto-discovery must not substitute another sample when anchored final absent | FAIL | PASS |
| D06 | partially linked same-stage samples must not bypass coherence guard | FAIL | PASS |
| D07 | dilution does not round nonzero sub-micro concentration to zero | FAIL | PASS |
| T01 | trial rename/archive/reorder/delete retains stable identity and no inherited recorded results | PASS | PASS |
| T02 | planned ratios never initialize recorded ratios | PASS | PASS |
| P01 | JSON restore preserves fixture IDs, values, qualifiers, basis and material snapshot | PASS | PASS |
| P02 | ZIP every entry decodes with CRC validation and declared byte length | PASS | PASS |
| P03 | full-precision recorded result CSV preserves negative numbers, qualifiers, IDs and protects injected text | PASS | PASS |

D01/D02 previously yielded the false verified 60 ppm result; they now invalidate the incompatible source association. D03/D05 no longer substitute or pair unrelated samples. D06 no longer presents the 40/80 blend as a ready mean of 60. D04 preserves the 100/40 stage means while leaving the cross-method difference unavailable. D07 retains `1e-7` from `1e-8 × 10` within the original independent tolerance.

### Fixture corrections and expectation conflicts, explicitly disclosed

The recovered original independent helper changed the cloned experiment UUID to `independent-fixture` but left its analytical session's `experimentUuid` pointing at the original demo experiment. The new required ownership guard correctly rejected these malformed positive fixtures. The first unadapted hotfix run passed 17/26; it is retained as `original-probes-first.log/.json`. The corrected probe fixture sets only `sess.experimentUuid = exp.uuid`; imports/output locations were adapted for isolation. **All 26 scientific assertions, D-case identities, expected values and tolerances are unchanged.** `fixture-adaptations.json` records source hashes and this distinction. The original probe source is included beside the corrected runnable copy.

All **116 baseline test declarations remain**. Four baseline cases required transparent compatibility updates; these are not hidden as an unchanged test file:

1. Test 97's assertions of the *current* calculation revision now reference the new `CALC_ENGINE_VERSION`; historical provenance expectations remain historical.
2. Test 107's differently named initial/final physical aliquots lacked recorded common parents. Explicit `T1-PT-PARENT` / `T2-PD-PARENT` links were added to the existing nine Pt/Pd observations. Observation IDs, measurements, units, qualifiers and all original statistical expectations remain unchanged. The application does not infer these relationships from names.
3. Test 112 expected exact decimal `94.6` after the old six-decimal rounding. It retains the same independent hand value with absolute tolerance `1e-12` for the unrounded binary64 multiplication. The old exact-rounding expectation conflicts with F-05.
4. Test 116 expected a rounded `-0.54` and its shortened CSV token. It now checks the exact available `10.26 - 10.8` value, also against `-0.54` within `1e-12`, and the full available CSV token. Its stored-value precision, metadata and formula-injection checks remain intact. The old rounded token expectation conflicts with F-05.

The initial unmodified baseline-suite run against the hotfix passed 112/116; the four conflicts above are preserved in `existing-tests-first.log`. No test was removed or relaxed to accept an invalid scientific association.

## Permanent regression suite

**134/134 pass = 116 retained baseline cases + 18 new focused tests** in `src/tests/scientificIntegrity.test.ts`. The first seven permanently encode D01–D07. The remainder cover missing/foreign/duplicate sources, ownership and analyte references, trial sample restrictions, genuine parent/aliquot pairing without label heuristics, missing/custom/differing-reference methods, valid replicate SD/SEM with qualifiers/exclusions, blocked downstream CSV/comparison behavior, incompatible JSON-restored associations, old/new frozen provenance, actual store metadata edits and recovery, tiny pH/totals/display distinctions, and explicit survey sources without fallback.

## Executed checks and environment

| Check | Actual outcome | Evidence |
| --- | --- | --- |
| Frozen dependency install | PASS | `frozen-install.log`; Bun 1.4.5 |
| `npm run test` | PASS: 134 tests, no failures/skips/cancellations | `tests.log` |
| `npm run typecheck` | PASS, exit 0 | `typescript.log` |
| `npm run lint` | PASS, exit 0, separately executed | `eslint.log` |
| `npm run build` | PASS, exit 0, static routes generated | `production-build.log` |
| Independent probes | PASS: 26/26 | `independent-probes.log/.json` |
| Original synthetic journey | PASS: 15/15 | `synthetic-journey.log/.json` |
| Final isolated browser checks | PASS: 62 recorded checks at the two required sizes | `browser-results.json` and raw final logs |
| Downloaded UI CSVs | PASS: blocked null/category, tiny full-precision token, hotfix provenance | `browser-csv-checks.json` and `browser/*-ui-export.csv` |

Recorded versions: Node 24.19.0, npm 11.17.0, Bun 1.4.5, tsx 4.23.15, TypeScript 5.9.3, ESLint 9.39.1, Next 15.5.29 from the existing lock. `tsx` is pinned; `test`/`typecheck` scripts and `packageManager` are recorded. Only the runner and its required platform packages were added to `bun.lock`; no existing lockfile lines/packages were upgraded. The production build skips lint internally, so the separate ESLint result is essential.

The localhost production server emitted Next's existing `output: standalone` / `next start` advisory but served the verified artifact. This is a browser-verification harness, not a deployment validation. A favicon 404 was observed on the first browser build; no application exception was recorded. Both final build completion and final browser results are retained.

## Original synthetic research journey

The original script and four-trial, two-metal, **32-reading** fixture were rerun without identity changes. Each stage has two analytical replicates; hand expectations for means, sample SD and SEM remain intact. It exercises real store/domain APIs, not researcher usability.

| Step | Action | Result |
| --- | --- | --- |
| 1 | Create experiment | PASS |
| 2 | Assign material references | PASS |
| 3 | Add second metal | PASS |
| 4 | Prepare planning records | PASS |
| 5 | Create four independent trials | PASS |
| 6 | Record survey measurements | PASS |
| 7 | Create analytical measurements | PASS |
| 8 | Associate measurements by stable IDs | PASS |
| 9 | Inspect derived summaries | PASS |
| 10 | Enter externally supplied results | PASS |
| 11 | Inspect consolidated results | PASS |
| 12 | Compare compatible results | PASS |
| 13 | Generate supported figure | PASS |
| 14 | Finalize report and edit live source | PASS |
| 15 | Export and restore workspace | PASS |

The generated CSV, SVG, research ZIP, JSON workspace and step log are included. Trial/component isolation, recorded external values, supported comparisons/figures, snapshot finalization, changed live versus unchanged frozen projections and JSON relationship restoration pass. ZIP remains a research package, not full workspace restoration.

## Actual browser coverage and limits

An isolated Chromium profile at `http://127.0.0.1:3104` used only generated synthetic data. The workspace was imported through **Load Backup File → structural validation → explicit replacement confirmation → Replace Workspace**, rather than injected into storage. It contains nine integrity cases, an association-edit fixture and the original pre-hotfix frozen-report fixture. The final production build reopened that persisted workspace.

At **1366×768** and **1440×900**, recorded checks cover:

- Nine cases in Planning (18): coherent valid, wrong analyte, stale actual stage, unrelated stages, cross-method, tiny nonzero, genuine zero, missing auto-anchor and mixed linked/unlinked samples.
- The same nine cases in consolidated Analytics and live Reports (36): matching blocked states, preserved individual method-stage means, new revision provenance and compact scientific notation. Real UI CSV downloads confirm null blocked values and `1e-7` serialization.
- Valid association uncheck/check edits, visible disabled Cu under Show All, and existing stale links remaining checked and removable (4).
- Original RC.4 frozen article and serialized snapshot/report records unchanged through an actual live pH edit and reload, at each size (2).
- Accurate unresolved-source counts and one-click navigation to the actual Cu analytical source, at each size (2).

Screenshots were inspected for the source/association, blocked-method report and tiny-value layouts. Recorded page horizontal overflow is zero for the 54 main-view checks; tables retain their intended local scrolling. This is scripted desktop browser verification, **not researcher acceptance testing**, print pagination approval, a complete timed manual 15-step browser study, every browser/device, every historical archive or a laboratory validation.

One earlier historical check reloaded while the existing debounced autosave was pending and reopened the previously saved active experiment. That harness failure is retained in `browser-association-history-before-save-wait.log` and its diagnostic snapshot. The final run waits until the requested live edit and active experiment are actually persisted, then verifies unchanged frozen content through reload. Immediate reload/crash before Saved is not certified by this work; the existing autosave mechanism was not redesigned.

## Persistence, finalized reports and provenance

Workspace and experiment schema remain **6.0.0**. Application/package version remains **1.0.0-rc.4**. Current calculation revision is **`1.0.0-rc.4-phase10.3.1`**. New snapshot headers, live result CSVs, report provenance and research package manifests distinguish corrected calculations. Existing stored experiment/snapshot engine identifiers are not overwritten.

A runtime-only WeakMap marks a resolved frozen snapshot's captured revision. Known pre-hotfix RC.1–RC.4 snapshots retain the former synthesis projection policy inside the same projection pipeline; RC.4 report formatting remains historical. Imported live JSON cannot request the legacy policy through a serialized flag or old engine string. New-revision frozen reports use the corrected rules. Old snapshot payloads/report records remain unchanged, and historical ZIP manifests retain the captured engine. This is targeted version compatibility, not another calculation engine or a claim that all unknown historical revisions have been audited.

Users can identify potentially affected archives by their captured RC.4 engine and the compact notice outside the frozen report article: original projection preserved; hotfix does not certify the historical result. Inspect the live source, correct metadata/relationships with provenance and create a new report revision when appropriate. Do not silently replace an archive or assume its old numbers are scientifically valid. The browser compares the entire frozen article text before/after live edit/reload; automated coverage separately proves old RC.4 behavior versus corrected current behavior and preservation of the snapshot payload.

## Documentation corrections

The comparative protocol adds unpopulated workflow-time, entry, transfer, external-calculation, navigation, detection/recovery, JSON scientific-consistency, satisfaction and preference metrics. It separates numerical validation (B1) from scientific method approval (B2); its Gate A assertion and sign-off template require dated evidence instead of a static Verified label. No observations or approvals were fabricated.

The user guide distinguishes structurally validated full-workspace JSON from research ZIP entry CRC checks and explicitly says ZIP is not full-workspace restoration. README records the 134-test count, runner/environment and frozen Bun install. The historical independent NO-GO findings and deferred-model review plan are unchanged. The readiness gate receives a dated appended entry; its original failure decision remains historical evidence.

## Files modified or created

Modified baseline files and new implementation files:

- `README.md`
- `bun.lock`
- `docs/EXCEL_COMPARATIVE_ACCEPTANCE_PROTOCOL.md`
- `docs/USER_GUIDE.md`
- `package.json`
- `src/domain/calculations/numericValidation.ts`
- `src/domain/calculations/workflowEngine.ts`
- `src/domain/models/types.ts`
- `src/domain/synthesis/synthesisWorksheetEngine.ts`
- `src/features/analytics/ConsolidatedResearchResultsPanel.tsx`
- `src/features/batch-synthesis/BatchSynthesisWorkspace.tsx`
- `src/features/reports/LabReportWorkspace.tsx`
- `src/services/import-export/researchPackage.ts`
- `src/tests/workbench.test.ts`
- `src/domain/synthesis/synthesisCalculationContext.ts`
- `src/tests/scientificIntegrity.test.ts`

Review deliverables:

- New `docs/PHASE_10_3_1_SCIENTIFIC_INTEGRITY_HOTFIX.md` (this report).
- Appended `docs/RC5_READINESS_GATE.md` (the pre-existing untracked historical gate).
- Reproducible evidence bundle, complete source snapshot, implementation patch, manifests, original/adapted probe sources, original journey source, scripts, numerical artifacts, execution logs and browser screenshots.

The pre-existing independent report, deferred plan and synchronization evidence are preserved. Build caches, installed dependencies and actual research data are excluded from the applied changes and evidence source tree.

## Remaining scientific gaps and recommended next action

No demonstrated D01–D07 defect remains in the tested state. This is bounded verification, not a proof of all possible inputs or analytical methods. Cross-method comparison remains blocked without a reviewed mechanism; missing/ambiguous parent relationships require explicit correction, not inferred pairing. The model uses researcher-entered relationships and cannot prove physical sample identity.

M-01 surface loading/support-volume sizing, M-02 precursor salt/stock aliquot dosing, M-03 adsorbed mass/surface density/weight loading, and M-04 actual multi-component molar/weight ratios remain deferred. No equations, material/literature collections or primary workspaces were expanded. Original Excel was not edited or automated during the hotfix.

The workbook concerns remain unchanged: planned versus actual volumes, cross-trial references, surface-density units, fraction versus percentage representation, ratio orientation and broken references. Resolve them with the owner and qualified scientific reviewer, define independent expected values/tolerances and obtain numerical plus method approval. Then execute the actual comparative acceptance protocol with practicing researchers, timings/recovery and satisfaction/preference data. No human approval, superiority over Excel or full replacement readiness is inferred.

**Decision: CONDITIONAL GO — demonstrated software blockers resolved; scientific model review and researcher acceptance remain.** Preserve this exact artifact for review before any later authorized release promotion.
