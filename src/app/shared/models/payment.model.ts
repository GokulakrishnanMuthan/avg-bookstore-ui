/**
 * Payment modes shared by sales and purchase. The metaids for Card/Cheque/NEFT are
 * documented (sales.js §1.4 lines 282-305, mirrored in purchase.js §2.4): Card = 2,
 * Cheque/DD = 3, NEFT = 4. Cash = 1 is assumed (no card/cheque/NEFT sub-fields).
 *
 * NOTE: the payment-specific header keys (card/cheque/NEFT fields) are not spelled
 * out verbatim in the rules doc; the names below follow the sales-header pattern and
 * should be confirmed against the backend DTO before go-live (part of the strangler
 * side-by-side check).
 */
export type PaymentModeId = '1' | '2' | '3' | '4';

export interface PaymentModeOption {
  metaId: PaymentModeId;
  label: string;
}

export const PAYMENT_MODES: PaymentModeOption[] = [
  { metaId: '1', label: 'Cash' },
  { metaId: '2', label: 'Card' },
  { metaId: '3', label: 'Cheque / DD' },
  { metaId: '4', label: 'NEFT' },
];

export const PAYMENT_CARD: PaymentModeId = '2';
export const PAYMENT_CHEQUE: PaymentModeId = '3';
export const PAYMENT_NEFT: PaymentModeId = '4';
