import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, tap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

import { LoadingService } from '../services/loading.service';
import { AlertService } from '../services/alert.service';
import { ApiEnvelope } from '../../shared/models/common.model';

/**
 * The single HTTP interceptor (ANGULAR-APP-PLAN.md §5, item 2). It:
 *  - sends the session cookie on every request (withCredentials);
 *  - toggles the global spinner;
 *  - unwraps the {valid,errorMsg,responseMsg} envelope: on valid === false it routes
 *    errorMsg to the AlertService so the UI degrades gracefully (backend swallows
 *    exceptions and returns valid:false rather than an HTTP error);
 *  - on HTTP 401 redirects to /login.
 *
 * Login is treated specially: its own component interprets errorMsg === "match",
 * so we don't raise an alert for the auth endpoint here.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  const alerts = inject(AlertService);
  const router = inject(Router);

  const isAuthCall = req.url.includes('/user/avgAuthentication');

  const authReq = req.clone({ withCredentials: true });
  loading.show();

  return next(authReq).pipe(
    tap((event) => {
      if (!(event instanceof HttpResponse) || isAuthCall) {
        return;
      }
      const body = event.body as ApiEnvelope | null;
      if (body && typeof body === 'object' && body.valid === false) {
        alerts.failure(body.errorMsg || 'The request could not be completed.');
      }
    }),
    catchError((err) => {
      if (err?.status === 401) {
        router.navigate(['/login']);
      } else if (!isAuthCall) {
        alerts.failure('A network or server error occurred. Please try again.');
      }
      return throwError(() => err);
    }),
    finalize(() => loading.hide()),
  );
};
