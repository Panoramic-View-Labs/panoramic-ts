import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { validateEvent, type PanoramicEventV1 } from './event.ts';

export interface PanoramicSink {
  emit(events: PanoramicEventV1 | PanoramicEventV1[]): void;
  flush(): Promise<void>;
}

export function resolveSinkPath(env: Record<string, string | undefined> = process.env): string | undefined {
  const explicit = env.PANORAMIC_SINK?.trim();
  if (explicit) return explicit;
  const appEnv = env.APP_ENV ?? (env.NODE_ENV === 'production' ? 'production' : 'local');
  if (appEnv !== 'local' && env.NODE_ENV !== 'development') return undefined;
  return env.ZDOTS_APP_LOG?.trim() || undefined;
}

export class JsonlSink implements PanoramicSink {
  readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();
  private dirReady: Promise<void> | undefined;
  private readonly onError: (err: unknown) => void;

  constructor(filePath: string, onError?: (err: unknown) => void) {
    this.filePath = filePath;
    this.onError =
      onError ??
      ((err: unknown) => {
        console.warn('[panoramic-ts] failed to append evidence:', err);
      });
  }

  emit(events: PanoramicEventV1 | PanoramicEventV1[]): void {
    const list = Array.isArray(events) ? events : [events];
    if (list.length === 0) return;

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

  flush(): Promise<void> {
    return this.writeQueue;
  }
}

export class NopSink implements PanoramicSink {
  emit(): void {}
  flush(): Promise<void> {
    return Promise.resolve();
  }
}

export function sinkFromEnv(env: Record<string, string | undefined> = process.env): PanoramicSink {
  const path = resolveSinkPath(env);
  return path ? new JsonlSink(path) : new NopSink();
}
