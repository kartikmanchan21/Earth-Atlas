# Earth Atlas

An interactive world map and archive exploring major geological disasters, volcanic eruptions, tectonic megathrusts, and unexplained natural anomalies.

**Live Site:** [https://kartikmanchan21.github.io/Earth-Atlas/](https://kartikmanchan21.github.io/Earth-Atlas/)

---

## About the Project

**Earth Atlas** turns historical and modern natural catastrophes into a visual, map-driven archive. Instead of reading through static articles, visitors can explore events geographically, see how they align with tectonic plate boundaries, compare their scale side by side, and scrub through history chronologically.

The project is built to be lightweight, modular, and 100% static—running directly on GitHub Pages with no backend, build tools, or map API keys required.

---

## Features

### Map & Visuals
* **Interactive Fullscreen World Map:** Smooth pan, zoom, and `flyTo` camera transitions when selecting events.
* **Terrain & Black Map Switcher:** Compact icon-only toggle at the bottom right to switch instantly between detailed satellite/topographic terrain and a minimal dark canvas map.
* **Tectonic Plate Boundaries Overlay:** Toggleable **Plates** layer that displays global fault lines and the Ring of Fire using live GeoJSON data.
* **Scaled Impact & Blast Radius Rings:** Clicking any event draws a real-scale hazard circle on both the main map and the dossier mini-map (such as Lake Nyos's 25 km CO₂ zone or Mount St. Helens' 600 km² blast zone).
* **Color-Coded Pulsing Markers:** Distinct animated pins for `Volcanic`, `Tectonic`, `Anomaly`, and `Atmospheric` events.

### Exploration & Controls
* **Historical Timeline Scrubber:** Floating bottom-center slider (`79 CE – 2026`) with a **Play / Pause** button to watch disasters appear chronologically across the globe.
* **Side-by-Side Compare Mode:** Dedicated comparison modal to pit any two disasters against each other across severity, impact radius, and key metrics.
* **Live Search & Category Filtering:** Filter markers by category or search in real time by event title, location, or year.
* **Random Mystery:** Jump straight to a random event with a single click.
* **Keyboard Shortcuts:**
  * `/` — Focus the search bar
  * `R` — Jump to a random event
  * `←` / `→` — Cycle through filtered events
  * `Esc` — Close open cards, modals, or menus
* **Light / Auto / Dark Mode:** Profile dropdown menu with a 3-way appearance switcher (including OS-synced `Auto` mode) and a built-in keyboard shortcut guide.

### Full Event Dossiers (`event.html`)
* **Slide-Out Preview Cards:** Clicking any marker opens a quick summary card with key stats, coordinates, and a **See More →** button.
* **Dynamic Master Dossier Page:** A single `event.html` template dynamically loads any disaster via `?id=<category>/<id>`, displaying an in-depth overview, chronological timeline, aftermath analysis, and an epicenter mini-map.
* **Before / After Terrain Slider:** Built-in draggable comparison slider that automatically appears whenever `beforeImage` and `afterImage` are provided in an event's JSON file.
* **Related Events Bar:** Automatically recommends 3 related disasters at the bottom of every dossier page.

---

## Project Structure

Every disaster is stored in its own individual `.json` file sorted by category—no two events share a file.

```text
Earth-Atlas/
├── index.html                      # Main interactive map
├── event.html                      # Master dossier page template
├── README.md                       # Project documentation
├── css/
│   ├── style.css                   # Main map UI, themes, gradients & modals
│   └── event.css                   # Dossier layout, Before/After slider & related cards
├── js/
│   ├── app.js                      # Map logic, plates overlay, timeline, compare & shortcuts
│   └── event-page.js               # Dynamic JSON loader for event.html
└── events/
    ├── index.json                  # Sorted registry of event paths
    ├── volcanic/                   # 1 JSON file per volcanic event
    ├── tectonic/                   # 1 JSON file per tectonic event
    ├── anomaly/                    # 1 JSON file per natural anomaly
    └── atmospheric/                # 1 JSON file per atmospheric event
```

---

## How to Add a New Event

1. Create a new `.json` file inside the matching category folder in `events/` (for example, `events/volcanic/tambora-1815.json`) using this template:

```json
{
  "id": "tambora-1815",
  "title": "Mount Tambora Eruption",
  "date": "April 10, 1815",
  "year": 1815,
  "category": "Volcanic",
  "severity": "VEI 7",
  "location": "Sumbawa, Indonesia",
  "coords": [-8.25, 118.0],
  "impactRadiusKm": 150,
  "impactLabel": "Primary Ashfall & Pyroclastic Zone (~150 km)",
  "summary": "Short summary displayed on the map preview card.",
  "stats": {
    "Casualties": "71,000+",
    "Plume Height": "43 km"
  },
  "overview": [
    "Detailed paragraph 1.",
    "Detailed paragraph 2."
  ],
  "timeline": [
    { "time": "April 5, 1815", "detail": "Initial explosive phase begins." }
  ],
  "aftermath": "Triggered the 1816 'Year Without a Summer'.",
  "image": "",
  "beforeImage": "",
  "afterImage": "",
  "videoUrl": ""
}
```

2. Add `"volcanic/tambora-1815"` to the list in `events/index.json`.
3. Commit your changes—GitHub Pages will automatically add the marker, preview card, timeline entry, compare option, and full dossier page.

---

## Built With
* **HTML5, CSS3, Vanilla JavaScript (ES6+)**
* **[Leaflet.js 1.9.4](https://leafletjs.com/)** — Interactive mapping engine
* **Esri World Imagery, World Topo Map & World Dark Gray** — Free map tiles (no API key required)
* **PB2002 Tectonic Plates GeoJSON** — Global plate boundary overlay
* **Inter & JetBrains Mono** — Typography
* **GitHub Pages** — Static hosting
