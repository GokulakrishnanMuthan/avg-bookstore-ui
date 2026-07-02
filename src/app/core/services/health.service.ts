import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpBackend } from '@angular/common/http';
import { catchError, map, of } from 'rxjs';

import { environment } from '../../../environments/environment';

/**
 * Backend reachability probe for the AVG Spring Boot app (dev: proxied to
 * :8080/AVG, prod: same-origin /app).
 *
 * We pull an HttpClient off HttpBackend so this ping BYPASSES apiInterceptor —
 * otherwise a down server would trip the generic "network/server error" toast and
 * flash the global spinner on the login screen. Here we handle it quietly and just
 * flip a signal the UI can render a banner from.
 *
 * Status interpretation: ANY real HTTP answer from the app (200–499, e.g. a 404 on
 * the probe path) means the server is UP. A browser network failure (status 0) or a
 * gateway error (502/503/504 — the dev proxy / a reverse proxy can't reach Boot)
 * means it is DOWN.
 */
@Injectable({ providedIn: 'root' })
export class HealthService {
  /** Bypass interceptors: raw client straight over HttpBackend. */
  private readonly http = new HttpClient(inject(HttpBackend));

  /** null = not checked yet / in flight; true = up; false = down. */
  readonly serverUp = signal<boolean | null>(null);
  readonly checking = signal(false);

  /** Ping the backend and update `serverUp`. Safe to call repeatedly (Retry button). */
  check(): void {
    this.checking.set(true);
    // Cheap GET; the path need not exist — we only care that the server answers.
    this.http
      // responseType 'text' so a non-JSON body (HTML/empty) never trips a parse
      // error we'd misread as "down".
      .get(`${environment.apiBase}/health`, { observe: 'response', responseType: 'text' })
      .pipe(
        map(() => true),
        catchError((err) => {
          const status = err?.status ?? 0;
          // DOWN = the request never reached Boot: a browser network failure
          // (status 0) or ANY 5xx — the dev Vite proxy answers ECONNREFUSED with a
          // 500, and reverse proxies use 502/503/504. A 4xx (e.g. Boot's own 404 on
          // this probe path) means the server IS up and answered, so treat as UP.
          const down = status === 0 || status >= 500;
          return of(!down);
        }),
      )
      .subscribe((up) => {
        this.serverUp.set(up);
        this.checking.set(false);
      });
  }
}
