import { Component, OnDestroy } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { UiService } from '../../../core/services/ui.service';
import { Appointment } from '../../../core/models';
import { SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [IonicModule, FormsModule, RouterLink, CurrencyPipe, DatePipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './appointments.page.html'
})
export class AppointmentsPage implements OnDestroy {
  tab = 'upcoming';
  all: Appointment[] = [];
  loading = true;
  private sub: Subscription;

  constructor(private api: ApiService, private ui: UiService, realtime: RealtimeService) {
    // Se actualiza en vivo cuando el negocio confirma/cancela
    this.sub = realtime.notification$.subscribe(() => this.load());
    this.sub.add(realtime.agenda$.subscribe(() => this.load()));
  }

  ionViewWillEnter() { this.load(); }
  ngOnDestroy() { this.sub.unsubscribe(); }

  private now() {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:00`;
  }

  get list() {
    const now = this.now();
    if (this.tab === 'upcoming') {
      return this.all.filter((a) => a.start_at >= now && ['pending', 'confirmed', 'in_progress'].includes(a.status))
        .sort((a, b) => a.start_at.localeCompare(b.start_at));
    }
    return this.all.filter((a) => a.start_at < now || !['pending', 'confirmed', 'in_progress'].includes(a.status));
  }

  async load(ev?: any) {
    try {
      this.all = (await this.api.get('/client/appointments')).appointments;
    } finally {
      this.loading = false;
      ev?.target?.complete();
    }
  }

  async cancel(a: Appointment) {
    if (!(await this.ui.confirm('Cancelar cita', `¿Seguro que deseas cancelar tu ${a.service_name}?`, 'Sí, cancelar', true))) return;
    try {
      await this.api.put(`/client/appointments/${a.id}/cancel`);
      this.ui.success('Cita cancelada');
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }
}
