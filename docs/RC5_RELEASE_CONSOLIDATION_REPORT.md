# RC.5 release consolidation report

2026-12-07 (Asia/Manila). Researcher acceptance candidate, not v1.0.0, experimental validation, supervisor approval or full Excel replacement.

**RC.5 CONDITIONAL — SPECIFIC RELEASE LIMITATIONS REMAIN.** The final software and local standalone checks pass; the remaining release limitation is an unexecuted project-linked Linux/Vercel platform build and its deployment artifact. Local acceptance can proceed with the verified package and laboratory guide. No push or deployment occurred.

## Actual baseline and checkpoint boundary

- Repository: `D:\sea-workbench`, branch `main`; starting HEAD `a71cc688d63138b3a5fb315e4806f9d119cbdf4d`.
- Phase 10.4B initially comprised 38 changed/new files. All 125 saved source hashes matched; the ordinal aggregate reproduced `48dbf7919cebe2efdc2705680cdcbbe7a89bdd7b22225119a50f4ab9298e0b71`. All 77 local evidence-file hashes matched their saved index. The later completion report is outside that original fingerprint.
- Before RC.5 changes, the complete suite reproduced 212 passes, 15 explicit skips and zero failures. The existing completion/implementation/specification/reference/review documents and Excel protocol/readiness gate were reviewed; prior verification was reused where its artifact and scope still matched.
- Preserved Phase 10.4B and its reconciled scientific documents in local commit **`68ce58912a481b2ce49a1b3743b67436dbc006a3`**. RC.5 changes are in the separate commit containing this report. Its exact hash is in `outputs/rc5/final-repository-receipt.json` and the completion response; use `git log -1 --format=%H -- docs/RC5_RELEASE_CONSOLIDATION_REPORT.md` to identify it without a circular self-reference.

## Final versions and provenance

| Metadata | Final value |
| --- | --- |
| Application/package | `1.0.0-rc.5` |
| Calculation revision | `1.0.0-rc.5-phase10.4b-r1` |
| Workspace/experiment schema | `7.0.0` |
| Scientific planning contract | `10.4b`, unchanged |
| Installed Next / Node used for verification | `15.5.29` / `24.19.0` |
| Dependency changes | None; `bun.lock` unchanged |

The engine name preserves its Phase 10.4B lineage and identifies release eligibility/compatibility/provenance changes. The pure numerical kernel and the complete scientific reference oracle suite are byte-identical to the Phase 10.4B checkpoint. Earlier RC.4, Phase 10.3.1 and Phase 10.4B identifiers/payloads were not relabelled. Frozen contexts select their captured capabilities; supported scientific results retain their captured engine on both trial and survey projections.

## Production packaging

The recorded limitations have distinct, reproduced causes:

1. `D:\sea-workbench\node_modules` is a junction into a C: dependency installation. The previous cross-drive build failed webpack path resolution. Moving source to C: with the same junction allowed compilation, isolating the cross-drive limitation from application scientific code/configuration.
2. The earlier same-drive source copy still had a dependency junction. In the installed Next standalone copier, `readlink()` followed by an untyped `fs.symlink()` tries to recreate that dependency link inside the package; Windows returned EPERM. That build exit code did not certify a self-contained standalone artifact.
3. The final disposable build uses a **physical, same-drive project-local dependency tree**, copied without upgrades from the existing installation. The ordinary `output: 'standalone'` configuration is unchanged. Compilation, trace collection and standalone generation pass with no EPERM/copy warning. No administrator privileges, Developer Mode, symlink permission changes, security weakening or architecture redesign were used.
4. A separate real compilation issue appeared after restoring normal network access: Google's IBM Plex Sans static-instance CSS used extensionless `/l/font?...` URLs, but the installed Next loader expects a file extension. The same font family's variable face avoids that URL shape. The existing text weights and Mono configuration remain; the representative A4 report was rendered and inspected after the change. Build-time Google Fonts availability remains an external dependency.

### Production compilation

PASS: `npm run build`, types enforced, 4/4 static pages, exit 0. Compiled app/source/config/test inputs were hash-compared with the repository. Earlier DNS/font-loader failures remain in separate logs and are not represented as passes.

