import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-owner-login',
  standalone: true,
  imports: [IonicModule, FormsModule, RouterLink],
  templateUrl: './owner-login.page.html'
})
export class OwnerLoginPage {
  email = '';
  password = '';
  showPwd = false;
  loading = false;

  constructor(private auth: AuthService, private ui: UiService, private router: Router) {}

  fillDemo() {
    this.email = 'admin@titangym.com';
    this.password = 'Admin123*';
  }

  async submit() {
    if (!this.email || !this.password) return this.ui.error('Escribe tu correo y contraseña');
    this.loading = true;
    try {
      const s = await this.auth.loginOwner(this.email, this.password);
      this.ui.success(`¡Hola, ${s.user.name.split(' ')[0]}!`);
      this.router.navigateByUrl('/admin/dashboard', { replaceUrl: true });
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loading = false;
    }
  }
}
