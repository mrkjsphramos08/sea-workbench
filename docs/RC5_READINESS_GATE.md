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
