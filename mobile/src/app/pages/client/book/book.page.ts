import { Component } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';
import { Service, Staff } from '../../../core/models';
import { InitialsPipe } from '../../../shared/pipes';

/** B.2 Agendamiento en tiempo real: servicio → profesional → fecha/hora → confirmación. */
@Component({
  selector: 'app-book',
  standalone: true,
  imports: [IonicModule, FormsModule, CurrencyPipe, DatePipe, InitialsPipe],
  templateUrl: './book.page.html'
})
export class BookPage {
  step = 1;
  services: Service[] = [];
  discount = 0;
  staff: Staff[] = [];
  days: { date: string; dow: string; num: number; month: string }[] = [];
  slots: { time: string; staffIds: number[] }[] = [];
  closed = false;
  loadingSlots = false;
  saving = false;

  service?: Service;
  staffId: number | null = null; // null = cualquiera
  date = '';
  time = '';
  notes = '';

  constructor(private api: ApiService, private ui: UiService, private route: ActivatedRoute, private router: Router) {
    this.buildDays();
  }

  async ionViewWillEnter() {
    this.reset();
    const r = await this.api.get('/client/services');
    this.services = r.services;
    this.discount = r.discount;
    const pre = Number(this.route.snapshot.queryParamMap.get('service'));
    const found = this.services.find((s) => s.id === pre);
    if (found) this.pickService(found);
  }

  reset() {
    this.step = 1;
    this.service = undefined;
    this.staffId = null;
    this.time = '';
    this.notes = '';
    this.date = this.days[0].date;
  }

  private fmt(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  buildDays() {
    const n = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const m = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    for (let i = 0; i < 21; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      this.days.push({ date: this.fmt(d), dow: i === 0 ? 'Hoy' : i === 1 ? 'Mañ' : n[d.getDay()], num: d.getDate(), month: m[d.getMonth()] });
    }
    this.date = this.days[0].date;
  }

  async pickService(s: Service) {
    this.service = s;
    this.staffId = null;
    this.staff = (await this.api.get('/client/staff', { serviceId: s.id })).staff;
    this.step = 2;
  }

  pickStaff(id: number | null) {
    this.staffId = id;
    this.step = 3;
    this.loadSlots();
  }

  pickDate(date: string) {
    this.date = date;
    this.time = '';
    this.loadSlots();
  }

  async loadSlots() {
    if (!this.service) return;
    this.loadingSlots = true;
    try {
      const r = await this.api.get('/client/availability', { serviceId: this.service.id, date: this.date, staffId: this.staffId });
      this.slots = r.slots;
      this.closed = r.closed;
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loadingSlots = false;
    }
  }

  get staffName() {
    return this.staffId ? this.staff.find((s) => s.id === this.staffId)?.name : 'Cualquier profesional disponible';
  }

  get dateObj() {
    const [y, m, d] = this.date.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  back() {
    if (this.step > 1) this.step--;
    else this.router.navigateByUrl('/app/inicio');
  }

  async confirm() {
    if (!this.service || !this.time) return;
    this.saving = true;
    try {
      const r = await this.api.post('/client/appointments', {
        serviceId: this.service.id, staffId: this.staffId, date: this.date, time: this.time, notes: this.notes
      });
      this.ui.success(r.appointment.status === 'confirmed' ? '¡Cita confirmada! ✅' : 'Solicitud enviada, te avisaremos ⏳');
      this.router.navigateByUrl('/app/citas');
    } catch (e) {
      this.ui.error(ApiService.message(e));
      this.step = 3;
      this.loadSlots();
    } finally {
      this.saving = false;
    }
  }
}
