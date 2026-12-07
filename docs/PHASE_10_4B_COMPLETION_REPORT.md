# Phase 10.4B completion report

Date: 2026-12-07 (Asia/Manila). Scope: researcher-accepted Phase 10.4A revision 0.2, implementation prompt in §10 of `PHASE_10_4B_IMPLEMENTATION_PLAN.md`.

The bounded M-01–M-04 implementation is integrated into the existing Planning → Plan / Results and Survey Data worksheets. Recorded data remain separate from calculated projections. No additional workspace, dependency upgrade, commit, push or deployment was performed for Phase 10.4B. All verification data described below are synthetic software fixtures, not laboratory validation or supervisor approval.

## Baseline and artifact identity

The local Phase 10.3.1 / original Phase 10.4A checkpoint remains `a71cc688d63138b3a5fb315e4806f9d119cbdf4d` (parent `900fba0843762fa615e70d0fca5e684bb752cd4e`). The accepted four-document revision 0.2 and implementation changes are uncommitted.

Before application edits, all 107 inputs matched the saved hotfix fingerprint `0ceb41e81c822c1bfda525b5582fef0b220461215aee3169d91882efae72becc`. A read-only reconstruction from the checkpoint also reproduces all 107 hashes, using Git's configured checkout filters where needed. See `baseline-checkpoint-verification.json` and `baseline-tested-input-manifest.json` in the evidence directory.

Application version remains `1.0.0-rc.4`; the activated calculation engine is `1.0.0-rc.4-phase10.4b`. Workspace schema remains `6.0.0`: new scientific inputs are optional, structurally validated extensions, and absent extensions retain legacy behavior. Frozen contexts select capabilities from their captured engine, rather than an imported live version string. Unknown and pre-activation frozen engines cannot activate the new calculations.

`tested-source-manifest.json` identifies 125 source/configuration/test/document files shared by `D:\sea-workbench` and the production verification copy. `tested-source-fingerprint.json` records their aggregate SHA-256. Generated build files, dependencies, evidence bundles and this later completion report are excluded from that input fingerprint.

## Implemented behavior

| Model | Implemented in the worksheet |
| --- | --- |
| M-01 | Explicit forward SL and inverse support/adsorption-volume sizing; prepared versus post-initial-sample liquid boundaries; supplier-based preliminary BET; measured matching-lot refinement; pinned plan BET and explicit plan revision. Inverse volume requires positive support mass, BET and target SL. |
| M-02 | Elemental mg metal/L or declared dilute aqueous ppm; exact-identity solid purity or direct elemental assay; documented elemental stocks without applying purity twice; final-prepared and single-stock fixed-base volume modes; variable initial sampling; offered versus prepared metal quantities. Individual nominal Γ and combined nominal Γ with editable molar ratios are alternative modes. |
| M-03 | Qualified authoritative initial/final measurement associations; signed apparent removal; separately qualified inferred metal mass, amount and Γ; actual SL; primary metal-plus-support loading and separately labelled support-only loading; explicit sampling, filter sequence, specimen and liquid-deviation inputs. Native-metal risk blocks attribution to newly retained precursor metal while preserving apparent removal. |
| M-04 | Stable component/reference identities, dynamic components/trials, separate offered-feed / initial-solution / inferred-uptake ratios, and compatible elemental fractions. No fallback from missing actual evidence to planning targets. Multimetal allocation is labelled proposed; sequential intent is recordable, while unsupported sequential calculations remain unavailable. |

Pure kernels use unit-explicit inputs and the existing calculation result contract, with source references, equations, engine version and reasons for unavailable outputs. Existing analytical/statistical association guards remain authoritative. Additional raw-source qualifier checks prevent finite but censored readings from becoming whole-inventory uptake or initial-composition estimates. Captured atomic masses survive JSON round trips without being silently replaced by current catalog values.

Plan and measured-BET edits create an automatic earlier-state snapshot using existing revision machinery. BET refinement changes applicable area-derived quantities, not actual doses, weights, analytical concentrations, inferred mass/amount, weight percentages or amount ratios. Existing executed precursor and thermal/process records remain recorded quantities, without treatment predictions.

## Researcher workflow

1. Use Planning → Plan to enter support, liquid/sampling basis, target mode and reagent composition/source. Required preparation quantities update beside the compact per-metal table. Expand a reagent row for assay/stock details.
2. Use the existing Trials / Analytical Data grids for actual execution and source-linked readings. In Results, expand the relevant trial only when editing actual sampling assumptions or quantities.
3. Enter measured lot BET when available. Current eligible results refine automatically; use **Revise plan with current BET** only when intentionally revising the pinned preparation plan.
4. In Survey Data, select **Recorded** or **Live inferred (source-linked)** and the applicable BET source. The selected numerical projection drives the summary, statistics, figure and exports. The recorded worksheet value remains editable and unchanged.

