import { Injectable, NgZone, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { AppNotification } from '../models';
import { UiService } from './ui.service';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

/**
 * Conexión en tiempo real con la nube (Socket.IO).
 * Recibe notificaciones al instante y eventos de agenda.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private socket?: Socket;
  readonly unread = signal(0);
  readonly notification$ = new Subject<AppNotification>();
  readonly agenda$ = new Subject<{ type: string; data: any }>();

  constructor(private zone: NgZone, private ui: UiService) {}

  connect(token: string) {
    this.disconnect();
    this.socket = io(environment.socketUrl, { auth: { token }, transports: ['websocket', 'polling'] });

    this.socket.on('notification', (n: AppNotification) => this.zone.run(() => {
      this.unread.update((v) => v + 1);
      this.notification$.next(n);
      this.ui.banner(n.title, n.body);
      this.showSystemNotification(n);
    }));

    ['appointment:new', 'appointment:cancelled', 'appointment:updated'].forEach((ev) =>
      this.socket!.on(ev, (data: any) => this.zone.run(() => {
        this.agenda$.next({ type: ev, data });
        if (ev === 'appointment:new') this.ui.banner('Nueva cita agendada 📅', `${data.client_name} · ${data.service_name}`);
        if (ev === 'appointment:cancelled') this.ui.banner('Cita cancelada', `${data.client_name} canceló su ${data.service_name}`);
      }))
    );
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = undefined;
  }

  /** Muestra la alerta del sistema operativo (o del navegador). */
  private async showSystemNotification(n: AppNotification) {
    try {
      if (Capacitor.isNativePlatform()) {
        await LocalNotifications.schedule({
          notifications: [{ id: n.id, title: n.title, body: n.body }]
        });
      } else if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        new Notification(n.title, { body: n.body, icon: 'assets/icon/favicon.svg' });
      }
    } catch { /* sin permisos */ }
  }
}
