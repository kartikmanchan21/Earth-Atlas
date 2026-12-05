const CATEGORY_COLORS = {
  Volcanic: "#ff4d4d",
  Tectonic: "#f59e0b",
  Anomaly: "#a855f7",
  Atmospheric: "#38bdf8"
};

let allEvents = [];
let filteredEvents = [];
let activeEventIndex = -1;
let activeCategory = "All";
let searchQuery = "";
let maxYear = 2026;
let markersLayer = null;
let impactLayer = null;
let platesLayer = null;
let platesVisible = false;
let activeBaseLayer = null;
let playInterval = null;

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

// Map Tile Layers (Free, no API key)
const darkTerrainLayer = L.layerGroup([
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics", maxZoom: 16 }
  ),
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 16, pane: "overlayPane" }
  )
]);

const lightTerrainLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
  { attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS", maxZoom: 16 }
);

const blackMapLayer = L.layerGroup([
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    { attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ", maxZoom: 16 }
  ),
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 16, pane: "overlayPane" }
  )
]);

// Profile Dropdown, Theme Switcher & Map Style Switcher
const profileMenu = document.getElementById("profileMenu");
const profileTrigger = document.getElementById("profileTrigger");
const profileDropdown = document.getElementById("profileDropdown");
const themeSegmented = document.getElementById("themeSegmented");
const mapStyleToggle = document.getElementById("mapStyleToggle");
const mapSwatch = document.getElementById("mapSwatch");
const systemLightQuery = window.matchMedia("(prefers-color-scheme: light)");

let mapStyle = localStorage.getItem("earth-atlas-map-style") || "terrain";

function resolveTheme(pref) {
  if (pref === "auto") return systemLightQuery.matches ? "light" : "dark";
  return pref === "light" ? "light" : "dark";
}

function updateMapLayer() {
  const resolvedTheme = document.documentElement.getAttribute("data-theme") || "dark";
  document.documentElement.setAttribute("data-map-style", mapStyle);

  if (activeBaseLayer) map.removeLayer(activeBaseLayer);

  if (mapStyle === "black") {
    activeBaseLayer = blackMapLayer;
    if (mapStyleToggle) mapStyleToggle.title = "Switch to Terrain Map";
    if (mapSwatch) mapSwatch.classList.add("terrain");
  } else {
    activeBaseLayer = resolvedTheme === "light" ? lightTerrainLayer : darkTerrainLayer;
    if (mapStyleToggle) mapStyleToggle.title = "Switch to Black Map";
    if (mapSwatch) mapSwatch.classList.remove("terrain");
  }

  activeBaseLayer.addTo(map);
}

function applyThemePreference(pref) {
  localStorage.setItem("earth-atlas-theme", pref);
  const resolved = resolveTheme(pref);
  document.documentElement.setAttribute("data-theme", resolved);

  if (themeSegmented) {
    themeSegmented.querySelectorAll(".theme-seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themeOption === pref);
    });
  }

  updateMapLayer();
}

if (mapStyleToggle) {
  mapStyleToggle.addEventListener("click", () => {
    mapStyle = mapStyle === "black" ? "terrain" : "black";
    localStorage.setItem("earth-atlas-map-style", mapStyle);
    updateMapLayer();
  });
}

applyThemePreference(localStorage.getItem("earth-atlas-theme") || "dark");

systemLightQuery.addEventListener("change", () => {
  if ((localStorage.getItem("earth-atlas-theme") || "dark") === "auto") {
    applyThemePreference("auto");
  }
});

if (profileTrigger && profileDropdown) {
  profileTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = !profileDropdown.classList.contains("hidden");
    profileDropdown.classList.toggle("hidden", isOpen);
    profileTrigger.setAttribute("aria-expanded", String(!isOpen));
  });

  document.addEventListener("click", (e) => {
    if (profileMenu && !profileMenu.contains(e.target)) {
      profileDropdown.classList.add("hidden");
      profileTrigger.setAttribute("aria-expanded", "false");
    }
  });
}

if (themeSegmented) {
  themeSegmented.addEventListener("click", (e) => {
    const btn = e.target.closest(".theme-seg-btn");
    if (!btn) return;
    applyThemePreference(btn.dataset.themeOption);
  });
}

// Layers
impactLayer = L.layerGroup().addTo(map);
markersLayer = L.layerGroup().addTo(map);

// Tectonic Plate Boundaries Toggle (GeoJSON)
const platesBtn = document.getElementById("platesBtn");

