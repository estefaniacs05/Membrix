/**
 * Reglas de negocio compartidas: membresías, disponibilidad y cierre de citas.
 */
const { query, one } = require('../config/db');
const { ApiError, toSql, toDate, parseLocal, addDays, pad } = require('../utils/helpers');
const { notifyUser } = require('./notify');

const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/* ------------------------------ MEMBRESÍAS ------------------------------ */

/** Membresía vigente del cliente (con datos del plan) o null. */
async function getActiveMembership(tenantId, userId) {
  return one(
    `SELECT m.*, p.name AS plan_name, p.color AS plan_color, p.visits_included, p.discount_percent,
            p.points_multiplier, p.benefits, p.price AS plan_price, p.duration_days,
            DATEDIFF(m.end_date, CURDATE()) AS days_left
       FROM memberships m JOIN plans p ON p.id = m.plan_id
      WHERE m.tenant_id = ? AND m.user_id = ? AND m.status = 'active' AND m.end_date >= CURDATE()
      ORDER BY m.end_date DESC LIMIT 1`,
    [tenantId, userId]
  );
}

/**
 * Asigna o renueva un plan. Si el cliente ya tiene una membresía vigente,
 * la nueva se programa al terminar la actual (renovación sin perder días).
 */
async function assignMembership(tenantId, userId, planId, { method = 'efectivo', concept } = {}) {
  const plan = await one('SELECT * FROM plans WHERE id = ? AND tenant_id = ? AND active = 1', [planId, tenantId]);
  if (!plan) throw new ApiError(404, 'Plan no encontrado');
  const client = await one("SELECT id, name FROM users WHERE id = ? AND tenant_id = ? AND role = 'client'", [userId, tenantId]);
  if (!client) throw new ApiError(404, 'Cliente no encontrado');

  const last = await one(
    `SELECT end_date FROM memberships
      WHERE tenant_id = ? AND user_id = ? AND status IN ('active','scheduled') AND end_date >= CURDATE()
      ORDER BY end_date DESC LIMIT 1`,
    [tenantId, userId]
  );
  const today = toDate(new Date());
  const start = last ? addDays(last.end_date, 1) : today;
  const end = addDays(start, plan.duration_days - 1);
  const status = start > today ? 'scheduled' : 'active';

  const r = await query(
    'INSERT INTO memberships (tenant_id, user_id, plan_id, start_date, end_date, status) VALUES (?,?,?,?,?,?)',
    [tenantId, userId, plan.id, start, end, status]
  );
  await query(
    'INSERT INTO payments (tenant_id, user_id, membership_id, amount, concept, method) VALUES (?,?,?,?,?,?)',
    [tenantId, userId, r.insertId, plan.price, concept || `${last ? 'Renovación' : 'Alta'} plan ${plan.name}`, method]
  );

  await notifyUser(
    tenantId, userId, 'membership',
    last ? '¡Membresía renovada! 🎉' : '¡Bienvenido a tu nueva membresía! 🎉',
    `Plan ${plan.name} vigente del ${start} al ${end}.`
  );
  return one('SELECT * FROM memberships WHERE id = ?', [r.insertId]);
}

/** Activa membresías programadas y vence las que expiraron. */
async function refreshMembershipStatuses() {
  await query("UPDATE memberships SET status = 'active' WHERE status = 'scheduled' AND start_date <= CURDATE()");
  const expired = await query("SELECT m.id, m.tenant_id, m.user_id, p.name FROM memberships m JOIN plans p ON p.id = m.plan_id WHERE m.status = 'active' AND m.end_date < CURDATE()");
  for (const m of expired) {
    await query("UPDATE memberships SET status = 'expired' WHERE id = ?", [m.id]);
    const hasNext = await one("SELECT id FROM memberships WHERE user_id = ? AND status IN ('active','scheduled') AND end_date >= CURDATE()", [m.user_id]);
    if (!hasNext) {
      await notifyUser(m.tenant_id, m.user_id, 'membership', 'Tu membresía venció', `Tu plan ${m.name} ha vencido. Renuévalo para seguir disfrutando tus beneficios.`);
    }
  }
}

/* ---------------------------- DISPONIBILIDAD ---------------------------- */

async function getStaffForService(tenantId, serviceId) {
  let staff = await query(
    `SELECT s.id, s.name, s.specialty, s.color FROM staff s
       JOIN staff_services ss ON ss.staff_id = s.id
      WHERE s.tenant_id = ? AND s.active = 1 AND ss.service_id = ? ORDER BY s.name`,
    [tenantId, serviceId]
  );
  if (!staff.length) {
    staff = await query('SELECT id, name, specialty, color FROM staff WHERE tenant_id = ? AND active = 1 ORDER BY name', [tenantId]);
  }
  return staff;
}

