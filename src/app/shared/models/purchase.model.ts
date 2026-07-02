/**
 * Purchase VOs. Keys mirror purchase.js save payload verbatim (SALES-PURCHASE-RULES.md §2.5).
 * Misspelled backend keys are intentional: saveVenderDeatils, saveGRN_Details, puchaseId.
 */

/**
 * Product row from getPurchaseProductList (idType="publisherProductDetails").
 * Used to seed purchase line items for the selected vendor.
 */
export interface PurchaseProduct {
  itemID?: string;
  inventoryItemID?: string;
  itemCode?: string;
  itemShortDescription?: string;
  /** Decision #4: for a PO we bill at cost price. */
  productCostPrice?: string;
  itemSellPrice?: string;
  itemAvailableQuantity?: string;
  maximumDiscount?: string;
  purchaseDetailsID?: string;
  [key: string]: unknown;
}

/** Register/report grid row (getPurchaseReportDetails). */
export interface PurchaseRegisterRow {
  purchaseID?: string;
  invoiceNumber?: string;
  vendorName?: string;
  purchaseDateStr?: string;
  purchaseAmount?: string;
  purchaseBillingStatus?: string;
  [key: string]: unknown;
}

/** Approval queue row (getPurchaseApprovedDetails). */
export interface PurchaseApprovalRow {
  purchaseID?: string;
  invoiceNumber?: string;
  vendorName?: string;
  purchaseDateStr?: string;
  purchaseAmount?: string;
  /** Prepared | Approved | Not Approved */
  status?: string;
  [key: string]: unknown;
}

/**
 * Full purchase as returned by getPurchaseDetails / getPurchaseProductDetails,
 * used to reload an order for GRN or approval-view. Header fields sit at the top
 * level; line rows come back in a list under a name we resolve defensively.
 */
export interface PurchaseDetail {
  purchaseID?: string;
  invoiceNumber?: string;
  vendorName?: string;
  publisherID?: string;
  vendorAddress?: string;
  vendorCity?: string;
  vendorState?: string;
  vendorZipCode?: string;
  vendorEMail?: string;
  vendorPhone?: string;
  purchaseDateStr?: string;
  transactionPaymentMode?: string;
  purchaseAmount?: string;
  purchaseBillingStatus?: string;
  status?: string;
  reason?: string;
  lines?: PurchaseDetailLine[];
  [key: string]: unknown;
}

/** A line within a reloaded PurchaseDetail. */
export interface PurchaseDetailLine {
  itemID?: string;
  purchaseDetailsID?: string;
  inventoryItemID?: string;
  itemCode?: string;
  itemShortDescription?: string;
  productCostPrice?: string;
  availableQuantity?: string;
  purchaseQuantity?: string;
  purchaseAmount?: string;
  receivingQuantity?: string;
  [key: string]: unknown;
}

/**
 * POST /app/purchase/savePurchaseDetails body (purchase.js line 424).
 * Note the misspelled wrapper key `saveVenderDeatils`.
 */
export interface PurchaseSaveRequest {
  savePurchaseHeaderDetails: PurchaseHeader[];
  savePurchaseDetails: PurchaseLine[];
  saveVenderDeatils: PurchaseVendor[];
  saveInventoryDetails: PurchaseInventoryLine[];
  saveGRN_Details: GrnLine[];
}

/** Header (`productItms`, new-order branch). */
export interface PurchaseHeader {
  purchaseID: string;
  vendorName: string;
  publisherID: string;
  invoiceNumber: string;
  vendorAddress: string;
  vendorCity: string;
  vendorState: string;
  vendorZipCode: string;
  vendorEMail: string;
  vendorPhone: string;
  purchaseDateStr: string;
  transactionPaymentMode: string;
  purchaseAmount: string;
  purchaseBillingStatus: string;
  // Payment-specific fields (present only for the matching mode). Key names follow
  // the sales-header pattern; confirm against the backend DTO before go-live.
  cardHolderName?: string;
  cardType?: string;
  cardLastFourDigits?: string;
  cardExpiry?: string;
  chequeDDNumber?: string;
  chequeDate?: string;
  neftRefNo?: string;
  neftDate?: string;
  [key: string]: unknown;
}

/** Vendor (`vender`). */
export interface PurchaseVendor {
  vendorName: string;
  vendorAddress: string;
  vendorCity: string;
  vendorState: string;
  vendorZipCode: string;
  vendorEMail: string;
  vendorPhone: string;
  lastPurchaseDateStr: string;
  [key: string]: unknown;
}

/** Line row (`purchaseItms`, new-order branch). */
export interface PurchaseLine {
  itemID: string;
  purchaseDetailsID: string;
  invoiceNumber: string;
  inventoryItemID: string;
  itemCode: string;
  productCostPrice: string;
  availableQuantity: string;
  purchaseQuantity: string;
  purchaseAmount: string;
  receivingQuantity?: string;
  [key: string]: unknown;
}

/** Modify/GRN branch inventory row (`inventoryItms`). Note misspelled `puchaseId`. */
export interface PurchaseInventoryLine {
  puchaseId: string;
  itemID: string;
  orderQty: string;
  receivingQty: string;
  itemAvailableQuantity: string;
  [key: string]: unknown;
}

/** GRN record (`grnItms`), assembled only for rows with change-recvqty === "true". */
export interface GrnLine {
  purchaseId: string;
  receivedQty: string;
  grnDateString: string;
  itemId: string;
  invoiceNumber: string;
  [key: string]: unknown;
}
