import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { validateEvent } from "./event.js";
export function resolveSinkPath(env = process.env) {
    const explicit = env.PANORAMIC_SINK?.trim();
    if (explicit)
        return explicit;
    const appEnv = env.APP_ENV ?? (env.NODE_ENV === 'production' ? 'production' : 'local');
    if (appEnv !== 'local' && env.NODE_ENV !== 'development')
        return undefined;
    return env.ZDOTS_APP_LOG?.trim() || undefined;
}
export class JsonlSink {
    filePath;
    writeQueue = Promise.resolve();
    dirReady;
    onError;
    constructor(filePath, onError) {
        this.filePath = filePath;
        this.onError =
            onError ??
                ((err) => {
                    console.warn('[panoramic-ts] failed to append evidence:', err);
                });
    }
    emit(events) {
        const list = Array.isArray(events) ? events : [events];
        if (list.length === 0)
            return;
        for (const ev of list) {
            const errors = validateEvent(ev);
            if (errors.length > 0) {
                this.onError(new Error(`invalid panoramic.event.v1: ${errors.join('; ')}`));
                return;
            }
        }
        const payload = `${list.map((ev) => JSON.stringify(ev)).join('\n')}\n`;
        this.writeQueue = this.writeQueue
            .then(async () => {
            this.dirReady ??= mkdir(dirname(this.filePath), { recursive: true }).then(() => undefined);
            await this.dirReady;
            await appendFile(this.filePath, payload, 'utf8');
        })
            .catch(this.onError);
    }
    flush() {
        return this.writeQueue;
    }
}
export class NopSink {
    emit() { }
    flush() {
        return Promise.resolve();
    }
}
export function sinkFromEnv(env = process.env) {
    const path = resolveSinkPath(env);
    return path ? new JsonlSink(path) : new NopSink();
}
//# sourceMappingURL=jsonl.js.map