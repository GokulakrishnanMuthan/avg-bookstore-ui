import { Component, inject, signal } from '@angular/core';
import {
  ReactiveFormsModule,
  FormsModule,
  FormBuilder,
  FormArray,
  FormGroup,
  Validators,
} from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { SalesApi } from '../sales.api';
import { AlertService } from '../../../core/services/alert.service';
import { SalesCalcService } from '../../../shared/calc/sales-calc.service';
import { toDateStr } from '../../../shared/util/date.util';
import { EMAIL_REGEX } from '../../../shared/validators/email.validator';
import {
  StoreData,
  SalesProduct,
  SalesSaveRequest,
  SalesHeader,
  SalesLine,
  SalesCustomer,
  DELIVERY_MODES,
  BILLING_TYPES,
} from '../../../shared/models/sales.model';
import {
  PAYMENT_MODES,
  PAYMENT_CARD,
  PAYMENT_CHEQUE,
  PAYMENT_NEFT,
} from '../../../shared/models/payment.model';

/**
 * Sales POS entry (replaces avgsalespage.jsp + sales.js — the highest-logic screen).
 * Implements the three recalc paths (discount-%, quantity, discount-amount), the
 * max-discount / available-qty / min-max guards, whole-rupee grand total, the full
 * pre-save validation batch, and the exact save payload.
 *
 * Open decisions, resolved with documented defaults:
 *  - #1 grand total rounds to WHOLE RUPEES (kept faithful; SalesCalcService.grandTotal)
 *  - #2 no GST/tax (matches current code — omitted)
 *  - #3 the `bookPrice_SubTotal = cheque number` bug is FIXED here: it carries the
 *       real gross subtotal.
 */
