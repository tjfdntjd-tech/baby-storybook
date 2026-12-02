/*
 * app.js — 화면 3개(목록 / 만들기 / 읽기)를 그리고 서로 이동시킵니다.
 *
 * 주소(#...)가 바뀔 때마다 알맞은 화면을 그려요.
 *   #/          → 책 목록
 *   #/new       → 새 동화책 만들기
 *   #/book/3    → 3번 책 읽기
 */

// 화면 설정창 아래에 표시돼요. 예전 파일이 캐시에 남아 있는지 확인할 때 쓰세요. (index.html 의 ?v11 와 맞춰요)
const APP_VERSION = 'v11';

const app = document.getElementById('app');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 화면을 바꿀 때 정리해야 하는 것들 (사진 주소, 키보드 이벤트)
let objectUrls = [];
let cleanupFns = [];

/* ---------- 작은 도우미 함수들 ---------- */

// HTML 요소를 만드는 도우미. 글자는 textContent 로 넣어서
// 아기 이름에 이상한 문자가 들어가도 안전해요.
// 사용법: el('button', { class: 'btn', onclick: fn }, '글자', 다른요소)
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'style') node.style.cssText = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(child));
  }
  return node;
}

// 저장된 그림은 Blob(파일) 이거나, 무료 서비스에서 파일을 못 받았을 때는 이미지 주소(글자)예요.
// 어느 쪽이든 <img> 에 넣을 수 있는 주소로 바꿔 줍니다.
function imageSrc(value) {
  return typeof value === 'string' ? value : photoUrl(value);
}

// Blob(사진 파일)을 화면에 보여줄 수 있는 주소로 바꿉니다. 화면을 떠날 때 자동으로 정리돼요.
function photoUrl(blob) {
  const url = URL.createObjectURL(blob);
  objectUrls.push(url);
  return url;
}

// 주제 색을 CSS 변수로 설정할 때 쓰는 style 문자열
function themeStyle(theme) {
  return `--accent:${theme.accent};--container:${theme.container};--on:${theme.on};`;
}

