import { Component, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TableModule, Table } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';

import { SalesApi } from '../sales.api';
import { DownloadService } from '../../../core/services/download.service';
import { SalesInvoiceRow } from '../../../shared/models/sales.model';

/**
 * Sales invoice list (replaces avgsalestableviewpage.jsp + getSalesDetails).
 * Edit is enabled only for Draft invoices (sales.js line 1224). Print opens the
 * PDF returned by viewSalesReport.
 */
@Component({
  selector: 'app-sales-list',
  imports: [
    TableModule,
    ButtonModule,
    TagModule,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
  ],
  templateUrl: './sales-list.component.html',
  styleUrl: './sales-list.component.scss',
})
export class SalesListComponent {
  private readonly api = inject(SalesApi);
  private readonly router = inject(Router);
  private readonly downloads = inject(DownloadService);

  private readonly table = viewChild<Table>('dt');

  readonly rows = signal<SalesInvoiceRow[]>([]);
  readonly loading = signal(true);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getSalesDetails().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  applyFilter(value: string): void {
    this.table()?.filterGlobal(value, 'contains');
  }

  isDraft(row: SalesInvoiceRow): boolean {
    return row.salesInvoiceBillingStatus === 'Draft';
  }

  newSale(): void {
    this.router.navigate(['/sales/invoices/new']);
  }

  edit(row: SalesInvoiceRow): void {
    if (this.isDraft(row)) {
      this.router.navigate(['/sales/invoices', row.transactionId]);
    }
  }

  print(row: SalesInvoiceRow): void {
    this.api.viewSalesReport(String(row.transactionId ?? '')).subscribe((res) => {
      if (res.valid !== false && res.url) {
        this.downloads.openPdf(res.url);
      }
    });
  }
}
