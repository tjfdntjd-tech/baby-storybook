/*
 * illust.js — 동화 삽화 만들기 (Cloudflare 무료 중계 · Meta Muse Image · 무료 Pollinations)
 *
 * 이 사이트에는 서버가 없어서, 사용자가 직접 넣은 API 키를 브라우저(localStorage)에만
 * 저장하고, 브라우저가 Meta Model API(api.meta.ai)로 바로 요청을 보냅니다.
 * ⚠️ API 키를 코드나 GitHub 저장소에 절대 적지 마세요. (공개 저장소에 올리면 누구나 쓸 수 있게 돼요.)
 */

const MUSE_KEY_STORAGE = 'baby-storybook.museKey';
const MUSE_MODEL_STORAGE = 'baby-storybook.museModel';
const MUSE_DEFAULT_MODEL = 'muse-image-1.0';
const MUSE_BASE = 'https://api.meta.ai/v1'; // OpenAI Images API 와 같은 모양의 주소예요.

// 예전 버전(Gemini)에 저장돼 있던 키와 설정은 이 브라우저에서 지웁니다.
try {
  localStorage.removeItem('baby-storybook.geminiKey');
  localStorage.removeItem('baby-storybook.geminiModel');
  if (localStorage.getItem('baby-storybook.provider') === 'gemini') localStorage.removeItem('baby-storybook.provider');
} catch { /* 저장 공간을 못 쓰는 브라우저면 무시 */ }

/* ---------- 키와 모델 이름 저장 ---------- */

function getMuseKey() {
  try { return localStorage.getItem(MUSE_KEY_STORAGE) || ''; } catch { return ''; }
}
function setMuseKey(key) {
  try {
    if (key) localStorage.setItem(MUSE_KEY_STORAGE, key);
    else localStorage.removeItem(MUSE_KEY_STORAGE);
  } catch { /* 저장 공간을 못 쓰는 브라우저면 무시 */ }
}
function getMuseModel() {
  try { return localStorage.getItem(MUSE_MODEL_STORAGE) || MUSE_DEFAULT_MODEL; } catch { return MUSE_DEFAULT_MODEL; }
}
function setMuseModel(model) {
  try {
    if (model && model !== MUSE_DEFAULT_MODEL) localStorage.setItem(MUSE_MODEL_STORAGE, model);
    else localStorage.removeItem(MUSE_MODEL_STORAGE);
  } catch { /* 무시 */ }
}

/* ---------- Cloudflare 중계(Worker) 주소와 접속 암호 ---------- */
// worker/worker.js 를 내 Cloudflare 계정에 올리면 나오는 주소예요. (키가 아니라서 노출돼도 괜찮지만, 접속 암호를 걸어 두면 더 안전해요.)
const CF_URL_STORAGE = 'baby-storybook.cfUrl';
const CF_TOKEN_STORAGE = 'baby-storybook.cfToken';

function getCfUrl() {
  try { return localStorage.getItem(CF_URL_STORAGE) || ''; } catch { return ''; }
}
function setCfUrl(url) {
  try {
    if (url) localStorage.setItem(CF_URL_STORAGE, url.replace(/\/+$/, ''));
    else localStorage.removeItem(CF_URL_STORAGE);
  } catch { /* 무시 */ }
}
function getCfToken() {
  try { return localStorage.getItem(CF_TOKEN_STORAGE) || ''; } catch { return ''; }
}
function setCfToken(token) {
  try {
    if (token) localStorage.setItem(CF_TOKEN_STORAGE, token);
    else localStorage.removeItem(CF_TOKEN_STORAGE);
  } catch { /* 무시 */ }
}

/* ---------- 그림 서비스 선택 ---------- */
// 'cf' = Cloudflare 무료 중계(아기 사진 참고 가능) / 'muse' = Meta Muse Image(API 키 필요, 유료)
// 'free' = Pollinations(키 필요 없음, 무료, 사진 참고 불가)
const PROVIDER_STORAGE = 'baby-storybook.provider';

