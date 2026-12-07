# SEA Workbench — RC.5 current readiness gate

2026-12-07 (Asia/Manila). This entry supersedes earlier gate decisions below for the identified RC.5 candidate only.

**RC.5 CONDITIONAL — SPECIFIC RELEASE LIMITATIONS REMAIN.** Local researcher acceptance is prepared and the tested software gates pass. Vercel platform build/deployment packaging has not been executed; the verified Windows standalone package is a separate artifact. Actual researcher acceptance and scientific method validation remain unperformed, as expected for this candidate.

Application `1.0.0-rc.5` · engine `1.0.0-rc.5-phase10.4b-r1` · workspace/experiment schema `7.0.0`.

Source identity: **`eda316df0d12e0da997f9b2e4d3a8fd2558fa510ce2cacefa64a9c6ae143c746`**, 109 inputs in [RC5_TESTED_SOURCE.json](RC5_TESTED_SOURCE.json). Recheck with `python scripts/release_manifest.py --check docs/RC5_TESTED_SOURCE.json`. The Phase 10.4B checkpoint is `68ce58912a481b2ce49a1b3743b67436dbc006a3`; the RC.5 commit containing this gate is reported in the final Git receipt and completion response. Release narrative documents are outside the source fingerprint to avoid circular hashes; Git identifies their final contents.

## Production packaging

- Production compilation: PASS, Next.js 15.5.29; types enforced and 4/4 static pages generated. ESLint runs separately.
- Locally served production behavior: PASS in Chromium against the generated standalone package, with project-local physical dependencies and static/public assets included.
- Windows standalone package: PASS after replacing dependency junctions in the disposable build copy with physical same-drive dependencies. No administrator, Windows symlink policy or security setting change.
- Vercel: standard Next.js/Node 24/Bun lock configuration reviewed against official documentation; no demonstrated application configuration blocker. An actual project-linked Linux/Vercel build, `.vercel/output` artifact and hosted behavior remain UNVERIFIED. No push/deployment occurred.
- Existing IBM Plex Sans static-instance URLs triggered a real Next font-loader failure. The same family's variable face fixes the build; representative A4 rendering is checked separately.

## Scientific metadata compatibility

PASS: legacy schemas 1.0.0–6.0.0, new metadata round trips, absent optional inputs, unsupported future envelope/workspace/experiment versions, and historical payload/capability preservation. An archived `a71cc688` reader accepts 6.1.0 while dropping survey boundary metadata and replacing captured atomic mass, but rejects schema 7. This demonstrated behavior justifies the major boundary; a 6.1 cosmetic revision would not protect the data. Do not relabel files for older readers.

## Native-metal attribution

PASS: inline per-element conclusions and evidence in trial Results and survey details. Unknown is conservative; negligible/absent on at-risk supports requires evidence text, known risk blocks attribution, and source-integrity guards remain authoritative. Apparent removal survives the block. Evidence text is a researcher record, not software certification of its truth or method adequacy. No native-content subtraction/digestion model.

## Practical worksheet readiness

PASS within focused scope: explicit offered-density units, labelled calculated concentration, a calculated reference ratio, corrected deferred-model notice/current schema, and updated in-app guide. Browser checks cover scientific notation, Tab commit, native evidence entry, source blocking, survey preservation, local table overflow and reload. No comprehensive usability study or timing observations are claimed.

## Automated regression suite

PASS: **219/234**, **0 failures**, **15 explicit skips**. The 134 earlier scientific/integrity regression expectations remain; only current version/schema and the future-version rejection fixture were updated. Seven focused RC.5 tests cover release compatibility/native-risk/provenance.

## Independent integrity probes

PASS: **26/26**, scientific assertions/tolerances unchanged; 12 additional reference variants also pass. Pure scientific kernels and the 84-row oracle suite are byte-identical to the Phase 10.4B checkpoint.

## Scientific reference inventory

**84 rows: 69 passed, 13 unsupported, 2 deferred, 0 failed.** Unsupported: M02-07/08/09/14/18/19, M03-04/05/06/07/09, M04-15, REC-15. Deferred: M03-22, M04-16. Their branch descriptions remain in [the release notes](RELEASE_NOTES_v1.0.0-rc.5.md) and the existing reference contract. Skips are not passes.

## TypeScript checks

PASS: `tsc --noEmit --incremental false`; also enforced by the final production build.

## ESLint

PASS: `npm run lint`, separate from production compilation.

## Targeted browser verification

PASS: **29/29 assertions**, plus **8/8 independent downloaded-artifact checks**. Normal UI JSON import/export, native conclusions/evidence, wrong-analyte guards, scientific entry, survey/recorded values, current and frozen ZIPs, report text and reload are covered using disposable synthetic fixtures. A pre-existing favicon 404 is recorded; no application exception was observed.

## JSON compatibility and report preservation