Missing data block the dependent calculation, with a short reason; they do not block the rest of the worksheet. Scientific notation, small nonzero aliquots/results and true zero values retain distinct numerical meanings. No comparative researcher study establishes that this implementation replaces Excel in actual laboratory practice.

## Existing regression expectations

**Passed: 134/134 existing tests.** The only edit to `workbench.test.ts` changes test 97's expected current engine string from `phase10.3.1` to `phase10.4b`. Existing numerical and integrity assertions were retained.

The combined suite contains 227 tests: **212 passed, 0 failed, 15 skipped**. The skips explicitly represent the 13 unsupported and 2 deferred inventory rows below; they are not counted as passed. Nine additional integration tests cover persistence, store snapshots, surveys, consolidation, sequential boundaries and frozen capabilities. See `tests.log` and `src/tests/synthesisModels.test.ts`.

## Independent scientific integrity probes

**26/26 passed, 0 failed.** The existing independent probe assertions were reused, adapting import/output locations only. They cover source association, censored/flagged inputs, method/sample/basis isolation, tiny values, statistical behavior, CSV precision/safety and ZIP integrity. See `independent-probes.ts`, `.json` and `.log`.

## Scientific reference inventory

All **84 identifiers** have explicit dispositions: **69 passed, 0 failed, 13 unsupported, 2 deferred**. The passed rows execute hand-derived numerical and guard oracles, including applicable REC-01–16 reconciliations. Twelve additional source-association / assumption variants also pass. See `reference-results.json`, `reference-inventory.csv` and `reference-variants.json`.

| Case IDs | Disposition | Remaining branch |
| --- | --- | --- |
| M02-07, M02-08, M02-09 | Unsupported | Whole-precursor target quantities outside the elemental-target branch. |
| M02-14 | Unsupported | Precursor-molar stock targets. |
| M02-18 | Unsupported | Retained-loading-to-feed inversion or efficiency prediction. |
| M02-19 | Unsupported | Non-dilute w/w density and overdetermined target solvers. |
| M03-04, M03-05, M03-06, M03-07, M03-09 | Unsupported | General unequal-volume/source-sink/sampling ledgers. Exceptions are recorded and the equal-volume inference is withheld. |
| M03-22 | Deferred | Full covariance-aware uncertainty propagation. |
| M04-15 | Unsupported | Automatic reuse of external scalars without implemented, compatible per-result context. Recorded external values are preserved. |
| M04-16 | Deferred | Covariance-aware ratio uncertainty. Identity/deletion guards are tested separately. |
| REC-15 | Unsupported | Future digestion/native-content correction. The native-attribution block is independently tested. |

A strengthening of stock identity checks exposed an invalid cloned-metal identity in the new M02-16 synthetic fixture. Its precursor identity was corrected to match its declared Cu stock; both over-volume rejection and exactly-full volume assertions remain. Initial failed development checks and corrected final logs are retained rather than represented as final passes.

## Complete worksheet workflow

The existing 15-step synthetic store/domain journey passes through experiment creation, component/trial entry, analytical linking, result projection, plotting/export, finalization, live edit and backup restoration. Browser checks separately exercise the built application using seven imported synthetic experiments and ordinary worksheet controls. See `synthetic-journey.ts`, `.json`, `.log` and the three `browser-*.js` check scripts.

## BET refinement

Passed in tests and browser: supplier plan 300 m²/g → measured lot 292 m²/g refines actual SL from 2000 to 1946.66667 m²/L and inferred Γ from 0.6 to 45/73 µmol/m². Apparent/inferred mass stays 54 mg and primary loading stays 900/1009 wt%. The pinned plan stays at 300 until explicit revision; earlier supplier-based state is retained in a snapshot. Actual trial quantities and analytical readings remain unchanged.

## Survey integration

Passed: explicit matching-lot association, guarded source linkage, source switching, summary/statistics/figure consistency and reload persistence. The synthetic recorded value 999 remains 999; the separate inferred CSV column contains `0.6164383561643836`. Runtime selection does not overwrite a recorded value or its unit. Inferred densities carry µmol/m², and recorded measurement uncertainties are not presented as propagated uncertainty for the new inferred result.

## Persistence and exports

Passed: normal browser JSON export and structural re-import validation, seven-experiment restoration, source/qualifier and captured-reference preservation, and full-precision survey CSV. Current research packages include `synthesis/calculated_results.csv`; pre-activation frozen packages omit it. Every entry of the browser-exported current and historical ZIPs passes CRC/length decoding. A research ZIP is an export package; full workspace restoration uses JSON.

