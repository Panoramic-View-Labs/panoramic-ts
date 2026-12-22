import type { PanoramicCohort } from './semconv.ts';
import type { BuildEventInput } from './event.ts';

export const HEADER_JOURNEY_ID = 'x-panoramic-journey-id';
export const HEADER_RUN_ID = 'x-panoramic-run-id';
export const HEADER_CORRELATION_ID = 'x-panoramic-correlation-id';
export const HEADER_WORKFLOW_ID = 'x-panoramic-workflow-id';
export const HEADER_FLOW_ID = 'x-panoramic-flow-id';
export const HEADER_COHORT = 'x-panoramic-cohort';
export const HEADER_TRACEPARENT = 'traceparent';

export const ENV_JOURNEY_ID = 'PANORAMIC_JOURNEY_ID';
export const ENV_RUN_ID = 'PANORAMIC_RUN_ID';
export const ENV_CORRELATION_ID = 'PANORAMIC_CORRELATION_ID';
export const ENV_WORKFLOW_ID = 'PANORAMIC_WORKFLOW_ID';
export const ENV_FLOW_ID = 'PANORAMIC_FLOW_ID';
export const ENV_COHORT = 'PANORAMIC_COHORT';
export const ENV_TRACEPARENT = 'TRACEPARENT';

export interface PanoramicCarrier {
  journeyId?: string;
  runId?: string;
  correlationId?: string;
  workflowId?: string;
  flowId?: string;
  cohort?: PanoramicCohort;
  traceparent?: string;
}

function clean(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function injectHeaders(
  carrier: PanoramicCarrier,
  headers: Record<string, string>,
): Record<string, string> {
  const pairs: [string, string | undefined][] = [
    [HEADER_JOURNEY_ID, carrier.journeyId],
    [HEADER_RUN_ID, carrier.runId],
    [HEADER_CORRELATION_ID, carrier.correlationId],
    [HEADER_WORKFLOW_ID, carrier.workflowId],
    [HEADER_FLOW_ID, carrier.flowId],
    [HEADER_COHORT, carrier.cohort],
    [HEADER_TRACEPARENT, carrier.traceparent],
  ];
  for (const [k, v] of pairs) {
    if (v && v.trim().length > 0) {
      headers[k] = v.trim();
    }
  }
  return headers;
}

export function extractHeaders(
  headers: Record<string, string | string[] | undefined>,
): PanoramicCarrier {
  const lookup = new Map<string, string>();
  for (const [k, v] of Object.entries(headers)) {
    const raw = Array.isArray(v) ? v[0] : v;
    const val = clean(raw);
    if (val) lookup.set(k.toLowerCase(), val);
  }
  const cohort = lookup.get(HEADER_COHORT);
  return {
    journeyId: lookup.get(HEADER_JOURNEY_ID),
    runId: lookup.get(HEADER_RUN_ID),
    correlationId: lookup.get(HEADER_CORRELATION_ID),
    workflowId: lookup.get(HEADER_WORKFLOW_ID),
    flowId: lookup.get(HEADER_FLOW_ID),
    cohort: cohort === 'operational' || cohort === 'control' ? cohort : undefined,
    traceparent: lookup.get(HEADER_TRACEPARENT),
  };
}

export function toEnv(carrier: PanoramicCarrier): Record<string, string> {
  const out: Record<string, string> = {};
  const pairs: [string, string | undefined][] = [
    [ENV_JOURNEY_ID, carrier.journeyId],
    [ENV_RUN_ID, carrier.runId],
    [ENV_CORRELATION_ID, carrier.correlationId],
    [ENV_WORKFLOW_ID, carrier.workflowId],
    [ENV_FLOW_ID, carrier.flowId],
    [ENV_COHORT, carrier.cohort],
    [ENV_TRACEPARENT, carrier.traceparent],
  ];
  for (const [k, v] of pairs) {
    if (v && v.trim().length > 0) out[k] = v.trim();
  }
  return out;
}

export function fromEnv(env: Record<string, string | undefined> = process.env): PanoramicCarrier {
  const cohort = clean(env[ENV_COHORT]);
  return {
    journeyId: clean(env[ENV_JOURNEY_ID]),
    runId: clean(env[ENV_RUN_ID]),
    correlationId: clean(env[ENV_CORRELATION_ID]),
    workflowId: clean(env[ENV_WORKFLOW_ID]),
    flowId: clean(env[ENV_FLOW_ID]),
    cohort: cohort === 'operational' || cohort === 'control' ? cohort : undefined,
    traceparent: clean(env[ENV_TRACEPARENT]) ?? clean(env.traceparent),
  };
}

export function applyCarrier(
  carrier: PanoramicCarrier,
  input: Partial<BuildEventInput>,
): Partial<BuildEventInput> {
  return {
    ...input,
    journey_id: input.journey_id ?? carrier.journeyId,
    run_id: input.run_id ?? carrier.runId,
    correlation_id: input.correlation_id ?? carrier.correlationId,
    workflow_id: input.workflow_id ?? carrier.workflowId,
    flow_id: input.flow_id ?? carrier.flowId,
    cohort: input.cohort ?? carrier.cohort,
    otel:
      input.otel ??
      (carrier.traceparent ? { traceparent: carrier.traceparent } : undefined),
  };
}
