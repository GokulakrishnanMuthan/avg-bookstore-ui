import { Injectable } from '@angular/core';

/**
 * Purchase money-math, ported from purchase.js (SALES-PURCHASE-RULES.md Part 2).
 * The purchase screen is deliberately simple: NO discount, NO tax, NO delivery,
 * NO round-off. The order total is just the sum of line amounts (2 decimals).
 */
@Injectable({ providedIn: 'root' })
export class PurchaseCalcService {
  round2(value: number): number {
    return Number((value || 0).toFixed(2));
  }

  /** Line amount on order-qty change: costPrice × orderQty, 2 decimals (purchase.js line 234). */
  lineTotal(costPrice: number, orderQty: number): number {
    return this.round2(costPrice * orderQty);
  }

  /** Net amount: Σ line values, 2 decimals (purchase.js line 240). Saved as purchaseAmount. */
  netAmount(lines: readonly { amount: number }[]): number {
    const sum = lines.reduce((acc, l) => acc + (l.amount || 0), 0);
    return this.round2(sum);
  }
}
