// معماری چندارائه‌دهنده: هر نوع (kind) یک آداپتور دارد؛ ارائه‌دهنده جدید سازگار با OpenAI بدون تغییر کد اضافه می‌شود.
const PRESETS = {
  openai:    { name: 'OpenAI',        kind: 'openai',    base: 'https://api.openai.com/v1' },
  groq:      { name: 'Groq',          kind: 'openai',    base: 'https://api.groq.com/openai/v1' },
  mistral:   { name: 'Mistral',       kind: 'openai',    base: 'https://api.mistral.ai/v1' },
  deepseek:  { name: 'DeepSeek',      kind: 'openai',    base: 'https://api.deepseek.com/v1' },
  xai:       { name: 'xAI',           kind: 'openai',    base: 'https://api.x.ai/v1' },
  together:  { name: 'Together AI',   kind: 'openai',    base: 'https://api.together.xyz/v1' },
  cohere:    { name: 'Cohere',        kind: 'openai',    base: 'https://api.cohere.ai/compatibility/v1' },
  openrouter:{ name: 'OpenRouter',   kind: 'openai',    base: 'https://openrouter.ai/api/v1' },
  cloudflare:{ name: 'Cloudflare Workers AI', kind: 'cloudflare', base: 'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID' },
  pollinations:{ name: 'Pollinations',  kind: 'pollinations', base: 'https://gen.pollinations.ai/v1' },
  anthropic: { name: 'Anthropic Claude', kind: 'anthropic', base: 'https://api.anthropic.com/v1' },
  gemini:    { name: 'Google Gemini', kind: 'gemini',    base: 'https://generativelanguage.googleapis.com/v1beta' },
  replicate: { name: 'Replicate',     kind: 'replicate', base: 'https://api.replicate.com/v1' }
};
const TIMEOUT = 30000;

