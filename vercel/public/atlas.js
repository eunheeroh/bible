// 성경탐험 — 🗺️ 성경 지도 · 👤 성경 인물 · 📜 역사 흐름(이야기 그래프)
// 데이터: atlas-data.js (ERAS, EVENTS, PLACES, ROUTES, PEOPLE, LINEAGE)
// 지도: Leaflet(vendor) + Natural Earth 지형 그림(퍼블릭 도메인, static/img/bible-lands-relief.jpg) 위에 한국어 지명 표시
// 그림이 위경도 격자(정거원통도법)라서 지도 좌표계도 EPSG:4326 을 씀 → 그림과 장소 위치가 정확히 맞음

const ERA = new Map(ERAS.map((e) => [e.id, e]));
const EVT = new Map(EVENTS.map((e) => [e.id, e]));
const PLC = new Map(PLACES.map((p) => [p.id, p]));
const PPL = new Map(PEOPLE.map((p) => [p.id, p]));
const RTE = new Map(ROUTES.map((r) => [r.id, r]));
const CAT_COLOR = { ot: "#a8742f", nt: "#a3412f", both: "#6b4a8a", minor: "#7c8794" };
// 가까이 붙은 장소는 지명 방향을 달리하거나(LABEL_DIR), 많이 확대했을 때만 이름을 보여 줌(TINY)
const LABEL_DIR = { jerusalem: "left", emmaus: "left", joppa: "left", caesarea: "left", elah: "left",
  samaria: "left", carmel: "left", capernaum: "top", kadesh: "left", goshen: "left", redsea: "left", tyre: "left",
  thessalonica: "top", berea: "left", corinth: "left", athens: "bottom", miletus: "bottom", ephesus: "right", patmos: "bottom",
  derbe: "bottom", iconium: "top", lystra: "left", pantioch: "top", perga: "bottom", paphos: "left", tarsus: "top" };
const TINY = new Set(["bethany", "olives", "cana", "megiddo"]);
const CAT_LABEL = { ot: "구약", nt: "신약", both: "구약·신약", minor: "여정 경유지" };
const REGIONS = [
  ["all", "성경의 세계", [[26.5, 11.5], [42.5, 49.5]]],
  ["land", "이스라엘 땅", [[30.9, 34.3], [33.3, 36.0]]],
  ["east", "애굽 · 메소포타미아", [[27.5, 29.5], [38.5, 49]]],
  ["paul", "바울의 세계", [[33.5, 11.5], [42.5, 37.5]]],
];

// ---------- 공통 조각 ----------
const atlasRefParts = (r) => r.split(":").map(Number);
const atlasRefText = (r) => { const [b, c, v] = atlasRefParts(r); return `${bookBy(b).name} ${c}:${v}`; };
const atlasRefHref = (r) => { const [b, c, v] = atlasRefParts(r); return `#/read/${b}/${c}/${v}`; };
const personChip = (id, label) => { const p = PPL.get(id); return p ? `<a class="pchip" href="#/atlas?tab=people&id=${id}"><span>${p.emoji}</span>${esc(p.name)}${label ? `<small>${esc(label)}</small>` : ""}</a>` : ""; };
const placeChip = (id) => { const p = PLC.get(id); return p ? `<a class="pchip place" href="#/atlas?tab=map&id=${id}"><span>📍</span>${esc(p.name)}</a>` : ""; };
const eventChip = (id) => { const e = EVT.get(id); return e ? `<a class="pchip event" href="#/atlas?tab=history&id=${id}"><span>${e.emoji}</span>${esc(e.title)}</a>` : ""; };
const eraBadge = (id) => { const e = ERA.get(id); return e ? `<span class="era-badge" style="--c:${e.color}">${esc(e.name)}</span>` : ""; };
const eventsWith = (key, id) => EVENTS.filter((e) => (e[key] || []).includes(id));
const peopleAt = (placeId) => PEOPLE.filter((p) => p.places.includes(placeId));
const section = (title, html) => html ? `<div class="ad-sec"><h4>${title}</h4><div class="chips">${html}</div></div>` : "";

