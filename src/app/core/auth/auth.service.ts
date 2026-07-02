import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, StoreCompanyDetails } from '../../shared/models/auth.model';

/** Result of a login attempt, already reduced to success/failure + message. */
export interface LoginResult {
  success: boolean;
  errorMsg: string;
}

/**
 * Auth state + login call (ANGULAR-APP-PLAN.md §5, item 1 / AVG-home.js §5.2).
 *
 * Success gate is preserved EXACTLY: valid === true AND errorMsg === "match"
 * (AVG-home.js lines 54-55). On success we cache storeCompanyDetails for the
 * invoice header. Session itself lives in the JSESSIONID cookie handled by the
 * interceptor; this service only tracks the in-app authenticated flag.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly _company = signal<StoreCompanyDetails | null>(null);
  private readonly _authenticated = signal(false);

  readonly company = this._company.asReadonly();
  readonly isAuthenticated = computed(() => this._authenticated());

  login(userId: string, password: string): Observable<LoginResult> {
    const body: LoginRequest = { userId, password };
    return this.http
      .post<LoginResponse>(`${environment.apiBase}/user/avgAuthentication`, body)
      .pipe(
        map((res) => {
          const success = res?.valid === true && res?.errorMsg === 'match';
          if (success) {
            this._company.set(res.storeCompanyDetails ?? null);
            this._authenticated.set(true);
          }
          return {
            success,
            // On failure the backend puts the human message in errorMsg.
            errorMsg: success ? '' : res?.errorMsg || 'Login failed. Please try again.',
          };
        }),
      );
  }

  logout(): void {
    this._authenticated.set(false);
    this._company.set(null);
  }
}
