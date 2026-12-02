/*
 * gemini.js — Gemini(나노 바나나) 이미지 모델로 동화 삽화 만들기
 *
 * 이 사이트에는 서버가 없어서, 사용자가 직접 넣은 API 키를 브라우저(localStorage)에만
 * 저장하고, 브라우저가 Google 서버로 바로 요청을 보냅니다.
 * ⚠️ API 키를 코드나 GitHub 저장소에 절대 적지 마세요. (공개 저장소에 올리면 누구나 쓸 수 있게 돼요.)
 */

const GEMINI_KEY_STORAGE = 'baby-storybook.geminiKey';
const GEMINI_MODEL_STORAGE = 'baby-storybook.geminiModel';
// 모델 이름은 Google 이 바꾸는 일이 많아서, 설정 화면에서 직접 고칠 수 있게 해 뒀어요.
const GEMINI_DEFAULT_MODEL = 'gemini-nano-banana-2.1';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/* ---------- 키와 모델 이름 저장 ---------- */

function getGeminiKey() {
  try { return localStorage.getItem(GEMINI_KEY_STORAGE) || ''; } catch { return ''; }
}
function setGeminiKey(key) {
  try {
    if (key) localStorage.setItem(GEMINI_KEY_STORAGE, key);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch { /* 저장 공간을 못 쓰는 브라우저면 무시 */ }
}
function getGeminiModel() {
  try { return localStorage.getItem(GEMINI_MODEL_STORAGE) || GEMINI_DEFAULT_MODEL; } catch { return GEMINI_DEFAULT_MODEL; }
}
function setGeminiModel(model) {
  try {
    if (model && model !== GEMINI_DEFAULT_MODEL) localStorage.setItem(GEMINI_MODEL_STORAGE, model);
    else localStorage.removeItem(GEMINI_MODEL_STORAGE);
  } catch { /* 무시 */ }
}

/* ---------- 그림 서비스 선택 ---------- */
// 'gemini' = Gemini(API 키 필요) / 'free' = Pollinations(키 필요 없음, 무료)
const PROVIDER_STORAGE = 'baby-storybook.provider';

function getImageProvider() {
  let saved = '';
  try { saved = localStorage.getItem(PROVIDER_STORAGE) || ''; } catch { /* 무시 */ }
  if (saved === 'gemini' || saved === 'free') return saved;
  return getGeminiKey() ? 'gemini' : 'free'; // 고른 적이 없으면: 키가 있으면 Gemini, 없으면 무료
}
function setImageProvider(provider) {
  try { localStorage.setItem(PROVIDER_STORAGE, provider); } catch { /* 무시 */ }
}
// 지금 설정으로 그림을 만들 준비가 됐는지
function isIllustrationReady() {
  return getImageProvider() === 'free' || !!getGeminiKey();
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

// kind: 'auth'(키 문제) | 'quota'(요청 한도) | 'server'(Google 쪽 문제) | 'blocked'(그림이 안 나옴) | 'network' | 'other'
// detail: Google 이 보내 준 실제 오류 문장 (원인을 찾을 때 가장 중요해요)
class GeminiError extends Error {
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
  if (err.kind === 'quota' && err.permanent) {
    return '이 모델은 지금 요금제로는 쓸 수 없거나 오늘 분량을 다 썼어요. Google AI Studio에서 결제(유료 등급)를 켜거나, ⚙ → 고급에서 다른 모델 이름을 시도해 보세요.';
  }
  switch (err.kind) {
    case 'auth': return 'API 키를 확인해 주세요. 키가 틀렸거나 사용할 수 없는 상태예요.';
    case 'quota': return '요청이 너무 많거나 무료 사용량을 다 썼어요. 잠시 뒤에 이어서 만들어 보세요.';
    case 'server': return 'Google 서버가 바빠요. 잠시 뒤에 다시 시도해 주세요.';
    case 'blocked': return '이 장면은 그림이 만들어지지 않았어요. 다시 그리기를 눌러 보세요.';
    case 'network': return '인터넷 연결을 확인해 주세요.';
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

// 응답 JSON 안에서 그림 데이터를 찾습니다.
// 응답 모양이 API 버전마다 조금 달라서, 구조를 훑으며 "마지막 그림"을 고릅니다.
// ('thought'(생각 중 임시 그림)는 건너뜁니다.)
function findImageInResponse(json) {
  const found = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'thought' || node.thought === true) return;
    if (node.type === 'image' && typeof node.data === 'string' && node.data.length > 100) {
      found.push({ data: node.data, mime: node.mime_type || 'image/png' });
    }
    const inline = node.inlineData || node.inline_data;
    if (inline && typeof inline.data === 'string' && inline.data.length > 100) {
      found.push({ data: inline.data, mime: inline.mimeType || inline.mime_type || 'image/png' });
    }
    Object.values(node).forEach(walk);
  };
  walk(json);
  return found.length ? found[found.length - 1] : null;
}

// HTTP 상태 코드를 알기 쉬운 오류로 바꿉니다.
function errorFromResponse(status, bodyText) {
  const text = bodyText || '';
  const lower = text.toLowerCase();
  // Google 오류 JSON 에서 사람이 읽을 문장만 꺼냅니다. (키 자체는 들어 있지 않아요.)
  let detail = '';
  try { detail = JSON.parse(text).error.message || ''; } catch { detail = text; }
  detail = `${status} ${detail}`.replace(/\s+/g, ' ').trim().slice(0, 220);
  if (status === 401 || status === 403 || lower.includes('api key not valid') || lower.includes('api_key_invalid')) {
    return new GeminiError('auth', 'API 키 오류', detail);
  }
  if (status === 429) {
    const err = new GeminiError('quota', '요청 한도 초과', detail);
    // "limit: 0"(이 요금제로는 못 씀)이나 "per day"(오늘 분량 소진)는 잠깐 기다려도 해결되지 않아요.
    err.permanent = /limit:\s*0\b|per day|PerDay/i.test(text);
    return err;
  }
  if (status >= 500) return new GeminiError('server', `서버 오류 ${status}`, detail);
  return new GeminiError('other', `요청 실패 ${status}`, detail);
}

// 응답 안의 글자(모델이 한 말)를 모아 돌려줍니다. 그림이 안 나왔을 때 이유를 알려 줘요.
function findTextInResponse(json) {
  const texts = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'thought' || node.thought === true) return;
    if (typeof node.text === 'string' && (node.type === 'text' || node.type === undefined)) texts.push(node.text);
    Object.values(node).forEach(walk);
  };
  walk(json);
  return texts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 220);
}

