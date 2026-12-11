import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { SqlDatePipe } from '../../../shared/pipes';

/** Envío de promociones push a todos los clientes del negocio. */
@Component({
  selector: 'app-promotions',
  standalone: true,
  imports: [IonicModule, FormsModule, DatePipe, SqlDatePipe],
  templateUrl: './promotions.page.html'
})
export class PromotionsPage {
  form = { title: '', body: '' };
  history: any[] = [];
  sending = false;
  templates = [
    { title: '🔥 ¡2x1 este fin de semana!', body: 'Trae a un amigo gratis a cualquier clase grupal este sábado y domingo.' },
    { title: '💪 Renueva y ahorra 15%', body: 'Renueva tu membresía antes del día 30 y obtén 15% de descuento.' },
    { title: '🎁 Puntos dobles', body: 'Toda esta semana tus visitas valen el doble de puntos.' }
  ];

  constructor(private api: ApiService, private ui: UiService) {}

  ionViewWillEnter() { this.load(); }

  async load() {
    this.history = (await this.api.get('/admin/promotions')).promotions;
  }

  use(t: any) { this.form = { ...t }; }

  async send() {
    if (!this.form.title || !this.form.body) return this.ui.error('Escribe título y mensaje');
    if (!(await this.ui.confirm('Enviar promoción', 'Se enviará una notificación push a todos tus clientes.', 'Enviar'))) return;
    this.sending = true;
    try {
      const r = await this.api.post('/admin/promotions', this.form);
      this.ui.success(`Promoción enviada a ${r.sent} cliente(s) 🚀`);
      this.form = { title: '', body: '' };
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.sending = false;
    }
  }
}
