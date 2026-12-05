const CATEGORY_COLORS = {
  Volcanic: "#ff4d4d",
  Tectonic: "#f59e0b",
  Anomaly: "#a855f7",
  Atmospheric: "#38bdf8"
};

let allEvents = [];
let activeCategory = "All";
let searchQuery = "";
let markersLayer = null;
let activeBaseLayer = null;

// Initialize Leaflet Map
const map = L.map("map", {
  center: [20, 15],
  zoom: 2.5,
  minZoom: 2,
  maxZoom: 16,
  zoomControl: false,
  worldCopyJump: true
});

L.control.zoom({ position: "bottomright" }).addTo(map);

// Terrain Tile Layers (Free, no API key required)
// Dark Mode: Esri World Imagery (rich physical satellite terrain) + Boundaries/Labels
const darkTerrainLayer = L.layerGroup([
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      attribution: "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics",
      maxZoom: 16
    }
  ),
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 16,
      pane: "overlayPane"
    }
  )
]);

// Light Mode: Esri World Topo Map (crisp light shaded-relief terrain + elevation & labels)
const lightTerrainLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
  {
    attribution: "Tiles © Esri — Esri, DeLorme, NAVTEQ, TomTom, USGS",
    maxZoom: 16
  }
);

// Theme Switcher
const themeToggleBtn = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const themeLabel = document.getElementById("themeLabel");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("earth-atlas-theme", theme);

  if (activeBaseLayer) {
    map.removeLayer(activeBaseLayer);
  }

  if (theme === "light") {
    activeBaseLayer = lightTerrainLayer;
    themeIcon.textContent = "🌙";
    themeLabel.textContent = "Dark";
  } else {
    activeBaseLayer = darkTerrainLayer;
    themeIcon.textContent = "☀️";
    themeLabel.textContent = "Light";
  }

  activeBaseLayer.addTo(map);
}

const initialTheme = localStorage.getItem("earth-atlas-theme") || "dark";
applyTheme(initialTheme);

themeToggleBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
});

markersLayer = L.layerGroup().addTo(map);

// DOM Elements
const dossierEl = document.getElementById("dossier");
const closeDossierBtn = document.getElementById("closeDossier");
const searchInput = document.getElementById("searchInput");
const filterPills = document.getElementById("filterPills");
const randomBtn = document.getElementById("randomBtn");
const eventCounter = document.getElementById("eventCounter");

function createMarkerIcon(category) {
  const color = CATEGORY_COLORS[category] || "#ffffff";
  return L.divIcon({
    className: "",
    html: `<div class="atlas-marker" style="background:${color}; color:${color};"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
}

function renderMarkers() {
  markersLayer.clearLayers();

  const filtered = allEvents.filter((ev) => {
    const matchesCategory = activeCategory === "All" || ev.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.location.toLowerCase().includes(q) ||
      String(ev.year).includes(q) ||
      ev.category.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  filtered.forEach((ev) => {
    const marker = L.marker(ev.coords, {
      icon: createMarkerIcon(ev.category),
      title: ev.title
    });

    marker.bindTooltip(`<strong>${ev.title}</strong><br/>${ev.date}`, {
      direction: "top",
      offset: [0, -10]
    });

    marker.on("click", () => openDossier(ev));
    marker.addTo(markersLayer);
  });

  eventCounter.textContent = `${filtered.length} / ${allEvents.length} events`;
}

function openDossier(ev) {
  const color = CATEGORY_COLORS[ev.category] || "#ffffff";

  const catEl = document.getElementById("dossierCategory");
  catEl.textContent = ev.category;
  catEl.style.color = color;
  catEl.style.border = `1px solid ${color}55`;

  document.getElementById("dossierSeverity").textContent = ev.severity;
  document.getElementById("dossierTitle").textContent = ev.title;
  document.getElementById("dossierLocation").textContent = `${ev.location} • ${ev.date}`;
  document.getElementById("dossierSummary").textContent = ev.summary;
  document.getElementById("dossierCoords").textContent = `${ev.coords[0].toFixed(4)}, ${ev.coords[1].toFixed(4)}`;

  document.getElementById("dossierMore").href = `event.html?id=${encodeURIComponent(ev._path)}`;

  const imgWrap = document.getElementById("dossierImageWrap");
  const imgEl = document.getElementById("dossierImage");
  if (ev.image) {
    imgEl.src = ev.image;
    imgEl.alt = ev.title;
    imgWrap.classList.remove("hidden");
  } else {
    imgWrap.classList.add("hidden");
  }

  const statsGrid = document.getElementById("dossierStats");
  statsGrid.innerHTML = "";
  Object.entries(ev.stats || {}).forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "stat-card";
    card.innerHTML = `<span class="stat-label">${label}</span><span class="stat-value">${value}</span>`;
    statsGrid.appendChild(card);
  });

  const videoBtn = document.getElementById("dossierVideo");
  if (ev.videoUrl) {
    videoBtn.href = ev.videoUrl;
    videoBtn.classList.remove("hidden");
  } else {
    videoBtn.classList.add("hidden");
  }

  dossierEl.classList.remove("hidden");
  dossierEl.setAttribute("aria-hidden", "false");

  map.flyTo(ev.coords, 6, { duration: 1.4 });
}

function closeDossier() {
  dossierEl.classList.add("hidden");
  dossierEl.setAttribute("aria-hidden", "true");
}

// Event Listeners
closeDossierBtn.addEventListener("click", closeDossier);
map.on("click", closeDossier);

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderMarkers();
});

filterPills.addEventListener("click", (e) => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  filterPills.querySelectorAll(".pill").forEach((p) => p.classList.remove("active"));
  btn.classList.add("active");
  activeCategory = btn.dataset.category;
  renderMarkers();
});

randomBtn.addEventListener("click", () => {
  if (!allEvents.length) return;
  const pick = allEvents[Math.floor(Math.random() * allEvents.length)];
  openDossier(pick);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeDossier();
});

// Load each individual event JSON listed in events/index.json
async function init() {
  try {
    const indexRes = await fetch("events/index.json");
    if (!indexRes.ok) throw new Error("Failed to load events/index.json");
    const paths = await indexRes.json();

    const loaded = await Promise.all(
      paths.map((path) =>
        fetch(`events/${path}.json`).then((res) => {
          if (!res.ok) throw new Error(`Failed to load events/${path}.json`);
          return res.json().then((data) => ({ ...data, _path: path }));
        })
      )
    );

    allEvents = loaded;
    renderMarkers();
  } catch (err) {
    console.error(err);
    eventCounter.textContent = "Error loading events";
  }
}

init();
