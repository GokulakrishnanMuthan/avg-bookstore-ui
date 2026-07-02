/**
 * Sales VOs. Keys mirror sales.js save payload verbatim (SALES-PURCHASE-RULES.md §1.5).
 * Do NOT rename keys — the Java DTOs bind to these exact names, misspellings included.
 */

/** A sellable product from the POS catalog (getStoreCompanyDetails). */
export interface SalesProduct {
  itemID?: string;
  inventoryItemID?: string;
  itemCode?: string;
  itemShortDescription?: string;
  itemSellPrice?: string;
  itemAvailableQuantity?: string;
  maximumDiscount?: string;
  minOrderQty?: string;
  maxOrderQty?: string;
  [key: string]: unknown;
}

/** A `{metaId,label}` metadata option (payment/delivery/card-type lists). */
export interface SalesMetaOption {
  metaId: string;
  label: string;
  [key: string]: unknown;
}

/**
 * Everything getStoreCompanyDetails feeds the POS: the catalog plus the metadata
 * lists. Arrays are resolved defensively from the envelope by the API service.
 */
export interface StoreData {
  products: SalesProduct[];
  paymentModes: SalesMetaOption[];
  deliveryModes: SalesMetaOption[];
  cardTypes: SalesMetaOption[];
}

/** Invoice list row (getSalesDetails). Edit enabled only when status === "Draft". */
export interface SalesInvoiceRow {
  transactionId?: string;
  invoiceNumber?: string;
  customerName?: string;
  transactionDateStr?: string;
  transactionNetAmount?: string;
  salesInvoiceBillingStatus?: string;
  [key: string]: unknown;
}

/** Register/report grid row (getSalesregisterReportDetails). */
export interface SalesRegisterRow {
  invoiceNumber?: string;
  customerName?: string;
  transactionDateStr?: string;
  transactionNetAmount?: string;
  salesInvoiceBillingStatus?: string;
  [key: string]: unknown;
}

/**
 * Default delivery modes. metaId "0" = no shipping (store pickup); any non-zero
 * metaId requires the ship-to fields (§1.4 lines 310-328). Replace with the live
 * list from getStoreCompanyDetails when its shape is confirmed.
 */
export const DELIVERY_MODES: SalesMetaOption[] = [
  { metaId: '0', label: 'Store Pickup' },
  { metaId: '1', label: 'Home Delivery' },
];

/** Billing types. "email" makes the customer email required (§1.4 line 239). */
export const BILLING_TYPES: SalesMetaOption[] = [
  { metaId: 'print', label: 'Print' },
  { metaId: 'email', label: 'Email' },
];

/** POST /app/salesTransaction/saveSalesTrasantionDetails body (sales.js line 448). */
export interface SalesSaveRequest {
  saveSalesTransactionHeaderData: SalesHeader[];
  saveSalesTransactionDetailsData: SalesLine[];
  saveCustomerDeatils: SalesCustomer[];
}

/** Header (`customerItms`, sales.js lines 343-445). */
export interface SalesHeader {
  transactionId: string;
  customerName: string;
  invoiceNumber: string;
  customerAddress: string;
  customerCity: string;
  customerState: string;
  customerCountry: string;
  customerZipCode: string;
  customerEMail: string;
  customerPhone: string;
  transactionDateStr: string;
  orderNumber: string;
  shippToName: string;
  shippToAddress: string;
  shippToCity: string;
  shippToState: string;
  shippToCountry: string;
  shippToZipCode: string;
  shippToPhone: string;
  transactionPaymentMode: string;
  transactionDeliveryMode: string;
  transactionGrossValue: string;
  transactionTotalDiscount: string;
  transactionDeliveryCharges: string;
  transactionNetAmount: string;
  salesInvoiceBillingStatus: string;
  receiptNumber?: string;
  receiptDateStr?: string;
  /**
   * BUG (sales.js line 439): the old UI assigns the cheque number here.
   * Decision #3 pending — payload builder should set the real subtotal.
   */
  bookPrice_SubTotal?: string;
  [key: string]: unknown;
}

/** Line row (`transactionItms`, sales.js lines 412-422). */
export interface SalesLine {
  itemID: string;
  inventoryItemID: string;
  itemCode: string;
  transactionRate: string;
  /** = actQty - qty */
  availableQty: string;
  transactionQuantity: string;
  transactionDiscountPercentage: string;
  transactionDiscountAmount: string;
  /** sic — misspelled key kept intentionally; = price x qty. */
  transcationValue: string;
  transactionAmount: string;
  [key: string]: unknown;
}

/** Customer (`customer`, sales.js lines 363-371). */
export interface SalesCustomer {
  customerName: string;
  customerAddress: string;
  customerCity: string;
  customerState: string;
  customerCountry: string;
  customerZipCode: string;
  customerEMail: string;
  customerPhone: string;
  lastTransactionDateStr: string;
  [key: string]: unknown;
}
