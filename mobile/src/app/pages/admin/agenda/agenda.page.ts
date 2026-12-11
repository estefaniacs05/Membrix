import { Component, OnDestroy } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActionSheetController, IonicModule } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { UiService } from '../../../core/services/ui.service';
import { Appointment, AppointmentStatus, Staff } from '../../../core/models';
import { InitialsPipe, SqlDatePipe, StatusLabelPipe } from '../../../shared/pipes';

/** A.4 Gestión de agenda: citas del día, asignación de personal y estatus de atención. */
@Component({
  selector: 'app-agenda',
  standalone: true,
  imports: [IonicModule, FormsModule, CurrencyPipe, DatePipe, InitialsPipe, SqlDatePipe, StatusLabelPipe],
  templateUrl: './agenda.page.html'
})
export class AgendaPage implements OnDestroy {
  days: { date: string; dow: string; num: number; month: string }[] = [];
  selected = '';
  filter = 'all';
  staffFilter: number | '' = '';
  appointments: Appointment[] = [];
  staff: Staff[] = [];
  loading = true;
  private sub: Subscription;

  constructor(
    private api: ApiService,
    private ui: UiService,
    private sheet: ActionSheetController,
    realtime: RealtimeService
  ) {
    this.buildDays();
    this.sub = realtime.agenda$.subscribe(() => this.load());
  }

  ionViewWillEnter() {
    this.api.get('/admin/staff').then((r) => (this.staff = r.staff));
    this.load();
  }
  ngOnDestroy() { this.sub.unsubscribe(); }

  private fmt(d: Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  buildDays() {
    const names = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    for (let i = -3; i <= 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      this.days.push({ date: this.fmt(d), dow: i === 0 ? 'Hoy' : names[d.getDay()], num: d.getDate(), month: months[d.getMonth()] });
    }
    this.selected = this.fmt(new Date());
  }

  pick(date: string) {
    this.selected = date;
    this.load();
  }

  get filtered() {
    return this.appointments.filter((a) => this.filter === 'all' || a.status === this.filter);
  }

  count(status: string) {
    return this.appointments.filter((a) => a.status === status).length;
  }

  async load(ev?: any) {
    this.loading = true;
    try {
      const r = await this.api.get('/admin/appointments', { date: this.selected, staffId: this.staffFilter });
      this.appointments = r.appointments;
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.loading = false;
      ev?.target?.complete();
    }
  }

  async changeStatus(a: Appointment) {
    const options: { text: string; status: AppointmentStatus; icon: string; role?: string }[] = [
      { text: 'Confirmar cita', status: 'confirmed', icon: 'checkmark-circle-outline' },
      { text: 'Iniciar atención', status: 'in_progress', icon: 'play-circle-outline' },
      { text: 'Marcar como completada', status: 'completed', icon: 'trophy-outline' },
      { text: 'No asistió', status: 'no_show', icon: 'eye-off-outline' },
      { text: 'Cancelar cita', status: 'cancelled', icon: 'close-circle-outline', role: 'destructive' }
    ];
    const s = await this.sheet.create({
      header: `${a.client_name} · ${a.service_name}`,
      buttons: [
        ...options.filter((o) => o.status !== a.status).map((o) => ({
          text: o.text, icon: o.icon, role: o.role, handler: () => { this.update(a, { status: o.status }); }
        })),
        { text: 'Cerrar', role: 'cancel', icon: 'close' }
      ]
    });
    await s.present();
  }

  async assign(a: Appointment, staffId: number) {
    if (staffId && staffId !== a.staff_id) await this.update(a, { staffId });
  }

  async update(a: Appointment, body: any) {
    try {
      const r = await this.api.put(`/admin/appointments/${a.id}`, body);
      Object.assign(a, r.appointment);
      this.ui.success(body.status === 'completed' ? 'Cita completada · puntos asignados ⭐' : 'Cita actualizada');
    } catch (e) {
      this.ui.error(ApiService.message(e));
      this.load();
    }
  }
}
