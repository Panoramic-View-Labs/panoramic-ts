import { randomUUID } from 'node:crypto';
import { PANORAMIC_ATTR, PANORAMIC_METRIC_SAFE_ATTRS, } from "./semconv.js";
export const PANORAMIC_EVENT_SCHEMA_V1 = 'panoramic.event.v1';
const VALID_COHORTS = new Set(['operational', 'control']);
const VALID_ROLES = new Set([
    'ingress',
    'egress',
    'handoff',
    'gate',
    'checkpoint',
    'error',
]);
const VALID_DISPOSITIONS = new Set([
    'continued',
    'held',
    'deferred',
    'rejected',
    'failed',
]);
export function createPairId(prefix) {
    return `${prefix}-${randomUUID().replace(/-/g, '').slice(0, 12)}`;
}
export function safeLabel(value, maxLen = 120) {
    return value.replace(/[\r\n]+/g, ' ').slice(0, maxLen);
}
export function buildEvent(input) {
    return {
        schema_version: PANORAMIC_EVENT_SCHEMA_V1,
        observation_id: input.observation_id ?? randomUUID(),
        observed_at: input.observed_at ?? new Date().toISOString(),
        attempt: input.attempt ?? 1,
        ...input,
    };
}
export function validateEvent(ev) {
    const errors = [];
    if (ev.schema_version !== PANORAMIC_EVENT_SCHEMA_V1) {
        errors.push(`schema_version must be ${PANORAMIC_EVENT_SCHEMA_V1}`);
    }
    const required = [
        ['observation_id', ev.observation_id],
        ['observed_at', ev.observed_at],
        ['journey_id', ev.journey_id],
        ['run_id', ev.run_id],
        ['workflow_id', ev.workflow_id],
        ['flow_id', ev.flow_id],
        ['checkpoint_id', ev.checkpoint_id],
        ['outcome', ev.outcome],
        ['service.name', ev.service?.name],
    ];
    for (const [name, value] of required) {
        if (!value || value.trim().length === 0) {
            errors.push(`${name} is required`);
        }
    }
    if (!VALID_COHORTS.has(ev.cohort)) {
        errors.push('cohort must be operational or control');
    }
    if (ev.boundary && !VALID_ROLES.has(ev.boundary.role)) {
        errors.push('boundary.role is invalid');
    }
    if (ev.gate) {
        if (!ev.gate.gate_id || ev.gate.gate_id.trim().length === 0) {
            errors.push('gate.gate_id is required when gate is present');
        }
        if (!VALID_DISPOSITIONS.has(ev.gate.disposition)) {
            errors.push('gate.disposition is invalid');
        }
    }
    if (ev.timing) {
        for (const [field, val] of Object.entries(ev.timing)) {
            if (typeof val === 'number' && val < 0) {
                errors.push(`timing.${field} must be non-negative`);
            }
        }
    }
    return errors;
}
export function metricLabels(ev) {
    const candidates = [
        [PANORAMIC_ATTR.PANORAMIC_WORKFLOW_ID, ev.workflow_id],
        [PANORAMIC_ATTR.PANORAMIC_FLOW_ID, ev.flow_id],
        [PANORAMIC_ATTR.PANORAMIC_COHORT, ev.cohort],
        [PANORAMIC_ATTR.PANORAMIC_CHECKPOINT_ID, ev.checkpoint_id],
        [PANORAMIC_ATTR.PANORAMIC_OUTCOME, ev.outcome],
        [PANORAMIC_ATTR.PANORAMIC_STAGE, ev.stage],
        [PANORAMIC_ATTR.PANORAMIC_COMPONENT, ev.component],
        [PANORAMIC_ATTR.PANORAMIC_SURFACE, ev.surface],
        [PANORAMIC_ATTR.PANORAMIC_BOUNDARY_ROLE, ev.boundary?.role],
        [PANORAMIC_ATTR.PANORAMIC_GATE_ID, ev.gate?.gate_id],
        [PANORAMIC_ATTR.PANORAMIC_GATE_DISPOSITION, ev.gate?.disposition],
    ];
    const out = {};
    for (const [key, val] of candidates) {
        if (PANORAMIC_METRIC_SAFE_ATTRS.has(key) && val && val.length > 0) {
            out[key] = val;
        }
    }
    return out;
}
//# sourceMappingURL=event.js.map