# SEA Workbench vs. Excel Rev 7.5 — Comparative Acceptance Protocol

**Protocol Version:** `1.2` (RC.5 target; no acceptance observations populated)  
**Target Software Baseline:** SEA Workbench `v1.0.0-rc.5` (Calculation Engine `1.0.0-rc.5-phase10.4b-r1`, Workspace Schema `7.0.0`)  
**Reference Benchmark:** `SEA Synthesis Template Rev 7.5.xlsm`  
**Governance Principle:** *No claim that SEA Workbench is superior to or ready to fully replace Excel Rev 7.5 shall be made prior to executing and recording this comparative test with practicing SEA researchers.*

---

Use the [quick acceptance guide](RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md) for the first actual laboratory workflow, including preparation, sampling, BET refinement and the bounded model outputs. The dataset below provides additional edge-case coverage. A first session does not replace the protocol’s proposed multi-evaluator study or method sign-off.

## 1. Separation of Verification, Scientific Validation, and Researcher Acceptance

To maintain strict scientific rigor, acceptance is divided into **separate evidence gates**. Passing one gate never substitutes for another:

| Gate | Question Answered | Responsible Role | Evidence Required | Current Status |
|---|---|---|---|---|
| **Gate A — Software Verification** | Does SEA Workbench execute its implemented data structures, guardrails, descriptive statistics, exports, and snapshot immutability deterministically without software bugs? | Software / Research Engineer | Automated unit & regression suite (`src/tests/workbench.test.ts`), TypeScript & ESLint clean builds, end-to-end browser verification | **Requires dated verification of the exact tested artifact; see RC5_READINESS_GATE.md** |
| **Gate B1 — Independent Numerical Validation** | Are any proposed forward/reverse SEA calculation models (M-01 to M-04 in `SCIENTIFIC_READINESS_ASSESSMENT_PHASE_10_3.md`) mathematically exact, unit-consistent, and aligned with laboratory conventions (e.g., total-catalyst vs. support-only $\text{wt\%}$, hydration state)? | Principal Investigator / SEA Domain Specialist | Independent hand/reference calculations checked against $\ge 10$ historical SEA runs & peer-reviewed benchmarks with signed equation approval | **Historical/method validation pending**; bounded M-01–M-04 software implemented with 69/84 passing synthetic reference rows, 13 unsupported and 2 deferred |
| **Gate B2 — Scientific Method Approval** | Are the physical assumptions, analytical compatibility, actual volume/mass, loading basis and ratio conventions suitable for this laboratory workflow? | Primary Researcher + SEA Supervisor / Analytical Specialist | Signed scientific specification and method-suitability review, separate from numerical agreement | **Pending** |
| **Gate C — Researcher Comparative Acceptance** | When practicing SEA researchers execute realistic end-to-end laboratory workflows on identical data in both Excel Rev 7.5 and SEA Workbench, does SEA Workbench achieve acceptable task efficiency, lower error rate, and higher traceability? | $\ge 2$ Practicing SEA Researchers (independent of software author) | Completed side-by-side protocol log (§4–§5) using identical test dataset | **Ready to Execute** |

---

## 2. Standardized Comparative Test Dataset

Both **Excel Rev 7.5** and **SEA Workbench** must be tested using the **exact same authorized actual, anonymized historical or approved synthetic dataset** containing all realistic edge cases encountered in SEA catalysis research:

