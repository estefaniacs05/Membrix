import { Injectable } from '@angular/core';
import { AlertController, LoadingController, ToastController } from '@ionic/angular';

/** Utilidades de interfaz: toasts, confirmaciones y loaders. */
@Injectable({ providedIn: 'root' })
export class UiService {
  constructor(
    private toastCtrl: ToastController,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController
  ) {}

  async toast(message: string, color: 'success' | 'danger' | 'dark' | 'warning' = 'dark') {
    const icon = color === 'success' ? 'checkmark-circle' : color === 'danger' ? 'alert-circle' : 'information-circle';
    const t = await this.toastCtrl.create({ message, color, icon, duration: 2600, position: 'top', cssClass: 'toast-pretty' });
    await t.present();
  }

  success(msg: string) { return this.toast(msg, 'success'); }
  error(msg: string) { return this.toast(msg, 'danger'); }

  async banner(header: string, message: string) {
    const t = await this.toastCtrl.create({
      header, message, duration: 4500, position: 'top', icon: 'notifications', color: 'dark',
      cssClass: 'toast-pretty', buttons: [{ icon: 'close', role: 'cancel' }]
    });
    await t.present();
  }

  async confirm(header: string, message: string, okText = 'Aceptar', destructive = false): Promise<boolean> {
    const a = await this.alertCtrl.create({
      header, message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: okText, role: 'confirm', cssClass: destructive ? 'alert-danger' : '' }
      ]
    });
    await a.present();
    const { role } = await a.onDidDismiss();
    return role === 'confirm';
  }

  async loading(message = 'Cargando...') {
    const l = await this.loadingCtrl.create({ message, spinner: 'crescent' });
    await l.present();
    return l;
  }
}
