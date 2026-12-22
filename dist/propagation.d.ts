import type { PanoramicCohort } from './semconv.ts';
import type { BuildEventInput } from './event.ts';
export declare const HEADER_JOURNEY_ID = "x-panoramic-journey-id";
export declare const HEADER_RUN_ID = "x-panoramic-run-id";
export declare const HEADER_CORRELATION_ID = "x-panoramic-correlation-id";
export declare const HEADER_WORKFLOW_ID = "x-panoramic-workflow-id";
export declare const HEADER_FLOW_ID = "x-panoramic-flow-id";
export declare const HEADER_COHORT = "x-panoramic-cohort";
export declare const HEADER_TRACEPARENT = "traceparent";
export declare const ENV_JOURNEY_ID = "PANORAMIC_JOURNEY_ID";
export declare const ENV_RUN_ID = "PANORAMIC_RUN_ID";
export declare const ENV_CORRELATION_ID = "PANORAMIC_CORRELATION_ID";
export declare const ENV_WORKFLOW_ID = "PANORAMIC_WORKFLOW_ID";
export declare const ENV_FLOW_ID = "PANORAMIC_FLOW_ID";
export declare const ENV_COHORT = "PANORAMIC_COHORT";
export declare const ENV_TRACEPARENT = "TRACEPARENT";
export interface PanoramicCarrier {
    journeyId?: string;
    runId?: string;
    correlationId?: string;
    workflowId?: string;
    flowId?: string;
    cohort?: PanoramicCohort;
    traceparent?: string;
}
export declare function injectHeaders(carrier: PanoramicCarrier, headers: Record<string, string>): Record<string, string>;
export declare function extractHeaders(headers: Record<string, string | string[] | undefined>): PanoramicCarrier;
export declare function toEnv(carrier: PanoramicCarrier): Record<string, string>;
export declare function fromEnv(env?: Record<string, string | undefined>): PanoramicCarrier;
export declare function applyCarrier(carrier: PanoramicCarrier, input: Partial<BuildEventInput>): Partial<BuildEventInput>;
//# sourceMappingURL=propagation.d.ts.map