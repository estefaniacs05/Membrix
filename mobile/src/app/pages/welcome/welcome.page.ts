import { Component } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-welcome',
  standalone: true,
  imports: [IonicModule, RouterLink],
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss']
})
export class WelcomePage {
  features = [
    { icon: 'color-palette-outline', title: 'Tu marca', text: 'Logo, colores y catálogo propios' },
    { icon: 'calendar-outline', title: 'Agenda en línea', text: 'Citas en tiempo real 24/7' },
    { icon: 'card-outline', title: 'Membresías', text: 'Planes, vigencias y renovaciones' },
    { icon: 'notifications-outline', title: 'Notificaciones', text: 'Confirmaciones y promociones push' }
  ];
}
