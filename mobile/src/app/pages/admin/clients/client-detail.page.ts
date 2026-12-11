import { Component } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AlertController, IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { Membership, Plan } from '../../../core/models';
import { InitialsPipe, SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

/** A.3 Detalle del cliente: asignar plan, renovar, check-in, puntos e historial. */
@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [IonicModule, FormsModule, CurrencyPipe, DatePipe, InitialsPipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './client-detail.page.html'
})
export class ClientDetailPage {
  id = 0;
  data: any = null;
  plans: Plan[] = [];
  tab = 'memberships';
  planModal = false;
  selectedPlan: number | null = null;
  method = 'efectivo';

  constructor(private route: ActivatedRoute, private api: ApiService, private ui: UiService, private alert: AlertController) {}

  ionViewWillEnter() {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    this.load();
    this.api.get('/admin/plans').then((r) => (this.plans = r.plans));
  }

  get active(): Membership | undefined {
    return this.data?.memberships?.find((m: Membership) => m.status === 'active' && (m.days_left ?? 0) >= 0);
  }

  progress(m: Membership) {
    if (!m.visits_included) return 0;
    return Math.min(100, Math.round((m.visits_used / m.visits_included) * 100));
  }

  async load() {
    try {
      this.data = await this.api.get(`/admin/clients/${this.id}`);
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }

  openAssign() {
    this.selectedPlan = this.active?.plan_id || this.plans[0]?.id || null;
    this.planModal = true;
  }

  async assign() {
    if (!this.selectedPlan) return;
    try {
      await this.api.post('/admin/memberships', { userId: this.id, planId: this.selectedPlan, method: this.method });
      this.planModal = false;
      this.ui.success(this.active ? 'Renovación programada al vencer el plan actual' : 'Membresía asignada');
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }

  async cancel(m: Membership) {
    if (!(await this.ui.confirm('Cancelar membresía', `¿Cancelar el plan ${m.plan_name}?`, 'Cancelar plan', true))) return;
    await this.api.put(`/admin/memberships/${m.id}/cancel`);
    this.ui.success('Membresía cancelada');
    this.load();
  }

  async checkin() {
    try {
      const r = await this.api.post(`/admin/clients/${this.id}/checkin`);
      this.ui.success(`Check-in registrado · +${r.points} pts`);
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }

  async redeem() {
    const a = await this.alert.create({
      header: 'Canjear puntos',
      message: `Disponibles: ${this.data.client.points} pts`,
      inputs: [
        { name: 'points', type: 'number', placeholder: 'Puntos a canjear' },
        { name: 'reward', type: 'text', placeholder: 'Recompensa (ej. Batido gratis)' }
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Canjear',
          handler: async (v) => {
            try {
              await this.api.post(`/admin/clients/${this.id}/redeem`, v);
              this.ui.success('Puntos canjeados 🎁');
              this.load();
            } catch (e) {
              this.ui.error(ApiService.message(e));
            }
          }
        }
      ]
    });
    await a.present();
  }
}
