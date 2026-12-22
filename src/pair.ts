import { buildEvent, createPairId, type PanoramicEventV1, type PanoramicService } from './event.ts';
import type { PanoramicSink } from './jsonl.ts';
import { attachToSpan, extractOtelContext, type SpanLike } from './otel.ts';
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

export function startBoundaryPair(opts: StartBoundaryPairOptions): BoundaryPairHandle {
  const pairId = createPairId(opts.prefix);
  const startedAt = performance.now();
  const otel = extractOtelContext(opts.span);

  const emitRecord = (ev: PanoramicEventV1): PanoramicEventV1 => {
    attachToSpan(opts.span, ev);
    opts.sink.emit(ev);
    return ev;
  };

  emitRecord(
    buildEvent({
      journey_id: opts.journeyId,
      run_id: opts.runId,
      correlation_id: opts.correlationId,
      workflow_id: opts.workflowId,
      flow_id: opts.flowId,
      cohort: opts.cohort,
      checkpoint_id: opts.ingressCheckpointId,
      stage: opts.stage,
      component: opts.component,
      surface: opts.surface,
      outcome: 'ok',
      boundary: { pair_id: pairId, role: 'ingress', uri: opts.uri },
      service: opts.service,
      otel,
      extensions: opts.extensions,
    }),
  );

  return {
    pairId,
    egress(egressOpts = {}) {
      const durationMs = Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100);
      return emitRecord(
        buildEvent({
          journey_id: opts.journeyId,
          run_id: opts.runId,
          correlation_id: opts.correlationId,
          workflow_id: opts.workflowId,
          flow_id: opts.flowId,
          cohort: opts.cohort,
          checkpoint_id: egressOpts.checkpointId ?? opts.egressCheckpointId ?? opts.ingressCheckpointId,
          stage: opts.stage,
          component: opts.component,
          surface: opts.surface,
          outcome: egressOpts.outcome ?? 'ok',
          boundary: { pair_id: pairId, role: 'egress', uri: egressOpts.uri ?? opts.uri },
          timing: { duration_ms: durationMs },
          service: opts.service,
          otel,
          extensions: egressOpts.extensions ?? opts.extensions,
        }),
      );
    },
    error(errorCode, errOpts = {}) {
      const durationMs = Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100);
      return emitRecord(
        buildEvent({
          journey_id: opts.journeyId,
          run_id: opts.runId,
          correlation_id: opts.correlationId,
          workflow_id: opts.workflowId,
          flow_id: opts.flowId,
          cohort: opts.cohort,
          checkpoint_id: errOpts.checkpointId ?? opts.ingressCheckpointId,
          stage: opts.stage,
          component: opts.component,
          surface: opts.surface,
          outcome: 'failed',
          error_code: errorCode,
          boundary: { pair_id: pairId, role: 'error', uri: errOpts.uri ?? opts.uri },
          timing: { duration_ms: durationMs },
          service: opts.service,
          otel,
          extensions: errOpts.extensions ?? opts.extensions,
        }),
      );
    },
  };
}
