/**
 * Catálogo de servicios, personal y planes de membresía (CRUD).
 * Todas las consultas filtran por tenant_id => aislamiento multi-tenant.
 */
const router = require('express').Router();
const { query, one } = require('../../config/db');
const { ah, ApiError, requireFields, validateColor, int } = require('../../utils/helpers');

const num = (v, d = 0) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? d : Number(v));

/* ============================ SERVICIOS ============================ */
router.get('/services', ah(async (req, res) => {
  const services = await query(
    `SELECT s.*, (SELECT COUNT(*) FROM staff_services ss WHERE ss.service_id = s.id) AS staff_count
       FROM services s WHERE s.tenant_id = ? AND s.active = 1 ORDER BY s.name`,
    [req.user.tenantId]
  );
  res.json({ ok: true, services });
}));

router.post('/services', ah(async (req, res) => {
  requireFields(req.body, ['name', 'duration_min', 'price']);
  const b = req.body;
  const r = await query(
    'INSERT INTO services (tenant_id, name, description, duration_min, price, points_reward, icon) VALUES (?,?,?,?,?,?,?)',
    [req.user.tenantId, b.name.trim(), b.description || null, Math.max(5, num(b.duration_min, 60)), num(b.price), num(b.points_reward, 10), b.icon || 'sparkles-outline']
  );
  res.status(201).json({ ok: true, service: await one('SELECT * FROM services WHERE id = ?', [r.insertId]) });
}));

router.put('/services/:id', ah(async (req, res) => {
  requireFields(req.body, ['name', 'duration_min', 'price']);
  const b = req.body;
  const r = await query(
    'UPDATE services SET name = ?, description = ?, duration_min = ?, price = ?, points_reward = ?, icon = ? WHERE id = ? AND tenant_id = ?',
    [b.name.trim(), b.description || null, Math.max(5, num(b.duration_min, 60)), num(b.price), num(b.points_reward, 10), b.icon || 'sparkles-outline', req.params.id, req.user.tenantId]
  );
  if (!r.affectedRows) throw new ApiError(404, 'Servicio no encontrado');
  res.json({ ok: true, service: await one('SELECT * FROM services WHERE id = ?', [req.params.id]) });
}));

router.delete('/services/:id', ah(async (req, res) => {
  await query('UPDATE services SET active = 0 WHERE id = ? AND tenant_id = ?', [req.params.id, req.user.tenantId]);
  res.json({ ok: true });
}));

/* ============================ PERSONAL ============================ */
async function setStaffServices(tenantId, staffId, serviceIds) {
  await query('DELETE FROM staff_services WHERE staff_id = ?', [staffId]);
  const ids = (Array.isArray(serviceIds) ? serviceIds : []).map(int).filter(Boolean);
  for (const sid of ids) {
    const ok = await one('SELECT id FROM services WHERE id = ? AND tenant_id = ?', [sid, tenantId]);
    if (ok) await query('INSERT IGNORE INTO staff_services (staff_id, service_id) VALUES (?,?)', [staffId, sid]);
  }
}

router.get('/staff', ah(async (req, res) => {
  const staff = await query(
    `SELECT st.*,
            (SELECT GROUP_CONCAT(ss.service_id) FROM staff_services ss WHERE ss.staff_id = st.id) AS service_ids,
            (SELECT COUNT(*) FROM appointments a WHERE a.staff_id = st.id AND DATE(a.start_at) = CURDATE() AND a.status <> 'cancelled') AS today_count
       FROM staff st WHERE st.tenant_id = ? AND st.active = 1 ORDER BY st.name`,
    [req.user.tenantId]
  );
  staff.forEach((s) => { s.service_ids = s.service_ids ? s.service_ids.split(',').map(Number) : []; });
  res.json({ ok: true, staff });
}));

router.post('/staff', ah(async (req, res) => {
  requireFields(req.body, ['name']);
  const b = req.body;
  const r = await query(
    'INSERT INTO staff (tenant_id, name, specialty, email, phone, color) VALUES (?,?,?,?,?,?)',
    [req.user.tenantId, b.name.trim(), b.specialty || null, b.email || null, b.phone || null, validateColor(b.color, '#6366F1')]
  );
  await setStaffServices(req.user.tenantId, r.insertId, b.service_ids);
  res.status(201).json({ ok: true, id: r.insertId });
}));

router.put('/staff/:id', ah(async (req, res) => {
  requireFields(req.body, ['name']);
  const b = req.body;
  const r = await query(
    'UPDATE staff SET name = ?, specialty = ?, email = ?, phone = ?, color = ? WHERE id = ? AND tenant_id = ?',
    [b.name.trim(), b.specialty || null, b.email || null, b.phone || null, validateColor(b.color, '#6366F1'), req.params.id, req.user.tenantId]
  );
  if (!r.affectedRows) throw new ApiError(404, 'Empleado no encontrado');
  await setStaffServices(req.user.tenantId, req.params.id, b.service_ids);
  res.json({ ok: true });
}));

router.delete('/staff/:id', ah(async (req, res) => {
  await query('UPDATE staff SET active = 0 WHERE id = ? AND tenant_id = ?', [req.params.id, req.user.tenantId]);
  res.json({ ok: true });
}));

/* ============================ PLANES ============================ */
router.get('/plans', ah(async (req, res) => {
  const plans = await query(
    `SELECT p.*, (SELECT COUNT(*) FROM memberships m WHERE m.plan_id = p.id AND m.status = 'active' AND m.end_date >= CURDATE()) AS active_members
       FROM plans p WHERE p.tenant_id = ? AND p.active = 1 ORDER BY p.price`,
    [req.user.tenantId]
  );
  res.json({ ok: true, plans });
}));

function planValues(b) {
  return [
    b.name.trim(), b.description || null, num(b.price), Math.max(1, num(b.duration_days, 30)),
    b.visits_included === '' || b.visits_included === null || b.visits_included === undefined ? null : num(b.visits_included),
    Math.min(100, Math.max(0, num(b.discount_percent))), Math.max(1, num(b.points_multiplier, 1)),
    b.benefits || null, validateColor(b.color, '#4F46E5')
  ];
}

router.post('/plans', ah(async (req, res) => {
  requireFields(req.body, ['name', 'price', 'duration_days']);
  const r = await query(
    `INSERT INTO plans (name, description, price, duration_days, visits_included, discount_percent, points_multiplier, benefits, color, tenant_id)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [...planValues(req.body), req.user.tenantId]
  );
  res.status(201).json({ ok: true, plan: await one('SELECT * FROM plans WHERE id = ?', [r.insertId]) });
}));

router.put('/plans/:id', ah(async (req, res) => {
  requireFields(req.body, ['name', 'price', 'duration_days']);
  const r = await query(
    `UPDATE plans SET name = ?, description = ?, price = ?, duration_days = ?, visits_included = ?, discount_percent = ?,
            points_multiplier = ?, benefits = ?, color = ? WHERE id = ? AND tenant_id = ?`,
    [...planValues(req.body), req.params.id, req.user.tenantId]
  );
  if (!r.affectedRows) throw new ApiError(404, 'Plan no encontrado');
  res.json({ ok: true });
}));

router.delete('/plans/:id', ah(async (req, res) => {
  await query('UPDATE plans SET active = 0 WHERE id = ? AND tenant_id = ?', [req.params.id, req.user.tenantId]);
  res.json({ ok: true });
}));

module.exports = router;
