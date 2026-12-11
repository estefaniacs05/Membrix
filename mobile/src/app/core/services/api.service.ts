import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Cliente HTTP tipado hacia el API de Membrix. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  readonly base = environment.apiUrl;

  constructor(private http: HttpClient) {}

  get<T = any>(path: string, params?: Record<string, any>): Promise<T> {
    let p = new HttpParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    });
    return firstValueFrom(this.http.get<T>(`${this.base}${path}`, { params: p }));
  }

  post<T = any>(path: string, body: any = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(`${this.base}${path}`, body));
  }

  put<T = any>(path: string, body: any = {}): Promise<T> {
    return firstValueFrom(this.http.put<T>(`${this.base}${path}`, body));
  }

  delete<T = any>(path: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(`${this.base}${path}`));
  }

  /** Extrae un mensaje legible de un error HTTP. */
  static message(err: any): string {
    if (err?.status === 0) return 'No hay conexión con el servidor. ¿El API está encendido?';
    return err?.error?.message || err?.message || 'Ocurrió un error inesperado';
  }
}
