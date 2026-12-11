import { Component } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { Plan } from '../../../core/models';

/** A.3 Creación de planes de membresía. */
@Component({
  selector: 'app-plans',
  standalone: true,
  imports: [IonicModule, FormsModule, CurrencyPipe],
  templateUrl: './plans.page.html'
})
export class PlansPage {
  plans: Plan[] = [];
  modal = false;
  form: any = {};
  colors = ['#4F46E5', '#E11D48', '#0D9488', '#F59E0B', '#7C3AED', '#0EA5E9', '#64748B', '#16A34A'];

  constructor(private api: ApiService, private ui: UiService) {}

  ionViewWillEnter() { this.load(); }

  async load() {
    this.plans = (await this.api.get('/admin/plans')).plans;
  }

  benefits(p: Plan) {
    return (p.benefits || '').split('\n').filter((b) => b.trim());
  }

  edit(p?: Plan) {
    this.form = p
      ? { ...p, visits_included: p.visits_included ?? '' }
      : { name: '', description: '', price: 499, duration_days: 30, visits_included: '', discount_percent: 0, points_multiplier: 1, benefits: '', color: '#4F46E5' };
    this.modal = true;
  }

  async save() {
    if (!this.form.name) return this.ui.error('El nombre es obligatorio');
    try {
      if (this.form.id) await this.api.put(`/admin/plans/${this.form.id}`, this.form);
      else await this.api.post('/admin/plans', this.form);
      this.modal = false;
      this.ui.success('Plan guardado');
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }

  async remove(p: Plan) {
    if (!(await this.ui.confirm('Eliminar plan', `¿Eliminar "${p.name}"? Las membresías vigentes no se verán afectadas.`, 'Eliminar', true))) return;
    await this.api.delete(`/admin/plans/${p.id}`);
    this.ui.success('Plan eliminado');
    this.load();
  }
}
