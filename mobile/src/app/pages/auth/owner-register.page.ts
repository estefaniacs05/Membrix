import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-owner-register',
  standalone: true,
  imports: [IonicModule, FormsModule, RouterLink],
  templateUrl: './owner-register.page.html'
})
export class OwnerRegisterPage {
  categories = ['Gimnasio', 'Spa', 'Barbería', 'Estética', 'Estudio de yoga', 'Consultorio', 'Academia', 'Otro'];
  form = { businessName: '', category: 'Gimnasio', ownerName: '', email: '', phone: '', password: '', confirm: '' };
  loading = false;

  constructor(private auth: AuthService, private ui: UiService, private router: Router) {}

  async submit() {
    const f = this.form;
    if (!f.businessName || !f.ownerName || !f.email || !f.password) return this.ui.error('Completa los campos obligatorios');
    if (f.password !== f.confirm) return this.ui.error('Las contraseñas no coinciden');
    this.loading = true;
    try {
      await this.auth.registerBusiness(f);
      this.ui.success('¡Tu negocio fue creado! Personaliza tu marca 🎨');
      this.router.navigateByUrl('/admin/marca', { replaceUrl: true });
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loading = false;
    }
  }
}