function getImageProvider() {
  let saved = '';
  try { saved = localStorage.getItem(PROVIDER_STORAGE) || ''; } catch { /* 무시 */ }
  if (saved === 'cf' || saved === 'muse' || saved === 'free') return saved;
  if (getCfUrl()) return 'cf';          // 고른 적이 없으면: 중계 주소가 있으면 Cloudflare,
  return getMuseKey() ? 'muse' : 'free'; // 키가 있으면 Muse, 아무것도 없으면 무료
}
function setImageProvider(provider) {
  try { localStorage.setItem(PROVIDER_STORAGE, provider); } catch { /* 무시 */ }
}
// 지금 설정으로 그림을 만들 준비가 됐는지
function isIllustrationReady() {
  const provider = getImageProvider();
  if (provider === 'free') return true;
  return provider === 'cf' ? !!getCfUrl() : !!getMuseKey();
}

/* ---------- 이미지 도우미 ---------- */

// 사진을 가로세로 최대 maxSize px 의 JPEG 로 줄입니다. (저장 공간·전송량 절약)
async function shrinkPhoto(file, maxSize = 1280) {
  const bitmap = await createImageBitmap(file); // 휴대폰 사진의 회전 정보도 자동으로 반영돼요.
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('변환 실패'))), 'image/jpeg', 0.85);
  });
}

// Blob → base64 글자 (API 로 보낼 때 필요해요)
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// base64 글자 → Blob
function base64ToBlob(base64, mime) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

/* ---------- 오류 ---------- */

// kind: 'auth'(키 문제) | 'quota'(요청 한도·크레딧) | 'server'(서비스 쪽 문제) | 'blocked'(그림이 안 나옴) | 'network' | 'other'
// detail: 서비스가 보내 준 실제 오류 문장 (원인을 찾을 때 가장 중요해요)
class MuseError extends Error {
  constructor(kind, message, detail = '') {
    super(message);
    this.kind = kind;
    this.detail = detail;
  }
}

function friendlyError(err) {
  const base = friendlyBase(err);
  return err.detail ? `${base} (서비스 응답: ${err.detail})` : base;
}
function friendlyBase(err) {
  const cf = getImageProvider() === 'cf';
  if (err.kind === 'quota' && err.permanent) {
    return '크레딧이 부족하거나 결제 설정이 필요한 것 같아요. dev.meta.ai 에서 사용량과 결제 상태를 확인해 주세요.';
  }
  switch (err.kind) {
    case 'auth': return cf ? '접속 암호나 허용 사이트(ALLOWED_ORIGIN) 설정을 확인해 주세요.' : 'API 키를 확인해 주세요. 키가 틀렸거나 사용할 수 없는 상태예요.';
    case 'quota': return cf ? '오늘 무료 사용량을 다 썼거나 서버가 혼잡해요. 잠시 뒤나 내일(한국 시간 오전 9시 이후) 이어서 만들어 보세요.' : '요청이 너무 많아요. 잠시 뒤에 이어서 만들어 보세요.';
    case 'server': return '그림 서버가 바빠요. 잠시 뒤에 다시 시도해 주세요.';
    case 'blocked': return '이 장면은 그림이 만들어지지 않았어요. 다시 그리기를 눌러 보세요.';
    case 'network': return cf ? 'Worker에 연결하지 못했어요. 주소가 맞는지, ALLOWED_ORIGIN 이 이 사이트 주소와 같은지 확인해 주세요.' : '서비스에 연결하지 못했어요. 인터넷 연결이나 광고 차단 확장 프로그램, 브라우저 보안(CORS) 설정을 확인해 주세요.';
    default: return '그림을 만들지 못했어요. 다시 시도해 주세요.';
  }
}

/* ---------- 프롬프트(그림 주문서) ---------- */

const ART_STYLE =
  "Soft pastel watercolor children's picture-book illustration, gentle rounded shapes, warm and cozy colors, " +
  'square composition. Absolutely no text, letters, captions, speech bubbles or watermarks in the image.';

// 아기 주인공을 어떻게 그릴지 설명하는 문장
function characterLine(book, usePhoto, hasCoverRef) {
  const lines = [];
  if (usePhoto) {
    lines.push('Reference image 1 is a photo of the baby protagonist. Draw the baby as a cute illustrated character ' +
      'that resembles this baby (hair, face shape, skin tone), NOT photorealistic.');
  } else {
    lines.push('The protagonist is a cute illustrated baby, fully clothed, with a friendly round face.');
  }
  if (hasCoverRef) {
    const n = usePhoto ? 2 : 1;
    lines.push(`Reference image ${n} is the book's cover illustration. Keep the baby's look, outfit and the art style consistent with it.`);
  }
  return lines.join(' ');
}

