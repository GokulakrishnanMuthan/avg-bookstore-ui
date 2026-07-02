import { Component, inject, signal } from '@angular/core';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormArray,
  FormGroup,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { PurchaseApi } from '../purchase.api';
import { AlertService } from '../../../core/services/alert.service';
import { PurchaseCalcService } from '../../../shared/calc/purchase-calc.service';
import { toDateStr } from '../../../shared/util/date.util';
import { PublisherVendorRow } from '../../../shared/models/inventory.model';
import {
  PurchaseProduct,
  PurchaseSaveRequest,
  PurchaseHeader,
  PurchaseLine,
  PurchaseVendor,
} from '../../../shared/models/purchase.model';
import {
  PAYMENT_MODES,
  PAYMENT_CARD,
  PAYMENT_CHEQUE,
  PAYMENT_NEFT,
} from '../../../shared/models/payment.model';

/**
 * New purchase order (replaces avgpurchasepage.jsp + purchase.js, "new" branch).
 * Select a vendor -> its details fill in and its product list seeds the line grid.
 * Enter order quantities; the net total is Σ (cost × qty) (PurchaseCalcService).
 *
 * Decision #4: a PO bills at cost price (productCostPrice), not sell price.
 * Save emits Branch A of the documented payload (§2.5) with exact keys.
 */
