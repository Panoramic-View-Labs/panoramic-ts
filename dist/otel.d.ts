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
export declare function extractOtelContext(span: SpanLike | undefined): PanoramicOtelBridge | undefined;
export declare function spanAttributes(ev: PanoramicEventV1): Record<string, string | number | boolean>;
export declare function attachToSpan(span: SpanLike | undefined, ev: PanoramicEventV1): void;
//# sourceMappingURL=otel.d.ts.map