/**
 * Calcula los horarios disponibles de un día para un servicio.
 * Devuelve [{ time: 'HH:mm', staffIds: [..] }]
 */
async function getAvailability(tenantId, serviceId, date, staffId = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new ApiError(400, 'Fecha inválida');
  const service = await one('SELECT * FROM services WHERE id = ? AND tenant_id = ? AND active = 1', [serviceId, tenantId]);
  if (!service) throw new ApiError(404, 'Servicio no encontrado');

  const dow = parseLocal(date).getDay();
  const hours = await one('SELECT * FROM business_hours WHERE tenant_id = ? AND day_of_week = ?', [tenantId, dow]);
  if (!hours || hours.is_closed) return { closed: true, slots: [], dayName: DAY_NAMES[dow] };

  let staff = await getStaffForService(tenantId, serviceId);
  if (staffId) staff = staff.filter((s) => s.id === Number(staffId));
  if (!staff.length) return { closed: false, slots: [], dayName: DAY_NAMES[dow] };

  const ids = staff.map((s) => s.id);
  const busy = await query(
    `SELECT staff_id, start_at, end_at FROM appointments
      WHERE tenant_id = ? AND staff_id IN (${ids.map(() => '?').join(',')})
        AND DATE(start_at) = ? AND status NOT IN ('cancelled','no_show')`,
    [tenantId, ...ids, date]
  );

  const open = parseLocal(date, hours.open_time.slice(0, 5));
  const close = parseLocal(date, hours.close_time.slice(0, 5));
  const minStart = new Date(Date.now() + 15 * 60000); // al menos 15 min de anticipación
  const step = 30;
  const slots = [];

  for (let t = new Date(open); t.getTime() + service.duration_min * 60000 <= close.getTime(); t = new Date(t.getTime() + step * 60000)) {
    if (t < minStart) continue;
    const s = toSql(t);
    const e = toSql(new Date(t.getTime() + service.duration_min * 60000));
    const free = ids.filter((id) => !busy.some((b) => b.staff_id === id && b.start_at < e && b.end_at > s));
    if (free.length) slots.push({ time: `${pad(t.getHours())}:${pad(t.getMinutes())}`, staffIds: free });
  }
  return { closed: false, slots, dayName: DAY_NAMES[dow], open: hours.open_time.slice(0, 5), close: hours.close_time.slice(0, 5) };
}

/* ------------------------------ CITAS ------------------------------ */

async function getAppointment(tenantId, id) {
  return one(
    `SELECT a.*, s.name AS service_name, s.duration_min, s.icon, st.name AS staff_name, st.color AS staff_color,
            u.name AS client_name, u.phone AS client_phone, u.email AS client_email
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users u ON u.id = a.user_id
       LEFT JOIN staff st ON st.id = a.staff_id
      WHERE a.tenant_id = ? AND a.id = ?`,
    [tenantId, id]
  );
}

const STATUS_TEXT = {
  pending: 'pendiente', confirmed: 'confirmada', in_progress: 'en atención',
  completed: 'completada', cancelled: 'cancelada', no_show: 'marcada como no asistida'
};

function fmtWhen(dt) {
  const d = parseLocal(dt.slice(0, 10), dt.slice(11, 16));
  return `${d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })} a las ${dt.slice(11, 16)}`;
}

/** Al completar una cita: registra visita, suma puntos y consume visita de la membresía. */
async function completeAppointment(appt) {
  const exists = await one('SELECT id FROM visits WHERE appointment_id = ?', [appt.id]);
  if (exists) return;
  const service = await one('SELECT points_reward, name FROM services WHERE id = ?', [appt.service_id]);
  const memb = await getActiveMembership(appt.tenant_id, appt.user_id);
  const points = Math.round((service?.points_reward || 0) * (memb?.points_multiplier || 1));

  await query(
    'INSERT INTO visits (tenant_id, user_id, appointment_id, membership_id, description, points_earned, visited_at) VALUES (?,?,?,?,?,?,NOW())',
    [appt.tenant_id, appt.user_id, appt.id, memb?.id || null, service?.name || 'Visita', points]
  );
  await query('UPDATE users SET points = points + ? WHERE id = ?', [points, appt.user_id]);
  if (memb) await query('UPDATE memberships SET visits_used = visits_used + 1 WHERE id = ?', [memb.id]);

  await notifyUser(appt.tenant_id, appt.user_id, 'system', '¡Gracias por tu visita! ⭐', `Ganaste ${points} puntos por tu ${service?.name}.`);
}

module.exports = {
  DAY_NAMES, STATUS_TEXT, fmtWhen,
  getActiveMembership, assignMembership, refreshMembershipStatuses,
  getStaffForService, getAvailability, getAppointment, completeAppointment
};
