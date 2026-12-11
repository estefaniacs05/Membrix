import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ApiService } from './api.service';

/**
 * Registro de notificaciones push.
 *  - Android/iOS: Firebase Cloud Messaging vía @capacitor/push-notifications
 *  - Navegador: permiso de Notification API (las alertas llegan por Socket.IO)
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private registered = false;

  constructor(private api: ApiService) {}

  async register() {
    if (this.registered) return;
    this.registered = true;

    if (!Capacitor.isNativePlatform()) {
      if ('Notification' in window && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch { /* ignorado */ }
      }
      return;
    }

    try {
      await LocalNotifications.requestPermissions();
      let perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'prompt') perm = await PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') return;

      await PushNotifications.addListener('registration', (t) => {
        this.api.post('/auth/device-token', { token: t.value }).catch(() => undefined);
      });
      await PushNotifications.addListener('registrationError', (e) => console.warn('Push error', e));
      await PushNotifications.register();
    } catch (e) {
      // Sin google-services.json configurado: la app sigue usando tiempo real
      console.warn('Push no disponible:', e);
    }
  }
}
