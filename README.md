# panoramic-ts

Thin TypeScript / Node.js adapters (`@panoramicviewlabs/core`) for **Panoramic View Labs**, extracted from Phalanx Duel's observability layer with zero mandatory runtime dependencies.

## Exports

- `@panoramicviewlabs/core/semconv` — generated `panoramic.*` constants and `PANORAMIC_METRIC_SAFE_ATTRS` from [`panoramicviewlabs/spec`](https://github.com/panoramicviewlabs/spec).
- `@panoramicviewlabs/core/event` — `buildEvent()`, `validateEvent()`, `metricLabels()`, `createPairId()`.
- `@panoramicviewlabs/core/jsonl` — serialized async `JsonlSink`, `sinkFromEnv()` (`PANORAMIC_SINK` / `ZDOTS_APP_LOG`).
- `@panoramicviewlabs/core/otel` — duck-typed OTel `SpanLike` bridge (`extractOtelContext()`, `attachToSpan()`).
- `@panoramicviewlabs/core/propagation` — `PanoramicCarrier` HTTP headers & subprocess env helpers.
- `@panoramicviewlabs/core/pair` — `startBoundaryPair()` paired `ingress` / `egress` / `error` timer handle.
- `@panoramicviewlabs/core/ui` & `ui/index.html` — static portable viewer + projection helpers (`parseJsonlStream()`, `projectJourneys()`, `projectGatesAndWaits()`, `summarizeCatalog()`).

## Verification

```sh
npm test
```
