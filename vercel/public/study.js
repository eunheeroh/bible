// 성경으로 영어 공부 — 고어 단어장 · 단어 팝업 · 듣고 따라 말하기 · 받아쓰기 · 빈칸 채우기 · 내 단어장
// app.js 의 도우미($, esc, api, store, toast, pickVoice, speechText, tts, TTS_OK, footer, bookBy …)를 함께 씁니다.

// ---------- KJV 고어(옛 영어) 단어장 ----------
// [고어, 현대 영어, 한국어 뜻, 예문]
const GLOSSARY = [
  ["thou", "you (주어)", "너는, 네가 — 한 사람에게 말할 때의 주격", "Thou art my son. (시 2:7)"],
  ["thee", "you (목적어)", "너를, 너에게", "The LORD bless thee. (민 6:24)"],
  ["thy", "your (자음 앞)", "너의", "Thy word is a lamp. (시 119:105)"],
  ["thine", "your (모음 앞) / yours", "너의, 너의 것", "Thine is the kingdom. (마 6:13)"],
  ["ye", "you (여러 사람, 주어)", "너희는, 너희가", "Ye are the light of the world. (마 5:14)"],
  ["art", "are (thou art)", "~이다 (thou 와 함께)", "Thou art with me. (시 23:4)"],
  ["hast", "have (thou hast)", "가지고 있다, ~했다 (thou 와 함께)", "Thou hast made us."],
  ["hath", "has", "가지고 있다, ~했다 (3인칭)", "God hath spoken."],
  ["doth", "does", "하다 (3인칭)", "Charity doth not behave itself unseemly."],
  ["dost", "do (thou dost)", "하다 (thou 와 함께)", "Why dost thou judge thy brother?"],
  ["didst", "did (thou didst)", "했다 (thou 와 함께)", "Thou didst it secretly."],
  ["shalt", "shall (thou shalt)", "~할 것이다, ~해야 한다", "Thou shalt not steal. (출 20:15)"],
  ["wilt", "will (thou wilt)", "~할 것이다 (thou 와 함께)", "If thou wilt, thou canst make me clean."],
  ["canst", "can (thou canst)", "~할 수 있다", "Thou canst make me clean. (마 8:2)"],
  ["wast", "were (thou wast)", "~였다 (thou 와 함께)", "Thou wast faithful."],
  ["mayest", "may", "~해도 된다, ~하기를", "That thou mayest live."],
  ["saith", "says", "말하다 (3인칭)", "Thus saith the LORD."],
  ["spake", "spoke", "말했다", "God spake all these words. (출 20:1)"],
  ["begat", "fathered", "낳았다 (족보에서 아버지가)", "Abraham begat Isaac. (마 1:2)"],
  ["unto", "to", "~에게, ~까지", "Come unto me. (마 11:28)"],
  ["verily", "truly", "진실로", "Verily, verily, I say unto thee. (요 3:3)"],
  ["behold", "look, see", "보라, 보아라", "Behold, I stand at the door. (계 3:20)"],
  ["lo", "look!", "보라 (놀람·주목)", "Lo, I am with you alway. (마 28:20)"],
  ["yea", "yes, indeed", "그렇다, 참으로", "Yea, though I walk… (시 23:4)"],
  ["nay", "no", "아니다", "Let your nay be nay."],
  ["ere", "before", "~전에", "Ere the cock crow. (요 13:38)"],
  ["whither", "where (to)", "어디로", "Whither goest thou? (요 13:36)"],
  ["hither", "here (to here)", "이리로, 여기로", "Come hither."],
  ["thither", "there (to there)", "그리로, 거기로", "They went thither."],
  ["whence", "from where", "어디에서", "Whence cometh my help? (시 121:1)"],
  ["hence", "from here / therefore", "여기서부터, 그러므로", "Get thee hence. (마 4:10)"],
  ["wherefore", "why / therefore", "왜, 그러므로", "Wherefore didst thou doubt? (마 14:31)"],
  ["thereof", "of it", "그것의", "The earth is the LORD's, and the fulness thereof. (시 24:1)"],
  ["therein", "in it", "그 안에", "They that dwell therein. (시 24:1)"],
  ["wherein", "in which", "그 안에서, 그곳에서", "The place wherein thou standest."],
  ["whereby", "by which", "그것으로 말미암아", "Whereby we must be saved. (행 4:12)"],
  ["whosoever", "whoever", "누구든지", "Whosoever believeth in him. (요 3:16)"],
  ["whatsoever", "whatever", "무엇이든지", "Whatsoever ye shall ask. (요 14:13)"],
  ["henceforth", "from now on", "이제부터", "Henceforth I call you not servants. (요 15:15)"],
  ["peradventure", "perhaps", "혹시, 아마", "Peradventure there be fifty righteous. (창 18:24)"],
  ["howbeit", "however", "그러나", "Howbeit when he, the Spirit of truth, is come."],
  ["insomuch", "so much that", "~할 만큼", "Insomuch that the ship was covered."],
  ["aught", "anything", "무엇이든", "If thy brother hath aught against thee. (마 5:23)"],
  ["naught", "nothing", "아무것도 아닌 것", "It is naught, saith the buyer."],
  ["wot", "know", "알다", "I wot that through ignorance ye did it. (행 3:17)"],
  ["wist", "knew", "알았다", "Wist ye not? (눅 2:49)"],
  ["shew", "show", "보이다, 나타내다", "Shew us the Father. (요 14:8)"],
  ["sware", "swore", "맹세했다", "The LORD sware unto David."],
  ["brake", "broke", "떼었다, 깨뜨렸다", "He took bread, and brake it. (마 26:26)"],
  ["bare", "bore, gave birth to", "낳았다, 지고 갔다", "She bare a son."],
  ["clave", "clung", "달라붙었다, 따랐다", "Ruth clave unto her. (룻 1:14)"],
  ["smote", "struck", "쳤다", "He smote the rock."],
  ["slew", "killed", "죽였다", "Cain slew his brother."],
  ["slain", "killed", "죽임을 당한", "The Lamb that was slain. (계 5:12)"],
  ["raiment", "clothing", "옷, 의복", "Why take ye thought for raiment? (마 6:28)"],
  ["victuals", "food", "양식, 먹을 것", "They took victuals."],
  ["meat", "food (in general)", "음식 (고기만이 아님)", "My meat is to do the will of him that sent me. (요 4:34)"],
  ["corn", "grain", "곡식", "The disciples plucked the ears of corn."],
  ["firmament", "sky, expanse", "궁창, 하늘", "God made the firmament. (창 1:7)"],
  ["countenance", "face, look", "얼굴, 얼굴빛", "The LORD lift up his countenance upon thee. (민 6:26)"],
  ["quickened", "made alive", "살렸다, 생명을 주었다", "You hath he quickened. (엡 2:1)"],
  ["quick", "living, alive", "산 (산 자)", "To judge the quick and the dead. (딤후 4:1)"],
  ["sore", "very, greatly", "심히, 몹시", "They were sore afraid. (눅 2:9)"],
  ["charity", "love", "사랑 (고린도전서 13장)", "Charity suffereth long. (고전 13:4)"],
  ["conversation", "conduct, way of life", "행실, 삶의 태도", "Let your conversation be without covetousness. (히 13:5)"],
  ["suffer", "allow, let", "허락하다, 용납하다", "Suffer the little children to come unto me. (막 10:14)"],
  ["prevent", "go before", "앞서다 (막다가 아님)", "We shall not prevent them which are asleep. (살전 4:15)"],
  ["kine", "cows", "암소들", "Seven well favoured kine. (창 41:2)"],
  ["damsel", "young woman, girl", "소녀, 처녀", "Damsel, I say unto thee, arise. (막 5:41)"],
  ["thence", "from there", "거기서부터", "Thence went he up to Bethel."],
  ["anon", "immediately", "곧, 즉시", "Anon with joy receiveth it. (마 13:20)"],
  ["holpen", "helped", "도움을 받은", "He hath holpen his servant Israel. (눅 1:54)"],
  ["gat", "got, went", "얻었다, 갔다", "They gat them up."],
  ["alway", "always", "항상", "Lo, I am with you alway. (마 28:20)"],
  ["hearken", "listen", "귀 기울이다", "Hearken unto me."],
  ["seemeth", "seems", "~처럼 보이다", "Do what seemeth thee good."],
];
const GLOSS = new Map(GLOSSARY.map(([w, modern, ko, ex]) => [w, { w, modern, ko, ex }]));

