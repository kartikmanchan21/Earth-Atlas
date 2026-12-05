const CATEGORY_COLORS = {
  Volcanic: "#ff4d4d",
  Tectonic: "#f59e0b",
  Anomaly: "#a855f7",
  Atmospheric: "#38bdf8"
};

const DEFAULT_SVG_AVATAR = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>`;

const DEFAULT_SETTINGS = {
  impactRings: true,
  hoverTooltips: true,
  smoothFly: true,
  cursorCoords: true,
  defaultPlates: false,
  defaultGrid: false,
  units: "km"
};

let userSettings = { ...DEFAULT_SETTINGS };
try {
  const savedSet = JSON.parse(localStorage.getItem("earth-atlas-settings") || "{}");
  userSettings = { ...DEFAULT_SETTINGS, ...savedSet };
} catch (_) {}

let userProfile = {
  name: "Explorer",
  title: "Cartographer",
  avatar: "" // can be data URL or emoji
};
try {
  const savedProf = JSON.parse(localStorage.getItem("earth-atlas-profile") || "{}");
  userProfile = { ...userProfile, ...savedProf };
} catch (_) {}

function formatRadius(km) {
  if (!km) return "N/A";
  if (userSettings.units === "mi") {
    return `${Math.round(km * 0.621371)} mi`;
  }
  return `${km} km`;
}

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
let gridLayer = null;
let gridVisible = false;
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

// Map Tile Layers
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

// ==========================================
// Profile Rendering & Edit Profile Modal
// ==========================================
function renderAvatarInto(el, avatarVal) {
  if (!el) return;
  if (!avatarVal) {
    el.innerHTML = DEFAULT_SVG_AVATAR;
  } else if (avatarVal.startsWith("data:") || avatarVal.startsWith("http")) {
    el.innerHTML = `<img src="${avatarVal}" alt="Profile avatar" />`;
  } else {
    el.textContent = avatarVal;
  }
}

function renderProfileUI() {
  const name = userProfile.name.trim() || "Explorer";
  const title = userProfile.title.trim() || "Cartographer";

  const navName = document.getElementById("navProfileName");
  const dropName = document.getElementById("dropdownUserName");
  const dropTag = document.getElementById("dropdownUserTag");
  if (navName) navName.textContent = name;
  if (dropName) dropName.textContent = name;
  if (dropTag) dropTag.textContent = title;

  renderAvatarInto(document.getElementById("navAvatarWrap"), userProfile.avatar);
  renderAvatarInto(document.getElementById("dropdownAvatarWrap"), userProfile.avatar);
}

renderProfileUI();

const profileModal = document.getElementById("profileModal");
const openProfileModalBtn = document.getElementById("openProfileModalBtn");
const closeProfileModalBtn = document.getElementById("closeProfileModal");
const cancelProfileBtn = document.getElementById("cancelProfileBtn");
const profileForm = document.getElementById("profileForm");
const profileNameInput = document.getElementById("profileNameInput");
const profileTitleInput = document.getElementById("profileTitleInput");
const pfpPreview = document.getElementById("pfpPreview");
const pfpFileInput = document.getElementById("pfpFileInput");
const pfpRemoveBtn = document.getElementById("pfpRemoveBtn");
const avatarPresets = document.getElementById("avatarPresets");
let draftAvatar = userProfile.avatar;

function openProfileModal() {
  closeDropdown();
  draftAvatar = userProfile.avatar;
  profileNameInput.value = userProfile.name;
  profileTitleInput.value = userProfile.title;
  renderAvatarInto(pfpPreview, draftAvatar);
  profileModal.classList.remove("hidden");
  profileModal.setAttribute("aria-hidden", "false");
  profileNameInput.focus();
}

function closeProfileModal() {
  profileModal.classList.add("hidden");
  profileModal.setAttribute("aria-hidden", "true");
}

if (openProfileModalBtn) openProfileModalBtn.addEventListener("click", openProfileModal);
if (closeProfileModalBtn) closeProfileModalBtn.addEventListener("click", closeProfileModal);
if (cancelProfileBtn) cancelProfileBtn.addEventListener("click", closeProfileModal);
if (profileModal) {
  profileModal.addEventListener("click", (e) => {
    if (e.target === profileModal) closeProfileModal();
  });
}

if (pfpFileInput) {
  pfpFileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Resize image to 160x160 data URL so it fits cleanly in localStorage
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 160, 160);
        draftAvatar = canvas.toDataURL("image/jpeg", 0.85);
        renderAvatarInto(pfpPreview, draftAvatar);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

if (pfpRemoveBtn) {
  pfpRemoveBtn.addEventListener("click", () => {
    draftAvatar = "";
    if (pfpFileInput) pfpFileInput.value = "";
    renderAvatarInto(pfpPreview, "");
  });
}

if (avatarPresets) {
  avatarPresets.addEventListener("click", (e) => {
    const btn = e.target.closest(".preset-avatar");
    if (!btn) return;
    draftAvatar = btn.dataset.emoji;
    renderAvatarInto(pfpPreview, draftAvatar);
  });
}

if (profileForm) {
  profileForm.addEventListener("submit", (e) => {
    e.preventDefault();
    userProfile = {
      name: profileNameInput.value.trim() || "Explorer",
      title: profileTitleInput.value.trim() || "Cartographer",
      avatar: draftAvatar
    };
    localStorage.setItem("earth-atlas-profile", JSON.stringify(userProfile));
    renderProfileUI();
    closeProfileModal();
  });
}

// ==========================================
// Settings Modal & Live Cursor Coordinates
// ==========================================
const settingsModal = document.getElementById("settingsModal");
const openSettingsModalBtn = document.getElementById("openSettingsModalBtn");
const closeSettingsModalBtn = document.getElementById("closeSettingsModal");
const doneSettingsBtn = document.getElementById("doneSettingsBtn");
const resetSettingsBtn = document.getElementById("resetSettingsBtn");
const cursorCoordsEl = document.getElementById("cursorCoords");

const setImpactRings = document.getElementById("setImpactRings");
const setHoverTooltips = document.getElementById("setHoverTooltips");
const setSmoothFly = document.getElementById("setSmoothFly");
const setCursorCoords = document.getElementById("setCursorCoords");
const setDefaultPlates = document.getElementById("setDefaultPlates");
const setDefaultGrid = document.getElementById("setDefaultGrid");
const setUnits = document.getElementById("setUnits");

function syncSettingsUI() {
  setImpactRings.checked = userSettings.impactRings;
  setHoverTooltips.checked = userSettings.hoverTooltips;
  setSmoothFly.checked = userSettings.smoothFly;
  setCursorCoords.checked = userSettings.cursorCoords;
  setDefaultPlates.checked = userSettings.defaultPlates;
  setDefaultGrid.checked = userSettings.defaultGrid;
  setUnits.value = userSettings.units;

  if (cursorCoordsEl) {
    cursorCoordsEl.classList.toggle("hidden", !userSettings.cursorCoords);
  }
}

function saveSettings() {
  userSettings = {
    impactRings: setImpactRings.checked,
    hoverTooltips: setHoverTooltips.checked,
    smoothFly: setSmoothFly.checked,
    cursorCoords: setCursorCoords.checked,
    defaultPlates: setDefaultPlates.checked,
    defaultGrid: setDefaultGrid.checked,
    units: setUnits.value
  };
  localStorage.setItem("earth-atlas-settings", JSON.stringify(userSettings));
  syncSettingsUI();
  renderMarkers();

  // Refresh open dossier impact ring & text if open
  if (!dossierEl.classList.contains("hidden") && filteredEvents[activeEventIndex]) {
    const ev = filteredEvents[activeEventIndex];
    const impactEl = document.getElementById("dossierImpact");
    if (ev.impactRadiusKm) {
      impactEl.textContent = `Impact Ring: ${ev.impactLabel || formatRadius(ev.impactRadiusKm) + " radius"}`;
    }
    drawImpactRing(ev, CATEGORY_COLORS[ev.category] || "#ffffff");
  }
}

syncSettingsUI();

map.on("mousemove", (e) => {
  if (!userSettings.cursorCoords || !cursorCoordsEl) return;
  const lat = e.latlng.lat.toFixed(2);
  const lng = (((e.latlng.lng + 180) % 360 + 360) % 360 - 180).toFixed(2);
  cursorCoordsEl.textContent = `${lat}°, ${lng}°`;
});

function openSettingsModal() {
  closeDropdown();
  syncSettingsUI();
  settingsModal.classList.remove("hidden");
  settingsModal.setAttribute("aria-hidden", "false");
}

function closeSettingsModal() {
  settingsModal.classList.add("hidden");
  settingsModal.setAttribute("aria-hidden", "true");
}

if (openSettingsModalBtn) openSettingsModalBtn.addEventListener("click", openSettingsModal);
if (closeSettingsModalBtn) closeSettingsModalBtn.addEventListener("click", closeSettingsModal);
if (doneSettingsBtn) doneSettingsBtn.addEventListener("click", closeSettingsModal);
if (settingsModal) {
  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  });
}

[setImpactRings, setHoverTooltips, setSmoothFly, setCursorCoords, setDefaultPlates, setDefaultGrid, setUnits].forEach(
  (el) => el && el.addEventListener("change", saveSettings)
);

if (resetSettingsBtn) {
  resetSettingsBtn.addEventListener("click", () => {
    userSettings = { ...DEFAULT_SETTINGS };
    localStorage.setItem("earth-atlas-settings", JSON.stringify(userSettings));
    syncSettingsUI();
    renderMarkers();
  });
}

// ==========================================
// Profile Dropdown, Theme & Map Style Switcher
// ==========================================
const profileMenu = document.getElementById("profileMenu");
const profileTrigger = document.getElementById("profileTrigger");
const profileDropdown = document.getElementById("profileDropdown");
const themeSegmented = document.getElementById("themeSegmented");
const mapStyleToggle = document.getElementById("mapStyleToggle");
const mapSwatch = document.getElementById("mapSwatch");
const systemLightQuery = window.matchMedia("(prefers-color-scheme: light)");

let mapStyle = localStorage.getItem("earth-atlas-map-style") || "terrain";

function closeDropdown() {
  if (profileDropdown) {
    profileDropdown.classList.add("hidden");
    profileTrigger.setAttribute("aria-expanded", "false");
  }
}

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
      closeDropdown();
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

// ==========================================
// Layers: Lat/Lon Graticule Grid & Tectonic Plates
// ==========================================
impactLayer = L.layerGroup().addTo(map);
markersLayer = L.layerGroup().addTo(map);

// Latitude & Longitude Grid Toggle
const gridBtn = document.getElementById("gridBtn");

function buildGraticuleLayer() {
  const group = L.layerGroup();
  const lineStyle = {
    color: "#38bdf8",
    weight: 1,
    opacity: 0.35,
    dashArray: "3 5",
    interactive: false
  };
  const equatorStyle = {
    color: "#38bdf8",
    weight: 1.5,
    opacity: 0.65,
    interactive: false
  };

  // Parallels (Latitude every 15°)
  for (let lat = -75; lat <= 75; lat += 15) {
    L.polyline([[lat, -180], [lat, 180]], lat === 0 ? equatorStyle : lineStyle).addTo(group);
    if (lat !== 0 && lat % 30 === 0) {
      const label = lat > 0 ? `${lat}°N` : `${Math.abs(lat)}°S`;
      L.marker([lat, -168], {
        interactive: false,
        icon: L.divIcon({
          className: "",
          html: `<span class="graticule-label">${label}</span>`,
          iconSize: [36, 16]
        })
      }).addTo(group);
    }
  }

  // Meridians (Longitude every 30°)
  for (let lng = -180; lng <= 180; lng += 30) {
    L.polyline([[-85, lng], [85, lng]], lng === 0 ? equatorStyle : lineStyle).addTo(group);
    if (lng > -180 && lng < 180 && lng % 60 === 0) {
      const label = lng === 0 ? "0°" : lng > 0 ? `${lng}°E` : `${Math.abs(lng)}°W`;
      L.marker([6, lng], {
        interactive: false,
        icon: L.divIcon({
          className: "",
          html: `<span class="graticule-label">${label}</span>`,
          iconSize: [36, 16]
        })
      }).addTo(group);
    }
  }

  return group;
}

function toggleGrid(forceState) {
  gridVisible = typeof forceState === "boolean" ? forceState : !gridVisible;
  gridBtn.classList.toggle("active", gridVisible);

  if (!gridVisible) {
    if (gridLayer) map.removeLayer(gridLayer);
    return;
  }

  if (!gridLayer) {
    gridLayer = buildGraticuleLayer();
  }
  gridLayer.addTo(map);
}

gridBtn.addEventListener("click", () => toggleGrid());

// Tectonic Plate Boundaries Toggle
const platesBtn = document.getElementById("platesBtn");

async function togglePlates(forceState) {
  platesVisible = typeof forceState === "boolean" ? forceState : !platesVisible;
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

platesBtn.addEventListener("click", () => togglePlates());

// Apply startup overlay settings
if (userSettings.defaultGrid) toggleGrid(true);
if (userSettings.defaultPlates) togglePlates(true);

// ==========================================
// Markers, Dossier & Timeline
// ==========================================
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

    if (userSettings.hoverTooltips) {
      marker.bindTooltip(`<strong>${ev.title}</strong><br/>${ev.date}`, {
        direction: "top",
        offset: [0, -10]
      });
    }

    marker.on("click", () => openDossier(ev, idx));
    marker.addTo(markersLayer);
  });

  eventCounter.textContent = `${filteredEvents.length} / ${allEvents.length} events`;
}

function drawImpactRing(ev, color) {
  impactLayer.clearLayers();
  if (!userSettings.impactRings || !ev.impactRadiusKm) return;

  L.circle(ev.coords, {
    radius: ev.impactRadiusKm * 1000,
    color: color,
    weight: 1.5,
    fillColor: color,
    fillOpacity: 0.16,
    dashArray: "4 4"
  })
    .bindTooltip(ev.impactLabel || `Impact Radius: ${formatRadius(ev.impactRadiusKm)}`)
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
    impactEl.textContent = `Impact Ring: ${ev.impactLabel || formatRadius(ev.impactRadiusKm) + " radius"}`;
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
  if (userSettings.smoothFly) {
    map.flyTo(ev.coords, targetZoom, { duration: 1.3 });
  } else {
    map.setView(ev.coords, targetZoom);
  }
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

// ==========================================
// Side-by-Side Compare Mode
// ==========================================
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
      <div class="compare-row"><span>Impact Radius</span><span>${formatRadius(ev.impactRadiusKm)}</span></div>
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

// ==========================================
// Interactive Spotlight Tour (Highlights & Labels Real UI Elements)
// ==========================================
const tourOverlay = document.getElementById("tourOverlay");
const tourHighlight = document.getElementById("tourHighlight");
const tourCallout = document.getElementById("tourCallout");
const tourStepLabel = document.getElementById("tourStepLabel");
const tourTitle = document.getElementById("tourTitle");
const tourBody = document.getElementById("tourBody");
const tourExtra = document.getElementById("tourExtra");
const tourCloseBtn = document.getElementById("tourCloseBtn");
const tourSkipBtn = document.getElementById("tourSkipBtn");
const tourBackBtn = document.getElementById("tourBackBtn");
const tourNextBtn = document.getElementById("tourNextBtn");
const openGuideBtn = document.getElementById("openGuideBtn");

const TOUR_STEPS = [
  {
    selector: "#filterPills",
    title: "1. Category Filters & Map Pins",
    body: "Filter disasters by Volcanic, Tectonic, Anomaly, or Atmospheric. Click any glowing marker on the globe to zoom in, see its real-scale Impact Ring, and open its dossier card.",
    extraHtml: `
      <div class="guide-cat-row" style="margin-bottom:0;">
        <span class="guide-cat-chip"><i class="dot volcanic"></i> Volcanic</span>
        <span class="guide-cat-chip"><i class="dot tectonic"></i> Tectonic</span>
        <span class="guide-cat-chip"><i class="dot anomaly"></i> Anomaly</span>
        <span class="guide-cat-chip"><i class="dot atmospheric"></i> Atmospheric</span>
      </div>`
  },
  {
    selector: "#tourSearch",
    title: "2. Instant Search (Shortcut: / )",
    body: "Type any disaster name, country, or year to filter markers in real time. Press the / key anywhere on the map to jump straight into search."
  },
  {
    selector: "#compareBtn",
    title: "3. Side-by-Side Compare Mode",
    body: "Compare any two disasters across severity, impact radius, casualties, and scientific stats. You can also launch Compare directly from any disaster card or full dossier page."
  },
  {
    selector: "#randomBtn",
    title: "4. Random Mystery (Shortcut: R)",
    body: "Not sure where to start? Click Random (or press R) to fly straight to a random geological disaster or unexplained anomaly."
  },
  {
    selector: "#timelineDock",
    title: "5. Historical Timeline Scrubber",
    body: "Drag the slider from 79 CE to 2026—or press the Play button—to watch disasters appear chronologically across the globe."
  },
  {
    selector: "#platesBtn",
    title: "6. Tectonic Plate Boundaries",
    body: "Toggle global tectonic fault lines and the Ring of Fire to see why earthquakes and volcanoes cluster where Earth's plates collide."
  },
  {
    selector: "#gridBtn",
    title: "7. Latitude & Longitude Grid",
    body: "Overlay parallels (N/S) and meridians (E/W) across the globe—plus live cursor coordinates in the bottom-left bar."
  },
  {
    selector: "#mapStyleToggle",
    title: "8. Terrain / Black Map & Scientific Scales",
    body: "Switch between satellite/topographic terrain and a minimal black map. Open Profile anytime for Light/Dark mode, Edit Profile, and Settings.",
    extraHtml: `
      <div class="param-grid" style="margin-bottom:0;">
        <div class="param-card"><code>VEI (0–8)</code><span>Volcanic Explosivity Index</span></div>
        <div class="param-card"><code>Mw</code><span>Earthquake Moment Magnitude</span></div>
        <div class="param-card"><code>Mt TNT</code><span>Meteor / Blast Energy Yield</span></div>
        <div class="param-card"><code>Cat 1–5</code><span>Hurricane Wind Scale</span></div>
      </div>`
  }
];

let currentTourStep = 0;

function positionTourCallout(targetRect) {
  const pad = 8;
  const hx = Math.max(4, targetRect.left - pad);
  const hy = Math.max(4, targetRect.top - pad);
  const hw = Math.min(window.innerWidth - 8, targetRect.width + pad * 2);
  const hh = Math.min(window.innerHeight - 8, targetRect.height + pad * 2);

  tourHighlight.style.left = `${hx}px`;
  tourHighlight.style.top = `${hy}px`;
  tourHighlight.style.width = `${hw}px`;
  tourHighlight.style.height = `${hh}px`;

  // Measure callout after updating content
  const cw = tourCallout.offsetWidth || 360;
  const ch = tourCallout.offsetHeight || 220;
  const margin = 14;

  // Prefer placing below target if in top half, else above target
  let top =
    targetRect.top < window.innerHeight / 2
      ? hy + hh + margin
      : hy - ch - margin;

  top = Math.max(12, Math.min(window.innerHeight - ch - 12, top));

  let left = hx + hw / 2 - cw / 2;
  left = Math.max(12, Math.min(window.innerWidth - cw - 12, left));

  tourCallout.style.top = `${top}px`;
  tourCallout.style.left = `${left}px`;
}

function renderTourStep(stepIdx) {
  currentTourStep = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIdx));
  const step = TOUR_STEPS[currentTourStep];

  tourStepLabel.textContent = `STEP ${currentTourStep + 1} OF ${TOUR_STEPS.length}`;
  tourTitle.textContent = step.title;
  tourBody.textContent = step.body;

  if (step.extraHtml) {
    tourExtra.innerHTML = step.extraHtml;
    tourExtra.classList.remove("hidden");
  } else {
    tourExtra.innerHTML = "";
    tourExtra.classList.add("hidden");
  }

  tourBackBtn.classList.toggle("hidden", currentTourStep === 0);
  tourSkipBtn.classList.toggle("hidden", currentTourStep === TOUR_STEPS.length - 1);
  tourNextBtn.innerHTML =
    currentTourStep === TOUR_STEPS.length - 1 ? "Finish Tour" : "Next &rarr;";

  const targetEl = document.querySelector(step.selector);
  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    positionTourCallout(rect);
  }
}

function openTour(stepIdx = 0) {
  closeDropdown();
  tourOverlay.classList.remove("hidden");
  tourOverlay.setAttribute("aria-hidden", "false");
  renderTourStep(stepIdx);
}

function closeTour() {
  if (!tourOverlay) return;
  tourOverlay.classList.add("hidden");
  tourOverlay.setAttribute("aria-hidden", "true");
  localStorage.setItem("earth-atlas-guide-seen", "true");
}

if (openGuideBtn) openGuideBtn.addEventListener("click", () => openTour(0));
if (tourCloseBtn) tourCloseBtn.addEventListener("click", closeTour);
if (tourSkipBtn) tourSkipBtn.addEventListener("click", closeTour);
if (tourBackBtn) tourBackBtn.addEventListener("click", () => renderTourStep(currentTourStep - 1));
if (tourNextBtn) {
  tourNextBtn.addEventListener("click", () => {
    if (currentTourStep >= TOUR_STEPS.length - 1) {
      closeTour();
    } else {
      renderTourStep(currentTourStep + 1);
    }
  });
}

window.addEventListener("resize", () => {
  if (!tourOverlay.classList.contains("hidden")) {
    renderTourStep(currentTourStep);
  }
});

// Keyboard Shortcuts
document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

  if (e.key === "Escape") {
    closeDossier();
    closeCompare();
    closeProfileModal();
    closeSettingsModal();
    closeTour();
    closeDropdown();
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

init();

// Auto-launch Interactive Spotlight Tour on first visit
if (!localStorage.getItem("earth-atlas-guide-seen")) {
  setTimeout(() => openTour(0), 500);
}

window.addEventListener("load", () => map.invalidateSize());
