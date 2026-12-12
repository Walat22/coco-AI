exports.ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
exports.int = (x) => { const n = Number(x); return Number.isInteger(n) && n > 0 ? n : null; };
exports.str = (x, min, max) => (typeof x === 'string' && x.trim().length >= min && x.trim().length <= max ? x.trim() : null);
