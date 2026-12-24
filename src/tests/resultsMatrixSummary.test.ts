import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBetRevisionTimeline,
  buildTrialAnalyticalFilterToken,
  computeColumnMeanSd,
  computeRemovalPct,
} from '../domain/synthesis/resultsMatrixSummary';
import type { ExperimentSnapshot } from '../domain/models/types';

test('computeColumnMeanSd returns null mean and SD when n = 0', () => {
  const res = computeColumnMeanSd([null, undefined, Number.NaN], 'mg');
  assert.equal(res.n, 0);
  assert.equal(res.mean, null);
  assert.equal(res.sd, null);
  assert.equal(res.sdAvailable, false);
  assert.equal(res.missingCount, 2);
  assert.equal(res.invalidCount, 1);
});

test('computeColumnMeanSd withholds SD when n = 1 (strict n >= 2 gating)', () => {
  const res = computeColumnMeanSd([14.5, null, undefined], 'ppm');
  assert.equal(res.n, 1);
  assert.equal(res.mean, 14.5);
  assert.equal(res.sd, null);
  assert.equal(res.sdAvailable, false);
});

test('computeColumnMeanSd includes genuine zeros and computes Bessel SD for n >= 2', () => {
  const res = computeColumnMeanSd([0, 2, 4, null], 'ppm');
  assert.equal(res.n, 3);
  assert.equal(res.mean, 2);
  assert.equal(res.sdAvailable, true);
  assert.ok(res.sd !== null);
  assert.ok(Math.abs(res.sd - 2) < 1e-12);
});

test('computeRemovalPct preserves IEEE-754 precision and blocks invalid states', () => {
  const removal = computeRemovalPct({
    initialMean: 100,
    finalMean: 72.5,
    initialStatus: 'ready',
    finalStatus: 'ready',
    deltaStatus: 'ready',
  });
  assert.ok(removal !== null);
  assert.ok(Math.abs(removal - 27.5) < 1e-12);
  assert.equal(removal, ((100 - 72.5) / 100) * 100);
  assert.equal(
    computeRemovalPct({
      initialMean: 100,
      finalMean: 72.5,
      initialStatus: 'ready',
      finalStatus: 'ready',
      deltaStatus: 'distinct_samples',
    }),
    null
  );
  assert.equal(
    computeRemovalPct({
      initialMean: 0,
      finalMean: 0,
      initialStatus: 'ready',
      finalStatus: 'ready',
      deltaStatus: 'ready',
    }),
    null
  );
  assert.equal(
    computeRemovalPct({
      initialMean: 50,
      finalMean: null,
      initialStatus: 'ready',
      finalStatus: 'missing',
      deltaStatus: 'missing',
    }),
    null
  );
});

test('buildBetRevisionTimeline extracts baseline and only meaningful BET changes', () => {
  const makeSnap = (
    id: string,
    capturedAt: string,
    supplierBet: number | null,
    measuredBet: number | null
  ): ExperimentSnapshot =>
    ({
      snapshotId: id,
      name: `Snap ${id}`,
      description: '',
      capturedAt,
      researcher: 'Test',
      schemaVersion: '7.0.0',
      experimentUuid: 'exp-1',
      experimentDataVersion: '7.0.0',
      calcEngineVersion: '1.0.0',
      scientificReviewStatus: 'Unreviewed',
      byteSize: 100,
      payload: {
        batch: {
          supportSnapshot:
            supplierBet !== null
              ? {
                  snapshotId: `sup-${id}`,
                  capturedAt,
                  sourceMaterialId: 's1',
                  materialKind: 'support',
                  sourceUpdatedAt: capturedAt,
                  supportData: {
                    betSurfaceArea: { value: supplierBet, unit: 'm²/g' },
                  },
                }
              : null,
          supportBatchInstance: {
            measuredBetSurfaceAreaM2G: measuredBet,
          },
        },
      },
    }) as unknown as ExperimentSnapshot;

  const timeline = buildBetRevisionTimeline([
    makeSnap('3', '2026-01-03T00:00:00Z', 100, 118),
    makeSnap('1', '2026-01-01T00:00:00Z', 100, null),
    makeSnap('2', '2026-01-02T00:00:00Z', 100, null),
    makeSnap('4', '2026-01-04T00:00:00Z', 100, 118),
  ]);

  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].snapshotId, '1');
  assert.equal(timeline[0].effectiveBetM2G, 100);
  assert.equal(timeline[0].source, 'supplier snapshot');
  assert.equal(timeline[0].deltaFromPrevious, null);
  assert.equal(timeline[1].snapshotId, '3');
  assert.equal(timeline[1].effectiveBetM2G, 118);
  assert.equal(timeline[1].source, 'measured lot');
  assert.equal(timeline[1].deltaFromPrevious, 18);
});

test('buildTrialAnalyticalFilterToken prioritizes linked parent sample ID then trial code', () => {
  assert.equal(
    buildTrialAnalyticalFilterToken({
      experimentId: 'SEA-DEMO-001',
      trialNumber: 2,
      linkedParentSampleId: 'PARENT-T2',
      associatedSampleIds: ['ASSOC-1'],
      elementSymbol: 'Ni',
    }),
    'PARENT-T2'
  );
  assert.equal(
    buildTrialAnalyticalFilterToken({
      experimentId: 'SEA-DEMO-001',
      trialNumber: 2,
      associatedSampleIds: ['ASSOC-1'],
      elementSymbol: 'Ni',
    }),
    'ASSOC-1'
  );
  assert.equal(
    buildTrialAnalyticalFilterToken({
      experimentId: 'SEA-DEMO-001',
      trialNumber: 3,
      elementSymbol: 'Ni',
    }),
    'SEA-DEMO-001-T3'
  );
});
