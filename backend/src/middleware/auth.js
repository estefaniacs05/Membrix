const jwt = require('jsonwebtoken');
const { ApiError } = require('../utils/helpers');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, tid: user.tenant_id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES || '7d' }
  );
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

/** Exige un JWT válido. Inyecta req.user = { id, tenantId, role }. */
function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new ApiError(401, 'Sesión requerida'));
  try {
    const p = verifyToken(token);
    req.user = { id: p.sub, tenantId: p.tid, role: p.role };
    next();
  } catch {
    next(new ApiError(401, 'Sesión expirada o inválida'));
  }
}

/** Restringe por rol (owner | client). */
const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'No tienes permiso para esta acción'));
  }
  next();
};

module.exports = { signToken, verifyToken, authenticate, requireRole };
