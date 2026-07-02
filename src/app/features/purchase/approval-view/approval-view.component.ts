import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';

import { PurchaseApi } from '../purchase.api';
import { AlertService } from '../../../core/services/alert.service';
import { PurchaseDetail } from '../../../shared/models/purchase.model';

/**
 * Purchase approval view (replaces purchaseapprovedview.jsp).
 * Shows the order and lets an approver Approve or Reject. Rejection requires a
 * reason (§2.4 line 866). Posts purchaseProductAppStatus(purchaseID, status, reason).
 */
@Component({
  selector: 'app-approval-view',
  imports: [FormsModule, TableModule, ButtonModule, TextareaModule],
  templateUrl: './approval-view.component.html',
  styleUrl: './approval-view.component.scss',
})
export class ApprovalViewComponent {
  private readonly api = inject(PurchaseApi);
  private readonly alerts = inject(AlertService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly purchaseID: string;
  readonly detail = signal<PurchaseDetail | null>(null);
  readonly loading = signal(true);
  readonly acting = signal(false);
  reason = '';

  constructor() {
    this.purchaseID = this.route.snapshot.paramMap.get('id') ?? '';
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.api.getPurchaseDetails(this.purchaseID).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.reason = String(detail.reason ?? '');
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  approve(): void {
    this.setStatus('Approved');
  }

  reject(): void {
    if (!this.reason.trim()) {
      this.alerts.failure('Select Reason');
      return;
    }
    this.setStatus('Not Approved');
  }

  private setStatus(status: string): void {
    this.acting.set(true);
    this.api.setApprovalStatus(this.purchaseID, status, this.reason.trim()).subscribe({
      next: (res) => {
        this.acting.set(false);
        if (res.valid !== false) {
          this.alerts.success(
            res.responseMsg || (status === 'Approved' ? 'Purchase approved.' : 'Purchase rejected.'),
            { navigateBack: true },
          );
        }
      },
      error: () => this.acting.set(false),
    });
  }

  cancel(): void {
    this.router.navigate(['/purchase/approvals']);
  }
}
