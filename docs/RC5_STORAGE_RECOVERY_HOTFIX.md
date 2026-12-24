# RC.5 stored-workspace recovery correction

Baseline: `889f1192ce5b443138264d5e946e72e38ac18300`.

The researcher preview displayed the same large error on every tab because
the shared loader rejected an incomplete synthetic workspace retained from
the earlier hosted smoke test. The server deployment was healthy. Loading
fallback demo records correctly avoided an immediate storage write, but
manual save and later autosave could overwrite the rejected original. A
synthetic reproduction confirmed manual save returned success, performed
two writes, and replaced the original bytes.

The correction keeps recovery state outside serialized scientific data.
Autosave (including an already pending callback) and manual save are blocked
while recovery is required. The backup dialog exports the preserved original
JSON unchanged instead of exporting the fallback demo as if it were the
saved workspace. A concise global message explains that the demos are temporary
and directs the researcher to restore a complete backup.

Validated replacement must persist successfully before the active store or
recovery state changes. A quota failure preserves both; the existing dialog
reports that failure. A successful restore clears recovery state and resumes
ordinary saving. Strict import validation, scientific models, schema, engine
versions, migrations and historical report behavior are unchanged.

Verification: eight new regression cases cover malformed JSON, incomplete
records, future schemas, pending autosave, inaccessible storage, failed
restore, successful restore and ordinary valid storage. The full suite has
272 tests: 257 passed, 15 existing explicit skips, zero failures. TypeScript
and lint checks pass. Hosted deployment and the synthetic test-workspace
restoration are recorded in `outputs/rc5-preview-recovery` in the evidence
workspace. No real laboratory records are involved.

The correction does not invent missing scientific metadata or relax JSON
validation. Existing incomplete records still require an explicit repaired
or complete backup. Only the known synthetic smoke-test workspace is eligible
for the local test-data repair used during verification.

Deploy to the existing researcher preview branch only. Merge into production
`main` requires the user's separate decision after reviewing the preview.
Tested source inputs are recorded in `RC5_STORAGE_RECOVERY_TESTED_SOURCE.json`.
