// 성경으로 히브리어 공부 — 알파벳 · 구절 읽기(낱말별 분석) · 기본 단어 · 단어 퀴즈 · 문법 도우미 · 내 단어장
// 읽기 화면의 히브리어 낱말 팝업도 여기 있습니다.
// app.js 의 도우미($, esc, api, store, toast, main, footer, bookBy, renderMenu, parseRef, TTS_OK, ttsStop, pickVoice …)와
// study.js 의 wordPop/closeWordPop(팝업 하나만 열리게)을 함께 씁니다.

// ---------- 글자·모음 ----------
// [글자, 끝 글자, 한글 이름, 영문 이름, 소리(한글), 소리(로마자), 숫자 값, 히브리어 이름]
const HEB_LETTERS = [
  ["א", "", "알레프", "Alef", "(소리 없음)", "ʼ", 1, "אָלֶף"],
  ["ב", "", "베트", "Bet", "ㅂ", "b / v", 2, "בֵּית"],
  ["ג", "", "기멜", "Gimel", "ㄱ", "g", 3, "גִּימֶל"],
  ["ד", "", "달레트", "Dalet", "ㄷ", "d", 4, "דָּלֶת"],
  ["ה", "", "헤", "He", "ㅎ", "h", 5, "הֵא"],
  ["ו", "", "바브", "Vav", "ㅂ(v)", "v", 6, "וָו"],
  ["ז", "", "자인", "Zayin", "ㅈ(z)", "z", 7, "זַיִן"],
  ["ח", "", "헤트", "Het", "ㅎ(목소리)", "ḥ", 8, "חֵית"],
  ["ט", "", "테트", "Tet", "ㅌ", "ṭ", 9, "טֵית"],
  ["י", "", "요드", "Yod", "이(y)", "y", 10, "יוֹד"],
  ["כ", "ך", "카프", "Kaf", "ㅋ", "k / kh", 20, "כַּף"],
  ["ל", "", "라메드", "Lamed", "ㄹ(l)", "l", 30, "לָמֶד"],
  ["מ", "ם", "멤", "Mem", "ㅁ", "m", 40, "מֵם"],
  ["נ", "ן", "눈", "Nun", "ㄴ", "n", 50, "נוּן"],
  ["ס", "", "사메크", "Samekh", "ㅅ", "s", 60, "סָמֶךְ"],
  ["ע", "", "아인", "Ayin", "(소리 없음)", "ʻ", 70, "עַיִן"],
  ["פ", "ף", "페", "Pe", "ㅍ", "p / f", 80, "פֵּא"],
  ["צ", "ץ", "차디", "Tsadi", "ㅊ(ts)", "ts", 90, "צָדִי"],
  ["ק", "", "코프", "Qof", "ㅋ", "q", 100, "קוֹף"],
  ["ר", "", "레쉬", "Resh", "ㄹ(r)", "r", 200, "רֵישׁ"],
  ["ש", "", "쉰 / 신", "Shin / Sin", "שׁ 쉬 · שׂ ㅅ", "sh / s", 300, "שִׁין"],
  ["ת", "", "타브", "Tav", "ㅌ", "t", 400, "תָּו"],
];
const HEB_LETTER_NOTES = {
  "א": "자기 소리는 없고 모음을 받쳐 줍니다.", "ע": "지금은 소리 없이 읽지만, 원래는 목 깊은 곳에서 나는 소리입니다.",
  "ב": "가운데 점(다게쉬)이 있으면 b, 없으면 v.", "כ": "점이 있으면 k, 없으면 목을 긁는 kh.", "פ": "점이 있으면 p, 없으면 f.",
  "ו": "모음 글자로도 씁니다: וֹ = o, וּ = u.", "י": "모음 i·e 뒤에서는 소리 없이 길게 읽게 해 줍니다.",
  "ה": "낱말 끝에서는 대개 소리가 나지 않습니다.", "ש": "점이 오른쪽 위(שׁ)면 sh, 왼쪽 위(שׂ)면 s.",
  "ח": "목에서 긁어 내는 ㅎ 소리 (독일어 Bach 의 ch).",
};
// [부호, 이름, 소리(한글), 소리(로마자), 설명]
const HEB_VOWELS = [
  ["בַ", "파타흐", "아", "a", "짧은 a"],
  ["בָ", "카메츠", "아", "a", "긴 a (닫힌 음절에선 가끔 o)"],
  ["בֶ", "세골", "에", "e", "짧은 e"],
  ["בֵ", "체레", "에", "e", "긴 e"],
  ["בִ", "히렉", "이", "i", "i — 뒤에 י 가 오면 긴 i"],
  ["בֹ", "홀렘", "오", "o", "o"],
  ["בוֹ", "홀렘 바브", "오", "ô", "바브에 점을 찍은 긴 o"],
  ["בֻ", "쿠부츠", "우", "u", "짧은 u"],
  ["בוּ", "슈렉", "우", "û", "바브 가운데 점 — 긴 u"],
  ["בְ", "셰바", "에 / 없음", "ə", "아주 짧은 '에' 또는 소리 없음"],
  ["בֲ", "하테프 파타흐", "아", "ă", "아주 짧은 a (주로 א ה ח ע 아래)"],
  ["בֱ", "하테프 세골", "에", "ĕ", "아주 짧은 e"],
  ["בֳ", "하테프 카메츠", "오", "ŏ", "아주 짧은 o"],
];

