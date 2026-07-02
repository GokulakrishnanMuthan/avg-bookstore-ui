import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Max-discount ceiling (sales.js lines 830-835): if the item defines a maximum
 * discount (> 0) and the entered discount % exceeds it, reject.
 * The old UI showed "Please Enter the Discount Less than : {maxdisc}" and reset to 0.
 *
 * `maxDiscountFn` returns the current item's maximumDiscount (0 => no ceiling).
 */
export function maxDiscountValidator(maxDiscountFn: () => number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const entered = Number(control.value);
    const max = Number(maxDiscountFn());
    if (Number.isNaN(entered) || !max || max <= 0) {
      return null;
    }
    return entered > max ? { maxDiscount: { max } } : null;
  };
}