// 표지 그림 주문서
function coverPrompt(book, usePhoto) {
  const theme = getTheme(book.themeId);
  return [
    ART_STYLE,
    `Book cover illustration for a children's story called "${book.title}" (do not draw the title).`,
    `Theme: ${theme.label}. Show the baby protagonist happy and centered, with a few cheerful motifs of the story.`,
    characterLine(book, usePhoto, false),
  ].join('\n');
}

// 본문 한 쪽의 그림 주문서 (pageIndex: 0 = 본문 첫 쪽)
function pagePrompt(book, pageIndex, usePhoto, hasCoverRef) {
  const page = book.pages[pageIndex];
  return [
    ART_STYLE,
    `Illustrate this moment from a Korean children's picture book. Scene: ${page.scene}`,
    `Story text (Korean): ${page.text}`,
    'Show the characters and objects mentioned in the text. Keep it wholesome and age-appropriate for babies.',
    characterLine(book, usePhoto, hasCoverRef),
  ].join('\n');
}

/* ---------- API 호출 ---------- */

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('중단', 'AbortError')); }, { once: true });
});

// HTTP 상태 코드를 알기 쉬운 오류로 바꿉니다.
function errorFromResponse(status, bodyText) {
  const text = bodyText || '';
  // 오류 JSON 에서 사람이 읽을 문장만 꺼냅니다. (키 자체는 들어 있지 않아요.)
  let detail = '';
  try { const j = JSON.parse(text); detail = (j.error && (j.error.message || j.error)) || j.message || ''; } catch { detail = text; }
  if (typeof detail !== 'string') detail = JSON.stringify(detail);
  detail = `${status} ${detail}`.replace(/\s+/g, ' ').trim().slice(0, 220);
  if (status === 401 || status === 403) return new MuseError('auth', '인증 오류', detail);
  if (status === 402 || status === 429) {
    const err = new MuseError('quota', '요청 한도 초과', detail);
    // 크레딧·결제 문제는 잠깐 기다려도 해결되지 않아요.
    err.permanent = status === 402 || /credit|balance|billing|payment|insufficient|quota exceeded/i.test(text);
    return err;
  }
  if (status >= 500) return new MuseError('server', `서버 오류 ${status}`, detail);
  return new MuseError('other', `요청 실패 ${status}`, detail);
}

// 설정 화면의 "키 테스트": 모델 목록을 불러와 보며 키가 유효한지 확인합니다. (그림은 만들지 않아서 비용이 없어요.)
async function testMuseKey(key) {
  if (!key) return { ok: false, message: '키를 먼저 입력해 주세요.' };
  let response;
  try {
    response = await fetch(`${MUSE_BASE}/models`, { headers: { Authorization: `Bearer ${key}` } });
  } catch {
    return { ok: false, message: friendlyBase(new MuseError('network', '')) };
  }
  const text = await response.text();
  if (response.status === 401 || response.status === 403) return { ok: false, message: friendlyError(errorFromResponse(response.status, text)) };
  if (response.ok) return { ok: true, message: '키는 정상이에요.' };
  // 목록 주소가 없는 경우 등: 서비스에는 연결됐고 키도 거절되지 않았지만, 그림을 만들어 봐야 확실해요.
  return { ok: true, message: '서비스에 연결됐어요. 키가 그림을 만들 수 있는지는 실제로 한 장 만들어 봐야 확실해요.' };
}

// 응답에서 그림 한 장을 Blob 으로 꺼냅니다. (b64_json 이 기본이고, 주소(url)로 올 때도 처리해요.)
async function imageFromResponse(json, signal) {
  const item = json && Array.isArray(json.data) ? json.data[0] : null;
  if (item && typeof item.b64_json === 'string' && item.b64_json.length > 100) return base64ToBlob(item.b64_json, 'image/webp');
  if (item && typeof item.url === 'string') {
    const res = await fetch(item.url, { signal });
    if (res.ok) return res.blob();
  }
  return null;
}

