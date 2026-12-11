import { Injectable } from '@angular/core';
import { Tenant } from '../models';

/**
 * Aplica el branding (paleta de colores) del negocio a toda la app
 * generando las variables CSS de Ionic en tiempo de ejecución.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly defaults = { primary: '#4F46E5', secondary: '#0EA5E9', tertiary: '#F59E0B' };

  apply(tenant?: Partial<Tenant> | null) {
    const primary = tenant?.primary_color || this.defaults.primary;
    // Si el color secundario es muy oscuro, se usa una variante del primario para el degradado
    const secondary = tenant?.secondary_color || this.defaults.secondary;
    const tertiary = tenant?.accent_color || this.defaults.tertiary;
    this.setColor('primary', primary);
    this.setColor('secondary', secondary);
    this.setColor('tertiary', tertiary);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', primary);
  }

  reset() {
    this.apply(null);
  }

  private setColor(name: string, hex: string) {
    const root = document.documentElement.style;
    const rgb = this.hexToRgb(hex);
    root.setProperty(`--ion-color-${name}`, hex);
    root.setProperty(`--ion-color-${name}-rgb`, rgb.join(', '));
    root.setProperty(`--ion-color-${name}-shade`, this.mix(rgb, [0, 0, 0], 0.12));
    root.setProperty(`--ion-color-${name}-tint`, this.mix(rgb, [255, 255, 255], 0.1));
    const contrast = this.luminance(rgb) > 0.6 ? '#000000' : '#ffffff';
    root.setProperty(`--ion-color-${name}-contrast`, contrast);
    root.setProperty(`--ion-color-${name}-contrast-rgb`, contrast === '#000000' ? '0, 0, 0' : '255, 255, 255');
  }

  private hexToRgb(hex: string): number[] {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.substring(i, i + 2), 16) || 0);
  }

  private mix(rgb: number[], target: number[], amount: number): string {
    const c = rgb.map((v, i) => Math.round(v + (target[i] - v) * amount));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  private luminance(rgb: number[]): number {
    return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  }
}
