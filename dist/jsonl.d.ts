import { type PanoramicEventV1 } from './event.ts';
export interface PanoramicSink {
    emit(events: PanoramicEventV1 | PanoramicEventV1[]): void;
    flush(): Promise<void>;
}
export declare function resolveSinkPath(env?: Record<string, string | undefined>): string | undefined;
export declare class JsonlSink implements PanoramicSink {
    readonly filePath: string;
    private writeQueue;
    private dirReady;
    private readonly onError;
    constructor(filePath: string, onError?: (err: unknown) => void);
    emit(events: PanoramicEventV1 | PanoramicEventV1[]): void;
    flush(): Promise<void>;
}
export declare class NopSink implements PanoramicSink {
    emit(): void;
    flush(): Promise<void>;
}
export declare function sinkFromEnv(env?: Record<string, string | undefined>): PanoramicSink;
//# sourceMappingURL=jsonl.d.ts.map