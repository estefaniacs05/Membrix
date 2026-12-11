/**
 * A.3 Gestión de clientes, membresías, vigencias y renovaciones.
 */
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query, one } = require('../../config/db');
const { ah, ApiError, requireFields, validateEmail } = require('../../utils/helpers');
const { assignMembership } = require('../../services/business');
const { notifyUser } = require('../../services/notify');

/* ---------------- Clientes ---------------- */
router.get('/clients', ah(async (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const clients = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.points, u.created_at,
            m.end_date, p.name AS plan_name, p.color AS plan_color,
            DATEDIFF(m.end_date, CURDATE()) AS days_left
       FROM users u
       LEFT JOIN memberships m ON m.id = (
            SELECT m2.id FROM memberships m2 WHERE m2.user_id = u.id AND m2.status = 'active' AND m2.end_date >= CURDATE()
            ORDER BY m2.end_date DESC LIMIT 1)
       LEFT JOIN plans p ON p.id = m.plan_id
      WHERE u.tenant_id = ? AND u.role = 'client' AND u.active = 1 AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)
      ORDER BY u.name`,
    [req.user.tenantId, q, q, q]
  );
  res.json({ ok: true, clients });
}));

router.post('/clients', ah(async (req, res) => {
  requireFields(req.body, ['name', 'email']);
  const email = validateEmail(req.body.email);
  // Contraseña temporal: el cliente puede cambiarla desde su app
  const temp = req.body.password || `Membrix${Math.floor(1000 + Math.random() * 9000)}`;
  const hash = await bcrypt.hash(temp, 10);
  const r = await query(
    "INSERT INTO users (tenant_id, role, name, email, phone, password_hash) VALUES (?, 'client', ?,?,?,?)",
    [req.user.tenantId, req.body.name.trim(), email, req.body.phone || null, hash]
  );
  res.status(201).json({ ok: true, id: r.insertId, tempPassword: temp });
}));

router.get('/clients/:id', ah(async (req, res) => {
  const tid = req.user.tenantId;
  const client = await one(
    "SELECT id, name, email, phone, points, created_at FROM users WHERE id = ? AND tenant_id = ? AND role = 'client'",
    [req.params.id, tid]
  );
  if (!client) throw new ApiError(404, 'Cliente no encontrado');
  const [memberships, appointments, visits, payments] = await Promise.all([
    query(
      `SELECT m.*, p.name AS plan_name, p.color AS plan_color, p.visits_included, DATEDIFF(m.end_date, CURDATE()) AS days_left
         FROM memberships m JOIN plans p ON p.id = m.plan_id WHERE m.user_id = ? AND m.tenant_id = ? ORDER BY m.start_date DESC`,
      [client.id, tid]),
    query(
      `SELECT a.id, a.start_at, a.status, a.price, s.name AS service_name, st.name AS staff_name
         FROM appointments a JOIN services s ON s.id = a.service_id LEFT JOIN staff st ON st.id = a.staff_id
        WHERE a.user_id = ? AND a.tenant_id = ? ORDER BY a.start_at DESC LIMIT 20`,
      [client.id, tid]),
    query('SELECT * FROM visits WHERE user_id = ? AND tenant_id = ? ORDER BY visited_at DESC LIMIT 20', [client.id, tid]),
    query('SELECT * FROM payments WHERE user_id = ? AND tenant_id = ? ORDER BY created_at DESC LIMIT 20', [client.id, tid])
  ]);
  res.json({ ok: true, client, memberships, appointments, visits, payments });
}));

/** Registrar visita manual (check-in en recepción). */
router.post('/clients/:id/checkin', ah(async (req, res) => {
  const tid = req.user.tenantId;
  const client = await one("SELECT id FROM users WHERE id = ? AND tenant_id = ? AND role = 'client'", [req.params.id, tid]);
  if (!client) throw new ApiError(404, 'Cliente no encontrado');
  const memb = await one(
    `SELECT m.*, p.visits_included, p.points_multiplier FROM memberships m JOIN plans p ON p.id = m.plan_id
      WHERE m.user_id = ? AND m.status = 'active' AND m.end_date >= CURDATE() ORDER BY m.end_date DESC LIMIT 1`,
    [client.id]
  );
  if (!memb) throw new ApiError(400, 'El cliente no tiene una membresía vigente');
  if (memb.visits_included !== null && memb.visits_used >= memb.visits_included) {
    throw new ApiError(400, 'El cliente ya utilizó todas las visitas de su plan');
  }
  const points = Math.round(10 * Number(memb.points_multiplier || 1));
  await query(
    'INSERT INTO visits (tenant_id, user_id, membership_id, description, points_earned) VALUES (?,?,?,?,?)',
    [tid, client.id, memb.id, req.body.description || 'Check-in en recepción', points]
  );
  await query('UPDATE memberships SET visits_used = visits_used + 1 WHERE id = ?', [memb.id]);
  await query('UPDATE users SET points = points + ? WHERE id = ?', [points, client.id]);
  await notifyUser(tid, client.id, 'system', 'Check-in registrado ✅', `¡Bienvenido! Sumaste ${points} puntos.`);
  res.json({ ok: true, points });
}));

/** Canjear puntos (beneficios acumulados). */
router.post('/clients/:id/redeem', ah(async (req, res) => {
  const pts = Number(req.body.points || 0);
  const client = await one("SELECT id, points FROM users WHERE id = ? AND tenant_id = ? AND role = 'client'", [req.params.id, req.user.tenantId]);
  if (!client) throw new ApiError(404, 'Cliente no encontrado');
  if (pts <= 0 || pts > client.points) throw new ApiError(400, 'Puntos insuficientes');
  await query('UPDATE users SET points = points - ? WHERE id = ?', [pts, client.id]);
  await notifyUser(req.user.tenantId, client.id, 'system', 'Canje de puntos 🎁', `Canjeaste ${pts} puntos por: ${req.body.reward || 'beneficio'}.`);
  res.json({ ok: true });
}));

/* ---------------- Membresías ---------------- */
router.get('/memberships', ah(async (req, res) => {
  const status = req.query.status;
  const params = [req.user.tenantId];
  let where = '';
  if (['active', 'scheduled', 'expired', 'cancelled'].includes(status)) { where = 'AND m.status = ?'; params.push(status); }
  const memberships = await query(
    `SELECT m.*, u.name AS client_name, p.name AS plan_name, p.color AS plan_color, p.visits_included,
            DATEDIFF(m.end_date, CURDATE()) AS days_left
       FROM memberships m JOIN users u ON u.id = m.user_id JOIN plans p ON p.id = m.plan_id
      WHERE m.tenant_id = ? ${where} ORDER BY m.end_date DESC LIMIT 200`,
    params
  );
  res.json({ ok: true, memberships });
}));

router.post('/memberships', ah(async (req, res) => {
  requireFields(req.body, ['userId', 'planId']);
  const membership = await assignMembership(req.user.tenantId, req.body.userId, req.body.planId, { method: req.body.method });
  res.status(201).json({ ok: true, membership });
}));

/** Renovación con el mismo plan. */
router.post('/memberships/:id/renew', ah(async (req, res) => {
  const m = await one('SELECT * FROM memberships WHERE id = ? AND tenant_id = ?', [req.params.id, req.user.tenantId]);
  if (!m) throw new ApiError(404, 'Membresía no encontrada');
  const membership = await assignMembership(req.user.tenantId, m.user_id, req.body.planId || m.plan_id, { method: req.body.method });
  res.status(201).json({ ok: true, membership });
}));

router.put('/memberships/:id/cancel', ah(async (req, res) => {
  const m = await one('SELECT * FROM memberships WHERE id = ? AND tenant_id = ?', [req.params.id, req.user.tenantId]);
  if (!m) throw new ApiError(404, 'Membresía no encontrada');
  await query("UPDATE memberships SET status = 'cancelled' WHERE id = ?", [m.id]);
  await notifyUser(req.user.tenantId, m.user_id, 'membership', 'Membresía cancelada', 'Tu membresía fue cancelada. Contacta al negocio para más información.');
  res.json({ ok: true });
}));

module.exports = router;
