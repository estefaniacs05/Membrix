/**
 * Endpoints públicos: catálogo de negocios para que el cliente elija el suyo.
 */
const router = require('express').Router();
const { query, one } = require('../config/db');
const { ah, ApiError } = require('../utils/helpers');

router.get('/tenants', ah(async (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const tenants = await query(
    `SELECT t.id, t.name, t.slug, t.category, t.description, t.logo_url, t.primary_color, t.secondary_color,
            t.accent_color, t.address,
            (SELECT COUNT(*) FROM services s WHERE s.tenant_id = t.id AND s.active = 1) AS services_count
       FROM tenants t
      WHERE t.active = 1 AND (t.name LIKE ? OR t.category LIKE ? OR t.slug LIKE ?)
      ORDER BY t.name LIMIT 50`,
    [q, q, q]
  );
  res.json({ ok: true, tenants });
}));

router.get('/tenants/:slug', ah(async (req, res) => {
  const tenant = await one(
    `SELECT id, name, slug, category, description, logo_url, primary_color, secondary_color, accent_color,
            phone, email, address FROM tenants WHERE slug = ? AND active = 1`,
    [req.params.slug]
  );
  if (!tenant) throw new ApiError(404, 'Negocio no encontrado');
  const [services, plans, hours] = await Promise.all([
    query('SELECT id, name, description, duration_min, price, icon FROM services WHERE tenant_id = ? AND active = 1 ORDER BY name', [tenant.id]),
    query('SELECT id, name, description, price, duration_days, visits_included, benefits, color FROM plans WHERE tenant_id = ? AND active = 1 ORDER BY price', [tenant.id]),
    query('SELECT day_of_week, open_time, close_time, is_closed FROM business_hours WHERE tenant_id = ? ORDER BY day_of_week', [tenant.id])
  ]);
  res.json({ ok: true, tenant, services, plans, hours });
}));

module.exports = router;
