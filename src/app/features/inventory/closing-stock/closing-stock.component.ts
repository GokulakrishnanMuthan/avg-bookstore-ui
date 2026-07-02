import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';

import { InventoryApi } from '../inventory.api';
import { AlertService } from '../../../core/services/alert.service';
import { ClosingStockReadRow, ClosingStockRow } from '../../../shared/models/inventory.model';

/**
 * Closing stock editor (replaces inventoryclosingstock.js §5.4).
 * Per-row dirty tracking (attr-savemodifyflag): only edited rows are saved.
 * If nothing changed -> "No Changes to save". Blank defaults MUST be preserved:
 * itemCostPrice -> "0.00", itemSellPrice -> "0.00", maximumDiscount -> "0".
 */
@Component({
  selector: 'app-closing-stock',
  imports: [FormsModule, TableModule, InputTextModule, ButtonModule],
  templateUrl: './closing-stock.component.html',
  styleUrl: './closing-stock.component.scss',
})
export class ClosingStockComponent {
  private readonly api = inject(InventoryApi);
  private readonly alerts = inject(AlertService);

  readonly rows = signal<ClosingStockReadRow[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);

  /** itemIDs of rows edited since load — mirrors the old savemodifyflag="true". */
  private readonly dirty = new Set<string>();

  constructor() {
    this.load();
  }

  load(): void {
    this.dirty.clear();
    this.loading.set(true);
    this.api.getClosingStock().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  markDirty(row: ClosingStockReadRow): void {
    if (row.itemID != null) {
      this.dirty.add(String(row.itemID));
    }
  }

  save(): void {
    const flagged = this.rows().filter((r) => r.itemID != null && this.dirty.has(String(r.itemID)));
    if (flagged.length === 0) {
      this.alerts.info('No Changes to save');
      return;
    }

    const payload: ClosingStockRow[] = flagged.map((r) => ({
      itemID: String(r.itemID ?? ''),
      itemCode: String(r.itemCode ?? ''),
      // Blank -> documented defaults (inventoryclosingstock.js lines 10-24).
      itemCostPrice: blank(r.itemCostPrice) ? '0.00' : String(r.itemCostPrice),
      itemSellPrice: blank(r.itemSellPrice) ? '0.00' : String(r.itemSellPrice),
      itemAvailableQuantity: String(r.itemAvailableQuantity ?? ''),
      maximumDiscount: blank(r.maximumDiscount) ? '0' : String(r.maximumDiscount),
    }));

    this.saving.set(true);
    this.api.saveClosingStock(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res.valid !== false) {
          this.alerts.success(res.responseMsg || 'Closing stock saved.');
          this.load();
        }
      },
      error: () => this.saving.set(false),
    });
  }
}

/** Treats null/undefined/empty-string as blank (0 is NOT blank). */
function blank(value: unknown): boolean {
  return value == null || String(value).trim() === '';
}
