import { HttpInterceptorFn } from '@angular/common/http';

/** Adjunta el JWT a cada petición al API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  let token: string | null = null;
  try {
    token = JSON.parse(localStorage.getItem('membrix.session') || '{}').token || null;
  } catch { /* sin sesión */ }
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
