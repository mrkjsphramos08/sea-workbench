# SEA Workbench — Independent Phase 10.3 Verification

Review date: 2026-12-04 (Asia/Manila).

**Decision: NO-GO — critical corrections required.** Repository synchronization is resolved. Existing tests pass, but independent cases reproduce critically misleading derived results.

## 1. Actual repository and implementation state

With explicit user authorization, `git pull --ff-only origin main` updated the existing clone at `D:\sea-workbench` from `784d8e3` to **`900fba0843762fa615e70d0fca5e684bb752cd4e`**. Branch: `main`, tracking `origin/main`. HEAD date: `2026-12-03T22:29:42+08:00`; subject: `feat: add navigation context and improve search logic`.

Tracked files were clean before the pull. Four untracked review/evidence files were preserved. The pull brought 49 changed files, Phase 10.3 implementation, both required documents and 116 test declarations. The earlier BLOCKED reports described the old local checkout and are superseded. The unchanged `REPOSITORY_SYNCHRONIZATION_EVIDENCE.txt` records that historical state only.

| Item | Observed value and source |
| --- | --- |
| Application | `1.0.0-rc.4`; `package.json`, `src/domain/models/types.ts:1` |
| Calculation engine | `1.0.0-rc.4`; `src/domain/models/types.ts:4` |
| Workspace schema / experiment data | Both `6.0.0`; `src/domain/models/types.ts:2-3` |
| Development baseline | Phase 10.3 documents, source and tests 112–116 present |
| Required documents | `docs/SCIENTIFIC_READINESS_ASSESSMENT_PHASE_10_3.md`; `docs/EXCEL_COMPARATIVE_ACCEPTANCE_PROTOCOL.md` |
| Test source | 116 top-level Node tests in `src/tests/workbench.test.ts` |
| Lockfile | `bun.lock`; frozen installation succeeded; SHA-256 unchanged: `B33B4447D55ADFB6BFAF50476648D22AB70FC6AF4614BF2AC33BCA680AB129DA` |

No application code, existing tests, schema, catalogs or actual research data were edited. The authorized pull changed tracked files to the remote artifact; subsequent work used disposable source copies under the chat workspace's `work/`. No commit, push, deployment or deferred-model activation occurred.

## 2. Method, architecture and evidence

Source was isolated with `git archive HEAD`. Environment: Node v24.19.0, npm 11.17.0, Bun 1.4.5, TypeScript 5.9.3, cached tsx 4.23.15. `bun install --frozen-lockfile` installed 912 packages and reported three blocked postinstalls. All final requested automated checks nevertheless passed.

The reviewed path is `useWorkbenchStore.ts` → normalized trials/components → `buildIntegratedTrialMeasurementRows` → `summarizeStageMeasurements` → `buildTrialComponentResultMatrix` → `buildConsolidatedResearchResults`. Planning, Analytics and Reports consume those projections. `resolveFinalizedReportContext` supplies snapshot-bound historical data. JSON backup and research ZIP have distinct contracts.

Read sources included the Phase 9.0 scientific assessment, Deferred Model Governance Register in Phase 10.3, Excel workflow mapping, Unified Synthesis Worksheet specification, readiness assessment, acceptance protocol and regression tests. Documentation and passing tests were treated as claims/evidence, not scientific proof.

Delivered evidence is in the companion `phase10-3-verification-evidence.zip`, under `verification/`: command logs, independent probe source/results, fifteen-step journey source/log, synthetic backup/CSV/ZIP/SVG outputs, browser snapshots/screenshot and live Excel formula reads. References to `verification/` in these reports identify bundle members, not a tracked repository directory. The bundle is saved in this Codex chat's `outputs/` folder. See its README for reproduction and harness limitations.

## 3. Independent verification coverage matrix