async function togglePlates() {
  platesVisible = !platesVisible;
  platesBtn.classList.toggle("active", platesVisible);

  if (!platesVisible) {
    if (platesLayer) map.removeLayer(platesLayer);
    return;
  }

  if (platesLayer) {
    platesLayer.addTo(map);
    return;
  }

  try {
    const res = await fetch(
      "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json"
    );
    if (!res.ok) throw new Error("Failed to load plate boundaries");
    const geojson = await res.json();
    platesLayer = L.geoJSON(geojson, {
      style: {
        color: "#f59e0b",
        weight: 1.6,
        opacity: 0.72,
        dashArray: "5 4"
      }
    });
    if (platesVisible) platesLayer.addTo(map);
  } catch (err) {
    console.error("Plate boundaries fetch failed:", err);
    platesVisible = false;
    platesBtn.classList.remove("active");
  }
}

platesBtn.addEventListener("click", togglePlates);

// DOM Elements
const dossierEl = document.getElementById("dossier");
const closeDossierBtn = document.getElementById("closeDossier");
const searchInput = document.getElementById("searchInput");
const filterPills = document.getElementById("filterPills");
const randomBtn = document.getElementById("randomBtn");
const eventCounter = document.getElementById("eventCounter");
const timelineSlider = document.getElementById("timelineSlider");
const timelineYear = document.getElementById("timelineYear");
const playTimelineBtn = document.getElementById("playTimelineBtn");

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

  filteredEvents = allEvents.filter((ev) => {
    const matchesCategory = activeCategory === "All" || ev.category === activeCategory;
    const matchesYear = ev.year <= maxYear;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.location.toLowerCase().includes(q) ||
      String(ev.year).includes(q) ||
      ev.category.toLowerCase().includes(q);
    return matchesCategory && matchesYear && matchesSearch;
  });

  filteredEvents.forEach((ev, idx) => {
    const marker = L.marker(ev.coords, {
      icon: createMarkerIcon(ev.category),
      title: ev.title
    });

    marker.bindTooltip(`<strong>${ev.title}</strong><br/>${ev.date}`, {
      direction: "top",
      offset: [0, -10]
    });

    marker.on("click", () => openDossier(ev, idx));
    marker.addTo(markersLayer);
  });

  eventCounter.textContent = `${filteredEvents.length} / ${allEvents.length} events`;
}

function drawImpactRing(ev, color) {
  impactLayer.clearLayers();
  if (!ev.impactRadiusKm) return;

  L.circle(ev.coords, {
    radius: ev.impactRadiusKm * 1000,
    color: color,
    weight: 1.5,
    fillColor: color,
    fillOpacity: 0.16,
    dashArray: "4 4"
  })
    .bindTooltip(ev.impactLabel || `Impact Radius: ${ev.impactRadiusKm} km`)
    .addTo(impactLayer);
}

function openDossier(ev, idx = -1) {
  activeEventIndex = idx >= 0 ? idx : filteredEvents.findIndex((e) => e.id === ev.id);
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

  const impactEl = document.getElementById("dossierImpact");
  if (ev.impactRadiusKm) {
    impactEl.textContent = `Impact Ring: ${ev.impactLabel || ev.impactRadiusKm + " km radius"}`;
    impactEl.classList.remove("hidden");
  } else {
    impactEl.classList.add("hidden");
  }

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

  drawImpactRing(ev, color);
  const targetZoom = ev.impactRadiusKm && ev.impactRadiusKm > 200 ? 4.5 : 6.5;
  map.flyTo(ev.coords, targetZoom, { duration: 1.3 });
}

function closeDossier() {
  dossierEl.classList.add("hidden");
  dossierEl.setAttribute("aria-hidden", "true");
  impactLayer.clearLayers();
}

// Timeline Scrubber
timelineSlider.addEventListener("input", (e) => {
  maxYear = Number(e.target.value);
  timelineYear.textContent = `≤ ${maxYear}`;
  renderMarkers();
});

function stopTimelinePlayback() {
  if (playInterval) {
    clearInterval(playInterval);
    playInterval = null;
    playTimelineBtn.innerHTML = "&#9654;";
  }
}

playTimelineBtn.addEventListener("click", () => {
  if (playInterval) {
    stopTimelinePlayback();
    return;
  }
  if (maxYear >= 2026) {
    maxYear = 79;
    timelineSlider.value = "79";
  }
  playTimelineBtn.innerHTML = "&#10074;&#10074;";
  playInterval = setInterval(() => {
    maxYear = Math.min(2026, maxYear + (maxYear < 1800 ? 60 : 5));
    timelineSlider.value = String(maxYear);
    timelineYear.textContent = `≤ ${maxYear}`;
    renderMarkers();
    if (maxYear >= 2026) stopTimelinePlayback();
  }, 120);
});

