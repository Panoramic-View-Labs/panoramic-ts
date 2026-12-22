import { PANORAMIC_ATTR } from './semconv.ts';
import type { PanoramicEventV1, PanoramicOtelBridge } from './event.ts';

export interface SpanContextLike {
  traceId: string;
  spanId: string;
}

export interface SpanLike {
  spanContext(): SpanContextLike;
  setAttributes?(attributes: Record<string, string | number | boolean>): void;
  addEvent?(name: string, attributes?: Record<string, string | number | boolean>): void;
}

export function extractOtelContext(span: SpanLike | undefined): PanoramicOtelBridge | undefined {
  const ctx = span?.spanContext();
  if (!ctx || !ctx.traceId || !ctx.spanId) return undefined;
  return {
    trace_id: ctx.traceId,
    span_id: ctx.spanId,
  };
}

export function spanAttributes(
  ev: PanoramicEventV1,
): Record<string, string | number | boolean> {
  const attrs: Record<string, string | number | boolean> = {
    [PANORAMIC_ATTR.PANORAMIC_OBSERVATION_ID]: ev.observation_id,
    [PANORAMIC_ATTR.PANORAMIC_JOURNEY_ID]: ev.journey_id,
    [PANORAMIC_ATTR.PANORAMIC_RUN_ID]: ev.run_id,
    [PANORAMIC_ATTR.PANORAMIC_WORKFLOW_ID]: ev.workflow_id,
    [PANORAMIC_ATTR.PANORAMIC_FLOW_ID]: ev.flow_id,
    [PANORAMIC_ATTR.PANORAMIC_COHORT]: ev.cohort,
    [PANORAMIC_ATTR.PANORAMIC_CHECKPOINT_ID]: ev.checkpoint_id,
    [PANORAMIC_ATTR.PANORAMIC_OUTCOME]: ev.outcome,
  };
  if (ev.correlation_id) attrs[PANORAMIC_ATTR.PANORAMIC_CORRELATION_ID] = ev.correlation_id;
  if (ev.stage) attrs[PANORAMIC_ATTR.PANORAMIC_STAGE] = ev.stage;
  if (ev.component) attrs[PANORAMIC_ATTR.PANORAMIC_COMPONENT] = ev.component;
  if (ev.surface) attrs[PANORAMIC_ATTR.PANORAMIC_SURFACE] = ev.surface;
  if (ev.boundary?.pair_id) attrs[PANORAMIC_ATTR.PANORAMIC_BOUNDARY_PAIR_ID] = ev.boundary.pair_id;
  if (ev.boundary?.role) attrs[PANORAMIC_ATTR.PANORAMIC_BOUNDARY_ROLE] = ev.boundary.role;
  if (ev.gate?.gate_id) attrs[PANORAMIC_ATTR.PANORAMIC_GATE_ID] = ev.gate.gate_id;
  if (ev.gate?.disposition) attrs[PANORAMIC_ATTR.PANORAMIC_GATE_DISPOSITION] = ev.gate.disposition;
  return attrs;
}

export function attachToSpan(span: SpanLike | undefined, ev: PanoramicEventV1): void {
  if (!span) return;
  const attrs = spanAttributes(ev);
  span.setAttributes?.(attrs);
  span.addEvent?.(`panoramic.${ev.checkpoint_id}`, attrs);
}
