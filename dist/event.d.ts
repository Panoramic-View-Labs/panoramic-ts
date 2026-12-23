import { type PanoramicAttrKey, type PanoramicBoundaryRole, type PanoramicCohort, type PanoramicGateDisposition } from './semconv.ts';
export declare const PANORAMIC_EVENT_SCHEMA_V1: 'panoramic.event.v1';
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
export type BuildEventInput = Omit<PanoramicEventV1, 'schema_version' | 'observation_id' | 'observed_at'> & {
    observation_id?: string;
    observed_at?: string;
};
export declare function createPairId(prefix: string): string;
export declare function safeLabel(value: string, maxLen?: number): string;
export declare function buildEvent(input: BuildEventInput): PanoramicEventV1;
export declare function validateEvent(ev: PanoramicEventV1): string[];
export declare function metricLabels(ev: PanoramicEventV1): Partial<Record<PanoramicAttrKey, string>>;
//# sourceMappingURL=event.d.ts.map