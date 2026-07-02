import { TestBed } from '@angular/core/testing';
import { PurchaseCalcService } from './purchase-calc.service';

/** Parity tests for the (simple) purchase money-math (SALES-PURCHASE-RULES.md Part 2). */
describe('PurchaseCalcService', () => {
  let calc: PurchaseCalcService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [PurchaseCalcService] });
    calc = TestBed.inject(PurchaseCalcService);
  });

  describe('lineTotal', () => {
    it('is costPrice × orderQty at 2 decimals', () => {
      expect(calc.lineTotal(33.33, 3)).toBe(99.99);
    });

    it('handles zero qty', () => {
      expect(calc.lineTotal(50, 0)).toBe(0);
    });
  });

  describe('netAmount', () => {
    it('sums line amounts at 2 decimals', () => {
      expect(calc.netAmount([{ amount: 99.99 }, { amount: 100.01 }, { amount: 50 }])).toBe(250);
    });

    it('is 0 for no lines', () => {
      expect(calc.netAmount([])).toBe(0);
    });
  });
});