function toast(message, ms = 2600) {
  const node = document.getElementById('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), ms);
}

// 예상 못 한 오류가 나도 조용히 넘어가지 않고 화면 아래에 알려 줍니다.
window.addEventListener('error', (e) => toast(`오류: ${e.message}`, 9000));
window.addEventListener('unhandledrejection', (e) => {
  const reason = e.reason;
  if (reason && reason.name === 'AbortError') return; // 사용자가 멈춘 것은 오류가 아니에요.
  toast(`오류: ${(reason && reason.message) || reason}`, 9000);
});

// 삭제 확인 창을 띄우고, 사용자가 '삭제'를 누르면 true 를 돌려줍니다.
function confirmDelete(title) {
  const dialog = document.getElementById('confirm-dialog');
  document.getElementById('confirm-title').textContent = '이 동화책을 삭제할까요?';
  document.getElementById('confirm-body').textContent = title;
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
}

// 그림 설정 창을 엽니다. 창이 닫히면(저장/취소/지우기 무엇이든) onDone 을 호출해요.
function openSettings(onDone) {
  const dialog = document.getElementById('settings-dialog');
  const keyInput = document.getElementById('muse-key');
  const modelInput = document.getElementById('muse-model');
  const museFields = document.getElementById('muse-fields');
  const cfFields = document.getElementById('cf-fields');
  const cfUrl = document.getElementById('cf-url');
  const cfToken = document.getElementById('cf-token');
  const cfTest = document.getElementById('cf-test');
  const cfResult = document.getElementById('cf-test-result');
  const radios = [...dialog.querySelectorAll('input[name=provider]')];
  const testBtn = document.getElementById('muse-test');
  const testResult = document.getElementById('muse-test-result');

  const ttsFields = document.getElementById('tts-fields');
  const ttsVoice = document.getElementById('tts-voice');
  const ttsRate = document.getElementById('tts-rate');
  const ttsTest = document.getElementById('tts-test');
  const ttsNote = document.getElementById('tts-note');

  // 한국어 음성 목록을 채웁니다. (기기에 따라 조금 늦게 불러와져서 voiceschanged 때 다시 채워요.)
  const fillVoices = () => {
    const voices = getKoVoices();
    ttsVoice.replaceChildren(el('option', { value: '' }, '자동'), ...voices.map((v) => el('option', { value: v.name }, v.name)));
    ttsVoice.value = getTtsVoiceName();
    if (ttsVoice.value !== getTtsVoiceName()) ttsVoice.value = '';
    ttsNote.textContent = voices.length ? '' : '이 기기에서 한국어 음성을 찾지 못했어요. 기기 설정에서 한국어 음성을 설치하면 들려요.';
  };
  if (!ttsSupported) {
    ttsFields.hidden = true;
  } else {
    fillVoices();
    speechSynthesis.addEventListener('voiceschanged', fillVoices);
    ttsRate.value = [...ttsRate.options].reduce((best, o) => (Math.abs(o.value - getTtsRate()) < Math.abs(best - getTtsRate()) ? o.value : best), ttsRate.options[0].value);
    ttsTest.onclick = () => {
      setTtsVoiceName(ttsVoice.value); setTtsRate(parseFloat(ttsRate.value)); // 미리 듣기에 바로 적용 (취소해도 되돌리지 않아요)
      speakText('안녕, 아가야. 오늘도 동화책을 같이 읽어 볼까?');
    };
  }

  keyInput.value = getMuseKey();
  cfUrl.value = getCfUrl();
  cfToken.value = getCfToken();
  cfResult.textContent = '';
  modelInput.value = getMuseModel();
  testResult.textContent = '';
  document.getElementById('app-version').textContent = `앱 버전 ${APP_VERSION}`;

  // 지금 선택된 그림 서비스를 표시하고, API 키 칸은 Muse 일 때만 보여줘요.
  const showProvider = () => {
    const chosen = radios.find((r) => r.checked)?.value;
    museFields.hidden = chosen !== 'muse';
    cfFields.hidden = chosen !== 'cf';
  };
  radios.forEach((r) => { r.checked = r.value === getImageProvider(); r.onchange = showProvider; });
  showProvider();

  // "키 테스트": 저장하기 전에 지금 입력한 키가 되는지 확인해 볼 수 있어요.
  testBtn.onclick = async () => {
    testBtn.disabled = true;
    testResult.textContent = '확인하는 중…';
    const saveModel = getMuseModel();
    setMuseModel(modelInput.value.trim()); // 입력한 모델 이름으로 확인해 봅니다.
    const result = await testMuseKey(keyInput.value.trim());
    setMuseModel(saveModel);
    const notSaved = result.ok && keyInput.value.trim() !== getMuseKey();
    testResult.textContent = (result.ok ? '✅ ' : '❌ ') + result.message + (notSaved ? ' 아래 “저장”을 눌러야 적용돼요!' : '');
    testBtn.disabled = false;
  };

  cfTest.onclick = async () => {
    cfTest.disabled = true;
    cfResult.textContent = '확인하는 중…';
    const result = await testCfWorker(cfUrl.value.trim(), cfToken.value.trim());
    cfResult.textContent = (result.ok ? '✅ ' : '❌ ') + result.message + (result.ok && cfUrl.value.trim().replace(/\/+$/, '') !== getCfUrl() ? ' 아래 “저장”을 눌러야 적용돼요!' : '');
    cfTest.disabled = false;
  };

  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'save') {
      const chosen = radios.find((r) => r.checked)?.value || 'free';
      const url = cfUrl.value.trim();
      if (url && !/^https:\/\/.+/.test(url)) toast('Worker 주소는 https:// 로 시작해야 해요. 주소는 저장하지 않았어요.', 5000);
      else setCfUrl(url);
      setCfToken(cfToken.value.trim());
      setImageProvider(chosen);
      setMuseKey(keyInput.value.trim());
      setMuseModel(modelInput.value.trim());
      if (ttsSupported) { setTtsVoiceName(ttsVoice.value); setTtsRate(parseFloat(ttsRate.value)); }
      toast('저장했어요.');
    } else if (dialog.returnValue === 'clear') {
      setMuseKey('');
      setCfToken('');
      toast('API 키와 접속 암호를 지웠어요.');
    }
    if (ttsSupported) { stopSpeaking(); speechSynthesis.removeEventListener('voiceschanged', fillVoices); }
    keyInput.value = ''; // 키가 화면에 남아 있지 않게 비웁니다.
    cfToken.value = '';
    cfResult.textContent = '';
    testResult.textContent = '';
    if (onDone) onDone();
  }, { once: true });
  dialog.returnValue = 'cancel';
  dialog.showModal();
}

