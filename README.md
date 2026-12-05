# Earth Atlas

An interactive dark-mode map archive of geological disasters, volcanic eruptions, and natural anomalies built for GitHub Pages.

## Structure
- `index.html` — Fullscreen interactive world map (Esri World Dark Gray tiles, no API key needed).
- `event.html` — Single master template page that dynamically loads any disaster via `?id=<category>/<id>`.
- `events/index.json` — Sorted list of event paths (`category/id`) loaded by the map.
- `events/volcanic/`, `events/tectonic/`, `events/anomaly/`, `events/atmospheric/` — Strictly 1 `.json` file per disaster.

## How to Add a New Disaster
1. Drop a new `<id>.json` file into the matching category folder inside `events/` (copy any existing `.json` file as a template).
2. Add `"<category>/<id>"` to `events/index.json`.
