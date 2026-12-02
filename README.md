# 우리 아기 동화책 (웹)

아기 사진과 이름으로 세상에 하나뿐인 동화책을 만드는 웹앱입니다.
안드로이드 앱(v2)을 웹으로 옮긴 버전이에요. 서버도, API 키도, 빌드 과정도 없는 순수 HTML/CSS/JavaScript 입니다.

## 기능

- 아기 이름 · 생일 · 사진(선택) · 주제 4가지(백일 / 첫돌 / 잠자리 / 동물 친구 모험)로 동화책 만들기
- 이름과 나이(생후 N개월)가 이야기에 들어가고, 이름 받침에 맞게 조사가 바뀝니다 (지우는 / 민준은)
- 표지 + 본문 10쪽, 매 페이지에 아기 사진 액자와 장면 제목 칩
- 좌우 스와이프, 이전/다음 버튼, 키보드 ←/→ 로 넘기기
- 만든 책은 브라우저(IndexedDB)에 저장 — 새로고침해도 남아요
- **읽어주기(음성 낭독)**: 읽기 화면의 🔊를 누르면 현재 쪽부터 끝까지 한 쪽씩 읽으며 자동으로 넘어가요. 읽는 중에 직접 넘기면 그 쪽부터 다시 읽고, ⏹로 멈춰요. ⚙ 설정에서 목소리·속도를 고를 수 있어요.
- 공유: 휴대폰에서는 공유 창(표지 사진 포함), PC에서는 글 복사
- (선택) **Muse AI 그림**: 표지와 장면마다 이야기에 맞는 삽화를 만들어 줘요. 아래 "AI 그림" 참고
- AI 그림을 켜지 않으면 사진은 이 기기 밖으로 나가지 않아요

## 폴더 구성

```
index.html        화면 틀
css/style.css     디자인
js/stories.js     동화 템플릿 + 이야기 만들기 (LLM 연동은 여기 buildStory 만 교체)
js/db.js          IndexedDB 저장소
js/tts.js         읽어주기(브라우저 내장 음성, Web Speech API)
js/illust.js      Cloudflare 중계 / Meta Muse Image / 무료 서비스 호출 + 그림 주문서(프롬프트)
worker/worker.js  Cloudflare Worker(그림 중계) 코드 — 내 계정에 한 번 올려 써요
js/app.js         화면 3개(목록/만들기/읽기)와 이동
.github/workflows/pages.yml   GitHub Pages 자동 배포
```

## 내 컴퓨터에서 실행

`index.html` 을 더블클릭해서 열거나, 폴더에서 간단한 서버를 켜세요.

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

## GitHub 에 올리고 Pages 로 공개하기

```bash
cd baby-storybook-web
git init
git add .
git commit -m "우리 아기 동화책 웹앱"
git branch -M main
git remote add origin https://github.com/<내아이디>/<저장소이름>.git
git push -u origin main
```

그다음 GitHub 저장소에서 **Settings → Pages → Source** 를 **GitHub Actions** 로 선택하면,
푸시할 때마다 `https://<내아이디>.github.io/<저장소이름>/` 로 자동 배포됩니다.

## AI 그림

그림 서비스는 ⚙ 설정에서 고를 수 있어요. (Cloudflare 무료 / Meta Muse / 무료 Pollinations)

### 무료 (Pollinations) — 키 필요 없음
- 기본값이에요(Muse 키를 저장한 적이 없으면). 한 장에 15~30초쯤 걸려서 책 한 권에 몇 분 걸려요.
- 익명 사용은 15초에 1장 정도로 제한되고, 가끔 느리거나 멈출 수 있어요. 서비스 정책이 바뀌면 동작하지 않을 수 있어요.
- 아기 사진은 참고하지 못해요. 장면 글이 외부 서비스로 전송되는데, 아기 이름은 "아기"로 바꿔서 보내요.
- 브라우저 보안 때문에 그림 파일을 받을 수 없으면 이미지 주소만 저장해요. (이때는 그 서비스가 열려 있어야 그림이 보이고, 파일로 공유되지 않아요.)

### Cloudflare 무료 중계 — 아기 사진 참고 가능 (추천 무료 방법)
앱이 내 Cloudflare Worker를 부르고, Worker가 Cloudflare Workers AI의 FLUX.2 [klein] 4B 모델에게 그림을 시켜요.
참고 이미지(아기 사진·표지 그림)를 최대 4장까지 받아 그림에 반영하고, API 키가 필요 없어요.
무료 계정은 하루 10,000 뉴런까지 쓸 수 있어요. 1024×1024 한 장이 대략 100뉴런 안팎이라 하루 수십 장 정도로 보시면 돼요(Cloudflare 가격표 기준 추정, 실제는 대시보드의 사용량으로 확인하세요).

