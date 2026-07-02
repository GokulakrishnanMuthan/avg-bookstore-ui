import { Injectable, inject } from '@angular/core';
import { Location } from '@angular/common';
import { MessageService, ConfirmationService } from 'primeng/api';

/**
 * Replaces showAlertBox / showConfirmAlertBox (common.js). Info/success/failure go
 * to a PrimeNG Toast; confirm uses the PrimeNG ConfirmationService.
 *
 * Preserves the old "Success -> navigate back" behavior (common.js lines 39-41):
 * an alert raised with a "Success" header would navigate back when dismissed.
 * Callers use `success(msg, { navigateBack: true })` to opt into that.
 */
@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly location = inject(Location);

  info(detail: string, summary = 'Info'): void {
    this.messages.add({ severity: 'info', summary, detail });
  }

  success(detail: string, opts: { navigateBack?: boolean } = {}): void {
    this.messages.add({ severity: 'success', summary: 'Success', detail });
    if (opts.navigateBack) {
      // Mirror common.js: dismissing a Success alert returns to the previous screen.
      this.location.back();
    }
  }

  failure(detail: string, summary = 'Error'): void {
    this.messages.add({ severity: 'error', summary, detail, life: 6000 });
  }

  /** Confirm dialog. Resolves true on accept, false on reject/cancel. */
  confirm(message: string, header = 'Confirm'): Promise<boolean> {
    return new Promise((resolve) => {
      this.confirmation.confirm({
        header,
        message,
        accept: () => resolve(true),
        reject: () => resolve(false),
      });
    });
  }
}
