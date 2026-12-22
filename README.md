# panoramic-ts

Thin TypeScript / Node.js adapters (`@panoramic-view/core`) for **Panoramic View Labs**, extracted from Phalanx Duel's observability layer with zero mandatory runtime dependencies.

## Exports

- `@panoramic-view/core/semconv` — generated `panoramic.*` constants and `PANORAMIC_METRIC_SAFE_ATTRS` from [`Panoramic-View-Labs/spec`](https://github.com/Panoramic-View-Labs/spec).
- `@panoramic-view/core/event` — `buildEvent()`, `validateEvent()`, `metricLabels()`, `createPairId()`.
- `@panoramic-view/core/jsonl` — serialized async `JsonlSink`, `sinkFromEnv()` (`PANORAMIC_SINK` / `ZDOTS_APP_LOG`).
- `@panoramic-view/core/otel` — duck-typed OTel `SpanLike` bridge (`extractOtelContext()`, `attachToSpan()`).
- `@panoramic-view/core/propagation` — `PanoramicCarrier` HTTP headers & subprocess env helpers.
- `@panoramic-view/core/pair` — `startBoundaryPair()` paired `ingress` / `egress` / `error` timer handle.
- `@panoramic-view/core/ui` & `ui/index.html` — static portable viewer + projection helpers (`parseJsonlStream()`, `projectJourneys()`, `projectGatesAndWaits()`, `summarizeCatalog()`).

## Verification

```sh
npm test
```
