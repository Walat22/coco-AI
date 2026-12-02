// امتیازدهی مدل‌ها برای انتخاب خودکار «بهترین مدل رایگان» هر خدمت (حدسی و قابل اصلاح توسط مدیر)
const T = [
  [/gemini-(2\.5|2\.0|1\.5)-flash(?!-lite)/, 50], [/gemini.*flash-lite/, 40],
  [/gpt-4o-mini|gpt-4\.1-mini|gpt-5-mini/, 48], [/llama-3\.3-70b|llama-3\.1-70b|llama-4/, 45],
  [/llama-3\.1-8b|llama-3\.2/, 22], [/mistral-small|ministral|open-mistral|mistral-nemo/, 35],
  [/deepseek-chat|deepseek-v3/, 44], [/claude-.*haiku/, 42], [/grok.*mini/, 30], [/qwen/, 25], [/gemma/, 15], [/command-r(?!-plus)/, 20],
  [/flux.*schnell/, 50], [/gpt-image/, 45], [/dall-e-3/, 40], [/flux.*dev/, 30], [/dall-e-2/, 20], [/tts-1(?!-hd)/, 30], [/whisper/, 30]
];
exports.score = (id) => {
  const s = String(id).toLowerCase();
  let v = 40;
  T.forEach((t) => { if (t[0].test(s)) v += t[1]; });
  if (/[:\-]free$/.test(s)) v += 20;
  if (/preview|exp|legacy|0301|0613|1106|vision/.test(s)) v -= 15;
  return v;
};
