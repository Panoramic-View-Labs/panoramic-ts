import { buildEvent, createPairId } from './event.js';
import { attachToSpan, extractOtelContext } from './otel.js';
export function startBoundaryPair(opts) {
    const pairId = createPairId(opts.prefix);
    const startedAt = performance.now();
    const otel = extractOtelContext(opts.span);
    const emitRecord = (ev) => {
        attachToSpan(opts.span, ev);
        opts.sink.emit(ev);
        return ev;
    };
    emitRecord(buildEvent({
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
    }));
    return {
        pairId,
        egress(egressOpts = {}) {
            const durationMs = Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100);
            return emitRecord(buildEvent({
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
            }));
        },
        error(errorCode, errOpts = {}) {
            const durationMs = Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100);
            return emitRecord(buildEvent({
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
            }));
        },
    };
}
//# sourceMappingURL=pair.js.map