| Claim / requested coverage | Classification | Evidence and limit |
| --- | --- | --- |
| Local Phase 10.3 baseline | Independently verified | Git identity, required documents, tests 112–116 |
| Reported 116/116 suite | Independently verified | Executed with zero failures/skips; does not certify scientific correctness |
| Stable experiment/trial/component identities | Partially verified | IDs are experiment-scoped; canonical `trial-1`/`comp-m1` are not globally unique UUIDs. Tests 103–113 and journey exercise stable composite relationships |
| Trial rename/archive/reorder; no unrelated scalar inheritance | Independently verified for exercised cases | Test 113 and independent T01; T01 also removes canonical Trial 1 while retaining Trial 2 |
| Trial deletion through normal UI | Not implemented in inspected controls | Archival is exposed; no deletion action identified. Programmatic array removal is not a demonstrated UI deletion workflow |
| Component addition/removal and material snapshots | Partially verified | Tests 103/106/111, normalization source and two-metal journey; not an exhaustive removal/reordering audit |
| Legacy Trial 1 anchor; planned/recorded ratio separation | Independently verified for exercised cases | Test 113 and T01/T02; planned ratios do not initialize recorded ratios |
| Experiment isolation | Independently verified for exercised case | G09 cannot resolve a foreign experiment's measurement ID |
| Analyte/component and stage isolation | Contradicted by implementation | D01/D02 produce a verified result from a wrong analyte or changed stage |
| Sample coherence | Partially verified; contradicted at boundaries | G02 blocks distinct linked samples within one stage; D03/D05/D06 bypass other identity checks |
| Analytical method compatibility | Partially verified | G03 blocks within-stage mixed methods; D04 lacks cross-stage qualification |
| Basis and dilution | Independently verified for exercised cases | G04: `[2×10,22]` → mean 21, SD √2, SEM 1; G05 blocks unspecified DF 10 |
| Compatible/incompatible units | Independently verified for exercised cases | G07: 40 ppm and 42000 ppb → mean 41 ppm; G08 blocks ppm versus µmol/m². Density assumptions remain conditional |
| Zero, missing, qualified, LOD/LOQ, invalid and excluded results | Independently verified for normal representations tested | N02/N03/G06 and suite 63/107. Qualified nonnumeric rows remain omitted, not zeroed. Inconsistent imported metadata not exhaustively assessed |
| Sample SD, SE/SEM and single observations | Independently verified | N01 `[0,2,4]`: mean 2, sample SD 2, SEM `2/√3`; singleton 0 has null SD/SEM; journey n=2 gives SD √0.5 and SEM 0.5 |
| Numerical precision | Contradicted for derived synthesis values | D07: `1e-8 ×10` becomes 0; ΔC also rounds at six decimal places |
| Trials versus analytical replicates | Partially verified | Four identified trials, each with two analytical replicates. IDs do not establish actual experimental independence |
| Pre-aggregated versus pooled statistics | Independently verified for selected comparison | C02 yields unweighted 15 from means 10 (n=2) and 20 (n=10), explicitly labeled unweighted; not a pooled mean |
| Quantity/method/basis/uncertainty comparison | Partially verified | Quantity/unit blocking, notices and SD/SEM scaling exercised; heterogeneous comparisons lack independent scientific approval |
| Recorded versus derived results | Independently verified for exercised paths | External loading/deposition/ratio remain recorded; statistical projections derived; deferred models off |
| Fifteen-step research workflow | Partially verified | All fifteen store/domain steps pass; browser covers a subset. No complete timed manual UI journey |
| JSON relationships, material history, report freeze | Independently verified for tested fixtures | P01, journey 14–15, suite 59/67/97/111; browser locked view and drift banner |
| ZIP integrity / restoration | Integrity verified; full ZIP restore not implemented | P02 verifies 40 entries and CRC/manifest lengths. Full workspace restoration uses JSON |
| CSV precision, signed numbers, identifiers, units, injection | Independently verified for tested fixtures | P03 and suite 64/110/116 preserve stored `1.847293123456789`, `-0.54`, IDs and protected text; derived rounding is separate |
| Migration and calculation provenance | Partially verified | Tests 59/97/111 pass; current JSON round trip independently exercised; not all real historical archives available |
| M-01–M-04 definitions/deferred status | Independently verified | Exact Phase 10.3 register; scientific validity unapproved |
| Excel superiority / researcher acceptance | Blocked by missing comparative evidence | No practicing-researcher sessions, timings or satisfaction observations supplied or invented |

## 4. Confirmed Phase 10.3 corrections

| Added test | Source | Verified scope |
| --- | --- | --- |
| 112 | `src/tests/workbench.test.ts:7987` | Demo UPT-04 auto-discovery gives `200.2 →94.6`, ΔC 105.6; within-stage sample/method blocks. Independent G02/G03 confirm those branches |
| 113 | `src/tests/workbench.test.ts:8129` | Canonical Trial 1 anchor survives archive/reorder; planned ratio remains separate. Test title mentions deletion but its assertions cover archive/reorder; T01 adds surviving-trial removal evidence |
| 114 | `src/tests/workbench.test.ts:8202` | Zero-valued uncertainty scaling and comparison disclosures. Independent C01 confirms 50 ppb SD →0.05 ppm and 25 ppb SEM →0.025 ppm at value zero |
| 115 | `src/tests/workbench.test.ts:8275` | Bracket/hydrate-dot formula search and catalog cardinality |
| 116 | `src/tests/workbench.test.ts:8310` | Signed/full-precision CSV and method/aggregation/uncertainty metadata; P03 independently confirms stored precision and injection protection |

