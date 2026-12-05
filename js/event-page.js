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

const profileMenu = document.getElementById("profileMenu");
const profileTrigger = document.getElementById("profileTrigger");
const profileDropdown = document.getElementById("profileDropdown");
const themeSegmented = document.getElementById("themeSegmented");
const systemLightQuery = window.matchMedia("(prefers-color-scheme: light)");

function resolveTheme(pref) {
  if (pref === "auto") return systemLightQuery.matches ? "light" : "dark";
  return pref === "light" ? "light" : "dark";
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

  if (miniMap) {
    if (miniBaseLayer) miniMap.removeLayer(miniBaseLayer);
    miniBaseLayer = resolved === "light" ? createLightTerrain() : createDarkTerrain();
    miniBaseLayer.addTo(miniMap);
  }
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

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeCompare(); closeProfileModal(); if (profileDropdown) {
    profileDropdown.classList.add("hidden");
    profileTrigger.setAttribute("aria-expanded", "false");
  } }
});

// Before / After Slider Logic
function initBeforeAfterSlider(beforeSrc, afterSrc) {
  const section = document.getElementById("baSection");
  const beforeImg = document.getElementById("baBefore");
  const afterImg = document.getElementById("baAfter");
  const beforeWrap = document.getElementById("baBeforeWrap");
  const divider = document.getElementById("baDivider");
  const range = document.getElementById("baRange");

  beforeImg.src = beforeSrc;
  afterImg.src = afterSrc;
  section.classList.remove("hidden");

  range.addEventListener("input", (e) => {
    const val = Number(e.target.value);
    beforeWrap.style.clipPath = `inset(0 ${100 - val}% 0 0)`;
    divider.style.left = `${val}%`;
  });
}

let allArchiveEvents = [];
let currentEventObj = null;

const evCompareBtn = document.getElementById("evCompareBtn");
const compareModal = document.getElementById("compareModal");
const closeCompareBtn = document.getElementById("closeCompare");
const compareSelectA = document.getElementById("compareSelectA");
const compareSelectB = document.getElementById("compareSelectB");
const compareGrid = document.getElementById("compareGrid");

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
  const evA = allArchiveEvents[Number(compareSelectA.value)];
  if (!evA) return;
  const valB = compareSelectB.value;
  const colA = buildCompareCol(evA);
  const colB =
    valB === ""
      ? `<div class="compare-placeholder">
           <strong>Select a second disaster</strong>
           <span>Pick another event from the dropdown above to compare side by side.</span>
         </div>`
      : buildCompareCol(allArchiveEvents[Number(valB)]);
  compareGrid.innerHTML = colA + colB;
}

function setupCompareModal(allEvents, currentEv) {
  allArchiveEvents = allEvents;
  currentEventObj = currentEv;

  const optionsHtml = allArchiveEvents
    .map((ev, i) => `<option value="${i}">${ev.title} (${ev.year})</option>`)
    .join("");
  compareSelectA.innerHTML = optionsHtml;
  compareSelectB.innerHTML =
    `<option value="">-- Choose another disaster --</option>` + optionsHtml;

  const curIdx = allArchiveEvents.findIndex((e) => e.id === currentEv.id);
  if (curIdx >= 0) compareSelectA.value = String(curIdx);
  compareSelectB.value = "";
}

function closeCompare() {
  if (!compareModal) return;
  compareModal.classList.add("hidden");
  compareModal.setAttribute("aria-hidden", "true");
}

if (evCompareBtn && compareModal) {
  evCompareBtn.addEventListener("click", () => {
    if (!allArchiveEvents.length) return;
    if (currentEventObj) {
      const curIdx = allArchiveEvents.findIndex((e) => e.id === currentEventObj.id);
      if (curIdx >= 0) compareSelectA.value = String(curIdx);
    }
    compareSelectB.value = "";
    compareModal.classList.remove("hidden");
    compareModal.setAttribute("aria-hidden", "false");
    renderComparison();
    compareSelectB.focus();
  });

  closeCompareBtn.addEventListener("click", closeCompare);
  compareModal.addEventListener("click", (e) => {
    if (e.target === compareModal) closeCompare();
  });
  compareSelectA.addEventListener("change", renderComparison);
  compareSelectB.addEventListener("change", renderComparison);
}

