// تعیین خودکار «کاربرد» هر مدل و حدس رایگان بودن (قیمت در API اغلب موجود نیست؛ مدیر می‌تواند اصلاح کند)
exports.ALLOWED = ['chat', 'teach', 'code', 'image', 'video', 'audio', 'tts', 'stt'];
exports.autoRoles = (kind, id) => {
  const s = String(id).toLowerCase();
  if (kind === 'audio') return /tts|speech|melo|kokoro|playai|orpheus/.test(s) ? ['audio', 'tts'] : /whisper|transcribe|asr|parakeet/.test(s) ? ['audio', 'stt'] : ['audio'];
  if (kind !== 'text') return [kind];
  const r = ['chat'];
  if (!/mini|nano|lite|tiny|small|haiku|(^|[-_/.:])(1|2|3|4|7|8)b([-_/.:]|$)/.test(s)) r.push('teach');
  if (/code|coder|codestral|devstral|codex/.test(s)) r.push('code');
  return r;
};
exports.guessFree = (id) => /[:\-]free$/i.test(String(id));
