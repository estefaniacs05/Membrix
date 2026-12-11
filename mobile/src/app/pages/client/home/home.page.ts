import { Component, OnDestroy } from '@angular/core';
import { CurrencyPipe, DatePipe, UpperCasePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ActionSheetController, IonicModule } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { InitialsPipe, SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

/** Inicio del cliente: app personalizada con la marca del negocio. */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [IonicModule, RouterLink, CurrencyPipe, DatePipe, UpperCasePipe, InitialsPipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './home.page.html',
  styles: [`
    .quick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .q { background: #fff; border-radius: 18px; padding: 12px 6px; display: flex; flex-direction: column; align-items: center;
         gap: 8px; box-shadow: var(--mx-shadow-sm); cursor: pointer; font-size: 12px; font-weight: 700; text-align: center; }
    .date-box { width: 54px; height: 58px; border-radius: 16px; background: var(--mx-gradient); color: #fff;
                display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
    .date-box b { font-size: 22px; line-height: 1; }
    .date-box span { font-size: 11px; text-transform: uppercase; font-weight: 700; opacity: .9; }
    .services { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .svc { margin: 0; display: flex; flex-direction: column; }
    .member-card { cursor: pointer; }
  `]
})
export class HomePage implements OnDestroy {
  data: any = null;
  private sub: Subscription;

  constructor(
    private api: ApiService,
    public auth: AuthService,
    private realtime: RealtimeService,
    private router: Router,
    private sheet: ActionSheetController
  ) {
    this.sub = realtime.notification$.subscribe(() => this.load());
  }

  ionViewWillEnter() { this.load(); }
  ngOnDestroy() { this.sub.unsubscribe(); }

  async load(ev?: any) {
    try {
      this.data = await this.api.get('/client/home');
      this.realtime.unread.set(this.data.unread);
      this.auth.updateUser({ points: this.data.user.points });
    } finally {
      ev?.target?.complete();
    }
  }

  book(serviceId?: number) {
    this.router.navigate(['/app/agendar'], { queryParams: serviceId ? { service: serviceId } : {} });
  }

  visitsPct() {
    const m = this.data?.membership;
    if (!m?.visits_included) return 100;
    return Math.min(100, Math.round((m.visits_used / m.visits_included) * 100));
  }

  async menu() {
    const s = await this.sheet.create({
      header: this.auth.user()?.name,
      subHeader: this.auth.user()?.email,
      buttons: [
        { text: 'Cambiar de negocio', icon: 'swap-horizontal-outline', handler: () => { this.auth.logout().then(() => this.router.navigateByUrl('/negocios')); } },
        { text: 'Cerrar sesión', icon: 'log-out-outline', role: 'destructive', handler: () => { this.auth.logout(); } },
        { text: 'Cancelar', role: 'cancel' }
      ]
    });
    await s.present();
  }
}