The summary strip, association controls and sample/method badges exist in source; browser inspection confirms the trial strip and per-component association controls. Universal safe aggregation remains contradicted by the cases below.

## 5. New application defects and priorities

Independent result: **26 cases, 19 pass, seven fail**. The original suite was unchanged. The failures map to five correction items; expected blocking behavior is an independent scientific review expectation.

| ID / severity | Deterministic reproduction / actual result | Source and focused correction |
| --- | --- | --- |
| F-01 / **P0** | D01 links Cu Final=40 to Pt Initial=100. D02 changes a linked Final's actual source stage to Initial. Both still emit Pt **verified ΔC=60 ppm**, stages ready | `synthesisWorksheetEngine.ts:1235-1238` accepts explicit IDs without checking current analyte/stage; projection at 1346-1347 substitutes target context. UI `BatchSynthesisWorkspace.tsx:4232-4234` exposes Show All Analytes; 4373-4407 persists checked IDs without analyte rejection. Revalidate ownership/analyte/stage whenever resolving links, including after metadata edits |
| F-02 / **P0** | D03 pairs Initial SAMPLE-A=100 and Final SAMPLE-B=40, yielding verified ΔC 60. D05 reproduces this without explicit IDs when the anchor has no matching final reading | `synthesisWorksheetEngine.ts:1258-1266` narrows only when anchor matches exist; 1885-1917 subtracts individually ready stages without cross-stage sample validation. Fail closed on absent anchor matches and validate initial/final sample coherence |
| F-03 / **P0** | D06 combines linked SAMPLE-A Final=40 and unrelated unlinked UNRELATED-B Final=80: **mean 60, ready, n=2** | `synthesisWorksheetEngine.ts:1563-1604`: one known linked sample suppresses the fallback identity check on other rows. Resolve every candidate identity; one linked row cannot establish another row's coherence |
| F-04 / **P1** | D04 uses ICP-OES Initial and Flame AAS Final. ΔC 60 is called verified with no method qualification | `synthesisWorksheetEngine.ts:1885-1917`. Block or require explicit reviewed cross-method compatibility and carry its qualification into results/reports. Different methods are not automatically invalid but require justification |
| F-05 / **P1** | D07 explicitly diluted `1e-8` with DF 10: expected `1e-7`; observed initial mean and ΔC **0** | `synthesisWorksheetEngine.ts:1318-1319`, 1901-1914 round to six decimals; pH also rounds to four at 1858. Retain calculation/export precision; round presentation only |

P0 here means critically misleading derived results under the requested severity definition. The cases do not demonstrate raw-data destruction; the false scientific attribution is itself release-blocking.

Additional **P2** findings: protocol gaps (§9), and `docs/USER_GUIDE.md:89` calls JSON backups checksum-validated although `serializeWorkspaceBackup` / `parseWorkspaceBackup` and the envelope expose structural validation, not a checksum. ZIP CRC is separate. **P3:** README still says 97 tests, despite 116 being present. No broad corrections were implemented.

## 6. End-to-end workflow findings

The independent journey uses actual store/domain APIs and starts from a blank experiment. It assigns support/Pt precursor snapshots, adds Cu, records a 292 m²/g lot override, creates four trials and four survey rows, enters 32 analytical readings (two replicates ×two stages ×two metals ×four trials), associates stable IDs, checks eight trial/component rows, enters explicitly synthetic externally supplied loading/deposition/ratio results, inspects 64 consolidated rows, compares four Pt means, generates a pH SVG, finalizes a report, edits live input and restores JSON.

Hand expectations before the live edit: initial `[100,101]`, `[110,111]`, etc.; final `[40,41]`, `[50,51]`, etc. Each ΔC=60 ppm, sample SD=√0.5, SEM=0.5. A live reading changed to 999 changes live results but not the finalized projection, including after JSON restoration. Trial/component/source/snapshot/report IDs survive.