// 이미 만든 책에 그림을 넣기 전에 옵션을 묻습니다. → { usePhoto } 또는 취소하면 null
function askIllustOptions(hasPhoto) {
  const dialog = document.getElementById('illust-dialog');
  const check = document.getElementById('illust-usephoto');
  check.checked = false;
  const canUsePhoto = hasPhoto && getImageProvider() !== 'free'; // 무료 서비스는 사진을 참고하지 못해요.
  document.getElementById('illust-photo-label').hidden = !canUsePhoto;
  document.getElementById('illust-photo-note').hidden = !canUsePhoto;
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'start' ? { usePhoto: check.checked } : null);
    }, { once: true });
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
}

function formatDate(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/* ---------- 화면 1: 책 목록 ---------- */

async function renderLibrary() {
  const books = await listBooks();

  const header = el('header', { class: 'topbar' },
    el('h1', {}, '우리 아기 동화책'),
    books.length > 0 && el('a', { class: 'btn btn-primary', href: '#/new' }, '＋ 새 동화책'),
    el('button', { class: 'icon-btn', 'aria-label': '설정', title: '설정', onclick: () => openSettings() }, '⚙'),
  );

  let body;
  if (books.length === 0) {
    body = el('section', { class: 'empty' },
      el('div', { class: 'big', 'aria-hidden': 'true' }, '📖'),
      el('h2', {}, '아직 만든 동화책이 없어요'),
      el('p', {}, '아기 사진과 이름으로\n세상에 하나뿐인 동화책을 만들어 보세요.'),
      el('a', { class: 'btn btn-primary', href: '#/new' }, '새 동화책 만들기'),
    );
  } else {
    body = el('ul', { class: 'shelf' }, books.map((book) => {
      const theme = getTheme(book.themeId);
      const coverBlob = (book.images && book.images[0]) || book.photo; // 삽화가 있으면 삽화를 표지로
      const cover = coverBlob
        ? el('img', { src: imageSrc(coverBlob), alt: '' })
        : el('span', { 'aria-hidden': 'true' }, theme.emoji);
      return el('li', { class: 'book', style: themeStyle(theme) },
        el('a', { class: 'book-link', href: `#/book/${book.id}` },
          el('div', { class: 'book-cover' }, cover),
          el('div', { class: 'book-title' }, book.title),
          el('div', { class: 'book-date' }, formatDate(book.createdAt)),
        ),
        el('button', {
          class: 'book-delete', 'aria-label': `${book.title} 삭제`, title: '삭제',
          onclick: async () => {
            if (await confirmDelete(book.title)) {
              await deleteBook(book.id);
              renderRoute();
            }
          },
        }, '🗑'),
      );
    }));
  }

  app.replaceChildren(el('div', { class: 'screen' }, header, body));
}

/* ---------- 화면 2: 새 동화책 만들기 ---------- */

function renderCreate() {
  let photoBlob = null;      // 줄여 놓은 사진 (없으면 null)
  let selectedTheme = THEMES[0].id;
  let selectedSex = 'boy';   // 아기 성별 ('boy' | 'girl')

  const nameInput = el('input', { type: 'text', id: 'baby-name', placeholder: '예) 지우', maxlength: '20', autocomplete: 'off', required: true });
  const todayStr = new Date().toISOString().slice(0, 10);
  const birthdayInput = el('input', { type: 'date', id: 'birthday', max: todayStr, required: true });
  const errorText = el('p', { class: 'error', role: 'alert' });
  const submitBtn = el('button', { class: 'btn btn-primary', type: 'submit', style: 'min-height:54px;font-size:1.1rem' }, '동화책 만들기');

  // 사진 미리보기와 선택 버튼
  const preview = el('div', { class: 'photo-preview', 'aria-hidden': 'true' }, '👶');
  const fileInput = el('input', { type: 'file', accept: 'image/*', class: 'sr-only', id: 'photo-input' });
  const pickBtn = el('label', { class: 'btn btn-outline', for: 'photo-input', tabindex: '0' }, '사진 선택');
  pickBtn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  const removeBtn = el('button', { class: 'btn btn-text', type: 'button', hidden: true, onclick: () => setPhoto(null) }, '사진 빼기');

  function setPhoto(blob) {
    photoBlob = blob;
    syncAi();
    if (blob) {
      preview.replaceChildren(el('img', { src: photoUrl(blob), alt: '' }));
      preview.classList.add('has-photo');
      pickBtn.textContent = '사진 바꾸기';
    } else {
      preview.replaceChildren('👶');
      preview.classList.remove('has-photo');
      pickBtn.textContent = '사진 선택';
      fileInput.value = '';
    }
    removeBtn.hidden = !blob;
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    errorText.textContent = '';
    try {
      setPhoto(await shrinkPhoto(file));
    } catch {
      errorText.textContent = '사진을 가져오지 못했어요. 다른 사진으로 다시 시도해 주세요.';
    }
  });

  // AI 그림 옵션 (API 키가 있을 때만 켤 수 있어요)
  const aiCheck = el('input', { type: 'checkbox', id: 'ai-on', onchange: () => syncAi() });
  const aiPhoto = el('input', { type: 'checkbox', id: 'ai-photo' });
  const aiPhotoLabel = el('label', { class: 'check' }, aiPhoto, '아기 사진을 참고해서 그리기');
  const aiNote = el('p', { class: 'hint' }, '참고하면 아기 사진이 Meta(api.meta.ai)로 전송돼요. 데이터 사용 방식은 Meta 약관을 확인해 주세요.');
  const keyLine = el('p', { class: 'hint' });
  const keyBtn = el('button', { class: 'link-btn', type: 'button', onclick: () => openSettings(syncAi) }, '그림 설정');
  function syncAi() {
    const ready = isIllustrationReady();
    const free = getImageProvider() === 'free';
    aiCheck.disabled = !ready;
    if (!ready) aiCheck.checked = false;
    const provider = getImageProvider();
    keyLine.textContent = free ? '무료 서비스(Pollinations)로 그려요. 한 장에 15~30초쯤 걸려요.'
      : provider === 'cf' ? (ready ? 'Cloudflare 무료 중계로 그려요. 하루 사용량 한도가 있어요.' : '그림을 만들려면 ⚙ 설정에 Worker 주소를 넣거나 다른 서비스를 골라 주세요.')
      : ready ? 'Meta Muse API 키가 저장돼 있어요.' : '그림을 만들려면 Meta Muse API 키를 넣거나 다른 서비스를 골라 주세요.';
    keyBtn.textContent = '그림 설정';
    aiPhotoLabel.hidden = aiNote.hidden = !(aiCheck.checked && photoBlob && !free);
  }

  // 주제 선택 카드 (라디오 버튼)
  const themeCards = THEMES.map((theme, index) =>
    el('label', { class: 'theme-opt', style: `--a:${theme.accent};--c:${theme.container};` },
      el('input', {
        type: 'radio', name: 'theme', value: theme.id, checked: index === 0,
        onchange: () => { selectedTheme = theme.id; },
      }),
      el('div', { class: 'theme-card' },
        el('div', { class: 'emoji', 'aria-hidden': 'true' }, theme.emoji),
        el('div', {}, el('b', {}, theme.label), el('span', { class: 'd' }, theme.desc)),
      ),
    ));

  const form = el('form', { class: 'form', novalidate: true },
    el('div', { class: 'field' }, el('label', { for: 'baby-name' }, '아기 이름'), nameInput),
    el('div', { class: 'field' }, el('label', { for: 'birthday' }, '생일'), birthdayInput),
    el('div', { class: 'field' },
      el('span', { class: 'label' }, '아기 성별'),
      el('div', { class: 'sex-pick', role: 'radiogroup' },
        ...[['boy', '남아'], ['girl', '여아']].map(([value, label], i) =>
          el('label', { class: 'check' },
            el('input', { type: 'radio', name: 'baby-sex', value, checked: i === 0,
              onchange: () => { selectedSex = value; } }),
            ` ${label}`))),
    ),
    el('div', { class: 'field' },
      el('span', { class: 'label' }, '아기 사진 (선택)'),
      el('div', { class: 'photo-pick' }, preview,
        el('div', { class: 'photo-side' }, fileInput, pickBtn, removeBtn,
          el('p', { class: 'hint' }, '선택한 사진이 표지와 매 페이지의 장면 속에 나와요. 사진은 이 기기 안에만 저장돼요.'))),
    ),
    el('fieldset', {}, el('legend', {}, '이야기 주제'), el('div', { class: 'themes' }, themeCards)),
    el('div', { class: 'field' },
      el('span', { class: 'label' }, '그림 (선택)'),
      el('div', { class: 'ai-box' },
        el('label', { class: 'check' }, aiCheck, 'AI로 장면마다 그림 만들기'),
        aiPhotoLabel, aiNote, keyLine, keyBtn)),
    errorText,
    submitBtn,
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) { errorText.textContent = '아기 이름을 입력해 주세요.'; nameInput.focus(); return; }
    if (!birthdayInput.value) { errorText.textContent = '생일을 선택해 주세요.'; birthdayInput.focus(); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = '만드는 중…';
    try {
      const ageText = makeAgeText(birthdayInput.value);
      const story = buildStory(name, ageText, selectedTheme);
      const useAi = aiCheck.checked && isIllustrationReady();
      const newBook = {
        title: story.title, babyName: name, babySex: selectedSex, themeId: selectedTheme, ageText,
        createdAt: Date.now(), photo: photoBlob, pages: story.pages,
        images: new Array(story.pages.length + 1).fill(null), // 삽화 칸 (0 = 표지)
      };
      if (useAi) newBook.illust = { usePhoto: aiPhoto.checked && !!photoBlob && getImageProvider() !== 'free' };
      const id = await addBook(newBook);
      if (useAi) pendingIllustStart = id; // 읽기 화면이 열리면 그림 만들기를 바로 시작해요.
      location.hash = `#/book/${id}`;
      toast('동화책이 만들어졌어요!');
    } catch {
      errorText.textContent = '저장하지 못했어요. 브라우저의 저장 공간 설정을 확인해 주세요.';
      submitBtn.disabled = false;
      submitBtn.textContent = '동화책 만들기';
    }
  });

  app.replaceChildren(el('div', { class: 'screen' },
    el('header', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: '#/', 'aria-label': '뒤로' }, '←'),
      el('h2', {}, '새 동화책 만들기'),
      el('span', { style: 'width:46px' }),
    ),
    form,
  ));
  syncAi();
  nameInput.focus();
}

