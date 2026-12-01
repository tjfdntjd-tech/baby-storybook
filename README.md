# 우리 아기 동화책 (웹)

아기 사진과 이름으로 세상에 하나뿐인 동화책을 만드는 웹앱입니다.
안드로이드 앱(v2)을 웹으로 옮긴 버전이에요. 서버도, API 키도, 빌드 과정도 없는 순수 HTML/CSS/JavaScript 입니다.

## 기능

- 아기 이름 · 생일 · 사진(선택) · 주제 4가지(백일 / 첫돌 / 잠자리 / 동물 친구 모험)로 동화책 만들기
- 이름과 나이(생후 N개월)가 이야기에 들어가고, 이름 받침에 맞게 조사가 바뀝니다 (지우는 / 민준은)
- 표지 + 본문 10쪽, 매 페이지에 아기 사진 액자와 장면 제목 칩
- 좌우 스와이프, 이전/다음 버튼, 키보드 ←/→ 로 넘기기
- 만든 책은 브라우저(IndexedDB)에 저장 — 새로고침해도 남아요
- 공유: 휴대폰에서는 공유 창(표지 사진 포함), PC에서는 글 복사
- (선택) **Gemini AI 그림**: 표지와 장면마다 이야기에 맞는 삽화를 만들어 줘요. 아래 "AI 그림" 참고
- AI 그림을 켜지 않으면 사진은 이 기기 밖으로 나가지 않아요

## 폴더 구성

```
index.html        화면 틀
css/style.css     디자인
js/stories.js     동화 템플릿 + 이야기 만들기 (LLM 연동은 여기 buildStory 만 교체)
js/db.js          IndexedDB 저장소
js/gemini.js      Gemini 이미지 API 호출 + 그림 주문서(프롬프트)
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

## AI 그림 (Gemini)

1. [Google AI Studio](https://aistudio.google.com/apikey)에서 API 키를 만듭니다.
2. 앱 목록 화면의 ⚙ 버튼에서 키를 붙여 넣고 저장합니다.
3. 새 동화책을 만들 때 "Gemini로 장면마다 그림 만들기"를 켜면 표지 → 본문 순서로 그려요.
   이미 만든 책은 읽기 화면의 🎨 버튼으로 그림을 넣을 수 있고, 쪽마다 "다시 그리기"도 돼요.

**꼭 지켜 주세요**

- API 키를 코드나 GitHub 저장소에 적지 마세요. 키는 이 브라우저(localStorage)에만 저장되고, 요청은 브라우저에서 Google로 바로 가요.
- Google AI Studio / Cloud 콘솔에서 키의 **웹사이트 제한**(HTTP 리퍼러)을 `https://<내아이디>.github.io/*` 로 걸고, **사용량 한도·예산 알림**을 설정해 두세요.
- "아기 사진을 참고해서 그리기"를 켜면 아기 사진이 Google로 전송돼요. 무료 요금제의 데이터 사용 방식은 Google 약관을 확인하세요.
- 다른 사람(가족 등)이 키 없이 쓰게 하려면 서버(예: Cloudflare Workers)에 키를 숨기는 중계가 필요해요. 정적 사이트만으로는 키를 숨길 수 없어요.
- 이미지 모델은 **무료 요금제에서 한도가 0**일 수 있어요(`limit: 0` 오류). 그럴 땐 Google AI Studio에서 결제를 켜거나, 모델 이름을 바꿔 보세요. 모델마다 다르니 Google 가격 페이지를 확인하세요.
- 모델 이름은 ⚙ → 고급에서 바꿀 수 있어요. 기본값은 `gemini-nano-banana-2.1` 입니다. Google이 모델 이름을 바꾸면 여기만 고치면 돼요.

## 알려진 한계

- 이야기 글은 템플릿 기반이라 주제별 1편씩입니다. (그림만 AI가 장면에 맞춰 그려요.)
- AI 그림은 매번 결과가 달라요. 아기 얼굴이 닮게 나오는 정도도 사진마다 달라요. 마음에 안 들면 쪽마다 다시 그릴 수 있어요.
- 무료 사용량에는 분당 요청 한도가 있어서, 한도에 걸리면 잠시 쉬었다가 이어서 만들어요.
- 책은 사용 중인 브라우저/기기에만 저장됩니다. 브라우저 데이터를 지우면 책도 사라져요.
- 시크릿(비공개) 모드에서는 저장이 되지 않을 수 있어요.
- 폰트(Jua, Gowun Dodum)는 Google Fonts 에서 불러옵니다. 오프라인이면 기본 한글 글꼴로 보여요.
