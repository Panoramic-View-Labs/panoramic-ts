import { type PanoramicEventV1, type PanoramicService } from './event.ts';
import type { PanoramicSink } from './jsonl.ts';
import { type SpanLike } from './otel.ts';
import type { PanoramicCohort } from './semconv.ts';
export interface StartBoundaryPairOptions {
    sink: PanoramicSink;
    prefix: string;
    journeyId: string;
    runId: string;
    correlationId?: string;
    workflowId: string;
    flowId: string;
    cohort: PanoramicCohort;
    service: PanoramicService;
    ingressCheckpointId: string;
    egressCheckpointId?: string;
    uri?: string;
    stage?: string;
    component?: string;
    surface?: string;
    span?: SpanLike;
    extensions?: Record<string, unknown>;
}
export interface BoundaryPairHandle {
    readonly pairId: string;
    egress(opts?: {
        checkpointId?: string;
        outcome?: string;
        uri?: string;
        extensions?: Record<string, unknown>;
    }): PanoramicEventV1;
    error(errorCode: string, opts?: {
        checkpointId?: string;
        uri?: string;
        extensions?: Record<string, unknown>;
    }): PanoramicEventV1;
}
export declare function startBoundaryPair(opts: StartBoundaryPairOptions): BoundaryPairHandle;
//# sourceMappingURL=pair.d.ts.map