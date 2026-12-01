// معماری چندارائه‌دهنده: هر نوع (kind) یک آداپتور دارد؛ ارائه‌دهنده جدید سازگار با OpenAI بدون تغییر کد اضافه می‌شود.
const PRESETS = {
  openai:    { name: 'OpenAI',        kind: 'openai',    base: 'https://api.openai.com/v1' },
  groq:      { name: 'Groq',          kind: 'openai',    base: 'https://api.groq.com/openai/v1' },
  mistral:   { name: 'Mistral',       kind: 'openai',    base: 'https://api.mistral.ai/v1' },
  deepseek:  { name: 'DeepSeek',      kind: 'openai',    base: 'https://api.deepseek.com/v1' },
  xai:       { name: 'xAI',           kind: 'openai',    base: 'https://api.x.ai/v1' },
  together:  { name: 'Together AI',   kind: 'openai',    base: 'https://api.together.xyz/v1' },
  cohere:    { name: 'Cohere',        kind: 'openai',    base: 'https://api.cohere.ai/compatibility/v1' },
  anthropic: { name: 'Anthropic Claude', kind: 'anthropic', base: 'https://api.anthropic.com/v1' },
  gemini:    { name: 'Google Gemini', kind: 'gemini',    base: 'https://generativelanguage.googleapis.com/v1beta' },
  replicate: { name: 'Replicate',     kind: 'replicate', base: 'https://api.replicate.com/v1' }
};
const TIMEOUT = 30000;

async function http(url, opt, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms || TIMEOUT);
  try {
    const r = await fetch(url, Object.assign({}, opt, { signal: ac.signal }));
    if (!r.ok) {
      let body = '';
      try { body = (await r.text()).slice(0, 300); } catch (e) {}
      const err = new Error('خطای ارائه‌دهنده (' + r.status + '): ' + body);
      err.status = r.status;
      throw err;
    }
    return r;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('پاسخی از ارائه‌دهنده دریافت نشد (timeout)');
    throw e;
  } finally { clearTimeout(t); }
}
const bearer = (k) => ({ Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' });

function classify(id) {
  const s = id.toLowerCase();
  if (/embed|moderation|rerank/.test(s)) return null;
  if (/dall-e|gpt-image|imagen|flux|stable-diffusion|sdxl|image/.test(s)) return 'image';
  if (/sora|veo|video/.test(s)) return 'video';
  if (/whisper|tts|transcribe|audio|speech/.test(s)) return 'audio';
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
  if (p.kind === 'gemini') {
    const j = await (await http(p.base_url + '/models?pageSize=200', { headers: { 'x-goog-api-key': key } })).json();
    return (j.models || []).map((m) => {
      const id = m.name.replace(/^models\//, '');
      const gen = (m.supportedGenerationMethods || []).indexOf('generateContent') > -1;
      const k = /imagen/.test(id) ? 'image' : /veo/.test(id) ? 'video' : gen ? 'text' : null;
      return { id, kind: k };
    }).filter((m) => m.kind);
  }
  return []; // Replicate: مدل‌ها دستی (owner/name) اضافه می‌شوند
}
async function testConnection(p, key) {
  if (p.kind === 'replicate') { await http(p.base_url + '/account', { headers: bearer(key) }); return 'ok'; }
  await listModels(p, key);
  return 'ok';
}

// خواندن SSE و تحویل payloadهای data:
async function* sse(resp) {
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of resp.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) > -1) {
      const line = buf.slice(0, i).replace(/\r$/, '');
      buf = buf.slice(i + 1);
      if (line.indexOf('data:') === 0) {
        const d = line.slice(5).trim();
        if (d && d !== '[DONE]') yield d;
      }
    }
  }
}
// پیام‌ها: [{role:'user'|'assistant', content}]
async function* streamChat(p, key, model, messages, system) {
  if (p.kind === 'openai') {
    const r = await http(p.base_url + '/chat/completions', { method: 'POST', headers: bearer(key), body: JSON.stringify({ model, messages: system ? [{ role: 'system', content: system }].concat(messages) : messages, stream: true }) }, 120000);
    for await (const d of sse(r)) {
      try { const t = JSON.parse(d).choices[0].delta.content; if (t) yield t; } catch (e) {}
    }
  } else if (p.kind === 'anthropic') {
    const r = await http(p.base_url + '/messages', {
      method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 4096, messages, stream: true, system: system || undefined })
    }, 120000);
    for await (const d of sse(r)) {
      try { const j = JSON.parse(d); if (j.type === 'content_block_delta' && j.delta && j.delta.text) yield j.delta.text; } catch (e) {}
    }
  } else if (p.kind === 'gemini') {
    const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const r = await http(p.base_url + '/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
      method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(system ? { contents, systemInstruction: { parts: [{ text: system }] } } : { contents })
    }, 120000);
    for await (const d of sse(r)) {
      try { const parts = JSON.parse(d).candidates[0].content.parts || []; for (const x of parts) if (x.text) yield x.text; } catch (e) {}
    }
  } else throw new Error('این ارائه‌دهنده برای چت پشتیبانی نمی‌شود');
}
// تولید تصویر (سازگار با OpenAI) → { b64 }
async function genImage(p, key, model, prompt, size) {
  if (p.kind !== 'openai') throw new Error('تولید تصویر مستقیم فقط برای ارائه‌دهندگان سازگار با OpenAI فعال است');
  const body = { model, prompt, n: 1 };
  if (size) body.size = size;
  const j = await (await http(p.base_url + '/images/generations', { method: 'POST', headers: bearer(key), body: JSON.stringify(body) }, 120000)).json();
  const d = j.data && j.data[0];
  if (!d) throw new Error('پاسخ تصویر خالی بود');
  if (d.b64_json) return { b64: d.b64_json };
  const img = await http(d.url, {}, 60000); // فقط عبور موقت از حافظه؛ روی سرور ذخیره نمی‌شود
  return { b64: Buffer.from(await img.arrayBuffer()).toString('base64') };
}
// Replicate (ویدئو/صدا/تصویر): شروع و پیگیری کار
async function replicateStart(p, key, model, input) {
  const r = await http(p.base_url + '/models/' + model + '/predictions', { method: 'POST', headers: bearer(key), body: JSON.stringify({ input }) });
  const j = await r.json();
  return { id: j.id, status: j.status };
}
async function replicateStatus(p, key, id) {
  const j = await (await http(p.base_url + '/predictions/' + encodeURIComponent(id), { headers: bearer(key) })).json();
  const out = Array.isArray(j.output) ? j.output[0] : j.output;
  return { status: j.status, output: typeof out === 'string' ? out : null, error: j.error || null };
}
module.exports = { PRESETS, listModels, testConnection, streamChat, genImage, replicateStart, replicateStatus, http };