// Side-by-Side Compare Mode
const compareBtn = document.getElementById("compareBtn");
const dossierCompareBtn = document.getElementById("dossierCompare");
const compareModal = document.getElementById("compareModal");
const closeCompareBtn = document.getElementById("closeCompare");
const compareSelectA = document.getElementById("compareSelectA");
const compareSelectB = document.getElementById("compareSelectB");
const compareGrid = document.getElementById("compareGrid");

function populateCompareSelectors() {
  const optionsHtml = allEvents
    .map((ev, i) => `<option value="${i}">${ev.title} (${ev.year})</option>`)
    .join("");
  compareSelectA.innerHTML = optionsHtml;
  compareSelectB.innerHTML =
    `<option value="">-- Choose another disaster --</option>` + optionsHtml;
  if (allEvents.length > 1) {
    compareSelectA.value = "0";
    compareSelectB.value = "1";
  }
  renderComparison();
}

function buildCompareCol(ev) {
  const color = CATEGORY_COLORS[ev.category] || "#ffffff";
  const statsRows = Object.entries(ev.stats || {})
    .map(([k, v]) => `<div class="compare-row"><span>${k}</span><span>${v}</span></div>`)
    .join("");
  return `
    <div class="compare-col">
      <span class="badge" style="color:${color};border:1px solid ${color}55;">${ev.category}</span>
      <h3>${ev.title}</h3>
      <p class="compare-sub">${ev.location} &bull; ${ev.date}</p>
      <div class="compare-row"><span>Severity</span><span>${ev.severity}</span></div>
      <div class="compare-row"><span>Impact Radius</span><span>${ev.impactRadiusKm ? ev.impactRadiusKm + " km" : "N/A"}</span></div>
      ${statsRows}
    </div>
  `;
}

function renderComparison() {
  const evA = allEvents[Number(compareSelectA.value)];
  if (!evA) return;

  const valB = compareSelectB.value;
  const colA = buildCompareCol(evA);
  const colB =
    valB === ""
      ? `<div class="compare-placeholder">
           <strong>Select a second disaster</strong>
           <span>Pick another event from the dropdown above to compare side by side.</span>
         </div>`
      : buildCompareCol(allEvents[Number(valB)]);

  compareGrid.innerHTML = colA + colB;
}

function openCompareWith(eventId = null) {
  if (!allEvents.length) return;
  if (eventId) {
    const idx = allEvents.findIndex((e) => e.id === eventId);
    if (idx >= 0) {
      compareSelectA.value = String(idx);
      compareSelectB.value = "";
    }
  }
  compareModal.classList.remove("hidden");
  compareModal.setAttribute("aria-hidden", "false");
  renderComparison();
  if (eventId) compareSelectB.focus();
}

compareBtn.addEventListener("click", () => openCompareWith());

if (dossierCompareBtn) {
  dossierCompareBtn.addEventListener("click", () => {
    const current = filteredEvents[activeEventIndex];
    openCompareWith(current ? current.id : null);
  });
}

function closeCompare() {
  compareModal.classList.add("hidden");
  compareModal.setAttribute("aria-hidden", "true");
}

closeCompareBtn.addEventListener("click", closeCompare);
compareModal.addEventListener("click", (e) => {
  if (e.target === compareModal) closeCompare();
});
compareSelectA.addEventListener("change", renderComparison);
compareSelectB.addEventListener("change", renderComparison);

// General Listeners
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

function jumpRandom() {
  const pool = filteredEvents.length ? filteredEvents : allEvents;
  if (!pool.length) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  openDossier(pick);
}

randomBtn.addEventListener("click", jumpRandom);

// Keyboard Shortcuts (/, R, ArrowLeft, ArrowRight, Escape)
document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

  if (e.key === "Escape") {
    closeDossier();
    closeCompare();
    closeGuide();
    if (profileDropdown) {
      profileDropdown.classList.add("hidden");
      profileTrigger.setAttribute("aria-expanded", "false");
    }
    if (typing) document.activeElement.blur();
    return;
  }

  if (typing) return;

  if (e.key === "/") {
    e.preventDefault();
    searchInput.focus();
  } else if (e.key.toLowerCase() === "r") {
    e.preventDefault();
    jumpRandom();
  } else if (e.key === "ArrowRight" && filteredEvents.length) {
    e.preventDefault();
    const nextIdx = (activeEventIndex + 1) % filteredEvents.length;
    openDossier(filteredEvents[nextIdx], nextIdx);
  } else if (e.key === "ArrowLeft" && filteredEvents.length) {
    e.preventDefault();
    const prevIdx = (activeEventIndex - 1 + filteredEvents.length) % filteredEvents.length;
    openDossier(filteredEvents[prevIdx], prevIdx);
  }
});

