// 개역한글 성경 웹앱 — 프런트엔드
const $ = (s, el = document) => el.querySelector(s);
const main = $("#main");
const ABBR = ["창","출","레","민","신","수","삿","룻","삼상","삼하","왕상","왕하","대상","대하","스","느","에","욥","시","잠","전","아","사","렘","애","겔","단","호","욜","암","옵","욘","미","나","합","습","학","슥","말",
  "마","막","눅","요","행","롬","고전","고후","갈","엡","빌","골","살전","살후","딤전","딤후","딛","몬","히","약","벧전","벧후","요일","요이","요삼","유","계"];

let BOOKS = [];
let META = null;
let currentBook = 0;
// 언어: ko(한국어) · en(영어 KJV) · both(한영 대조) · he(한국어 + 히브리어 원문, 구약만)
let lang = "ko";
const LANG_LABEL = { ko: "한", en: "EN", both: "한/EN", he: "히" };
const bookName = (b) => (lang === "en" && b.name_en ? b.name_en : b.name);
const chapterTitle = (c) => lang === "en" ? `Chapter ${c}` : lang === "both" ? `제 ${c} 장<span class="sub">Chapter ${c}</span>` : `제 ${c} 장`;
// 한 절에서 보여 줄 본문 목록 (both 이면 [한국어, 영어])
const verseText = (x) => lang === "en" ? [x.en].filter(Boolean) : lang === "both" ? [x.text, x.en].filter(Boolean) : [x.text].filter(Boolean);

// ---------- storage (안전하게) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ---------- utils ----------
const api = (path) => fetch(path).then((r) => r.json());
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const bookBy = (order) => BOOKS[order - 1];
const refText = (b, c, v) => `${bookBy(b).name} ${c}${v ? ":" + v : ""}`;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 1600);
}
// ---------- 엑셀(.xlsx) 파일로 저장 — 라이브러리 없이 직접 만듦 ----------
// cols: [{ h: "머리글", w: 열 너비(글자 수), rtl: 오른쪽→왼쪽 글자(히브리어) }], rows: [[칸, 칸, …], …]
function saveXlsx(filename, sheetName, cols, rows) {
  const x = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sname = sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);   // 시트 이름에 쓸 수 없는 글자 빼기
  const colName = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
  const cell = (v, r, c, style) => typeof v === "number"
    ? `<c r="${colName(c)}${r}" s="${style}"><v>${v}</v></c>`
    : `<c r="${colName(c)}${r}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || 14}" customWidth="1"/>`).join("")}</cols>