// پیام فارسی قابل‌فهم برای کاربر؛ متن خام در err.raw برای گزارش مدیر می‌ماند
function friendly(status, code, msg) {
  const m = String(msg || '');
  if (code === 'insufficient_quota' || (/credit|quota|billing|balance/i.test(m) && (status === 402 || status === 429))) return 'اعتبار یا سهمیه حساب این ارائه‌دهنده تمام شده است؛ مدیر باید حساب را شارژ کند یا مدل دیگری انتخاب شود';
  if (status === 429) return 'تعداد درخواست‌ها به محدودیت ارائه‌دهنده رسید؛ کمی بعد دوباره تلاش کنید';
  if (status === 401 || status === 403) return 'کلید API نامعتبر است یا به این مدل دسترسی ندارد';
  if (status === 404) return 'این مدل برای این حساب در دسترس نیست';
  if (status === 400 || status === 422) return 'درخواست توسط مدل پذیرفته نشد' + (m ? ': ' + m.slice(0, 140) : '');
  if (status >= 500) return 'سرویس ارائه‌دهنده موقتاً در دسترس نیست';
  return 'خطای ارائه‌دهنده (' + status + ')';
}
async function http(url, opt, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms || TIMEOUT);
  try {
    const r = await fetch(url, Object.assign({}, opt, { signal: ac.signal }));
    if (!r.ok) {
      let body = '';
      try { body = (await r.text()).slice(0, 500); } catch (e) {}
      let msg = body, code = '';
      try { const j = JSON.parse(body); const er = j.error || j; msg = (typeof er === 'string' ? er : er.message) || j.message || body; code = (er && (er.code || er.type)) || ''; } catch (e) {}
      const err = new Error(friendly(r.status, String(code), msg));
      err.quota = String(code) === 'insufficient_quota' || (/credit|quota|billing|balance/i.test(String(msg)) && (r.status === 402 || r.status === 429));
      err.status = r.status; err.raw = 'HTTP ' + r.status + ': ' + body.slice(0, 300);
      throw err;
    }
    return r;
  } catch (e) {
    if (e.name === 'AbortError') { const x = new Error('پاسخی از ارائه‌دهنده دریافت نشد (timeout)'); x.raw = 'timeout'; throw x; }
    throw e;
  } finally { clearTimeout(t); }
}
const OA = (p) => p.kind === 'openai' || p.kind === 'cloudflare' || p.kind === 'pollinations';
const oaBase = (p) => (p.kind === 'cloudflare' ? p.base_url + '/ai/v1' : p.base_url);
const bearer = (k) => ({ Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' });

// فقط مدل‌هایی که برنامه واقعاً پشتیبانی می‌کند: چت متنی، تصویر (OpenAI-سازگار)، صوت/ویدئو (ثبت برای آینده/Replicate)
function classify(id) {
  const s = id.toLowerCase();
  if (/embed|moderation|rerank|guard|safety|realtime|audio-preview|search-preview|computer-use|deep-research/.test(s)) return null;
  if (/whisper|transcribe|tts|speech/.test(s)) return 'audio';
  if (/dall-e|gpt-image|imagen|flux|stable-diffusion|sdxl|stable-image|(^|[-_/])image([-_/]|$)/.test(s)) return 'image';
  if (/sora|veo|video/.test(s)) return 'video';
  if (/davinci|babbage|curie|(^|[-_])ada([-_]|$)|instruct$|codex|-pro$|o1-pro/.test(s)) return null; // چت‌ناپذیر یا فقط Responses API
  return 'text';
}
async function listModels(p, key) {
  if (p.kind === 'openai') {
    const j = await (await http(p.base_url + '/models', { headers: bearer(key) })).json();
    const arr = Array.isArray(j) ? j : (j.data || j.models || []); // Together فهرست را مستقیم آرایه برمی‌گرداند
    const TYPE = { chat: 'text', language: 'text', code: 'text', image: 'image', video: 'video', audio: 'audio', transcribe: 'audio' };
    return arr.filter((m) => m && m.id).map((m) => ({ id: m.id, kind: m.type && Object.prototype.hasOwnProperty.call(TYPE, m.type) ? TYPE[m.type] : (m.type ? null : classify(m.id)) })).filter((m) => m.kind);
  }
  if (p.kind === 'anthropic') {
    const j = await (await http(p.base_url + '/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } })).json();
    return (j.data || []).map((m) => ({ id: m.id, kind: 'text' }));
  }
  if (p.kind === 'gemini') { // تصویر/ویدئوی Gemini هنوز پشتیبانی نمی‌شود، پس فهرست نمی‌شود
    const j = await (await http(p.base_url + '/models?pageSize=200', { headers: { 'x-goog-api-key': key } })).json();
    return (j.models || []).map((m) => {
      const id = m.name.replace(/^models\//, '');
      const gen = (m.supportedGenerationMethods || []).indexOf('generateContent') > -1;
      return { id, kind: gen && !/imagen|veo|image|embedding|aqa|tts|live|native-audio/.test(id) ? 'text' : null };
    }).filter((m) => m.kind);
  }
  if (p.kind === 'cloudflare') {
    const KIND = { 'Text Generation': 'text', 'Text-to-Image': 'image', 'Text-to-Speech': 'audio', 'Automatic Speech Recognition': 'audio' };
    try {
      const j = await (await http(p.base_url + '/ai/models/search?per_page=100', { headers: bearer(key) })).json();
      return (j.result || []).map((m) => ({ id: m.name, kind: KIND[m.task && m.task.name] || null })).filter((m) => m.id && m.kind);
    } catch (e) { if (e.status === 401 || e.status === 403) throw e; }
    return [{ id: '@cf/black-forest-labs/flux-1-schnell', kind: 'image' }, { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', kind: 'text' }, { id: '@cf/meta/llama-3.1-8b-instruct', kind: 'text' }];
  }
  if (p.kind === 'pollinations') {
    let out = [{ id: 'flux', kind: 'image' }, { id: 'turbo', kind: 'image' }];
    try {
      const j = await (await http(p.base_url + '/models', { headers: bearer(key) })).json();
      const arr = Array.isArray(j) ? j : (j.data || []);
      out = out.concat(arr.filter((m) => m && m.id).map((m) => ({ id: m.id, kind: classify(m.id) })).filter((m) => m.kind));
    } catch (e) { if (e.status === 401 || e.status === 403) throw e; }
    return out;
  }
  return []; // Replicate: مدل‌ها دستی (owner/name) اضافه می‌شوند
}
async function testConnection(p, key) {
  if (p.kind === 'replicate') { await http(p.base_url + '/account', { headers: bearer(key) }); return 'ok'; }
  if (p.kind === 'cloudflare') { await http(p.base_url + '/ai/models/search?per_page=1', { headers: bearer(key) }); return 'ok'; }
  await listModels(p, key);
  return 'ok';
}

async function* sse(resp) {
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of resp.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) > -1) {
      const line = buf.slice(0, i).replace(/\r$/, '');
      buf = buf.slice(i + 1);
      if (line.indexOf('data:') === 0) { const d = line.slice(5).trim(); if (d && d !== '[DONE]') yield d; }
    }
  }
}
// متن را به‌صورت رشته و پایان ناقص (طول) را به‌صورت { truncated: true } برمی‌گرداند
async function* streamChat(p, key, model, messages, system, attach) {
  attach = attach || [];
  const last = messages[messages.length - 1];
  if (OA(p)) {
    let msgs = messages;
    if (attach.length) {
      const parts = [{ type: 'text', text: last.content }];
      attach.forEach((a) => { if (a.kind === 'image') parts.push({ type: 'image_url', image_url: { url: a.dataUrl } }); else if (p.id === 'openai') parts.push({ type: 'file', file: { filename: a.name, file_data: a.dataUrl } }); });
      msgs = messages.slice(0, -1).concat([{ role: 'user', content: parts }]);
    }
    const body = { model, messages: system ? [{ role: 'system', content: system }].concat(msgs) : msgs, stream: true };
    if (p.id !== 'openai') { body.max_tokens = 4096; body.temperature = 0.5; } // مدل‌های جدید OpenAI این پارامترها را نمی‌پذیرند
    const r = await http(oaBase(p) + '/chat/completions', { method: 'POST', headers: bearer(key), body: JSON.stringify(body) }, 120000);
    for await (const d of sse(r)) {
      try { const ch = JSON.parse(d).choices[0]; if (ch.delta && ch.delta.content) yield ch.delta.content; if (ch.finish_reason === 'length') yield { truncated: true }; } catch (e) {}
    }
  } else if (p.kind === 'anthropic') {
    const r = await http(p.base_url + '/messages', {
      method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 4096, temperature: 0.5, messages: attach.length ? messages.slice(0, -1).concat([{ role: 'user', content: attach.map((a) => (a.kind === 'image' ? { type: 'image', source: { type: 'base64', media_type: a.mime, data: a.b64 } } : { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: a.b64 } })).concat([{ type: 'text', text: last.content }]) }]) : messages, stream: true, system: system || undefined })
    }, 120000);
    for await (const d of sse(r)) {
      try { const j = JSON.parse(d); if (j.type === 'content_block_delta' && j.delta && j.delta.text) yield j.delta.text; if (j.type === 'message_delta' && j.delta && j.delta.stop_reason === 'max_tokens') yield { truncated: true }; } catch (e) {}
    }
  } else if (p.kind === 'gemini') {
    const contents = messages.map((m, i) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: (i === messages.length - 1 && attach.length ? attach.map((a) => ({ inlineData: { mimeType: a.mime, data: a.b64 } })) : []).concat([{ text: m.content }]) }));
    const body = { contents, generationConfig: { temperature: 0.5, maxOutputTokens: 4096 } };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    const r = await http(p.base_url + '/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 120000);
    for await (const d of sse(r)) {
      try { const c = JSON.parse(d).candidates[0]; for (const x of (c.content && c.content.parts) || []) if (x.text) yield x.text; if (c.finishReason === 'MAX_TOKENS') yield { truncated: true }; } catch (e) {}
    }
  } else throw new Error('این ارائه‌دهنده برای چت پشتیبانی نمی‌شود');
}
// اندازه مجاز هر مدل تصویر (اندازه نامعتبر باعث خطا می‌شد)
function imgSize(model, ratio) {
  const s = model.toLowerCase();
  if (/dall-e-3/.test(s)) return { '1:1': '1024x1024', '16:9': '1792x1024', '9:16': '1024x1792' }[ratio] || '1024x1024';
  if (/gpt-image/.test(s)) return { '1:1': '1024x1024', '16:9': '1536x1024', '9:16': '1024x1536' }[ratio] || '1024x1024';
  if (/dall-e-2/.test(s)) return '1024x1024';
  return null;
}
async function genImage(p, key, model, prompt, ratio, small) {
  if (p.kind === 'cloudflare') { // Workers AI: خروجی base64 (یا تصویر خام)
    const r = await http(p.base_url + '/ai/run/' + model, { method: 'POST', headers: bearer(key), body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 4 }) }, 120000);
    const ct = r.headers.get('content-type') || '';
    if (/^image\//.test(ct)) return { b64: Buffer.from(await r.arrayBuffer()).toString('base64'), mime: ct };
    const j = await r.json(), x = j.result || j;
    if (!x.image) throw new Error('پاسخ تصویر خالی بود');
    return { b64: x.image, mime: 'image/jpeg' };
  }
  if (p.kind === 'pollinations') {
    const dim = { '1:1': [1024, 1024], '16:9': [1280, 720], '9:16': [720, 1280] }[ratio] || [1024, 1024];
    const u = p.base_url.replace(/\/v1$/, '') + '/image/' + encodeURIComponent(prompt.slice(0, 1500)) + '?model=' + encodeURIComponent(model) + '&width=' + (small ? 512 : dim[0]) + '&height=' + (small ? 512 : dim[1]) + '&nologo=true';
    const r = await http(u, { headers: { Authorization: 'Bearer ' + key } }, 150000);
    const ct = r.headers.get('content-type') || 'image/jpeg';
    if (!/^image\//.test(ct)) throw new Error('پاسخ تصویر نامعتبر بود');
    return { b64: Buffer.from(await r.arrayBuffer()).toString('base64'), mime: ct };
  }
  if (p.kind !== 'openai') throw new Error('تولید تصویر مستقیم برای این ارائه‌دهنده پشتیبانی نمی‌شود');
  const body = { model, prompt, n: 1 };
  const size = small && /dall-e-2/i.test(model) ? '256x256' : imgSize(model, ratio);
  if (size) body.size = size;
  if (/dall-e/i.test(model) || p.id === 'together') body.response_format = 'b64_json'; // gpt-image-1 این پارامتر را نمی‌پذیرد
  const j = await (await http(p.base_url + '/images/generations', { method: 'POST', headers: bearer(key), body: JSON.stringify(body) }, 150000)).json();
  const d = j.data && j.data[0];
  if (!d) throw new Error('پاسخ تصویر خالی بود');
  if (d.b64_json) return { b64: d.b64_json, mime: 'image/png' };
  if (!d.url) throw new Error('پاسخ تصویر نامعتبر بود');
  const img = await http(d.url, {}, 60000); // فقط عبور موقت از حافظه؛ روی سرور ذخیره نمی‌شود
  return { b64: Buffer.from(await img.arrayBuffer()).toString('base64'), mime: img.headers.get('content-type') || 'image/png' };
}
// متن به گفتار (سازگار با OpenAI: OpenAI، Pollinations و ...)
async function tts(p, key, model, text, voice) {
  if (!OA(p) || p.kind === 'cloudflare') throw new Error('متن به گفتار برای این ارائه‌دهنده پشتیبانی نمی‌شود');
  const r = await http(oaBase(p) + '/audio/speech', { method: 'POST', headers: bearer(key), body: JSON.stringify({ model, input: String(text).slice(0, 2000), voice: voice || (p.id === 'pollinations' ? 'nova' : 'alloy'), response_format: 'mp3' }) }, 90000);
  return { b64: Buffer.from(await r.arrayBuffer()).toString('base64'), mime: 'audio/mpeg' };
}
// گفتار به متن (Whisper سازگار با OpenAI؛ Groq سهمیه رایگان دارد)
async function stt(p, key, model, buf, mime, lang, fmt) {
  if (!OA(p) || p.kind === 'cloudflare') throw new Error('گفتار به متن برای این ارائه‌دهنده پشتیبانی نمی‌شود');
  const fd = new FormData();
  fd.append('file', new Blob([buf], { type: mime || 'audio/webm' }), 'audio.' + (/wav/.test(mime) ? 'wav' : /mp4|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm'));
  fd.append('model', model); fd.append('response_format', fmt === 'srt' ? 'srt' : 'json');
  if (lang) fd.append('language', lang);
  const r = await http(oaBase(p) + '/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: fd }, 120000);
  if (fmt === 'srt') return { text: String(await r.text()).trim() };
  const j = await r.json();
  return { text: String(j.text || '').trim() };
}
function silentWav() {
  const n = 8000, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}
// آزمایش واقعی مدل (برای حذف مدل‌های ناکارآمد)
async function testModel(p, key, kind, model, roles) {
  roles = roles || [];
  if (p.kind === 'replicate') {
    if (kind === 'video') { const e = new Error('ویدئو هزینه دارد و با آزمایش خودکار بررسی نمی‌شود'); e.skipped = true; throw e; }
    const input = kind === 'audio' ? { text: 'hello', prompt: 'hello' } : { prompt: 'a simple red circle' };
    const o = await replicateRun(p, key, model, input, 100000);
    if (!o) throw new Error('خروجی خالی بود');
    return true;
  }
  if (kind === 'text') {
    if (OA(p)) {
      const body = { model, messages: [{ role: 'user', content: 'سلام' }] };
      if (p.id === 'openai') body.max_completion_tokens = 20; else body.max_tokens = 16;
      const j = await (await http(oaBase(p) + '/chat/completions', { method: 'POST', headers: bearer(key), body: JSON.stringify(body) }, 60000)).json();
      if (!j.choices || !j.choices[0]) throw new Error('پاسخ نامعتبر');
    } else if (p.kind === 'anthropic') {
      await http(p.base_url + '/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 16, messages: [{ role: 'user', content: 'سلام' }] }) }, 60000);
    } else if (p.kind === 'gemini') {
      await http(p.base_url + '/models/' + encodeURIComponent(model) + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'سلام' }] }], generationConfig: { maxOutputTokens: 16 } }) }, 60000);
    } else throw new Error('نوع ارائه‌دهنده برای چت پشتیبانی نمی‌شود');
    return true;
  }
  if (kind === 'image') { await genImage(p, key, model, 'a simple red circle on white background', '1:1', true); return true; }
  if (kind === 'audio') {
    const isTts = roles.indexOf('tts') > -1 || /tts|speech|melo|kokoro|playai|orpheus/i.test(model);
    if (isTts) { await tts(p, key, model, 'سلام'); return true; }
    await stt(p, key, model, silentWav(), 'audio/wav', 'fa'); return true;
  }
  const e = new Error('این نوع مدل با آزمایش خودکار بررسی نمی‌شود'); e.skipped = true; throw e;
}
async function replicateStart(p, key, model, input) {
  const j = await (await http(p.base_url + '/models/' + model + '/predictions', { method: 'POST', headers: bearer(key), body: JSON.stringify({ input }) })).json();
  return { id: j.id, status: j.status };
}
async function replicateStatus(p, key, id) {
  const j = await (await http(p.base_url + '/predictions/' + encodeURIComponent(id), { headers: bearer(key) })).json();
  const out = Array.isArray(j.output) ? j.output[0] : j.output;
  return { status: j.status, output: typeof out === 'string' ? out : null, error: j.error ? String(j.error).slice(0, 200) : null };
}
async function replicateRun(p, key, model, input, maxMs) {
  const st = await replicateStart(p, key, model, input), t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, 2500));
    const s2 = await replicateStatus(p, key, st.id);
    if (s2.status === 'succeeded') return s2.output;
    if (s2.status === 'failed' || s2.status === 'canceled') throw new Error('تولید ناموفق بود' + (s2.error ? ': ' + s2.error : ''));
    if (Date.now() - t0 > (maxMs || 90000)) throw new Error('زمان انتظار تمام شد');
  }
}
module.exports = { tts, stt, silentWav, replicateRun, PRESETS, listModels, testConnection, testModel, streamChat, genImage, replicateStart, replicateStatus, http };
