/*
 * worker.js — Cloudflare Worker (그림 중계)
 *
 * 앱(브라우저) → 이 Worker → Cloudflare Workers AI(FLUX.2 klein 4B) 순서로 그림을 만들어요.
 * 키가 필요 없어요. Worker 에 "AI" 바인딩만 연결하면 돼요. (무료 계정: 하루 10,000 뉴런)
 * 아기 사진 같은 참고 이미지를 최대 4장까지 받아서 그림에 반영해요.
 *
 * 환경 변수 (Worker → Settings → Variables and Secrets)
 *   ALLOWED_ORIGIN  (권장) 이 앱의 주소. 예) https://내아이디.github.io  (쉼표로 여러 개 가능)
 *   ACCESS_TOKEN    (선택) 비밀 암호. 설정하면 앱 ⚙ 설정의 "접속 암호"와 같아야 쓸 수 있어요.
 */

const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const MAX_REFS = 4;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 참고 이미지 한 장당 3MB (앱이 512px 로 줄여서 보내요)

const clampSize = (value) => {
  const n = Math.round((parseInt(value, 10) || 1024) / 16) * 16;
  return Math.min(1536, Math.max(256, n));
};

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowedList = (env.ALLOWED_ORIGIN || '*').split(',').map((s) => s.trim()).filter(Boolean);
    const anyOrigin = allowedList.includes('*');
    const originOk = anyOrigin || allowedList.includes(origin);

    const cors = {
      'Access-Control-Allow-Origin': anyOrigin ? '*' : (originOk ? origin : allowedList[0]),
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Token',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });

    if (request.method === 'OPTIONS') return new Response(null, { status: originOk ? 204 : 403, headers: cors });
    if (origin && !originOk) return json({ error: '허용되지 않은 사이트예요. ALLOWED_ORIGIN 을 확인해 주세요.' }, 403);
    if (env.ACCESS_TOKEN && request.headers.get('X-Token') !== env.ACCESS_TOKEN) {
      return json({ error: '접속 암호가 맞지 않아요.' }, 401);
    }

    // 연결 테스트용
    if (request.method === 'GET') return json({ ok: true, model: MODEL });
    if (request.method !== 'POST') return json({ error: 'POST 만 지원해요.' }, 405);
    if (!env.AI) return json({ error: 'Worker 에 "AI" 바인딩이 없어요. Settings → Bindings 에서 Workers AI 를 추가해 주세요.' }, 500);

    try {
      const input = await request.formData();
      const prompt = String(input.get('prompt') || '').trim().slice(0, 4000);
      if (!prompt) return json({ error: 'prompt 가 비어 있어요.' }, 400);

      // 모델에 보낼 multipart 를 새로 만듭니다. (참고 이미지는 input_image_0 ~ 3 이름이어야 해요.)
      const form = new FormData();
      form.append('prompt', prompt);
      form.append('width', String(clampSize(input.get('width'))));
      form.append('height', String(clampSize(input.get('height'))));
      for (let i = 0; i < MAX_REFS; i++) {
        const file = input.get(`input_image_${i}`);
        if (!file || typeof file === 'string' || !file.size) continue;
        if (file.size > MAX_IMAGE_BYTES) return json({ error: `참고 이미지 ${i + 1}번이 너무 커요.` }, 413);
        form.append(`input_image_${i}`, file, `ref${i}.jpg`);
      }

      // FormData 는 본문과 boundary 를 직접 꺼낼 수 없어서 Response 를 거쳐 직렬화해요.
      const serialized = new Response(form);
      const result = await env.AI.run(MODEL, {
        multipart: { body: serialized.body, contentType: serialized.headers.get('content-type') },
      });

      if (result && typeof result.image === 'string') return json({ image: result.image }); // base64
      if (result instanceof ReadableStream || result instanceof ArrayBuffer) {
        return new Response(result, { headers: { 'Content-Type': 'image/png', ...cors } });
      }
      return json({ error: '모델이 그림을 돌려주지 않았어요.' }, 502);
    } catch (err) {
      const message = String((err && err.message) || err);
      // 하루 무료 사용량·서버 혼잡은 429 로 알려서 앱이 안내할 수 있게 해요.
      const busy = /limit|capacity|quota|429|3040|3036/i.test(message);
      return json({ error: message.slice(0, 300) }, busy ? 429 : 502);
    }
  },
};