<sheetData><row r="1">${cols.map((c, i) => cell(c.h, 1, i, 1)).join("")}</row>
${rows.map((row, ri) => `<row r="${ri + 2}">${row.map((v, ci) => cell(v, ri + 2, ci, cols[ci]?.rtl ? 3 : 2)).join("")}</row>`).join("\n")}
</sheetData>${rows.length ? `<autoFilter ref="A1:${colName(cols.length - 1)}${rows.length + 1}"/>` : ""}</worksheet>`;
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView/></bookViews>
<sheets><sheet name="${x(sname)}" sheetId="1" r:id="rId1"/></sheets>${rows.length ? `
<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${x(sname.replace(/'/g, "''"))}'!$A$1:$${colName(cols.length - 1)}$${rows.length + 1}</definedName></definedNames>` : ""}</workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    // 스타일: 0 기본, 1 머리글(굵게·배경색), 2 줄바꿈, 3 줄바꿈 + 오른쪽 정렬(히브리어)
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3E6D3"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="top" wrapText="1" readingOrder="2"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    "xl/worksheets/sheet1.xml": sheet,
  };
  downloadBlob(zipStore(files), filename, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
// 압축하지 않은(store) zip — xlsx 는 zip 안에 xml 파일들을 넣은 것
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  const crcTable = zipStore.t || (zipStore.t = Array.from({ length: 256 }, (_, n) => {
    let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nm = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const common = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0)];
    const local = new Uint8Array([...u32(0x04034b50), ...common]);
    parts.push(local, nm, data);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), nm);
    offset += local.length + nm.length + data.length;
  }
  const csize = central.reduce((s, p) => s + p.length, 0), n = Object.keys(files).length;
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(n), ...u16(n), ...u32(csize), ...u32(offset), ...u16(0)]);
  return new Blob([...parts, ...central, end]);
}
function downloadBlob(blob, filename, type) {
  const url = URL.createObjectURL(new Blob([blob], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(`‘${filename}’ 저장했습니다`);
}
const ymd = (t) => { const d = t ? new Date(t) : new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("복사했습니다"); }
  catch { toast("복사할 수 없습니다"); }
}

// ---------- settings ----------
function applyFont() { document.documentElement.style.setProperty("--fs", store.get("fs", 19) + "px"); }
function applyTheme() {
  const t = store.get("theme", null);
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
$("#fontUp").onclick = () => { store.set("fs", Math.min(30, store.get("fs", 19) + 1)); applyFont(); relayout?.(); };
$("#fontDown").onclick = () => { store.set("fs", Math.max(14, store.get("fs", 19) - 1)); applyFont(); relayout?.(); };
function applyLang() {
  const btn = $("#langBtn");
  btn.textContent = LANG_LABEL[lang];
  btn.title = { ko: "한국어 (클릭: 영어)", en: "English (클릭: 한영 대조)", both: `한영 대조 (클릭: ${META?.hebrew ? "히브리어" : "한국어"})`,
    he: "한국어 + 히브리어 원문 (클릭: 한국어)" }[lang];
  document.documentElement.lang = lang === "en" ? "en" : "ko";
}
function setLang(l) {
  lang = l;
  store.set("lang", lang);
  applyLang();
}
$("#langBtn").onclick = () => {
  setLang({ ko: "en", en: "both", both: META?.hebrew ? "he" : "ko", he: "ko" }[lang]);
  toast({ ko: "한국어 (개역한글)", en: "English (KJV)", both: "한영 대조 · 개역한글 + KJV",
    he: "히브리어 원문 · 구약 낱말을 누르면 뜻·읽기·문법" }[lang]);
  route();
};
$("#themeBtn").onclick = () => {
  const dark = document.documentElement.dataset.theme === "dark" ||
    (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  store.set("theme", dark ? "light" : "dark");
  applyTheme();
};

// ---------- 상단 메뉴 (구약 / 신약 / 책갈피) ----------
const bookmarks = () => store.get("bookmarks", []);
let menuTab = null;
function renderMenu() {
  document.querySelectorAll(".nav-btn").forEach((n) => {
    n.setAttribute("aria-expanded", n.dataset.t === menuTab);
    n.classList.toggle("current", !!n.dataset.t && n.dataset.t === bookBy(currentBook)?.testament);
  });
  if (!menuTab) return;
  const grid = $("#menuGrid");
  if (menuTab === "bm") {
    const bm = bookmarks();
    $("#menuTitle").textContent = `책갈피 ${bm.length ? bm.length + "개" : ""}`;
    grid.className = "menu-grid bm";
    grid.innerHTML = bm.length
      ? bm.map((m) => `<a class="bm-item" href="#/read/${m.b}/${m.c}/${m.v}"><b>${esc(refText(m.b, m.c, m.v))}</b><span>${esc(m.text)}</span></a>`).join("")
      : `<div class="empty">구절을 눌러 선택한 뒤 ‘책갈피’를 누르면 여기에 저장됩니다.</div>`;
    return;
  }
  const list = BOOKS.filter((b) => b.testament === menuTab);
  $("#menuTitle").textContent = `${menuTab} ${list.length}권`;
  grid.className = "menu-grid";
  grid.innerHTML = list.map((b) =>
    `<a href="#/read/${b.book_order}/1" class="${b.book_order === currentBook ? "active" : ""}">${esc(bookName(b))}<span>${b.chapter_count}장</span></a>`).join("");
}
function openMenu(t) {
  if (menuTab === t) return closeMenu();
  menuTab = t;
  $("#menuPanel").hidden = false;
  $("#scrim").classList.add("open");
  renderMenu();
}
function closeMenu() {
  menuTab = null;
  $("#menuPanel").hidden = true;
  $("#scrim").classList.remove("open");
  renderMenu();
}
document.querySelectorAll(".nav-btn").forEach((n) => (n.onclick = () => openMenu(n.dataset.t)));
$("#scrim").onclick = closeMenu;
$("#menuPanel").addEventListener("click", (e) => { if (e.target.closest("a")) closeMenu(); });

// ---------- search / quick reference ----------
function parseRef(q) {
  const m = q.trim().match(/^([가-힣]+)\s*(\d+)(?:\s*[:장편]\s*(\d+)절?)?\s*[장편]?$/);
  if (!m) return null;
  const name = m[1];
  let idx = ABBR.indexOf(name);
  if (idx < 0) idx = BOOKS.findIndex((b) => b.name === name);
  if (idx < 0) idx = BOOKS.findIndex((b) => b.name.startsWith(name));
  if (idx < 0) return null;
  const book = BOOKS[idx];
  const ch = +m[2];
  if (ch < 1 || ch > book.chapter_count) return null;
  return { b: book.book_order, c: ch, v: m[3] ? +m[3] : null };
}
$("#searchForm").onsubmit = (e) => {
  e.preventDefault();
  const q = $("#searchInput").value.trim();
  if (!q) return;
  const ref = parseRef(q);
  location.hash = ref ? `#/read/${ref.b}/${ref.c}${ref.v ? "/" + ref.v : ""}` : `#/search?q=${encodeURIComponent(q)}`;
  $("#searchInput").blur();
};

// ---------- views ----------
const footer = () => META ? `<footer class="site-footer"><div class="f-inner">
    <div class="f-brand">개역한글 성경<small>Korean Revised Version${META.english ? " · King James Version" : ""}</small></div>
    <div class="f-meta">
      <p>${esc(META.attribution)} · ${esc(META.version)}<br>${esc(META.license)}</p>
      ${META.english ? `<p>English: ${esc(META.english)}</p>` : ""}
      ${META.hebrew ? `<p>히브리어: ${esc(META.hebrew)}${META.hebrew_nt ? `<br>${esc(META.hebrew_nt)}` : ""}</p>` : ""}
      <p>배경: David Roberts, “Jerusalem from the Mount of Olives” (1839) · The Cleveland Museum of Art · CC0</p>
    </div></div></footer>` : "";

async function viewHome() {
  currentBook = 0;
  renderMenu();
  const r = await api("/api/random");
  const grid = (t) => BOOKS.filter((b) => b.testament === t).map((b) => `<a href="#/read/${b.book_order}/1">${esc(bookName(b))}</a>`).join("");
  const last = store.get("last", null);
  const lastBook = last && bookBy(last.b);
  main.innerHTML = `<div class="wrap">
    <div class="hero daily">
      <div class="eyebrow">오늘의 말씀</div>
      ${lang !== "en" ? `<blockquote>${esc(r.text)}</blockquote>` : ""}
      ${(lang === "en" || lang === "both") && r.en ? `<blockquote class="${lang === "en" ? "" : "en"}">${esc(r.en)}</blockquote>` : ""}
      <div class="ref"><span>${esc(bookName(bookBy(r.book_order)))} ${r.chapter}:${r.verse}</span>
        <a href="#/read/${r.book_order}/${r.chapter}/${r.verse}">본문에서 읽기 →</a></div>
    </div>
    <a class="study-promo atlas-promo" href="#/atlas"><span class="sp-icon">🗺️</span>
      <span><b>성경탐험 · 지도 · 인물 · 역사</b><small>성경 속 장소와 인물, 창조부터 초대 교회까지의 이야기 흐름</small></span><span class="sp-go">→</span></a>
    ${META.english ? `<a class="study-promo" href="#/study"><span class="sp-icon">Aa</span>
      <span><b>성경으로 영어 공부</b><small>듣고 따라 말하기 · 받아쓰기 · 빈칸 채우기 · KJV 고어 단어장</small></span><span class="sp-go">→</span></a>` : ""}
    ${META.hebrew ? `<a class="study-promo heb-promo" href="#/hebrew"><span class="sp-icon">א</span>
      <span><b>성경으로 히브리어 공부</b><small>알파벳 · 구약 원문${META.hebrew_nt ? "과 신약 히브리어 번역" : ""} 낱말별 뜻·읽기·문법 · 자주 나오는 단어 · 단어 퀴즈</small></span><span class="sp-go">→</span></a>` : ""}
    ${lastBook ? `<a class="continue" href="#/read/${last.b}/${last.c}"><span>이어 읽기</span><b>${esc(lastBook.name)} ${last.c}장 →</b></a>` : ""}
    <div class="section-title"><span>구약</span><span>39권</span></div><div class="book-grid">${grid("구약")}</div>
    <div class="section-title"><span>신약</span><span>27권</span></div><div class="book-grid">${grid("신약")}</div>
  </div>
  ${footer()}`;
}

async function viewRead(b, c, v) {
  const book = bookBy(b);
  if (!book) return viewHome();
  c = Math.min(Math.max(1, c), book.chapter_count);
  currentBook = b;
  renderMenu();

  const heMode = lang === "he" && !!META?.hebrew;
  const heOn = heMode && (book.testament === "구약" || !!META.hebrew_nt);   // 신약은 델리치 히브리어 번역
  const [data, heb] = await Promise.all([
    api(`/api/chapter?book=${b}&chapter=${c}`),
    heOn ? api(`/api/hebrew?book=${b}&chapter=${c}`).catch(() => null) : null,
  ]);
  const heWords = new Map();                             // 절 번호 → 히브리어 낱말들
  if (heb?.verses) {
    hebKeepLex(heb.lex);
    heb.verses.forEach((x) => heWords.set(x.verse, x.words));
    heb.verses.forEach((x) => { if (!data.verses.some((y) => y.verse === x.verse)) data.verses.push({ verse: x.verse, text: "", en: "" }); });
    data.verses.sort((x, y) => x.verse - y.verse);
  }
  const prev = c > 1 ? [b, c - 1] : b > 1 ? [b - 1, bookBy(b - 1).chapter_count] : null;
  const next = c < book.chapter_count ? [b, c + 1] : b < 66 ? [b + 1, 1] : null;
  const pagerLink = (p, cls, label) => p
    ? `<a class="${cls}" href="#/read/${p[0]}/${p[1]}"><small>${label}</small>${esc(bookName(bookBy(p[0])))} ${p[1]}</a>`
    : "";
  const grid = Array.from({ length: book.chapter_count }, (_, i) =>
    `<a href="#/read/${b}/${i + 1}" class="${i + 1 === c ? "active" : ""}">${i + 1}</a>`).join("");

  main.innerHTML = `<div class="wrap wide">
    <div class="reader-head">
      <div class="eyebrow">${book.testament}${(lang === "en" || lang === "both") && book.name_en ? " · " + esc(book.name_en) : ""}${heb?.book ? ` · <span class="heb">${esc(heb.book.name_he)}</span> ${esc(heb.book.name_he_ko)}` : ""} · ${book.chapter_count}장 중 ${c}장${heMode && !heOn ? " · 히브리어 원문은 구약에만 있어요" : ""}${heb?.nt ? " · 히브리어: 델리치 번역(모음 없는 본문)" : ""}</div>
      <button class="title-btn" aria-expanded="false" aria-controls="chapGrid" title="장 선택">
        <h1>${esc(book.name)} ${c}장</h1><span class="caret">▼</span>
      </button>
      <nav class="chap-grid" id="chapGrid" hidden>${grid}</nav>
    </div>
    <div class="bible" id="bible"><div class="book" id="book"></div></div>
    <div class="book-nav">
      <button class="turn" data-d="-1" aria-label="이전 쪽">‹</button>
      <span class="folio" id="folio"></span>
      <button class="turn" data-d="1" aria-label="다음 쪽">›</button>
      <span class="flipmode" role="group" aria-label="책장 넘기기 방식">
        <span class="fm-seg">
          <button class="fm-btn" data-m="click" title="버튼·화면 클릭·밀기로 직접 넘기기">클릭</button>
          <button class="fm-btn" data-m="auto" title="정해진 시간마다 저절로 넘기기">자동</button>
        </span>
        <select id="flipSec" title="자동으로 넘기는 간격" aria-label="자동으로 넘기는 간격">
          ${FLIP_SECS.map((s) => `<option value="${s}" ${s === flip.sec ? "selected" : ""}>${s < 60 ? s + "초" : s / 60 + "분"}</option>`).join("")}
        </select>
        <button class="fm-pause" id="flipPause" title="자동 넘기기 잠시 멈춤">❚❚</button>
        <span class="fm-bar" id="flipBar" aria-hidden="true"><i></i></span>
      </span>
      ${TTS_OK ? `<span class="tts">
        <button class="tts-play" id="ttsPlay" title="소리로 듣기">▶ 듣기</button>
        <button class="tts-stop" id="ttsStop" title="처음부터 다시 / 멈춤" hidden>■</button>
        <select id="ttsRate" title="읽는 속도" aria-label="읽는 속도">
          ${[0.8, 1, 1.2, 1.5].map((r) => `<option value="${r}" ${r === tts.rate ? "selected" : ""}>${r}x</option>`).join("")}
        </select>
        ${lang === "en" || lang === "both" ? `<select id="ttsVoice" class="tts-voice" title="영어 목소리" aria-label="영어 목소리"></select>` : ""}
        <span class="tts-status" id="ttsStatus"></span>
      </span>` : ""}
    </div>
    <div class="pager">${pagerLink(prev, "prev", "← 이전 장")}${pagerLink(next, "next", "다음 장 →")}</div>
  </div>
  ${footer()}
  <div class="actionbar" id="actionbar">
    ${TTS_OK ? `<button data-a="listen">듣기</button>` : ""}${META?.english ? `<button data-a="study">영어공부</button>` : ""}<button data-a="copy">복사</button><button data-a="bm">책갈피</button><button data-a="link">링크</button><button data-a="clear">취소</button>
  </div>`;

  $(".title-btn").onclick = (e) => {
    const btn = e.currentTarget;
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", open);
    $("#chapGrid").hidden = !open;
  };

  // ----- 구절 선택 / 복사 / 책갈피 -----
  const bar = $("#actionbar");
  const selNums = new Set();
  const paintSel = () => {
    main.querySelectorAll(".v").forEach((el) => el.classList.toggle("sel", selNums.has(+el.dataset.v)));
    bar.classList.toggle("show", selNums.size > 0);
  };
  const paintBm = () => {
    const set = new Set(bookmarks().filter((m) => m.b === b && m.c === c).map((m) => m.v));
    main.querySelectorAll(".v").forEach((el) => el.classList.toggle("bm", set.has(+el.dataset.v)));
  };
  let downAt = null;
  const bible = $("#bible");
  bible.addEventListener("pointerdown", (e) => (downAt = [e.clientX, e.clientY]), true);
  bible.addEventListener("click", (e) => {
    const hw = e.target.closest(".hw");                 // 히브리어 낱말 → 뜻·읽기·문법 팝업
    if (hw && !(downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6)) {
      openHebPop(hw, `${book.name} ${c}:${hw.closest(".v")?.dataset.v || ""}`);
      return;
    }
    const w = e.target.closest(".w");                   // 영어 단어 → 발음·뜻 팝업
    if (w && !(downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6)) {
      openWordPop(w, `${book.name_en || book.name} ${c}:${w.closest(".v")?.dataset.v || ""}`);
      return;
    }
    const el = e.target.closest(".v");
    if (getSelection().toString()) return;
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;   // 끌어서 넘긴 경우 무시
    if (!el) {                                          // 구절 밖(여백)을 누르면 쪽 넘기기: 왼쪽은 이전, 오른쪽은 다음
      if (!e.target.closest(".page")) return;
      const r = bible.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      turnPage?.(x < (landscape ? 0.5 : 0.33) ? -1 : 1);
      return;
    }
    const n = +el.dataset.v;
    selNums.has(n) ? selNums.delete(n) : selNums.add(n);
    paintSel();
  });
  const verseOf = (n) => data.verses.find((x) => x.verse === n);
  bar.onclick = (e) => {
    const a = e.target.dataset.a;
    if (!a || !selNums.size) return;
    const nums = [...selNums].sort((x, y) => x - y);
    if (a === "study") {
      location.hash = `#/study?tab=shadow&ref=${b}:${c}:${nums[0]}`;
      return;
    } else if (a === "listen") {
      startReading(nums[0], nums);                      // 선택한 구절만 읽기
    } else if (a === "copy") {
      const body = nums.map((n) => { const x = verseOf(n); return `${n} ${verseText(x).join("\n   ")}`; }).join("\n");
      const range = nums.length > 1 ? `${nums[0]}-${nums[nums.length - 1]}` : nums[0];
      const src = lang === "en" ? `${book.name_en || book.name} ${c}:${range} (KJV)`
        : lang === "both" ? `${book.name} ${c}:${range} (개역한글 / KJV)` : `${book.name} ${c}:${range} (개역한글)`;
      copy(`${body}\n— ${src}`);
    } else if (a === "link") {
      copy(`${location.origin}/#/read/${b}/${c}/${nums[0]}`);
    } else if (a === "bm") {
      let bm = bookmarks();
      nums.forEach((n) => {
        const has = bm.some((m) => m.b === b && m.c === c && m.v === n);
        bm = has ? bm.filter((m) => !(m.b === b && m.c === c && m.v === n))
          : [{ b, c, v: n, text: verseOf(n).text || verseOf(n).en }, ...bm];
      });
      store.set("bookmarks", bm);
      toast("책갈피를 업데이트했습니다");
      paintBm();
      renderMenu();
    }
    selNums.clear();
    paintSel();
  };

  // ----- 책 만들기 (StPageFlip) -----
  const content = `<h2 class="chap-title"><small>${esc(bookName(book))}${heb?.book ? ` · <span class="heb">${esc(heb.book.name_he)}</span>` : ""}</small>${chapterTitle(c)}</h2>
    <div class="verses">${data.verses.map((x) => {
      const parts = verseText(x);
      const hw = heWords.get(x.verse);
      if (!parts.length && !hw) return "";
      return `<p class="v" data-v="${x.verse}"><span class="num">${x.verse}</span>${
        parts.map((t, i) => `<span class="${i ? "en" : "t"}${lang === "en" ? " lat" : ""}">${lang === "en" || i ? wrapWords(t) : esc(t)}</span>`).join("")}${
        hw ? `<span class="he heb" dir="rtl" lang="he">${hebVerseHtml(hw)}</span>` : ""}</p>`;
    }).join("")}</div>`;
  const atEnd = openAtEnd; openAtEnd = false;
  let pf = null, total = 1, landscape = true, verseFirstPage = new Map(), builtW = 0;
  const GAP = 40;

  const build = (startVerse, toEnd = false) => {
    pf?.destroy();                                   // destroy() 는 책 요소까지 지움
    bible.querySelector(".book")?.remove();
    const host = document.createElement("div");
    host.className = "book";
    host.id = "book";
    bible.appendChild(host);

    builtW = bible.clientWidth;
    const avail = builtW - 10;
    landscape = avail >= 760;
    const pageW = Math.floor(landscape ? avail / 2 : avail);
    const pageH = Math.round(Math.max(420, Math.min(1080, innerHeight - (landscape ? 240 : 290))));
    const padX = landscape ? 46 : 22, padT = landscape ? 28 : 20, padB = landscape ? 18 : 14;
    const RH = 26, SP = 14, PNO = 24;
    const colW = pageW - padX * 2, colH = pageH - padT - padB - RH - SP - PNO;

    // 보이지 않는 곳에서 단(column)으로 흘려 보며 쪽수 계산
    const measure = document.createElement("div");
    measure.className = "flow measure";
    Object.assign(measure.style, { width: colW + "px", height: colH + "px", columnCount: 1, columnGap: GAP + "px" });
    measure.innerHTML = content;
    bible.appendChild(measure);
    const step = colW + GAP;
    const pages = Math.max(1, Math.ceil((measure.scrollWidth + GAP) / step - 0.02));
    verseFirstPage = new Map();
    measure.querySelectorAll(".v").forEach((el) => {
      const n = +el.dataset.v;
      if (!verseFirstPage.has(n)) verseFirstPage.set(n, Math.max(0, Math.floor((el.offsetLeft + 12) / step)))   // .v 의 왼쪽 여백(-6px) 보정;
    });
    measure.remove();
    total = landscape && pages % 2 ? pages + 1 : pages;    // 펼침면은 짝수 쪽으로

    const name = esc(bookName(book));
    const html = [];
    for (let i = 0; i < total; i++) {
      const side = landscape ? (i % 2 ? "right" : "left") : "right";
      const body = i < pages
        ? `<div class="pclip" style="width:${colW}px;height:${colH}px;margin-top:${SP}px">
             <div class="flow" style="width:${colW}px;height:${colH}px;column-count:1;column-gap:${GAP}px;transform:translateX(${-i * step}px)">${content}</div></div>`
        : `<div class="pclip blank" style="width:${colW}px;height:${colH}px;margin-top:${SP}px"><span>❦</span></div>`;
      html.push(`<div class="page ${side}"><div class="pg-in" style="padding:${padT}px ${padX}px ${padB}px">
        <div class="rh ${side === "left" ? "l" : "r"}" style="height:${RH}px">${side === "left" ? name : `${name} ${c}`}</div>
        ${body}
        <div class="pno" style="height:${PNO}px">${i < pages ? i + 1 : ""}</div></div></div>`);
    }
    host.innerHTML = html.join("");
    host.style.width = (landscape ? pageW * 2 : pageW) + "px";
    host.style.height = pageH + "px";

    let start = 0;
    if (toEnd) start = total - 1;
    else if (startVerse && verseFirstPage.has(startVerse)) start = verseFirstPage.get(startVerse);
    if (landscape) start -= start % 2;

    pf = new St.PageFlip(host, {
      width: pageW, height: pageH, size: "fixed", autoSize: false,
      usePortrait: true, showCover: false, startPage: start,
      flippingTime: 950, maxShadowOpacity: 0.45, drawShadow: true,
      showPageCorners: true, disableFlipByClick: true, mobileScrollSupport: false, swipeDistance: 25,
    });
    pf.loadFromHTML(host.querySelectorAll(".page"));
    pf.on("flip", (e) => updateFolio(e.data));
    updateFolio(start);
    paintBm();
    paintSel();
  };
  const updateFolio = (idx) => {
    autoElapsed = 0;                                    // 쪽이 바뀌면 자동 넘기기 시간을 처음부터
    const l = landscape ? idx - (idx % 2) : idx;
    $("#folio").textContent = landscape ? `${l + 1} – ${Math.min(l + 2, total)}  /  ${total}쪽` : `${l + 1} / ${total}쪽`;
    main.querySelector('.turn[data-d="-1"]').disabled = l === 0 && !prev;
    main.querySelector('.turn[data-d="1"]').disabled = l + (landscape ? 2 : 1) >= total && !next;
  };
  const currentVerse = () => {
    if (!pf) return null;
    const idx = pf.getCurrentPageIndex();
    const l = landscape ? idx - (idx % 2) : idx;          // 펼침면이면 왼쪽 쪽부터
    for (const [n, p] of verseFirstPage) if (p >= l) return n;
    return null;
  };

  turnPage = (d) => {
    if (!pf || pf.getState?.() === "flipping") return;
    const idx = pf.getCurrentPageIndex();
    const l = landscape ? idx - (idx % 2) : idx;
    if (d > 0) {
      if (l + (landscape ? 2 : 1) < total) return pf.flipNext("bottom");
      if (next) location.hash = `#/read/${next[0]}/${next[1]}`;
    } else {
      if (l > 0) return pf.flipPrev("bottom");
      if (prev) { openAtEnd = true; location.hash = `#/read/${prev[0]}/${prev[1]}`; }
    }
  };
  relayout = () => build(currentVerse());
  // 책 영역 너비가 바뀌면(스크롤바가 생기거나 없어질 때 등 창 크기는 그대로여도) 책을 다시 맞춤.
  // 안 그러면 두 쪽이 안 들어간다고 보고 한 쪽만 보여 줌. 너무 자주 되풀이되지 않게 2초에 3번까지만.
  let rebuilds = [], roT = 0;
  const ro = new ResizeObserver(() => {
    if (!bible.isConnected) return ro.disconnect();
    if (Math.abs(bible.clientWidth - builtW) < 2) return;
    clearTimeout(roT);
    roT = setTimeout(() => {
      const now = Date.now();
      rebuilds = rebuilds.filter((t) => now - t < 2000);
      if (rebuilds.length >= 3 || !bible.isConnected || Math.abs(bible.clientWidth - builtW) < 2) return;
      rebuilds.push(now);
      relayout?.();
    }, 120);
  });
  ro.observe(bible);
  main.querySelectorAll(".book-nav .turn").forEach((btn) => (btn.onclick = () => turnPage(+btn.dataset.d)));
  let wheelLock = 0;
  bible.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) < 8 && Math.abs(e.deltaX) < 8) return;
    e.preventDefault();
    if (Date.now() < wheelLock) return;
    wheelLock = Date.now() + 700;
    turnPage((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) > 0 ? 1 : -1);
  }, { passive: false });

  // ----- 넘기기 방식: 클릭(직접) / 자동(정해진 시간마다) -----
  // 자동일 때도 버튼·키·밀기로 직접 넘길 수 있고, 그러면 시간이 처음부터 다시 셈.
  // 소리로 듣는 중(읽는 위치에 맞춰 넘어감), 메뉴를 연 동안, 구절을 고른 동안, 다른 창을 보는 동안은 쉼.
  let autoElapsed = 0, autoPaused = false;
  const TICK = 200;
  const paintFlip = () => {
    const auto = flip.mode === "auto";
    main.querySelectorAll(".fm-btn").forEach((btn) => {
      btn.classList.toggle("on", btn.dataset.m === flip.mode);
      btn.setAttribute("aria-pressed", btn.dataset.m === flip.mode);
    });
    $("#flipSec").hidden = $("#flipPause").hidden = $("#flipBar").hidden = !auto;
    $("#flipPause").textContent = autoPaused ? "▶" : "❚❚";
    $("#flipPause").title = autoPaused ? "자동 넘기기 다시 시작" : "자동 넘기기 잠시 멈춤";
    $("#flipPause").classList.toggle("on", autoPaused);
    $("#flipBar i").style.width = auto ? Math.min(100, (autoElapsed / (flip.sec * 1000)) * 100) + "%" : "0";
  };
  main.querySelectorAll(".fm-btn").forEach((btn) => (btn.onclick = () => {
    flip.mode = btn.dataset.m;
    store.set("flipMode", flip.mode);
    autoElapsed = 0; autoPaused = false;
    paintFlip();
    toast(flip.mode === "auto" ? `자동 넘기기 · ${$("#flipSec").selectedOptions[0].text}마다` : "클릭해서 넘기기");
  }));
  $("#flipSec").onchange = (e) => { flip.sec = +e.target.value; store.set("flipSec", flip.sec); autoElapsed = 0; paintFlip(); };
  $("#flipPause").onclick = () => { autoPaused = !autoPaused; paintFlip(); };
  stopAutoFlip();
  autoFlipTimer = setInterval(() => {
    if (flip.mode !== "auto" || autoPaused || !pf) return;
    if (tts.on || menuTab || selNums.size || document.hidden || pf.getState?.() === "flipping") return;
    autoElapsed += TICK;
    if (autoElapsed >= flip.sec * 1000) {
      autoElapsed = 0;
      if (main.querySelector('.turn[data-d="1"]').disabled) {   // 성경 맨 끝
        autoPaused = true;
        toast("마지막 쪽입니다");
      } else turnPage(1);                               // 장 끝이면 다음 장으로 이어서 넘어감
    }
    paintFlip();
  }, TICK);
  paintFlip();

  // ----- 소리로 듣기 -----
  // 읽는 구절을 표시하고, 그 구절이 있는 쪽으로 책장을 넘김. 장이 끝나면 다음 장으로 이어서 읽음.
  const showVerse = (n) => {
    main.querySelectorAll(".v.reading").forEach((el) => el.classList.remove("reading"));
    if (n == null) return;
    main.querySelectorAll(`.v[data-v="${n}"]`).forEach((el) => el.classList.add("reading"));
    if (!pf || !verseFirstPage.has(n)) return;
    const p = verseFirstPage.get(n), idx = pf.getCurrentPageIndex();
    const l = landscape ? idx - (idx % 2) : idx;
    const visible = landscape ? p >= l && p <= l + 1 : p === idx;
    if (!visible && pf.getState?.() !== "flipping") pf.flip(p, "bottom");
  };
  const setTtsUI = (state, n) => {
    const play = $("#ttsPlay"), stop = $("#ttsStop"), status = $("#ttsStatus");
    if (!play) return;
    play.textContent = state === "playing" ? "❚❚ 일시정지" : state === "paused" ? "▶ 이어 듣기" : "▶ 듣기";
    play.classList.toggle("on", state === "playing");
    stop.hidden = state === "idle";
    status.textContent = state === "playing" && n != null ? `${n}절 읽는 중` : "";
  };
  let pausedAt = null;
  const startReading = (fromVerse, only = null) => {
    const list = data.verses
      .filter((x) => (only ? only.includes(x.verse) : x.verse >= (fromVerse ?? 0)))
      .map((x) => ({ v: x.verse, parts: speechParts(x) }))
      .filter((x) => x.parts.length);
    if (!list.length) return;
    pausedAt = null;
    ttsPlay(list, {
      onVerse: (n) => { showVerse(n); setTtsUI("playing", n); },
      onEnd: () => {
        showVerse(null);
        setTtsUI("idle");
        if (!only && next) { autoPlayNext = true; location.hash = `#/read/${next[0]}/${next[1]}`; }
      },
      onError: (err) => {
        showVerse(null);
        setTtsUI("idle");
        toast(`음성을 재생할 수 없습니다 (${err})`);
      },
    });
  };
  if (TTS_OK) {
    $("#ttsPlay").onclick = () => {
      if (tts.on) {                                     // 일시정지: 지금 구절을 기억
        pausedAt = tts.list[tts.idx]?.v ?? null;
        ttsStop();
        setTtsUI("paused");
      } else {
        startReading(pausedAt ?? currentVerse() ?? data.verses[0].verse);
      }
    };
    $("#ttsStop").onclick = () => { ttsStop(); pausedAt = null; showVerse(null); setTtsUI("idle"); };
    $("#ttsRate").onchange = (e) => {
      tts.rate = +e.target.value;
      store.set("rate", tts.rate);
      if (tts.on) { const cur = tts.list[tts.idx]?.v; ttsStop(); startReading(cur); }
    };
    // 영어 목소리 선택 (발음 좋은 순서로 나열, 맨 위가 자동 선택)
    const voiceSel = $("#ttsVoice");
    if (voiceSel) {
      const fill = () => {
        const list = rankedVoices("en");
        const chosen = store.get("enVoice", "");
        voiceSel.innerHTML = `<option value="">영어: 자동 (${esc(list[0]?.name.replace(/^Microsoft |^Google /, "") || "기본")})</option>` +
          list.map((v) => `<option value="${esc(v.name)}" ${v.name === chosen ? "selected" : ""}>${esc(v.name)} · ${v.lang}</option>`).join("");
        voiceSel.hidden = !list.length;
      };
      fill();
      speechSynthesis.onvoiceschanged = fill;            // 목록이 늦게 도착하는 브라우저 대비
      voiceSel.onchange = () => {
        store.set("enVoice", voiceSel.value);
        if (tts.on) { const cur = tts.list[tts.idx]?.v; ttsStop(); startReading(cur); }
        else {                                            // 고른 목소리로 짧게 들려주기
          const u = new SpeechSynthesisUtterance("In the beginning God created the heaven and the earth.");
          u.lang = "en-US"; const vo = pickVoice("en-US"); if (vo) u.voice = vo; u.rate = tts.rate;
          speechSynthesis.cancel(); speechSynthesis.speak(u);
        }
      };
    }
  }

  build(v, atEnd);
  document.fonts?.ready.then(() => build(v || currentVerse(), atEnd && !v));
  if (autoPlayNext) { autoPlayNext = false; setTimeout(() => startReading(data.verses[0].verse), 400); }
  if (v) setTimeout(() => main.querySelectorAll(`.v[data-v="${v}"]`).forEach((el) => el.classList.add("flash")), 50);
  main.scrollTop = 0;
}
let turnPage = null, relayout = null, openAtEnd = false, autoPlayNext = false;

