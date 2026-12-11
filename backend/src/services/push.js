/**
 * Notificaciones push nativas vía Firebase Cloud Messaging (FCM).
 * Es OPCIONAL: si no existe el archivo de cuenta de servicio, el sistema
 * sigue funcionando con notificaciones en tiempo real (Socket.IO) + bandeja.
 */
const fs = require('fs');
const path = require('path');

let messaging = null;

function initPush() {
  const file = path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT || './firebase-service-account.json');
  if (!fs.existsSync(file)) {
    console.log('ℹ️  FCM desactivado (no se encontró firebase-service-account.json). Se usan notificaciones en tiempo real.');
    return;
  }
  try {
    const admin = require('firebase-admin');
    admin.initializeApp({ credential: admin.credential.cert(require(file)) });
    messaging = admin.messaging();
    console.log('🔔 Firebase Cloud Messaging activo');
  } catch (e) {
    console.warn('⚠️  No se pudo iniciar FCM:', e.message);
  }
}

async function sendPush(token, title, body, data = {}) {
  if (!messaging || !token) return false;
  try {
    await messaging.send({
      token,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
      android: { priority: 'high', notification: { sound: 'default' } }
    });
    return true;
  } catch (e) {
    console.warn('FCM:', e.message);
    return false;
  }
}

module.exports = { initPush, sendPush };
