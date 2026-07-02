import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Report date-range rule reused across report screens (salesTransaction.js §5.5).
 * Valid when: both dates present AND (from == to || from < to).
 *  - missing either date  -> { dateRangeRequired: true }   ("Please Fill - From Date or To Date")
 *  - from > to            -> { dateRangeOrder: true }       ("Must be greater than From Date.")
 *
 * Apply to a FormGroup that holds `fromControlName` and `toControlName`.
 */
export function dateRangeValidator(
  fromControlName = 'fromDate',
  toControlName = 'toDate',
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const from = group.get(fromControlName)?.value;
    const to = group.get(toControlName)?.value;

    if (!from || !to) {
      return { dateRangeRequired: true };
    }

    const fromTime = new Date(from).getTime();
    const toTime = new Date(to).getTime();
    if (Number.isNaN(fromTime) || Number.isNaN(toTime)) {
      return { dateRangeRequired: true };
    }

    // from == to OR from < to is valid; only from > to fails.
    return fromTime > toTime ? { dateRangeOrder: true } : null;
  };
}