Browser observations: blank creation opens Survey Data; Planning contains Materials and Trials sections, material selectors, lot override, extra component controls and per-component association buttons. The restored finalized view displays catalog BET 330 separately from lot BET 292, Pt/Cu components, a locked snapshot and a visible live-drift banner. This is partial UI evidence, not a complete manual journey.

Workflow still traverses separate Survey, Analytical, Planning and Report views. Authoritative analytical readings project into summaries without a second result store, but explicit trial/component associations and external-result transfers remain necessary. M-01–M-04 calculations still occur externally. Human entry/transfer/navigation counts and completion time were not measured; neither were terminology comprehension, satisfaction or voluntary choice. No productivity improvement is inferred from scripted operations.

## 7. Persistence and export findings

- P01 and journey restoration preserve tested IDs, values, qualifiers, bases and snapshot content. Normalization can add optional null/undefined fields without changing scientific content.
- Finalized results remain frozen after live edits and restoration; browser confirms the locked version and drift notice. Existing suite cases cover cross-experiment snapshot isolation and historical engine provenance.
- P02 extracts all 40 ZIP entries with CRC checks and validates manifest byte lengths; journey ZIP has 19 entries. Research ZIP lacks a complete workspace backup envelope and is not accepted by the JSON-only restore UI (`WorkspaceTransferModal.tsx:193-213`). Use full JSON for restoration.
- CSV preserves tested stored full-precision values and negatives. Representative formula-trigger text is neutralized; additional triggers have regression coverage. IDs/units and qualifier/limit exports are covered in the tested paths, not certified for every downstream consumer.
- CSV cannot recover digits already lost in projection (F-05). JSON schema validation is not a cryptographic checksum/signature. Real archives and every historical migration combination remain outside the independent evidence set.

## 8. Deferred models and original Excel evidence

Exact M-01–M-04 definitions are now available in the Phase 10.3 register at lines 56–59. They remain deferred; stored external results are not implemented dosing/loading models. See `DEFERRED_MODEL_REVIEW_PLAN.md` for inputs, outputs, assumptions, dependencies, priorities and review requirements.

The user opened the original **SEA Synthesis Template Rev 7.5.xlsm** in a connected Excel session. Seven visible sheets were observed: Summary Data, Bimetallic Template, Sheet1, Bimetallic Template(n1), Precursors, Elements and Support Batch. Localized formulas/values and relevant number formats were read without changing cells, refreshing data or running macros. The raw-workbook access limitation is resolved; the repository PDF is supplemental evidence only.

Reference concerns requiring scientific review:

1. `Bimetallic Template(n1)!AS21` uses ΔC×AK17/1000; AK17 reads planned O44=1000 mL, while actual Trial 1 R44=900 mL. The physical volume convention must be settled.
2. Trial 3 `AS39:AS41` uses shared AK17; `AP42:AP44` uses Trial 1 deposited masses AS21:AS23 and support mass R43 in its denominator, while Trial 3 surface-density formulas use T43. This is a cross-trial-reference concern, not a tested input-change scenario.
3. `AH24` scales mg/molar-mass by `10^3`, giving a µmol quantity numerically, but `AI24` says `(mmole/m2)`.
4. `AP24` stores a fraction displayed as `0.00%`; a future app contract must distinguish fraction from percent-number storage.
5. Trial `AS25` uses primary/secondary (`AH24/AH25`), whereas Summary Data `O2` uses secondary/primary (`L2/K2`). M-04 needs explicit orientation.
6. Summary Data B2:Q4 currently contains #REF! from INDIRECT references to sheets absent in observed metadata. Such outputs are not numerical reference truth.

These workbook findings are separate from application defects. No workbook repair was performed. UDF/VBA source (`GetUnits`, `GetNextParam`), all named-range definitions, external links and historical successful runs were not exhaustively inspected. An original workbook is stronger lineage evidence, not a substitute for an approved scientific specification.

## 9. Comparative acceptance protocol

The protocol usefully requires identical datasets, alternating tool order, ≥2 practicing researchers, error injections, isolation, traceability, frozen reports and CSV checks. It separates software verification (A), scientific validation (B) and actual researcher acceptance (C). Its static “Gate A Verified” label is contradicted by the open findings.

