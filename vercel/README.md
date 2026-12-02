# 개역한글 성경 웹앱 — Vercel 배포본

이 폴더는 `python build_deploy.py` 로 자동 생성됩니다. 직접 고치지 말고 원본(상위 폴더)을 고친 뒤 다시 생성하세요.

## 배포 방법

### 방법 A. Vercel CLI (가장 간단)
```
npm i -g vercel
cd vercel
vercel          # 처음: 로그인 후 질문에 Enter (Framework: Other)
vercel --prod   # 실제 주소로 배포
```

### 방법 B. GitHub 연결
1. 이 `vercel` 폴더 내용을 GitHub 저장소에 올립니다(또는 저장소 안의 하위 폴더로 두고 Root Directory 를 `vercel` 로 지정).
2. vercel.com → Add New → Project → 저장소 선택
3. Framework Preset: **Other**, Build Command: 비움, Output Directory: `public`
4. Deploy

## 구조
- `public/` 화면(HTML/CSS/JS, 이미지, 라이브러리)
- `api/index.py` 모든 `/api/*` 요청을 처리하는 파이썬 함수 (표준 라이브러리만 사용, requirements 불필요)
- `data/` 성경 DB (읽기 전용): 개역한글, KJV, 히브리어 구약(OSHB)·신약(델리치 번역)
- 단어 뜻 캐시는 서버리스 환경이라 `/tmp` 에 저장되어 함수가 다시 시작되면 사라집니다(뜻은 다시 찾아옴).

## 저작권·라이선스
`THIRD_PARTY_NOTICES.md` 를 보세요.
