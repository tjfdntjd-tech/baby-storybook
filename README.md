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
- 사진은 이 기기 밖으로 나가지 않아요 (서버로 전송 없음)

## 폴더 구성

```
index.html        화면 틀
css/style.css     디자인
js/stories.js     동화 템플릿 + 이야기 만들기 (LLM 연동은 여기 buildStory 만 교체)
js/db.js          IndexedDB 저장소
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

## 알려진 한계

- 이야기는 템플릿 기반이라 주제별 1편씩입니다. 사진 내용을 읽어 장면을 맞추지는 않아요.
- 책은 사용 중인 브라우저/기기에만 저장됩니다. 브라우저 데이터를 지우면 책도 사라져요.
- 시크릿(비공개) 모드에서는 저장이 되지 않을 수 있어요.
- 폰트(Jua, Gowun Dodum)는 Google Fonts 에서 불러옵니다. 오프라인이면 기본 한글 글꼴로 보여요.