@Component({
  selector: 'app-purchase-entry',
  imports: [
    ReactiveFormsModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    ButtonModule,
    TableModule,
  ],
  templateUrl: './purchase-entry.component.html',
  styleUrl: './purchase-entry.component.scss',
})
export class PurchaseEntryComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(PurchaseApi);
  private readonly alerts = inject(AlertService);
  private readonly calc = inject(PurchaseCalcService);
  private readonly router = inject(Router);

  readonly paymentModes = PAYMENT_MODES;
  readonly vendors = signal<PublisherVendorRow[]>([]);
  readonly selectedVendor = signal<PublisherVendorRow | null>(null);
  readonly net = signal(0);
  readonly saving = signal(false);
  readonly loadingProducts = signal(false);
  /** Signal mirror of the line FormArray so the (zoneless) table refreshes on async load. */
  readonly linesView = signal<FormGroup[]>([]);

  readonly form = this.fb.group({
    publisherID: ['', Validators.required],
    invoiceNumber: [''],
    purchaseDate: this.fb.control<Date | null>(null, Validators.required),
    transactionPaymentMode: ['', Validators.required],
    // Payment-specific fields; validators toggled by payment mode.
    cardHolderName: [''],
    cardType: [''],
    cardLastFourDigits: [''],
    cardExpiry: [''],
    chequeDDNumber: [''],
    chequeDate: [''],
    neftRefNo: [''],
    neftDate: [''],
    lines: this.fb.array<FormGroup>([]),
  });

  constructor() {
    this.api.getVendors().subscribe((rows) => this.vendors.set(rows));

    // Toggle payment-specific validators when the mode changes.
    this.form.controls.transactionPaymentMode.valueChanges.subscribe((mode) =>
      this.applyPaymentValidators(mode ?? ''),
    );
  }

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  get paymentMode(): string {
    return this.form.controls.transactionPaymentMode.value ?? '';
  }

  isCard(): boolean {
    return this.paymentMode === PAYMENT_CARD;
  }
  isCheque(): boolean {
    return this.paymentMode === PAYMENT_CHEQUE;
  }
  isNeft(): boolean {
    return this.paymentMode === PAYMENT_NEFT;
  }

  /** Vendor chosen -> fill details, load its products into the line grid. */
  onVendorChange(publisherID: string): void {
    const vendor = this.vendors().find((v) => String(v.publisherID) === String(publisherID)) ?? null;
    this.selectedVendor.set(vendor);
    this.lines.clear();
    this.linesView.set([]);
    this.net.set(0);
    if (!publisherID) {
      return;
    }
    this.loadingProducts.set(true);
    this.api.getPurchaseProductList(publisherID).subscribe({
      next: (products) => {
        products.forEach((p) => this.lines.push(this.buildLine(p)));
        this.linesView.set([...this.lines.controls]);
        this.loadingProducts.set(false);
      },
      error: () => this.loadingProducts.set(false),
    });
  }

  private buildLine(p: PurchaseProduct): FormGroup {
    return this.fb.group({
      itemID: [p.itemID ?? ''],
      purchaseDetailsID: [p.purchaseDetailsID ?? ''],
      inventoryItemID: [p.inventoryItemID ?? ''],
      itemCode: [p.itemCode ?? ''],
      itemShortDescription: [p.itemShortDescription ?? ''],
      productCostPrice: [p.productCostPrice ?? '0'],
      availableQuantity: [p.itemAvailableQuantity ?? '0'],
      purchaseQuantity: [''],
      purchaseAmount: ['0.00'],
    });
  }

  /** Recompute a row's amount (cost × qty) and the net total. */
  onQtyChange(row: FormGroup): void {
    const cost = Number(row.controls['productCostPrice'].value) || 0;
    const qty = Number(row.controls['purchaseQuantity'].value) || 0;
    row.controls['purchaseAmount'].setValue(this.calc.lineTotal(cost, qty).toFixed(2));
    this.recomputeNet();
  }

  private recomputeNet(): void {
    const amounts = this.lines.controls
      .filter((r) => Number(r.controls['purchaseQuantity'].value) > 0)
      .map((r) => ({ amount: Number(r.controls['purchaseAmount'].value) || 0 }));
    this.net.set(this.calc.netAmount(amounts));
  }

  private applyPaymentValidators(mode: string): void {
    const groups: Record<string, string[]> = {
      [PAYMENT_CARD]: ['cardHolderName', 'cardType', 'cardLastFourDigits', 'cardExpiry'],
      [PAYMENT_CHEQUE]: ['chequeDDNumber', 'chequeDate'],
      [PAYMENT_NEFT]: ['neftRefNo', 'neftDate'],
    };
    const all = [
      'cardHolderName',
      'cardType',
      'cardLastFourDigits',
      'cardExpiry',
      'chequeDDNumber',
      'chequeDate',
      'neftRefNo',
      'neftDate',
    ];
    const required = new Set(groups[mode] ?? []);
    all.forEach((name) => {
      const ctrl = this.form.get(name);
      ctrl?.setValidators(required.has(name) ? [Validators.required] : []);
      ctrl?.updateValueAndValidity({ emitEvent: false });
    });
  }

  save(): void {
    // Ordered rows = those with a positive quantity (rows w/o qty are dropped, §2.4).
    const ordered = this.lines.controls.filter(
      (r) => Number(r.controls['purchaseQuantity'].value) > 0,
    );

    if (this.form.controls.publisherID.invalid) {
      this.alerts.failure('Select Vendor');
      return;
    }
    if (this.form.controls.purchaseDate.invalid) {
      this.alerts.failure('Please Enter the Values for : Date');
      return;
    }
    if (this.form.controls.transactionPaymentMode.invalid) {
      this.alerts.failure('Please select Payment Mode');
      return;
    }
    if (this.paymentInvalid()) {
      this.form.markAllAsTouched();
      this.alerts.failure('Please Enter the Values for the selected payment mode.');
      return;
    }
    if (ordered.length === 0) {
      this.alerts.failure('Please Add Book Details');
      return;
    }

    const payload = this.buildPayload(ordered);
    this.saving.set(true);
    this.api.savePurchase(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res.valid !== false) {
          this.alerts.success(res.responseMsg || 'Purchase order saved.', { navigateBack: true });
        }
      },
      error: () => this.saving.set(false),
    });
  }

  private paymentInvalid(): boolean {
    const names = this.isCard()
      ? ['cardHolderName', 'cardType', 'cardLastFourDigits', 'cardExpiry']
      : this.isCheque()
        ? ['chequeDDNumber', 'chequeDate']
        : this.isNeft()
          ? ['neftRefNo', 'neftDate']
          : [];
    return names.some((n) => this.form.get(n)?.invalid);
  }

  private buildPayload(orderedRows: FormGroup[]): PurchaseSaveRequest {
    const v = this.selectedVendor() ?? {};
    const f = this.form.getRawValue();
    const dateStr = toDateStr(f.purchaseDate);
    const invoiceNumber = f.invoiceNumber ?? '';

    const header: PurchaseHeader = {
      purchaseID: '',
      vendorName: String(v.publisherName ?? ''),
      publisherID: String(f.publisherID ?? ''),
      invoiceNumber,
      vendorAddress: String(v.publisherAddressLine1 ?? ''),
      vendorCity: String(v.publisherCity ?? ''),
      vendorState: String(v.publisherState ?? ''),
      vendorZipCode: String(v.publisherZipCode ?? ''),
      vendorEMail: String(v.publisherContactEmail ?? ''),
      vendorPhone: String(v.publisherContactPhone ?? ''),
      purchaseDateStr: dateStr,
      transactionPaymentMode: String(f.transactionPaymentMode ?? ''),
      purchaseAmount: this.net().toFixed(2),
      purchaseBillingStatus: 'Prepared',
      ...this.paymentSpecifics(f),
    };

    const vendor: PurchaseVendor = {
      vendorName: String(v.publisherName ?? ''),
      vendorAddress: String(v.publisherAddressLine1 ?? ''),
      vendorCity: String(v.publisherCity ?? ''),
      vendorState: String(v.publisherState ?? ''),
      vendorZipCode: String(v.publisherZipCode ?? ''),
      vendorEMail: String(v.publisherContactEmail ?? ''),
      vendorPhone: String(v.publisherContactPhone ?? ''),
      lastPurchaseDateStr: dateStr,
    };

    const lines: PurchaseLine[] = orderedRows.map((r) => {
      const c = r.controls;
      return {
        itemID: String(c['itemID'].value ?? ''),
        purchaseDetailsID: String(c['purchaseDetailsID'].value ?? ''),
        invoiceNumber,
        inventoryItemID: String(c['inventoryItemID'].value ?? ''),
        itemCode: String(c['itemCode'].value ?? ''),
        productCostPrice: String(c['productCostPrice'].value ?? '0'),
        availableQuantity: String(c['availableQuantity'].value ?? '0'),
        purchaseQuantity: String(c['purchaseQuantity'].value ?? '0'),
        purchaseAmount: String(c['purchaseAmount'].value ?? '0.00'),
      };
    });

    // Branch A (new): inventory + GRN arrays are empty; those belong to the GRN flow.
    return {
      savePurchaseHeaderDetails: [header],
      savePurchaseDetails: lines,
      saveVenderDeatils: [vendor],
      saveInventoryDetails: [],
      saveGRN_Details: [],
    };
  }

  private paymentSpecifics(f: ReturnType<typeof this.form.getRawValue>): Partial<PurchaseHeader> {
    if (this.isCard()) {
      return {
        cardHolderName: f.cardHolderName ?? '',
        cardType: f.cardType ?? '',
        cardLastFourDigits: f.cardLastFourDigits ?? '',
        cardExpiry: f.cardExpiry ?? '',
      };
    }
    if (this.isCheque()) {
      return { chequeDDNumber: f.chequeDDNumber ?? '', chequeDate: f.chequeDate ?? '' };
    }
    if (this.isNeft()) {
      return { neftRefNo: f.neftRefNo ?? '', neftDate: f.neftDate ?? '' };
    }
    return {};
  }

  cancel(): void {
    this.router.navigate(['/purchase/orders']);
  }
}
