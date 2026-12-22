import type { PanoramicEventV1 } from './event.ts';
import type { PanoramicCohort } from './semconv.ts';

export interface GateStampV1 {
  schema_version: 'panoramic.gate.v1';
  work_item_id: string;
  gate_id: string;
  owner_role: string;
  stamped_at: string;
  source_kind: string;
  source_ref: string;
  run_id?: string | null;
  span_kind?: 'gate_work' | 'nested_run' | 'grey_wait';
  duration_ms?: number | null;
  wait_ms?: number | null;
}

export interface CatalogV1 {
  schema_version: number | string;
  registry_id: string;
  source_system_id: string;
  reviewed_source_revision: string;
  source_revision_state: string;
  communities: Array<{ id: string; name: string; lifecycle: string }>;
  domains: Array<{ id: string; community_id: string; name: string; domain_type: string; lifecycle: string }>;
  assets: Array<{
    id: string;
    type: string;
    name: string;
    domain_id: string;
    lifecycle: string;
    sources: Array<{ repo: string; path: string; start_line: number; end_line: number; url?: string }>;
  }>;
}

export interface ParsedStream {
  events: PanoramicEventV1[];
  gates: GateStampV1[];
  skippedLines: number;
}

export interface ProjectedStep {
  observationId: string;
  observedAt: string;
  checkpointId: string;
  service: string;
  outcome: string;
  boundaryRole?: string;
  pairId?: string;
  gateId?: string;
  gateDisposition?: string;
  durationMs: number | null;
  queueWaitMs: number | null;
  handoffLatencyMs: number | null;
  elapsedSincePrevMs: number | null;
}

export interface ProjectedRun {
  runId: string;
  journeyId: string;
  workflowId: string;
  flowId: string;
  cohort: PanoramicCohort;
  steps: ProjectedStep[];
  openPairs: string[];
  closedPairs: string[];
  errorPairs: string[];
}

export interface ProjectedGateSpan {
  workItemId: string;
  gateId: string;
  ownerRole: string;
  spanKind: string;
  stampedAt: string;
  durationMs: number;
  waitMs: number;
  totalCostMs: number;
  sourceKind: string;
  sourceRef: string;
}

export function parseJsonlStream(text: string): ParsedStream {
  const events: PanoramicEventV1[] = [];
  const gates: GateStampV1[] = [];
  let skippedLines = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    try {
      const parsed = JSON.parse(line) as { schema_version?: string };
      if (parsed.schema_version === 'panoramic.event.v1') {
        events.push(parsed as PanoramicEventV1);
      } else if (parsed.schema_version === 'panoramic.gate.v1') {
        gates.push(parsed as GateStampV1);
      } else {
        skippedLines += 1;
      }
    } catch {
      skippedLines += 1;
    }
  }

  return { events, gates, skippedLines };
}

export function projectJourneys(
  events: PanoramicEventV1[],
  cohortFilter: PanoramicCohort = 'operational',
): ProjectedRun[] {
  const byRun = new Map<string, PanoramicEventV1[]>();
  for (const ev of events) {
    if (ev.cohort !== cohortFilter) continue;
    const list = byRun.get(ev.run_id) ?? [];
    list.push(ev);
    byRun.set(ev.run_id, list);
  }

  const runs: ProjectedRun[] = [];
  for (const [runId, list] of byRun.entries()) {
    list.sort((a, b) => Date.parse(a.observed_at) - Date.parse(b.observed_at));
    const pairRoles = new Map<string, Set<string>>();
    const steps: ProjectedStep[] = [];
    let prevMs: number | null = null;

    for (const ev of list) {
      const ts = Date.parse(ev.observed_at);
      const elapsedSincePrevMs =
        prevMs !== null && Number.isFinite(ts) ? Math.max(0, ts - prevMs) : null;
      if (Number.isFinite(ts)) prevMs = ts;

      if (ev.boundary?.pair_id) {
        const set = pairRoles.get(ev.boundary.pair_id) ?? new Set<string>();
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

    const openPairs: string[] = [];
    const closedPairs: string[] = [];
    const errorPairs: string[] = [];
    for (const [pairId, roles] of pairRoles.entries()) {
      if (roles.has('error')) errorPairs.push(pairId);
      if (roles.has('ingress') && (roles.has('egress') || roles.has('error'))) {
        closedPairs.push(pairId);
      } else if (roles.has('ingress')) {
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

export function projectGatesAndWaits(stamps: GateStampV1[]): ProjectedGateSpan[] {
  const byItem = new Map<string, GateStampV1[]>();
  for (const s of stamps) {
    const list = byItem.get(s.work_item_id) ?? [];
    list.push(s);
    byItem.set(s.work_item_id, list);
  }

  const spans: ProjectedGateSpan[] = [];
  for (const [workItemId, list] of byItem.entries()) {
    list.sort((a, b) => Date.parse(a.stamped_at) - Date.parse(b.stamped_at));
    let prevTs: number | null = null;
    for (const stamp of list) {
      const ts = Date.parse(stamp.stamped_at);
      const dur = stamp.duration_ms ?? 0;
      const wait =
        stamp.wait_ms ??
        (prevTs !== null && Number.isFinite(ts) ? Math.max(0, ts - prevTs - dur) : 0);
      if (Number.isFinite(ts)) prevTs = ts;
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

export function summarizeCatalog(catalog: CatalogV1) {
  return {
    sourceSystemId: catalog.source_system_id,
    reviewedRevision: catalog.reviewed_source_revision,
    revisionState: catalog.source_revision_state,
    communityCount: catalog.communities.length,
    domainCount: catalog.domains.length,
    assetCount: catalog.assets.length,
    anchorCount: catalog.assets.reduce((sum, a) => sum + a.sources.length, 0),
  };
}
