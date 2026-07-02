/**
 * Inventory + masters (publisher/vendor) VOs.
 * Keys mirror inventory.js save payloads verbatim (SALES-PURCHASE-RULES.md §5.3).
 */

/**
 * Read-side inventory row as returned by getInventoryDetails. The backend echoes
 * the same field names it accepts on save, so this is a loosened view of
 * InventoryItem (all optional; extra fields tolerated via the index signature).
 */
export type InventoryDetailRow = Partial<InventoryItem> & { [key: string]: unknown };

/** Publisher/vendor option for the item form dropdown (getPublisherDetails). */
export interface PublisherOption {
  publisherID?: string;
  publisherName?: string;
  publisherCode?: string;
  [key: string]: unknown;
}

/** Read-side publisher/vendor row (getPublisherDetails) — loosened PublisherVendor. */
export type PublisherVendorRow = Partial<PublisherVendor> & { [key: string]: unknown };

/** Read-side closing-stock row (getInventoryclosingStockData). */
export type ClosingStockReadRow = Partial<ClosingStockRow> & {
  itemShortDescription?: string;
  [key: string]: unknown;
};

/** Save item -> { "saveInventoryDetails": [InventoryItem] } (inventory.js line 82). */
export interface InventoryItem {
  itemCode: string;
  /** NOTE: sourced from the ISBN field's attr-itemcode in the old UI (line 61). */
  itemID: string;
  itemISBNCode: string;
  itemShortDescription: string;
  itemDescription: string;
  itemUOMCode: string;
  itemType: string;
  itemPublishedBy: string;
  language: string;
  author: string;
  itemCategory: string;
  maximumDiscount: string;
  minOrderQty: string;
  maxOrderQty: string;
  itemCostPrice: string;
  itemSellPrice: string;
  itemAvailableQuantity: string;
  itemStorageLocation: string;
  itemReorderLevel: string;
  isdeleted: string;
  [key: string]: unknown;
}

/** Save vendor/publisher -> { "saveVendorDetails": [PublisherVendor] } (inventory.js line 154). */
export interface PublisherVendor {
  publisherID: string;
  publisherCode: string;
  publisherName: string;
  publisherAddressLine1: string;
  publisherAddressLine2: string;
  publisherAddressLine3: string;
  publisherCity: string;
  publisherState: string;
  publisherZipCode: string;
  publisherContactPhone: string;
  publisherContactEmail: string;
  contactPerson: string;
  isDeleted: string;
  ifscCode: string;
  accountNumber: string;
  bankName: string;
  beneficiaryName: string;
  chequesPayableTo: string;
  [key: string]: unknown;
}

/**
 * Closing-stock save row -> { "inventoryClosingStockSaveData": [ClosingStockRow] }
 * (inventoryclosingstock.js line 29). Blank defaults MUST be preserved:
 * itemCostPrice -> "0.00", itemSellPrice -> "0.00", maximumDiscount -> "0".
 */
export interface ClosingStockRow {
  itemID: string;
  itemCode: string;
  itemCostPrice: string;
  itemSellPrice: string;
  itemAvailableQuantity: string;
  maximumDiscount: string;
  [key: string]: unknown;
}
