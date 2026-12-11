/**
 * Tareas programadas (cron) que corren en la nube:
 *  - Recordatorios de citas 24 h antes
 *  - Aviso de membresías por vencer (3 días)
 *  - Activación / vencimiento automático de membresías
 */
const cron = require('node-cron');
const { query } = require('../config/db');
const { notifyUser } = require('../services/notify');
const { refreshMembershipStatuses, fmtWhen } = require('../services/business');

async function sendAppointmentReminders() {
  const rows = await query(
    `SELECT a.id, a.tenant_id, a.user_id, a.start_at, s.name AS service_name, st.name AS staff_name
       FROM appointments a JOIN services s ON s.id = a.service_id LEFT JOIN staff st ON st.id = a.staff_id
      WHERE a.reminder_sent = 0 AND a.status IN ('pending','confirmed')
        AND a.start_at BETWEEN NOW() AND NOW() + INTERVAL 24 HOUR`
  );
  for (const a of rows) {
    await notifyUser(a.tenant_id, a.user_id, 'reminder', 'Recordatorio de cita ⏰',
      `No olvides tu ${a.service_name}${a.staff_name ? ' con ' + a.staff_name : ''} el ${fmtWhen(a.start_at)}.`, { appointmentId: a.id });
    await query('UPDATE appointments SET reminder_sent = 1 WHERE id = ?', [a.id]);
  }
  return rows.length;
}

async function sendExpiryNotices() {
  const rows = await query(
    `SELECT m.id, m.tenant_id, m.user_id, m.end_date, p.name, DATEDIFF(m.end_date, CURDATE()) AS days_left
       FROM memberships m JOIN plans p ON p.id = m.plan_id
      WHERE m.status = 'active' AND m.expiry_notified = 0 AND m.end_date BETWEEN CURDATE() AND CURDATE() + INTERVAL 3 DAY`
  );
  for (const m of rows) {
    await notifyUser(m.tenant_id, m.user_id, 'membership', 'Tu membresía está por vencer',
      `Tu plan ${m.name} vence en ${m.days_left} día(s) (${m.end_date}). ¡Renueva y no pierdas tus beneficios!`);
    await query('UPDATE memberships SET expiry_notified = 1 WHERE id = ?', [m.id]);
  }
}

async function runAll() {
  try {
    await refreshMembershipStatuses();
    await sendExpiryNotices();
    await sendAppointmentReminders();
  } catch (e) {
    console.error('Scheduler:', e.message);
  }
}

function startScheduler() {
  cron.schedule('*/5 * * * *', runAll); // cada 5 minutos
  setTimeout(runAll, 3000);             // y al arrancar
  console.log('⏱️  Tareas programadas activas (recordatorios y vigencias)');
}

module.exports = { startScheduler, runAll };