@Component({
  selector: 'app-sales-entry',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    CheckboxModule,
    ButtonModule,
    TableModule,
  ],
  templateUrl: './sales-entry.component.html',
  styleUrl: './sales-entry.component.scss',
})
export class SalesEntryComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(SalesApi);
  private readonly alerts = inject(AlertService);
  private readonly calc = inject(SalesCalcService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly paymentModes = PAYMENT_MODES;
  readonly deliveryModes = DELIVERY_MODES;
  readonly billingTypes = BILLING_TYPES;

  readonly store = signal<StoreData>({
    products: [],
    paymentModes: [],
    deliveryModes: [],
    cardTypes: [],
  });
  readonly linesView = signal<FormGroup[]>([]);
  readonly subtotal = signal(0);
  readonly totalDiscount = signal(0);
  readonly grandTotal = signal(0);
  readonly saving = signal(false);
  readonly isEdit = signal(false);

  /** Product chosen in the "add" select; pushed as a line on change. */
  addProductId = '';

  readonly form = this.fb.group({
    transactionId: [''],
    customerName: ['', Validators.required],
    customerPhone: ['', Validators.required],
    customerAddress: ['', Validators.required],
    customerCity: [''],
    customerState: [''],
    customerCountry: [''],
    customerZipCode: [''],
    customerEMail: [''],
    transactionDate: this.fb.control<Date | null>(null, Validators.required),
    billingType: ['print', Validators.required],
    transactionPaymentMode: ['', Validators.required],
    // payment specifics
    cardHolderName: [''],
    cardType: [''],
    cardLastFourDigits: [''],
    cardExpiry: [''],
    chequeDDNumber: [''],
    chequeDate: [''],
    neftRefNo: [''],
    neftDate: [''],
    transactionDeliveryMode: ['0', Validators.required],
    shipSameAsCustomer: [false],
    shippToName: [''],
    shippToAddress: [''],
    shippToCity: [''],
    shippToState: [''],
    shippToCountry: [''],
    shippToZipCode: [''],
    shippToPhone: [''],
    deliveryCharge: ['0'],
    lines: this.fb.array<FormGroup>([]),
  });

  constructor() {
    this.api.getStoreData().subscribe((data) => this.store.set(data));

    this.form.controls.transactionPaymentMode.valueChanges.subscribe((m) =>
      this.applyPaymentValidators(m ?? ''),
    );

    // Autofill customer when the phone reaches 10 digits (sales.js lines 571-586).
    this.form.controls.customerPhone.valueChanges.subscribe((phone) => {
      if ((phone ?? '').replace(/\D/g, '').length >= 10) {
        this.lookupCustomer(phone!);
      }
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEdit.set(true);
      this.form.controls.transactionId.setValue(id);
      this.loadForEdit(id);
    }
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
  needsShipping(): boolean {
    return (this.form.controls.transactionDeliveryMode.value ?? '0') !== '0';
  }

  // ---- Product add ---------------------------------------------------------

  onAddProduct(itemID: string): void {
    if (!itemID) {
      return;
    }
    const product = this.store().products.find((p) => String(p.itemID) === String(itemID));
    if (!product) {
      this.alerts.failure('This Book is Not Available.');
      this.addProductId = '';
      return;
    }
    const dup = this.lines.controls.some(
      (r) => String(r.controls['itemID'].value) === String(itemID),
    );
    if (dup) {
      this.alerts.failure('This Book is Already Added in the List.');
      this.addProductId = '';
      return;
    }
    this.lines.push(this.buildLine(product));
    this.linesView.set([...this.lines.controls]);
    this.addProductId = '';
  }

  private buildLine(p: SalesProduct): FormGroup {
    return this.fb.group({
      itemID: [p.itemID ?? ''],
      inventoryItemID: [p.inventoryItemID ?? ''],
      itemCode: [p.itemCode ?? ''],
      itemShortDescription: [p.itemShortDescription ?? ''],
      transactionRate: [p.itemSellPrice ?? '0'],
      actQty: [p.itemAvailableQuantity ?? '0'],
      minOrderQty: [p.minOrderQty ?? '0'],
      maxOrderQty: [p.maxOrderQty ?? '0'],
      maximumDiscount: [p.maximumDiscount ?? '0'],
      transactionQuantity: [''],
      transactionDiscountPercentage: ['0'],
      transactionDiscountAmount: ['0'],
      transcationValue: ['0.00'], // sic
      transactionAmount: ['0.00'],
    });
  }

  removeLine(index: number): void {
    this.lines.removeAt(index);
    this.linesView.set([...this.lines.controls]);
    this.recomputeTotals();
  }

  // ---- Recalc paths --------------------------------------------------------

  /** Quantity edited (sales.js lines 618-626). */
  onQtyChange(row: FormGroup): void {
    const c = row.controls;
    const qty = Number(c['transactionQuantity'].value) || 0;
    const avail = Number(c['actQty'].value) || 0;
    const min = Number(c['minOrderQty'].value) || 0;
    const max = Number(c['maxOrderQty'].value) || 0;

    if (qty > avail) {
      this.alerts.failure(`Available Quantity : ${avail}`);
    }
    if (min && qty > 0 && qty < min) {
      this.alerts.failure(`Minimum Order Quantity : ${min}`);
    }
    if (max && qty > max) {
      this.alerts.failure(`Maximum Order Quantity : ${max}`);
    }

    const price = Number(c['transactionRate'].value) || 0;
    const pct = Number(c['transactionDiscountPercentage'].value) || 0;
    c['transactionAmount'].setValue(this.calc.lineTotalFromQty(qty, price, pct).toFixed(2));
    c['transcationValue'].setValue((qty * price).toFixed(2));
    c['transactionDiscountAmount'].setValue(this.calc.pctToAmount(qty, price, pct).toFixed(2));
    this.recomputeTotals();
  }

  /** Discount-% edited (sales.js lines 179-180, 830-835). */
  onDiscPctChange(row: FormGroup): void {
    const c = row.controls;
    const qty = Number(c['transactionQuantity'].value) || 0;
    if (qty <= 0) {
      this.alerts.failure('Please Enter Quantity');
      c['transactionDiscountPercentage'].setValue('0');
      c['transactionDiscountAmount'].setValue('0');
      return;
    }
    const price = Number(c['transactionRate'].value) || 0;
    const maxDisc = Number(c['maximumDiscount'].value) || 0;
    const entered = Number(c['transactionDiscountPercentage'].value) || 0;

    if (this.calc.exceedsMaxDiscount(maxDisc, entered)) {
      this.alerts.failure(`Please Enter the Discount Less than : ${maxDisc}`);
      c['transactionDiscountPercentage'].setValue('0.00');
      c['transactionDiscountAmount'].setValue('0');
      c['transactionAmount'].setValue((qty * price).toFixed(2));
      c['transcationValue'].setValue((qty * price).toFixed(2));
      this.recomputeTotals();
      return;
    }

    c['transactionAmount'].setValue(this.calc.lineTotalFromPct(qty, price, entered).toFixed(2));
    c['transactionDiscountAmount'].setValue(this.calc.pctToAmount(qty, price, entered).toFixed(2));
    c['transcationValue'].setValue((qty * price).toFixed(2));
    this.recomputeTotals();
  }

  /** Discount-amount edited (sales.js lines 664-671). */
  onDiscAmtChange(row: FormGroup): void {
    const c = row.controls;
    const qty = Number(c['transactionQuantity'].value) || 0;
    if (qty <= 0) {
      this.alerts.failure('Please Enter Quantity');
      c['transactionDiscountAmount'].setValue('0');
      return;
    }
    const price = Number(c['transactionRate'].value) || 0;
    const discAmt = Number(c['transactionDiscountAmount'].value) || 0;

    if (this.calc.discountExceedsGross(qty, price, discAmt)) {
      this.alerts.failure('Discount Amount is higher than the Total Amount');
      c['transactionDiscountAmount'].setValue('0');
      c['transactionDiscountPercentage'].setValue('0');
      c['transactionAmount'].setValue((qty * price).toFixed(2));
      c['transcationValue'].setValue((qty * price).toFixed(2));
      this.recomputeTotals();
      return;
    }

    c['transactionDiscountPercentage'].setValue(this.calc.amountToPct(qty, price, discAmt).toFixed(2));
    c['transactionAmount'].setValue(this.calc.lineTotalFromAmount(qty, price, discAmt).toFixed(2));
    c['transcationValue'].setValue((qty * price).toFixed(2));
    this.recomputeTotals();
  }

  private recomputeTotals(): void {
    const rows = this.lines.controls;
    const gross = this.calc.subtotal(
      rows.map((r) => ({
        price: Number(r.controls['transactionRate'].value) || 0,
        qty: Number(r.controls['transactionQuantity'].value) || 0,
      })),
    );
    const net = rows.reduce((acc, r) => acc + (Number(r.controls['transactionAmount'].value) || 0), 0);
    const delivery = Number(this.form.controls.deliveryCharge.value) || 0;

    this.subtotal.set(gross);
    this.totalDiscount.set(this.calc.totalDiscount(gross, this.calc.round2(net)));
    this.grandTotal.set(this.calc.grandTotal(this.calc.round2(net), delivery));
  }

  onDeliveryChargeChange(): void {
    this.recomputeTotals();
  }

  copyShipFromCustomer(): void {
    if (!this.form.controls.shipSameAsCustomer.value) {
      return;
    }
    const f = this.form.getRawValue();
    this.form.patchValue({
      shippToName: f.customerName,
      shippToAddress: f.customerAddress,
      shippToCity: f.customerCity,
      shippToState: f.customerState,
      shippToCountry: f.customerCountry,
      shippToZipCode: f.customerZipCode,
      shippToPhone: f.customerPhone,
    });
  }

  // ---- Save ----------------------------------------------------------------

  save(): void {
    const errors = this.collectValidationErrors();
    if (errors.length) {
      this.alerts.failure(`Please Enter the Values for : ${errors.join(', ')}`);
      return;
    }
    const ordered = this.lines.controls.filter(
      (r) => Number(r.controls['transactionQuantity'].value) > 0,
    );
    if (ordered.length === 0) {
      this.alerts.failure('Please Add Book Details');
      return;
    }
    if (this.lines.controls.some((r) => !(Number(r.controls['transactionQuantity'].value) > 0))) {
      this.alerts.failure('Please Enter Order Quantity for All Fields');
      return;
    }

    const payload = this.buildPayload(ordered);
    this.saving.set(true);
    this.api.saveSale(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res.valid !== false) {
          this.alerts.success(res.responseMsg || 'Sale saved.', { navigateBack: true });
        }
      },
      error: () => this.saving.set(false),
    });
  }

  /** Batch the missing/invalid fields into the old-style alert list. */
  private collectValidationErrors(): string[] {
    const f = this.form.getRawValue();
    const missing: string[] = [];
    if (!f.customerName?.trim()) missing.push('Name');
    if (!f.customerPhone?.trim()) missing.push('Phone');
    if (!f.customerAddress?.trim()) missing.push('Address');
    if (!f.transactionDate) missing.push('Date');
    if (!f.transactionPaymentMode) missing.push('Payment Mode');
    if (f.transactionDeliveryMode == null || f.transactionDeliveryMode === '')
      missing.push('Delivery Mode');

    // Email: required when billing type is email; format-checked when present.
    if (f.billingType === 'email' && !f.customerEMail?.trim()) {
      missing.push('Customer Mail Id');
    } else if (f.customerEMail?.trim() && !EMAIL_REGEX.test(f.customerEMail.trim())) {
      missing.push('Valid Email');
    }

    if (this.isCard()) {
      if (!f.cardHolderName?.trim()) missing.push('Card Holder Name');
      if (!f.cardType?.trim()) missing.push('Card Type');
      if (!f.cardLastFourDigits?.trim()) missing.push('Card Last 4 Digits');
      if (!f.cardExpiry?.trim()) missing.push('Card Expiry');
    } else if (this.isCheque()) {
      if (!f.chequeDDNumber?.trim()) missing.push('Cheque/DD Number');
      if (!f.chequeDate?.trim()) missing.push('Cheque Date');
    } else if (this.isNeft()) {
      if (!f.neftRefNo?.trim()) missing.push('NEFT Ref No.');
      if (!f.neftDate?.trim()) missing.push('NEFT Date');
    }

    if (this.needsShipping()) {
      if (!f.shippToName?.trim()) missing.push('Ship-To Name');
      if (!f.shippToAddress?.trim()) missing.push('Ship-To Address');
      if (!f.shippToCity?.trim()) missing.push('Ship-To City');
      if (!f.shippToState?.trim()) missing.push('Ship-To State');
      if (!f.shippToCountry?.trim()) missing.push('Ship-To Country');
      if (!f.shippToZipCode?.trim()) missing.push('Ship-To PinCode');
      if (!f.shippToPhone?.trim()) missing.push('Ship-To Phone');
    }
    return missing;
  }

  private buildPayload(orderedRows: FormGroup[]): SalesSaveRequest {
    const f = this.form.getRawValue();
    const dateStr = toDateStr(f.transactionDate);
    const nonCash = this.isCheque() || this.isNeft();

    const header: SalesHeader = {
      transactionId: f.transactionId ?? '',
      customerName: f.customerName ?? '',
      invoiceNumber: '',
      customerAddress: f.customerAddress ?? '',
      customerCity: f.customerCity ?? '',
      customerState: f.customerState ?? '',
      customerCountry: f.customerCountry ?? '',
      customerZipCode: f.customerZipCode ?? '',
      customerEMail: f.customerEMail ?? '',
      customerPhone: f.customerPhone ?? '',
      transactionDateStr: dateStr,
      orderNumber: '',
      shippToName: f.shippToName ?? '',
      shippToAddress: f.shippToAddress ?? '',
      shippToCity: f.shippToCity ?? '',
      shippToState: f.shippToState ?? '',
      shippToCountry: f.shippToCountry ?? '',
      shippToZipCode: f.shippToZipCode ?? '',
      shippToPhone: f.shippToPhone ?? '',
      transactionPaymentMode: f.transactionPaymentMode ?? '',
      transactionDeliveryMode: f.transactionDeliveryMode ?? '0',
      transactionGrossValue: this.subtotal().toFixed(2),
      transactionTotalDiscount: this.totalDiscount().toFixed(2),
      transactionDeliveryCharges: (Number(f.deliveryCharge) || 0).toFixed(2),
      transactionNetAmount: this.grandTotal().toFixed(2),
      salesInvoiceBillingStatus: 'Draft',
      // FIX for bug #3: carry the real gross subtotal, NOT the cheque number.
      bookPrice_SubTotal: this.subtotal().toFixed(2),
      ...this.paymentSpecifics(f),
      ...(nonCash
        ? { receiptNumber: this.referenceNumber(f, dateStr), receiptDateStr: dateStr }
        : {}),
    };

    const lines: SalesLine[] = orderedRows.map((r) => {
      const c = r.controls;
      const qty = Number(c['transactionQuantity'].value) || 0;
      const actQty = Number(c['actQty'].value) || 0;
      return {
        itemID: String(c['itemID'].value ?? ''),
        inventoryItemID: String(c['inventoryItemID'].value ?? ''),
        itemCode: String(c['itemCode'].value ?? ''),
        transactionRate: String(c['transactionRate'].value ?? '0'),
        availableQty: String(actQty - qty), // = actQty − qty
        transactionQuantity: String(qty),
        transactionDiscountPercentage: String(c['transactionDiscountPercentage'].value ?? '0'),
        transactionDiscountAmount: String(c['transactionDiscountAmount'].value ?? '0'),
        transcationValue: String(c['transcationValue'].value ?? '0.00'), // sic
        transactionAmount: String(c['transactionAmount'].value ?? '0.00'),
      };
    });

    const customer: SalesCustomer = {
      customerName: f.customerName ?? '',
      customerAddress: f.customerAddress ?? '',
      customerCity: f.customerCity ?? '',
      customerState: f.customerState ?? '',
      customerCountry: f.customerCountry ?? '',
      customerZipCode: f.customerZipCode ?? '',
      customerEMail: f.customerEMail ?? '',
      customerPhone: f.customerPhone ?? '',
      lastTransactionDateStr: dateStr,
    };

    return {
      saveSalesTransactionHeaderData: [header],
      saveSalesTransactionDetailsData: lines,
      saveCustomerDeatils: [customer],
    };
  }

  /** Reference number: number/bank/dd-mm-yyyy for cheque/NEFT; "" for card (§1.6). */
  private referenceNumber(f: ReturnType<typeof this.form.getRawValue>, dateStr: string): string {
    if (this.isCheque()) {
      return `${f.chequeDDNumber ?? ''}//${dateStr}`;
    }
    if (this.isNeft()) {
      return `${f.neftRefNo ?? ''}//${dateStr}`;
    }
    return '';
  }

  private paymentSpecifics(f: ReturnType<typeof this.form.getRawValue>): Partial<SalesHeader> {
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

  // ---- Customer / edit loading --------------------------------------------

  private lookupCustomer(phone: string): void {
    this.api.getCustomerByPhone(phone).subscribe((res) => {
      if (res?.valid === false) {
        return;
      }
      const cust = (res['customerDetails'] as Record<string, unknown>) || res;
      this.form.patchValue({
        customerName: str(cust['customerName']) || this.form.controls.customerName.value,
        customerAddress: str(cust['customerAddress']),
        customerCity: str(cust['customerCity']),
        customerState: str(cust['customerState']),
        customerCountry: str(cust['customerCountry']),
        customerZipCode: str(cust['customerZipCode']),
        customerEMail: str(cust['customerEMail']),
      });
    });
  }

  private loadForEdit(transactionId: string): void {
    this.api.getSaleForEdit(transactionId).subscribe((res) => {
      if (res?.valid === false) {
        return;
      }
      const status = str(res['salesInvoiceBillingStatus']);
      if (status && status !== 'Draft') {
        this.alerts.info('Only Draft invoices can be edited.');
      }
      const header = (res['salesHeader'] as Record<string, unknown>) || res;
      this.form.patchValue({
        customerName: str(header['customerName']),
        customerPhone: str(header['customerPhone']),
        customerAddress: str(header['customerAddress']),
        customerCity: str(header['customerCity']),
        customerState: str(header['customerState']),
        customerCountry: str(header['customerCountry']),
        customerZipCode: str(header['customerZipCode']),
        customerEMail: str(header['customerEMail']),
        transactionPaymentMode: str(header['transactionPaymentMode']),
        transactionDeliveryMode: str(header['transactionDeliveryMode']) || '0',
        deliveryCharge: str(header['transactionDeliveryCharges']) || '0',
      });
      // Rebuild lines from the returned detail rows (best-effort; keys vary).
      const rows = firstArray(res);
      rows.forEach((row) => {
        const line = this.buildLine({
          itemID: str(row['itemID']),
          inventoryItemID: str(row['inventoryItemID']),
          itemCode: str(row['itemCode']),
          itemShortDescription: str(row['itemShortDescription']),
          itemSellPrice: str(row['transactionRate']),
          itemAvailableQuantity: str(row['actQty'] ?? row['availableQty']),
          maximumDiscount: str(row['maximumDiscount']),
        });
        line.patchValue({
          transactionQuantity: str(row['transactionQuantity']),
          transactionDiscountPercentage: str(row['transactionDiscountPercentage']) || '0',
          transactionDiscountAmount: str(row['transactionDiscountAmount']) || '0',
          transactionAmount: str(row['transactionAmount']) || '0.00',
          transcationValue: str(row['transcationValue']) || '0.00',
        });
        this.lines.push(line);
      });
      this.linesView.set([...this.lines.controls]);
      this.recomputeTotals();
    });
  }

  cancel(): void {
    this.router.navigate(['/sales/invoices']);
  }
}

function str(value: unknown): string {
  return value == null ? '' : String(value);
}

/** First array-valued property of an object (used to find detail rows). */
function firstArray(obj: Record<string, unknown>): Record<string, unknown>[] {
  for (const v of Object.values(obj)) {
    if (Array.isArray(v)) {
      return v as Record<string, unknown>[];
    }
  }
  return [];
}
