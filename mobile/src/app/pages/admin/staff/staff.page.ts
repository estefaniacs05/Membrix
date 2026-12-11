import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { Service, Staff } from '../../../core/models';
import { InitialsPipe } from '../../../shared/pipes';

/** A.4 Gestión del personal / empleados. */
@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [IonicModule, FormsModule, InitialsPipe],
  templateUrl: './staff.page.html'
})
export class StaffPage {
  staff: Staff[] = [];
  services: Service[] = [];
  modal = false;
  form: any = {};
  colors = ['#4F46E5', '#E11D48', '#0D9488', '#F59E0B', '#7C3AED', '#0EA5E9', '#059669', '#DB2777'];

  constructor(private api: ApiService, private ui: UiService) {}

  ionViewWillEnter() { this.load(); }

  async load() {
    const [st, sv] = await Promise.all([this.api.get('/admin/staff'), this.api.get('/admin/services')]);
    this.staff = st.staff;
    this.services = sv.services;
  }

  serviceNames(s: Staff) {
    return this.services.filter((x) => s.service_ids?.includes(x.id)).map((x) => x.name);
  }

  edit(s?: Staff) {
    this.form = s ? { ...s, service_ids: [...(s.service_ids || [])] } : { name: '', specialty: '', email: '', phone: '', color: '#4F46E5', service_ids: [] };
    this.modal = true;
  }

  toggle(id: number) {
    const ids: number[] = this.form.service_ids;
    this.form.service_ids = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
  }

  async save() {
    if (!this.form.name) return this.ui.error('El nombre es obligatorio');
    try {
      if (this.form.id) await this.api.put(`/admin/staff/${this.form.id}`, this.form);
      else await this.api.post('/admin/staff', this.form);
      this.modal = false;
      this.ui.success('Personal guardado');
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }

  async remove(s: Staff) {
    if (!(await this.ui.confirm('Dar de baja', `¿Dar de baja a ${s.name}?`, 'Dar de baja', true))) return;
    await this.api.delete(`/admin/staff/${s.id}`);
    this.load();
  }
}
