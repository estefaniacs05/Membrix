import { Component } from '@angular/core';
import { CurrencyPipe, DatePipe, UpperCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

/** B.3 Estado de membresía, historial de visitas y puntos/beneficios. */
@Component({
  selector: 'app-membership',
  standalone: true,
  imports: [IonicModule, UpperCasePipe, FormsModule, CurrencyPipe, DatePipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './membership.page.html'
})
export class MembershipPage {
  data: any = null;
  tab = 'visits';

  constructor(private api: ApiService, public auth: AuthService) {}

  ionViewWillEnter() { this.load(); }

  async load(ev?: any) {
    try {
      this.data = await this.api.get('/client/membership');
    } finally {
      ev?.target?.complete();
    }
  }

  benefits(text?: string) {
    return (text || '').split('\n').filter((b) => b.trim());
  }

  get timePct() {
    const m = this.data?.current;
    if (!m) return 0;
    return Math.max(4, Math.min(100, Math.round(((m.days_left + 1) / m.duration_days) * 100)));
  }

  get visitsPct() {
    const m = this.data?.current;
    if (!m?.visits_included) return 100;
    return Math.min(100, Math.round((m.visits_used / m.visits_included) * 100));
  }

  get levelPct() {
    if (!this.data?.nextLevel) return 100;
    return Math.min(100, Math.round((this.data.points / this.data.nextLevel) * 100));
  }
}