// ---------- 책장 넘기기 방식 (클릭 / 자동) ----------
const FLIP_SECS = [10, 15, 20, 30, 45, 60, 90, 120];
const flip = { mode: store.get("flipMode", "click"), sec: store.get("flipSec", 30) };
if (!["click", "auto"].includes(flip.mode)) flip.mode = "click";
if (!FLIP_SECS.includes(flip.sec)) flip.sec = 30;
let autoFlipTimer = 0;
function stopAutoFlip() { clearInterval(autoFlipTimer); autoFlipTimer = 0; }

// ---------- 소리로 듣기 (브라우저 내장 음성: Web Speech API) ----------
const TTS_OK = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
const tts = { on: false, idx: 0, list: [], rate: store.get("rate", 1), token: 0 };
if (TTS_OK) speechSynthesis.getVoices();                // 목소리 목록 미리 불러오기
const voicesOf = (prefix) => (TTS_OK ? speechSynthesis.getVoices() : [])
  .filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(prefix));
// 목소리 품질 점수: 신경망(Natural)·온라인 음성이 발음이 가장 정확함
function voiceScore(v) {
  let s = 0;
  if (/Natural/i.test(v.name)) s += 100;                 // Edge: "Microsoft Aria Online (Natural)" 등
  if (/Online/i.test(v.name)) s += 40;
  if (/^Google/i.test(v.name)) s += 60;                  // Chrome: "Google US English"
  if (/Aria|Jenny|Guy|Ava|Andrew|Emma|Brian|Sonia|Ryan|Libby|SunHi|InJoon/i.test(v.name)) s += 15;
  if (/en-US|ko-KR/i.test(v.lang)) s += 10; else if (/en-GB/i.test(v.lang)) s += 8;
  if (/David|Zira|Mark|Hazel|George|Heami/i.test(v.name)) s -= 10;   // 옛 기계음 계열
  return s;
}
const rankedVoices = (prefix) => voicesOf(prefix).sort((a, b) => voiceScore(b) - voiceScore(a));
// 영어 목소리는 사용자가 고른 것이 있으면 그것을, 없으면 점수가 가장 높은 것
function pickVoice(code) {
  const prefix = code.slice(0, 2);
  if (prefix === "en") {
    const chosen = store.get("enVoice", "");
    const v = voicesOf("en").find((x) => x.name === chosen);
    if (v) return v;
  }
  return rankedVoices(prefix)[0] || null;
}
// 영어 본문을 소리 내기 좋게 다듬기: KJV의 대문자 단어(LORD, GOD…)를 글자 단위로 읽지 않게
function speechText(text, code) {
  let t = text.replace(/[…—]/g, ", ").replace(/[’‘]/g, "'");
  if (code.startsWith("en")) t = t.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase());
  return t;
}
// 긴 구절은 문장/구 단위로 나눔 (일부 음성은 15초 넘게 말하면 끊김)
function chunkText(t, max = 180) {
  const pieces = t.split(/(?<=[.;:?!,])\s+/);
  const out = [];
  let cur = "";
  for (const p of pieces) {
    if (cur && (cur + " " + p).length > max) { out.push(cur); cur = p; }
    else cur = cur ? cur + " " + p : p;
  }
  if (cur) out.push(cur);
  return out;
}
// 한 절에서 읽을 내용: 현재 언어 설정(lang)에 따라 한국어/영어
function speechParts(x) {
  const ko = { text: x.text, code: "ko-KR" }, en = { text: x.en, code: "en-US" };
  return (lang === "en" ? [en] : lang === "both" ? [ko, en] : [ko])
    .filter((p) => p.text)
    .flatMap((p) => chunkText(speechText(p.text, p.code)).map((text) => ({ text, code: p.code })));
}
function ttsStop() {
  tts.on = false;
  tts.token++;                                           // 이전 재생에서 오는 onend 무시
  if (TTS_OK) speechSynthesis.cancel();
}
function ttsPlay(list, { onVerse, onEnd, onError }) {
  ttsStop();
  Object.assign(tts, { on: true, idx: 0, list });
  const token = tts.token;
  const nextVerse = () => {
    if (token !== tts.token) return;
    if (tts.idx >= tts.list.length) { tts.on = false; onEnd?.(); return; }
    const item = tts.list[tts.idx];
    onVerse?.(item.v);
    let k = 0;
    const nextPart = () => {
      if (token !== tts.token) return;
      if (k >= item.parts.length) { tts.idx++; nextVerse(); return; }
      const p = item.parts[k++];
      const u = new SpeechSynthesisUtterance(p.text);
      u.lang = p.code;
      const voice = pickVoice(p.code);
      if (voice) u.voice = voice;
      u.rate = tts.rate;
      u.onend = nextPart;
      u.onerror = (e) => {
        if (e.error === "interrupted" || e.error === "canceled" || token !== tts.token) return;
        ttsStop();                                       // 재생 실패: 건너뛰며 달려가지 않도록 멈춤
        onError?.(e.error);
      };
      speechSynthesis.speak(u);
    };
    nextPart();
  };
  nextVerse();
}
let resizeT = 0;
window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => relayout?.(), 200); });

