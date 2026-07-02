import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';

import { InventoryApi } from '../inventory.api';
import { AlertService } from '../../../core/services/alert.service';
import { InventoryItem, PublisherOption } from '../../../shared/models/inventory.model';

/**
 * Inventory item create/edit form (replaces avginventorypage.jsp + inventory.js save).
 * The payload builder emits the EXACT keys the backend binds to (§5.3).
 *
 * Decision #8 (SALES-PURCHASE-RULES.md §5.7): the old screen has NO active
 * required-field validation. We preserve that permissive behavior for parity;
 * flip on validators here once the decision is made.
 */
@Component({
  selector: 'app-item-form',
  imports: [ReactiveFormsModule, InputTextModule, TextareaModule, SelectModule, ButtonModule],
  templateUrl: './item-form.component.html',
  styleUrl: './item-form.component.scss',
})
export class ItemFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alerts = inject(AlertService);

  readonly isEdit = signal(false);
  readonly saving = signal(false);
  readonly publishers = signal<PublisherOption[]>([]);

  /** Controls map 1:1 to InventoryItem keys; all string-typed to match the payload. */
  readonly form = this.fb.nonNullable.group({
    itemID: '',
    itemCode: '',
    itemISBNCode: '',
    itemShortDescription: '',
    itemDescription: '',
    itemUOMCode: '',
    itemType: '',
    itemPublishedBy: '',
    language: '',
    author: '',
    itemCategory: '',
    maximumDiscount: '',
    minOrderQty: '',
    maxOrderQty: '',
    itemCostPrice: '',
    itemSellPrice: '',
    itemAvailableQuantity: '',
    itemStorageLocation: '',
    itemReorderLevel: '',
  });

  constructor() {
    this.api.getPublisherDetails().subscribe((rows) => this.publishers.set(rows));

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEdit.set(true);
      this.loadForEdit(id);
    }
  }

  /** No getById endpoint exists; fetch the list and select the row (like the old cache). */
  private loadForEdit(itemID: string): void {
    this.api.getInventoryDetails().subscribe((rows) => {
      const row = rows.find((r) => String(r.itemID) === String(itemID));
      if (row) {
        this.form.patchValue(row as Partial<typeof this.form.value>);
      } else {
        this.alerts.failure('Item not found.');
      }
    });
  }

  save(): void {
    const raw = this.form.getRawValue();

    // Build the payload with the exact backend keys. isdeleted defaults to "false".
    const payload: InventoryItem = {
      ...raw,
      // itemID on the ISBN field's attr-itemcode in the old UI; here it's the form key.
      isdeleted: 'false',
    };

    this.saving.set(true);
    this.api.saveInventoryDetails(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res.valid !== false) {
          this.alerts.success(res.responseMsg || 'Item saved.', { navigateBack: true });
        }
        // valid === false already surfaced by the interceptor.
      },
      error: () => this.saving.set(false),
    });
  }

  cancel(): void {
    this.router.navigate(['/inventory/items']);
  }
}
