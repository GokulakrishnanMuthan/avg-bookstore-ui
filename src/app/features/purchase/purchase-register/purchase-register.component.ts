import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';

import { PurchaseApi } from '../purchase.api';
import { AlertService } from '../../../core/services/alert.service';
import { DownloadService } from '../../../core/services/download.service';
import { dateRangeValidator } from '../../../shared/validators/date-range.validator';
import { toDateStr } from '../../../shared/util/date.util';
import { PurchaseRegisterRow } from '../../../shared/models/purchase.model';

/**
 * Purchase register report (replaces purchaseregister.jsp + purchase.js report).
 * Two date pickers gated by the shared date-range rule; grid from
 * getPurchaseReportDetails; PDF/Excel via DownloadService (§5.5 pattern).
 */
@Component({
  selector: 'app-purchase-register',
  imports: [ReactiveFormsModule, TableModule, ButtonModule, DatePickerModule],
  templateUrl: './purchase-register.component.html',
  styleUrl: './purchase-register.component.scss',
})
export class PurchaseRegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(PurchaseApi);
  private readonly alerts = inject(AlertService);
  private readonly downloads = inject(DownloadService);

  readonly rows = signal<PurchaseRegisterRow[]>([]);
  readonly loading = signal(false);
  readonly searched = signal(false);

  readonly form = this.fb.group(
    {
      fromDate: this.fb.control<Date | null>(null),
      toDate: this.fb.control<Date | null>(null),
    },
    { validators: dateRangeValidator('fromDate', 'toDate') },
  );

  private range(): { from: string; to: string } | null {
    if (this.form.errors?.['dateRangeRequired']) {
      this.alerts.failure('Please Fill - From Date or To Date');
      return null;
    }
    if (this.form.errors?.['dateRangeOrder']) {
      this.alerts.failure('Must be greater than From Date.');
      return null;
    }
    const { fromDate, toDate } = this.form.getRawValue();
    return { from: toDateStr(fromDate), to: toDateStr(toDate) };
  }

  search(): void {
    const r = this.range();
    if (!r) {
      return;
    }
    this.loading.set(true);
    this.searched.set(true);
    this.api.getRegister(r.from, r.to).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  exportPdf(): void {
    const r = this.range();
    if (!r) {
      return;
    }
    this.api.viewDateWiseReport(r.from, r.to).subscribe((res) => {
      if (res.valid !== false && res.url) {
        this.downloads.openPdf(res.url);
      }
    });
  }

  exportExcel(): void {
    const r = this.range();
    if (!r) {
      return;
    }
    this.api.viewDateWiseExcel(r.from, r.to).subscribe((res) => {
      if (res.valid !== false && res.url) {
        this.downloads.downloadExcel(res.url, '/assets/purchaseRegisterExcel/', 'Purchase');
      }
    });
  }

  /** Browser print of the on-screen grid; the Phase F @media print CSS strips app chrome. */
  print(): void {
    window.print();
  }
}
