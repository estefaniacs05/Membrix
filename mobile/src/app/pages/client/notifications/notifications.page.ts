import { Component, OnDestroy } from '@angular/core';
import { DatePipe, UpperCasePipe } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { AppNotification } from '../../../core/models';
import { SqlDatePipe } from '../../../shared/pipes';

/** B.4 Bandeja de notificaciones (confirmaciones, recordatorios y promociones). */
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [IonicModule, UpperCasePipe, DatePipe, SqlDatePipe],
  templateUrl: './notifications.page.html'
})
export class NotificationsPage implements OnDestroy {
  items: AppNotification[] = [];
  loading = true;
  private sub: Subscription;

  readonly meta: Record<string, { icon: string; color: string; label: string }> = {
    confirmation: { icon: 'checkmark-done-circle', color: '#2563eb', label: 'Cita' },
    reminder: { icon: 'alarm', color: '#d97706', label: 'Recordatorio' },
    promotion: { icon: 'pricetag', color: '#db2777', label: 'Promoción' },
    membership: { icon: 'card', color: '#059669', label: 'Membresía' },
    system: { icon: 'sparkles', color: '#7c3aed', label: 'Aviso' }
  };

  constructor(private api: ApiService, private realtime: RealtimeService) {
    // Las nuevas notificaciones llegan en vivo desde la nube
    this.sub = realtime.notification$.subscribe((n) => this.items.unshift({ ...n, created_at: this.nowSql() }));
  }

  ionViewWillEnter() { this.load(); }
  ngOnDestroy() { this.sub.unsubscribe(); }

  private nowSql() {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  get unreadCount() { return this.items.filter((n) => !n.read_at).length; }

  async load(ev?: any) {
    try {
      this.items = (await this.api.get('/client/notifications')).notifications;
      this.realtime.unread.set(this.unreadCount);
    } finally {
      this.loading = false;
      ev?.target?.complete();
    }
  }

  async read(n: AppNotification) {
    if (n.read_at) return;
    n.read_at = 'now';
    this.realtime.unread.set(this.unreadCount);
    await this.api.put(`/client/notifications/${n.id}/read`);
  }

  async readAll() {
    await this.api.put('/client/notifications/read-all');
    this.items.forEach((n) => (n.read_at = n.read_at || 'now'));
    this.realtime.unread.set(0);
  }
}
