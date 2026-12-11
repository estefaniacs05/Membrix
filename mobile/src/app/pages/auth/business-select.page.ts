import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../core/services/api.service';
import { UiService } from '../../core/services/ui.service';
import { Tenant } from '../../core/models';
import { InitialsPipe } from '../../shared/pipes';

/** B.1 Catálogo y selección del negocio al que pertenece el cliente. */
@Component({
  selector: 'app-business-select',
  standalone: true,
  imports: [IonicModule, FormsModule, InitialsPipe],
  templateUrl: './business-select.page.html'
})
export class BusinessSelectPage implements OnInit {
  q = '';
  tenants: Tenant[] = [];
  loading = true;
  private timer: any;

  constructor(private api: ApiService, private ui: UiService, private router: Router) {}

  ngOnInit() { this.load(); }

  onSearch() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), 300);
  }

  async load() {
    this.loading = true;
    try {
      const r = await this.api.get<{ tenants: Tenant[] }>('/public/tenants', { q: this.q });
      this.tenants = r.tenants;
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loading = false;
    }
  }

  open(t: Tenant) {
    this.router.navigate(['/negocio', t.slug]);
  }
}
