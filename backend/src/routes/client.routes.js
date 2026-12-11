/**
 * B. Módulo Cliente Final: agenda, membresía, puntos y notificaciones.
 * El tenant SIEMPRE se toma del token, nunca del body => aislamiento seguro.
 */
const router = require('express').Router();
const { query, one } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { ah, ApiError, requireFields, toSql, parseLocal } = require('../utils/helpers');
const {
  getActiveMembership, getStaffForService, getAvailability, getAppointment, fmtWhen
} = require('../services/business');
const { notifyUser } = require('../services/notify');
const { emitToAdmins } = require('../services/realtime');

router.use(authenticate, requireRole('client'));

/* ---------------- Inicio ---------------- */
router.get('/home', ah(async (req, res) => {
  const { tenantId: tid, id: uid } = req.user;
  const [user, membership, next, unread, services] = await Promise.all([
    one('SELECT id, name, email, phone, points FROM users WHERE id = ?', [uid]),
    getActiveMembership(tid, uid),
    one(
      `SELECT a.id, a.start_at, a.status, s.name AS service_name, s.icon, st.name AS staff_name
         FROM appointments a JOIN services s ON s.id = a.service_id LEFT JOIN staff st ON st.id = a.staff_id
        WHERE a.user_id = ? AND a.start_at >= NOW() AND a.status IN ('pending','confirmed')
        ORDER BY a.start_at LIMIT 1`, [uid]),
    one('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL', [uid]),
    query('SELECT id, name, description, duration_min, price, icon FROM services WHERE tenant_id = ? AND active = 1 ORDER BY name LIMIT 8', [tid])
  ]);
  res.json({ ok: true, user, membership, next, unread: unread.c, services });
}));

/* ---------------- Catálogo para agendar ---------------- */
router.get('/services', ah(async (req, res) => {
  const services = await query('SELECT id, name, description, duration_min, price, points_reward, icon FROM services WHERE tenant_id = ? AND active = 1 ORDER BY name', [req.user.tenantId]);
  const memb = await getActiveMembership(req.user.tenantId, req.user.id);
  const discount = memb?.discount_percent || 0;
  services.forEach((s) => { s.final_price = Math.round(s.price * (100 - discount)) / 100; });
  res.json({ ok: true, services, discount });
}));

router.get('/staff', ah(async (req, res) => {
  if (!req.query.serviceId) throw new ApiError(400, 'serviceId requerido');
  res.json({ ok: true, staff: await getStaffForService(req.user.tenantId, req.query.serviceId) });
}));

router.get('/availability', ah(async (req, res) => {
  const { serviceId, date, staffId } = req.query;
  if (!serviceId) throw new ApiError(400, 'serviceId requerido');
  res.json({ ok: true, ...(await getAvailability(req.user.tenantId, serviceId, date, staffId || null)) });
}));