// ---------- 본문 다루기 ----------
const HEB_ACCENT_RE = /[֑-ֽ֯׀]/g;      // 강세(칸틸레이션) 부호·메텍·파섹
const hebSet = { accents: store.get("hebAccents", false), reading: store.get("hebReading", true), hideGloss: false };
const hebClean = (t) => (t || "").replace(/\//g, "").replace(/͏/g, "");
const hebShow = (t) => (hebSet.accents ? hebClean(t) : hebClean(t).replace(HEB_ACCENT_RE, ""));
const hebBare = (t) => hebClean(t).replace(/[֑-ׇ]/g, "");     // 자음만
const hebLex = new Map();                                 // 스트롱 번호 → 사전 항목 (API 에서 받은 것 모아 둠)
const hebKeepLex = (lex) => { for (const [k, v] of Object.entries(lex || {})) hebLex.set(+k, v); };

// ---------- 한글 읽기 (근사) ----------
// 모음 부호를 보고 한글로 옮김. 셰바·다게쉬·카메츠 하투프 같은 세밀한 규칙은 단순화했습니다.
const HEB_CONS = { "א": "", "ב": "v", "ג": "g", "ד": "d", "ה": "h", "ו": "v", "ז": "z", "ח": "ch", "ט": "t", "י": "y",
  "כ": "kh", "ך": "kh", "ל": "l", "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "", "פ": "f", "ף": "f",
  "צ": "ts", "ץ": "ts", "ק": "q", "ר": "r", "ש": "sh", "ת": "t" };
const HEB_HARD = { "ב": "b", "כ": "k", "ך": "k", "פ": "p", "ף": "p" };
const HEB_VOWEL = { "ְ": "ə", "ֱ": "e", "ֲ": "a", "ֳ": "o", "ִ": "i", "ֵ": "e", "ֶ": "e",
  "ַ": "a", "ָ": "a", "ֹ": "o", "ֺ": "o", "ֻ": "u", "ׇ": "o" };
const H_L = { "": 11, b: 7, v: 7, g: 0, d: 3, h: 18, z: 12, ch: 18, t: 16, y: 11, k: 15, kh: 15, q: 15, l: 5, m: 6, n: 2, s: 9, sh: 9, f: 17, p: 17, ts: 14, r: 5 };
const H_V = { a: 0, e: 5, i: 20, o: 8, u: 13, "ə": 5 };
const H_VY = { a: 2, e: 7, i: 20, o: 12, u: 17, "ə": 7 };          // y 소리와 합쳐진 모음: 야 예 이 요 유
const H_VSH = { a: 2, e: 7, i: 16, o: 12, u: 17, "ə": 7 };         // sh: 샤 셰 쉬 쇼 슈
const H_T_ANY = { m: 16, n: 4, l: 8 };                            // 받침으로 쓰는 소리
const H_T_END = { k: 1, kh: 1, q: 1, g: 1, b: 17, p: 17 };        // 낱말 끝에서만 받침으로
const H_LONE = { b: "브", v: "브", g: "그", d: "드", h: "흐", z: "즈", ch: "흐", t: "트", y: "이", k: "크", kh: "크", q: "크",
  s: "스", sh: "쉬", f: "프", p: "프", ts: "츠", r: "르", l: "르", m: "므", n: "느" };

function hebUnits(word) {
  const units = [];
  for (const ch of word) {
    if (/[א-ת]/.test(ch)) units.push({ c: ch, dagesh: false, dot: null, v: [] });
    else if (!units.length) continue;
    else if (ch === "ּ") units[units.length - 1].dagesh = true;
    else if (ch === "ׁ") units[units.length - 1].dot = "sh";
    else if (ch === "ׂ") units[units.length - 1].dot = "s";
    else if (HEB_VOWEL[ch]) units[units.length - 1].v.push(ch);
  }
  return units;
}
function hebSegs(word) {
  const u = hebUnits(word), segs = [], n = u.length;
  for (let i = 0; i < n; i++) {
    const x = u[i], last = i === n - 1, pu = u[i - 1], next = u[i + 1];
    const pseg = segs[segs.length - 1];
    const prevBare = pu && !pu.v.length && pseg && pseg.unit === i - 1;   // 바로 앞 자음에 모음이 없음
    const vs = x.v.filter((v) => v !== "ְ");
    const sheva = x.v.includes("ְ");
    if (x.c === "ו" && !x.dagesh && vs.length === 1 && (vs[0] === "ֹ" || vs[0] === "ֺ") && i > 0) {
      if (prevBare) { pseg.v = "o"; continue; }                          // 홀렘 바브 (וֹ)
      if (pu && !pu.v.length) { segs.push({ c: "", v: "o", unit: i }); continue; }
    }
    if (x.c === "ו" && x.dagesh && !x.v.length) {                        // 슈렉 (וּ)
      if (prevBare) pseg.v = "u"; else segs.push({ c: "", v: "u", unit: i });
      continue;
    }
    if (x.c === "א" && !x.v.length && i > 0) continue;                  // 소리 없는 알레프
    if (x.c === "ה" && last && !x.dagesh && !x.v.length) continue;      // 낱말 끝 ה
    if (x.c === "י" && !x.v.length && !x.dagesh && pseg && /[ie]/.test(pseg.v)) continue;   // 모음 글자 י
    if (x.c === "י" && !x.v.length && next?.c === "ו" && i + 1 === n - 1 && !next.v.length && !next.dagesh) continue;  // ־ָיו = av
    let c = HEB_CONS[x.c];
    if (x.dagesh && HEB_HARD[x.c]) c = HEB_HARD[x.c];
    if (x.c === "ש") c = x.dot === "s" ? "s" : "sh";
    if (vs.length >= 2 && vs.includes("ִ") && vs.includes("ַ")) {   // 예루샬라임: ַ + ִ
      segs.push({ c, v: "a", unit: i }, { c: "y", v: "i", unit: i });
      continue;
    }
    if (last && vs[0] === "ַ" && (x.c === "ח" || x.c === "ע" || (x.c === "ה" && x.dagesh))) {   // 숨은 파타흐 (루아흐)
      segs.push({ c: "", v: "a", unit: i }, { c, v: "", unit: i });
      continue;
    }
    let v = vs.length ? HEB_VOWEL[vs[0]] : "";
    if (!vs.length && sheva) {
      const vocal = !last && (i === 0 || pu?.silent || (x.dagesh && pseg?.v && pseg.v !== "ə") || next?.c === x.c);
      v = vocal ? "ə" : "";
    }
    if (x.c === "ע" && !v) continue;
    x.silent = sheva && !v;
    segs.push({ c, v, unit: i });
  }
  return segs;
}
function hebHangul(word, strong) {
  const plain = hebClean(word).replace(HEB_ACCENT_RE, "");
  if (strong === 3069) return "엘로힘";                               // יֱהֹוִה: '엘로힘'으로 읽음
  const m = plain.match(/^(.*?)י[ְ-ׇ]*ה[ְ-ׇ]*ו[ְ-ׇ]*ה[ְ-ׇ]*$/);
  if (m) {                                                             // 하나님의 이름: 전통적으로 '아도나이'라 읽음
    const pre = m[1] ? hebHangul(m[1]) : "";
    return pre ? pre + (/[아-앟라-랗바-밯카-캏]$/.test(pre) ? "도나이" : "아도나이") : "아도나이";
  }
  return plain.split(/[\s־]+/).filter(Boolean).map((w) => {
    const segs = hebSegs(w), out = [];
    segs.forEach((s, idx) => {
      const prev = out[out.length - 1];
      const open = prev && typeof prev === "object" && prev.T === 0;
      if (s.v) {
        if (s.c === "l" && open) prev.T = 8;                           // 샬롬, 엘로힘: ㄹ 겹치기
        const vt = s.c === "y" ? H_VY : s.c === "sh" ? H_VSH : H_V;
        out.push({ L: H_L[s.c] ?? 11, V: vt[s.v], T: 0 });
      } else if (s.c) {
        const t = H_T_ANY[s.c] ?? (idx === segs.length - 1 ? H_T_END[s.c] : undefined);
        if (open && t != null) prev.T = t;
        else out.push(H_LONE[s.c] || "");
      }
    });
    return out.map((x) => (typeof x === "string" ? x : String.fromCharCode(0xac00 + (x.L * 21 + x.V) * 28 + x.T))).join("");
  }).join(" ");
}

// ---------- 문법 코드 (OSHB morphology) → 한국어 ----------
const HM = {
  stemH: { q: "칼", N: "니팔", p: "피엘", P: "푸알", h: "히필", H: "호팔", t: "히트파엘", o: "폴렐", O: "폴랄", r: "히트폴렐",
    m: "포엘", M: "포알", k: "팔렐", K: "풀랄", Q: "칼 수동", l: "필펠", L: "폴팔", f: "히트팔펠", D: "니트파엘", j: "페알랄",
    i: "필렐", u: "호트파알", c: "티프엘", v: "히쉬타펠", w: "니트팔랄", y: "니트포엘", z: "히트포엘" },
  stemA: { q: "페알", Q: "페일", u: "히트페엘", p: "파엘", P: "이트파알", M: "히트파알", a: "아펠", h: "하펠", s: "사펠",
    e: "샤펠", H: "호팔", i: "이트페엘", t: "히쉬타펠", v: "이쉬타펠", w: "히타펠", o: "폴렐", z: "이트포엘", r: "히트폴렐",
    f: "히트팔펠", b: "헤팔", c: "티펠", m: "포엘", l: "팔펠", L: "이트팔펠", O: "이트폴렐", G: "이타팔" },
  vtype: { p: "완료", q: "연속 완료", i: "미완료", w: "연속 미완료", h: "권유형", j: "지시형", v: "명령형",
    r: "능동 분사", s: "수동 분사", a: "부정사 절대형", c: "부정사 연계형" },
  person: { 1: "1인칭", 2: "2인칭", 3: "3인칭" },
  gender: { m: "남성", f: "여성", b: "남녀", c: "공성" },
  number: { s: "단수", p: "복수", d: "쌍수" },
  state: { a: "절대형", c: "연계형", d: "한정형" },
  adj: { a: "형용사", c: "수사(기수)", g: "민족 형용사", o: "서수" },
  noun: { c: "명사", g: "민족 이름", p: "고유명사", x: "명사" },
  pnoun: { m: "사람 이름", f: "여자 이름", l: "지명", t: "칭호" },
  pron: { d: "지시 대명사", f: "부정 대명사", i: "의문 대명사", p: "인칭 대명사", r: "관계 대명사" },
  suf: { d: "방향 어미(~으로)", h: "첨가 ה", n: "첨가 נ", p: "대명사 어미" },
  prt: { a: "긍정 불변화사", d: "정관사", e: "권유 불변화사", i: "의문 불변화사", j: "감탄사", m: "지시 불변화사",
    n: "부정어", o: "목적어 표시", r: "관계사" },
};
const HM_SHORT = { m: "남", f: "여", b: "공", c: "공", s: "단", p: "복", d: "쌍" };
function hebMorphSeg(seg, lang = "H") {
  const p = seg[0], r = seg.slice(1);
  const pgn = (s) => [HM.person[s[0]], HM.gender[s[1]], HM.number[s[2]]];
  const pgnS = (s) => (s[0] && HM.person[s[0]] ? s[0] : "") + (HM_SHORT[s[1]] || "") + (HM_SHORT[s[2]] || "");
  let long = [], short = [];
  if (p === "V") {
    const stem = (lang === "A" ? HM.stemA : HM.stemH)[r[0]], t = HM.vtype[r[1]], rest = r.slice(2);
    long = ["동사", stem, t];
    short = [stem, t];
    if ("rs".includes(r[1]) && r[1]) { long.push(HM.gender[rest[0]], HM.number[rest[1]], HM.state[rest[2]]); short.push((HM_SHORT[rest[0]] || "") + (HM_SHORT[rest[1]] || "")); }
    else if (r[1] && !"ac".includes(r[1])) { long.push(...pgn(rest)); short.push(pgnS(rest)); }
  } else if (p === "N") {
    if (r[0] === "p") { long = [HM.pnoun[r[1]] || "고유명사"]; short = long; }
    else {
      long = [HM.noun[r[0]] || "명사", HM.gender[r[1]], HM.number[r[2]], HM.state[r[3]]];
      short = [HM.noun[r[0]] || "명사", (HM_SHORT[r[1]] || "") + (HM_SHORT[r[2]] || ""), r[3] === "c" ? "연계" : ""];
    }
  } else if (p === "A") {
    long = [HM.adj[r[0]] || "형용사", HM.gender[r[1]], HM.number[r[2]], HM.state[r[3]]];
    short = [HM.adj[r[0]] || "형용사", (HM_SHORT[r[1]] || "") + (HM_SHORT[r[2]] || "")];
  } else if (p === "P") { long = [HM.pron[r[0]] || "대명사", ...pgn(r.slice(1))]; short = [HM.pron[r[0]] || "대명사", pgnS(r.slice(1))]; }
  else if (p === "S") { long = [HM.suf[r[0]] || "어미", ...(r[0] === "p" ? pgn(r.slice(1)) : [])]; short = r[0] === "p" ? ["어미", pgnS(r.slice(1))] : [HM.suf[r[0]]]; }
  else if (p === "T") { long = [HM.prt[r[0]] || "불변화사"]; short = long; }
  else if (p === "R") { long = ["전치사", r[0] === "d" ? "+ 관사" : ""]; short = long; }
  else if (p === "C") { long = short = ["접속사"]; }
  else if (p === "D") { long = short = ["부사"]; }
  return { long: long.filter(Boolean).join(" "), short: short.filter(Boolean).join(" ") };
}
// 붙어 있는 짧은 낱말(접두어)
const HEB_PREFIX = { b: "~안에, ~으로", l: "~에게, ~을 위해", k: "~처럼", m: "~로부터, ~보다", c: "그리고", d: "그 (관사)",
  i: "~냐? (의문)", s: "~하는 (관계사)" };
const HEB_PREFIX_NAME = { b: "전치사 בְּ", l: "전치사 לְ", k: "전치사 כְּ", m: "전치사 מִן", c: "접속사 וְ", d: "정관사 הַ",
  i: "의문사 הֲ", s: "관계사 שֶׁ" };
const HEB_SUFFIX = { "1cs": "나의/나를", "1cp": "우리의/우리를", "2ms": "너의/너를", "2fs": "너(여)의", "2mp": "너희의/너희를",
  "2fp": "너희(여)의", "3ms": "그의/그를", "3fs": "그녀의/그녀를", "3mp": "그들의/그들을", "3fp": "그녀들의", "3cp": "그들의" };
function hebSuffixGloss(mp) {
  if (mp[1] === "p") return HEB_SUFFIX[mp.slice(2, 5)] || "대명사 어미";
  if (mp[1] === "d") return "~으로 (방향)";
  return "(덧붙인 어미)";
}
// 영어 뜻을 짧게
const hebShortEn = (d) => (d || "").replace(/^(properly|probably|perhaps|literally|generally)[,;]?\s*/i, "").split(/[;(]/)[0].trim().slice(0, 48);
const hebMeaning = (e) => e?.ko || hebShortEn(e?.def) || "";
// 낱말 하나 → 조각들(접두어·본체·어미). w = [본문, 뒤표시, 스트롱, 원형, 문법코드]
function hebParts(w) {
  const [text, , strong, lemma, morph] = w;
  const lang = (morph || "H")[0];
  const tparts = (text || "").split("/");
  const lparts = (lemma || "").split("/");
  const mparts = (morph || "").slice(1).split("/");
  let li = 0;
  return tparts.map((t, i) => {
    const mp = mparts[i] || "";
    const mm = mp ? hebMorphSeg(mp, lang) : { long: "", short: "" };
    if (mp[0] === "S") return { t, kind: "suffix", ...mm, gloss: hebSuffixGloss(mp) };
    const lp = (lparts[li++] || "").trim();
    if (/^[a-z]$/.test(lp)) return { t, kind: "prefix", ...mm, gloss: HEB_PREFIX[lp] || "", name: HEB_PREFIX_NAME[lp] || "" };
    const s = parseInt(lp, 10) || strong || null;
    const e = s ? hebLex.get(s) : null;
    return { t, kind: "main", ...mm, strong: s, entry: e, gloss: hebMeaning(e) };
  });
}
// 신약(델리치 히브리어 번역) 낱말은 모음 없는 본문 → w[5] 구약에서 추정한 모음 붙인 꼴, w[6] 추정 방법
// (0 못 찾음, 1 구약에 같은 철자, 2 접두어를 떼고 찾음, 3 사전형으로 추정). 읽기·조각 나누기에는 모음 붙인 꼴을 씀
const hebIsNT = (w) => w.length > 5;
const hebVoc = (w) => (hebIsNT(w) && w[5] ? [w[5], ...w.slice(1)] : w);
const hebRead = (w) => (hebIsNT(w) && !w[5] ? "" : hebHangul(hebVoc(w)[0], w[2]));
const HEB_NT_HOW = ["구약에서 찾지 못한 낱말", "구약에 같은 철자로 나오는 꼴", "접두어를 떼고 구약에서 찾음", "사전형으로 추정",
  "동사 어근으로 추정"];
const hebGlossLine = (parts) => parts.map((p) => p.gloss).filter(Boolean).join(" + ");
const hebMainStrong = (parts) => parts.find((p) => p.kind === "main")?.strong || null;

// Strong's 품사 → 한국어
const HEB_POS = { "n-m": "남성 명사", "n-f": "여성 명사", n: "명사", v: "동사", a: "형용사", adv: "부사", prep: "전치사", conj: "접속사",
  p: "대명사", d: "지시사", r: "관계사", i: "의문사", prt: "불변화사", inj: "감탄사", np: "부정어", dp: "지시어",
  "n-pr-m": "사람 이름", "n-pr-f": "여자 이름", "n-pr-loc": "지명", "n-pr": "고유명사", "a-m": "형용사", "a-f": "형용사" };
const hebPos = (pos) => [...new Set((pos || "").split(/\s+/).map((x) => HEB_POS[x] || "").filter(Boolean))].join(" · ");

// ---------- 소리 (기기에 히브리어 음성이 있을 때) ----------
const hebVoice = () => (TTS_OK ? pickVoice("he-IL") : null);
function hebSpeak(text, rate = 0.8) {
  const v = hebVoice();
  if (!v) return toast("이 기기에는 히브리어 음성이 없어요 (Edge 브라우저나 기기 설정에서 히브리어 음성을 추가할 수 있어요)");
  ttsStop();
  const u = new SpeechSynthesisUtterance(hebClean(text).replace(HEB_ACCENT_RE, "").replace(/[׃׀־]/g, " "));
  u.lang = "he-IL"; u.voice = v; u.rate = rate;
  speechSynthesis.speak(u);
}

// ---------- 내 히브리어 단어장 ----------
const hebWords = () => store.get("hebWords", []);
function hebSave(strong, ref) {
  const e = hebLex.get(strong);
  if (!e) return;
  const list = hebWords();
  if (list.some((x) => x.s === strong)) return toast(`‘${e.lemma}’ 는 이미 단어장에 있습니다`);
  list.unshift({ s: strong, lemma: e.lemma, ko: e.ko || "", def: hebShortEn(e.def), ref: ref || "", note: "", at: Date.now() });
  store.set("hebWords", list);
  toast(`‘${e.lemma}’ 히브리어 단어장에 저장했습니다`);
}

// ---------- 낱말 HTML (읽기 화면·구절 공부에서 씀) ----------
const hebWordAttr = (w) => esc(JSON.stringify(w));
function hebVerseHtml(words) {
  return words.map((w) => {
    const sep = w[1] === "־" ? "־" : w[1] === "׃" ? "׃" : w[1] === "׀" ? " ׀ " : " ";
    return `<span class="hw" data-w="${hebWordAttr(w)}">${esc(hebShow(w[0]))}</span>${sep === " " ? " " : esc(sep) + (sep === "׃" ? " " : "")}`;
  }).join("");
}

// ---------- 낱말 팝업 ----------
function openHebPop(el, ref) {
  closeWordPop();
  let w;
  try { w = JSON.parse(el.dataset.w); } catch { return; }
  const parts = hebParts(hebVoc(w));
  const main = parts.find((p) => p.kind === "main" && p.entry);
  const e = main?.entry;
  const nt = hebIsNT(w), reading = hebRead(w);
  const pop = document.createElement("div");
  pop.className = "word-pop heb-pop";
  pop.innerHTML = `
    <div class="wp-head"><b class="heb">${esc(hebShow(w[0]))}</b>
      <button class="wp-say" title="소리 듣기">🔊</button>
      <button class="wp-close" aria-label="닫기">✕</button></div>
    ${nt && w[5] ? `<div class="hp-read">모음 붙이면 <b class="heb">${esc(hebShow(w[5]))}</b> <small>(추정)</small></div>` : ""}
    <div class="hp-read">읽기 <b>${esc(reading || "—")}</b> <small>${reading ? (nt ? "(추정·근사)" : "(근사)") : "(모음 정보 없음)"}</small></div>
    ${nt ? `<div class="hp-nt">신약 히브리어 번역(델리치) · ${esc(HEB_NT_HOW[w[6]] || "")} — 뜻·문법은 추정이에요</div>` : ""}
    <div class="hp-parts">${parts.map((p) => `<div class="hp-part ${p.kind}">
        <span class="heb">${esc(hebShow(p.t))}</span>
        <span class="hp-g">${esc(p.kind === "main" ? (p.gloss || "—") : p.gloss)}</span>
        <small>${esc(p.kind === "prefix" ? p.name : p.long)}</small></div>`).join("")}</div>
    ${e ? `<div class="wp-gloss">
        <div><span class="tag">사전형</span> <span class="heb hp-lemma">${esc(e.lemma)}</span> <i>${esc(e.xlit || "")}</i>
          · ${esc(hebPos(e.pos) || "")} · ${e.lang === "nt" ? "신약 낱말" : `구약 ${e.count.toLocaleString()}번`}</div>
        ${e.ko ? `<div class="ko"><b>${esc(e.ko)}</b></div>` : ""}
        <div class="ex">${esc((e.def || "").slice(0, 160))}</div></div>` : ""}
    <div class="wp-actions">
      ${e ? `<button class="wp-save">＋ 단어장</button>${e.lang === "nt" ? "" : `<a class="wp-dict" href="#/hebrew?tab=word&s=${main.strong}">자세히 →</a>`}` : ""}
    </div>`;
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  const x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8);
  let y = r.bottom + 8;
  if (y + ph > innerHeight - 8) y = r.top - ph - 8;
  Object.assign(pop.style, { left: x + "px", top: Math.max(8, y) + "px" });
  pop.querySelector(".wp-say").onclick = () => hebSpeak(w[0], 0.75);
  pop.querySelector(".wp-close").onclick = closeWordPop;
  pop.querySelector(".wp-save")?.addEventListener("click", () => { hebSave(main.strong, ref); closeWordPop(); });
  pop.querySelector(".wp-dict")?.addEventListener("click", closeWordPop);
  wordPop = pop;
}
document.addEventListener("pointerdown", (e) => {
  if (wordPop && !wordPop.contains(e.target) && !e.target.closest?.(".hw")) closeWordPop();
}, true);

// ---------- 추천 구절 ----------
const HEB_REFS = [
  ["1:1:1", "태초에 하나님이"], ["1:1:3", "빛이 있으라"], ["1:1:27", "하나님의 형상"], ["1:12:2", "아브람을 부르심"],
  ["2:3:14", "스스로 있는 자"], ["2:20:3", "다른 신을 두지 말라"], ["4:6:24", "제사장의 축복 ①"], ["4:6:25", "제사장의 축복 ②"],
  ["4:6:26", "제사장의 축복 ③"], ["5:6:4", "쉐마 — 들으라 이스라엘아"], ["5:6:5", "마음을 다하여"], ["6:1:9", "강하고 담대하라"],
  ["8:1:16", "룻의 고백"], ["19:1:1", "복 있는 사람"], ["19:23:1", "여호와는 나의 목자"], ["19:119:105", "내 발에 등이요"],
  ["19:150:6", "호흡이 있는 자마다"], ["20:1:7", "여호와를 경외함"], ["20:3:5", "마음을 다하여 신뢰하라"], ["21:1:2", "헛되고 헛되다"],
  ["23:40:31", "독수리 날개 치듯"], ["23:53:5", "그가 찔림은"], ["24:29:11", "평안이요 재앙이 아니니라"], ["25:3:22", "여호와의 인자"],
  ["33:6:8", "공의와 인자와 겸손"], ["35:2:4", "의인은 믿음으로"],
  // 신약 — 델리치 히브리어 번역 (모음·뜻은 구약에서 추정)
  ["40:6:9", "주기도문 — 하늘에 계신 우리 아버지"], ["40:5:3", "심령이 가난한 자"], ["43:1:1", "태초에 말씀이"],
  ["43:3:16", "하나님이 세상을 이처럼"], ["43:14:6", "길이요 진리요 생명"], ["45:8:28", "모든 것이 합력하여"],
  ["46:13:4", "사랑은 오래 참고"], ["50:4:13", "능력 주시는 자 안에서"],
];

// ---------- 히브리어 공부 화면 ----------
let hebVocabCache = null;
async function hebVocab() {
  if (!hebVocabCache) {
    const r = await api("/api/hebvocab?limit=800&names=1");
    hebVocabCache = r.words || [];
    hebVocabCache.forEach((x) => hebLex.set(x.strong, { ...(hebLex.get(x.strong) || {}), ...x }));
  }
  return hebVocabCache;
}
const hebBox = () => store.get("hebBox", {});                  // 퀴즈: 스트롱 번호 → 상자(0~5)
const HEB_TABS = [["alef", "알파벳"], ["verse", "구절 읽기"], ["vocab", "기본 단어"], ["quiz", "단어 퀴즈"], ["grammar", "문법 도우미"], ["words", "내 단어장"]];
const hebRefLabel = (b, c, v) => `${bookBy(b)?.name || ""} ${c}:${v}`;

async function viewHebrew(params) {
  currentBook = 0;
  renderMenu();
  document.querySelectorAll('.nav-btn[href="#/hebrew"]').forEach((n) => n.classList.add("current"));
  const tab = params.get("tab") || "verse";
  const link = (o) => `#/hebrew?${new URLSearchParams({ tab, ...o })}`;
  const box = hebBox();
  const learned = Object.values(box).filter((n) => n >= 3).length;
  main.innerHTML = `<div class="wrap study heb-study">
    <div class="study-head">
      <div class="eyebrow">Biblical Hebrew · Westminster Leningrad Codex${META?.hebrew_nt ? " · Delitzsch NT" : ""}</div>
      <h1>성경으로 히브리어 공부</h1>
      <p>구약 원문${META?.hebrew_nt ? "과 신약 히브리어 번역" : ""}을 낱말마다 뜻·읽기·문법과 함께 · 퀴즈로 익힌 낱말 ${learned}개 · 내 단어 ${hebWords().length}개</p>
    </div>
    <nav class="study-tabs">${HEB_TABS.map(([k, label]) => `<a class="chip ${k === tab || (tab === "word" && k === "vocab") ? "active" : ""}" href="#/hebrew?tab=${k}">${label}${k === "words" && hebWords().length ? " " + hebWords().length : ""}</a>`).join("")}</nav>
    <section class="study-card" id="studyBody"><div class="loading">불러오는 중…</div></section>
  </div>
  ${footer()}`;
  const body = $("#studyBody");
  const render = { alef: hebTabAlef, verse: hebTabVerse, vocab: hebTabVocab, quiz: hebTabQuiz, grammar: hebTabGrammar, words: hebTabWords, word: hebTabWord }[tab] || hebTabVerse;
  try { await render(body, params, link); }
  catch (err) { body.innerHTML = `<div class="empty-box">불러오지 못했어요. 인터넷 연결을 확인해 주세요.<br><small>${esc(err.message || err)}</small></div>`; }
  body.addEventListener("click", (e) => {
    const hw = e.target.closest(".hw");
    if (!hw) return;
    if (hw.matches(".ilin.hide-gloss .card:not(.open)")) { hw.classList.add("open"); return; }   // 뜻 가리기: 먼저 뜻만 펼침
    openHebPop(hw, hw.closest("[data-ref]")?.dataset.ref || "");
  });
  main.scrollTop = 0;
}

// 설정 줄 (강세 부호 · 한글 읽기)
function hebToggles(extra = "") {
  return `<div class="heb-toggles">
    <label><input type="checkbox" id="hAcc" ${hebSet.accents ? "checked" : ""}> 강세 부호(칸틸레이션) 보이기</label>
    <label><input type="checkbox" id="hRead" ${hebSet.reading ? "checked" : ""}> 한글 읽기</label>${extra}</div>`;
}
function bindHebToggles(rerender) {
  $("#hAcc")?.addEventListener("change", (e) => { hebSet.accents = e.target.checked; store.set("hebAccents", hebSet.accents); rerender(); });
  $("#hRead")?.addEventListener("change", (e) => { hebSet.reading = e.target.checked; store.set("hebReading", hebSet.reading); rerender(); });
}

// ① 알파벳
async function hebTabAlef(body) {
  body.innerHTML = `
    <h2>히브리어 알파벳 <small>22글자 · 오른쪽에서 왼쪽으로</small></h2>
    <p class="muted">히브리어는 자음 22개로 씁니다. 모음은 글자 아래·위에 찍는 점과 선(니쿠드)으로 나타냅니다.
      글자 다섯 개(כ מ נ פ צ)는 낱말 끝에서 모양이 바뀝니다. 글자를 누르면 설명이 나옵니다.</p>
    <div class="alef-grid">${HEB_LETTERS.map(([l, fin, ko, en, snd, lat, val]) => `
      <button class="alef" data-l="${l}"><span class="heb big">${l}${fin ? `<i>${fin}</i>` : ""}</span>
        <b>${ko}</b><small>${snd} · ${val}</small></button>`).join("")}</div>
    <div class="alef-info" id="alefInfo"><span class="muted">글자를 눌러 보세요.</span></div>
    <h2 class="mt">모음 부호 <small>ב(베트)에 찍어 본 예</small></h2>
    <table class="word-table vowel-table"><thead><tr><th>모양</th><th>이름</th><th>소리</th><th>설명</th></tr></thead><tbody>
      ${HEB_VOWELS.map(([s, n, k, lat, note]) => `<tr><td class="heb vt">${s}</td><td>${n}</td><td><b>${k}</b> <span class="muted">${lat}</span></td><td class="muted">${note}</td></tr>`).join("")}
    </tbody></table>
    <h2 class="mt">글자·모음 퀴즈</h2>
    <div class="heb-quiz" id="alefQuiz"></div>`;
  body.querySelectorAll(".alef").forEach((btn) => (btn.onclick = () => {
    const L = HEB_LETTERS.find((x) => x[0] === btn.dataset.l);
    $("#alefInfo").innerHTML = `<div class="ai-row"><span class="heb huge">${L[0]}</span>${L[1] ? `<span class="heb huge fin">${L[1]}</span>` : ""}
      <div><b>${L[2]}</b> <span class="muted">${L[3]}</span> · <span class="heb">${L[7]}</span><br>
      소리: <b>${L[4]}</b> (${L[5]}) · 숫자 값 ${L[6]}${L[1] ? ` · 끝 글자 <span class="heb">${L[1]}</span>` : ""}<br>
      <span class="muted">${HEB_LETTER_NOTES[L[0]] || ""}</span></div></div>`;
    body.querySelectorAll(".alef").forEach((b) => b.classList.toggle("on", b === btn));
  }));
  // 퀴즈: 글자 이름 맞히기 / 음절 읽기 맞히기
  let score = 0, tries = 0;
  const syll = () => {
    const cons = ["בּ", "ג", "ד", "ה", "ז", "ט", "כּ", "ל", "מ", "נ", "ס", "פּ", "ק", "ר", "שׁ", "שׂ", "ת"];
    const vs = [["ַ", "a"], ["ָ", "a"], ["ֶ", "e"], ["ֵ", "e"], ["ִ", "i"], ["ֹ", "o"], ["ֻ", "u"]];
    const c = cons[Math.floor(Math.random() * cons.length)], v = vs[Math.floor(Math.random() * vs.length)];
    return c + v[0];
  };
  const ask = () => {
    const kind = Math.random() < 0.5 ? "letter" : "syll";
    let q, answer, pool;
    if (kind === "letter") {
      const L = HEB_LETTERS[Math.floor(Math.random() * HEB_LETTERS.length)];
      q = L[1] && Math.random() < 0.3 ? L[1] : L[0];
      answer = L[2];
      pool = HEB_LETTERS.map((x) => x[2]);
    } else {
      q = syll();
      answer = hebHangul(q);
      pool = Array.from({ length: 12 }, () => hebHangul(syll()));
    }
    const choices = [answer];
    for (const p of pool.sort(() => Math.random() - 0.5)) if (choices.length < 4 && !choices.includes(p)) choices.push(p);
    choices.sort(() => Math.random() - 0.5);
    $("#alefQuiz").innerHTML = `<div class="hq-q"><span class="heb huge">${q}</span>
        <small>${kind === "letter" ? "이 글자의 이름은?" : "이 음절은 어떻게 읽을까요?"}</small></div>
      <div class="hq-choices">${choices.map((c) => `<button class="btn" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div class="hq-score">${tries ? `${score} / ${tries} 정답` : ""}</div>`;
    $("#alefQuiz").querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => {
      tries++;
      const ok = b.dataset.c === answer;
      if (ok) score++;
      $("#alefQuiz").querySelectorAll("[data-c]").forEach((x) => { x.disabled = true; x.classList.toggle("ok", x.dataset.c === answer); });
      if (!ok) b.classList.add("miss");
      setTimeout(ask, ok ? 700 : 1600);
    }));
  };
  ask();
}

// ② 구절 읽기 — 낱말마다 읽기·뜻·문법
async function hebTabVerse(body, params, link) {
  const refParam = params.get("ref") || HEB_REFS[0][0];
  const [b, c, v] = refParam.split(":").map(Number);
  const data = await api(`/api/hebrew?refs=${b}:${c}:${v}`);
  hebKeepLex(data.lex);
  const verse = data.verses?.[0];
  const idx = HEB_REFS.findIndex((x) => x[0] === refParam);
  const prev = idx > 0 ? HEB_REFS[idx - 1][0] : null;
  const next = HEB_REFS[(idx + 1) % HEB_REFS.length][0];
  const draw = () => {
    body.innerHTML = `
      <div class="verse-picker">
        <select id="hRefSel" aria-label="공부할 구절">
          ${HEB_REFS.map(([r, t]) => { const [bb, cc, vv] = r.split(":"); return `<option value="${r}" ${r === refParam ? "selected" : ""}>${esc(hebRefLabel(+bb, cc, vv))} · ${esc(t)}</option>`; }).join("")}
          ${idx < 0 ? `<option value="${refParam}" selected>${esc(hebRefLabel(b, c, v))}</option>` : ""}
        </select>
        ${prev ? `<a class="pill" href="${link({ ref: prev })}">← 이전</a>` : ""}
        <a class="pill" href="${link({ ref: next })}">다음 →</a>
        <form class="ref-go" id="hRefGo"><input placeholder="다른 구절: 시 23:1" aria-label="구절 찾기"><button class="pill">열기</button></form>
      </div>
      ${verse ? `
      <div class="ref-line">${esc(hebRefLabel(b, c, v))}${verse.wlc ? ` <span class="best">히브리어 성경에서는 ${verse.wlc}절</span>` : ""}</div>
      ${verse.nt ? `<p class="nt-note">신약은 그리스어로 쓰였어요. 이 본문은 <b>델리치(Franz Delitzsch)의 히브리어 번역</b>이고 원래 모음 부호가 없어요.
        카드의 모음·읽기·뜻·문법은 구약에서 철자가 같은 낱말로 <b>추정</b>한 것이라 틀릴 수 있어요.</p>` : ""}
      <p class="heb heb-verse" data-ref="${esc(hebRefLabel(b, c, v))}">${hebVerseHtml(verse.words)}</p>
      ${hebSet.reading ? `<p class="heb-reading" dir="rtl">${verse.words.map((w) => `<span>${esc(hebRead(w) || "·")}</span>`).join(" ")}</p>` : ""}
      <div class="controls">
        <button class="btn primary" id="hSay">🔊 듣기</button>
        <button class="btn" id="hHide">${hebSet.hideGloss ? "뜻 보이기" : "🙈 뜻 가리고 풀기"}</button>
      </div>
      ${hebToggles()}
      <div class="rtl-hint">읽는 순서 ← 오른쪽에서 왼쪽으로 · 낱말 카드를 누르면 자세히</div>
      <div class="ilin ${hebSet.hideGloss ? "hide-gloss" : ""}" data-ref="${esc(hebRefLabel(b, c, v))}">
        ${verse.words.map((w) => {
          const parts = hebParts(hebVoc(w));
          return `<div class="card hw ${hebIsNT(w) && !w[5] ? "unknown" : ""}" data-w="${hebWordAttr(w)}">
            <div class="h heb">${esc(hebShow(hebVoc(w)[0]))}</div>
            ${hebSet.reading ? `<div class="r">${esc(hebRead(w) || "—")}</div>` : ""}
            <div class="g">${esc(hebGlossLine(parts) || "—")}</div>
            <div class="m">${esc(parts.map((p) => p.short).filter(Boolean).join(" + "))}</div></div>`;
        }).join("")}
      </div>
      <p class="ko-small mt">${esc(verse.text)}</p>
      ${verse.en ? `<p class="en-small">${esc(verse.en)} <span class="muted">(KJV)</span></p>` : ""}
      <a class="read-link" href="#/read/${b}/${c}/${v}?lang=he">📖 읽기 화면에서 앞뒤 문맥을 히브리어로 읽기</a>`
      : `<div class="empty-box">이 구절은 히브리어 본문이 없습니다.${b > 39 && !META?.hebrew_nt ? " (히브리어 원문은 구약에만 있어요)" : ""}</div>`}`;
    $("#hRefSel").onchange = (e) => (location.hash = link({ ref: e.target.value }));
    $("#hRefGo").onsubmit = (e) => {
      e.preventDefault();
      const r = parseRef(e.target.querySelector("input").value);
      if (!r || (r.b > 39 && !META?.hebrew_nt)) return toast("구약 구절을 적어 주세요 (예: 시 23:1, 창 1:1)");
      location.hash = link({ ref: `${r.b}:${r.c}:${r.v || 1}` });
    };
    if (!verse) return;
    $("#hSay").onclick = () => hebSpeak(verse.words.map((w) => w[0] + (w[1] === "־" ? " " : w[1])).join(""), 0.75);
    $("#hHide").onclick = () => { hebSet.hideGloss = !hebSet.hideGloss; draw(); };
    bindHebToggles(draw);
  };
  draw();
}

// ③ 기본 단어 (빈도순)
async function hebTabVocab(body, params, link) {
  const all = await hebVocab();
  const names = params.get("names") === "1";
  const pos = params.get("pos") || "";
  const q = (params.get("q") || "").trim();
  const isName = (x) => x.lang === "x-pn" || /n-pr/.test(x.pos || "");
  const posOk = (x) => !pos || (pos === "v" ? /\bv\b/.test(x.pos) : pos === "n" ? /\bn(-[mf])?\b/.test(x.pos) && !isName(x)
    : pos === "a" ? /\ba\b/.test(x.pos) : pos === "pn" ? isName(x) : !/\b(v|a|n|n-m|n-f)\b/.test(x.pos) && !isName(x));
  let rank = 0;
  const list = all.filter((x) => names || pos === "pn" || !isName(x)).map((x) => ({ ...x, rank: ++rank }))
    .filter(posOk)
    .filter((x) => !q || (x.ko || "").includes(q) || hebBare(x.lemma).includes(hebBare(q)) || String(x.strong) === q || (x.def || "").toLowerCase().includes(q.toLowerCase()));
  const r = await api(`/api/hebvocab?limit=100&names=${names ? 1 : 0}`);
  const cover100 = r.words?.[r.words.length - 1]?.cover;
  const chip = (o, label, on) => `<a class="chip ${on ? "active" : ""}" href="${link({ ...(names && { names: "1" }), ...(pos && { pos }), ...(q && { q }), ...o })}">${label}</a>`;
  body.innerHTML = `
    <h2>기본 단어 <small>구약에 자주 나오는 순서</small></h2>
    <p class="muted">가장 많이 나오는 낱말 100개만 알아도 구약 본문 낱말의 약 <b>${cover100 ?? "–"}%</b>를 알아볼 수 있어요.
      (접두어 וְ·הַ·בְּ·לְ 는 따로 셈) 낱말을 누르면 뜻·꼴·나오는 구절을 볼 수 있습니다.</p>
    <div class="chips">
      ${chip({ pos: "" }, "전체", !pos)}${chip({ pos: "v" }, "동사", pos === "v")}${chip({ pos: "n" }, "명사", pos === "n")}
      ${chip({ pos: "a" }, "형용사", pos === "a")}${chip({ pos: "etc" }, "전치사·접속사 등", pos === "etc")}${chip({ pos: "pn" }, "사람·땅 이름", pos === "pn")}
      ${pos !== "pn" ? chip({ names: names ? "" : "1" }, names ? "✓ 이름 포함" : "이름 포함", names) : ""}
    </div>
    <form id="vocabFind" class="ref-go wide"><input class="gloss-filter" name="q" value="${esc(q)}" placeholder="찾기: 사랑, אהב, love, 157" autocomplete="off"><button class="pill">찾기</button></form>
    ${hebToggles()}
    <table class="word-table heb-vocab"><thead><tr><th>#</th><th>낱말</th><th>뜻</th><th>나온 횟수</th><th></th></tr></thead><tbody>
      ${list.slice(0, 400).map((x) => `<tr>
        <td class="muted">${x.rank}</td>
        <td><a href="${link({ tab: "word", s: x.strong })}" class="heb hv-lemma">${esc(hebShow(x.lemma))}</a>
          ${hebSet.reading ? `<div class="sub">${esc(hebHangul(x.lemma, x.strong))} · ${esc(x.xlit || "")}</div>` : ""}</td>
        <td>${x.ko ? `<b class="hv-ko">${esc(x.ko)}</b>` : ""}<div class="sub">${esc(hebPos(x.pos))}${x.ko ? "" : " · " + esc(hebShortEn(x.def))}</div></td>
        <td class="num">${x.count.toLocaleString()}<div class="sub">누적 ${x.cover}%</div></td>
        <td class="acts"><button class="icon-btn" data-save="${x.strong}" title="단어장에 저장">＋</button></td></tr>`).join("")
      || `<tr><td colspan="5" class="muted">찾는 낱말이 없습니다.</td></tr>`}
    </tbody></table>`;
  $("#vocabFind").onsubmit = (e) => { e.preventDefault(); location.hash = link({ ...(names && { names: "1" }), ...(pos && { pos }), q: e.target.q.value.trim() }); };
  bindHebToggles(() => hebTabVocab(body, params, link));
  body.querySelectorAll("[data-save]").forEach((b) => (b.onclick = () => hebSave(+b.dataset.save)));
}

// 낱말 하나 자세히
async function hebTabWord(body, params, link) {
  const s = +params.get("s");
  const page = +(params.get("page") || 1);
  const d = await api(`/api/hebword?s=${s}&page=${page}`);
  if (d.error) { body.innerHTML = `<div class="empty-box">${esc(d.error)}</div>`; return; }
  const e = d.entry;
  hebLex.set(e.strong, { ...(hebLex.get(e.strong) || {}), ...e });
  const pages = Math.ceil(d.verses / d.size);
  body.innerHTML = `
    <a class="read-link back" href="#/hebrew?tab=vocab">← 기본 단어</a>
    <div class="hw-head"><span class="heb huge">${esc(e.lemma)}</span>
      <div><b class="hw-ko">${esc(e.ko || hebShortEn(e.def))}</b><br>
        <span class="muted">읽기 ${esc(hebHangul(e.lemma, e.strong))} · ${esc(e.xlit || "")} · ${esc(hebPos(e.pos))}${e.lang === "arc" ? " · 아람어" : ""} · 스트롱 H${e.strong}</span></div></div>
    <div class="controls"><button class="btn" id="hwSay">🔊 듣기</button><button class="btn primary" id="hwSave">＋ 단어장</button></div>
    <div class="hw-stats"><div><b>${e.count.toLocaleString()}</b><small>구약에 나온 횟수</small></div>
      <div><b>${d.verses.toLocaleString()}</b><small>나오는 절</small></div></div>
    <h3>사전 뜻 (Strong's)</h3>
    <p class="en-small">${esc(e.def || "—")}</p>
    ${e.usage ? `<p class="muted small">KJV 번역: ${esc(e.usage)}</p>` : ""}
    ${d.forms.length ? `<h3>자주 나오는 꼴</h3><div class="hw-forms">${d.forms.map((f) => {
      const parts = hebParts([f.text, " ", e.strong, null, f.morph]);
      return `<div class="hf"><span class="heb">${esc(hebShow(f.text))}</span><small>${esc(hebHangul(f.text, e.strong))} · ${esc(parts.map((p) => p.kind === "main" ? p.long : p.kind === "suffix" ? p.gloss : "").filter(Boolean).join(" + "))}</small><i>${f.n}</i></div>`;
    }).join("")}</div>` : ""}
    ${d.books.length ? `<h3>많이 나오는 책</h3><div class="chips">${d.books.map((x) => `<span class="chip">${esc(bookBy(x.book_order)?.name || "")}<small>${x.n}</small></span>`).join("")}</div>` : ""}
    <h3>나오는 구절 <small class="muted">${d.verses.toLocaleString()}절${pages > 1 ? ` · ${page} / ${pages}쪽` : ""}</small></h3>
    ${d.examples.map((x) => `<a class="result" href="#/hebrew?tab=verse&ref=${x.book_order}:${x.chapter}:${x.verse}">
      <div class="ref">${esc(hebRefLabel(x.book_order, x.chapter, x.verse))} <span class="heb">${esc(hebShow(x.form))}</span></div>
      <div class="txt">${esc(x.text)}</div></a>`).join("")}
    ${pages > 1 ? `<div class="more">${page > 1 ? `<a href="${link({ s, page: page - 1 })}">← 이전</a>` : ""}${page < pages ? `<a class="next" href="${link({ s, page: page + 1 })}">다음 →</a>` : ""}</div>` : ""}`;
  $("#hwSay").onclick = () => hebSpeak(e.lemma, 0.7);
  $("#hwSave").onclick = () => hebSave(e.strong);
}

// ④ 단어 퀴즈 (상자 0~5: 맞히면 다음 상자, 틀리면 처음 상자로)
async function hebTabQuiz(body, params, link) {
  const all = (await hebVocab()).filter((x) => x.ko && x.strong !== 853);   // 853: 목적어 표시(뜻 없음)
  const level = +(params.get("n") || 100);
  const dir = params.get("dir") || "he";               // he: 히브리어 → 뜻, ko: 뜻 → 히브리어
  const pool = all.slice(0, level);
  let right = 0, total = 0, last = null;
  const pick = () => {
    const box = hebBox();
    const weights = pool.map((x) => (x.strong === last ? 0 : 6 - Math.min(5, box[x.strong] || 0)) ** 2);
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
    return pool[0];
  };
  const ask = () => {
    const box = hebBox();
    const known = pool.filter((x) => (box[x.strong] || 0) >= 3).length;
    const q = pick();
    last = q.strong;
    const others = pool.filter((x) => x.strong !== q.strong && x.ko !== q.ko).sort(() => Math.random() - 0.5).slice(0, 3);
    const choices = [q, ...others].sort(() => Math.random() - 0.5);
    const show = (x) => dir === "he" ? `<span>${esc(x.ko)}</span>` : `<span class="heb">${esc(hebShow(x.lemma))}</span>`;
    body.innerHTML = `
      <h2>단어 퀴즈 <small>자주 나오는 낱말부터</small></h2>
      <div class="chips">
        ${[50, 100, 200, 400].map((n) => `<a class="chip ${n === level ? "active" : ""}" href="${link({ n, dir })}">상위 ${n}개</a>`).join("")}
        <span class="label" style="margin-left:8px">방향</span>
        <a class="chip ${dir === "he" ? "active" : ""}" href="${link({ n: level, dir: "he" })}">히브리어 → 뜻</a>
        <a class="chip ${dir === "ko" ? "active" : ""}" href="${link({ n: level, dir: "ko" })}">뜻 → 히브리어</a>
      </div>
      <div class="hq-progress"><span style="width:${(known / pool.length) * 100}%"></span></div>
      <p class="muted small">익힌 낱말 ${known} / ${pool.length} (세 번 이어 맞히면 ‘익힘’) ${total ? ` · 이번에 ${right} / ${total} 정답` : ""}</p>
      <div class="heb-quiz">
        <div class="hq-q">${dir === "he" ? `<span class="heb huge">${esc(hebShow(q.lemma))}</span>${hebSet.reading ? `<small>${esc(hebHangul(q.lemma, q.strong))}</small>` : ""}`
          : `<span class="hq-ko">${esc(q.ko)}</span><small>${esc(hebPos(q.pos))}</small>`}</div>
        <div class="hq-choices ${dir === "ko" ? "he" : ""}">${choices.map((x) => `<button class="btn" data-s="${x.strong}">${show(x)}</button>`).join("")}</div>
        <div id="hqFeedback" class="hq-feedback"></div>
      </div>`;
    body.querySelectorAll("[data-s]").forEach((btn) => (btn.onclick = () => {
      const ok = +btn.dataset.s === q.strong;
      total++; if (ok) right++;
      const bx = hebBox();
      bx[q.strong] = ok ? Math.min(5, (bx[q.strong] || 0) + 1) : 0;
      store.set("hebBox", bx);
      body.querySelectorAll("[data-s]").forEach((b) => { b.disabled = true; b.classList.toggle("ok", +b.dataset.s === q.strong); });
      if (!ok) btn.classList.add("miss");
      $("#hqFeedback").innerHTML = `<span class="heb">${esc(hebShow(q.lemma))}</span> ${esc(hebHangul(q.lemma, q.strong))} = <b>${esc(q.ko)}</b>
        · 구약 ${q.count.toLocaleString()}번 <a href="${link({ tab: "word", s: q.strong })}">자세히</a>
        <button class="btn primary" id="hqNext">다음 →</button>`;
      $("#hqNext").onclick = ask;
      $("#hqNext").focus();
      if (ok) setTimeout(() => { if ($("#hqNext")) ask(); }, 1100);
    }));
  };
  if (!pool.length) { body.innerHTML = `<div class="empty-box">낱말 목록을 불러오지 못했어요.</div>`; return; }
  ask();
}

// ⑤ 문법 도우미
async function hebTabGrammar(body) {
  const ex = (he, ko, note = "") => `<div class="gx"><span class="heb">${he}</span><b>${ko}</b>${note ? `<small>${note}</small>` : ""}</div>`;
  body.innerHTML = `
    <h2>성경 히브리어 문법 도우미</h2>
    <p class="muted">구절 읽기에서 낱말 카드 아래 회색 글씨(예: <i>칼 완료 3남단</i>)가 무슨 뜻인지 여기서 확인하세요.</p>
    <div class="grammar">
      <div><b>1. 오른쪽에서 왼쪽으로</b><br><span>대문자가 없고, 자음만 쓰고 모음은 점으로 찍습니다. 낱말 사이 줄표 <span class="heb">־</span>(막헤프)는 두 낱말을 한 덩어리로 읽으라는 표시, <span class="heb">׃</span>(소프 파스크)는 절의 끝입니다.</span></div>
      <div><b>2. 앞에 붙는 짧은 낱말 (접두어)</b><br><span>히브리어는 ‘그리고, 그, ~안에, ~에게’ 같은 말을 낱말 앞에 붙여 씁니다. 카드에서는 <i>+</i> 로 나눠 보여 줍니다.</span>
        <div class="gx-list">${ex("וְ", "그리고", "접속사 (와이크톨에서는 וַ)")}${ex("הַ", "그 (정관사)", "다음 글자에 점(다게쉬)")}${ex("בְּ", "~안에, ~으로")}${ex("לְ", "~에게, ~을 위해")}${ex("כְּ", "~처럼")}${ex("מִ", "~로부터 (מִן)")}</div>
        <div class="gx-list">${ex("בְּ/רֵאשִׁית", "태초에", "창 1:1")}${ex("הַ/שָּׁמַיִם", "그 하늘", "창 1:1")}${ex("וְ/הָ/אָרֶץ", "그리고 그 땅", "창 1:2")}</div></div>
      <div><b>3. 뒤에 붙는 대명사 어미</b><br><span>‘나의, 너의, 그의’는 낱말 끝에 붙입니다. 전치사에도 붙어 <span class="heb">לִי</span> ‘나에게’가 됩니다.</span>
        <div class="gx-list">${ex("־ִי", "나의")}${ex("־ְךָ", "너의 (남)")}${ex("־ֵךְ", "너의 (여)")}${ex("־וֹ", "그의")}${ex("־ָהּ", "그녀의")}${ex("־נוּ", "우리의")}${ex("־כֶם", "너희의")}${ex("־הֶם / ־ָם", "그들의")}</div>
        <div class="gx-list">${ex("רֹעִי", "나의 목자", "시 23:1")}${ex("חַסְדּוֹ", "그의 인자", "시 136:1")}${ex("אֱלֹהֵינוּ", "우리 하나님", "신 6:4")}</div></div>
      <div><b>4. 명사: 성·수·연계형</b><br><span>남성 복수는 <span class="heb">־ִים</span>, 여성 복수는 <span class="heb">־וֹת</span>, 둘을 뜻하는 쌍수는 <span class="heb">־ַיִם</span>. 여성 단수는 대개 <span class="heb">־ָה</span> 나 <span class="heb">־ת</span> 로 끝납니다.
        ‘A의 B’는 <b>B(연계형) + A</b> 순서로 씁니다.</span>
        <div class="gx-list">${ex("סוּס / סוּסִים", "말 / 말들")}${ex("תּוֹרָה / תּוֹרוֹת", "율법 / 율법들")}${ex("עֵינַיִם", "두 눈", "쌍수")}${ex("בֵּית יְהוָה", "여호와의 집", "בַּיִת → בֵּית 연계형")}${ex("דְּבַר יְהוָה", "여호와의 말씀", "דָּבָר → דְּבַר")}</div></div>
      <div><b>5. 동사: 세 글자 뿌리와 일곱 줄기(빈얀)</b><br><span>대부분의 동사는 자음 세 개 뿌리로 되어 있고, 모양(줄기)을 바꿔 뜻을 바꿉니다.</span>
        <table class="word-table stem-table"><thead><tr><th>줄기</th><th>쓰임</th><th>예</th></tr></thead><tbody>
          <tr><td><b>칼</b> Qal</td><td>기본 뜻</td><td><span class="heb">מָלַךְ</span> 그가 다스렸다</td></tr>
          <tr><td><b>니팔</b> Niphal</td><td>수동·재귀 (칼의 수동)</td><td><span class="heb">נִשְׁמַר</span> 지켜졌다, 조심했다</td></tr>
          <tr><td><b>피엘</b> Piel</td><td>강조·만들어 냄</td><td><span class="heb">קִדֵּשׁ</span> 거룩하게 했다 · <span class="heb">דִּבֶּר</span> 말했다</td></tr>
          <tr><td><b>푸알</b> Pual</td><td>피엘의 수동</td><td><span class="heb">קֻדַּשׁ</span> 거룩하게 되었다</td></tr>
          <tr><td><b>히필</b> Hiphil</td><td>사역 (~하게 하다)</td><td><span class="heb">הִמְלִיךְ</span> 왕으로 세웠다</td></tr>
          <tr><td><b>호팔</b> Hophal</td><td>히필의 수동</td><td><span class="heb">הָמְלַךְ</span> 왕으로 세워졌다</td></tr>
          <tr><td><b>히트파엘</b> Hithpael</td><td>재귀·서로 (스스로 ~하다)</td><td><span class="heb">הִתְקַדֵּשׁ</span> 스스로 거룩하게 했다</td></tr>
        </tbody></table></div>
      <div><b>6. 동사의 꼴 (때보다 ‘끝났는지’를 나타냄)</b>
        <table class="word-table stem-table"><tbody>
          <tr><td><b>완료</b> (카탈)</td><td>끝난 일, 사실 — 대개 과거로 번역</td><td><span class="heb">בָּרָא</span> 창조하셨다 (창 1:1)</td></tr>
          <tr><td><b>미완료</b> (이크톨)</td><td>아직 끝나지 않은 일 — 미래·반복·바람</td><td><span class="heb">אֶחְסָר</span> (내가) 부족하리라 (시 23:1)</td></tr>
          <tr><td><b>연속 미완료</b> (와이크톨)</td><td><span class="heb">וַ</span>+미완료 — 이야기 흐름 ‘그리고 ~했다’</td><td><span class="heb">וַיֹּאמֶר</span> 그리고 말씀하셨다 (창 1:3)</td></tr>
          <tr><td><b>연속 완료</b> (웨카탈)</td><td><span class="heb">וְ</span>+완료 — 앞으로 할 일 ‘그리고 ~할 것이다’</td><td><span class="heb">וְאָהַבְתָּ</span> 너는 사랑하라 (신 6:5)</td></tr>
          <tr><td><b>명령형 · 지시형 · 권유형</b></td><td>~하라 · ~하게 하라 · ~하자</td><td><span class="heb">שְׁמַע</span> 들으라 (신 6:4) · <span class="heb">יְהִי</span> 있으라 (창 1:3)</td></tr>
          <tr><td><b>분사</b></td><td>~하는 (사람) — 지금 하는 일</td><td><span class="heb">רֹעֶה</span> 치는 자, 목자</td></tr>
          <tr><td><b>부정사</b></td><td>연계형: ~하기 (לְ 와 함께 ‘~하려고’) · 절대형: 강조</td><td><span class="heb">לֵאמֹר</span> 말하기를 → ‘이르시되’</td></tr>
        </tbody></table></div>
      <div><b>7. 문법 코드 읽는 법 (예: HVqp3ms)</b><br><span><b>H</b> 히브리어(A 는 아람어) · <b>V</b> 동사 · <b>q</b> 칼 · <b>p</b> 완료 · <b>3</b> 3인칭 · <b>m</b> 남성 · <b>s</b> 단수 → ‘칼 완료 3남단’ = 그가 ~했다.
        <br>카드의 줄임말: 남 남성 · 여 여성 · 공 공성 · 단 단수 · 복 복수 · 쌍 쌍수 · 연계 연계형</span></div>
      <div><b>8. 하나님의 이름</b><br><span><span class="heb">יְהוָה</span>(여호와)는 거룩한 이름이라 유대인들은 소리 내어 읽지 않고 <b>아도나이</b>(나의 주)라 읽었습니다.
        그래서 모음도 아도나이의 모음을 붙여 적었고, 이 앱의 한글 읽기도 ‘아도나이’로 보여 줍니다.</span></div>
    </div>`;
}

// ⑥ 내 히브리어 단어장
async function hebTabWords(body) {
  const draw = () => {
    const list = hebWords();
    body.innerHTML = `
      <h2>내 히브리어 단어장 <small>${list.length}개</small></h2>
      <p class="muted">구절 읽기나 읽기 화면(히 모드)에서 낱말을 누르고 ‘＋ 단어장’으로 저장하세요.</p>
      ${list.length ? `<div class="controls"><button class="btn" id="quizBtn">🃏 뜻 가리고 외우기</button>
        <button class="btn" id="xlsxBtn">📥 엑셀로 저장</button></div>
      <table class="word-table"><thead><tr><th>낱말</th><th>뜻</th><th>내 메모</th><th></th></tr></thead><tbody>
      ${list.map((x, i) => `<tr>
        <td><a class="heb hv-lemma" href="#/hebrew?tab=word&s=${x.s}">${esc(hebShow(x.lemma))}</a><div class="sub">${esc(hebHangul(x.lemma, x.s))}${x.ref ? " · " + esc(x.ref) : ""}</div></td>
        <td class="meaning">${esc(x.ko || x.def || "")}</td>
        <td><input class="note" data-i="${i}" value="${esc(x.note || "")}" placeholder="외울 팁"></td>
        <td class="acts"><button class="icon-btn" data-say="${i}" title="소리">🔊</button><button class="icon-btn" data-del="${i}" title="삭제">✕</button></td></tr>`).join("")}
      </tbody></table>` : `<div class="empty-box">아직 저장한 낱말이 없습니다.<br><a href="#/hebrew?tab=verse&ref=19:23:1">시편 23:1</a>을 열고 낱말을 눌러 보세요.</div>`}`;
    body.querySelectorAll(".note").forEach((inp) => (inp.onchange = () => { const l = hebWords(); l[+inp.dataset.i].note = inp.value; store.set("hebWords", l); }));
    $("#quizBtn")?.addEventListener("click", () => body.classList.toggle("quiz"));
    $("#xlsxBtn")?.addEventListener("click", () => saveXlsx(`히브리어 단어장 ${ymd()}.xlsx`, "히브리어 단어장",
      [{ h: "번호", w: 6 }, { h: "히브리어", w: 16, rtl: true }, { h: "읽기(근사)", w: 14 }, { h: "뜻", w: 30 }, { h: "영어 뜻", w: 30 },
        { h: "스트롱 번호", w: 11 }, { h: "구절", w: 18 }, { h: "내 메모", w: 30 }, { h: "저장한 날", w: 12 }],
      hebWords().map((w, i) => [i + 1, hebClean(w.lemma).replace(HEB_ACCENT_RE, ""), hebHangul(w.lemma, w.s), w.ko || "", w.def || "",
        w.s > 9000 ? "" : `H${w.s}`, w.ref || "", w.note || "", w.at ? ymd(w.at) : ""])));
  };
  draw();
  body.addEventListener("click", (e) => {
    const say = e.target.closest("[data-say]"), del = e.target.closest("[data-del]");
    if (say) hebSpeak(hebWords()[+say.dataset.say].lemma, 0.7);
    if (del) { const l = hebWords(); l.splice(+del.dataset.del, 1); store.set("hebWords", l); draw(); }
  });
}
