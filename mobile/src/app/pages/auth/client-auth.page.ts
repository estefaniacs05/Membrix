import { Component, OnInit } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { UiService } from '../../core/services/ui.service';
import { Plan, Service, Tenant } from '../../core/models';
import { InitialsPipe } from '../../shared/pipes';

/** Ingreso a la app personalizada del negocio (autenticación remota del cliente). */
@Component({
  selector: 'app-client-auth',
  standalone: true,
  imports: [IonicModule, FormsModule, InitialsPipe, CurrencyPipe],
  templateUrl: './client-auth.page.html'
})
export class ClientAuthPage implements OnInit {
  tenant?: Tenant;
  services: Service[] = [];
  plans: Plan[] = [];
  mode: 'login' | 'register' = 'login';
  login = { email: '', password: '' };
  reg = { name: '', email: '', phone: '', password: '' };
  loading = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ApiService,
    private auth: AuthService,
    private theme: ThemeService,
    private ui: UiService
  ) {}

  async ngOnInit() {
    try {
      const r = await this.api.get(`/public/tenants/${this.route.snapshot.paramMap.get('slug')}`);
      this.tenant = r.tenant;
      this.services = r.services;
      this.plans = r.plans;
      this.theme.apply(this.tenant);
    } catch (e) {
      this.ui.error(ApiService.message(e));
      this.router.navigateByUrl('/negocios');
    }
  }

  ionViewWillLeave() {
    if (!this.auth.isLogged()) this.theme.reset();
  }

  fillDemo() {
    this.login = { email: 'cliente@demo.com', password: 'Cliente123*' };
  }

  async submit() {
    if (!this.tenant) return;
    this.loading = true;
    try {
      if (this.mode === 'login') {
        if (!this.login.email || !this.login.password) throw { message: 'Escribe tu correo y contraseña' };
        await this.auth.loginClient(this.tenant.id, this.login.email, this.login.password);
      } else {
        if (!this.reg.name || !this.reg.email || !this.reg.password) throw { message: 'Completa los campos obligatorios' };
        await this.auth.registerClient({ tenantId: this.tenant.id, ...this.reg });
      }
      this.ui.success(`Bienvenido a ${this.tenant.name}`);
      this.router.navigateByUrl('/app/inicio', { replaceUrl: true });
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loading = false;
    }
  }
}