/* ---------------- Citas ---------------- */
router.post('/appointments', ah(async (req, res) => {
  requireFields(req.body, ['serviceId', 'date', 'time']);
  const { tenantId: tid, id: uid } = req.user;
  const { serviceId, date, time, staffId, notes } = req.body;

  const service = await one('SELECT * FROM services WHERE id = ? AND tenant_id = ? AND active = 1', [serviceId, tid]);
  if (!service) throw new ApiError(404, 'Servicio no encontrado');

  // Validar contra disponibilidad real (evita doble reservación)
  const avail = await getAvailability(tid, serviceId, date, staffId || null);
  const slot = avail.slots.find((s) => s.time === time);
  if (!slot) throw new ApiError(409, 'Ese horario ya no está disponible, elige otro');
  const assignedStaff = staffId ? Number(staffId) : slot.staffIds[0];

  const start = parseLocal(date, time);
  const end = new Date(start.getTime() + service.duration_min * 60000);
  const memb = await getActiveMembership(tid, uid);
  const price = Math.round(service.price * (100 - (memb?.discount_percent || 0))) / 100;
  const tenant = await one('SELECT auto_confirm FROM tenants WHERE id = ?', [tid]);
  const status = tenant.auto_confirm ? 'confirmed' : 'pending';

  const r = await query(
    `INSERT INTO appointments (tenant_id, user_id, service_id, staff_id, start_at, end_at, status, price, notes)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [tid, uid, service.id, assignedStaff, toSql(start), toSql(end), status, price, notes ? String(notes).slice(0, 500) : null]
  );
  const appt = await getAppointment(tid, r.insertId);

  if (status === 'confirmed') {
    await notifyUser(tid, uid, 'confirmation', 'Cita confirmada ✅', `Tu ${service.name} con ${appt.staff_name || 'nuestro equipo'} el ${fmtWhen(appt.start_at)} quedó confirmada.`, { appointmentId: appt.id });
  } else {
    await notifyUser(tid, uid, 'confirmation', 'Solicitud recibida ⏳', `Recibimos tu solicitud de ${service.name} para el ${fmtWhen(appt.start_at)}. Te avisaremos al confirmarla.`, { appointmentId: appt.id });
  }
  emitToAdmins(tid, 'appointment:new', appt);
  res.status(201).json({ ok: true, appointment: appt });
}));

router.get('/appointments', ah(async (req, res) => {
  const appointments = await query(
    `SELECT a.*, s.name AS service_name, s.icon, s.duration_min, st.name AS staff_name, st.color AS staff_color
       FROM appointments a JOIN services s ON s.id = a.service_id LEFT JOIN staff st ON st.id = a.staff_id
      WHERE a.user_id = ? AND a.tenant_id = ? ORDER BY a.start_at DESC LIMIT 100`,
    [req.user.id, req.user.tenantId]
  );
  res.json({ ok: true, appointments });
}));

router.put('/appointments/:id/cancel', ah(async (req, res) => {
  const appt = await getAppointment(req.user.tenantId, req.params.id);
  if (!appt || appt.user_id !== req.user.id) throw new ApiError(404, 'Cita no encontrada');
  if (!['pending', 'confirmed'].includes(appt.status)) throw new ApiError(400, 'Esta cita ya no se puede cancelar');
  if (appt.start_at <= toSql(new Date())) throw new ApiError(400, 'No puedes cancelar una cita pasada');
  await query("UPDATE appointments SET status = 'cancelled' WHERE id = ?", [appt.id]);
  emitToAdmins(req.user.tenantId, 'appointment:cancelled', { ...appt, status: 'cancelled' });
  res.json({ ok: true });
}));

/* ---------------- Membresía, visitas y puntos ---------------- */
router.get('/membership', ah(async (req, res) => {
  const { tenantId: tid, id: uid } = req.user;
  const [current, history, visits, user, plans, upcoming] = await Promise.all([
    getActiveMembership(tid, uid),
    query(
      `SELECT m.*, p.name AS plan_name, p.color AS plan_color FROM memberships m JOIN plans p ON p.id = m.plan_id
        WHERE m.user_id = ? AND m.tenant_id = ? ORDER BY m.start_date DESC`, [uid, tid]),
    query('SELECT * FROM visits WHERE user_id = ? AND tenant_id = ? ORDER BY visited_at DESC LIMIT 50', [uid, tid]),
    one('SELECT points FROM users WHERE id = ?', [uid]),
    query('SELECT id, name, description, price, duration_days, visits_included, discount_percent, benefits, color FROM plans WHERE tenant_id = ? AND active = 1 ORDER BY price', [tid]),
    one("SELECT m.start_date, p.name AS plan_name FROM memberships m JOIN plans p ON p.id = m.plan_id WHERE m.user_id = ? AND m.status = 'scheduled' ORDER BY m.start_date LIMIT 1", [uid])
  ]);
  const level = user.points >= 1000 ? 'Platino' : user.points >= 500 ? 'Oro' : user.points >= 200 ? 'Plata' : 'Bronce';
  const nextLevel = user.points >= 1000 ? null : user.points >= 500 ? 1000 : user.points >= 200 ? 500 : 200;
  res.json({ ok: true, current, upcoming, history, visits, points: user.points, level, nextLevel, plans });
}));

/* ---------------- Notificaciones ---------------- */
router.get('/notifications', ah(async (req, res) => {
  const notifications = await query(
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [req.user.id]
  );
  res.json({ ok: true, notifications });
}));

router.put('/notifications/read-all', ah(async (req, res) => {
  await query('UPDATE notifications SET read_at = NOW() WHERE user_id = ? AND read_at IS NULL', [req.user.id]);
  res.json({ ok: true });
}));

router.put('/notifications/:id/read', ah(async (req, res) => {
  await query('UPDATE notifications SET read_at = NOW() WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ ok: true });
}));

module.exports = router;
