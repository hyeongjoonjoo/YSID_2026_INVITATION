# 온라인 전시 초대장

`?from=보내는사람&to=받는사람` 쿼리로 받는 사람 이름이 바뀌는 모바일 초대장입니다.
순수 HTML/CSS/JS로 만들었으며 빌드 단계가 없습니다.

```
https://도메인/?from=나승환&to=주형준
→ "주형준님, 나승환이 초대합니다"
```

## 수정 방법

| 바꾸고 싶은 것 | 방법 |
|---|---|
| **텍스트·일정·주소·링크** | `content.json`만 고친 뒤 push |
| **이미지·영상** | `assets/`의 **같은 파일명**으로 덮어쓴 뒤 push (아래 파일 목록 참고) |
| **색·폰트·레이아웃** | 피그마를 고친 뒤 Claude Code에 "○○ 프레임 변경사항 반영해줘"라고 요청 |
| **OG 썸네일** | `assets/og.jpg`(1200×630)를 교체하고, 카카오 공유 디버거에서 캐시 초기화 |

### 링크 만드는 법
- `/make` 페이지에서 보내는 사람과 받는 사람을 입력하면 링크가 만들어집니다. CSV(`from,to`)를 여러 줄 붙여넣으면 한꺼번에 만들 수 있습니다.
- 직접 쓸 때는 `https://도메인/?from=이름&to=이름` 형식입니다. 파라미터가 없으면 `content.json`의 `meta.defaultTo` / `meta.defaultFrom`이 쓰입니다.
- 이름은 앞뒤 공백을 지우고 최대 20자까지 표시합니다. 조사(이/가)는 보내는 사람 이름의 마지막 글자 받침으로 자동 결정됩니다. 영문 이름이면 `이(가)`로 표시됩니다.

