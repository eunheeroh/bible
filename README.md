# 개역한글판 성경 데이터셋 (DB 바이브코딩 수업용)

성경전서 **개역한글판(1961)** 전권을 `권 → 장 → 절 → 본문` 구조로 정리한 데이터셋입니다.
66권 / 1,189장 / **31,101절** 전체가 누락 없이 들어 있습니다.

## 라이선스 (수업 자료에 반드시 표기)

- **퍼블릭 도메인** — 저작재산권 보호기간 만료(2012~)
- 출처 표기: **성경전서 개역한글판 (대한성서공회)**
- 본문을 임의로 변경하지 말 것(동일성유지권 준수)

## 포함 파일

| 파일 | 형식 | 용도 |
|---|---|---|
| `krv_bible.db` | SQLite | 조회·검색 실습 바로 시작 (2개 테이블) |
| `krv_bible.json` | 중첩 JSON | 권→장→절 계층 구조. 앱에서 통째로 로드 |
| `krv_bible.jsonl` | 평면 JSONL | 한 줄 = 한 절. 파싱·적재 실습, 스트리밍 |

## SQLite 구조

```
books(book_order PK, code, name, testament, chapter_count, verse_count)
verses(id PK, book_order FK, chapter, verse, text)
  - UNIQUE INDEX (book_order, chapter, verse)
  - INDEX (book_order, chapter)
```

`books` ↔ `verses`를 `book_order`로 조인하는 구조라, 정규화와 JOIN을 가르치기 좋습니다.

## 예제 쿼리

```sql
-- 요한복음 3:16
SELECT v.text FROM verses v
JOIN books b ON b.book_order = v.book_order
WHERE b.code='JHN' AND v.chapter=3 AND v.verse=16;
-- → 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니...

-- '사랑'이 들어간 절 개수
SELECT COUNT(*) FROM verses WHERE text LIKE '%사랑%';   -- → 517

-- 구약/신약 권수·절수
SELECT testament, COUNT(*), SUM(verse_count) FROM books GROUP BY testament;
-- → 구약 39권 23,144절 / 신약 27권 7,957절

-- 절이 가장 많은 권
SELECT name, verse_count FROM books ORDER BY verse_count DESC LIMIT 3;
-- → 시편 2460 / 창세기 1533 / 예레미야 1364
```

## JSON 구조

```json
{
  "version": "개역한글판 (KRV, 1961)",
  "books": [
    { "order": 1, "code": "GEN", "name": "창세기", "testament": "구약",
      "chapters": [
        { "chapter": 1, "verses": [ { "verse": 1, "text": "태초에 하나님이..." } ] }
      ] }
  ]
}
```

## 책 코드

창세기=GEN … 말라기=MAL (1~39, 구약), 마태복음=MAT … 요한계시록=REV (40~66, 신약).
표준 영문 3글자 코드라 영어 성경과 대조·조인하기도 쉽습니다.

## 성경 웹앱 실행

추가 설치 없이 Python만 있으면 됩니다.

```
python server.py        # → http://localhost:8000
```

Windows에서는 `run.bat`을 더블클릭해도 됩니다.

- `server.py` — `krv_bible.db`(SQLite)를 읽어 JSON API 제공, `krv_bible.json`에서 버전·출처 정보 로드
  - `/api/books`, `/api/chapter?book=43&chapter=3`, `/api/search?q=사랑&testament=신약&book=43&page=1`, `/api/random`, `/api/meta`, 히브리어 `/api/hebrew` · `/api/hebword` · `/api/hebvocab`
- `static/` — 화면(HTML/CSS/JS). 권·장 읽기, 본문 검색(구약/신약/권별 필터), `요 3:16`·`창 1` 같은 바로가기, 구절 선택 후 복사·책갈피·링크, 글자 크기, 다크 모드

### 영어 성경 (KJV)

- `kjv_bible.db` — 영어 흠정역(King James Version, 1769판, 퍼블릭 도메인). `krv_bible.db` 와 같은 구조(`books`, `verses`)라서 `book_order·chapter·verse` 로 JOIN 됩니다.
- 다시 만들려면: `python build_kjv.py` (인터넷에서 받아 생성)
- 화면 오른쪽 위 **한 / EN / 한/EN** 버튼으로 한국어 · 영어 · 한영 대조를 바꿉니다. 영어 단어로 검색하면 영어 본문에서 찾습니다.
- 번역본마다 절 나눔이 다른 곳(삼상 30장, 시 72편, 아 6장, 고후 13장, 요삼 1장)은 같은 절 번호끼리 짝지어 보여 줍니다.

### 히브리어 구약 원문 (`hebrew_bible.db`)

