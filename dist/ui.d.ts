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
export interface NarrativeContract {
    narrative_id?: string | null;
    stated_purpose: string;
    promise: string;
    consequence_if_broken?: string | null;
    assumptions?: string[];
    non_goals?: string[];
    acceptable_interrupts?: string[];
    dialogue_prompt?: string | null;
    owner_role?: string | null;
    reviewed_at?: string | null;
}
export type NarrativeTension = 'aligned' | 'broken_promise' | 'unaccounted_delay' | 'silent_drift' | 'stale_narrative' | 'unknown';
export interface NarrativeTensionAssessment {
    tension: NarrativeTension;
    headline: string;
    observedSummary: string;
    dialoguePrompt: string;
}
export interface CatalogV1 {
    schema_version: number | string;
    registry_id: string;
    source_system_id: string;
    reviewed_source_revision: string;
    source_revision_state: string;
    description?: string;
    narrative?: NarrativeContract | null;
    communities: Array<{
        id: string;
        name: string;
        description?: string;
        lifecycle: string;
    }>;
    domains: Array<{
        id: string;
        community_id: string;
        name: string;
        domain_type: string;
        lifecycle: string;
        narrative?: NarrativeContract | null;
    }>;
    assets: Array<{
        id: string;
        type: string;
        name: string;
        domain_id: string;
        lifecycle: string;
        narrative?: NarrativeContract | null;
        parent_asset_id?: string | null;
        composes?: string[];
        sources: Array<{
            repo: string;
            path: string;
            start_line: number;
            end_line: number;
            url?: string;
        }>;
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
export declare function parseJsonlStream(text: string): ParsedStream;
export declare function projectJourneys(events: PanoramicEventV1[], cohortFilter?: PanoramicCohort): ProjectedRun[];
export declare function projectGatesAndWaits(stamps: GateStampV1[]): ProjectedGateSpan[];
export declare function summarizeCatalog(catalog: CatalogV1): {
    sourceSystemId: string;
    reviewedRevision: string;
    revisionState: string;
    communityCount: number;
    domainCount: number;
    assetCount: number;
    anchorCount: number;
    narrativeCount: number;
};
export declare function evaluateNarrativeTension(narrative: NarrativeContract | null | undefined, runs: ProjectedRun[], waitAlertMs?: number): NarrativeTensionAssessment;
//# sourceMappingURL=ui.d.ts.map