async function viewSearch(params) {
  const q = params.get("q") || "";
  const t = params.get("t") || "";
  const bk = params.get("b") || "";
  const p = +(params.get("p") || 1);
  $("#searchInput").value = q;
  currentBook = 0;
  renderMenu();
  main.innerHTML = `<div class="wrap"><div class="loading">검색 중…</div></div>`;

  const data = await api(`/api/search?q=${encodeURIComponent(q)}&testament=${encodeURIComponent(t)}&book=${bk}&page=${p}`);
  const link = (o) => {
    const s = new URLSearchParams({ q, ...(t && { t }), ...(bk && { b: bk }), ...o });
    for (const [k, v] of [...s]) if (!v) s.delete(k);
    return `#/search?${s}`;
  };
  const hl = (s) => esc(s).replace(new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), (m) => `<mark>${m}</mark>`);
  // 검색한 언어(hit)는 강조해서 보여 주고, 다른 언어는 설정(lang)에 따라 함께 보여 줌
  const hit = data.lang === "en" ? "en" : "ko";
  const resultBody = (r) => {
    const txt = { ko: r.text, en: r.en };
    const other = hit === "ko" ? "en" : "ko";
    const showOther = txt[other] && (lang === "both" || lang !== hit && lang === other);
    const order = lang === "en" ? ["en", "ko"] : ["ko", "en"];
    return order.filter((k) => txt[k] && (k === hit || (k === other && showOther)))
      .map((k) => `<div class="txt${k === "en" ? " en" : ""}">${k === hit ? hl(txt[k]) : esc(txt[k])}</div>`).join("");
  };

  // 필터: 전체/구약/신약 + 권별 개수 (권 필터 없을 때 기준)
  const pages = Math.ceil(data.total / data.size);
  const scope = [
    `<a class="chip ${!t && !bk ? "active" : ""}" href="${link({ t: "", b: "", p: "" })}">전체</a>`,
    `<a class="chip ${t === "구약" && !bk ? "active" : ""}" href="${link({ t: "구약", b: "", p: "" })}">구약</a>`,
    `<a class="chip ${t === "신약" && !bk ? "active" : ""}" href="${link({ t: "신약", b: "", p: "" })}">신약</a>`,
  ].join("");
  const bookChips = data.by_book.map((x) =>
    `<a class="chip ${+bk === x.book_order ? "active" : ""}" href="${link({ b: x.book_order, p: "" })}">${esc(x.name)}<small>${x.n}</small></a>`).join("");
  const manyBooks = data.by_book.length > 8;

  main.innerHTML = `<div class="wrap">
    <div class="search-head"><h1>‘${esc(q)}’</h1>
      <p>${data.total.toLocaleString()}개 구절${pages > 1 ? ` · ${p} / ${pages} 페이지` : ""}</p></div>
    ${data.total ? `<div class="filters">${scope}</div>
      <div class="filters books ${manyBooks && !bk ? "" : "open"}">${bookChips}</div>
      ${manyBooks && !bk ? `<button class="toggle-more">권별 보기 펼치기 ▾</button>` : ""}` : ""}
    ${data.results.map((r) => `<a class="result" href="#/read/${r.book_order}/${r.chapter}/${r.verse}">
        <div class="ref">${esc(bookName(bookBy(r.book_order)))} ${r.chapter}:${r.verse}</div>${resultBody(r)}</a>`).join("")
      || `<div class="loading">검색 결과가 없습니다.</div>`}
    ${pages > 1 ? `<div class="more">
      ${p > 1 ? `<a href="${link({ p: p - 1 })}">← 이전</a>` : ""}
      ${p < pages ? `<a class="next" href="${link({ p: p + 1 })}">다음 →</a>` : ""}</div>` : ""}
  </div>
  ${footer()}`;
  const more = $(".toggle-more");
  if (more) more.onclick = () => {
    const box = $(".filters.books");
    box.classList.toggle("open");
    more.textContent = box.classList.contains("open") ? "접기 ▴" : "권별 보기 펼치기 ▾";
  };
  main.scrollTop = 0;
}

