class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Envuelve handlers async para enviar errores al middleware central. */
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Valida campos obligatorios del body. */
function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw new ApiError(400, `Campos obligatorios: ${missing.join(', ')}`);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validateEmail(email) {
  if (!EMAIL_RE.test(String(email || '').trim())) throw new ApiError(400, 'Correo electrónico inválido');
  return String(email).trim().toLowerCase();
}

function validatePassword(pwd) {
  const p = String(pwd || '');
  if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) {
    throw new ApiError(400, 'La contraseña debe tener al menos 8 caracteres, letras y números');
  }
  return p;
}

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
function validateColor(c, fallback) {
  return HEX_RE.test(c || '') ? c : fallback;
}

function slugify(text) {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    .slice(0, 120) || 'negocio';
}

const pad = (n) => String(n).padStart(2, '0');
/** Date -> 'YYYY-MM-DD HH:mm:ss' en hora local. */
function toSql(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}
/** Date -> 'YYYY-MM-DD' en hora local. */
function toDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** 'YYYY-MM-DD' + 'HH:mm' -> Date local */
function parseLocal(date, time = '00:00') {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi || 0, 0);
}
function addDays(dateStr, days) {
  const d = parseLocal(dateStr);
  d.setDate(d.getDate() + days);
  return toDate(d);
}
function int(v) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? null : n;
}

module.exports = {
  ApiError, ah, requireFields, validateEmail, validatePassword, validateColor,
  slugify, toSql, toDate, parseLocal, addDays, int, pad
};
