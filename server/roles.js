// تعیین خودکار «کاربرد» هر مدل و حدس رایگان بودن (قیمت در API اغلب موجود نیست؛ مدیر می‌تواند اصلاح کند)
exports.ALLOWED = ['chat', 'teach', 'code', 'image', 'video', 'audio', 'tts', 'stt', 'vision', 'pdf'];
exports.autoRoles = (kind, id) => {
  const s = String(id).toLowerCase();
  if (kind === 'audio') return /tts|speech|melo|kokoro|playai|orpheus/.test(s) ? ['audio', 'tts'] : /whisper|transcribe|asr|parakeet/.test(s) ? ['audio', 'stt'] : ['audio'];
  if (kind !== 'text') return [kind];
  const r = ['chat'];
  if (!/mini|nano|lite|tiny|small|haiku|(^|[-_/.:])(1|2|3|4|7|8)b([-_/.:]|$)/.test(s)) r.push('teach');
  if (/code|coder|codestral|devstral|codex/.test(s)) r.push('code');
  if (/gpt-4o|gpt-4\.1|gpt-5|o4-mini|vision|-vl|gemini|claude|llama-4|llama-3\.2-(11|90)b|pixtral|llava|grok-.*vision/.test(s)) r.push('vision');
  if (/gpt-4o|gpt-4\.1|gpt-5|gemini|claude/.test(s)) r.push('pdf');
  return r;
};
exports.guessFree = (id) => /[:\-]free$/i.test(String(id));
