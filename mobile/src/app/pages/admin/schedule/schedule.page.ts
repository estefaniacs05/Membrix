import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ApiService } from '../../../core/services/api.service';
import { UiService } from '../../../core/services/ui.service';

/** A.2 Horarios de atención. */
@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [IonicModule, FormsModule],
  templateUrl: './schedule.page.html'
})
export class SchedulePage {
  days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  order = [1, 2, 3, 4, 5, 6, 0];
  hours: any[] = [];
  saving = false;

  constructor(private api: ApiService, private ui: UiService) {}

  async ionViewWillEnter() {
    const r = await this.api.get('/admin/hours');
    const map = new Map(r.hours.map((h: any) => [h.day_of_week, h]));
    this.hours = this.order.map((d) => {
      const h: any = map.get(d) || { day_of_week: d, open_time: '08:00', close_time: '20:00', is_closed: 0 };
      return { ...h, open_time: h.open_time.slice(0, 5), close_time: h.close_time.slice(0, 5), open: !h.is_closed };
    });
  }

  copyToAll(src: any) {
    this.hours.forEach((h) => {
      if (h !== src && h.open) { h.open_time = src.open_time; h.close_time = src.close_time; }
    });
    this.ui.toast('Horario copiado a los días abiertos');
  }

  async save() {
    this.saving = true;
    try {
      await this.api.put('/admin/hours', {
        hours: this.hours.map((h) => ({ day_of_week: h.day_of_week, open_time: h.open_time, close_time: h.close_time, is_closed: !h.open }))
      });
      this.ui.success('Horarios actualizados');
    } catch (e) {
      this.ui.error(ApiService.message(e));
    } finally {
      this.saving = false;
    }
  }
}