// 응답의 모양만 짧게 보여 줍니다. (긴 글자는 길이만 표시해서 그림 데이터가 화면을 채우지 않아요.)
function describeShape(json) {
  try {
    return JSON.stringify(json, (k, v) => (typeof v === 'string' && v.length > 40 ? `<${v.length}자>` : v)).slice(0, 300);
  } catch { return ''; }
}

// 설정 화면의 "키 테스트": 모델 목록을 불러와 보며 키가 유효한지 확인합니다. (그림은 만들지 않아서 비용이 거의 없어요.)
async function testGeminiKey(key) {
  if (!key) return { ok: false, message: '키를 먼저 입력해 주세요.' };
  let response;
  try {
    response = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  } catch {
    return { ok: false, message: 'Google에 연결하지 못했어요. 인터넷 연결이나 광고 차단 확장 프로그램을 확인해 주세요.' };
  }
  const text = await response.text();
  if (!response.ok) return { ok: false, message: friendlyError(errorFromResponse(response.status, text)) };
  let names = [];
  try { names = (JSON.parse(text).models || []).map((m) => String(m.name || '').replace(/^models\//, '')); } catch { /* 목록을 못 읽어도 키는 정상 */ }
  const model = getGeminiModel();
  const candidates = names.filter((n) => /image|banana/i.test(n)).slice(0, 6);
  let message = '키는 정상이에요.';
  if (names.includes(model)) message += ` 모델 "${model}"도 확인됐어요.`;
  else if (candidates.length) message += ` 다만 목록에 "${model}"이 없어요(그래도 동작할 수는 있어요). 이미지 모델 후보: ${candidates.join(', ')}`;
  return { ok: true, message };
}

async function postJson(url, body, signal) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getGeminiKey() },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new GeminiError('network', '네트워크 오류');
  }
  const text = await response.text();
  if (!response.ok) return { ok: false, status: response.status, text };
  try { return { ok: true, status: response.status, json: JSON.parse(text) }; } catch { throw new GeminiError('other', '응답을 읽지 못했어요'); }
}

// 그림 한 장을 만듭니다. refs: 참고 이미지(Blob) 목록. → JPEG Blob
// 한도(429)나 서버 오류는 잠깐 쉬었다가 최대 2번 다시 시도해요.
async function generateIllustration(options) {
  return getImageProvider() === 'free' ? generateFreeIllustration(options) : generateGeminiIllustration(options);
}

async function generateGeminiIllustration({ prompt, refs = [], signal }) {
  if (!getGeminiKey()) throw new GeminiError('auth', 'API 키 없음');
  const model = getGeminiModel();
  const refData = await Promise.all(refs.map(async (b) => ({ mime: b.type || 'image/jpeg', data: await blobToBase64(b) })));

  // 1순위: 현재 문서의 Interactions API
  const interactionBody = {
    model,
    input: [
      { type: 'text', text: prompt },
      ...refData.map((r) => ({ type: 'image', mime_type: r.mime, data: r.data })),
    ],
    response_format: { type: 'image', aspect_ratio: '1:1' },
  };
  // 2순위: 예전 generateContent API (위 주소가 404 일 때만 사용)
  const legacyBody = {
    contents: [{ parts: [{ text: prompt }, ...refData.map((r) => ({ inline_data: { mime_type: r.mime, data: r.data } }))] }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1' } },
  };

  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      let result = await postJson(`${GEMINI_BASE}/interactions`, interactionBody, signal);
      if (!result.ok && result.status === 404) {
        result = await postJson(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, legacyBody, signal);
      }
      if (!result.ok) throw errorFromResponse(result.status, result.text);
      const image = findImageInResponse(result.json);
      if (!image) {
        // 모델이 한 말이 있으면 그걸, 없으면 응답 구조를 보여 줘서 원인을 찾을 수 있게 합니다.
        throw new GeminiError('blocked', '그림 없음', findTextInResponse(result.json) || `응답 구조 ${describeShape(result.json)}`);
      }
      return await shrinkPhoto(base64ToBlob(image.data, image.mime), 1024);
    } catch (err) {
      lastError = err;
      const retryable = (err.kind === 'quota' && !err.permanent) || err.kind === 'server';
      if (!retryable || attempt === 2) break;
      await sleep(attempt === 0 ? 15000 : 30000, signal); // 15초, 30초 쉬었다가 재시도
    }
  }
  throw lastError;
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
    img.onerror = () => reject(new GeminiError('network', '이미지 로드 실패', '무료 서비스에 연결하지 못했어요'));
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
      if (!blob.type.startsWith('image/')) throw new GeminiError('blocked', '그림 아님', `이미지가 아닌 응답: ${blob.type || '알 수 없음'}`);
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