### 카톡 미리보기에 관해
- OG 태그는 정적이라 **카톡 미리보기에는 받는 사람 이름이 나오지 않습니다**. 미리보기에는 공통 제목과 썸네일이 나오고, 이름은 링크를 연 뒤 페이지에서 보입니다. 이름이 들어간 동적 OG(`@vercel/og`)는 2차 작업입니다.
- 썸네일이나 제목을 바꿨는데 카톡에 예전 미리보기가 나오면 [카카오 개발자 공유 디버거](https://developers.kakao.com/tool/debugger/sharing)에서 URL을 넣고 **캐시 초기화**를 누르세요.
- `index.html`의 `og:image`, `og:url`은 절대 URL이어야 합니다. 도메인이 바뀌면 `https://YOUR-DOMAIN` 부분을 고치세요.

## 파일 구조

```
index.html     초대장 본문 (인트로 타이포 구조 + 기본 텍스트)
make.html      링크 생성기 (/make)
style.css      :root 디자인 토큰(피그마 Variables 1:1) + 섹션 스타일
main.js        content.json 로드, URL 파라미터, 조사, 스크롤/탭, 영상, 복사
content.json   자주 바뀌는 텍스트
assets/        영상·이미지 (같은 파일명으로 덮어쓰기)
scripts/compress.sh  원본 영상 → 웹용 영상 + 포스터 (ffmpeg 필요)
vercel.json    cleanUrls, assets 장기 캐시
```

### 에셋 파일명 (이 이름 그대로 덮어쓰기)

| 파일 | 크기(1x) | 쓰이는 곳 |
|---|---|---|
| `assets/video/intro.webm`, `intro.mp4` | 1920 폭 | 인트로 배경 (화면 폭 768px 이상) |
| `assets/video/intro-720.mp4` | 1280 폭 | 인트로 배경 (768px 미만, 모바일) |
| `assets/poster.webp` | 1280 폭 | 영상 로딩 전 포스터 |
| `assets/img/key-visual.webp` / `@2x` | 390×488 | 소개 |
| `assets/img/map.webp` / `@2x` | 390×390 | 오시는 길 약도 |
| `assets/img/floor-1f.webp`, `floor-2f.webp` / `@2x` | 390×260 | 층별 안내 |
| `assets/img/logo.svg` | 120×32 | 푸터 로고 |
| `assets/og.jpg` | 1200×630 | 공유 썸네일 |

이미지 비율이 위와 다르면 `index.html`의 해당 `<img>`의 `width`/`height`도 맞춰 주세요(레이아웃 밀림 방지).
지금 들어 있는 파일은 전부 회색 placeholder입니다.

**영상 압축:** `scripts/compress.sh 원본.mov 26` → `intro.mp4`, `intro-720.mp4`, `intro.webm`, `poster.webp`가 만들어집니다(H.264, `-preset veryfast`, `-movflags +faststart`, 오디오 제거). 수십 MB가 넘는 영상은 저장소에 넣지 말고 Vercel Blob이나 외부 CDN에 올린 뒤 `index.html`의 `<source src>`를 그 URL로 바꾸세요.

**캐시 주의:** `assets/`는 1년 `immutable` 캐시입니다. 같은 파일명으로 덮어쓰면 **이미 페이지를 연 적 있는 사람의 브라우저**에는 예전 파일이 남을 수 있습니다. 처음 여는 사람은 새 파일을 받습니다(배포 때 Vercel CDN 캐시는 비워짐). 문제가 되면 `index.html`에서 해당 경로 뒤에 `?v=2`처럼 버전을 붙이세요.

## 피그마 연동

- 피그마 파일: https://www.figma.com/design/zOfBCtU8ZbAkYQp3rGjxgb
  - `Invitation` 페이지: 섹션 프레임 6개 + 수정 규칙 메모
  - `Components` 페이지: Tab, Tabbar, Button, Table Row, Event Row, Image Placeholder
  - Variables `tokens` 컬렉션: 이름과 Web 코드 문법이 `style.css` 변수와 같음 (`color/bg` → `var(--color-bg)`)
  - 텍스트 레이어 이름 = `content.json` 키 (예: `about.heading`), 이미지 레이어 이름 = `assets/img` 파일명
  - 글꼴: 피그마에 Pretendard가 없어 Noto Sans KR로 대체. Pretendard를 설치하면 Text Styles에서 한 번에 교체
- 피그마 Variables/Styles는 `style.css`의 `:root` 변수에 1:1로 매핑합니다. 변수 이름은 피그마 이름을 kebab-case로 바꾼 것입니다(`color/text/primary` → `--color-text-primary`).
- 피그마 텍스트의 `{to}`, `{from}`은 각각 `<span data-to>`, `<span data-from>`이 됩니다.
- 피그마가 수정되면 바뀐 프레임만 다시 읽고 해당 섹션의 CSS/HTML과 변수만 고칩니다.

### 프레임 ↔ 섹션 대응표

| 피그마 프레임 | 섹션 `id` | 탭 이름 | 내용 |
|---|---|---|---|
| `01_Intro` | `intro` | 인트로 | 배경 영상 + 초대 타이포 |
| `02_About` | `about` | 소개 | 키비주얼 + 소개 글 |
| `03_Schedule` | `schedule` | 시간 | 일정 표, 특별 일정 |
| `04_Location` | `location` | 오시는 길 | 약도, 주소, 지도앱 버튼, 교통·주차 |
| `05_Floor` | `floor` | 층별 안내 | 층별 평면도 |
| `06_Footer` | (footer) | — | SNS, 링크 복사, 로고 |

(피그마 프레임 이름이 다르면 이 표를 실제 이름으로 고쳐 주세요.)

## 로컬에서 보기

```bash
npx serve .
```

`http://localhost:3000/?from=나승환&to=주형준` 을 엽니다. `content.json`은 `fetch`로 읽기 때문에 파일을 더블클릭해 `file://`로 열면 기본 텍스트만 보입니다.

## 배포 (Vercel)

1. GitHub에 push한 뒤 Vercel에서 **Add New → Project → Import**. Framework Preset은 **Other**, Build Command와 Output Directory는 비워 둡니다.
2. 또는 이 폴더에서 `npx vercel --prod`.

배포 후 받은 도메인으로 `index.html`의 `https://YOUR-DOMAIN`을 바꾸고 다시 push하세요(OG 썸네일 절대 URL).