/* ---------- 화면 3: 읽기 ---------- */

// 책 전체를 글로 만들어 공유할 때 쓰는 문장
function bookToText(book) {
  return [book.title, '', ...book.pages.map((p) => p.text), '', '— 우리 아기 동화책'].join('\n');
}

// 공유: 되는 기기에서는 공유 창(사진 포함), 안 되면 글을 복사합니다.
async function shareBook(book, coverBlob) {
  const text = bookToText(book);
  try {
    if (navigator.share) {
      const data = { title: book.title, text };
      if (coverBlob && typeof coverBlob !== 'string') { // 주소(글자)로만 저장된 그림은 파일로 공유할 수 없어요.
        const file = new File([coverBlob], 'cover.jpg', { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) data.files = [file];
      }
      await navigator.share(data);
      return;
    }
    await navigator.clipboard.writeText(text);
    toast('동화 글을 복사했어요. 원하는 곳에 붙여 넣어 보세요.');
  } catch (err) {
    if (err && err.name === 'AbortError') return; // 사용자가 공유 창을 그냥 닫은 경우
    toast('공유하지 못했어요. 다시 시도해 주세요.');
  }
}

// 만들기 직후 그림 생성을 자동으로 시작할 책 id
let pendingIllustStart = null;

async function renderReader(id) {
  const book = await getBook(id);
  if (!book) { location.hash = '#/'; return; }
  const theme = getTheme(book.themeId);
  const photo = book.photo ? photoUrl(book.photo) : null;

  const total = book.pages.length + 1;                  // 표지 + 본문
  const images = Array.from({ length: total }, (_, i) => (book.images && book.images[i]) || null); // 삽화
  let illust = book.illust || null;                     // 이 책의 그림 설정 (없으면 아직 그림 안 만든 책)
  const frames = [];                                    // 쪽마다의 사진 액자 요소
  const redrawBtns = [];                                // 쪽마다의 "다시 그리기" 버튼

  // 액자 안을 그립니다: 삽화 > 아기 사진 > 이모지 순서로 보여줘요.
  function paintFrame(i) {
    const inner = frames[i].querySelector('.inner');
    if (images[i]) {
      inner.replaceChildren(el('img', { src: imageSrc(images[i]), alt: i === 0 ? `${book.title} 표지 그림` : book.pages[i - 1].scene }));
    } else if (photo) {
      inner.replaceChildren(el('img', { src: photo, alt: `${book.babyName}의 사진` }));
    } else {
      inner.replaceChildren(el('span', { 'aria-hidden': 'true' }, theme.emoji));
    }
  }
  const makeFrame = (i, extraClass = '') => {
    frames[i] = el('div', { class: `frame ${extraClass}` }, el('div', { class: 'inner' }));
    paintFrame(i);
    return frames[i];
  };
  const makeRedraw = (i) => {
    redrawBtns[i] = el('button', { class: 'btn btn-outline redraw', type: 'button', hidden: !illust, onclick: () => generate([i]) }, '🎨 이 장면 다시 그리기');
    return redrawBtns[i];
  };

  // 표지 + 본문 10쪽
  const spreads = [
    el('section', { class: 'spread', 'aria-label': '표지' },
      el('div', { class: 'page' },
        makeFrame(0, 'cover-frame'),
        el('h2', { class: 'cover-title' }, book.title),
        el('p', { class: 'cover-sub' }, `${book.babyName} · ${book.ageText}`),
        makeRedraw(0))),
    ...book.pages.map((page, i) => el('section', { class: 'spread', 'aria-label': `${i + 1}쪽` },
      el('div', { class: 'page' },
        el('span', { class: 'chip' }, page.scene),
        makeFrame(i + 1),
        el('p', { class: 'story' }, page.text),
        makeRedraw(i + 1)))),
  ];

  /* --- 그림 만들기 --- */
  const genText = el('span');
  const stopBtn = el('button', { class: 'btn btn-outline', type: 'button', hidden: true, onclick: () => running && running.abort() }, '멈추기');
  const genBar = el('div', { class: 'gen-bar', role: 'status', 'aria-live': 'polite' }, genText, stopBtn);
  let running = null; // 진행 중이면 AbortController
  let hideTimer = null;

  function showStatus(text, { stoppable = false, autoHide = false } = {}) {
    clearTimeout(hideTimer);
    genText.textContent = text;
    stopBtn.hidden = !stoppable;
    genBar.classList.add('show');
    if (autoHide) hideTimer = setTimeout(() => genBar.classList.remove('show'), 6000);
  }

  // indices 에 적힌 쪽(0 = 표지)의 그림을 차례로 만듭니다. 표지를 먼저 만들어 다른 쪽의 참고 그림으로 써요.
  async function generate(indices) {
    if (running) return;
    if (!isIllustrationReady()) { openSettings(() => { if (isIllustrationReady()) generate(indices); }); return; }
    const controller = new AbortController();
    running = controller;
    cleanupFns.push(() => controller.abort()); // 화면을 떠나면 멈춥니다. (만든 그림은 이미 저장돼 있어요.)
    const provider = getImageProvider();
    const usePhoto = provider !== 'free' && !!(illust && illust.usePhoto && book.photo);
    let made = 0;
    let failed = 0;
    let reason = '';

    for (const [n, i] of indices.entries()) {
      if (controller.signal.aborted) break;
      const slowNote = provider === 'free' ? ' · 한 장에 15~30초 걸려요' : '';
      showStatus(`그림 만드는 중 ${n + 1} / ${indices.length}${slowNote} · 이 화면을 떠나면 멈춰요`, { stoppable: true });
      frames[i].classList.add('busy');
      try {
        const refs = usePhoto ? [book.photo] : [];
        // 표지 그림(파일)이 있으면 다른 쪽의 참고 그림으로 씁니다. (무료 Pollinations 제외, 주소로만 저장된 그림은 제외)
        const coverRef = provider !== 'free' && i !== 0 && images[0] && typeof images[0] !== 'string' ? images[0] : null;
        if (coverRef) refs.push(coverRef);
        const prompt = provider === 'free' ? freePrompt(book, i)
          : i === 0 ? coverPrompt(book, usePhoto) : pagePrompt(book, i - 1, usePhoto, !!coverRef);
        const blob = await generateIllustration({ prompt, refs, signal: controller.signal });
        images[i] = blob;
        await saveIllustration(book.id, i, blob, total);
        if (controller.signal.aborted) break;
        paintFrame(i);
        made += 1;
      } catch (err) {
        if (controller.signal.aborted || err.name === 'AbortError') break;
        failed += 1;
        reason = friendlyError(err);
        if (err.kind === 'auth' || err.kind === 'quota') break; // 계속해도 실패할 가능성이 커서 멈춰요.
      }
      frames[i].classList.remove('busy');
    }

    frames.forEach((f) => f.classList.remove('busy'));
    running = null;
    if (controller.signal.aborted) { showStatus('멈췄어요. 🎨를 누르면 이어서 만들어요.', { autoHide: true }); return; }
    if (failed > 0) showStatus(`${made}장 만들었고 ${failed}장은 못 만들었어요. ${reason} 🎨를 누르면 이어서 만들어요.`);
    else { showStatus('그림이 모두 준비됐어요!', { autoHide: true }); }
  }

  // 위쪽 🎨 버튼: 아직 그림이 없는 쪽만 이어서 만듭니다.
  async function onPaintClick() {
    if (running) { toast('그림을 만드는 중이에요.'); return; }
    if (!isIllustrationReady()) toast('먼저 그림 서비스를 설정해 주세요.');
    if (!isIllustrationReady()) { openSettings(() => { if (isIllustrationReady()) onPaintClick(); }); return; }
    if (!illust) {
      const choice = await askIllustOptions(!!book.photo);
      if (!choice) return;
      illust = { usePhoto: choice.usePhoto };
      await saveIllustSettings(book.id, illust);
      redrawBtns.forEach((b) => { b.hidden = false; });
    }
    const missing = images.map((img, i) => (img ? -1 : i)).filter((i) => i >= 0);
    if (missing.length === 0) { toast('모든 쪽에 그림이 있어요. 쪽마다 “다시 그리기”로 바꿀 수 있어요.'); return; }
    generate(missing);
  }

  /* --- 넘기기 --- */
  const track = el('div', { class: 'track', tabindex: '0', role: 'group', 'aria-label': '동화책 페이지' }, spreads);
  const counter = el('span', { class: 'page-count' });
  const prevBtn = el('button', { class: 'btn btn-outline', onclick: () => goTo(current() - 1) }, '← 이전');
  const nextBtn = el('button', { class: 'btn btn-primary', onclick: () => goTo(current() + 1) }, '다음 →');

  // 지금 보고 있는 페이지 번호 (0 = 표지). 화면이 아직 안 그려졌으면 0 으로 봅니다.
  const current = () => (track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0);
  function goTo(index) {
    const target = Math.max(0, Math.min(total - 1, index));
    track.scrollTo({ left: target * track.clientWidth, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
  }
  function updateNav() {
    const i = current();
    counter.textContent = i === 0 ? '표지' : `${i} / ${total - 1} 쪽`;
    prevBtn.disabled = i <= 0;
    nextBtn.disabled = i >= total - 1;
  }

  /* --- 읽어주기 (음성 낭독) --- */
  // 현재 쪽부터 끝까지 한 쪽씩 읽으며 자동으로 넘어가요. 읽는 중에 직접 넘기면 그 쪽부터 다시 읽어요.
  let reading = false;     // 읽어주기 켜짐
  let readingIndex = -1;   // 지금 읽고 있는 쪽
  let readSettleTimer = null;
  const readBtn = el('button', { class: 'icon-btn', 'aria-label': '읽어주기', title: '읽어주기', hidden: !ttsSupported, onclick: () => (reading ? stopReading() : startReading(current())) }, '🔊');
  const textOf = (i) => (i === 0 ? `${book.title}. ${book.babyName}, ${book.ageText}.` : book.pages[i - 1].text);

  function setReading(on) {
    reading = on;
    readBtn.textContent = on ? '⏹' : '🔊';
    readBtn.setAttribute('aria-label', on ? '읽어주기 멈추기' : '읽어주기');
    readBtn.title = readBtn.getAttribute('aria-label');
  }
  function stopReading() {
    clearTimeout(readSettleTimer);
    stopSpeaking();
    setReading(false);
    readingIndex = -1;
  }
  function startReading(i) {
    if (!ttsSupported) return;
    if (!getKoVoices().length && speechSynthesis.getVoices().length) toast('한국어 음성이 없으면 소리가 어색하거나 안 들릴 수 있어요. ⚙ 설정을 확인해 주세요.', 4500);
    setReading(true);
    readingIndex = i;
    if (current() !== i) goTo(i);
    speakText(textOf(i), {
      onend: () => {
        if (!reading || readingIndex !== i) return;
        if (i >= total - 1) { stopReading(); return; } // 마지막 쪽까지 읽었어요.
        setTimeout(() => { if (reading && readingIndex === i) startReading(i + 1); }, 700); // 쪽 사이에 잠깐 쉬어요.
      },
      onerror: () => { stopReading(); toast('읽어주지 못했어요. 기기의 음성 설정을 확인해 주세요.'); },
    });
  }
  cleanupFns.push(() => { reading = false; stopSpeaking(); clearTimeout(readSettleTimer); }); // 화면을 떠나면 멈춰요.

  let ticking = false;
  track.addEventListener('scroll', () => {
    if (reading) { // 직접 넘겼다면, 스크롤이 멈춘 뒤 그 쪽부터 다시 읽어요.
      clearTimeout(readSettleTimer);
      readSettleTimer = setTimeout(() => { if (reading && current() !== readingIndex) startReading(current()); }, 350);
    }
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; updateNav(); });
  });

  // 키보드 좌우 화살표로도 넘길 수 있어요.
  const onKey = (e) => {
    if (e.target.closest && e.target.closest('input, textarea, dialog')) return;
    if (e.key === 'ArrowRight') goTo(current() + 1);
    if (e.key === 'ArrowLeft') goTo(current() - 1);
  };
  document.addEventListener('keydown', onKey);
  cleanupFns.push(() => document.removeEventListener('keydown', onKey));

  // 창 크기가 바뀌어도 보고 있던 페이지를 유지합니다.
  let lastIndex = 0;
  track.addEventListener('scroll', () => { lastIndex = current(); });
  const onResize = () => { track.scrollTo({ left: lastIndex * track.clientWidth, behavior: 'auto' }); };
  window.addEventListener('resize', onResize);
  cleanupFns.push(() => window.removeEventListener('resize', onResize));

  const reader = el('div', { class: 'reader', style: themeStyle(theme) },
    el('header', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: '#/', 'aria-label': '뒤로' }, '←'),
      el('h2', {}, book.title),
      readBtn,
      el('button', { class: 'icon-btn', 'aria-label': 'AI 그림 만들기', title: 'AI 그림 만들기', onclick: onPaintClick }, '🎨'),
      el('button', { class: 'icon-btn', 'aria-label': '공유하기', title: '공유하기', onclick: () => shareBook(book, images[0] || book.photo) }, '⤴'),
    ),
    genBar,
    track,
    el('nav', { class: 'reader-nav', 'aria-label': '페이지 넘기기' }, prevBtn, counter, nextBtn),
  );
  app.replaceChildren(reader);
  updateNav();
  track.focus({ preventScroll: true });

  // 방금 만든 책이면 그림 만들기를 바로 시작합니다.
  if (pendingIllustStart === book.id) {
    pendingIllustStart = null;
    if (illust) generate(images.map((_, i) => i));
  }
}

/* ---------- 주소에 따라 화면 고르기 ---------- */

async function renderRoute() {
  // 이전 화면에서 쓰던 것들을 정리합니다.
  objectUrls.forEach((u) => URL.revokeObjectURL(u));
  objectUrls = [];
  cleanupFns.forEach((fn) => fn());
  cleanupFns = [];
  window.scrollTo(0, 0);

  const hash = location.hash || '#/';
  try {
    const bookMatch = hash.match(/^#\/book\/(\d+)$/);
    if (bookMatch) await renderReader(Number(bookMatch[1]));
    else if (hash === '#/new') renderCreate();
    else await renderLibrary();
  } catch (err) {
    console.error(err);
    app.replaceChildren(el('div', { class: 'screen' }, el('section', { class: 'empty' },
      el('div', { class: 'big', 'aria-hidden': 'true' }, '😢'),
      el('h2', {}, '책장을 열지 못했어요'),
      el('p', {}, '브라우저의 저장 공간(IndexedDB)을 사용할 수 없어요.\n시크릿 모드라면 일반 창에서 열어 주세요.'),
    )));
  }
}

window.addEventListener('hashchange', renderRoute);
renderRoute();
