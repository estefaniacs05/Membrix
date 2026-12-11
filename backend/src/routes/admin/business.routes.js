/**
 * A.2 Personalización del negocio (branding, horarios) + Dashboard.
 */
const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const { query, one } = require('../../config/db');
const { ah, ApiError, requireFields, validateColor } = require('../../utils/helpers');

/* ---------------- Dashboard ---------------- */
router.get('/dashboard', ah(async (req, res) => {
  const tid = req.user.tenantId;
  const [stats] = await query(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE tenant_id = ? AND role = 'client' AND active = 1) AS clients,
       (SELECT COUNT(*) FROM memberships WHERE tenant_id = ? AND status = 'active' AND end_date >= CURDATE()) AS active_memberships,
       (SELECT COUNT(*) FROM appointments WHERE tenant_id = ? AND DATE(start_at) = CURDATE() AND status NOT IN ('cancelled')) AS today_appointments,
       (SELECT COUNT(*) FROM appointments WHERE tenant_id = ? AND status = 'pending' AND start_at >= NOW()) AS pending_appointments,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE tenant_id = ? AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())) AS month_revenue,
       (SELECT COUNT(*) FROM visits WHERE tenant_id = ? AND visited_at >= CURDATE() - INTERVAL 30 DAY) AS visits_30d`,
    [tid, tid, tid, tid, tid, tid]
  );
  const upcoming = await query(
    `SELECT a.id, a.start_at, a.status, s.name AS service_name, u.name AS client_name, st.name AS staff_name
       FROM appointments a JOIN services s ON s.id = a.service_id JOIN users u ON u.id = a.user_id
       LEFT JOIN staff st ON st.id = a.staff_id
      WHERE a.tenant_id = ? AND a.start_at >= NOW() AND a.status IN ('pending','confirmed')
      ORDER BY a.start_at LIMIT 6`, [tid]
  );
  const expiring = await query(
    `SELECT m.id, m.end_date, DATEDIFF(m.end_date, CURDATE()) AS days_left, u.id AS user_id, u.name AS client_name, p.name AS plan_name
       FROM memberships m JOIN users u ON u.id = m.user_id JOIN plans p ON p.id = m.plan_id
      WHERE m.tenant_id = ? AND m.status = 'active' AND m.end_date BETWEEN CURDATE() AND CURDATE() + INTERVAL 7 DAY
      ORDER BY m.end_date LIMIT 6`, [tid]
  );
  const weekly = await query(
    `SELECT DATE(start_at) AS day, COUNT(*) AS total FROM appointments
      WHERE tenant_id = ? AND start_at >= CURDATE() - INTERVAL 6 DAY AND start_at < CURDATE() + INTERVAL 1 DAY
        AND status <> 'cancelled' GROUP BY DATE(start_at)`, [tid]
  );
  res.json({ ok: true, stats, upcoming, expiring, weekly });
}));

/* ---------------- Perfil y branding ---------------- */
router.get('/business', ah(async (req, res) => {
  const tenant = await one('SELECT * FROM tenants WHERE id = ?', [req.user.tenantId]);
  res.json({ ok: true, tenant });
}));

router.put('/business', ah(async (req, res) => {
  requireFields(req.body, ['name']);
  const b = req.body;
  const cur = await one('SELECT * FROM tenants WHERE id = ?', [req.user.tenantId]);
  await query(
    `UPDATE tenants SET name = ?, category = ?, description = ?, primary_color = ?, secondary_color = ?, accent_color = ?,
            phone = ?, email = ?, address = ?, auto_confirm = ? WHERE id = ?`,
    [
      b.name.trim(), b.category || cur.category, b.description || null,
      validateColor(b.primary_color, cur.primary_color),
      validateColor(b.secondary_color, cur.secondary_color),
      validateColor(b.accent_color, cur.accent_color),
      b.phone || null, b.email || null, b.address || null, b.auto_confirm ? 1 : 0, req.user.tenantId
    ]
  );
  res.json({ ok: true, tenant: await one('SELECT * FROM tenants WHERE id = ?', [req.user.tenantId]) });
}));

/* ---------------- Logotipo (subida de imagen) ---------------- */
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '../../../uploads'),
    filename: (req, file, cb) => cb(null, `logo-t${req.user.tenantId}-${Date.now()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.mimetype);
    cb(ok ? null : new ApiError(400, 'Formato no permitido (PNG, JPG, WEBP o SVG)'), ok);
  }
});

router.post('/business/logo', upload.single('logo'), ah(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Selecciona una imagen');
  const base = (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const url = `${base}/uploads/${req.file.filename}`;
  await query('UPDATE tenants SET logo_url = ? WHERE id = ?', [url, req.user.tenantId]);
  res.json({ ok: true, logo_url: url });
}));

/* ---------------- Horarios de atención ---------------- */
router.get('/hours', ah(async (req, res) => {
  const hours = await query('SELECT * FROM business_hours WHERE tenant_id = ? ORDER BY day_of_week', [req.user.tenantId]);
  res.json({ ok: true, hours });
}));

router.put('/hours', ah(async (req, res) => {
  const list = Array.isArray(req.body.hours) ? req.body.hours : [];
  const T = /^\d{2}:\d{2}(:\d{2})?$/;
  for (const h of list) {
    const d = Number(h.day_of_week);
    if (d < 0 || d > 6 || !T.test(h.open_time) || !T.test(h.close_time)) throw new ApiError(400, 'Horario inválido');
    if (!h.is_closed && h.open_time >= h.close_time) throw new ApiError(400, 'La hora de apertura debe ser menor a la de cierre');
    await query(
      `INSERT INTO business_hours (tenant_id, day_of_week, open_time, close_time, is_closed) VALUES (?,?,?,?,?)
       ON DUPLICATE KEY UPDATE open_time = VALUES(open_time), close_time = VALUES(close_time), is_closed = VALUES(is_closed)`,
      [req.user.tenantId, d, h.open_time, h.close_time, h.is_closed ? 1 : 0]
    );
  }
  const hours = await query('SELECT * FROM business_hours WHERE tenant_id = ? ORDER BY day_of_week', [req.user.tenantId]);
  res.json({ ok: true, hours });
}));

module.exports = router;
