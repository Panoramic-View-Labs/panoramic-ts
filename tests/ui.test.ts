import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  evaluateNarrativeTension,
  parseJsonlStream,
  projectGatesAndWaits,
  projectJourneys,
  summarizeCatalog,
  type CatalogV1,
} from '../src/ui.ts';

describe('@panoramicviewlabs/core/ui projections', () => {
  it('parses mixed event/gate JSONL, isolates cohorts, and pairs boundaries', () => {
    const jsonl = [
      JSON.stringify({
        schema_version: 'panoramic.event.v1',
        observation_id: 'obs-1',
        observed_at: '2026-12-22T17:00:00.000Z',
        journey_id: 'j-1',
        run_id: 'r-1',
        workflow_id: 'media',
        flow_id: 'media.v1',
        cohort: 'operational',
        checkpoint_id: 'ingress',
        outcome: 'ok',
        boundary: { pair_id: 'pair-1', role: 'ingress' },
        timing: { duration_ms: 10 },
        service: { name: 'mp' },
      }),
      JSON.stringify({
        schema_version: 'panoramic.event.v1',
        observation_id: 'obs-2',
        observed_at: '2026-12-22T17:00:02.000Z',
        journey_id: 'j-1',
        run_id: 'r-1',
        workflow_id: 'media',
        flow_id: 'media.v1',
        cohort: 'operational',
        checkpoint_id: 'egress',
        outcome: 'ok',
        boundary: { pair_id: 'pair-1', role: 'egress' },
        timing: { duration_ms: 50, queue_wait_ms: 20 },
        service: { name: 'mp' },
      }),
      JSON.stringify({
        schema_version: 'panoramic.event.v1',
        observation_id: 'obs-ctrl',
        observed_at: '2026-12-22T17:00:05.000Z',
        journey_id: 'j-ctrl',
        run_id: 'r-ctrl',
        workflow_id: 'media',
        flow_id: 'media.v1',
        cohort: 'control',
        checkpoint_id: 'tracer',
        outcome: 'ok',
        service: { name: 'mp' },
      }),
      JSON.stringify({
        schema_version: 'panoramic.gate.v1',
        work_item_id: 'PR-1',
        gate_id: 'plan_checked',
        owner_role: 'architect',
        stamped_at: '2026-12-22T17:00:00.000Z',
        source_kind: 'git_commit',
        source_ref: 'abc123',
        duration_ms: 5000,
      }),
      JSON.stringify({
        schema_version: 'panoramic.gate.v1',
        work_item_id: 'PR-1',
        gate_id: 'ci_green',
        owner_role: 'ci',
        stamped_at: '2026-12-22T17:02:00.000Z',
        source_kind: 'ci_run',
        source_ref: '999',
        duration_ms: 30000,
      }),
      'not-json',
    ].join('\n');

    const parsed = parseJsonlStream(jsonl);
    assert.equal(parsed.events.length, 3);
    assert.equal(parsed.gates.length, 2);
    assert.equal(parsed.skippedLines, 1);

    const opRuns = projectJourneys(parsed.events, 'operational');
    assert.equal(opRuns.length, 1);
    assert.deepEqual(opRuns[0].closedPairs, ['pair-1']);
    assert.equal(opRuns[0].steps[1].elapsedSincePrevMs, 2000);

    const ctrlRuns = projectJourneys(parsed.events, 'control');
    assert.equal(ctrlRuns.length, 1);
    assert.equal(ctrlRuns[0].journeyId, 'j-ctrl');

    const gateSpans = projectGatesAndWaits(parsed.gates);
    assert.equal(gateSpans.length, 2);
    assert.equal(gateSpans[1].waitMs, 90000);
  });

  it('summarizes spec catalog fixture when available', () => {
    const fixture = join(import.meta.dirname, '..', '..', 'spec', 'fixtures', 'valid', 'panoramic.catalog.v1.sample.json');
    const catalog = JSON.parse(readFileSync(fixture, 'utf8')) as CatalogV1;
    const summary = summarizeCatalog(catalog);
    assert.equal(summary.sourceSystemId, 'media-pipeline');
    assert.equal(summary.anchorCount, 1);
    assert.equal(summary.narrativeCount, 1);

    const broken = evaluateNarrativeTension(catalog.assets[0].narrative, [
      {
        runId: 'r-open',
        journeyId: 'j-1',
        workflowId: 'media',
        flowId: 'media.v1',
        cohort: 'operational',
        steps: [],
        openPairs: ['pair-open'],
        closedPairs: [],
        errorPairs: [],
      },
    ]);
    assert.equal(broken.tension, 'broken_promise');
  });
});
