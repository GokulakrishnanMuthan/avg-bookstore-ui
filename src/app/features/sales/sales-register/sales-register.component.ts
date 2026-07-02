import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';

import { SalesApi } from '../sales.api';
import { AlertService } from '../../../core/services/alert.service';
import { DownloadService } from '../../../core/services/download.service';
import { dateRangeValidator } from '../../../shared/validators/date-range.validator';
import { toDateStr } from '../../../shared/util/date.util';
import { SalesRegisterRow } from '../../../shared/models/sales.model';

/**
 * Sales register report (replaces salesregister.jsp + salesTransaction.js §5.5).
 * Date-range gated grid + PDF/Excel export; Excel uses the anchor-click + delayed
 * removeXlsxFile cleanup via DownloadService.
 */
@Component({
  selector: 'app-sales-register',
  imports: [ReactiveFormsModule, TableModule, ButtonModule, DatePickerModule],
  templateUrl: './sales-register.component.html',
  styleUrl: './sales-register.component.scss',
})
export class SalesRegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(SalesApi);
  private readonly alerts = inject(AlertService);
  private readonly downloads = inject(DownloadService);

  readonly rows = signal<SalesRegisterRow[]>([]);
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
        this.downloads.downloadExcel(res.url, '/assets/salesRegisterExcel/', 'Sales');
      }
    });
  }

  /** Browser print of the on-screen grid; the Phase F @media print CSS strips app chrome. */
  print(): void {
    window.print();
  }
}