async function museRequest(path, init, signal) {
  let response;
  try {
    response = await fetch(`${MUSE_BASE}${path}`, {
      ...init,
      headers: { ...(init.headers || {}), Authorization: `Bearer ${getMuseKey()}` },
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new MuseError('network', '네트워크 오류');
  }
  const text = await response.text();
  if (!response.ok) throw errorFromResponse(response.status, text);
  try { return JSON.parse(text); } catch { throw new MuseError('other', '응답을 읽지 못했어요'); }
}

// 그림 한 장을 만듭니다. refs: 참고 이미지(Blob) 목록. → JPEG Blob
// 한도(429)나 서버 오류는 잠깐 쉬었다가 최대 2번 다시 시도해요.
async function generateIllustration(options) {
  const provider = getImageProvider();
  if (provider === 'free') return generateFreeIllustration(options);
  return provider === 'cf' ? generateCfIllustration(options) : generateMuseIllustration(options);
}

// Cloudflare 중계(Worker): 참고 이미지는 512px 로 줄여 input_image_0~3 으로 보내요. (모델 규칙: 최대 4장)
async function generateCfIllustration({ prompt, refs = [], signal }) {
  const base = getCfUrl();
  if (!base) throw new MuseError('auth', 'Worker 주소 없음');
  const small = await Promise.all(refs.slice(0, 4).map((blob) => shrinkPhoto(blob, 512)));

  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const form = new FormData();
      form.append('prompt', prompt);
      form.append('width', '1024');
      form.append('height', '1024');
      small.forEach((blob, i) => form.append(`input_image_${i}`, blob, `ref${i}.jpg`));
      const token = getCfToken();
      let response;
      try {
        response = await fetch(base, { method: 'POST', body: form, headers: token ? { 'X-Token': token } : {}, signal });
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        throw new MuseError('network', '네트워크 오류');
      }
      if (!response.ok) throw errorFromResponse(response.status, await response.text());
      let blob;
      if ((response.headers.get('content-type') || '').includes('json')) {
        const json = await response.json();
        if (typeof json.image !== 'string' || json.image.length < 100) throw new MuseError('blocked', '그림 없음', `응답 구조 ${describeShape(json)}`);
        blob = base64ToBlob(json.image, 'image/png');
      } else {
        blob = await response.blob();
      }
      return await shrinkPhoto(blob, 1024);
    } catch (err) {
      lastError = err;
      const retryable = (err.kind === 'quota' && !err.permanent) || err.kind === 'server';
      if (!retryable || attempt === 2) break;
      await sleep(attempt === 0 ? 15000 : 30000, signal);
    }
  }
  throw lastError;
}

// 설정 화면의 "연결 테스트": Worker 에 GET 을 보내 주소·허용 사이트·접속 암호가 맞는지 봅니다. (그림은 만들지 않아서 무료예요.)
async function testCfWorker(url, token) {
  if (!/^https:\/\/.+/.test(url)) return { ok: false, message: '주소는 https:// 로 시작해야 해요.' };
  let response;
  try {
    response = await fetch(url.replace(/\/+$/, ''), { headers: token ? { 'X-Token': token } : {} });
  } catch {
    return { ok: false, message: 'Worker에 연결하지 못했어요. 주소가 맞는지, ALLOWED_ORIGIN 이 이 사이트 주소와 같은지 확인해 주세요.' };
  }
  if (response.status === 401) return { ok: false, message: '접속 암호가 맞지 않아요.' };
  if (response.status === 403) return { ok: false, message: '이 사이트는 허용되지 않았어요. Worker 의 ALLOWED_ORIGIN 을 확인해 주세요.' };
  if (!response.ok) return { ok: false, message: `Worker가 ${response.status} 오류를 돌려줬어요.` };
  return { ok: true, message: 'Worker에 연결됐어요.' };
}

async function generateMuseIllustration({ prompt, refs = [], signal }) {
  if (!getMuseKey()) throw new MuseError('auth', 'API 키 없음');
  const model = getMuseModel();

  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      let json;
      if (refs.length === 0) {
        // 참고 그림이 없으면: 글만으로 그리기 (/images/generations)
        json = await museRequest('/images/generations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, prompt, n: 1, size: '1024x1024' }),
        }, signal);
      } else {
        // 아기 사진·표지 그림이 있으면: 참고 이미지와 함께 그리기 (/images/edits, 여러 장 가능)
        // 요청마다 FormData 를 새로 만들어요. (다시 시도할 때 파일이 비어 있지 않게)
        const form = new FormData();
        form.append('model', model);
        form.append('prompt', prompt);
        form.append('n', '1');
        form.append('size', '1024x1024');
        refs.forEach((blob, i) => form.append(`image[${i}]`, blob, `ref${i + 1}.jpg`)); // 서버 규칙: image[0], image[1] … 0부터 차례로
        json = await museRequest('/images/edits', { method: 'POST', body: form }, signal);
      }
      const blob = await imageFromResponse(json, signal);
      if (!blob) throw new MuseError('blocked', '그림 없음', `응답 구조 ${describeShape(json)}`);
      return await shrinkPhoto(blob, 1024);
    } catch (err) {
      lastError = err;
      const retryable = (err.kind === 'quota' && !err.permanent) || err.kind === 'server';
      if (!retryable || attempt === 2) break;
      await sleep(attempt === 0 ? 15000 : 30000, signal); // 15초, 30초 쉬었다가 재시도
    }
  }
  throw lastError;
}

