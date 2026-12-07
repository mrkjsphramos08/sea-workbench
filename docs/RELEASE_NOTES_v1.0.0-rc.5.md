# SEA Workbench 1.0.0-rc.5

2026-12-07 (Asia/Manila). Researcher acceptance candidate; not a scientifically validated stable release or full Excel replacement.

Application `1.0.0-rc.5`; calculation engine `1.0.0-rc.5-phase10.4b-r1`; workspace/experiment schema `7.0.0`. The calculation revision identifies release compatibility, native-risk eligibility and provenance handling around the verified Phase 10.4B equations. It does not introduce new equations.

## What changed

- Preserved bounded M-01 support sizing/SL, M-02 elemental solid/stock and nominal offered-density preparation, qualified M-03 depletion/weight loading, and M-04 explicit molar/mass composition. Variable aliquots, actual quantities, source links, BET refinement and recorded values retain their existing meanings.
- Added element-specific native-metal conclusions and evidence in existing trial Results and survey sampling details. Unknown is the default. Supported negligible contribution or documented absence needs a nonempty evidence source for an at-risk support; known risk blocks attribution even on an otherwise unflagged support. Apparent removal remains available. Text records evidence; the software cannot establish whether that evidence is scientifically adequate.
- Added visible surface-density units, labelled calculated concentration, and made the reference ratio visibly calculated rather than accepting ignored edits. Corrected the stale disabled-model notice, hard-coded worksheet schema label and in-app guide scope. Existing numerical grids, clipboard and keyboard flows remain.
- Added a necessary major serialization boundary: an older schema-6 reader accepts arbitrary 6.x minor labels and can discard survey boundary metadata/replace captured atomic masses. Schema 7 makes it reject the new file. RC.5 imports published legacy schemas 1.0.0–6.0.0 and rejects unsupported future/malformed versions at envelope, workspace and live-experiment levels. Optional fields are not fabricated. Do not downgrade a backup's version label.
- Frozen RC.4 and Phase 10.3.1 contexts retain their old capabilities; Phase 10.4B snapshots retain M-01–M-04 and their captured engine provenance. RC.5 snapshots capture the new revision. No historical identifiers/payloads are rewritten.
- Separated dependency-junction failures from standalone packaging and Vercel compatibility. The same-drive physical dependency procedure needs no administrator or security-policy changes. IBM Plex Sans now requests the same family's variable face, avoiding Google's extensionless static-instance URL failure in the installed Next font loader; typography weights and the Mono configuration stay as before.

## Verification and acceptance

The [current readiness gate](RC5_READINESS_GATE.md) and [consolidation report](RC5_RELEASE_CONSOLIDATION_REPORT.md) own the final results and packaging limits. Regression inventory: 234 tests, 219 passing and 15 explicit skips; 84 reference rows remain 69 passed, 13 unsupported, 2 deferred. The source manifest is [RC5_TESTED_SOURCE.json](RC5_TESTED_SOURCE.json); reproduce it with `python scripts/release_manifest.py --check docs/RC5_TESTED_SOURCE.json`.

Start with the [quick laboratory guide](RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md), compare the same authorized experiment in Excel and Workbench, and record time, entries/transfers, numerical differences, errors/recovery and preference in the [comparative protocol](EXCEL_COMPARATIVE_ACCEPTANCE_PROTOCOL.md). Observations and sign-offs remain blank until performed.

## Bounded limitations

- Unsupported reference rows: M02-07/08/09 (whole-precursor targets), M02-14 (precursor-molar stock), M02-18 (retained-target inversion), M02-19 (non-dilute/overdetermined solvers), M03-04/05/06/07/09 (general volume/source/sink ledgers), M04-15 (external-scalar automatic reuse), REC-15 (digestion/native-content correction).
- Deferred: M03-22 and M04-16, full covariance-aware uptake/ratio uncertainty. Skips are not passes.
- No M-05–M-07, catalyst digestion, native-metal subtraction, unsupported sequential aggregates, AI, catalog expansion or new workspace.
- Inferred uptake is conditional solution depletion, not directly measured recovered-solid composition or proof of mechanism. Multimetal allocation remains proposed laboratory practice. Actual method/historical validation, supervisor approval and comparative researcher acceptance are not established.
- No push or deployment is authorized by this release. Platform deployment status is stated separately in the gate; a successful local build alone does not certify Vercel packaging.