| Measure | Existing coverage | Necessary improvement |
| --- | --- | --- |
| Time | Setup T1–T3 and lookup T6 | Time all tasks, total workflow, external calculations and recovery; include incomplete tasks |
| Entries | Formula edits / duplicate analytical input | Count total raw, metadata and derived-result entries |
| Transfers | Indirect duplicate-entry measure | Count copy/paste/import/external-calculator transfers with source/destination |
| Navigation | No defined metric | Define and count workspace/tab/modal transitions |
| Consistency | Isolation, immutability, CSV | Add JSON-restored ID/link/value/qualifier/basis reconciliation |
| Traceability | Source lookup / historical report | Require method, stage, sample, units, basis, provenance and exclusions per result |
| Missing calculations | External-model acknowledgement | Record dependence, time and blocked tasks; partial scope is not full parity |
| Error recovery | Error injection / incident count | Add detection/recovery time, undo outcome and residual inconsistencies |
| Satisfaction / preference | Not explicitly measured | Collect neutral post-task ratings and reasons from actual researchers |
| Validation levels | Gate B combines numerical and scientific approval | Record B1 numerical/unit agreement separately from B2 physical assumptions/method suitability and supervisor approval |

Clarify M8's “bit-for-bit decimal” fidelity by distinguishing CSV token strings, parsed numeric values and consumer display/import behavior. Freeze dataset, artifact, workbook identity, expected outcomes, tolerances and allowed assistance before execution. No replacement acceptance or satisfaction ratings are asserted here.

## 10. Actual automated verification

### Complete automated test suite

**PASS, 116/116**, zero failed/skipped/cancelled; reported duration 39689.8018 ms. Cached tsx 4.23.15 ran `--test src/tests/workbench.test.ts`, the same runner command documented as `npx tsx --test ...`. See `verification/automated-tests.log`.

### TypeScript checks

**PASS, exit 0:** `node node_modules/typescript/bin/tsc --noEmit`. No diagnostics; `typescript.log`. An initial `.cmd` invocation was a harness path error because Bun creates `.exe` shims; corrected without source edits.

### ESLint

**PASS, exit 0:** `npm run lint` → `eslint .`; `eslint.log`. Build skips lint internally, so this separate run was necessary.

### Production build

**PASS, exit 0:** final `npm run build`, after closing the dev server; `production-build-final.log`. Static routes generated; `/` first-load JS approximately 632 kB. No deployment performed.

Earlier harness outcomes are retained: an overlapping dev/build cache caused `Invariant: no direct app page entry found for /_not-found` (`production-build.log`); a separate source copy using a dependency junction built with exit 0 but an EPERM standalone symlink warning (`production-build-isolated.log`). The final build used the actual isolated dependency directory and no competing server and completed cleanly. These setup outcomes are not application defects.

### Independent numerical/integrity probes

**FAIL: 19/26 pass; D01–D07 fail**, mapping to F-01–F-05. See `independent-probes.ts`, `.json`, `.log`. Original application tests were not changed.

### Synthetic workflow

**PASS: all fifteen store/domain steps**, `synthetic-journey.ts`, `.json`, `.log` and generated artifacts. This is software evidence, not a human acceptance study.

### Browser verification

**PARTIAL PASS:** disposable Chromium on `http://127.0.0.1:3103`, not production or the user's normal profile. Creation/planning/trial controls, backup validation and restored locked-report rendering observed. Initial console error was a favicon 404; no application exception observed in the checked restored report. Full manual UI/print/figure coverage remains unverified.

A draft harness backup incorrectly included UI state. It was corrected to workspace-data fields. The final browser fixture was loaded directly into disposable storage and reloaded; therefore the browser evidence is not a complete final UI import cycle. Full parser/store restoration passed independently. Harness corrections were not counted as product defects.

## 11. Files created/updated and limits

Updated the three requested reports and delivered evidence under `outputs/verification/`. Repository copies are under `D:\sea-workbench\docs\`. Old synchronization evidence remains explicitly historical. Browser/server processes started for testing were closed. Excel remains open with its ChatGPT pane; no workbook edit occurred.

Not established: actual researcher acceptance, signed method/model approval, historical reference-run validation, exhaustive workbook internals, every migration state or full manual browser/print verification. This review is targeted independent evidence, not exhaustive proof.

## 12. Shortest responsible next action

Fix F-01–F-03 first, then F-04/F-05; preserve the independent blocking/precision expectations. Rerun those cases and relevant regression/workflow checks on the exact corrected artifact. Resolve scientific/workbook conventions with the researcher/supervisor, then execute the improved comparative protocol. Do not copy suspect Excel references as scientific truth.

No new workspace, AI feature, catalog expansion, replacement spreadsheet engine, speculative model or unrelated redesign is needed to clear the demonstrated software blockers.

**Final decision: NO-GO — critical corrections required.**
