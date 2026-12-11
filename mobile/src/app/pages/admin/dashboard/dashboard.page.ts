import { Component, OnDestroy } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { InitialsPipe, SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [IonicModule, RouterLink, CurrencyPipe, DatePipe, InitialsPipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './dashboard.page.html',
  styles: [`
    .chart { display: flex; align-items: flex-end; gap: 10px; height: 160px; }
    .bar-col { flex: 1; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; }
    .bar { width: 100%; max-width: 34px; border-radius: 10px; background: rgba(var(--ion-color-primary-rgb), .22); transition: height .4s ease; }
    .bar.today { background: var(--mx-gradient); }
  `]
})
export class DashboardPage implements OnDestroy {
  data: any = null;
  week: { label: string; total: number; pct: number; today: boolean }[] = [];
  today = new Date();
  private sub: Subscription;

  constructor(private api: ApiService, public auth: AuthService, realtime: RealtimeService) {
    this.sub = realtime.agenda$.subscribe(() => this.load());
  }

  ionViewWillEnter() { this.load(); }
  ngOnDestroy() { this.sub.unsubscribe(); }

  get greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }

  async load(ev?: any) {
    try {
      this.data = await this.api.get('/admin/dashboard');
      this.buildWeek();
    } finally {
      ev?.target?.complete();
    }
  }

  private buildWeek() {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const row = (this.data.weekly || []).find((w: any) => w.day === key);
      out.push({ label: days[d.getDay()], total: row?.total || 0, pct: 0, today: i === 0 });
    }
    const max = Math.max(1, ...out.map((o) => o.total));
    out.forEach((o) => (o.pct = Math.max(6, Math.round((o.total / max) * 100))));
    this.week = out;
  }
}
