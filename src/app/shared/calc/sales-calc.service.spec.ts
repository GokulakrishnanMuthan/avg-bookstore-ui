import { TestBed } from '@angular/core/testing';
import { SalesCalcService } from './sales-calc.service';

/**
 * Money-math parity tests. Each expected value is what the old sales.js produces
 * for the same inputs — this is the go-live contract (SALES-PURCHASE-RULES.md §9.1).
 */
describe('SalesCalcService', () => {
  let calc: SalesCalcService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [SalesCalcService] });
    calc = TestBed.inject(SalesCalcService);
  });

  describe('lineTotalFromPct', () => {
    it('applies a 10% discount to a 2 × 100 line', () => {
      // gross 200 − 20 = 180
      expect(calc.lineTotalFromPct(2, 100, 10)).toBe(180);
    });

    it('is the gross when discount is 0', () => {
      expect(calc.lineTotalFromPct(3, 49.5, 0)).toBe(148.5);
    });

    it('rounds to 2 decimals', () => {
      // gross 3×33.33=99.99, −5% => 94.9905 -> 94.99
      expect(calc.lineTotalFromPct(3, 33.33, 5)).toBe(94.99);
    });
  });

  describe('lineTotalFromAmount', () => {
    it('subtracts a flat discount amount from the gross', () => {
      expect(calc.lineTotalFromAmount(2, 100, 25)).toBe(175);
    });
  });

  describe('lineTotalFromQty', () => {
    it('re-applies the existing discount % to the new gross', () => {
      // gross 4×100=400, −10% => 360
      expect(calc.lineTotalFromQty(4, 100, 10)).toBe(360);
    });

    it('returns the plain gross when no prior discount', () => {
      expect(calc.lineTotalFromQty(4, 100, 0)).toBe(400);
    });
  });

  describe('pctToAmount', () => {
    it('gives the discounted-off value', () => {
      // 10% of 200 = 20
      expect(calc.pctToAmount(2, 100, 10)).toBe(20);
    });
  });

  describe('amountToPct', () => {
    it('derives the percentage from an amount', () => {
      // 20 / 200 * 100 = 10
      expect(calc.amountToPct(2, 100, 20)).toBe(10);
    });

    it('collapses NaN (zero gross) to 0', () => {
      expect(calc.amountToPct(0, 0, 20)).toBe(0);
    });
  });

  describe('discountExceedsGross', () => {
    it('flags an amount greater than the line gross', () => {
      expect(calc.discountExceedsGross(2, 100, 250)).toBe(true);
      expect(calc.discountExceedsGross(2, 100, 200)).toBe(false);
    });
  });

  describe('exceedsMaxDiscount', () => {
    it('rejects when entered exceeds a positive ceiling', () => {
      expect(calc.exceedsMaxDiscount(15, 20)).toBe(true);
    });
    it('allows when at or below the ceiling', () => {
      expect(calc.exceedsMaxDiscount(15, 15)).toBe(false);
    });
    it('ignores a zero/absent ceiling', () => {
      expect(calc.exceedsMaxDiscount(0, 99)).toBe(false);
    });
  });

  describe('totals', () => {
    const lines = [
      { price: 100, qty: 2 }, // 200
      { price: 49.5, qty: 3 }, // 148.5
    ];

    it('subtotal sums price × qty at 2 decimals', () => {
      expect(calc.subtotal(lines)).toBe(348.5);
    });

    it('totalDiscount is gross − net', () => {
      expect(calc.totalDiscount(348.5, 320)).toBe(28.5);
    });

    it('grandTotal adds delivery and rounds to whole rupees', () => {
      // 320.4 + 10 = 330.4 -> 330 (toFixed() no arg)
      expect(calc.grandTotal(320.4, 10)).toBe(330);
    });

    it('grandTotal treats blank delivery as 0', () => {
      expect(calc.grandTotal(348.5, 0)).toBe(349); // 348.5 -> "349"
    });
  });

  describe('recalc-path consistency (POS)', () => {
    it('qty path re-applies the discount % to match the pct path', () => {
      // Same 2 × 100 line at 10%: editing qty vs editing % must agree.
      expect(calc.lineTotalFromQty(2, 100, 10)).toBe(calc.lineTotalFromPct(2, 100, 10));
    });

    it('amount path round-trips through amountToPct back to the same line total', () => {
      const qty = 2;
      const price = 100;
      const discAmt = 20; // 10%
      const pct = calc.amountToPct(qty, price, discAmt); // -> 10
      expect(pct).toBe(10);
      // lineTotalFromAmount(20) == lineTotalFromPct(10)
      expect(calc.lineTotalFromAmount(qty, price, discAmt)).toBe(
        calc.lineTotalFromPct(qty, price, pct),
      );
    });

    it('pctToAmount and amountToPct are inverses on a clean line', () => {
      const amt = calc.pctToAmount(2, 100, 10); // 20
      expect(calc.amountToPct(2, 100, amt)).toBe(10);
    });
  });
});