// Load events from events/index.json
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
    populateCompareSelectors();
  } catch (err) {
    console.error(err);
    eventCounter.textContent = "Error loading events";
  }
}


// 3-Step First-Visit Welcome Guide Modal
const guideModal = document.getElementById("guideModal");
const openGuideBtn = document.getElementById("openGuideBtn");
const closeGuideBtn = document.getElementById("closeGuide");
const guideSkipBtn = document.getElementById("guideSkipBtn");
const guideBackBtn = document.getElementById("guideBackBtn");
const guideNextBtn = document.getElementById("guideNextBtn");
const guideStepBadge = document.getElementById("guideStepBadge");
const guideHeading = document.getElementById("guideHeading");
const guideDots = document.getElementById("guideDots");
const guideSteps = document.querySelectorAll(".guide-step");

const GUIDE_TITLES = [
  "Welcome to Earth Atlas",
  "Map Controls & Timeline",
  "Parameters, Compare & Shortcuts"
];
let currentGuideStep = 0;

function renderGuideStep(step) {
  currentGuideStep = Math.max(0, Math.min(GUIDE_TITLES.length - 1, step));

  guideSteps.forEach((el, idx) => {
    el.classList.toggle("hidden", idx !== currentGuideStep);
  });

  if (guideDots) {
    guideDots.querySelectorAll(".guide-dot").forEach((dot, idx) => {
      dot.classList.toggle("active", idx === currentGuideStep);
    });
  }

  if (guideStepBadge) guideStepBadge.textContent = `STEP ${currentGuideStep + 1} OF ${GUIDE_TITLES.length}`;
  if (guideHeading) guideHeading.textContent = GUIDE_TITLES[currentGuideStep];

  if (guideBackBtn) guideBackBtn.classList.toggle("hidden", currentGuideStep === 0);
  if (guideSkipBtn) guideSkipBtn.classList.toggle("hidden", currentGuideStep === GUIDE_TITLES.length - 1);
  if (guideNextBtn) {
    guideNextBtn.innerHTML =
      currentGuideStep === GUIDE_TITLES.length - 1 ? "Start Exploring" : "Next &rarr;";
  }
}

function openGuide(step = 0) {
  if (!guideModal) return;
  renderGuideStep(step);
  guideModal.classList.remove("hidden");
  guideModal.setAttribute("aria-hidden", "false");
}

function closeGuide() {
  if (!guideModal) return;
  guideModal.classList.add("hidden");
  guideModal.setAttribute("aria-hidden", "true");
  localStorage.setItem("earth-atlas-guide-seen", "true");
}

if (openGuideBtn) {
  openGuideBtn.addEventListener("click", () => {
    if (profileDropdown) {
      profileDropdown.classList.add("hidden");
      profileTrigger.setAttribute("aria-expanded", "false");
    }
    openGuide(0);
  });
}

if (closeGuideBtn) closeGuideBtn.addEventListener("click", closeGuide);
if (guideSkipBtn) guideSkipBtn.addEventListener("click", closeGuide);

if (guideBackBtn) {
  guideBackBtn.addEventListener("click", () => renderGuideStep(currentGuideStep - 1));
}

if (guideNextBtn) {
  guideNextBtn.addEventListener("click", () => {
    if (currentGuideStep >= GUIDE_TITLES.length - 1) {
      closeGuide();
    } else {
      renderGuideStep(currentGuideStep + 1);
    }
  });
}

if (guideDots) {
  guideDots.addEventListener("click", (e) => {
    const dot = e.target.closest(".guide-dot");
    if (!dot) return;
    renderGuideStep(Number(dot.dataset.dot));
  });
}

if (guideModal) {
  guideModal.addEventListener("click", (e) => {
    if (e.target === guideModal) closeGuide();
  });
}

// Show guide automatically on first visit
if (!localStorage.getItem("earth-atlas-guide-seen")) {
  setTimeout(() => openGuide(0), 450);
}

init();
window.addEventListener("load", () => map.invalidateSize());