PASS: exported schema-7 JSON restores seven synthetic experiments and preserves raw quantities, source identities, captured masses and evidence; old frozen report/snapshot objects are deeply equal to originals. Current ZIP has calculated results; old ZIP does not; all entries decode with CRC/length validation. All eight pages of the representative A4 report were rendered/visually inspected with readable units, fitting tables and visible chart axes. This is one captured report configuration, not universal printer/preset certification.

## Researcher acceptance

PENDING ACTUAL USE. Follow [the quick laboratory guide](RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md) and [the comparative protocol](EXCEL_COMPARATIVE_ACCEPTANCE_PROTOCOL.md). Record the same experiment's independent numerical comparisons, time, manual calculations, repeated entries, transfers, recovery/errors and actual preference. No observations, supervisor approval, experimental validation or full Excel replacement acceptance are invented.

See [the consolidation report](RC5_RELEASE_CONSOLIDATION_REPORT.md) and `RC5_VERIFICATION_RECEIPT.json` for evidence paths, exact artifact identities and remaining limits.

---

## Historical gate records (superseded for the current candidate)

# SEA Workbench — RC.5 Readiness Gate

Date: 2026-12-04 (Asia/Manila). Artifact: `900fba0843762fa615e70d0fca5e684bb752cd4e`, branch `main`.

**NO-GO — critical corrections required.** Repository synchronization is resolved. App/engine are RC.4; schema/experiment data remain 6.0.0. Both required Phase 10.3 documents and 116 tests are present.

## Gate matrix

| Gate | Observed result | Decision |
| --- | --- | --- |
| Correct repository baseline | Authorized fast-forward pull; required source/docs/tests available | PASS |
| Reported corrections / regression suite | Tests 112–116 present and all 116 pass | PASS within tested cases |
| Independent result identity/sample integrity | Wrong analyte/stage, cross-sample ΔC and partial-link averaging reproduce | **FAIL — P0** |
| Method and numerical precision | Unqualified cross-method ΔC; diluted nonzero rounds to zero | **FAIL — P1** |
| Fifteen-step store/domain journey | Four trials, two metals, 32 readings, JSON restore and frozen report pass | PASS within fixture scope |
| Browser/manual workflow | Partial controls and restored finalized report observed; not a full human UI/print study | PARTIAL |
| Export/persistence | Tested JSON/CSV/ZIP CRC and snapshots pass; ZIP is not full workspace restore | PASS with stated limits |
| Model review readiness | M-01–M-04 definitions and original workbook formulas available; conventions need resolution | CONDITIONAL for scientific review only |
| Approved model validity | No signed specification/historical reference validation set | PENDING |
| Actual researcher acceptance / Excel parity | No completed side-by-side observations or satisfaction data | NOT ESTABLISHED |

## Complete automated test suite

**PASS: 116/116**, zero failures/skips/cancellations. tsx 4.23.15 / Node v24.19.0; `verification/automated-tests.log`.

## TypeScript checks

**PASS, exit 0:** `node node_modules/typescript/bin/tsc --noEmit`; `verification/typescript.log`.

## ESLint

**PASS, exit 0:** `npm run lint`; `verification/eslint.log`. Separately executed because production build skips lint.

## Production build

**PASS, exit 0:** final `npm run build`; static routes generated, `verification/production-build-final.log`. Earlier harness cache/junction failures and warnings are retained and explained in the independent report. Final rerun completed cleanly. No deployment performed.

## Independent probes

**FAIL: 19/26 pass, seven failures**, mapping to five correction items. See `verification/independent-probes.ts`, `.log`, `.json`. Original tests were not changed.

## Browser verification

**PARTIAL PASS** in an isolated localhost Chromium profile: creation, planning references, lot override, second component, trial controls, backup validation and restored locked-report rendering. Snapshot drift is visible. The final corrected fixture was loaded through disposable storage; complete final UI restoration, printing and manual timing were not demonstrated. Full parser/store restore passed separately. This is not researcher acceptance evidence.

## Required correction plan

| Priority | Finding | Closure criterion |
| --- | --- | --- |
| P0 | F-01: explicit IDs accept wrong analyte or stale source stage | D01/D02 reject or visibly invalidate the current source context, including after edits |
| P0 | F-02: initial/final samples differ; missing anchor falls back to another sample | D03/D05 leave ΔC missing/blocked rather than produce 60 ppm |
| P0 | F-03: one linked sample suppresses checks on unrelated unlinked rows | D06 blocks the 40/80 blend rather than presenting ready mean 60 |
| P1 | F-04: cross-stage methods lack qualification | D04 blocks or preserves an explicit scientifically reviewed compatibility decision in downstream results |
| P1 | F-05: fixed decimal rounding changes derived quantities | D07 retains `1e-7` from `1e-8 ×10`; calculation/export precision preserved; presentation alone rounded |
| P2 | Acceptance metrics and JSON-checksum documentation gaps | Add only missing measurable criteria; remove unsupported checksum assurance |
| P3 | README's 97-test count and unpinned runner | Align instructions/count; record or pin reproducible runner |

