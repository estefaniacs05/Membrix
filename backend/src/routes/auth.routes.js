const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query, one, transaction } = require('../config/db');
const { signToken, authenticate } = require('../middleware/auth');
const { ah, ApiError, requireFields, validateEmail, validatePassword, slugify } = require('../utils/helpers');

const TENANT_FIELDS = `id, name, slug, category, description, logo_url, primary_color, secondary_color,
  accent_color, phone, email, address, auto_confirm`;

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, points: u.points, tenant_id: u.tenant_id });

async function session(user) {
  const tenant = await one(`SELECT ${TENANT_FIELDS} FROM tenants WHERE id = ?`, [user.tenant_id]);
  return { ok: true, token: signToken(user), user: publicUser(user), tenant };
}

/* ---------- 1. Registro Multi-Tenant: cualquier usuario crea su negocio ---------- */
router.post('/register-business', ah(async (req, res) => {
  requireFields(req.body, ['businessName', 'ownerName', 'email', 'password']);
  const email = validateEmail(req.body.email);
  const password = validatePassword(req.body.password);
  const { businessName, ownerName, phone, category } = req.body;

  const exists = await one("SELECT id FROM users WHERE email = ? AND role = 'owner'", [email]);
  if (exists) throw new ApiError(409, 'Ya existe un negocio registrado con ese correo');

  // slug único
  const base = slugify(businessName);
  let slug = base;
  for (let i = 2; await one('SELECT id FROM tenants WHERE slug = ?', [slug]); i++) slug = `${base}-${i}`;

  const hash = await bcrypt.hash(password, 10);
  const userId = await transaction(async (conn) => {
    const [t] = await conn.execute(
      'INSERT INTO tenants (name, slug, category, phone, email) VALUES (?,?,?,?,?)',
      [businessName.trim(), slug, category || 'Gimnasio', phone || null, email]
    );
    const tid = t.insertId;
    // Horario por defecto: L-V 7-21, Sáb 8-14, Dom cerrado
    for (let d = 0; d < 7; d++) {
      await conn.execute(
        'INSERT INTO business_hours (tenant_id, day_of_week, open_time, close_time, is_closed) VALUES (?,?,?,?,?)',
        [tid, d, d === 6 ? '08:00' : '07:00', d === 6 ? '14:00' : '21:00', d === 0 ? 1 : 0]
      );
    }
    const [u] = await conn.execute(
      "INSERT INTO users (tenant_id, role, name, email, phone, password_hash) VALUES (?, 'owner', ?,?,?,?)",
      [tid, ownerName.trim(), email, phone || null, hash]
    );
    return u.insertId;
  });

  const user = await one('SELECT * FROM users WHERE id = ?', [userId]);
  res.status(201).json(await session(user));
}));

/* ---------- Login del dueño / administrador ---------- */
router.post('/login-owner', ah(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const email = String(req.body.email).trim().toLowerCase();
  const user = await one("SELECT * FROM users WHERE email = ? AND role = 'owner' AND active = 1", [email]);
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new ApiError(401, 'Correo o contraseña incorrectos');
  }
  res.json(await session(user));
}));

/* ---------- Registro de cliente final dentro de un negocio ---------- */
router.post('/register-client', ah(async (req, res) => {
  requireFields(req.body, ['tenantId', 'name', 'email', 'password']);
  const email = validateEmail(req.body.email);
  const password = validatePassword(req.body.password);
  const tenant = await one('SELECT id, name FROM tenants WHERE id = ? AND active = 1', [req.body.tenantId]);
  if (!tenant) throw new ApiError(404, 'Negocio no encontrado');

  const exists = await one('SELECT id FROM users WHERE tenant_id = ? AND email = ?', [tenant.id, email]);
  if (exists) throw new ApiError(409, 'Ya tienes una cuenta en este negocio, inicia sesión');

  const hash = await bcrypt.hash(password, 10);
  const r = await query(
    "INSERT INTO users (tenant_id, role, name, email, phone, password_hash) VALUES (?, 'client', ?,?,?,?)",
    [tenant.id, req.body.name.trim(), email, req.body.phone || null, hash]
  );
  await query(
    "INSERT INTO notifications (tenant_id, user_id, type, title, body) VALUES (?,?,'system',?,?)",
    [tenant.id, r.insertId, `¡Bienvenido a ${tenant.name}! 👋`, 'Ya puedes agendar tus citas y consultar tu membresía desde la app.']
  );
  const user = await one('SELECT * FROM users WHERE id = ?', [r.insertId]);
  res.status(201).json(await session(user));
}));

/* ---------- Login de cliente (autenticación remota por negocio) ---------- */
router.post('/login-client', ah(async (req, res) => {
  requireFields(req.body, ['tenantId', 'email', 'password']);
  const email = String(req.body.email).trim().toLowerCase();
  const user = await one(
    "SELECT * FROM users WHERE tenant_id = ? AND email = ? AND role = 'client' AND active = 1",
    [req.body.tenantId, email]
  );
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new ApiError(401, 'Correo o contraseña incorrectos');
  }
  res.json(await session(user));
}));

/* ---------- Sesión actual ---------- */
router.get('/me', authenticate, ah(async (req, res) => {
  const user = await one('SELECT * FROM users WHERE id = ? AND active = 1', [req.user.id]);
  if (!user) throw new ApiError(401, 'Usuario no encontrado');
  const tenant = await one(`SELECT ${TENANT_FIELDS} FROM tenants WHERE id = ?`, [user.tenant_id]);
  res.json({ ok: true, user: publicUser(user), tenant });
}));

router.put('/me', authenticate, ah(async (req, res) => {
  requireFields(req.body, ['name']);
  await query('UPDATE users SET name = ?, phone = ? WHERE id = ?', [req.body.name.trim(), req.body.phone || null, req.user.id]);
  if (req.body.password) {
    const hash = await bcrypt.hash(validatePassword(req.body.password), 10);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
  }
  const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ ok: true, user: publicUser(user) });
}));

/* ---------- Registro del token del dispositivo para push (FCM) ---------- */
router.post('/device-token', authenticate, ah(async (req, res) => {
  await query('UPDATE users SET fcm_token = ? WHERE id = ?', [req.body.token || null, req.user.id]);
  res.json({ ok: true });
}));

module.exports = router;
