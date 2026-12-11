/**
 * Servicio central de notificaciones:
 *  1) Guarda la notificación en la bandeja (tabla notifications)
 *  2) La emite en tiempo real por Socket.IO
 *  3) La envía como push nativa (FCM) si el dispositivo está registrado
 */
const { query, one } = require('../config/db');
const { emitToUser } = require('./realtime');
const { sendPush } = require('./push');

async function notifyUser(tenantId, userId, type, title, body, data = {}) {
  const r = await query(
    'INSERT INTO notifications (tenant_id, user_id, type, title, body) VALUES (?,?,?,?,?)',
    [tenantId, userId, type, title, body]
  );
  const notification = { id: r.insertId, type, title, body, created_at: new Date().toISOString(), read_at: null, data };
  emitToUser(userId, 'notification', notification);

  const user = await one('SELECT fcm_token FROM users WHERE id = ?', [userId]);
  if (user?.fcm_token) await sendPush(user.fcm_token, title, body, { type, ...data });
  return notification;
}

/** Envía una notificación a todos los clientes activos de un negocio. */
async function notifyAllClients(tenantId, type, title, body) {
  const clients = await query("SELECT id FROM users WHERE tenant_id = ? AND role = 'client' AND active = 1", [tenantId]);
  for (const c of clients) await notifyUser(tenantId, c.id, type, title, body);
  return clients.length;
}

module.exports = { notifyUser, notifyAllClients };