// 단어 뜻 찾기: 고어 목록 → 없으면 -eth/-est 어미 규칙 안내
function glossFor(raw) {
  const w = raw.toLowerCase().replace(/[’']s$/, "");
  if (GLOSS.has(w)) return GLOSS.get(w);
  if (w.length > 4 && /eth$/.test(w)) return { w, modern: w.replace(/eth$/, "") + "(e)s", ko: "옛 3인칭 단수 어미 -eth = 현대 영어 -s/-es", ex: "he loveth = he loves, she goeth = she goes", rule: true };
  if (w.length > 4 && /est$/.test(w) && !/^(best|least|rest|nest|test|west|east|feast|beast|priest|breast|guest|chest|forest|honest|harvest|interest|request|midst|almost)$/.test(w))
    return { w, modern: w.replace(/e?st$/, ""), ko: "thou 와 함께 쓰는 옛 2인칭 어미 -est/-st (현대 영어에는 없음)", ex: "thou lovest = you love, thou knowest = you know", rule: true };
  return null;
}

// ---------- 추천 구절 (영어 공부용) ----------
const STUDY_REFS = [
  "1:1:1", "19:23:1", "19:46:1", "19:119:105", "20:3:5", "20:3:6", "6:1:9", "5:6:5", "33:6:8", "23:40:31", "24:29:11",
  "40:5:14", "40:6:33", "40:7:7", "40:11:28", "40:22:39", "43:1:1", "43:3:16", "43:8:32", "43:13:34", "43:14:6",
  "45:8:28", "45:12:2", "46:13:4", "46:13:13", "48:5:22", "49:2:8", "50:4:13", "52:5:16", "52:5:17", "58:11:1", "62:4:8",
];

// ---------- 소리: 영어 문장/단어 읽기 ----------
function speakEn(text, { rate = 1, onend } = {}) {
  if (!TTS_OK) return toast("이 브라우저는 음성 읽기를 지원하지 않습니다");
  ttsStop();
  const u = new SpeechSynthesisUtterance(speechText(text, "en-US"));
  u.lang = "en-US";
  const v = pickVoice("en-US");
  if (v) u.voice = v;
  u.rate = rate;
  if (onend) u.onend = onend;
  speechSynthesis.speak(u);
}

// ---------- 영어 문장을 단어 단위로 감싸기 (눌러서 뜻·발음 보기) ----------
const WORD_RE = /([A-Za-z]+(?:[’'][A-Za-z]+)*)/;
function wrapWords(text) {
  return text.split(WORD_RE).map((part, i) => (i % 2 ? `<span class="w">${esc(part)}</span>` : esc(part))).join("");
}

// ---------- 내 단어장 ----------
const myWords = () => store.get("myWords", []);
// 단어 뜻: 고어 단어장에 있으면 그 뜻, 없으면 서버(/api/meaning, 무료 번역 사전)에서 찾아옴
const meaningCache = new Map();
async function lookupMeaning(word) {
  const w = word.toLowerCase().replace(/’/g, "'");
  const g = glossFor(w);
  if (g && !g.rule) return g.ko;
  if (meaningCache.has(w)) return meaningCache.get(w);
  try {
    const r = await api(`/api/meaning?w=${encodeURIComponent(w)}`);
    if (r.error) return null;
    meaningCache.set(w, r.ko || "");
    return r.ko || "";
  } catch { return null; }
}
async function saveWord(word, ref) {
  const w = word.toLowerCase().replace(/’/g, "'");
  const list = myWords();
  if (list.some((x) => x.w === w)) return toast(`‘${w}’ 는 이미 단어장에 있습니다`);
  const g = glossFor(w);
  list.unshift({ w, modern: g?.modern || "", ko: g && !g.rule ? g.ko : "", ref: ref || "", note: "", at: Date.now() });
  store.set("myWords", list);
  toast(`‘${w}’ 단어장에 저장했습니다`);
  if (!list[0].ko) {                                    // 뜻을 찾아서 채워 넣기
    const ko = await lookupMeaning(w);
    if (ko) { const l = myWords(); const it = l.find((x) => x.w === w); if (it) { it.ko = ko; store.set("myWords", l); } }
  }
}

// ---------- 단어 팝업 ----------
let wordPop = null;
function closeWordPop() { wordPop?.remove(); wordPop = null; }
function openWordPop(el, ref) {
  closeWordPop();
  const word = el.textContent;
  const g = glossFor(word);
  const pop = document.createElement("div");
  pop.className = "word-pop";
  pop.innerHTML = `
    <div class="wp-head"><b>${esc(word)}</b>
      <button class="wp-say" title="발음 듣기">🔊</button>
      <button class="wp-close" aria-label="닫기">✕</button></div>
    ${g ? `<div class="wp-gloss">
        <div><span class="tag">${g.rule ? "문법" : "고어"}</span> → <b>${esc(g.modern)}</b></div>
        <div class="ko">${esc(g.ko)}</div>
        <div class="ex">${esc(g.ex)}</div></div>`
      : `<div class="wp-gloss"><div class="ko" id="wpMeaning">뜻 찾는 중…</div></div>`}
    <div class="wp-actions">
      <button class="wp-save">＋ 단어장</button>
      <a class="wp-dict" href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(word.toLowerCase())}" target="_blank" rel="noopener">사전 ↗</a>
    </div>`;
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8);
  let y = r.bottom + 8;
  if (y + ph > innerHeight - 8) y = r.top - ph - 8;
  Object.assign(pop.style, { left: x + "px", top: Math.max(8, y) + "px" });
  pop.querySelector(".wp-say").onclick = () => speakEn(word, { rate: 0.8 });
  pop.querySelector(".wp-close").onclick = closeWordPop;
  pop.querySelector(".wp-save").onclick = () => { saveWord(word, ref); closeWordPop(); };
  wordPop = pop;
  if (!g || g.rule) lookupMeaning(word).then((ko) => {
    const el = pop.querySelector("#wpMeaning");
    if (el) el.innerHTML = ko ? `<span class="tag">뜻</span> <b>${esc(ko)}</b>` : `<span class="muted">사전에서 뜻을 확인해 보세요.</span>`;
  });
  speakEn(word, { rate: 0.85 });
}
document.addEventListener("pointerdown", (e) => {
  if (wordPop && !wordPop.contains(e.target) && !e.target.closest?.(".w")) closeWordPop();
}, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeWordPop(); });

// ---------- 채점 도우미 ----------
const normWord = (w) => w.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z']/g, "");
const tokens = (t) => t.split(/\s+/).map(normWord).filter(Boolean);
// 받아쓰기: 정답 단어와 입력 단어를 LCS(최장 공통 부분열)로 맞춰 맞은 단어 표시
function diffWords(expectedText, typedText) {
  const exp = expectedText.split(/\s+/).filter(Boolean);
  const a = exp.map(normWord), b = tokens(typedText);
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array(n).fill(false);
  const extra = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ok[i] = true; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else { extra.push(b[j]); j++; }
  }
  while (j < m) extra.push(b[j++]);
  const hit = ok.filter(Boolean).length;
  return { exp, ok, extra, score: n ? Math.round((hit / n) * 100) : 0 };
}
const STOP = new Set("the and of to in that he his him for unto with is it was be not they them their shall all were which this from but are by have will thou thee thy ye a an i my me we us our you your so as at or on upon then there".split(" "));
// 빈칸 채우기: 길이 4 이상 핵심 단어 중 약 30% 를 고르게
function pickBlanks(words, seed) {
  const cand = words.map((w, i) => [normWord(w), i]).filter(([w]) => w.length >= 4 && !STOP.has(w)).map(([, i]) => i);
  const want = Math.max(1, Math.min(cand.length, Math.round(words.length * 0.3)));
  const out = new Set();
  let s = seed;
  while (out.size < want && out.size < cand.length) { s = (s * 9301 + 49297) % 233280; out.add(cand[Math.floor((s / 233280) * cand.length)]); }
  return out;
}

// ---------- 공부 기록 ----------
const studyLog = () => store.get("studyLog", {});
function logScore(ref, mode, score) {
  const log = studyLog();
  const r = (log[ref] ||= {});
  r[mode] = Math.max(r[mode] || 0, score);
  store.set("studyLog", log);
}

// ---------- 영어공부 화면 ----------
const refKey = (x) => `${x.book_order}:${x.chapter}:${x.verse}`;
const refLabel = (x) => `${bookBy(x.book_order).name} ${x.chapter}:${x.verse} · ${bookBy(x.book_order).name_en || ""} ${x.chapter}:${x.verse}`;
let studyCache = null;                                   // 추천 구절 본문

async function viewStudy(params) {
  currentBook = 0;
  renderMenu();
  document.querySelectorAll('.nav-btn[href="#/study"]').forEach((n) => n.classList.add("current"));
  const tab = params.get("tab") || "shadow";
  const refParam = params.get("ref") || "";
  if (!studyCache) studyCache = await api(`/api/verses?refs=${STUDY_REFS.join(",")}`);
  let verse = null;
  if (refParam === "random") verse = await api("/api/random?maxlen=140");
  else if (refParam) verse = studyCache.find((x) => refKey(x) === refParam) || (await api(`/api/verses?refs=${refParam}`))[0];
  verse ||= studyCache[0];
  if (!verse.en) { toast("이 구절은 영어 본문이 없습니다"); verse = studyCache[0]; }
  const key = refKey(verse);
  const idx = studyCache.findIndex((x) => refKey(x) === key);
  const log = studyLog();
  const doneCount = Object.values(log).filter((r) => (r.dict || 0) >= 80 || (r.cloze || 0) >= 80).length;
  const link = (o) => {
    const s = new URLSearchParams({ tab, ref: key, ...o });
    return `#/study?${s}`;
  };
  const TABS = [["shadow", "듣고 따라 말하기"], ["dict", "받아쓰기"], ["cloze", "빈칸 채우기"], ["gloss", "고어 단어장"], ["words", `내 단어장 ${myWords().length || ""}`]];
  const needsVerse = !["gloss", "words"].includes(tab);
  const prevRef = idx > 0 ? refKey(studyCache[idx - 1]) : null;
  const nextRef = idx >= 0 && idx < studyCache.length - 1 ? refKey(studyCache[idx + 1]) : refKey(studyCache[0]);

  main.innerHTML = `<div class="wrap study">
    <div class="study-head">
      <div class="eyebrow">English with the Bible · King James Version</div>
      <h1>성경으로 영어 공부</h1>
      <p>추천 구절 ${STUDY_REFS.length}개 · 80점 이상 통과 ${doneCount}개 · 내 단어 ${myWords().length}개</p>
    </div>
    <nav class="study-tabs">${TABS.map(([k, label]) => `<a class="chip ${k === tab ? "active" : ""}" href="${link({ tab: k })}">${label}</a>`).join("")}</nav>
    ${needsVerse ? `<div class="verse-picker">
      <select id="refSel" aria-label="공부할 구절">
        ${studyCache.map((x) => { const r = log[refKey(x)] || {}; const best = Math.max(r.dict || 0, r.cloze || 0);
          return `<option value="${refKey(x)}" ${refKey(x) === key ? "selected" : ""}>${best >= 80 ? "✓ " : ""}${esc(refLabel(x))}</option>`; }).join("")}
        ${idx < 0 ? `<option value="${key}" selected>${esc(refLabel(verse))}</option>` : ""}
      </select>
      ${prevRef ? `<a class="pill" href="${link({ ref: prevRef })}">← 이전</a>` : ""}
      <a class="pill" href="${link({ ref: nextRef })}">다음 →</a>
      <a class="pill" href="${link({ ref: "random" })}">🎲 무작위 짧은 구절</a>
    </div>` : ""}
    <section class="study-card" id="studyBody"></section>
  </div>
  ${footer()}`;
  $("#refSel")?.addEventListener("change", (e) => (location.hash = link({ ref: e.target.value })));
  const body = $("#studyBody");
  const readLink = `<a class="read-link" href="#/read/${verse.book_order}/${verse.chapter}/${verse.verse}">📖 성경에서 앞뒤 문맥 읽기</a>`;

  // ① 듣고 따라 말하기 (쉐도잉)
  if (tab === "shadow") {
    body.innerHTML = `
      <div class="ref-line">${esc(refLabel(verse))}</div>
      <p class="en-big" id="enText">${wrapWords(verse.en)}</p>
      <p class="ko-small" id="koText" hidden>${esc(verse.text)}</p>
      <div class="controls">
        <button class="btn primary" data-rate="1">🔊 듣기</button>
        <button class="btn" data-rate="0.7">🐢 천천히</button>
        <button class="btn" id="rep3">🔁 3번 반복</button>
        <button class="btn" id="koToggle">한국어 뜻 보기</button>
      </div>
      <ol class="howto">
        <li>먼저 <b>천천히</b> 들으며 문장을 눈으로 따라 읽으세요.</li>
        <li>모르는 단어는 <b>눌러서</b> 발음과 뜻을 확인하고 단어장에 저장하세요.</li>
        <li><b>3번 반복</b>을 켜고 소리를 한 박자 늦게 따라 말해 보세요 (쉐도잉).</li>
        <li>익숙해지면 <a href="${link({ tab: "dict" })}">받아쓰기</a>로 확인해 보세요.</li>
      </ol>
      ${readLink}`;
    body.querySelectorAll("[data-rate]").forEach((b) => (b.onclick = () => speakEn(verse.en, { rate: +b.dataset.rate })));
    $("#rep3").onclick = () => { let n = 0; const go = () => { if (++n <= 3) speakEn(verse.en, { rate: 0.85, onend: () => setTimeout(go, 900) }); }; go(); };
    $("#koToggle").onclick = (e) => { const k = $("#koText"); k.hidden = !k.hidden; e.target.textContent = k.hidden ? "한국어 뜻 보기" : "한국어 뜻 숨기기"; };
  }

  // ② 받아쓰기
  if (tab === "dict") {
    const best = log[key]?.dict;
    body.innerHTML = `
      <div class="ref-line">${esc(refLabel(verse))} ${best != null ? `<span class="best">최고 ${best}점</span>` : ""}</div>
      <p class="ko-small">${esc(verse.text)}</p>
      <div class="controls">
        <button class="btn primary" data-rate="0.85">🔊 듣기</button>
        <button class="btn" data-rate="0.65">🐢 천천히</button>
        <button class="btn" id="hintBtn">💡 첫 글자 힌트</button>
      </div>
      <p class="hint" id="hint" hidden>${esc(verse.en.split(/\s+/).map((w) => w.replace(/([A-Za-z])[A-Za-z’']*/, (m, c) => c + "_".repeat(Math.max(1, m.length - 1)))).join(" "))}</p>
      <textarea id="dictInput" rows="4" placeholder="들리는 영어 문장을 그대로 적어 보세요. (대소문자·문장부호는 채점하지 않습니다)" spellcheck="false" autocapitalize="off"></textarea>
      <div class="controls"><button class="btn primary" id="checkBtn">채점하기</button><button class="btn" id="showAns">정답 보기</button></div>
      <div id="result"></div>
      ${readLink}`;
    body.querySelectorAll("[data-rate]").forEach((b) => (b.onclick = () => speakEn(verse.en, { rate: +b.dataset.rate })));
    $("#hintBtn").onclick = () => ($("#hint").hidden = !$("#hint").hidden);
    $("#showAns").onclick = () => ($("#result").innerHTML = `<p class="answer">${wrapWords(verse.en)}</p>`);
    $("#checkBtn").onclick = () => {
      const typed = $("#dictInput").value.trim();
      if (!typed) return toast("먼저 들리는 문장을 적어 보세요");
      const d = diffWords(verse.en, typed);
      logScore(key, "dict", d.score);
      $("#result").innerHTML = `
        <div class="score ${d.score >= 80 ? "good" : ""}">${d.score}점 <small>${d.score >= 80 ? "잘했어요! 🎉" : "다시 들어 보고 고쳐 보세요"}</small></div>
        <p class="diff">${d.exp.map((w, i) => `<span class="${d.ok[i] ? "ok" : "miss"}">${esc(w)}</span>`).join(" ")}</p>
        ${d.extra.length ? `<p class="extra">정답에 없는 단어: ${d.extra.map((w) => `<s>${esc(w)}</s>`).join(" ")}</p>` : ""}
        <p class="legend"><span class="ok">맞음</span> <span class="miss">빠졌거나 틀림</span></p>`;
    };
  }

  // ③ 빈칸 채우기
  if (tab === "cloze") {
    const best = log[key]?.cloze;
    const words = verse.en.split(/\s+/).filter(Boolean);
    const blanks = pickBlanks(words, verse.book_order * 1000 + verse.chapter * 10 + verse.verse);
    body.innerHTML = `
      <div class="ref-line">${esc(refLabel(verse))} ${best != null ? `<span class="best">최고 ${best}점</span>` : ""}</div>
      <p class="ko-small">${esc(verse.text)}</p>
      <p class="cloze">${words.map((w, i) => {
        if (!blanks.has(i)) return esc(w);
        const m = w.match(/^([^A-Za-z]*)([A-Za-z’']+)([^A-Za-z]*)$/) || ["", "", w, ""];
        return `${esc(m[1])}<input class="blank" data-i="${i}" data-answer="${esc(m[2])}" size="${Math.max(3, m[2].length)}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="빈칸">${esc(m[3])}`;
      }).join(" ")}</p>
      <div class="controls">
        <button class="btn" data-rate="0.85">🔊 들으며 풀기</button>
        <button class="btn primary" id="checkBtn">채점하기</button>
        <button class="btn" id="showAns">정답 보기</button>
      </div>
      <div id="result"></div>
      ${readLink}`;
    body.querySelector("[data-rate]").onclick = () => speakEn(verse.en, { rate: 0.85 });
    const inputs = [...body.querySelectorAll(".blank")];
    inputs[0]?.focus();
    inputs.forEach((inp, i) => inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); (inputs[i + 1] || $("#checkBtn")).focus(); }
    }));
    $("#checkBtn").onclick = () => {
      let hit = 0;
      inputs.forEach((inp) => {
        const ok = normWord(inp.value) === normWord(inp.dataset.answer);
        inp.classList.toggle("ok", ok);
        inp.classList.toggle("miss", !ok);
        if (ok) hit++;
      });
      const score = Math.round((hit / inputs.length) * 100);
      logScore(key, "cloze", score);
      $("#result").innerHTML = `<div class="score ${score >= 80 ? "good" : ""}">${score}점 <small>${hit} / ${inputs.length}개 정답</small></div>`;
    };
    $("#showAns").onclick = () => inputs.forEach((inp) => { inp.value = inp.dataset.answer; inp.classList.remove("miss"); });
  }

  // ④ 고어 단어장
  if (tab === "gloss") {
    body.innerHTML = `
      <h2>KJV 고어(옛 영어) 단어장</h2>
      <p class="muted">킹 제임스 성경(1611/1769)은 400년 전 영어입니다. 아래 단어만 알아도 훨씬 쉽게 읽힙니다.</p>
      <div class="grammar">
        <div><b>-eth / -th</b> = 현대 영어 3인칭 단수 <b>-s</b><br><span>he loveth → he loves · hath → has · doth → does · saith → says</span></div>
        <div><b>-est / -st</b> = <b>thou</b> 와 함께 쓰는 동사 어미<br><span>thou lovest → you love · thou hast → you have · thou art → you are</span></div>
        <div><b>thou · thee · thy · thine</b> = 한 사람에게 쓰는 you / you / your / yours<br><span><b>ye</b> 는 여러 사람에게 쓰는 you (주어)</span></div>
      </div>
      <input class="gloss-filter" id="glossFilter" placeholder="단어 찾기 (예: hath, 보라)" autocomplete="off">
      <div class="gloss-list" id="glossList"></div>`;
    const render = (q = "") => {
      const ql = q.trim().toLowerCase();
      $("#glossList").innerHTML = GLOSSARY.filter(([w, m, k]) => !ql || w.includes(ql) || m.toLowerCase().includes(ql) || k.includes(q.trim()))
        .map(([w, m, k, ex]) => `<div class="gloss-item">
          <div class="gi-top"><b>${esc(w)}</b><span class="arrow">→</span><span class="modern">${esc(m)}</span>
            <button class="icon-btn gi-say" data-w="${esc(w)}" title="발음">🔊</button>
            <button class="icon-btn gi-save" data-w="${esc(w)}" title="단어장에 저장">＋</button></div>
          <div class="gi-ko">${esc(k)}</div><div class="gi-ex">${esc(ex)}</div></div>`).join("") || `<p class="muted">찾는 단어가 없습니다.</p>`;
    };
    render();
    $("#glossFilter").oninput = (e) => render(e.target.value);
    body.addEventListener("click", (e) => {
      const say = e.target.closest(".gi-say"), save = e.target.closest(".gi-save");
      if (say) speakEn(say.dataset.w, { rate: 0.8 });
      if (save) saveWord(save.dataset.w);
    });
  }

  // ⑤ 내 단어장
  if (tab === "words") {
    const render = () => {
      const list = myWords();
      body.innerHTML = `
        <h2>내 단어장 <small>${list.length}개</small></h2>
        <p class="muted">성경을 읽다가 영어 단어를 누르면 ‘＋ 단어장’으로 저장할 수 있습니다. 뜻은 자동으로 찾아 적어 주고, 메모 칸에는 직접 적을 수 있어요.</p>
        ${list.length ? `<div class="controls"><button class="btn" id="quizBtn">🃏 뜻 가리고 외우기</button>
          <button class="btn" id="xlsxBtn">📥 엑셀로 저장</button></div>
        <table class="word-table"><thead><tr><th>단어</th><th>뜻</th><th>내 메모</th><th></th></tr></thead><tbody>
        ${list.map((x, i) => `<tr>
          <td><b>${esc(x.w)}</b>${x.modern ? `<div class="sub">→ ${esc(x.modern)}</div>` : ""}${x.ref ? `<div class="sub">${esc(x.ref)}</div>` : ""}</td>
          <td class="meaning" data-w="${esc(x.w)}">${x.ko ? esc(x.ko) : `<span class="muted">찾는 중…</span>`}</td>
          <td><input class="note" data-i="${i}" value="${esc(x.note || "")}" placeholder="예문·외울 팁"></td>
          <td class="acts"><button class="icon-btn" data-say="${esc(x.w)}" title="발음">🔊</button>
            <a class="icon-btn" href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(x.w)}" target="_blank" rel="noopener" title="사전">↗</a>
            <button class="icon-btn" data-del="${i}" title="삭제">✕</button></td></tr>`).join("")}
        </tbody></table>` : `<div class="empty-box">아직 저장한 단어가 없습니다.<br>
          <a href="#/read/43/3">요한복음 3장</a>을 <b>EN</b> 모드로 열고 단어를 눌러 보세요.</div>`}`;
      body.querySelectorAll(".note").forEach((inp) => (inp.onchange = () => {
        const l = myWords(); l[+inp.dataset.i].note = inp.value; store.set("myWords", l);
      }));
      $("#quizBtn")?.addEventListener("click", () => body.classList.toggle("quiz"));
      $("#xlsxBtn")?.addEventListener("click", () => saveXlsx(`영어 단어장 ${ymd()}.xlsx`, "영어 단어장",
        [{ h: "번호", w: 6 }, { h: "단어", w: 16 }, { h: "현대 영어", w: 16 }, { h: "뜻", w: 32 }, { h: "구절", w: 18 },
          { h: "내 메모", w: 32 }, { h: "저장한 날", w: 12 }],
        myWords().map((w, i) => [i + 1, w.w, w.modern || "", w.ko || "", w.ref || "", w.note || "", w.at ? ymd(w.at) : ""])));
      fillMissing(list);
    };
    // 뜻이 비어 있는 단어는 하나씩 찾아서 채움 (예전에 저장한 단어 포함)
    let filling = false;
    const fillMissing = async (list) => {
      if (filling) return;
      filling = true;
      for (const x of list.filter((y) => !y.ko)) {
        const ko = await lookupMeaning(x.w);
        const cell = body.querySelector(`.meaning[data-w="${CSS.escape(x.w)}"]`);
        if (ko) {
          const l = myWords(); const it = l.find((y) => y.w === x.w); if (it) { it.ko = ko; store.set("myWords", l); }
          if (cell) cell.textContent = ko;
        } else if (cell) cell.innerHTML = ko === "" ? `<span class="muted">뜻을 찾지 못했어요</span>` : `<span class="muted">지금은 찾을 수 없어요</span>`;
      }
      filling = false;
    };
    render();
    body.addEventListener("click", (e) => {
      const say = e.target.closest("[data-say]"), del = e.target.closest("[data-del]");
      if (say) speakEn(say.dataset.say, { rate: 0.8 });
      if (del) { const l = myWords(); l.splice(+del.dataset.del, 1); store.set("myWords", l); render(); }
    });
  }

  // 공부 화면의 영어 단어 누르기 → 팝업
  body.addEventListener("click", (e) => {
    const w = e.target.closest(".w");
    if (w) openWordPop(w, refLabel(verse).split(" · ")[1]);
  });
  main.scrollTop = 0;
}
