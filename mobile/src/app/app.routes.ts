import { Routes } from '@angular/router';
import { roleGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  /* -------- Público -------- */
  { path: '', canActivate: [guestGuard], loadComponent: () => import('./pages/welcome/welcome.page').then((m) => m.WelcomePage) },
  { path: 'owner/login', loadComponent: () => import('./pages/auth/owner-login.page').then((m) => m.OwnerLoginPage) },
  { path: 'owner/register', loadComponent: () => import('./pages/auth/owner-register.page').then((m) => m.OwnerRegisterPage) },
  { path: 'negocios', loadComponent: () => import('./pages/auth/business-select.page').then((m) => m.BusinessSelectPage) },
  { path: 'negocio/:slug', loadComponent: () => import('./pages/auth/client-auth.page').then((m) => m.ClientAuthPage) },

  /* -------- A. Módulo Administrador / Dueño -------- */
  {
    path: 'admin',
    canActivate: [roleGuard('owner')],
    loadComponent: () => import('./pages/admin/admin-shell.page').then((m) => m.AdminShellPage),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', loadComponent: () => import('./pages/admin/dashboard/dashboard.page').then((m) => m.DashboardPage) },
      { path: 'agenda', loadComponent: () => import('./pages/admin/agenda/agenda.page').then((m) => m.AgendaPage) },
      { path: 'clientes', loadComponent: () => import('./pages/admin/clients/clients.page').then((m) => m.ClientsPage) },
      { path: 'clientes/:id', loadComponent: () => import('./pages/admin/clients/client-detail.page').then((m) => m.ClientDetailPage) },
      { path: 'membresias', loadComponent: () => import('./pages/admin/memberships/memberships.page').then((m) => m.MembershipsPage) },
      { path: 'planes', loadComponent: () => import('./pages/admin/plans/plans.page').then((m) => m.PlansPage) },
      { path: 'servicios', loadComponent: () => import('./pages/admin/services/services.page').then((m) => m.ServicesPage) },
      { path: 'personal', loadComponent: () => import('./pages/admin/staff/staff.page').then((m) => m.StaffPage) },
      { path: 'horarios', loadComponent: () => import('./pages/admin/schedule/schedule.page').then((m) => m.SchedulePage) },
      { path: 'marca', loadComponent: () => import('./pages/admin/branding/branding.page').then((m) => m.BrandingPage) },
      { path: 'promociones', loadComponent: () => import('./pages/admin/promotions/promotions.page').then((m) => m.PromotionsPage) }
    ]
  },

  /* -------- B. Módulo Cliente Final -------- */
  {
    path: 'app',
    canActivate: [roleGuard('client')],
    loadComponent: () => import('./pages/client/client-tabs.page').then((m) => m.ClientTabsPage),
    children: [
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
      { path: 'inicio', loadComponent: () => import('./pages/client/home/home.page').then((m) => m.HomePage) },
      { path: 'agendar', loadComponent: () => import('./pages/client/book/book.page').then((m) => m.BookPage) },
      { path: 'citas', loadComponent: () => import('./pages/client/appointments/appointments.page').then((m) => m.AppointmentsPage) },
      { path: 'membresia', loadComponent: () => import('./pages/client/membership/membership.page').then((m) => m.MembershipPage) },
      { path: 'avisos', loadComponent: () => import('./pages/client/notifications/notifications.page').then((m) => m.NotificationsPage) }
    ]
  },

  { path: '**', redirectTo: '' }
];
