# RC.5 import integrity hotfix — 2026-12-07

Baseline: `9bf442a3e6f69be3f147f60db1ef31e05e9d7d5f`.

The saved synthetic hosted-smoke fixture was accepted as a valid schema-7
backup, despite missing `tags`, `observations`, support `poreVolume`, and
material-snapshot `capturedAt`. Reading those fields reproduced the four
reported `length`, `filter`, `value`, and `slice` runtime errors. Replacement
was whole-workspace, not partial; the error happened after acceptance.
Migration could also normalize malformed numeric/collection fields rather
than reporting them, so acceptance did not guarantee integrity.

The correction validates raw core experiment, material, snapshot, worksheet,
survey and analytical records before migration. Diagnostics identify the
offending path. It checks quantity containers, provenance, quality metadata,
unique identities, snapshot identity/kind, component relationships, and
session-local ownership. Migration receives a copy, and migration failures
return a rejected result. The store replacement boundary validates again
before writing storage or changing state, protecting callers outside the
backup dialog as well.

Null scientific quantities remain valid, including unknown BET/pore volume
and unmeasured concentrations. Existing schema-1–6 migrations remain in use:
known later-added fields may be absent in legacy records, while malformed
supplied structures are rejected. Existing migration still binds session
owner UUIDs to their containing experiment (including application-generated
demo records with a pre-assignment UUID). Deleted analytical/material links
can remain unresolved; they are preserved and existing scientific guards
block unsupported derivations instead of guessing replacement links.
Frozen historical payloads are not rewritten or upgraded by this correction.

Verification:

- 30 new focused regressions: 27 invalid-input cases, mixed-workspace atomic
  rejection, generated/blank/null-valued backup compatibility and frozen
  preservation, and unresolved analytical-link preservation.
- Each invalid-input case verifies no input mutation, no store mutation,
  and zero writes to existing persisted workspace bytes.
- Full suite: 264 tests, 249 passed, 15 existing explicit skips, zero failed.
- Existing schema-1–6, scientific reference, historical-report and export
  regressions remain intact. Previously generated seven-experiment schema-7
  browser backup and schema-6 predecessor also validate successfully.
- TypeScript and ESLint verification; production-platform build and hosted
  observations are recorded in the deployment receipt outside the source tree.

Scope is the demonstrated import integrity boundary, not an exhaustive
validator for every historical payload or optional plotting configuration.
Previously accepted incomplete hand-written backups require repair from a
complete backup; the hotfix does not invent missing scientific metadata.
Application, engine and schema versions remain RC.5 / RC.5-phase10.4b-r1 / 7.0.0.
Scientific equations, migrations, scientific model contracts, and historical
report implementation are unchanged. No dependencies or Vercel settings change.

Deploy only to `preview/rc5-researcher-acceptance`. Do not promote to production.
Exact tested inputs: `RC5_IMPORT_HOTFIX_TESTED_SOURCE.json`; the original
`RC5_TESTED_SOURCE.json` remains the historical baseline manifest.
