import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  PANORAMIC_ATTR,
  PANORAMIC_EVENT_SCHEMA_V1,
  JsonlSink,
  applyCarrier,
  buildEvent,
  extractHeaders,
  fromEnv,
  injectHeaders,
  metricLabels,
  startBoundaryPair,
  toEnv,
  validateEvent,
  type SpanLike,
} from '../src/index.ts';

describe('@panoramicviewlabs/core', () => {
  it('builds, validates, and filters metric labels without leaking identity keys', () => {
    const ev = buildEvent({
      journey_id: 'match-1',
      run_id: 'turn-1',
      correlation_id: 'ws-1',
      workflow_id: 'turn.action',
      flow_id: 'phalanx-combat.v1',
      cohort: 'operational',
      checkpoint_id: 'combat.resolution',
      outcome: 'ok',
      boundary: { pair_id: 'pair-1', role: 'checkpoint' },
      gate: { gate_id: 'turn_guard', disposition: 'continued' },
      service: { name: 'phx-server', namespace: 'phalanxduel', environment: 'local' },
    });

    assert.equal(ev.schema_version, PANORAMIC_EVENT_SCHEMA_V1);
    assert.deepEqual(validateEvent(ev), []);

    const labels = metricLabels(ev);
    assert.equal(labels[PANORAMIC_ATTR.PANORAMIC_WORKFLOW_ID], 'turn.action');
    assert.equal(labels[PANORAMIC_ATTR.PANORAMIC_COHORT], 'operational');
    assert.equal((labels as Record<string, string>)[PANORAMIC_ATTR.PANORAMIC_JOURNEY_ID], undefined);
    assert.equal((labels as Record<string, string>)[PANORAMIC_ATTR.PANORAMIC_RUN_ID], undefined);
    assert.equal((labels as Record<string, string>)[PANORAMIC_ATTR.PANORAMIC_CORRELATION_ID], undefined);
  });

  it('propagates Carrier across HTTP headers and env vars', () => {
    const carrier = {
      journeyId: 'j-1',
      runId: 'r-2',
      correlationId: 'c-3',
      workflowId: 'auth.authenticate',
      flowId: 'auth.v1',
      cohort: 'control' as const,
      traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
    };

    const headers = injectHeaders(carrier, {});
    assert.deepEqual(extractHeaders(headers), carrier);

    const env = toEnv(carrier);
    assert.deepEqual(fromEnv(env), carrier);

    const partial = applyCarrier(carrier, { checkpoint_id: 'login', outcome: 'ok' });
    assert.equal(partial.journey_id, 'j-1');
    assert.equal(partial.cohort, 'control');
  });

  it('writes paired ingress/egress JSONL records, attaches OTel span metadata, and validates against spec schema', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'panoramic-ts-'));
    try {
      const logPath = join(dir, 'nested', 'panoramic.jsonl');
      const sink = new JsonlSink(logPath);

      const recordedEvents: string[] = [];
      const mockSpan: SpanLike = {
        spanContext: () => ({
          traceId: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          spanId: 'bbbbbbbbbbbbbbbb',
        }),
        addEvent: (name) => recordedEvents.push(name),
      };

      const pair = startBoundaryPair({
        sink,
        prefix: 'act',
        journeyId: 'match-99',
        runId: 'turn-7',
        workflowId: 'turn.action',
        flowId: 'phalanx-combat.v1',
        cohort: 'operational',
        ingressCheckpointId: 'action.ws.ingress',
        egressCheckpointId: 'action.ws.egress',
        uri: 'ws://match/match-99',
        service: { name: 'phx-server', namespace: 'phalanxduel', environment: 'local' },
        span: mockSpan,
      });
      pair.egress();
      await sink.flush();

      const lines = readFileSync(logPath, 'utf8').trim().split('\n');
      assert.equal(lines.length, 2);
      assert.equal(recordedEvents.length, 2);

      const ingress = JSON.parse(lines[0]);
      const egress = JSON.parse(lines[1]);
      assert.equal(ingress.boundary.pair_id, pair.pairId);
      assert.equal(ingress.boundary.role, 'ingress');
      assert.equal(egress.boundary.role, 'egress');
      assert.equal(egress.otel.trace_id, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');

      const schemaPath = join(import.meta.dirname, '..', '..', 'spec', 'schemas', 'panoramic.event.v1.schema.json');
      const specDir = join(import.meta.dirname, '..', '..', 'spec');
      if (existsSync(schemaPath)) {
        execFileSync(
          'uv',
          [
            'run',
            '--project',
            specDir,
            '--quiet',
            'python',
            '-c',
            'import json,sys,jsonschema; s=json.load(open(sys.argv[1])); [jsonschema.Draft202012Validator(s, format_checker=jsonschema.FormatChecker()).validate(json.loads(l)) for l in sys.stdin if l.strip()]',
            schemaPath,
          ],
          { input: lines.join('\n'), encoding: 'utf8' },
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
