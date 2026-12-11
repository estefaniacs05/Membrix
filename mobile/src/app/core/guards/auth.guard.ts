import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { Role } from '../models';

/** Solo permite el acceso al rol indicado (owner | client). */
export const roleGuard = (role: Role): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.user();
  if (!auth.isLogged() || !user) return router.parseUrl('/');
  if (user.role !== role) return router.parseUrl(auth.homeUrl());
  return true;
};

/** Si ya hay sesión, manda al inicio correspondiente. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLogged() ? router.parseUrl(auth.homeUrl()) : true;
};
