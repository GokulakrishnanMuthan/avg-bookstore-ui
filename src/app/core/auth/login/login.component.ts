import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';

import { AuthService } from '../auth.service';
import { AlertService } from '../../services/alert.service';
import { HealthService } from '../../services/health.service';

/**
 * Login screen (replaces avghome.jsp login box + AVG-home.js §5.2).
 * Requires Username + Password; on success routes to the app. Honors the approval
 * deep-link: ?status=Prepared -> /purchase/approvals; otherwise returnUrl or /.
 */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, InputTextModule, PasswordModule, ButtonModule, MessageModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alerts = inject(AlertService);
  private readonly health = inject(HealthService);

  readonly submitting = signal(false);

  /** Backend reachability, surfaced as a banner. null while probing. */
  readonly serverUp = this.health.serverUp;
  readonly checkingServer = this.health.checking;

  constructor() {
    // Probe the AVG backend as the login screen loads so we can warn up front
    // if it's down (avoids a confusing failed login attempt).
    this.health.check();
  }

  retryServer(): void {
    this.health.check();
  }

  readonly form = this.fb.nonNullable.group({
    userId: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const missing: string[] = [];
      if (this.form.controls.userId.errors?.['required']) missing.push('Username');
      if (this.form.controls.password.errors?.['required']) missing.push('Password');
      if (missing.length) {
        this.alerts.failure(`Please enter '${missing.join(', ')}'`);
      }
      return;
    }

    const { userId, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.login(userId, password).subscribe({
      next: (result) => {
        this.submitting.set(false);
        if (result.success) {
          this.router.navigateByUrl(this.landingUrl());
        } else {
          this.alerts.failure(result.errorMsg);
        }
      },
      error: () => this.submitting.set(false),
    });
  }

  /** Approval-email deep-link takes priority, then returnUrl, then dashboard. */
  private landingUrl(): string {
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status === 'Prepared') {
      return '/purchase/approvals';
    }
    return this.route.snapshot.queryParamMap.get('returnUrl') || '/';
  }
}
