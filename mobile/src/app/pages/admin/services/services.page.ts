import { Component } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { Service, SERVICE_ICONS } from '../../../core/models';

/** A.2 Catálogo de servicios y precios. */
@Component({
  selector: 'app-services',
  standalone: true,
  imports: [IonicModule, FormsModule, CurrencyPipe],
  templateUrl: './services.page.html'
})
export class ServicesPage {
  services: Service[] = [];
  icons = SERVICE_ICONS;
  modal = false;
  form: any = {};

  constructor(private api: ApiService, private ui: UiService) {}

  ionViewWillEnter() { this.load(); }

  async load() {
    this.services = (await this.api.get('/admin/services')).services;
  }

  edit(s?: Service) {
    this.form = s ? { ...s } : { name: '', description: '', duration_min: 60, price: 200, points_reward: 10, icon: 'barbell-outline' };
    this.modal = true;
  }

  async save() {
    if (!this.form.name) return this.ui.error('El nombre es obligatorio');
    try {
      if (this.form.id) await this.api.put(`/admin/services/${this.form.id}`, this.form);
      else await this.api.post('/admin/services', this.form);
      this.modal = false;
      this.ui.success('Servicio guardado');
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }

  async remove(s: Service) {
    if (!(await this.ui.confirm('Eliminar servicio', `¿Eliminar "${s.name}" del catálogo?`, 'Eliminar', true))) return;
    await this.api.delete(`/admin/services/${s.id}`);
    this.ui.success('Servicio eliminado');
    this.load();
  }
}
