import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { Membership } from '../../../core/models';
import { InitialsPipe, SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

/** A.3 Control de vigencias y renovación de clientes. */
@Component({
  selector: 'app-memberships',
  standalone: true,
  imports: [IonicModule, FormsModule, RouterLink, DatePipe, InitialsPipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './memberships.page.html'
})
export class MembershipsPage {
  status = 'active';
  items: Membership[] = [];
  loading = true;

  constructor(private api: ApiService, private ui: UiService) {}

  ionViewWillEnter() { this.load(); }

  async load(ev?: any) {
    this.loading = true;
    try {
      const r = await this.api.get('/admin/memberships', { status: this.status === 'all' ? '' : this.status });
      this.items = r.memberships;
    } finally {
      this.loading = false;
      ev?.target?.complete();
    }
  }

  pct(m: Membership) {
    const total = (new Date(m.end_date).getTime() - new Date(m.start_date).getTime()) / 86400000 + 1;
    return Math.max(0, Math.min(100, Math.round((((m.days_left ?? 0) + 1) / total) * 100)));
  }

  async renew(m: Membership) {
    if (!(await this.ui.confirm('Renovar membresía', `¿Renovar el plan ${m.plan_name} de ${m.client_name}? Se registrará el pago.`, 'Renovar'))) return;
    try {
      await this.api.post(`/admin/memberships/${m.id}/renew`);
      this.ui.success('Membresía renovada y cliente notificado');
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }
}
