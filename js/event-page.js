const CATEGORY_COLORS = {
  Volcanic: "#ff4d4d",
  Tectonic: "#f59e0b",
  Anomaly: "#a855f7",
  Atmospheric: "#38bdf8"
};

let miniMap = null;
let miniBaseLayer = null;

function createDarkTerrain() {
  return L.layerGroup([
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 16 }
    ),
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 16, pane: "overlayPane" }
    )
  ]);
}

function createLightTerrain() {
  return L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 16 }
  );
}

const themeToggleBtn = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const themeLabel = document.getElementById("themeLabel");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("earth-atlas-theme", theme);

  if (theme === "light") {
    themeIcon.textContent = "🌙";
    themeLabel.textContent = "Dark";
  } else {
    themeIcon.textContent = "☀️";
    themeLabel.textContent = "Light";
  }

  if (miniMap) {
    if (miniBaseLayer) miniMap.removeLayer(miniBaseLayer);
    miniBaseLayer = theme === "light" ? createLightTerrain() : createDarkTerrain();
    miniBaseLayer.addTo(miniMap);
  }
}

const initialTheme = localStorage.getItem("earth-atlas-theme") || "dark";
applyTheme(initialTheme);

themeToggleBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
});

async function loadEventPage() {
  const params = new URLSearchParams(window.location.search);
  const eventPath = params.get("id");

  if (!eventPath) {
    document.getElementById("evTitle").textContent = "No Event Selected";
    document.getElementById("evSummary").textContent = "Return to the map and choose a disaster marker.";
    document.getElementById("evCategory").textContent = "ERROR";
    return;
  }

  try {
    const res = await fetch(`events/${eventPath}.json`);
    if (!res.ok) throw new Error(`Could not load events/${eventPath}.json`);
    const ev = await res.json();

    const color = CATEGORY_COLORS[ev.category] || "#ffffff";
    document.title = `${ev.title} — Earth Atlas`;

    const catEl = document.getElementById("evCategory");
    catEl.textContent = ev.category;
    catEl.style.color = color;
    catEl.style.border = `1px solid ${color}55`;

    document.getElementById("evSeverity").textContent = ev.severity;
    document.getElementById("evTitle").textContent = ev.title;
    document.getElementById("evLocation").textContent = `${ev.location} • ${ev.date}`;
    document.getElementById("evSummary").textContent = ev.summary;
    document.getElementById("evCoords").textContent = `${ev.coords[0].toFixed(4)}, ${ev.coords[1].toFixed(4)}`;

    if (ev.image) {
      const imgEl = document.getElementById("evImage");
      imgEl.src = ev.image;
      imgEl.alt = ev.title;
      document.getElementById("evImageWrap").classList.remove("hidden");
    }

    const statsEl = document.getElementById("evStats");
    statsEl.innerHTML = "";
    Object.entries(ev.stats || {}).forEach(([label, value]) => {
      const card = document.createElement("div");
      card.className = "stat-card";
      card.innerHTML = `<span class="stat-label">${label}</span><span class="stat-value">${value}</span>`;
      statsEl.appendChild(card);
    });

    const overviewEl = document.getElementById("evOverview");
    overviewEl.innerHTML = "";
    (ev.overview || [ev.summary]).forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para;
      overviewEl.appendChild(p);
    });

    const timelineEl = document.getElementById("evTimeline");
    if (ev.timeline && ev.timeline.length) {
      timelineEl.innerHTML = "";
      ev.timeline.forEach((step) => {
        const li = document.createElement("li");
        li.innerHTML = `<span class="timeline-time">${step.time}</span><div class="timeline-detail">${step.detail}</div>`;
        timelineEl.appendChild(li);
      });
    } else {
      document.getElementById("evTimelineSection").classList.add("hidden");
    }

    if (ev.aftermath) {
      document.getElementById("evAftermath").textContent = ev.aftermath;
    } else {
      document.getElementById("evAftermathSection").classList.add("hidden");
    }

    if (ev.videoUrl) {
      const videoBtn = document.getElementById("evVideo");
      videoBtn.href = ev.videoUrl;
      videoBtn.classList.remove("hidden");
    }

    // Mini Location Map with terrain matching current theme
    miniMap = L.map("miniMap", {
      center: ev.coords,
      zoom: 5,
      zoomControl: false,
      attributionControl: false
    });

    const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
    miniBaseLayer = currentTheme === "light" ? createLightTerrain() : createDarkTerrain();
    miniBaseLayer.addTo(miniMap);

    const icon = L.divIcon({
      className: "",
      html: `<div class="atlas-marker" style="background:${color}; color:${color};"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    L.marker(ev.coords, { icon }).addTo(miniMap);
  } catch (err) {
    console.error(err);
    document.getElementById("evCategory").textContent = "NOT FOUND";
    document.getElementById("evTitle").textContent = "Event Not Found";
    document.getElementById("evSummary").textContent = "Could not load this disaster file.";
  }
}

loadEventPage();
```[cite: 74, 75, 77, 78, 79, 80]

Once you commit all 6 files on GitHub, wait ~30 seconds and press **`Ctrl + Shift + R`** to see the new terrain maps and theme switcher.