## Historical reports

Passed: a pre-activation finalized report has identical rendered text before/after a live BET edit and reload. Its original finalized-report object and snapshot payload are deeply equal to the saved originals. The historical view suppresses new physical-result rows. New-capability snapshots preserve their own captured inputs and calculations in integration tests. See `browser-artifact-results.json` and `browser-reports-exports.log`.

## TypeScript

Passed: `tsc --noEmit --incremental false`, exit 0. Production compilation also enforces TypeScript checks. See `typescript.log`.

## ESLint

Passed: `npm run lint`, exit 0, no warnings/errors. Final changed calculation, worksheet, test and report files also pass targeted ESLint. See `eslint.log`, `eslint-final-changes.log` and `eslint-final-report.log`.

## Production build

Passed: `npm run build`, exit 0, compiled production route and static pages. The build uses the existing dependency installation, with no upgrade. The D: workspace's cross-drive dependency junction prevented webpack path resolution; a source-hash-matched copy on C: compiled successfully without changing application configuration or fonts.

**Packaging limitation:** Windows denied copying the dependency symlink into `.next/standalone/node_modules` (`EPERM`). The normal production build was served locally for browser checks; the standalone deployment package is not certified. Initial font DNS and cross-drive build failures are retained in separate logs. No push or deployment was attempted.

## Targeted browser checks

Passed on production Chromium: direct input/scientific notation, solid/stock/fixed-base dosing, forward/inverse guards, final-sampling boundary, native attribution, wrong-analyte source, tiny nonzero versus true zero, four metals × four trials, survey source/BET/statistics/figure, reload, current/frozen reports and real CSV/ZIP/JSON downloads. Desktop captures at 1440×1100 and 1366×768 were visually inspected; the page has no horizontal overflow at 1366 px. Compact tables retain local overflow behavior where needed. The browser console contained a pre-existing favicon 404 and no observed application exception.

The final scripted run contains **32 passed browser assertions**, plus **8 passed artifact checks**. The closing browser console has **0 errors and 0 warnings**. The final source fingerprint is `48dbf7919cebe2efdc2705680cdcbbe7a89bdd7b22225119a50f4ab9298e0b71`.

## A4 / PDF export

Passed: all eight pages of the representative synthetic complete report were rendered with Poppler and visually inspected. Current-model report tables separate physical quantities from composition so both fit the printable area. Print chart sizing is scoped to current calculation-capable reports; older frozen reports retain their existing policy and layout. Full survey and analytical chart axes remain visible, and legend icons retain their normal size.

The report explicitly distinguishes the preserved recorded survey value (999 µmol/m²) from the selected inferred replicate and advanced statistics (approximately 0.616 µmol/m²). Advanced-statistics research CSV uses the same inferred projection with full precision. This check covers the representative report and captured configuration, not every possible custom report preset or printer. See `a4-report-verification.json`, `browser-current-report.pdf` and `a4-report-1.png` through `a4-report-8.png`.

## Remaining scientific and product limits

- The equal-volume depletion estimate requires applicable, recorded assumptions. It is not direct solid-phase composition or proof of adsorption mechanism. Precipitation, native-element release and other competing sinks require additional evidence.
- Battery-derived or same-element supports remain conservative by default. A sourced per-element absence/negligibility assessment can support eligibility; no native-content subtraction, digestion workflow or unsupported correction is inferred. That structured assessment is preserved/validated, but has no dedicated worksheet editor in this phase.
- Single-stock fixed-base sizing requires a source-documented matching stock and explicit additive volumes. Multiple-stock inverse solves and a combined fixed-base plus inverse-volume constraint are unavailable.
- Sequential aggregate calculations, future measured-solid composition, external-scalar automatic reuse without compatible structured context, M-05–M-07 and covariance propagation remain outside this implementation.
- No real research records were edited. Synthetic oracles and browser fixtures establish software behavior, not experimental validation, analytical method recovery, supervisor sign-off or researcher comparative acceptance.

## Evidence location

Local directory: `C:\Users\mjram\OneDrive\Documents\ChatGPT\SEA Workbench\outputs\phase10-4b`.

`Phase_10_4B_verification_evidence.zip` contains this report, final receipts, inventory, scripts, logs, selected synthetic exports/screenshots and the identified source files. It excludes dependency trees, build products and earlier large verification bundles. `evidence-index.json` records the included files and hashes. The application changes and this report remain reviewable in the working tree; the checkpoint hash above is unchanged.
