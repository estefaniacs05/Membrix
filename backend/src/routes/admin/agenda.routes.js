/**
 * A.4 Gestión de agenda y personal + envío de promociones.
 */
const router = require('express').Router();
const { query, one } = require('../../config/db');
const { ah, ApiError, requireFields } = require('../../utils/helpers');
const { getAppointment, completeAppointment, STATUS_TEXT, fmtWhen } = require('../../services/business');
const { notifyUser, notifyAllClients } = require('../../services/notify');
const { emitToUser } = require('../../services/realtime');

const STATUSES = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'];

router.get('/appointments', ah(async (req, res) => {
  const params = [req.user.tenantId];
  let where = '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '')) { where += ' AND DATE(a.start_at) = ?'; params.push(req.query.date); }
  if (STATUSES.includes(req.query.status)) { where += ' AND a.status = ?'; params.push(req.query.status); }
  if (req.query.staffId) { where += ' AND a.staff_id = ?'; params.push(req.query.staffId); }
  const appointments = await query(
    `SELECT a.*, s.name AS service_name, s.duration_min, s.icon, st.name AS staff_name, st.color AS staff_color,
            u.name AS client_name, u.phone AS client_phone
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users u ON u.id = a.user_id
       LEFT JOIN staff st ON st.id = a.staff_id
      WHERE a.tenant_id = ? ${where}
      ORDER BY a.start_at LIMIT 300`,
    params
  );
  res.json({ ok: true, appointments });
}));

/** Cambiar estatus de atención y/o asignar personal. */
router.put('/appointments/:id', ah(async (req, res) => {
  const tid = req.user.tenantId;
  const appt = await getAppointment(tid, req.params.id);
  if (!appt) throw new ApiError(404, 'Cita no encontrada');

  const { status, staffId } = req.body;
  if (status && !STATUSES.includes(status)) throw new ApiError(400, 'Estatus inválido');

  if (staffId !== undefined && Number(staffId) !== appt.staff_id) {
    const st = await one('SELECT id FROM staff WHERE id = ? AND tenant_id = ? AND active = 1', [staffId, tid]);
    if (!st) throw new ApiError(404, 'Empleado no encontrado');
    const clash = await one(
      `SELECT id FROM appointments WHERE staff_id = ? AND id <> ? AND status NOT IN ('cancelled','no_show')
         AND start_at < ? AND end_at > ?`,
      [staffId, appt.id, appt.end_at, appt.start_at]
    );
    if (clash) throw new ApiError(409, 'Ese profesional ya tiene una cita en ese horario');
    await query('UPDATE appointments SET staff_id = ? WHERE id = ?', [staffId, appt.id]);
  }

  if (status && status !== appt.status) {
    await query('UPDATE appointments SET status = ? WHERE id = ?', [status, appt.id]);
    const when = fmtWhen(appt.start_at);
    if (status === 'confirmed') {
      await notifyUser(tid, appt.user_id, 'confirmation', 'Cita confirmada ✅', `Tu ${appt.service_name} del ${when} está confirmada.`, { appointmentId: appt.id });
    } else if (status === 'cancelled') {
      await notifyUser(tid, appt.user_id, 'confirmation', 'Cita cancelada', `Tu ${appt.service_name} del ${when} fue cancelada por el negocio.`, { appointmentId: appt.id });
    } else if (status === 'completed') {
      await completeAppointment({ ...appt, status });
    } else {
      emitToUser(appt.user_id, 'appointment:updated', { id: appt.id, status, text: STATUS_TEXT[status] });
    }
  }
  res.json({ ok: true, appointment: await getAppointment(tid, appt.id) });
}));

/* ---------------- Promociones ---------------- */
router.get('/promotions', ah(async (req, res) => {
  const promotions = await query('SELECT * FROM promotions WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 50', [req.user.tenantId]);
  res.json({ ok: true, promotions });
}));

router.post('/promotions', ah(async (req, res) => {
  requireFields(req.body, ['title', 'body']);
  const title = String(req.body.title).slice(0, 160);
  const body = String(req.body.body).slice(0, 500);
  const sent = await notifyAllClients(req.user.tenantId, 'promotion', title, body);
  await query('INSERT INTO promotions (tenant_id, title, body, sent_count) VALUES (?,?,?,?)', [req.user.tenantId, title, body, sent]);
  res.status(201).json({ ok: true, sent });
}));

module.exports = router;