- 구약 39권 23,139절, **낱말 305,507개**. 낱말마다 원형(스트롱 번호)과 문법 분석이 붙어 있습니다.
- 출처: [Open Scriptures Hebrew Bible](https://github.com/openscriptures/morphhb) — Westminster Leningrad Codex 본문(퍼블릭 도메인),
  원형·문법 분석 **CC BY 4.0**. 사전은 Strong's Hebrew Dictionary([OSHB HebrewLexicon](https://github.com/openscriptures/HebrewLexicon), CC BY 4.0)
- 한국어 뜻: `hebrew_glosses_ko.tsv` — 자주 나오는 낱말 약 670개(구약 본문 낱말의 약 77%, 신약 번역 낱말의 약 84%)를 이 앱을 위해 새로 적음. 고치거나 늘린 뒤 다시 만들면 됩니다.
- 다시 만들려면: `python build_hebrew.py` (인터넷에서 받아 생성)
- 히브리어 성경은 장·절 번호가 조금 다른 곳(시편 표제, 말라기 4장 등)이 있어, OSHB의 VerseMap으로 **개역한글/KJV 번호에 맞춰** 저장했습니다. 그래서 `book_order·chapter·verse` 로 바로 JOIN 됩니다. 원래 번호는 `verse_map` 테이블에 있습니다.

```
books(book_order PK, osis, name_he, name_he_ko)
words(id PK, book_order, chapter, verse, word_no, text, after, strong, lemma, morph)
lexicon(strong PK, lemma, xlit, pron, pos, lang, def, usage, ko, count)
verse_map(book_order, chapter, verse, wlc_chapter, wlc_verse)
```

```sql
-- 창세기 1:1 낱말과 뜻
SELECT w.text, l.ko, w.morph FROM words w LEFT JOIN lexicon l ON l.strong = w.strong
WHERE book_order=1 AND chapter=1 AND verse=1 ORDER BY word_no;

-- 구약에 가장 많이 나오는 동사 10개
SELECT lemma, ko, count FROM lexicon WHERE pos='v' ORDER BY count DESC LIMIT 10;
-- → אָמַר 말하다 5308, הָיָה 있다 3560, עָשָׂה 행하다 2629 …

-- '인자(헤세드)'가 나오는 구절과 개역한글 본문 (ATTACH 'krv_bible.db' AS ko)
SELECT DISTINCT w.book_order, w.chapter, w.verse, v.text FROM words w
JOIN ko.verses v USING (book_order, chapter, verse) WHERE w.strong = 2617;
```

### 히브리어 신약 번역 (같은 `hebrew_bible.db` 의 `nt_words`)

- 신약은 원래 그리스어로 쓰였습니다. 여기 들어 있는 것은 **Franz Delitzsch(델리치)의 히브리어 번역**으로,
  [eBible.org 'heb'](https://ebible.org/details.php?id=heb) 판(**퍼블릭 도메인**)입니다. 27권 7,948절, 낱말 109,633개.
  (모음 부호가 붙은 델리치 본문은 저작권이 있는 편집본이라 쓰지 않았습니다.)
- 이 본문은 **모음 부호가 없습니다.** 그래서 낱말마다 구약 원문에서 같은 철자를 찾아 원형·문법·모음 붙인 꼴을 **추정**해 붙였습니다(`match` 칸):
  1 구약에 같은 철자(86%) · 2 접두어를 떼고 찾음(5%) · 3 사전형으로(5%) · 4 동사 어근으로(2%) · 0 못 찾음(약 2%).
  철자가 같아도 뜻이 다른 낱말(רֵעִים 친구들 / רֹעִים 목자들 등)은 틀릴 수 있습니다.
- `hebrew_nt_glosses_ko.tsv` — 구약에 없는 신약 낱말(바울, 베드로, 바리새인, 회당, 십자가, 몸 …)과, 구약 분석이 맞지 않는 철자를 바로잡는 목록. 늘린 뒤 다시 만들면 됩니다.
- 개역한글 절 번호에 맞춰 저장(고후 13:14 → 13:13, 요삼 1:15).

```
nt_words(id PK, book_order 40~66, chapter, verse, word_no, text, after, strong, lemma, morph, pointed, match)
```

### 성경으로 히브리어 공부 (`#/hebrew`)

- `static/hebrew.js` — 히브리어 공부 화면과 기능
  - **알파벳**: 22글자(끝 글자 포함)·이름·소리·숫자 값, 모음 부호 표, 글자·음절 읽기 퀴즈
  - **구절 읽기**: 추천 구절 34개(창 1:1, 쉐마, 시 23:1, 주기도문, 요 3:16 …) 또는 아무 구절. 낱말 카드마다 **한글 읽기·뜻·문법**(예: 칼 완료 3남단), 접두어(וְ 그리고, הַ 그 …)와 어미를 나눠 보여 줌. 뜻 가리고 풀기
  - **기본 단어**: 구약에 자주 나오는 순서, 품사별 보기, 누적 비율(이름을 뺀 상위 100개 = 본문 낱말의 약 47%)
  - **단어 퀴즈**: 상위 50/100/200/400개, 히브리어 → 뜻 / 뜻 → 히브리어, 맞힌 횟수로 익힘 표시
  - **문법 도우미**: 접두어, 대명사 어미, 명사 성·수·연계형, 동사 일곱 줄기(빈얀), 완료/미완료/와이크톨, 문법 코드 읽는 법
  - **내 단어장**과 **낱말 자세히**(자주 나오는 꼴, 많이 나오는 책, 나오는 구절)
- 읽기 화면에서 오른쪽 위 언어 버튼을 **히** 로 바꾸면 한국어 아래 히브리어가 나옵니다(구약은 원문, 신약은 델리치 번역). 낱말을 누르면 뜻·읽기·문법 팝업이 뜹니다.
  신약 낱말 팝업에는 추정한 모음 붙인 꼴과 어떻게 추정했는지가 함께 나옵니다.
- 한글 읽기는 모음 부호를 보고 자동으로 만든 **근사치**입니다. 하나님의 이름 יהוה 는 전통에 따라 ‘아도나이’로 읽어 줍니다.
- 기기에 히브리어 음성(he-IL)이 있으면 🔊 로 들을 수 있습니다(Edge 브라우저 권장).
- API: `/api/hebrew?book=1&chapter=1`, `/api/hebrew?refs=5:6:4,43:3:16` (신약은 `nt: true`, 낱말에 추정한 모음 꼴·추정 방법이 더 붙음), `/api/hebword?s=2617`, `/api/hebvocab?limit=300`

### 책장 넘김

- `static/vendor/page-flip.browser.js` — [StPageFlip](https://github.com/Nodlik/StPageFlip) 2.0.7 (MIT 라이선스). 모서리를 끌거나 ‹ › / ←→ / 휠 / 스와이프로 넘깁니다.

### 배경 그림

- `static/img/jerusalem-roberts-1839.jpg` — David Roberts, *Jerusalem from the Mount of Olives* (1839), The Cleveland Museum of Art 소장.
  미술관 Open Access 자료로 **CC0**(저작권 포기, 출처 표기 없이도 자유 사용 가능)입니다. https://clevelandart.org/art/1927.124

### 성경으로 영어 공부 (`#/study`)

- `static/study.js` — 영어 공부 화면과 기능
  - **듣고 따라 말하기**: 보통/천천히/3번 반복 듣기, 단어를 눌러 발음·뜻 확인
  - **받아쓰기**: 소리만 듣고 적으면 단어 단위로 채점(맞은 단어·빠진 단어 표시)
  - **빈칸 채우기**: 핵심 단어 약 30%를 비우고 채점
  - **KJV 고어 단어장**: thee·thou·hath·saith 등 약 80개 + -eth/-est 문법
  - **내 단어장**: 읽다가 저장한 단어와 **한국어 뜻(자동)**, 내 메모, 뜻 가리고 외우기
    - 뜻은 고어 단어장 → 없으면 무료 번역 사전 MyMemory(`/api/meaning`)에서 찾고, `word_cache.db` 에 저장해 다시 씀
- 추천 구절 32개 또는 무작위 짧은 구절(`/api/random?maxlen=140`)로 공부
- 읽기 화면(EN·한/EN 모드)에서 영어 단어를 누르면 발음·뜻 팝업
- 공부 기록과 단어장은 브라우저(localStorage)에 저장됩니다

### 성경탐험 · 지도 · 인물 · 역사 (`#/atlas`)

- `static/atlas-data.js` — 장소 56곳(좌표), 인물 44명, 사건 52개, 시대 10개, 여정 6개, 족보 흐름. 모두 서로 연결되어 있고 핵심 구절(279개)은 실제 본문과 대조 확인
- `static/atlas.js` — 화면
  - **🗺️ 성경 지도**: 장소를 누르면 설명·인물·사건·핵심 구절. 여정 따라가기(아브라함, 출애굽, 바울 1·2·3차, 로마 압송)
  - **👤 성경 인물**: 족보 흐름(아담 → … → 예수), 시대별 인물 카드와 관계
  - **📜 역사 흐름**: 원역사 → 족장 → 출애굽 → 정복·사사 → 통일 왕국 → 분열 왕국 → 포로·귀환 → 중간기 → 예수 → 초대 교회
- 지도: Leaflet 1.9.4(`static/vendor/leaflet`, BSD-2) + Natural Earth 지형 그림(퍼블릭 도메인) 위에 한국어 지명
- 연대는 전통적 연대에 따른 대략치이며, 출애굽 연대·홍해·시내 산 위치 등은 학설에 따라 다릅니다

## Vercel 배포

```
python build_deploy.py     # vercel/ 폴더 생성
cd vercel && vercel --prod # Vercel CLI 로 배포
```

- `bible_api.py` — API 로직(로컬 `server.py` 와 Vercel 함수가 함께 사용)
- 배포 폴더 구성·방법: `vercel/README.md`, 사용한 자료의 라이선스: `vercel/THIRD_PARTY_NOTICES.md`
- 지도 배경은 Natural Earth(퍼블릭 도메인) 그림 `static/img/bible-lands-relief.jpg` 입니다
