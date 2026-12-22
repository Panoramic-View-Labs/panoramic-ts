# panoramic-ts

Thin TypeScript / Node.js adapters and portable 4D/waterfall viewer for **Panoramic View Labs**.

## Planned Packages

- `@panoramic-view/core` — Generated `panoramic.*` semantic constants, typed boundary-pair builders, and context propagation helpers.
- `@panoramic-view/otel` — Thin bridge to `@opentelemetry/api` spans (enforcing high-cardinality metric prohibitions).
- `@panoramic-view/jsonl` — Serialized async JSONL evidence writer (`ZDOTS_APP_LOG` / configurable file sink).
- `@panoramic-view/ui` — Static, embeddable 4D Orbit & `Gates and Waits` waterfall viewer consuming `panoramic.event.v1` and `panoramic.catalog.v1`.
