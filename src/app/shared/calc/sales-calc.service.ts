import { Injectable } from '@angular/core';

/**
 * Sales money-math, ported verbatim from sales.js (SALES-PURCHASE-RULES.md Part 1).
 * This is the contract: outputs must match the old screen to the paisa. Every method
 * is pure so it can be locked down with unit tests (see sales-calc.service.spec.ts).
 *
 * Rounding helpers mirror the old JS exactly:
 *  - line/subtotal/discount use toFixed(2)  -> 2 decimals
 *  - grand total uses toFixed() with NO argument -> WHOLE RUPEES (Decision #1 pending)
 */
@Injectable({ providedIn: 'root' })
export class SalesCalcService {
  /** 2-decimal round matching JS Number#toFixed(2). */
  round2(value: number): number {
    return Number((value || 0).toFixed(2));
  }

  /**
   * Grand-total rounding as the old UI does it: `.toFixed()` with no arg → 0 decimals
   * (whole rupees). Kept faithful pending Decision #1 (whole rupee vs 2 decimals).
   */
  roundWhole(value: number): number {
    return Number((value || 0).toFixed());
  }

  /** Line amount when discount-% is edited (sales.js line 179). */
  lineTotalFromPct(bookQty: number, bookPrice: number, bookDis: number): number {
    const gross = bookQty * bookPrice;
    return this.round2(gross - (gross * bookDis) / 100);
  }

  /** Line amount when discount-amount is edited (sales.js line 666). */
  lineTotalFromAmount(bookQty: number, bookPrice: number, discountPrice: number): number {
    return this.round2(bookQty * bookPrice - discountPrice);
  }

  /**
   * Line amount when quantity is edited (sales.js lines 618-626): recompute the gross,
   * then re-apply any pre-existing discount percentage.
   */
  lineTotalFromQty(bookQty: number, bookPrice: number, discountPercentage: number): number {
    let total = bookQty * bookPrice;
    if (discountPercentage) {
      total = total - (total * discountPercentage) / 100;
    }
    return this.round2(total);
  }

  /**
   * Discount amount derived from a percentage (sales.js lines 180, 625).
   * Verbatim form: gross - (gross - gross*dis/100), i.e. the discounted-off value.
   */
  pctToAmount(bookQty: number, bookPrice: number, bookDis: number): number {
    const gross = bookQty * bookPrice;
    return this.round2(gross - (gross - (gross * bookDis) / 100));
  }

  /**
   * Discount percentage derived from an amount (sales.js line 667).
   * NaN (e.g. gross === 0) collapses to 0 per line 671.
   */
  amountToPct(bookQty: number, bookPrice: number, discountPrice: number): number {
    const gross = bookQty * bookPrice;
    const pct = (discountPrice / gross) * 100;
    return Number.isFinite(pct) ? this.round2(pct) : 0;
  }

  /** True when a discount amount illegally exceeds the line gross (sales.js line 664). */
  discountExceedsGross(bookQty: number, bookPrice: number, discountPrice: number): boolean {
    return discountPrice > bookQty * bookPrice;
  }

  /**
   * Max-discount ceiling check (sales.js lines 830-835).
   * Returns true when the entered % is NOT allowed (maxdisc > 0 && maxdisc < entered).
   */
  exceedsMaxDiscount(maxDisc: number, enteredDisc: number): boolean {
    return maxDisc > 0 && maxDisc < enteredDisc;
  }

  /** Gross subtotal: Σ (price × qty), 2 decimals (sales.js line 190). */
  subtotal(lines: readonly { price: number; qty: number }[]): number {
    const sum = lines.reduce((acc, l) => acc + l.price * l.qty, 0);
    return this.round2(sum);
  }

  /** Total discount: gross − net, 2 decimals (sales.js line 191). */
  totalDiscount(gross: number, net: number): number {
    return this.round2(gross - net);
  }

  /**
   * Grand total: net + deliveryCharge, rounded to WHOLE RUPEES (sales.js line 196).
   * Delivery charge is always added; a blank charge coerces to 0.
   */
  grandTotal(net: number, deliveryCharge: number): number {
    return this.roundWhole(net + (deliveryCharge || 0));
  }
}
