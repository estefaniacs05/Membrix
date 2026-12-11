import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../core/services/auth.service';
import { InitialsPipe } from '../../shared/pipes';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [IonicModule, RouterLink, RouterLinkActive, InitialsPipe],
  templateUrl: './admin-shell.page.html'
})
export class AdminShellPage {
  sections = [
    {
      title: 'Operación',
      items: [
        { label: 'Dashboard', icon: 'grid-outline', url: '/admin/dashboard' },
        { label: 'Agenda', icon: 'calendar-outline', url: '/admin/agenda' },
        { label: 'Clientes', icon: 'people-outline', url: '/admin/clientes' },
        { label: 'Membresías', icon: 'card-outline', url: '/admin/membresias' }
      ]
    },
    {
      title: 'Catálogo',
      items: [
        { label: 'Planes', icon: 'ribbon-outline', url: '/admin/planes' },
        { label: 'Servicios', icon: 'pricetags-outline', url: '/admin/servicios' },
        { label: 'Personal', icon: 'id-card-outline', url: '/admin/personal' },
        { label: 'Horarios', icon: 'time-outline', url: '/admin/horarios' }
      ]
    },
    {
      title: 'Marca y marketing',
      items: [
        { label: 'Mi marca', icon: 'color-palette-outline', url: '/admin/marca' },
        { label: 'Promociones', icon: 'megaphone-outline', url: '/admin/promociones' }
      ]
    }
  ];

  constructor(public auth: AuthService) {}
}
