import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { UiService } from '../../../core/services/ui.service';
import { Tenant } from '../../../core/models';
import { InitialsPipe } from '../../../shared/pipes';

/** A.2 Personalización del negocio: nombre, logotipo y paleta de colores. */
@Component({
  selector: 'app-branding',
  standalone: true,
  imports: [IonicModule, FormsModule, InitialsPipe],
  templateUrl: './branding.page.html'
})
export class BrandingPage {
  form: any = {};
  uploading = false;
  saving = false;
  presets = [
    { name: 'Índigo', p: '#4F46E5', s: '#0EA5E9', a: '#F59E0B' },
    { name: 'Energía', p: '#E11D48', s: '#0F172A', a: '#F59E0B' },
    { name: 'Wellness', p: '#0D9488', s: '#134E4A', a: '#A3E635' },
    { name: 'Lujo', p: '#111827', s: '#B45309', a: '#FBBF24' },
    { name: 'Morado', p: '#7C3AED', s: '#DB2777', a: '#F472B6' },
    { name: 'Océano', p: '#0284C7', s: '#14B8A6', a: '#FACC15' }
  ];

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private theme: ThemeService,
    private ui: UiService,
    private http: HttpClient
  ) {}

  async ionViewWillEnter() {
    const r = await this.api.get('/admin/business');
    this.form = { ...r.tenant, auto_confirm: !!r.tenant.auto_confirm };
  }

  ionViewWillLeave() {
    // Si no se guardó, regresa al tema guardado
    this.theme.apply(this.auth.tenant());
  }

  preview() {
    this.theme.apply(this.form as Tenant);
  }

  usePreset(p: any) {
    this.form.primary_color = p.p;
    this.form.secondary_color = p.s;
    this.form.accent_color = p.a;
    this.preview();
  }

  async upload(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('logo', file);
    this.uploading = true;
    try {
      const r: any = await firstValueFrom(this.http.post(`${this.api.base}/admin/business/logo`, fd));
      this.form.logo_url = r.logo_url;
      this.auth.updateTenant({ ...(this.auth.tenant() as Tenant), logo_url: r.logo_url });
      this.ui.success('Logotipo actualizado');
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.uploading = false;
    }
  }

  async save() {
    this.saving = true;
    try {
      const r = await this.api.put('/admin/business', this.form);
      this.auth.updateTenant(r.tenant);
      this.ui.success('Marca guardada. Tus clientes ya ven los cambios 🎨');
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.saving = false;
    }
  }
}