// ---------- router ----------
async function route() {
  closeMenu();
  closeWordPop?.();
  if (atlasMap) { atlasMap.remove(); atlasMap = null; }   // 지도 정리
  if (!autoPlayNext) ttsStop();                          // 다른 화면으로 가면 읽기 멈춤
  stopAutoFlip();                                        // 자동 넘기기 타이머 정리 (읽기 화면이면 다시 켜짐)
  relayout = turnPage = null;
  const h = location.hash.slice(1) || "/";
  let m;
  if ((m = h.match(/^\/read\/(\d+)\/(\d+)(?:\/(\d+))?/))) {
    const b = +m[1], c = +m[2], v = m[3] ? +m[3] : null;
    const want = new URLSearchParams(h.split("?")[1] || "").get("lang");
    if (want && LANG_LABEL[want] && want !== lang && (want !== "he" || META?.hebrew)) setLang(want);
    store.set("last", { b, c });
    return viewRead(b, c, v);
  }
  if (h.startsWith("/search?")) return viewSearch(new URLSearchParams(h.slice(8)));
  if (h.startsWith("/atlas")) return viewAtlas(new URLSearchParams(h.split("?")[1] || ""));
  if (h.startsWith("/study")) return viewStudy(new URLSearchParams(h.split("?")[1] || ""));
  if (h.startsWith("/hebrew")) return viewHebrew(new URLSearchParams(h.split("?")[1] || ""));
  return viewHome();
}

// ---------- keyboard ----------
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menuTab) return closeMenu();
  if (e.target.matches("input, select, textarea")) return;
  if (e.key === "/") { e.preventDefault(); $("#searchInput").focus(); return; }
  const m = location.hash.match(/^#\/read\/(\d+)\/(\d+)/);
  if (!m) return;
  if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); turnPage?.(-1); }
  if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); turnPage?.(1); }
});

// ---------- init ----------
(async function init() {
  applyFont();
  applyTheme();
  lang = store.get("lang", "ko");
  if (!LANG_LABEL[lang]) lang = "ko";
  applyLang();
  [BOOKS, META] = await Promise.all([api("/api/books"), api("/api/meta")]);
  if (lang === "he" && !META.hebrew) lang = "ko";
  applyLang();
  document.querySelectorAll(".nav-heb").forEach((n) => (n.hidden = !META.hebrew));
  window.addEventListener("hashchange", route);
  route();
})();

// ---------- 앱 설치(PWA)·오프라인 ----------
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
