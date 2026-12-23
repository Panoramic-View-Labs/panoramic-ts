import { randomUUID } from 'node:crypto';
import {
  PANORAMIC_ATTR,
  PANORAMIC_METRIC_SAFE_ATTRS,
  type PanoramicAttrKey,
  type PanoramicBoundaryRole,
  type PanoramicCohort,
  type PanoramicGateDisposition,
} from './semconv.ts';

export const PANORAMIC_EVENT_SCHEMA_V1 = 'panoramic.event.v1' as const;

const VALID_COHORTS = new Set<string>(['operational', 'control']);
const VALID_ROLES = new Set<string>([
  'ingress',
  'egress',
  'handoff',
  'gate',
  'checkpoint',
  'error',
]);
const VALID_DISPOSITIONS = new Set<string>([
  'continued',
  'held',
  'deferred',
  'rejected',
  'failed',
]);

export interface PanoramicService {
  name: string;
  namespace?: string | null;
  environment?: string | null;
  revision?: string | null;
}

export interface PanoramicBoundary {
  pair_id?: string | null;
  role: PanoramicBoundaryRole;
  uri?: string | null;
}

export interface PanoramicGate {
  gate_id: string;
  route_id?: string | null;
  decision?: string | null;
  disposition: PanoramicGateDisposition;
  reason_code?: string | null;
  owner?: string | null;
}

export interface PanoramicTiming {
  duration_ms?: number | null;
  queue_wait_ms?: number | null;
  time_since_previous_ms?: number | null;
  handoff_latency_ms?: number | null;
}

export interface PanoramicOtelBridge {
  trace_id?: string | null;
  span_id?: string | null;
  traceparent?: string | null;
}

export interface PanoramicCodeLocation {
  filepath: string;
  lineno?: number | null;
  function?: string | null;
}

export interface PanoramicEventV1 {
  schema_version: typeof PANORAMIC_EVENT_SCHEMA_V1;
  observation_id: string;
  observed_at: string;
  journey_id: string;
  run_id: string;
  correlation_id?: string | null;
  parent_run_id?: string | null;
  baseline_run_id?: string | null;
  workflow_id: string;
  flow_id: string;
  surface_flow_id?: string | null;
  cohort: PanoramicCohort;
  fixture_key?: string | null;
  intent_id?: string | null;
  narrative_ref?: string | null;
  actor_kind?: string | null;
  trigger?: string | null;
  checkpoint_id: string;
  stage?: string | null;
  component?: string | null;
  surface?: string | null;
  attempt?: number;
  outcome: string;
  error_code?: string | null;
  boundary?: PanoramicBoundary | null;
  gate?: PanoramicGate | null;
  timing?: PanoramicTiming | null;
  service: PanoramicService;
  otel?: PanoramicOtelBridge | null;
  code_location?: PanoramicCodeLocation | null;
  workflow_context?: Record<string, unknown>;
  extensions?: Record<string, unknown>;
}

export type BuildEventInput = Omit<
  PanoramicEventV1,
  'schema_version' | 'observation_id' | 'observed_at'
> & {
  observation_id?: string;
  observed_at?: string;
};

export function createPairId(prefix: string): string {
  return `${prefix}-${randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

export function safeLabel(value: string, maxLen = 120): string {
  return value.replace(/[\r\n]+/g, ' ').slice(0, maxLen);
}

export function buildEvent(input: BuildEventInput): PanoramicEventV1 {
  return {
    schema_version: PANORAMIC_EVENT_SCHEMA_V1,
    observation_id: input.observation_id ?? randomUUID(),
    observed_at: input.observed_at ?? new Date().toISOString(),
    attempt: input.attempt ?? 1,
    ...input,
  };
}

export function validateEvent(ev: PanoramicEventV1): string[] {
  const errors: string[] = [];
  if (ev.schema_version !== PANORAMIC_EVENT_SCHEMA_V1) {
    errors.push(`schema_version must be ${PANORAMIC_EVENT_SCHEMA_V1}`);
  }
  const required: [string, string | undefined][] = [
    ['observation_id', ev.observation_id],
    ['observed_at', ev.observed_at],
    ['journey_id', ev.journey_id],
    ['run_id', ev.run_id],
    ['workflow_id', ev.workflow_id],
    ['flow_id', ev.flow_id],
    ['checkpoint_id', ev.checkpoint_id],
    ['outcome', ev.outcome],
    ['service.name', ev.service?.name],
  ];
  for (const [name, value] of required) {
    if (!value || value.trim().length === 0) {
      errors.push(`${name} is required`);
    }
  }
  if (!VALID_COHORTS.has(ev.cohort)) {
    errors.push('cohort must be operational or control');
  }
  if (ev.boundary && !VALID_ROLES.has(ev.boundary.role)) {
    errors.push('boundary.role is invalid');
  }
  if (ev.gate) {
    if (!ev.gate.gate_id || ev.gate.gate_id.trim().length === 0) {
      errors.push('gate.gate_id is required when gate is present');
    }
    if (!VALID_DISPOSITIONS.has(ev.gate.disposition)) {
      errors.push('gate.disposition is invalid');
    }
  }
  if (ev.timing) {
    for (const [field, val] of Object.entries(ev.timing)) {
      if (typeof val === 'number' && val < 0) {
        errors.push(`timing.${field} must be non-negative`);
      }
    }
  }
  return errors;
}

export function metricLabels(ev: PanoramicEventV1): Partial<Record<PanoramicAttrKey, string>> {
  const candidates: [PanoramicAttrKey, string | null | undefined][] = [
    [PANORAMIC_ATTR.PANORAMIC_WORKFLOW_ID, ev.workflow_id],
    [PANORAMIC_ATTR.PANORAMIC_FLOW_ID, ev.flow_id],
    [PANORAMIC_ATTR.PANORAMIC_COHORT, ev.cohort],
    [PANORAMIC_ATTR.PANORAMIC_CHECKPOINT_ID, ev.checkpoint_id],
    [PANORAMIC_ATTR.PANORAMIC_OUTCOME, ev.outcome],
    [PANORAMIC_ATTR.PANORAMIC_STAGE, ev.stage],
    [PANORAMIC_ATTR.PANORAMIC_COMPONENT, ev.component],
    [PANORAMIC_ATTR.PANORAMIC_SURFACE, ev.surface],
    [PANORAMIC_ATTR.PANORAMIC_BOUNDARY_ROLE, ev.boundary?.role],
    [PANORAMIC_ATTR.PANORAMIC_GATE_ID, ev.gate?.gate_id],
    [PANORAMIC_ATTR.PANORAMIC_GATE_DISPOSITION, ev.gate?.disposition],
  ];

  const out: Partial<Record<PanoramicAttrKey, string>> = {};
  for (const [key, val] of candidates) {
    if (PANORAMIC_METRIC_SAFE_ATTRS.has(key) && val && val.length > 0) {
      out[key] = val;
    }
  }
  return out;
}
