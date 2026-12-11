import { Component } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { RealtimeService } from '../../core/services/realtime.service';

@Component({
  selector: 'app-client-tabs',
  standalone: true,
  imports: [IonicModule],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="inicio"><ion-icon name="home-outline"></ion-icon><ion-label>Inicio</ion-label></ion-tab-button>
        <ion-tab-button tab="citas"><ion-icon name="calendar-outline"></ion-icon><ion-label>Mis citas</ion-label></ion-tab-button>
        <ion-tab-button tab="agendar" class="tab-cta"><div class="cta"><ion-icon name="add"></ion-icon></div></ion-tab-button>
        <ion-tab-button tab="membresia"><ion-icon name="card-outline"></ion-icon><ion-label>Membresía</ion-label></ion-tab-button>
        <ion-tab-button tab="avisos">
          <ion-icon name="notifications-outline"></ion-icon><ion-label>Avisos</ion-label>
          @if (realtime.unread() > 0) { <ion-badge color="danger">{{ realtime.unread() }}</ion-badge> }
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: [`
    .cta {
      width: 52px; height: 52px; border-radius: 18px; display: grid; place-items: center; color: #fff; font-size: 28px;
      background: var(--mx-gradient); box-shadow: 0 10px 22px -8px rgba(var(--ion-color-primary-rgb), .9); margin-top: -18px;
    }
    .tab-cta { --color-selected: #fff; }
  `]
})
export class ClientTabsPage {
  constructor(public realtime: RealtimeService) {}
}
