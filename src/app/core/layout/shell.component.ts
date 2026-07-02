import { Component, inject } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';

import { AuthService } from '../auth/auth.service';

/**
 * Authenticated layout shell (replaces the avghome.jsp chrome + nav script).
 * Renders the header (store name, logout) and hosts the feature router-outlet.
 * The breadcrumb is a placeholder here — a route-data-driven BreadcrumbComponent
 * lands with the first feature phase.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, ButtonModule],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly company = this.auth.company;

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
