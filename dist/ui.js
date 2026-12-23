export function parseJsonlStream(text) {
    const events = [];
    const gates = [];
    let skippedLines = 0;
    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line)
            continue;
        try {
            const parsed = JSON.parse(line);
            if (parsed.schema_version === 'panoramic.event.v1') {
                events.push(parsed);
            }
            else if (parsed.schema_version === 'panoramic.gate.v1') {
                gates.push(parsed);
            }
            else {
                skippedLines += 1;
            }
        }
        catch {
            skippedLines += 1;
        }
    }
    return { events, gates, skippedLines };
}
export function projectJourneys(events, cohortFilter = 'operational') {
    const byRun = new Map();
    for (const ev of events) {
        if (ev.cohort !== cohortFilter)
            continue;
        const list = byRun.get(ev.run_id) ?? [];
        list.push(ev);
        byRun.set(ev.run_id, list);
    }
    const runs = [];
    for (const [runId, list] of byRun.entries()) {
        list.sort((a, b) => Date.parse(a.observed_at) - Date.parse(b.observed_at));
        const pairRoles = new Map();
        const steps = [];
        let prevMs = null;
        for (const ev of list) {
            const ts = Date.parse(ev.observed_at);
            const elapsedSincePrevMs = prevMs !== null && Number.isFinite(ts) ? Math.max(0, ts - prevMs) : null;
            if (Number.isFinite(ts))
                prevMs = ts;
            if (ev.boundary?.pair_id) {
                const set = pairRoles.get(ev.boundary.pair_id) ?? new Set();
                set.add(ev.boundary.role);
                pairRoles.set(ev.boundary.pair_id, set);
            }
            steps.push({
                observationId: ev.observation_id,
                observedAt: ev.observed_at,
                checkpointId: ev.checkpoint_id,
                service: ev.service.name,
                outcome: ev.outcome,
                boundaryRole: ev.boundary?.role ?? undefined,
                pairId: ev.boundary?.pair_id ?? undefined,
                gateId: ev.gate?.gate_id ?? undefined,
                gateDisposition: ev.gate?.disposition ?? undefined,
                durationMs: ev.timing?.duration_ms ?? null,
                queueWaitMs: ev.timing?.queue_wait_ms ?? null,
                handoffLatencyMs: ev.timing?.handoff_latency_ms ?? null,
                elapsedSincePrevMs,
            });
        }
        const openPairs = [];
        const closedPairs = [];
        const errorPairs = [];
        for (const [pairId, roles] of pairRoles.entries()) {
            if (roles.has('error'))
                errorPairs.push(pairId);
            if (roles.has('ingress') && (roles.has('egress') || roles.has('error'))) {
                closedPairs.push(pairId);
            }
            else if (roles.has('ingress')) {
                openPairs.push(pairId);
            }
        }
        const first = list[0];
        if (first) {
            runs.push({
                runId,
                journeyId: first.journey_id,
                workflowId: first.workflow_id,
                flowId: first.flow_id,
                cohort: first.cohort,
                steps,
                openPairs,
                closedPairs,
                errorPairs,
            });
        }
    }
    return runs;
}
export function projectGatesAndWaits(stamps) {
    const byItem = new Map();
    for (const s of stamps) {
        const list = byItem.get(s.work_item_id) ?? [];
        list.push(s);
        byItem.set(s.work_item_id, list);
    }
    const spans = [];
    for (const [workItemId, list] of byItem.entries()) {
        list.sort((a, b) => Date.parse(a.stamped_at) - Date.parse(b.stamped_at));
        let prevTs = null;
        for (const stamp of list) {
            const ts = Date.parse(stamp.stamped_at);
            const dur = stamp.duration_ms ?? 0;
            const wait = stamp.wait_ms ??
                (prevTs !== null && Number.isFinite(ts) ? Math.max(0, ts - prevTs - dur) : 0);
            if (Number.isFinite(ts))
                prevTs = ts;
            spans.push({
                workItemId,
                gateId: stamp.gate_id,
                ownerRole: stamp.owner_role,
                spanKind: stamp.span_kind ?? 'gate_work',
                stampedAt: stamp.stamped_at,
                durationMs: dur,
                waitMs: wait,
                totalCostMs: dur + wait,
                sourceKind: stamp.source_kind,
                sourceRef: stamp.source_ref,
            });
        }
    }
    return spans;
}
export function summarizeCatalog(catalog) {
    return {
        sourceSystemId: catalog.source_system_id,
        reviewedRevision: catalog.reviewed_source_revision,
        revisionState: catalog.source_revision_state,
        communityCount: catalog.communities.length,
        domainCount: catalog.domains.length,
        assetCount: catalog.assets.length,
        anchorCount: catalog.assets.reduce((sum, a) => sum + a.sources.length, 0),
        narrativeCount: (catalog.narrative ? 1 : 0) +
            catalog.domains.filter((d) => Boolean(d.narrative)).length +
            catalog.assets.filter((a) => Boolean(a.narrative)).length,
    };
}
export function evaluateNarrativeTension(narrative, runs, waitAlertMs = 5000) {
    if (!narrative) {
        return {
            tension: 'unknown',
            headline: 'No stated narrative contract linked',
            observedSummary: `Observed ${runs.length} run(s), but no stated_purpose or promise contract is present to evaluate tension against.`,
            dialoguePrompt: 'Ask the engineer: Why does this workflow exist, what must be true at egress, and what breaks if it drops quietly?',
        };
    }
    if (runs.length === 0) {
        return {
            tension: 'unknown',
            headline: 'NO DATA in active cohort to test stated promise',
            observedSummary: `Stated promise "${narrative.promise}" has 0 observed runs in this cohort.`,
            dialoguePrompt: narrative.dialogue_prompt || 'Verify whether traffic reached this process in another cohort or if telemetry is missing at ingress.',
        };
    }
    let openCount = 0;
    let closedCount = 0;
    let errorCount = 0;
    let maxWaitMs = 0;
    for (const r of runs) {
        openCount += r.openPairs.length;
        closedCount += r.closedPairs.length;
        errorCount += r.errorPairs.length;
        for (const s of r.steps) {
            if ((s.queueWaitMs ?? 0) > maxWaitMs)
                maxWaitMs = s.queueWaitMs ?? 0;
        }
    }
    if (openCount > 0) {
        return {
            tension: 'broken_promise',
            headline: `Broken Promise: ${openCount} open boundary pair(s) contradict stated guarantee`,
            observedSummary: `${openCount} run seam(s) opened ingress and vanished before fulfilling "${narrative.promise}" (${closedCount} closed cleanly, ${errorCount} explicit error(s)).`,
            dialoguePrompt: narrative.dialogue_prompt || 'Is code violating the stated durability guarantee under an edge condition, or has the workflow become asynchronously decoupled?',
        };
    }
    if (errorCount > 0) {
        const allowed = (narrative.acceptable_interrupts || []).join(', ');
        return {
            tension: 'broken_promise',
            headline: `Explicit Interrupt / Error (${errorCount} pair(s)) against stated promise`,
            observedSummary: `Observed ${errorCount} error/interrupt termination(s) across ${runs.length} run(s). Documented acceptable interrupts: ${allowed || 'none'}.`,
            dialoguePrompt: narrative.dialogue_prompt || 'Confirm whether these explicit failures represent healthy fail-closed rejections or broken assumptions in downstream dependencies.',
        };
    }
    if (maxWaitMs > waitAlertMs) {
        return {
            tension: 'unaccounted_delay',
            headline: `Unaccounted Delay: queue wait reached ${Math.round(maxWaitMs)} ms`,
            observedSummary: `All ${closedCount} boundary pair(s) closed 1:1, yet grey wait (${Math.round(maxWaitMs)} ms) exceeded ${waitAlertMs} ms threshold.`,
            dialoguePrompt: narrative.dialogue_prompt || 'Does a human hold or downstream backoff explain this wait, or is hidden queuing eroding the stated promise?',
        };
    }
    return {
        tension: 'aligned',
        headline: `Aligned: ${closedCount}/${closedCount} pair(s) fulfill stated promise`,
        observedSummary: `Observed runtime telemetry across ${runs.length} run(s) closes 1:1 within wait budget (${Math.round(maxWaitMs)} ms max queue wait).`,
        dialoguePrompt: 'No signal divergence detected. Re-check periodically so the stated narrative does not go stale as workflows evolve.',
    };
}
//# sourceMappingURL=ui.js.map