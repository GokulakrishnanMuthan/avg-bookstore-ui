import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { PurchaseApi } from '../purchase.api';
import { AlertService } from '../../../core/services/alert.service';
import { toDateStr } from '../../../shared/util/date.util';
import {
  PurchaseDetail,
  PurchaseDetailLine,
  PurchaseSaveRequest,
  PurchaseInventoryLine,
  GrnLine,
} from '../../../shared/models/purchase.model';

/** A GRN grid row: the reloaded line plus the receiving qty the user enters. */
interface GrnRow extends PurchaseDetailLine {
  receiving: string;
}

/**
 * Goods-received (GRN) screen (replaces purchase.js "modify" branch + GRN popup).
 * Loads an Approved order and lets the user enter received quantities.
 *
 * Rules (§2.4, §2.6):
 *  - receiving qty must be >= 0; if every row is 0 there's nothing to save;
 *  - Decision #5 default: enforce receiving <= order qty (the stricter rule the old
 *    UI had commented out) — it prevents over-receipt;
 *  - new available = receiving + current available (avlReceivedQty, lines 818-819);
 *  - only rows with a received qty produce a GRN record.
 */
@Component({
  selector: 'app-grn',
  imports: [FormsModule, InputTextModule, ButtonModule, TableModule],
  templateUrl: './grn.component.html',
  styleUrl: './grn.component.scss',
})
export class GrnComponent {
  private readonly api = inject(PurchaseApi);
  private readonly alerts = inject(AlertService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly purchaseID: string;
  readonly header = signal<PurchaseDetail | null>(null);
  readonly rows = signal<GrnRow[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);

  /** Save enabled only when at least one valid positive receiving qty exists. */
  readonly canSave = computed(() => {
    const rows = this.rows();
    return rows.some((r) => this.receivingValid(r) && Number(r.receiving) > 0);
  });

  constructor() {
    this.purchaseID = this.route.snapshot.paramMap.get('id') ?? '';
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.api.getPurchaseDetails(this.purchaseID).subscribe({
      next: (detail) => {
        this.header.set(detail);
        this.rows.set((detail.lines ?? []).map((l) => ({ ...l, receiving: '' })));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  /** Valid when blank/0..orderQty (receiving > order is rejected — Decision #5). */
  receivingValid(row: GrnRow): boolean {
    const raw = row.receiving;
    if (raw == null || String(raw).trim() === '') {
      return true;
    }
    const n = Number(raw);
    if (Number.isNaN(n) || n < 0) {
      return false;
    }
    const order = Number(row.purchaseQuantity) || 0;
    return n <= order;
  }

  rowInvalid(row: GrnRow): boolean {
    return !this.receivingValid(row);
  }

  /** Re-emit rows so computed()/table pick up the edit in zoneless mode. */
  onReceivingChange(): void {
    this.rows.set([...this.rows()]);
  }

  save(): void {
    const rows = this.rows();
    if (rows.some((r) => !this.receivingValid(r))) {
      this.alerts.failure('Please Enter Receiving Quantity less or equal to Order Quantity');
      return;
    }
    const received = rows.filter((r) => Number(r.receiving) > 0);
    if (received.length === 0) {
      this.alerts.failure('Please Enter Receiving Quantity');
      return;
    }

    const grnDate = toDateStr(new Date());
    const invoiceNumber = String(this.header()?.invoiceNumber ?? '');

    const inventoryItms: PurchaseInventoryLine[] = received.map((r) => {
      const currentAvail = Number(r.availableQuantity) || 0;
      const recv = Number(r.receiving) || 0;
      return {
        puchaseId: this.purchaseID, // sic — misspelled key preserved
        itemID: String(r.itemID ?? ''),
        orderQty: String(r.purchaseQuantity ?? '0'),
        receivingQty: String(recv),
        // avlReceivedQty = receiving + current available (lines 818-819).
        itemAvailableQuantity: String(currentAvail + recv),
      };
    });

    const grnItms: GrnLine[] = received.map((r) => ({
      purchaseId: this.purchaseID,
      receivedQty: String(r.receiving),
      grnDateString: grnDate,
      itemId: String(r.itemID ?? ''),
      invoiceNumber,
    }));

    // Branch B (modify/GRN): header/details/vendor arrays stay empty.
    const payload: PurchaseSaveRequest = {
      savePurchaseHeaderDetails: [],
      savePurchaseDetails: [],
      saveVenderDeatils: [],
      saveInventoryDetails: inventoryItms,
      saveGRN_Details: grnItms,
    };

    this.saving.set(true);
    this.api.savePurchase(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res.valid !== false) {
          this.alerts.success(res.responseMsg || 'Goods received.', { navigateBack: true });
        }
      },
      error: () => this.saving.set(false),
    });
  }

  cancel(): void {
    this.router.navigate(['/purchase/approvals']);
  }
}