### Locally served production behavior

PASS: Chromium exercised the final generated standalone package on loopback, including ordinary JSON import/export and report/ZIP/CSV downloads. Runtime files resolve from the package's own `node_modules`, not the original junction. The closing console records zero errors/warnings; an earlier pre-existing favicon 404 is separately retained.

### Verified standalone package

`C:\Users\mjram\OneDrive\Documents\ChatGPT\SEA Workbench\work\rc5-acceptance-package` contains the standalone output plus required `.next/static` and `public` assets. The package manifest checks all file hashes, matches those three final build sources and finds no reparse points/symlinks. Exact build ID, package file count/bytes and SHA-256 fingerprint are in `RC5_VERIFICATION_RECEIPT.json` and the external `standalone-manifest.json`. Build products/dependencies are excluded from Git.

### Vercel compatibility

Configuration review passes for standard Next.js deployment: no custom server, absolute source/dependency path, Windows junction or packaging workaround was added to application configuration. The tested Node major 24 is listed by [Vercel's runtime documentation](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions); `bun.lock` is a supported lockfile in [Vercel's package-manager documentation](https://vercel.com/docs/package-managers). Next's [standalone output documentation](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) distinguishes that self-hosted package from the [Vercel Build Output API](https://vercel.com/docs/build-output-api).

This is configuration compatibility evidence and an inference of compatibility, **not an executed Vercel build**. No linked project settings, clean Linux install/build, `.vercel/output` platform bundle or hosted behavior was certified. WSL inventory access was denied in the process sandbox; no settings/privileges were changed to hide that limit. A Vercel platform build remains a specific release condition before hosted publication. No push or deployment was attempted.

## Scientific metadata compatibility

A 6.1 revision would not protect the new metadata: the archived `a71cc688` importer accepts arbitrary 6.x labels. A read-only archived-source probe shows that it accepts a synthetic 6.1 file, preserves its planning/trial extensions, **drops survey sampling/balance metadata** and **replaces the captured synthetic atomic mass** from its current catalog. It rejects the same schema-7 backup visibly. This demonstrates a scientific-context risk and justifies the smallest reader-rejection boundary that the old code can enforce: major 7.

Current imports accept published schemas 1.0.0–6.0.0 and 7.0.0, preserving absent optional inputs without manufacturing assumptions. Future/malformed envelope, workspace and live-experiment versions reject before migration; direct migration uses the same boundary. Snapshots/finalized reports remain captured objects and are not migrated to current capabilities. New scientific metadata, filter sequence, nulls, IDs, actual quantities, source links, captured masses and native evidence survive repeated JSON round trips. Do not relabel a schema-7 backup to bypass an older reader.

## Native-metal attribution

Added compact controls under Native [element] assessment in the existing Results component row, and in a survey row's existing sampling details. The selectable conclusions are unknown/evidence insufficient (default), supported negligible contribution, known risk and the pre-existing documented-absence disposition. A source/control/evidence text field records the actual supporting record or its absence.

On at-risk supports, a negligible/absent conclusion without nonempty evidence does not qualify inference. Known risk blocks attribution even on an otherwise unflagged support. Unknown/risk does not erase signed apparent removal. Wrong analyte, sample, method, unit, qualifier or volume guards remain authoritative regardless of the assessment. Evidence text is a researcher's assertion; software cannot certify its authenticity or scientific adequacy. There is no unrestricted override checkbox, correction model, native subtraction or digestion workflow.

## Practical worksheet readiness

Focused inspection and browser checks established five concrete issues, now corrected: missing units on the per-metal offered-density entry, an unlabeled calculated concentration beside an input, an editable reference ratio whose value was fixed/ignored, a stale notice claiming implemented dosing/SL were unavailable, and old schema/model claims in the worksheet header/in-app guide. Existing numerical tables and clipboard/navigation machinery remain; no workspace redesign or generalized UI audit was undertaken. Scientific notation, Tab commit, inline evidence entry, reload and local overflow were checked. Actual workflow speed and preference remain for researchers to observe.

## Scientific functionality preserved

All implemented M-01–M-04 branches and researcher-confirmed laboratory conventions remain: variable initial/final aliquots, elemental concentration basis, solid/elemental-stock dosing, nominal offered density, supplier-to-measured matching-lot BET refinement with pinned plans, qualified solution-depletion inference, primary support-plus-metal loading, separate molar/mass composition contexts and source-linked survey calculations. Actual doses/weights/volumes/readings and recorded external results remain input records. Historical report snapshots and their captured capabilities/provenance remain immutable. No actual research records or original Excel workbook were modified.

## Automated tests

PASS: **234 total / 219 passed / 15 skipped / 0 failed**. The 134 earlier regression cases and Phase 10.4B scientific assertions are retained. Existing tests 7/26/59/97/102 only update current metadata or the future-version fixture; no scientific oracle was relaxed. Seven focused RC.5 tests add legacy/missing-input import, scientific round trips, future-version rejection, native-risk/evidence and report-capability/provenance coverage.

## Independent integrity probes

PASS: **26/26**, using the prior independent scientific assertions/tolerances with output paths adapted only. Twelve additional reference variants also pass. These cover the corrected association/precision/censoring/statistics/export guards; synthetic verification is not experimental validation.

## Scientific reference inventory

All **84 identifiers** remain in the original contract/oracle suite: **69 passed, 13 unsupported, 2 deferred, 0 failed**.

| Disposition | IDs and branch |
| --- | --- |
| Unsupported | M02-07/08/09: whole-precursor targets; M02-14: precursor-molar stock; M02-18: retained-target feed inversion; M02-19: non-dilute/overdetermined solvers |
| Unsupported | M03-04/05/06/07/09: general unequal-volume/source/sink/sampling ledgers |
| Unsupported | M04-15: automatic external-scalar reuse without compatible implemented context; REC-15: future digestion/native-content correction |
| Deferred | M03-22 and M04-16: full covariance-aware uptake/ratio uncertainty |

The 15 skips represent these unavailable branches, not passes. No M-05–M-07, sequential aggregate model, catalog expansion, AI/ML, dependency addition or experimental validation was introduced.

## TypeScript

PASS: `node node_modules/typescript/bin/tsc --noEmit --incremental false`; final production compilation also enforces types.

## ESLint

PASS: `npm run lint`, executed independently because the existing build configuration skips lint.

## Targeted browser verification

PASS: **29/29 final assertions** (21 worksheet/native/survey/header/guide checks and 8 report/export checks), Chromium at 1366×900, against the final standalone build. A harness initially toggled an already-open details panel closed when switching experiments; it was corrected to inspect open state before clicking. No application code was changed for that harness issue. Final logs distinguish the corrected passes from that earlier timeout.

## JSON compatibility and report preservation

PASS: **8/8 independent checks on actual browser downloads**. Schema-7 JSON restores seven synthetic experiments; input quantities/analytical associations/captured constants/native evidence are retained. Original finalized-report and snapshot objects are deeply equal. Frozen report text is identical after a distinct live BET change and reload. Current ZIP includes calculated results; historical ZIP omits them; all entries pass CRC/length decoding. CSV preserves recorded 999 and separate source-linked inferred 0.6 at full numerical precision. The original fixture is explicitly synthetic, including deliberately artificial atomic masses; these are software test values, not usable reagent data.

The representative current report prints to eight A4 pages. All were rendered with Poppler and visually inspected: scientific glyphs/readable tables, full chart axes, normal legend sizes, and clearly separate recorded/inferred survey sources. This is captured-configuration coverage, not all custom report presets/printers. Its PDF/PNG files are external verification artifacts, not user laboratory reports.

## Exact final tested identity and evidence

Source fingerprint: **`eda316df0d12e0da997f9b2e4d3a8fd2558fa510ce2cacefa64a9c6ae143c746`**, **109 inputs**, SHA-256 of ordinal-sorted `path + space + lowercase SHA256 + LF`. [The committed manifest](RC5_TESTED_SOURCE.json) covers runtime source/assets/configuration, tests, the release-manifest script and preserved scientific contracts. Release narrative documents, generated caches, dependencies and build/evidence products are outside this source fingerprint. The final Git commit separately identifies the complete documentation change.

Compact outcomes/evidence hashes are in [RC5_VERIFICATION_RECEIPT.json](RC5_VERIFICATION_RECEIPT.json). Detailed logs, independent scripts, references, browser fixtures/downloads/screenshots, A4 renders and complete standalone manifest remain at:

`C:\Users\mjram\OneDrive\Documents\ChatGPT\SEA Workbench\outputs\rc5`

Final source and standalone artifact hashes were checked after verification. This task excludes those large bundles, temporary files, dependencies and build products from Git. No source equation/oracle changes occurred after their tests.

## Files modified

The RC.5 commit changes the following files relative to `68ce589`; the preceding Phase 10.4B commit owns the earlier implementation and four reconciled scientific contracts:

- `CHANGELOG.md`
- `README.md`
- `app/layout.tsx`
- `docs/EXCEL_COMPARATIVE_ACCEPTANCE_PROTOCOL.md`
- `docs/RC5_READINESS_GATE.md`
- `docs/RC5_RELEASE_CONSOLIDATION_REPORT.md`
- `docs/RC5_TESTED_SOURCE.json`
- `docs/RC5_VERIFICATION_RECEIPT.json`
- `docs/RELEASE_NOTES_v1.0.0-rc.5.md`
- `docs/RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md`
- `docs/USER_GUIDE.md`
- `package.json`
- `scripts/release_manifest.py`
- `src/domain/models/types.ts`
- `src/domain/synthesis/scientificModelProjection.ts`
- `src/domain/synthesis/surveyScientificProjection.ts`
- `src/domain/synthesis/synthesisCalculationContext.ts`
- `src/domain/validation/scientificInputs.ts`
- `src/domain/validation/validators.ts`
- `src/domain/validation/workspaceVersions.ts`
- `src/features/batch-synthesis/BatchSynthesisWorkspace.tsx`
- `src/features/batch-synthesis/ScientificWorksheet.tsx`
- `src/features/documentation/DocumentationModal.tsx`
- `src/features/uptake-survey/ScientificSurveyWorksheet.tsx`
- `src/services/persistence/migration.ts`
- `src/tests/rc5Release.test.ts`
- `src/tests/workbench.test.ts`

## Researcher acceptance instructions

Use [RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md](RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md) with the same authorized experiment in Workbench and an Excel working copy. Record supplier/lot/material/assay basis, preparation and variable sampling, actual trial quantities, authoritative analytical readings, depletion/density/weight/ratio comparisons, source-linked survey, measured BET refinement and frozen report/JSON restoration. Predeclare expected values/units/tolerances; count time, external calculations, repeated entries, transfers/navigation, errors/recovery and actual ease/preference. Leave observations blank until performed; resolve numerical differences independently rather than forcing Excel parity.

The checked local package can be started in PowerShell (a dedicated browser profile keeps acceptance records separate from other origins):

```powershell
Set-Location 'C:\Users\mjram\OneDrive\Documents\ChatGPT\SEA Workbench\work\rc5-acceptance-package'
$env:PORT = '3046'
$env:HOSTNAME = '127.0.0.1'
node server.js
```

Open `http://127.0.0.1:3046`. Back up your workspace before using real research records. JSON is the restoration format; ZIP is a research export package. The verification profile contains synthetic fixtures only. A normal clean install should use physical project-local dependencies on the same drive; the original D: junction remains untouched.

## Remaining limitations and decision

The verified standalone package supports local researcher acceptance. Vercel's actual project-linked install/build/output remains unverified and must be checked separately before hosted publication. Build-time font-network availability remains external. Native source text does not establish method suitability. The declared scientific unsupported/deferred branches remain unavailable. Actual researcher observations, historical/method validation and supervisor approval remain unperformed; none is fabricated or replaced by the synthetic suite.

**RC.5 CONDITIONAL — SPECIFIC RELEASE LIMITATIONS REMAIN.**