**Worker 만들기 (한 번만, 대시보드에서 클릭으로 가능)**
1. [Cloudflare](https://dash.cloudflare.com/sign-up)에 무료로 가입해요.
2. **Workers & Pages → Create → Hello World** 로 새 Worker를 만들고 이름을 정해 **Deploy** 해요. (예: `baby-image`)
3. **Edit code** 에서 기본 코드를 지우고 `worker/worker.js` 의 내용을 통째로 붙여 넣은 뒤 **Deploy** 해요.
4. Worker 화면의 **Settings → Bindings → Add → Workers AI** 를 눌러 변수 이름을 `AI` 로 추가해요.
5. **Settings → Variables and Secrets** 에서 아래를 추가해요.
   - `ALLOWED_ORIGIN` = `https://내아이디.github.io` (이 앱 주소. 내 Worker를 다른 사이트가 못 쓰게 막아요)
   - `ACCESS_TOKEN` = 내가 정한 비밀 암호 (선택. 넣으면 앱 설정의 "접속 암호"에도 같은 값을 넣어요)
6. Worker 주소(`https://baby-image.내이름.workers.dev`)를 앱 ⚙ 설정 → **Cloudflare 무료** 에 넣고 **연결 테스트 → 저장** 해요.

**알아 두세요**
- 아기 사진을 참고하면 사진이 내 Worker를 거쳐 Cloudflare로 전송돼요. 사진은 앱에서 512px로 줄여서 보내요.
- 하루 무료 한도를 넘으면 그날은 그림이 멈추고 한국 시간 오전 9시쯤 풀려요. 이어서 만들려면 🎨를 다시 누르세요.
- 모델·한도·정책은 Cloudflare가 바꿀 수 있어요. 안 되면 Worker 화면의 **Logs** 에서 오류를 확인하세요.

### Meta Muse Image — API 키 필요
1. [dev.meta.ai](https://dev.meta.ai)에서 Meta Model API 키를 만들어 ⚙ 설정에 붙여 넣고 **키 테스트 → 저장**을 누릅니다.
2. 새 동화책을 만들 때 "AI로 장면마다 그림 만들기"를 켜면 표지 → 본문 순서로 그려요.
   이미 만든 책은 읽기 화면의 🎨 버튼으로 그림을 넣을 수 있고, 쪽마다 "다시 그리기"도 돼요.
3. 모델은 `muse-image-1.0`(그림 한 장에 약 $0.01, Meta 공지 기준)이고 ⚙ → 고급에서 바꿀 수 있어요.
   OpenAI Images API와 같은 모양의 주소(`https://api.meta.ai/v1/images/generations`, `/images/edits`)를 써요.
   아기 사진·표지 그림을 참고할 때는 `/images/edits`로 여러 장을 함께 보내요.

**꼭 지켜 주세요**

- API 키를 코드나 GitHub 저장소에 적지 마세요. 키는 이 브라우저(localStorage)에만 저장되고, 요청은 브라우저에서 Meta로 바로 가요.
- 정적 사이트에서는 키를 숨길 수 없어요. dev.meta.ai에서 키의 **사용량 한도·예산 알림**이 있으면 설정해 두세요.
- "아기 사진을 참고해서 그리기"를 켜면 아기 사진이 Meta로 전송돼요. 데이터 사용 방식은 Meta 약관을 확인하세요.
- 다른 사람(가족 등)이 키 없이 쓰게 하려면 서버(예: Cloudflare Workers)에 키를 숨기는 중계가 필요해요.
- 예전 버전(Gemini)에 저장해 둔 키는 이 버전을 처음 열 때 브라우저에서 자동으로 지워져요.
- 브라우저에서 api.meta.ai를 직접 부르는 것이 보안 정책(CORS)으로 막히면 "서비스에 연결하지 못했어요"가 나와요. 그럴 땐 위 중계 서버가 필요해요.

## 알려진 한계

- 읽어주기는 브라우저/기기에 설치된 한국어 음성을 써요. 음성이 없으면 소리가 어색하거나 안 들릴 수 있어요. (⚙ 설정 → 읽어주기 → 미리 듣기로 확인)
- iPhone·iPad(Safari)에서는 🔊를 직접 눌러 시작해야 소리가 나요. 화면이 꺼지면 읽기가 멈출 수 있어요.

- 이야기 글은 템플릿 기반이라 주제별 1편씩입니다. (그림만 AI가 장면에 맞춰 그려요.)
- AI 그림은 매번 결과가 달라요. 아기 얼굴이 닮게 나오는 정도도 사진마다 달라요. 마음에 안 들면 쪽마다 다시 그릴 수 있어요.
- 무료 사용량에는 분당 요청 한도가 있어서, 한도에 걸리면 잠시 쉬었다가 이어서 만들어요.
- 책은 사용 중인 브라우저/기기에만 저장됩니다. 브라우저 데이터를 지우면 책도 사라져요.
- 시크릿(비공개) 모드에서는 저장이 되지 않을 수 있어요.
- 무료 서비스 그림은 결과가 들쭉날쭉해요. 마음에 안 들면 쪽마다 다시 그릴 수 있어요.
- 폰트(Jua, Gowun Dodum)는 Google Fonts 에서 불러옵니다. 오프라인이면 기본 한글 글꼴로 보여요.