After focused corrections, rerun the independent cases and relevant suite/workflow checks on the exact changed artifact. Passing only the original 116 tests does not close these findings. No application fix was implemented during this verification.

## Scientific review and comparative acceptance

The original Excel workbook is now accessible read-only. Its formulas reveal planned/actual volume, cross-trial denominator, Γ unit label and reciprocal ratio concerns. Resolve these through independent physical specifications and supervisor review, not by blindly copying spreadsheet results. See `DEFERRED_MODEL_REVIEW_PLAN.md`.

M-01/M-02/M-03 are essential for full synthesis workflow replacement; M-04 is essential within the requested multi-component/co-SEA scope. They remain deferred. Stored externally supplied results do not establish implemented model parity.

The existing protocol has useful controls but needs whole-workflow timing, total entries/transfers, navigation rules, recovery outcomes and actual satisfaction/preference collection. Numerical validation must be distinguished from scientific method approval within Gate B. No preference or replacement superiority is inferred without practicing-researcher observations.

## Preservation and next action

Only the requested review documents/evidence were authored after the authorized pull. No application code/tests, schema, catalogs or actual research data were edited; no commit, push, deployment or model activation occurred. Excel was not modified. The testing browser/server were closed.

**Next:** fix the five demonstrated result-integrity items, preserve the independent expectations and rerun verification. Then resolve the bounded model/workbook decisions and execute researcher acceptance. No new workspace, AI feature, catalog expansion, speculative physics or unrelated redesign is required.

A later CONDITIONAL GO could be appropriate after software defects close if only bounded scientific review remains for the intended consolidation scope. GO/full Excel replacement requires the corresponding completed approvals and observed acceptance. **Current decision remains NO-GO.**


---

## 2026-12-04 — Phase 10.3.1 hotfix verification (Asia/Manila)

**CONDITIONAL GO — demonstrated software blockers resolved; scientific model review and researcher acceptance remain.** This entry supersedes the software blocker status for the tested working tree only. The original NO-GO entry above remains unchanged historical evidence for commit `900fba0843762fa615e70d0fca5e684bb752cd4e`.

Parent: `900fba0843762fa615e70d0fca5e684bb752cd4e`; uncommitted hotfix input fingerprint: `0ceb41e81c822c1bfda525b5582fef0b220461215aee3169d91882efae72becc`. See `PHASE_10_3_1_SCIENTIFIC_INTEGRITY_HOTFIX.md`, the path/SHA-256 manifest and `repository-application.json` in the evidence bundle. HEAD alone does not identify this corrected artifact.

| Separate gate check | Verified result |
| --- | --- |
| Independent scientific integrity probes | **26/26 PASS**, from 19/26; D01–D07 closed with unchanged independent scientific expectations |
| Automated regressions | **134/134 PASS**: 116 retained cases + 18 new focused tests; four baseline fixture/version/rounding conflicts explicitly disclosed in the hotfix report |
| TypeScript checks | PASS, exit 0 |
| ESLint | PASS, exit 0; executed separately from build |
| Production build | PASS, exit 0 |
| Original synthetic workflow | **15/15 PASS**, original four trials, two metals, 32 readings |
| Isolated desktop browser | **62/62 recorded checks PASS** at 1366×768 and 1440×900; actual UI JSON import, associations, blocked/tiny states, Analytics/Reports, exports, frozen history and saved reload covered |
| Historical data | Original source/association/recorded values preserved; frozen article and snapshot/report payloads unchanged through live edit/reload; captured RC.4 engine retained |
| Targeted docs | Protocol metrics blank pending observation; B1/B2 separate; unsupported JSON checksum and static Gate A claims removed; runner/count reproducible |
| Scientific model approval | **PENDING**: M-01–M-04 remain deferred; workbook conventions unresolved |
| Researcher acceptance / full Excel replacement | **NOT ESTABLISHED**; no timed manual study, satisfaction data or full print/browser/device certification |

App `1.0.0-rc.4`; calculation revision `1.0.0-rc.4-phase10.3.1`; schema/experiment `6.0.0`. No RC.5 release is declared. Historical reports are flagged for review outside their frozen content and are not retroactively certified. Different methods or unestablished sample relationships stay blocked. Autosave must finish before reload; the earlier too-early harness reload and corrected final run are retained in evidence.

The original independent probe helper required its cloned analytical session owner to match the cloned experiment owner; assertions/tolerances were unchanged. Baseline tests 97/107/112/116 required the disclosed current-version, explicit parent-link and full-precision expectation updates. These fixture/expectation conflicts are distinguished from the application corrections.

**Next:** qualified model/workbook specification review and actual comparative researcher acceptance. No commit, push, deployment, model activation or original Excel change occurred. Passing this hotfix does not establish full Excel replacement readiness.
