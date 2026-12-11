import { Injectable, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { ThemeService } from './theme.service';
import { RealtimeService } from './realtime.service';
import { PushService } from './push.service';
import { Session, Tenant, User } from '../models';

const KEY = 'membrix.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly token = signal<string | null>(null);
  readonly user = signal<User | null>(null);
  readonly tenant = signal<Tenant | null>(null);
  readonly isLogged = computed(() => !!this.token());

  constructor(
    private api: ApiService,
    private theme: ThemeService,
    private realtime: RealtimeService,
    private push: PushService,
    private router: Router
  ) {
    // Carga sincrónica para que los guards conozcan la sesión desde el inicio
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        this.token.set(s.token);
        this.user.set(s.user);
        this.tenant.set(s.tenant);
      }
    } catch { /* sesión corrupta */ }
  }

  /** Restaura sesión al abrir la app y refresca datos del servidor. */
  async restore() {
    this.theme.apply(this.tenant());
    if (!this.token()) return;
    this.startServices();
    try {
      const me = await this.api.get<{ user: User; tenant: Tenant }>('/auth/me');
      this.user.set(me.user);
      this.tenant.set(me.tenant);
      this.persist();
      this.theme.apply(me.tenant);
    } catch (e: any) {
      if (e?.status === 401) this.logout();
    }
  }

  /* ----------------- Dueños ----------------- */
  async loginOwner(email: string, password: string) {
    return this.handle(await this.api.post<Session>('/auth/login-owner', { email, password }));
  }

  async registerBusiness(data: { businessName: string; ownerName: string; email: string; password: string; phone?: string; category?: string }) {
    return this.handle(await this.api.post<Session>('/auth/register-business', data));
  }

  /* ----------------- Clientes ----------------- */
  async loginClient(tenantId: number, email: string, password: string) {
    return this.handle(await this.api.post<Session>('/auth/login-client', { tenantId, email, password }));
  }

  async registerClient(data: { tenantId: number; name: string; email: string; phone?: string; password: string }) {
    return this.handle(await this.api.post<Session>('/auth/register-client', data));
  }

  updateTenant(t: Tenant) {
    this.tenant.set(t);
    this.theme.apply(t);
    this.persist();
  }

  updateUser(u: Partial<User>) {
    this.user.set({ ...(this.user() as User), ...u });
    this.persist();
  }

  async logout() {
    try { await this.api.post('/auth/device-token', { token: null }); } catch { /* sin conexión */ }
    this.realtime.disconnect();
    localStorage.removeItem(KEY);
    this.token.set(null);
    this.user.set(null);
    this.tenant.set(null);
    this.theme.reset();
    this.router.navigateByUrl('/', { replaceUrl: true });
  }

  homeUrl(): string {
    return this.user()?.role === 'owner' ? '/admin/dashboard' : '/app/inicio';
  }

  private handle(s: Session) {
    this.token.set(s.token);
    this.user.set(s.user);
    this.tenant.set(s.tenant);
    this.persist();
    this.theme.apply(s.tenant);
    this.startServices();
    return s;
  }

  private startServices() {
    const t = this.token();
    if (!t) return;
    this.realtime.connect(t);
    if (this.user()?.role === 'client') this.push.register();
  }

  private persist() {
    localStorage.setItem(KEY, JSON.stringify({ token: this.token(), user: this.user(), tenant: this.tenant() }));
  }
}