1. **System 1 (Monometallic Benchmark):** `Pt / SiO2 (Aerosil 300)` using `[Pt(NH3)4](NO3)2` (tested via bench query `Pt(NH3)4(NO3)2`), with a lot-specific BET surface area override (`292.0 m²/g` vs. catalog `300.0 m²/g`).
2. **System 2 (Bimetallic Co-SEA):** `Co-Cu / SiO2 (Aerosil 300)` using `[Co(NH3)6]Cl3` and `Cu(NO3)2·3H2O` (explicitly verifying reagent-bottle hydration state vs. Excel Rev 7.5 `Cu(NO3)2.6H2O`).
3. **Trial Structure ($\ge 4$ Trials):** Four synthesis trials under System 2 (exceeding Excel Rev 7.5's fixed 3-trial template block), including:
   - Trial 1: Standard baseline run (`pHi = 10.80`, `pHf = 10.26`, yielding negative $\Delta\text{pH} = -0.54$).
   - Trial 2: Structural duplicate of Trial 1 (verifying zero carry-over of Trial 1 measured values).
   - Trial 3: Mixed analytical conditions containing one diluted aliquot (`DF = 10`, `as_measured_diluted`), one already-corrected reading (`already_dilution_corrected`), one `<LOD` censored replicate (`<0.05 ppm`), and one user-excluded contaminated vial.
   - Trial 4: Archival test (archive Trial 1 or Trial 2, verify remaining trials retain strictly isolated results) + intentional error-injection check (attempting to average incompatible units `ppm` vs. `µmol/m²`, ambiguous basis `unspecified` with `DF = 10`, mixed methods `ICP-OES` vs. `Flame AAS`, and two distinct sample IDs `SAMP-A` vs. `SAMP-B`).
4. **Reporting & Export Deliverable:** One finalized laboratory report locked to a snapshot, followed by a post-finalization edit on Trial 3 to verify historical lock integrity, plus CSV export imported cleanly into Excel/Python/R.

---

## 3. Standardized Execution Sequence (Both Tools)

Each evaluator runs the following 8 tasks in **Excel Rev 7.5** and in **SEA Workbench** (alternating tool order across evaluators to reduce learning-order bias):

1. **Task T1 — Experiment & Material Setup:** Configure System 1 and System 2, assign support lot BET override, select precursors, and verify catalyst identity label.
2. **Task T2 — Multi-Component Configuration:** Add a 2nd and 3rd metal component without residual `0` or `#N/A` display artifacts.
3. **Task T3 — Multi-Trial Creation & Archival:** Create 4 trials, duplicate Trial 1 structure cleanly, archive 1 trial, and confirm Trial 2–4 data isolation.
4. **Task T4 — Analytical Data Entry & Association:** Enter Initial/Final ICP-OES replicates (including diluted, corrected, `<LOD`, and excluded rows) and link them to the target Trial and Metal Component.
5. **Task T5 — Guardrail & Error-Injection Stress Test:** Introduce (a) mixed units, (b) ambiguous dilution basis, (c) mixed `ICP-OES` + `Flame AAS` methods, and (d) distinct sample IDs in the same stage; record whether each tool prevents silent erroneous averaging.
6. **Task T6 — Cross-Experiment Summary Lookup & Filtering:** Filter all recorded/derived results by metal (`Cu`), support lot, and review status, then jump directly to the underlying ICP-OES measurement.
7. **Task T7 — Cross-Trial Comparison:** Select compatible results across System 1 and System 2, inspect descriptive summary stats and comparability warnings (different supports/methods/aggregation levels), and attempt an invalid comparison (e.g., `wt%` vs. `ppm`).
8. **Task T8 — Archival Snapshot, Finalized Report & CSV Export Round-Trip:** Finalize a report, modify a live measurement afterward to verify immutability, export CSV, and open the CSV in Excel/Python to verify full numeric precision, intact negative values (`-0.54`), and safe handling of leading `=`/`+`/`@` characters.

---

## 4. Objective Comparative Metrics Table

Record observed values for each evaluator without cherry-picking:

| Metric ID | Measurement Metric | Unit / Scale | Excel Rev 7.5 Observed | SEA Workbench Observed | Acceptance Threshold for SEA Workbench |
|---|---|---|---|---|---|
| **M1** | Total setup time (Tasks T1–T3) | Minutes | `[record]` | `[record]` | $\le$ Excel Rev 7.5 time (or within $+15\%$ with zero structural formula edits) |
| **M2** | Manual formula edits required to add a 3rd metal or 4th trial | Count | `[record]` | `[record]` | `0` manual formula/cell-reference edits |
| **M3** | Duplicate data re-entry count (same raw ICP value typed $>1$ time) | Count | `[record]` | `[record]` | `0` duplicate manual entries of authoritative analytical rows |
| **M4** | Silent error prevention rate on T5 error injections (5 cases: `<LOD`, mixed units, ambiguous DF basis, mixed methods, distinct samples) | `%` (of 5) | `[record]` | `[record]` | `100%` (`5 / 5`) blocked or explicitly qualified with zero silent coercion |
| **M5** | Cross-trial isolation fidelity after renaming/archiving/reordering Trial 1 | Pass / Fail | `[record]` | `[record]` | `Pass` (`0` leaked scalar values or broken cross-tab links) |
| **M6** | Time to locate & open source ICP measurement from cross-experiment summary (T6) | Seconds | `[record]` | `[record]` | $\le 15\text{ s}$ via direct source link |
| **M7** | Historical finalized report immutability after subsequent live edits (T8) | Pass / Fail | `[record]` | `[record]` | `Pass` (archived report unchanged; live drift visibly flagged) |
| **M8** | Export round-trip numeric fidelity (full precision + negative $\Delta\text{pH}$ + formula-injection safety) | Pass / Fail | `[record]` | `[record]` | `Pass` (exact bit-for-bit decimal preservation on re-import) |
| **M9** | Unresolved workflow friction / blocker incidents logged by evaluator | Count + Severity | `[record]` | `[record]` | `0` Critical blockers in implemented scope (note unsupported/deferred model branches separately) |

---

## 5. Acceptance Decision Criteria

- **Partial Workflow Acceptance (Data Management, Analysis & Reporting):** Achieved if **Gate A** passes and **Gate C** meets all thresholds M2–M9 while researchers explicitly acknowledge that forward/reverse synthesis dosing & loading calculations (M-01–M-04) are still run externally until Gate B sign-off.
- **Full Excel Rev 7.5 Replacement Acceptance:** Achieved **only** when **Gate A** (software verification), **Gates B1 and B2** (independent numerical validation and scientific method approval of M-01–M-04), and **Gate C** (comparative researcher acceptance across all metrics M1–M9) are all documented and signed off.
- **Remediation Trigger:** Any `Fail` on M4, M5, M7, or M8, or any Critical workflow blocker in M9, blocks replacement approval and opens a targeted defect ticket prior to release promotion.

---

## 6. Evaluator Sign-Off Template

```text
Dataset Identifier: ______________________________   Date: ______________
Evaluator Name & Role: ___________________________   Tool Order: [ ] Excel first  [ ] SEA Workbench first
Gate A Verified Commit / Working-Tree Manifest: __________________ (attach execution evidence)
Gate B1 Numerical Validation:        [ ] Pending  [ ] Passed (attach reference values, tolerances and results)
Gate B2 Scientific Method Approval:  [ ] Pending  [ ] M-01..M-04 approved (attach qualified sign-off)
Gate C Recommendation:               [ ] Accept for Data/Reporting  [ ] Accept for Full Excel Replacement  [ ] Hold (see defects)
Key Observations / Remaining Friction:
_________________________________________________________________________
```


## 7. Additional measurable criteria (Phase 10.3.1)

Record the following per evaluator, per tool and per task. Leave observations blank until actual sessions occur. Predeclare the approved dataset, commit/working-tree manifest, workbook identity, expected values, tolerances, training, permitted assistance and task order. A blocked or incomplete task is recorded as such and included in the outcome; do not exclude it from timing summaries.

| ID | Measure and counting rule | Unit | Excel observed | SEA observed | Acceptance rule |
| --- | --- | --- | --- | --- | --- |
| M10 | All T1–T8 tasks and total workflow elapsed time, including external calculations and recovery; report completed/blocked status | seconds/task and total | [record] | [record] | Preagree task/whole-workflow limits before sessions; full replacement cannot omit unfinished tasks |
| M11 | All manually entered data and metadata fields; distinguish raw readings, metadata and externally computed results | entries/task | [record] | [record] | Report totals and duplicate entries; preserve M3 zero duplicate authoritative-reading criterion |
| M12 | Each manual transfer action between tools/views (copy/paste, retyping, file import/export); record source and destination | actions/task | [record] | [record] | Preagree limits; external model transfers remain explicit dependencies |
| M13 | Time spent calculating required quantities outside the tool | seconds/task | [record] | [record] | Include in M10; no full replacement claim with unvalidated essential models |
| M14 | Each change of primary workspace, nested tab and opening/closing a modal, separately tallied | transitions/task | [record] | [record] | Use the same counting rules for both tools; compare observed totals |
| M15 | Time from injected error to detection; time from detection to corrected/recovered state; undo/rollback success and remaining inconsistencies | seconds and pass/fail | [record] | [record] | All critical errors detected and recovered with no silent residual corruption |
| M16 | Full JSON restoration: experiment/trial/component/sample/source IDs and links, values, units, basis, qualifiers/limits, recorded results, snapshots and historical provenance | pass/fail with differences | [record] | [record] | No unexplained scientific content or relationship changes; JSON validation is structural, not a checksum |
| M17 | Post-task ease and confidence ratings (1–5), preferred tool (Excel/SEA/no preference), reasons and remaining blockers | actual ratings and text | [record] | [record] | Report every evaluator; partial acceptance requires an explicit voluntary preference for the stated scope, not an invented average |

CSV fidelity checks distinguish serialized token strings, parsed numerical values and consumer-specific display/import precision. Verify full available binary64 numeric fidelity and safe text handling; do not equate displayed decimals with measurement significance or promise arbitrary decimal precision.

Partial workflow acceptance requires Gate A plus actual Gate C outcomes for its declared scope, including these added measurements and the existing critical pass/fail criteria. Full replacement additionally requires B1 and B2 sign-off, all essential calculations, and complete-workflow comparative acceptance. No blank metric counts as passed.