// 핵심 구절: 본문을 받아 와서 인용으로 보여 주기
async function fillQuotes(el, refs) {
  if (!el) return;
  if (!refs?.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<h4>핵심 구절</h4><p class="muted">불러오는 중…</p>`;
  try {
    const list = await api(`/api/verses?refs=${refs.join(",")}`);
    const byRef = new Map(list.map((x) => [`${x.book_order}:${x.chapter}:${x.verse}`, x]));
    el.innerHTML = `<h4>핵심 구절</h4>` + refs.map((r) => {
      const x = byRef.get(r);
      return x ? `<blockquote class="quote"><p>${esc(x.text)}</p><a href="${atlasRefHref(r)}">📖 ${esc(atlasRefText(r))}</a></blockquote>` : "";
    }).join("");
  } catch { el.innerHTML = ""; }
}

// Leaflet 은 지도 탭을 열 때만 불러옴
let leafletLoading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "vendor/leaflet/leaflet.css";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "vendor/leaflet/leaflet.js";
    js.onload = resolve; js.onerror = reject;
    document.head.appendChild(js);
  });
  return leafletLoading;
}
let atlasMap = null;

// ---------- 화면 ----------
async function viewAtlas(params) {
  currentBook = 0;
  renderMenu();
  document.querySelectorAll(".nav-btn.nav-atlas").forEach((n) => n.classList.add("current"));
  const tab = params.get("tab") || "map";
  const TABS = [["map", "🗺️ 성경 지도"], ["people", "👤 성경 인물"], ["history", "📜 역사 흐름"]];
  if (atlasMap) { atlasMap.remove(); atlasMap = null; }

  main.innerHTML = `<div class="wrap atlas">
    <div class="atlas-head">
      <div class="eyebrow">성경탐험 · 지역 · 인물 · 역사</div>
      <h1>성경 속 세계를 탐험해요</h1>
      <p>장소 ${PLACES.length}곳 · 인물 ${PEOPLE.length}명 · 사건 ${EVENTS.length}개가 서로 연결되어 있어요. 이름을 누르면 그곳으로 이동합니다.</p>
    </div>
    <nav class="atlas-tabs">${TABS.map(([k, t]) => `<a class="${k === tab ? "active" : ""}" href="#/atlas?tab=${k}">${t}</a>`).join("")}</nav>
    <section id="atlasBody"></section>
    <p class="atlas-note">연대는 전통적인 연대에 따른 대략치이며, 일부 장소의 위치와 연대는 학설에 따라 다릅니다.
      지도 배경: Natural Earth (퍼블릭 도메인) · naturalearthdata.com</p>
  </div>
  ${footer()}`;
  const body = $("#atlasBody");
  if (tab === "people") renderPeople(body, params.get("id"));
  else if (tab === "history") renderHistory(body, params.get("id"));
  else await renderMap(body, params.get("id"), params.get("route"));
  main.scrollTop = 0;
}

// ---------- 🗺️ 지도 ----------
async function renderMap(body, placeId, routeId) {
  body.innerHTML = `
    <div class="map-tools">
      <div class="chips" id="regionBtns">${REGIONS.map(([k, t]) => `<button class="chip" data-region="${k}">${t}</button>`).join("")}</div>
      <div class="chips" id="routeBtns"><span class="label">여정 따라가기</span>${ROUTES.map((r) => `<button class="chip route" data-route="${r.id}" style="--c:${r.color}">${esc(r.name)}</button>`).join("")}</div>
    </div>
    <div class="map-layout">
      <div class="map-box"><div id="bibleMap"></div>
        <div class="legend">${["ot", "nt", "both", "minor"].map((c) => `<span><i style="background:${CAT_COLOR[c]}"></i>${CAT_LABEL[c]}</span>`).join("")}</div>
      </div>
      <aside class="atlas-detail" id="mapDetail">
        <div class="ad-empty">📍 지도에서 장소를 누르거나<br>위의 <b>여정 따라가기</b>를 골라 보세요.</div>
      </aside>
    </div>
    <div class="place-index">
      <input id="placeFilter" class="gloss-filter" placeholder="장소 찾기 (예: 베들레헴, 바벨론)" autocomplete="off">
      <div class="chips" id="placeList"></div>
    </div>`;

  const renderList = (q = "") => {
    $("#placeList").innerHTML = PLACES.filter((p) => !q || p.name.includes(q) || p.en.toLowerCase().includes(q.toLowerCase()))
      .map((p) => `<button class="pchip place" data-place="${p.id}"><i style="background:${CAT_COLOR[p.cat]}"></i>${esc(p.name)}</button>`).join("");
  };
  renderList();
  $("#placeFilter").oninput = (e) => renderList(e.target.value.trim());

  try { await loadLeaflet(); }
  catch { $("#bibleMap").innerHTML = `<div class="ad-empty">지도를 불러오지 못했어요.</div>`; return; }
  // 그림 범위: 서경 9.5°~동경 50.5°, 북위 23.5°~44.5° (1도 = 60픽셀)
  const RELIEF = [[23.5, 9.5], [44.5, 50.5]];
  const map = L.map("bibleMap", { crs: L.CRS.EPSG4326, zoomSnap: 0.5, minZoom: 2, maxZoom: 8.5,
    maxBounds: RELIEF, maxBoundsViscosity: 0.9, attributionControl: true });
  atlasMap = map;
  L.imageOverlay("img/bible-lands-relief.jpg", RELIEF, {
    attribution: 'Natural Earth (public domain)',
  }).addTo(map);

  const markers = new Map();
  PLACES.forEach((p) => {
    const m = L.circleMarker([p.lat, p.lng], {
      radius: p.major ? 9 : p.cat === "minor" ? 5 : 7, color: "#fff", weight: 2,
      fillColor: CAT_COLOR[p.cat], fillOpacity: 0.95,
    }).addTo(map);
    const dir = LABEL_DIR[p.id] || "right";
    const off = { right: [8, 0], left: [-8, 0], top: [0, -8], bottom: [0, 8] }[dir];
    m.bindTooltip(p.name, { permanent: true, direction: dir, offset: off,
      className: `map-label ${p.major ? "major" : ""} ${p.cat === "minor" ? "minor" : ""} ${TINY.has(p.id) ? "tiny" : ""}` });
    m.on("click", () => selectPlace(p.id, false));
    markers.set(p.id, m);
  });
  const updateLabels = () => {
    const z = map.getZoom(), box = $("#bibleMap");
    box.classList.toggle("z-far", z < 4.5);
    box.classList.toggle("z-mid", z >= 4.5 && z < 6);
    box.classList.toggle("z-near", z < 7.5);
  };
  map.on("zoomend", updateLabels);

  let routeLayer = null, selected = null;
  const clearRoute = () => { if (routeLayer) { routeLayer.remove(); routeLayer = null; } document.querySelectorAll("#routeBtns .chip").forEach((b) => b.classList.remove("active")); };
  const highlight = (id) => {
    if (selected) markers.get(selected)?.setStyle({ color: "#fff", weight: 2 });
    selected = id;
    if (id) markers.get(id)?.setStyle({ color: "#2b1d12", weight: 4 }).bringToFront();
  };

  function selectPlace(id, fly = true) {
    const p = PLC.get(id);
    if (!p) return;
    highlight(id);
    history.replaceState(null, "", `#/atlas?tab=map&id=${id}`);
    if (fly) map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 7), { duration: 0.8 });
    const ppl = peopleAt(id), evs = eventsWith("places", id), rts = ROUTES.filter((r) => r.stops.includes(id));
    $("#mapDetail").innerHTML = `
      <div class="ad-head"><span class="ad-icon" style="background:${CAT_COLOR[p.cat]}">📍</span>
        <div><h3>${esc(p.name)}</h3><div class="sub">${esc(p.en)} · ${CAT_LABEL[p.cat]}</div></div></div>
      <p class="ad-text">${esc(p.text)}</p>
      ${section("이곳의 인물", ppl.map((x) => personChip(x.id)).join(""))}
      ${section("이곳에서 일어난 일", evs.map((e) => eventChip(e.id)).join(""))}
      ${section("지나간 여정", rts.map((r) => `<button class="pchip" data-route="${r.id}"><span style="color:${r.color}">➜</span>${esc(r.name)}</button>`).join(""))}
      <div class="ad-quotes" id="mapQuotes"></div>`;
    fillQuotes($("#mapQuotes"), p.refs);
    if (innerWidth < 860) $("#mapDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showRoute(id) {
    const r = RTE.get(id);
    if (!r) return;
    clearRoute();
    highlight(null);
    history.replaceState(null, "", `#/atlas?tab=map&route=${id}`);
    document.querySelector(`#routeBtns [data-route="${id}"]`)?.classList.add("active");
    const pts = r.stops.map((s) => [PLC.get(s).lat, PLC.get(s).lng]);
    routeLayer = L.layerGroup().addTo(map);
    L.polyline(pts, { color: r.color, weight: 9, opacity: 0.18 }).addTo(routeLayer);
    L.polyline(pts, { color: r.color, weight: 3.5, opacity: 0.95, dashArray: "8 7" }).addTo(routeLayer);
    const seen = new Set();
    r.stops.forEach((s, i) => {
      if (seen.has(s)) return;
      seen.add(s);
      const p = PLC.get(s);
      L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "route-num", html: `<span style="background:${r.color}">${i + 1}</span>`, iconSize: [22, 22], iconAnchor: [11, 26] }), interactive: false }).addTo(routeLayer);
    });
    map.flyToBounds(L.latLngBounds(pts).pad(0.25), { duration: 0.9 });
    $("#mapDetail").innerHTML = `
      <div class="ad-head"><span class="ad-icon" style="background:${r.color}">➜</span>
        <div><h3>${esc(r.name)}</h3><div class="sub">${r.stops.length}개 지점</div></div></div>
      <p class="ad-text">${esc(r.text)}</p>
      <ol class="route-steps">${r.stops.map((s) => `<li><button data-place="${s}">${esc(PLC.get(s).name)}</button></li>`).join("")}</ol>
      ${section("관련 사건", EVENTS.filter((e) => e.route === id || (id === "exodus" && e.era === "exodus") || (id === "abraham" && e.id === "abraham_call")).map((e) => eventChip(e.id)).join(""))}
      <div class="ad-quotes" id="mapQuotes"></div>`;
    fillQuotes($("#mapQuotes"), r.refs);
  }

  body.addEventListener("click", (e) => {
    const rg = e.target.closest("[data-region]"), rt = e.target.closest("[data-route]"), pl = e.target.closest("[data-place]");
    if (rg) { const reg = REGIONS.find((x) => x[0] === rg.dataset.region); map.flyToBounds(reg[2], { duration: 0.8 }); }
    if (rt) { e.preventDefault(); showRoute(rt.dataset.route); }
    if (pl) { e.preventDefault(); selectPlace(pl.dataset.place); }
  });

  map.fitBounds(REGIONS[0][2]);
  updateLabels();
  setTimeout(() => map.invalidateSize(), 50);
  if (routeId) showRoute(routeId);
  else if (placeId) { map.setView([PLC.get(placeId)?.lat || 31.7, PLC.get(placeId)?.lng || 35.2], 7); selectPlace(placeId, false); }
}

