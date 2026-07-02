import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { LoadingService } from './core/services/loading.service';

/**
 * Root component. Hosts the app-wide Toast + ConfirmDialog (used by AlertService)
 * and the global loading spinner (driven by the interceptor). The router-outlet
 * renders either the LoginComponent or the authenticated ShellComponent.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule, ProgressSpinnerModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly loading = inject(LoadingService);
}
