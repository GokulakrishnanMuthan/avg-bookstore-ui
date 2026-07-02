import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Email regex ported from sales.js line 265 / inventory.js. Only validates when a
 * value is present — "required" is a separate concern, so empty passes here.
 */
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function emailFormatValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = (control.value ?? '').toString().trim();
    if (!value) {
      return null;
    }
    return EMAIL_REGEX.test(value) ? null : { emailFormat: true };
  };
}