// Related Events Bar + Compare Archive Loader
async function loadRelatedEvents(currentPath, currentEv) {
  try {
    const res = await fetch("events/index.json");
    if (!res.ok) return;
    const paths = await res.json();

    const loaded = await Promise.all(
      paths.map((path) =>
        fetch(`events/${path}.json`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => (d ? { ...d, _path: path } : null))
      )
    );

    const allValid = loaded.filter(Boolean);
    setupCompareModal(allValid, currentEv);

    const others = allValid.filter((e) => e._path !== currentPath);
    const sameCat = others.filter((e) => e.category === currentEv.category);
    const diffCat = others.filter((e) => e.category !== currentEv.category);
    const picks = [...sameCat, ...diffCat].slice(0, 3);

    if (!picks.length) return;

    const grid = document.getElementById("relatedGrid");
    grid.innerHTML = picks
      .map((ev) => {
        const color = CATEGORY_COLORS[ev.category] || "#ffffff";
        return `
          <a class="related-card" href="event.html?id=${encodeURIComponent(ev._path)}">
            <span class="badge" style="color:${color};border:1px solid ${color}55;">${ev.category}</span>
            <h3>${ev.title}</h3>
            <p class="related-meta">${ev.location} &bull; ${ev.date}</p>
          </a>
        `;
      })
      .join("");

    document.getElementById("relatedSection").classList.remove("hidden");
  } catch (err) {
    console.error("Failed to load related events:", err);
  }
}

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

    if (ev.beforeImage && ev.afterImage) {
      initBeforeAfterSlider(ev.beforeImage, ev.afterImage);
    }

    if (ev.impactRadiusKm) {
      const pill = document.getElementById("evImpactPill");
      pill.textContent = ev.impactLabel || `Impact Radius: ${ev.impactRadiusKm} km`;
      pill.classList.remove("hidden");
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

    // Mini Location Map + Impact Ring
    miniMap = L.map("miniMap", {
      center: ev.coords,
      zoom: ev.impactRadiusKm && ev.impactRadiusKm > 200 ? 4 : 6,
      zoomControl: false,
      attributionControl: false
    });

    const currentResolved = resolveTheme(localStorage.getItem("earth-atlas-theme") || "dark");
    miniBaseLayer = currentResolved === "light" ? createLightTerrain() : createDarkTerrain();
    miniBaseLayer.addTo(miniMap);

    if (ev.impactRadiusKm) {
      L.circle(ev.coords, {
        radius: ev.impactRadiusKm * 1000,
        color: color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.18,
        dashArray: "4 4"
      }).addTo(miniMap);
    }

    const icon = L.divIcon({
      className: "",
      html: `<div class="atlas-marker" style="background:${color}; color:${color};"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    L.marker(ev.coords, { icon }).addTo(miniMap);

    loadRelatedEvents(eventPath, ev);
  } catch (err) {
    console.error(err);
    document.getElementById("evCategory").textContent = "NOT FOUND";
    document.getElementById("evTitle").textContent = "Event Not Found";
    document.getElementById("evSummary").textContent = "Could not load this disaster file.";
  }
}


const DEFAULT_SVG_AVATAR = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>`;

let userProfile = { name: "Explorer", title: "Cartographer", avatar: "" };
try {
  const savedProf = JSON.parse(localStorage.getItem("earth-atlas-profile") || "{}");
  userProfile = { ...userProfile, ...savedProf };
} catch (_) {}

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
  if (profileDropdown) {
    profileDropdown.classList.add("hidden");
    profileTrigger.setAttribute("aria-expanded", "false");
  }
  draftAvatar = userProfile.avatar;
  profileNameInput.value = userProfile.name;
  profileTitleInput.value = userProfile.title;
  renderAvatarInto(pfpPreview, draftAvatar);
  profileModal.classList.remove("hidden");
  profileModal.setAttribute("aria-hidden", "false");
  profileNameInput.focus();
}

function closeProfileModal() {
  if (!profileModal) return;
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
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, 160, 160);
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

loadEventPage();
