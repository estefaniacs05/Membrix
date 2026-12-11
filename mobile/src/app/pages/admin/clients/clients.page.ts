import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { InitialsPipe } from '../../../shared/pipes';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [IonicModule, FormsModule, InitialsPipe],
  templateUrl: './clients.page.html'
})
export class ClientsPage {
  q = '';
  clients: any[] = [];
  loading = true;
  modalOpen = false;
  form = { name: '', email: '', phone: '' };
  private timer: any;

  constructor(private api: ApiService, private ui: UiService, private router: Router, private alert: AlertController) {}

  ionViewWillEnter() { this.load(); }

  onSearch() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), 300);
  }

  async load(ev?: any) {
    try {
      const r = await this.api.get('/admin/clients', { q: this.q });
      this.clients = r.clients;
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loading = false;
      ev?.target?.complete();
    }
  }

  open(c: any) { this.router.navigate(['/admin/clientes', c.id]); }

  async save() {
    if (!this.form.name || !this.form.email) return this.ui.error('Nombre y correo son obligatorios');
    try {
      const r = await this.api.post('/admin/clients', this.form);
      this.modalOpen = false;
      const a = await this.alert.create({
        header: 'Cliente registrado ✅',
        message: `Comparte con tu cliente su acceso:\n\nCorreo: ${this.form.email}\nContraseña temporal: ${r.tempPassword}`,
        buttons: ['Listo']
      });
      await a.present();
      this.form = { name: '', email: '', phone: '' };
      this.load();
    } catch (e) {
      this.ui.error(ApiService.message(e));
    }
  }
}
