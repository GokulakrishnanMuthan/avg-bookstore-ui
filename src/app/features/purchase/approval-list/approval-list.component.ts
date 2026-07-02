import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';

import { PurchaseApi } from '../purchase.api';
import { PurchaseApprovalRow } from '../../../shared/models/purchase.model';

/**
 * Purchase approval queue (replaces purchaseapproved.jsp + purchase.js approval).
 * Prepared orders open for approve/reject; Approved orders open for GRN receiving.
 */
@Component({
  selector: 'app-approval-list',
  imports: [TableModule, ButtonModule, TagModule],
  templateUrl: './approval-list.component.html',
  styleUrl: './approval-list.component.scss',
})
export class ApprovalListComponent {
  private readonly api = inject(PurchaseApi);
  private readonly router = inject(Router);

  readonly rows = signal<PurchaseApprovalRow[]>([]);
  readonly loading = signal(true);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getApprovalList().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  statusSeverity(status?: string): 'success' | 'warn' | 'danger' | 'secondary' {
    switch (status) {
      case 'Approved':
        return 'success';
      case 'Prepared':
        return 'warn';
      case 'Not Approved':
        return 'danger';
      default:
        return 'secondary';
    }
  }

  view(row: PurchaseApprovalRow): void {
    this.router.navigate(['/purchase/approvals', row.purchaseID]);
  }

  receive(row: PurchaseApprovalRow): void {
    this.router.navigate(['/purchase/grn', row.purchaseID]);
  }
}