// 응답의 모양만 짧게 보여 줍니다. (긴 글자는 길이만 표시해서 그림 데이터가 화면을 채우지 않아요.)
function describeShape(json) {
  try {
    return JSON.stringify(json, (k, v) => (typeof v === 'string' && v.length > 40 ? `<${v.length}자>` : v)).slice(0, 300);
  } catch { return ''; }
}


/* ---------- 무료 서비스 (Pollinations) ---------- */
// 키 없이 주소만으로 그림을 돌려주는 무료 서비스예요. 대신 이런 점이 있어요:
//  - 익명 사용은 15초에 1장 정도로 제한돼서 한 장씩 천천히 만들어요.
//  - 가끔 느리거나 멈춰요. 아기 사진을 참고할 수는 없어요.
//  - 그림 주문서(글)가 이 서비스로 전송돼요. 아기 이름은 "아기"로 바꿔서 보내요.
const FREE_BASE = 'https://image.pollinations.ai/prompt/';
const FREE_GAP_MS = 16000; // 요청과 요청 사이 간격
let lastFreeCallAt = 0;

// 무료 서비스용 짧은 그림 주문서 (주소에 들어가니까 짧게 줄여요)
function freePrompt(book, index) {
  const hideName = (text) => text.split(book.babyName).join('아기'); // 이름은 외부로 보내지 않아요.
  const style = "soft pastel watercolor children's picture book illustration, cute baby character, " +
    'gentle rounded shapes, warm cozy colors, no text, no letters, no watermark';
  if (index === 0) {
    return `${style}, book cover, ${getTheme(book.themeId).label} theme, a happy baby with cheerful motifs`;
  }
  const page = book.pages[index - 1];
  return `${style}, ${hideName(page.scene)}. ${hideName(page.text)}`.slice(0, 700);
}

// 주소로 그림을 한 번 불러와 봅니다. (fetch 가 막힐 때 <img> 로 확인하는 용도)
function loadImageOnce(url, signal) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    signal?.addEventListener('abort', () => reject(new DOMException('중단', 'AbortError')), { once: true });
    img.onload = () => resolve();
    img.onerror = () => reject(new MuseError('network', '이미지 로드 실패', '무료 서비스에 연결하지 못했어요'));
    img.src = url;
  });
}

// 그림 한 장 → JPEG Blob. (브라우저가 이미지를 직접 받을 수 없을 때는 이미지 주소(글자)를 돌려줘요.)
async function generateFreeIllustration({ prompt, signal }) {
  // 요청 간격 지키기
  const wait = lastFreeCallAt + FREE_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait, signal);
  lastFreeCallAt = Date.now();

  const seed = Math.floor(Math.random() * 1e9);
  const url = `${FREE_BASE}${encodeURIComponent(prompt)}?width=1024&height=1024&model=flux&nologo=true&seed=${seed}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    try {
      response = await fetch(url, { signal });
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      // 브라우저 보안(CORS) 때문에 fetch 가 막혀도 <img> 는 보여줄 수 있어요. 주소만 저장합니다.
      await loadImageOnce(url, signal);
      return url;
    }
    if (response.ok) {
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new MuseError('blocked', '그림 아님', `이미지가 아닌 응답: ${blob.type || '알 수 없음'}`);
      return shrinkPhoto(blob, 1024);
    }
    const error = errorFromResponse(response.status, await response.text().catch(() => ''));
    error.permanent = false; // 무료 서비스의 429 는 잠깐 쉬면 풀려요.
    const retryable = error.kind === 'quota' || error.kind === 'server';
    if (!retryable || attempt === 2) throw error;
    await sleep(FREE_GAP_MS * (attempt + 1), signal);
    lastFreeCallAt = Date.now();
  }
}
