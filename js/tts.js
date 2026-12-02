/*
 * tts.js — 브라우저 내장 음성(Web Speech API)으로 동화를 읽어줘요.
 *
 * 서버도, API 키도 필요 없고 글이 기기 밖으로 나가지 않아요.
 * (일부 브라우저/기기는 음성 데이터를 자체 서비스에서 받아 쓸 수 있어요.)
 * 한국어 음성은 기기에 따라 있을 수도, 없을 수도 있어요.
 */

const TTS_RATE_STORAGE = 'storybook.ttsRate';
const TTS_VOICE_STORAGE = 'storybook.ttsVoice';
const TTS_DEFAULT_RATE = 0.9; // 아기에게 읽어주기 좋게 살짝 천천히

const ttsSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

function getTtsRate() {
  try {
    const n = parseFloat(localStorage.getItem(TTS_RATE_STORAGE));
    return n >= 0.5 && n <= 1.6 ? n : TTS_DEFAULT_RATE;
  } catch { return TTS_DEFAULT_RATE; }
}
function setTtsRate(rate) {
  try { localStorage.setItem(TTS_RATE_STORAGE, String(rate)); } catch { /* 무시 */ }
}
function getTtsVoiceName() {
  try { return localStorage.getItem(TTS_VOICE_STORAGE) || ''; } catch { return ''; }
}
function setTtsVoiceName(name) {
  try {
    if (name) localStorage.setItem(TTS_VOICE_STORAGE, name);
    else localStorage.removeItem(TTS_VOICE_STORAGE);
  } catch { /* 무시 */ }
}

// 한국어 음성 목록 (기기에 따라 늦게 불러와져서, 비어 있을 수 있어요)
function getKoVoices() {
  if (!ttsSupported) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('ko'));
}

function pickVoice() {
  const voices = getKoVoices();
  return voices.find((v) => v.name === getTtsVoiceName()) || voices.find((v) => v.default) || voices[0] || null;
}

// text 를 읽어요. 끝까지 읽으면 onend, 오류가 나면 onerror 를 불러요.
// (직접 stopSpeaking 으로 멈춘 경우에는 둘 다 부르지 않아요.)
let ttsToken = 0;
function speakText(text, { onend, onerror } = {}) {
  if (!ttsSupported) return;
  const token = ++ttsToken;
  speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'ko-KR';
  utter.rate = getTtsRate();
  const voice = pickVoice();
  if (voice) utter.voice = voice;
  utter.onend = () => { if (token === ttsToken && onend) onend(); };
  utter.onerror = (e) => {
    if (token !== ttsToken || e.error === 'canceled' || e.error === 'interrupted') return;
    if (onerror) onerror(e);
  };
  // cancel() 직후 바로 speak() 하면 일부 브라우저에서 무시돼서 아주 짧게 기다려요.
  setTimeout(() => { if (token === ttsToken) speechSynthesis.speak(utter); }, 60);
}

function stopSpeaking() {
  if (!ttsSupported) return;
  ttsToken += 1; // 이미 예약된 콜백이 더 이상 실행되지 않게 해요.
  speechSynthesis.cancel();
}