// ---------- 👤 인물 ----------
function renderPeople(body, personId) {
  const lineage = LINEAGE.map(([id, label]) => id
    ? `<a class="lin-node" href="#/atlas?tab=people&id=${id}"><span>${PPL.get(id).emoji}</span>${esc(label)}</a>`
    : `<span class="lin-node ghost">${esc(label)}</span>`).join(`<span class="lin-arrow">→</span>`);
  const erasWithPeople = ERAS.filter((e) => PEOPLE.some((p) => p.era === e.id));
  body.innerHTML = `
    <div class="lineage-card">
      <h3>🌳 예수님까지 이어진 족보 <small>마태복음 1장 · 누가복음 3장</small></h3>
      <div class="lineage">${lineage}</div>
    </div>
    <div class="people-tools">
      <div class="chips" id="eraFilter"><button class="chip active" data-era="">전체</button>${erasWithPeople.map((e) => `<button class="chip" data-era="${e.id}" style="--c:${e.color}">${esc(e.name)}</button>`).join("")}</div>
      <input id="personFilter" class="gloss-filter" placeholder="인물 찾기 (예: 다윗, 바울)" autocomplete="off">
    </div>
    <div class="people-layout">
      <div class="people-grid" id="peopleGrid"></div>
      <aside class="atlas-detail" id="personDetail"><div class="ad-empty">👤 인물을 눌러 이야기를 읽어 보세요.</div></aside>
    </div>`;
  let era = "", q = "";
  const renderGrid = () => {
    $("#peopleGrid").innerHTML = PEOPLE.filter((p) => (!era || p.era === era) && (!q || p.name.includes(q) || p.en.toLowerCase().includes(q.toLowerCase())))
      .map((p) => `<button class="person-card ${p.id === personId ? "active" : ""}" data-person="${p.id}" style="--c:${ERA.get(p.era).color}">
        <span class="pc-emoji">${p.emoji}</span><b>${esc(p.name)}</b><small>${esc(p.role)}</small></button>`).join("") || `<p class="muted">찾는 인물이 없어요.</p>`;
  };
  const showPerson = (id) => {
    const p = PPL.get(id);
    if (!p) return;
    personId = id;
    history.replaceState(null, "", `#/atlas?tab=people&id=${id}`);
    document.querySelectorAll(".person-card").forEach((c) => c.classList.toggle("active", c.dataset.person === id));
    const evs = eventsWith("people", id);
    $("#personDetail").innerHTML = `
      <div class="ad-head"><span class="ad-icon big" style="background:${ERA.get(p.era).color}">${p.emoji}</span>
        <div><h3>${esc(p.name)}</h3><div class="sub">${esc(p.en)} · ${esc(p.role)}</div>${eraBadge(p.era)}</div></div>
      <p class="ad-text">${esc(p.text)}</p>
      ${section("관계", p.rel.map(([rid, label]) => personChip(rid, label)).join(""))}
      ${section("활동한 곳 (지도에서 보기)", p.places.map(placeChip).join(""))}
      ${section("이 인물의 이야기", evs.map((e) => eventChip(e.id)).join(""))}
      <div class="ad-quotes" id="personQuotes"></div>`;
    fillQuotes($("#personQuotes"), p.refs);
    if (innerWidth < 860) $("#personDetail").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  renderGrid();
  $("#personFilter").oninput = (e) => { q = e.target.value.trim(); renderGrid(); };
  body.addEventListener("click", (e) => {
    const er = e.target.closest("[data-era]"), pc = e.target.closest("[data-person]");
    if (er) { era = er.dataset.era; document.querySelectorAll("#eraFilter .chip").forEach((c) => c.classList.toggle("active", c === er)); renderGrid(); }
    if (pc) showPerson(pc.dataset.person);
  });
  if (personId) showPerson(personId);
}

// ---------- 📜 역사 흐름 (이야기 그래프) ----------
function renderHistory(body, eventId) {
  // 위쪽 요약 막대: 시대 길이에 비례(너무 짧은 시대도 보이도록 최소 폭)
  const span = (e) => (e.from == null ? 300 : Math.max(e.to - e.from, 60));
  body.innerHTML = `
    <div class="era-bar">${ERAS.map((e) => `<button class="era-seg" data-goera="${e.id}" style="--c:${e.color};flex-grow:${Math.sqrt(span(e)).toFixed(1)}">
      <b>${esc(e.name)}</b><small>${esc(e.range)}</small></button>`).join("")}</div>
    <p class="muted hint-line">← 옆으로 밀어서 성경 이야기를 처음부터 끝까지 따라가 보세요. 사건을 누르면 자세한 내용이 나와요.</p>
    <div class="story-track" id="storyTrack">${ERAS.map((era, i) => {
      const evs = EVENTS.filter((e) => e.era === era.id);
      return `<div class="era-col" id="era-${era.id}" style="--c:${era.color}">
        <div class="era-head" data-era-info="${era.id}">
          <div class="era-num">${i + 1}</div>
          <h3>${esc(era.name)}</h3><div class="era-range">${esc(era.range)}</div>
          <div class="era-sub">${esc(era.sub)}</div>
          <div class="era-books">📚 ${esc(era.books)}</div>
        </div>
        <ol class="era-events">${evs.map((e) => `<li><button class="ev-card ${e.id === eventId ? "active" : ""}" data-event="${e.id}">
          <span class="ev-emoji">${e.emoji}</span><span class="ev-body"><b>${esc(e.title)}</b><small>${esc(e.when)}</small></span></button></li>`).join("")}</ol>
      </div>${i < ERAS.length - 1 ? `<div class="era-arrow" style="--c:${era.color}">➜</div>` : ""}`;
    }).join("")}</div>
    <aside class="atlas-detail wide" id="eventDetail"><div class="ad-empty">📜 위에서 사건이나 시대 제목을 눌러 보세요.</div></aside>`;

  const track = $("#storyTrack");
  const showEra = (id) => {
    const e = ERA.get(id);
    const evs = EVENTS.filter((x) => x.era === id), ppl = PEOPLE.filter((p) => p.era === id);
    $("#eventDetail").innerHTML = `
      <div class="ad-head"><span class="ad-icon" style="background:${e.color}">${ERAS.indexOf(e) + 1}</span>
        <div><h3>${esc(e.name)}</h3><div class="sub">${esc(e.range)} · ${esc(e.sub)}</div></div></div>
      <p class="ad-text">${esc(e.desc)}</p>
      <div class="ad-sec"><h4>이 시대의 성경</h4><p>${esc(e.books)}</p></div>
      ${section("이 시대의 사건", evs.map((x) => eventChip(x.id)).join(""))}
      ${section("이 시대의 인물", ppl.map((p) => personChip(p.id)).join(""))}`;
  };
  const showEvent = (id) => {
    const e = EVT.get(id);
    if (!e) return;
    history.replaceState(null, "", `#/atlas?tab=history&id=${id}`);
    document.querySelectorAll(".ev-card").forEach((c) => c.classList.toggle("active", c.dataset.event === id));
    const idx = EVENTS.indexOf(e), prev = EVENTS[idx - 1], next = EVENTS[idx + 1];
    $("#eventDetail").innerHTML = `
      <div class="ad-head"><span class="ad-icon big" style="background:${ERA.get(e.era).color}">${e.emoji}</span>
        <div><h3>${esc(e.title)}</h3><div class="sub">${esc(e.when)}</div>${eraBadge(e.era)}</div></div>
      <p class="ad-text">${esc(e.text)}</p>
      ${section("등장 인물", e.people.map((p) => personChip(p)).join(""))}
      ${section("장소 (지도에서 보기)", e.places.map(placeChip).join("") + (e.route ? `<a class="pchip route-link" href="#/atlas?tab=map&route=${e.route}"><span>➜</span>여정 지도 보기</a>` : ""))}
      <div class="ad-quotes" id="eventQuotes"></div>
      <div class="ev-nav">
        ${prev ? `<button class="btn" data-event="${prev.id}">← ${esc(prev.title)}</button>` : "<span></span>"}
        ${next ? `<button class="btn" data-event="${next.id}">${esc(next.title)} →</button>` : ""}
      </div>`;
    fillQuotes($("#eventQuotes"), e.refs);
    const card = track.querySelector(`[data-event="${id}"]`);
    // 휴대폰: 설명을 그 시대 바로 아래에 붙여 보여 줌 / PC: 이야기 그래프 아래
    const detail = $("#eventDetail");
    if (innerWidth < 860) card?.closest(".era-col")?.after(detail);
    else if (detail.parentElement === track) track.after(detail);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  };
  body.addEventListener("click", (ev) => {
    const g = ev.target.closest("[data-goera]"), info = ev.target.closest("[data-era-info]"), card = ev.target.closest("[data-event]");
    if (g) { $(`#era-${g.dataset.goera}`).scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" }); showEra(g.dataset.goera); }
    if (info) showEra(info.dataset.eraInfo);
    if (card) {
      showEvent(card.dataset.event);
      if (card.closest(".ev-nav") || innerWidth < 860) $("#eventDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });
  // 마우스 휠로 옆으로 넘기기
  track.addEventListener("wheel", (e) => {
    if (innerWidth < 860 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    track.scrollLeft += e.deltaY;
  }, { passive: false });
  if (eventId) showEvent(eventId);
}
