# Sales & Purchase — Business Rules Extracted from the Front-End JS

**Purpose:** capture every calculation, validation, and save-payload rule currently living in
`assets/js/sales.js` (1497 lines) and `assets/js/purchase.js` (1540 lines), so the logic can be
re-implemented faithfully in the new Angular UI. Formulas are quoted verbatim with line numbers so
nothing is paraphrased loosely — this is money math for a real store.

**How to use this doc:** review each rule and mark it **KEEP** (intentional), **FIX** (a bug to
correct during the port), or **DROP** (dead/abandoned). The ⚠️ items are the ones that most need
your decision. Once confirmed, each formula becomes a pure, unit-tested TypeScript function whose
output is checked against the current screen before go-live.

---

# PART 1 — SALES (`sales.js`)

There are **three** recalculation paths, triggered by which field the clerk edits: discount-%
(`.product_disc`), quantity (`.product_qty`), and discount-amount (`.product_discPrice`). Their
formulas differ slightly — noted below.

## 1.1 Line-item amount

- **On discount-% change** (line 179):
  `totalAmt = (bookQty * bookPrice) - (bookQty * bookPrice * bookDis) / 100`
- **On quantity change** (lines 618, 626): base `bookQty * bookPrice`, then if a prior discount exists:
  `totalAmt = totalAmt - (totalAmt * discountPercentage) / 100`
- **On discount-amount change** (line 666):
  `totalAmt = (bookQty * bookPrice) - discountPrice`

## 1.2 Discount logic

- **Percentage → amount** (lines 180, 625):
  `discAmt = (bookQty*bookPrice) - ((bookQty*bookPrice) - (bookQty*bookPrice*bookDis)/100)`
- **Amount → percentage** (line 667): `discPerc = (discountPrice / (bookQty*bookPrice)) * 100`
  - If `discountAmount > lineGross` → reject: alert *"Discount Amount is higher than the Total Amount"* (line 664).
  - If `discPerc` is `NaN` → set to `0` (line 671).
- **Max-discount enforcement** (lines 830–835): if `maxdisc > 0 && maxdisc < enteredDisc%` →
  alert *"Please Enter the Discount Less than : {maxdisc}"* and reset to `0.00`.
  Source of `maxdisc`: item's `maximumDiscount`.
- Discount entered without quantity → alert *"Please Enter Quantity"* and clears disc fields (lines 160, 652).

## 1.3 Totals

- **Subtotal (gross):** `Σ (price × qty)` per row → `.bookPrice_SubTotal`, 2 decimals (line 190).
- **Total discount:** `gross − net` → `.bookPrice_Discount`, 2 decimals (line 191).
- **Delivery/packing charge:** read from `.bookDelivery_Charge`, **always added** to net (lines 192–195).
- **Grand total:** `net + deliveryCharge` → `.bookTotal_Amount`.
  ⚠️ **Uses `.toFixed()` with NO argument → rounds to whole rupees** (lines 196, 645, 690), while
  subtotal/discount keep 2 decimals. Confirm whether the invoice total should truly be integer rupees.
- **Tax/GST:** ⚠️ **No GST/tax calculation exists.** Tax is only ever a manual `.bookDelivery_TaxAmt`
  field, and every path that adds it to the total is **commented out** (lines 215–219). See §1.7.

## 1.4 Validations (before save)

Collected into two alert batches, shown as *"Please Enter the Values for : {list}"*:
- **Customer (required):** Name, Phone, Address, Date (lines 251–259). Email required only when
  billing type = "email" (*"Customer Mail Id is Required for Sending Email"*, line 239).
- **Email format** (if provided): regex at line 265, else *"Please Enter Valid Email"*.
- **Payment mode / Delivery mode** must be selected (lines 271, 274).
- **Payment-mode specifics:**
  - Card (metaid 2): Card Holder Name, Card Type, Last 4 Digits, Expiry (lines 282–291).
  - Cheque/DD (metaid 3): Cheque/DD Number, Cheque Date (lines 295–298).
  - NEFT (metaid 4): NEFT Ref No., NEFT Date (lines 302–305).
- **Shipping** (delivery metaid ≠ 0): Ship-To Name, Address, City, State, Country, PinCode, Phone (lines 310–328).
- **At least one book:** first row must have a product id, else *"Please Add Book Details"* (line 333).
- **Per-row quantity required:** *"Please Enter Order Quantity for All Fields"* (line 409).
- **Qty min/max** vs item's `minOrderQty`/`maxOrderQty` (lines 146, 153); **available-qty** cap
  *"Available Quantity : {n}"* (lines 610, 848).
- **Card expiry** format check `> 31` → *"Enter Valid Date"* (line 715); phone max 10, card-last-4 max 4.
- **Duplicate book** *"This Book is Already Added in the List."* (line 761); **not found** *"This Book is Not Available."* (line 810).
- ⚠️ Subtotal-empty and total-mismatch guards are **commented out** (lines 335–338, 431–434).

## 1.5 Save payload → `POST /app/salesTransaction/saveSalesTrasantionDetails`

Body: `{ saveSalesTransactionHeaderData: [customerItms], saveSalesTransactionDetailsData: [transactionItms], saveCustomerDeatils: [customer] }` (line 448).

- **Header (`customerItms`)** — keys (lines 343–445): `transactionId`, `customerName`,
  `invoiceNumber`, `customerAddress/City/State/Country/ZipCode/EMail/Phone`, `transactionDateStr`,
  `orderNumber`, `shippTo*` (7 fields), `transactionPaymentMode`, card/cheque/NEFT specifics,
  `receiptNumber`/`receiptDateStr` (non-cash), `transactionDeliveryMode`, `transactionGrossValue`,
  `transactionTotalDiscount`, `transactionDeliveryCharges`, `transactionNetAmount`,
  `salesInvoiceBillingStatus`.
  - ⚠️ **BUG (line 439):** `bookPrice_SubTotal` is assigned the **cheque number**
    (`$('.chequeDD_Number').val()`) — almost certainly a copy-paste error.
  - `transactionTax` is **commented out** (line 443) — tax is not persisted.
- **Line rows (`transactionItms`)** — keys (lines 412–422): `itemID`, `inventoryItemID`, `itemCode`,
  `transactionRate`, `availableQty` (= actQty − qty), `transactionQuantity`,
  `transactionDiscountPercentage`, `transactionDiscountAmount`, `transcationValue` *(sic — misspelled key, = price×qty)*, `transactionAmount` (= line value).
- **Customer (`customer`)** — keys (lines 363–371): name/address/city/state/country/zip/email/phone, `lastTransactionDateStr`.

## 1.6 Other logic

- **Endpoints:** `saveSalesTrasantionDetails`, `viewSalesReport` (print/email; opens returned PDF URL
  via `openPrintDialog(res.url)`), `getSalesDetails` (invoice list), `getCustomerSalesDetails`
  (load-for-edit by `transactionId`, and customer lookup by `phoneNo`), `getStoreCompanyDetails`
  (catalog + payment/delivery/card-type metadata).
- **Invoice edit** enabled only when status == `"Draft"` (line 1224).
- **Reference number** (cheque/NEFT) formatted `number + "/" + bank + "/" + dd-mm-yyyy` (lines 518–546); card → `""`.
- **Customer autofill** when phone length ≥ 10 (lines 571–586).
- **Ship-to = customer address** checkbox copy (lines 721–738).
- **Keyboard:** Enter = next field; Ctrl+A = add row (New/Modify only); Ctrl+D = delete row + resequence + recompute; Ctrl+S = search; Esc = close popup.
- **No split-payment** in active code (a split handler is commented at 915–923).

## 1.7 Dead / commented-out (SALES)

- Old qty calculator (124–136); `.product_value` change handler (198–212).
- **All tax paths** (215–219 delivery handler; 436/443 save; 512/1052 report).
- Total-mismatch guards (335–338, 431–434); alt discount branch (619–622).
- Reorder-level popup (1126–1136); company-details rendering (1439–1450).
- ⚠️ Note (line 1315): a `transactionTax` value is still **read** on load-for-edit even though tax is
  otherwise dead — decide if tax is "deferred" or truly abandoned.

---

# PART 2 — PURCHASE (`purchase.js`)

> **Key finding:** the purchase screen is much simpler than sales. It has **NO discount, NO tax/GST,
> NO delivery/packing/freight, and NO round-off** in active code. The order total is just the sum of
> line amounts.

## 2.1 Line-item amount

- On order-qty change (line 234): `totalAmount = costPrice * orderQty` → stored 2 decimals (line 236).
- ⚠️ Price source inconsistency: code-focusout lookup fills the price from **`itemSellPrice`**
  (line 167), while product-search rows use `attr-costprice` (line 111) and reload uses
  `productCostPrice` (line 1113). Confirm which price is correct for a purchase order.

## 2.2 Discount logic

- **None active.** `maximumDiscount` is carried on the DOM (`attr-maxdisc`, lines 165/1238) but never
  read, converted, or validated. No discount alerts.

## 2.3 Totals

- **Net amount** = `Σ line values` → `.purchaseNet_Amount`, 2 decimals (line 240); recomputed on row
  delete (lines 536–554). Saved as `purchaseAmount` (line 384).
- **No** subtotal/total split, delivery, tax, GST, or round-off anywhere (not even commented).

## 2.4 Validations (before save)

- **Vendor** must be selected (*"Select Vendor"*, line 254); **Date** required (line 259).
  (Vendor **phone** required is **commented out**, lines 255–257.)
- **Email format** if provided → *"Enter Valid Email"* (line 265); **Payment mode** required (line 268).
- Batch alert: *"Please {list}"* (line 271) and *"Please Enter the Values for : {list}"* (line 307).
- **Payment specifics** (same as sales): Card / Cheque / NEFT field groups (lines 275–300).
- **At least one row:** *"Please Add Book Details"* (line 303); rows without a product id are silently removed (line 357).
- **Per-row quantity:** *"Please Enter Order Quantity for All Fields"* (line 362).
- **Receiving qty popup:** must be `≥ 0`, `0` disables save (lines 756–768).
  ⚠️ The stricter *"receiving ≤ order quantity"* rule (*"Please Enter Receiving Quantity less or equal for Order Quantity"*) is **commented out** (lines 770–790) — decide if it should be enforced.
- Report date-range checks (*"Must be greater than From Date."*, *"Please Fill - From Date or To Date"*).
- Approval reject requires a reason (*"Select Reason"*, line 866).

## 2.5 Save payload → `POST /app/purchase/savePurchaseDetails`

Body (line 424): `{ savePurchaseHeaderDetails:[…], savePurchaseDetails:[…], saveVenderDeatils:[…], saveInventoryDetails:[…], saveGRN_Details:[…] }`  *(note misspelled backend keys `saveVenderDeatils`, `saveGRN_Details`, and array `puchaseDetails`).*

- **Branch A — new order** (`purchaseModifyStatus == "new"`):
  - Header `productItms`: `purchaseID`, `vendorName`, `publisherID`, `invoiceNumber`,
    `vendorAddress/City/State/ZipCode/EMail/Phone`, `purchaseDateStr`, `transactionPaymentMode`,
    payment-specifics, `purchaseAmount`, `purchaseBillingStatus`.
  - `vender`: vendor fields + `lastPurchaseDateStr`.
  - Row `purchaseItms`: `itemID`, `purchaseDetailsID`, `invoiceNumber`, `inventoryItemID`, `itemCode`,
    `productCostPrice`, `availableQuantity`, `purchaseQuantity`, `purchaseAmount`,
    conditional `receivingQuantity`.
- **Branch B — modify/GRN** (`purchaseModifyStatus == "modify"`):
  - `inventoryItms`: `puchaseId` *(sic)*, `itemID`, `orderQty`, `receivingQty`, `itemAvailableQuantity`.
  - For rows with `change-recvqty=="true"`: a GRN record `grnItms`: `purchaseId`, `receivedQty`,
    `grnDateString`, `itemId`, `invoiceNumber`.

## 2.6 Purchase-specific flow

- **Approval status:** `Prepared` → editable (`"new"`); `Approved` → GRN/receiving mode (`"modify"`);
  `Not Approved` → editable, reason shown on reload. Approval action posts
  `purchaseProductAppStatus(purchaseID, status, reason)`.
- **GRN:** receiving qty entered via popup; `avlReceivedQty = receivingQty + currentItemAvailableQty`
  (lines 818–819); GRN rows assembled only in the modify branch.
- **Vendor lookup** fills address/contact from `publisherDetails` by `attr-pubid`, then loads that
  vendor's product list (`getPurchaseProductList`, `idType="publisherProductDetails"`).
- **Endpoints:** `getPurchaseDetails`, `getPurchaseProductDetails`, `getPurchaseProductList`,
  `viewTransactionReport` (PDF/email), `getPurchaseReportDetails`, `getPurchaseExcelDetails`,
  `viewDateWisePurchaseInvoiceReports`, `getPurchaseApprovedDetails`, `purchaseProductAppStatus`,
  `viewPurchaseDetailsReport`.

## 2.7 Dead / commented-out (PURCHASE)

- Vendor phone-required validation (255–257).
- **Entire second `.purchaseInvoiceEmail` handler** (580–664) — the only caller of
  `emailTransactionReport.do`; so that endpoint is **unreachable** from active code.
- **"receiving ≤ order" enforcement** (770–790).
- Various search/row-removal loops, vendor auto-fill loop, `console.log` dumps.
- **No tax code at all** — not even commented.

---

# PART 3 — Cross-cutting items needing your decision

| # | Item | Location | Decision needed |
|---|------|----------|-----------------|
| 1 | Grand total rounded to **whole rupees** (`.toFixed()` no arg) | sales 196/645/690 | Intentional, or should it be 2 decimals? |
| 2 | **Tax/GST** absent (sales commented, purchase nonexistent) | sales §1.7 | Deferred feature or abandoned? Bookstore may need GST. |
| 3 | `bookPrice_SubTotal` = **cheque number** in save payload | sales 439 | Confirmed bug — FIX in port? |
| 4 | Purchase line uses **sell price vs cost price** inconsistently | purchase 167/111/1113 | Which is correct for a PO? |
| 5 | "Receiving ≤ order qty" not enforced | purchase 770–790 | Enforce in GRN? |
| 6 | Misspelled payload keys (`transcationValue`, `saveVenderDeatils`, `saveGRN_Details`, `puchaseId`) | both | Keep (backend expects them) — do **not** "fix" unless backend changes too. |
| 7 | Delivery-charge always-added tautology guards | sales 193/641/687 | Harmless (`Number('')→0`); note only. |

> **Important:** the misspelled keys (#6) must be **preserved** in the Angular port — the Java
> backend deserializes exactly those names. "Fixing" them silently would break the save. The real
> bugs to fix are #3 (and your calls on #1, #2, #4, #5).

---

# PART 4 — How this maps to the Angular port

1. Pure calc services with unit tests replicating the formulas above to the paisa:
   `SalesCalcService` (lineTotal, pctToAmount, amountToPct, maxDiscountCheck, subtotal, grandTotal)
   and `PurchaseCalcService` (lineTotal, netAmount).
2. Validation as reactive-form validators, reusing the exact alert messages.
3. Payload builders that emit the **exact** key names (including the misspellings) so the existing
   endpoints keep working unchanged.
4. Side-by-side verification: run the same sale/purchase through the old screen and the new one;
   totals, discounts, and the JSON payload must match before that screen replaces the JSP.

---

# PART 5 — Supporting Screens & Shared Front-End Logic

Covers the remaining 6 JS files. These are far simpler than sales/purchase: mostly CRUD, reports,
and UI plumbing. Two of them (`common.js`, `custom_DD.js`) are largely **replaced by Angular/PrimeNG
built-ins** rather than ported line-by-line.

## 5.1 Shared infrastructure — `common.js` (213 lines) & `custom_DD.js` (129 lines)

These are cross-cutting UI helpers used by every screen. **Do not port them literally** — re-implement
as shared Angular services/components:

| jQuery construct | Lines | Angular replacement |
|---|---|---|
| `showAlertBox(header, body)` | common 117 | `AlertService.info()` → PrimeNG **Toast** or **Dialog** |
| `showConfirmAlertBox(header, body)` | common 124 | `ConfirmationService` (PrimeNG confirm dialog) |
| `openPrintDialog(path)` / `replaceUrlWithDomain()` | common 153–166 | `FileService.open(url)` → `window.open`, resolving relative → absolute |
| `.dynamicDatePicker` / `.dynamicDatePickerFuture` (jQuery UI datepicker; past-100y..today / ±10y) | common 131–151 | `p-calendar` with `minDate`/`maxDate` bindings |
| `searchMultiFilterColumnValues()` multi-column table filter | common 168–226 | PrimeNG `p-table` global/column filters |
| Popup show/hide, row highlight, cancel/logout, Esc-to-close | common 7–113 | Component state + CSS; router for logout |
| **Entire `custom_DD.js`** — hand-built searchable dropdown (keyboard nav ↑↓, Enter select, type-to-filter, highlight, scroll) | custom_DD 1–149 | **Delete entirely** → `p-dropdown` (filterable) or `p-autoComplete`. ~0 lines of new code. |

> `showAlertBox` appears in **every** file — build the `AlertService` FIRST; it's the foundation.
> Note the alert header text carries meaning: an `"Success"` header triggers a navigate-back on close
> (common.js line 39–41) — preserve that behavior via the AlertService callback.

## 5.2 Login / landing — `AVG-home.js` (109 lines)

- **Login validation** (lines 4–15): Email + Password required, else *"Please enter '{fields}'"*; else call auth.
- **Auth call** → `POST /app/user/avgAuthentication` with `{userId, password}` (line 45).
  - Success requires `data.valid == true` **and** `data.errorMsg == "match"` (lines 54–55); otherwise show `data.errorMsg`.
  - On match: store `data.storeCompanyDetails` (company header shown on invoices), hide login, show module area.
  - **Landing routing** (lines 70–82): if login button carries `attr-purapp == "Prepared"`, load the
    **Purchase Approval** page; otherwise go to Home. (This is the approval-email deep-link flow.)
- **Angular:** `AuthService.login()` + `LoginComponent` + route guard + the HTTP interceptor (credentials/401).
  Store company details in a service/signal for the invoice header. Replace the breadcrumb DOM-building
  (lines 74–79) with the Angular router + a breadcrumb component.

## 5.3 Inventory item CRUD — `inventory.js` (491 lines)

- **Endpoints:** `getInventoryDetails` (GET, 300), `getPublisherDetails` (GET, 404 — loads vendors),
  `saveInventoryDetails` (POST, 374), `saveVendorDetails` (POST, 449). (`inactiveInventoryDetails` is commented out, 473–476.)
- **Save item** → wrapper `{ "saveInventoryDetails": [inventoryItem] }` (line 82). Keys (lines 60–79):
  `itemCode`, `itemID` (⚠️ read from the **ISBN field's** `attr-itemcode`, line 61), `itemISBNCode`,
  `itemShortDescription`, `itemDescription`, `itemUOMCode` (from `attr-metaid`), `itemType` (`attr-metaid`),
  `itemPublishedBy` (`attr-publisher`), `language` (`attr-metaid`), `author`, `itemCategory`,
  `maximumDiscount`, `minOrderQty`, `maxOrderQty`, `itemCostPrice`, `itemSellPrice`,
  `itemAvailableQuantity`, `itemStorageLocation`, `itemReorderLevel`, `isdeleted`.
  - ⚠️ **Almost all item validation is commented out** (lines 12–58) — the screen currently saves with
    **no required-field checks**. Decide whether to reinstate (Item Code, ISBN, prices, reorder level, etc.).
- **Max-discount field** auto-format (lines 205–210): if 2nd char is `.` keep; if length == 2 append `.`.
  A `>= 100` guard (*"Maximum Discount Price : ' 99.99% ' Only"*) is **commented out** (lines 199–204).
- **Save publisher/vendor** → wrapper `{ "saveVendorDetails": [vendorItem] }` (line 154).
  - **Active validation** (lines 91–126): Code, Name, Address1, Phone, Email required; email format regex; else
    *"Please Enter Publisher : {fields}"*. (Address2/3, City, State, Pin are commented out.)
  - Keys (lines 132–151): `publisherID` (`attr-pubid`), `publisherCode`, `publisherName`,
    `publisherAddressLine1/2/3`, `publisherCity`, `publisherState`, `publisherZipCode`,
    `publisherContactPhone`, `publisherContactEmail`, `contactPerson`, `isDeleted`, `ifscCode`,
    `accountNumber`, `bankName`, `beneficiaryName`, `chequesPayableTo`.
  - ⚠️ **Bug:** `publisherContactEmail` is assigned twice (lines 142–143) — harmless dup, drop one in the port.
- **View/edit populate:** item form filled from a cached `inventoryDetails` array by `itemID` inside a
  700 ms `setTimeout` (lines 158–198); publisher form from `vendorDetails` by `publisherID` inside 1000 ms
  (lines 256–289). In Angular these become direct model binding (no `setTimeout`).
- **Table footer** shows visible-row count `total_Records` (lines 252–255) → `p-table` provides this.

## 5.4 Closing stock — `inventoryclosingstock.js` (115 lines)

- **Endpoints:** `getInventoryclosingStockData` (GET, 42), `saveInventoryClosingStockDetails` (POST, 94).
- **Dirty tracking:** any input change sets the row's `attr-savemodifyflag="true"` (lines 35–37); only
  flagged rows are saved. If none: *"No Changes to save"* (line 32).
- **Save** → wrapper `{ "inventoryClosingStockSaveData": [csSaveItms] }` (line 29). Keys (lines 7–24):
  `itemID` (from `attr-itemid`), `itemCode`, `itemCostPrice`, `itemSellPrice`, `itemAvailableQuantity`,
  `maximumDiscount`.
  - ⚠️ **Defaults on blank (must preserve):** `itemCostPrice` → `"0.00"`, `itemSellPrice` → `"0.00"`,
    `maximumDiscount` → `"0"`.
- **Angular:** editable `p-table` with a dirty flag per row (or Angular form `dirty` state); apply the
  same blank-defaults in the payload builder.

## 5.5 Sales register reports — `salesTransaction.js` (162 lines)

- **Endpoints:** `getSalesregisterReportDetails` (GET, 63 — grid), `viewDateWiseInvoiceReports`
  (GET `/app/jasperReports/...`, 105 — PDF, `reportType:"pdf"`), `viewDateWiseInvoiceExcelReports`
  (GET, 129 — Excel), `removeXlsxFile` (POST, 151 — cleanup).
- **Date-range rule (reused across report screens):** valid when `fromDate == toDate` **OR**
  `fromDate < toDate`; else *"Must be greater than From Date."*; if either empty →
  *"Please Fill - From Date or To Date"* (lines 7–17, 24–34, 47–57).
- **Print/PDF:** on `res.valid` and non-empty `res.url` → `openPrintDialog(res.url)`.
- **Excel download pattern (reuse as a service):** set a hidden anchor `#tiggerExcelFileAngerTag` href to
  `/assets/salesRegisterExcel/{res.url}`, click it, then after **1000 ms** call `removeXlsxFile(url,"Sales")`
  to clean up the temp file (lines 135–139).
- **Focusing a date field** disables the print/excel buttons and clears the grid until re-fetched (lines 35–40).
- **Angular:** a report component with two `p-calendar`s + the shared date-range validator; a
  `DownloadService` encapsulating the anchor-click + delayed cleanup.

## 5.6 Endpoint reference (supporting screens)

| Screen | Method | URL (under `/app`, note `.do` suffix) |
|---|---|---|
| Login | POST | `/user/avgAuthentication` |
| Inventory list | GET | `/inventory/getInventoryDetails` |
| Publisher/Vendor list | GET | `/inventory/getPublisherDetails` |
| Save item | POST | `/inventory/saveInventoryDetails` |
| Save vendor | POST | `/inventory/saveVendorDetails` |
| Closing stock load | GET | `/inventory/getInventoryclosingStockData` |
| Closing stock save | POST | `/inventory/saveInventoryClosingStockDetails` |
| Sales register grid | GET | `/salesTransaction/getSalesregisterReportDetails` |
| Sales register PDF | GET | `/jasperReports/viewDateWiseInvoiceReports` |
| Sales register Excel | GET | `/jasperReports/viewDateWiseInvoiceExcelReports` |
| Remove temp Excel | POST | `/jasperReports/removeXlsxFile` |

## 5.7 Additional decisions (supporting screens)

| # | Item | Location | Decision needed |
|---|------|----------|-----------------|
| 8 | Inventory item save has **no active validation** | inventory 12–58 | Reinstate required-field checks, or keep permissive? |
| 9 | Max-discount `>= 100` guard commented out | inventory 199–204 | Enforce a ceiling (e.g. < 100%)? |
| 10 | Closing-stock blank defaults (`"0.00"`, `"0"`) | closingstock 10–24 | Confirmed intentional — **keep** in port. |
| 11 | Duplicate `publisherContactEmail` assignment | inventory 142–143 | Harmless — drop one line in port. |
| 12 | Login success gated on `errorMsg == "match"` | AVG-home 54–55 | Preserve exactly (backend contract). |

## 5.8 Shared Angular building blocks (build these first)

Extracted from `common.js`/`custom_DD.js` and used everywhere:
1. **`AlertService`** — info/success/failure toast + confirm dialog (replaces `showAlertBox`/`showConfirmAlertBox`);
   preserve the "Success → navigate back" behavior.
2. **`DownloadService` / `FileService`** — open PDF URL; Excel anchor-click + delayed `removeXlsxFile` cleanup.
3. **Shared date-range validator** — the `from == to || from < to` rule with the two standard messages.
4. **`p-dropdown`/`p-autoComplete`** everywhere `custom_DD.js` / `customSelect_field` was used.
5. **HTTP interceptor** — `withCredentials`, unwrap `{valid,errorMsg,responseMsg}`, 401 → login, global spinner
   (replaces the per-call `.loading_container`/`.Busyloader_container` toggling).

---

# PART 6 — JSP / View Layer → Angular

**Scope:** 25 JSP files, ~3,233 lines total, under `WEB-INF/views/`.

## 6.1 The single most important finding

This is a **jQuery fragment-loading SPA**, not a set of server-rendered pages:

- **Only `avghome.jsp` is a real HTML page** (the shell). It has the `<head>` (CSS/JS includes), the
  login box, the module container, the alert box, and a `<script>` block that implements client-side
  navigation.
- **The other 24 JSPs are pure HTML fragments** — no `<html>`/`<head>`, and (verified by scan) **zero
  scriptlets, JSTL, or EL**. They are loaded on demand into the `.avg_loader` div via
  `$('.avg_loader').load('/app/main/showpage/{page}')` when a nav tile/button/breadcrumb is clicked
  (avghome.jsp lines 144–211).
- Each fragment is just **markup with `id`/`class` hooks**; the jQuery files (Part 1–5) populate tables
  and bind events to those hooks via `$(document).on(...)` delegation.

**Consequence:** there is essentially **no server-side view logic to untangle**. Converting to Angular
is mostly mechanical HTML→template work plus replacing the jQuery `load()` navigation with the Angular
Router. The field `id`s in the forms are the same selectors the JS uses and the same keys in the save
payloads (Parts 1–5), so the form markup and the data model are already aligned.

## 6.2 Conversion model

| Old (jQuery/JSP) | New (Angular) |
|---|---|
| `avghome.jsp` shell (`<head>`, includes, login, alert, nav script) | `AppComponent` (layout: header, logout, breadcrumb, `<router-outlet>`, toast host) + `LoginComponent` + `index.html` (asset/font links) |
| `$('.avg_loader').load('/app/main/showpage/{page}')` navigation | **Angular Router** with lazy routes; `data-page` value → route path |
| Breadcrumb DOM building (`#breadCrumb_UL`, lines 148–209) | Router + a `BreadcrumbComponent` (or PrimeNG `p-breadcrumb`) driven by route data |
| Fragment JSP (static markup) | A routed **component template** (same markup, Angular bindings) |
| jQuery table-row string building (`loadDataInto...Table`) | `*ngFor` over the typed model |
| `$(document).on('click', …)` delegation | `(click)` / `(change)` bindings |
| Form `id`/`class` hooks (`#customer_Phone`, `.product_qty`) | Reactive-form `formControlName`s (names map to the Part-1–5 payload keys) |
| `setTimeout(…, 700/1000)` populate-after-load hacks | Direct model binding (the async lifecycle disappears) |
| `attr-metaid` / `attr-pubid` / `attr-itemcode` data attributes | component state / model fields |

## 6.3 File-by-file mapping

**Shell & auth**
| JSP | Lines | Role | Angular target | Paired JS |
|---|---|---|---|---|
| `avghome.jsp` | 210 | Shell + login + nav script | `AppComponent` + `LoginComponent` + Router | AVG-home.js, common.js |

**Menu / landing pages** (navigation tiles only — no data)
| JSP | Lines | Angular target |
|---|---|---|
| `avg_landing.jsp` | 52 | `DashboardComponent` (module tiles → routerLinks) — good place for the KPI dashboard idea |
| `masters_modulepage.jsp` | 69 | Masters menu (routed) |
| `transaction_modulepage.jsp` | 69 | Transaction menu (routed) |
| `mastersmgmt.jsp` / `salesmgmt.jsp` / `purchasemgmt.jsp` / `inventorymgmt.jsp` / `reportmgmt.jsp` | 12–22 | Sub-menu tiles → replace with `routerLink`s (may collapse into nav config) |

**Sales**
| JSP | Lines | Angular target | Paired JS |
|---|---|---|---|
| `avgsalespage.jsp` | 470 | `SalesEntryComponent` (reactive form + `FormArray` lines) | sales.js |
| `avgsalestableviewpage.jsp` | 83 | `SalesListComponent` (`p-table`) | sales.js `getSalesDetails` |
| `salesregister.jsp` | 151 | `SalesRegisterReportComponent` | salesTransaction.js |

**Purchase**
| JSP | Lines | Angular target | Paired JS |
|---|---|---|---|
| `avgpurchasepage.jsp` | 388 | `PurchaseEntryComponent` (form + `FormArray` + GRN) | purchase.js |
| `purchaseregister.jsp` | 142 | `PurchaseRegisterReportComponent` | purchase.js |
| `purchaseinvoice.jsp` | 92 | Purchase invoice view/print | purchase.js report |
| `purchaseapproved.jsp` | 92 | `PurchaseApprovalListComponent` | purchase.js approval |
| `purchaseapprovedview.jsp` | 194 | `PurchaseApprovalViewComponent` | purchase.js approval |

**Inventory**
| JSP | Lines | Angular target | Paired JS |
|---|---|---|---|
| `avginventorypage.jsp` | 245 | `InventoryItemFormComponent` | inventory.js |
| `avginventorytableviewpage.jsp` | 60 | `InventoryListComponent` (`p-table`) | inventory.js |
| `inventoryclosingstock.jsp` | 167 | `ClosingStockComponent` (editable table) | inventoryclosingstock.js |
| `inventorymaintenance.jsp` | 3 | Empty stub → **drop** |

**Masters (publisher / vendor)**
| JSP | Lines | Angular target | Paired JS |
|---|---|---|---|
| `avgmasterspublisherpage.jsp` | 212 | `PublisherFormComponent` | inventory.js (publisher save) |
| `avgmastersvendorpage.jsp` | 94 | `VendorFormComponent` | inventory.js |
| `avgpublishermodifypage.jsp` | 181 | Publisher edit (dialog/route) | inventory.js `PublishModify` |
| `avgvendormodifypage.jsp` | 181 | Vendor edit (dialog/route) | inventory.js |

## 6.4 What's mechanical vs. needs care

**Mechanical (bulk of it):** copy the markup into component templates; rename `class="x"` event hooks to
Angular `(event)` bindings; turn JS-built `<tr>` string loops into `*ngFor`; turn form inputs into
`formControlName`s using the documented key names.

**Needs care:**
1. **Navigation model** — the `showpage/{page}` fragment loading becomes real routes. Map every
   `data-page` value to a route path and set up lazy-loaded feature modules.
2. **Breadcrumb** — currently hand-built by string concatenation; replace with route-driven breadcrumbs.
3. **Fragment lifecycle** — the `setTimeout(…,700/1000)` "wait for the fragment to load, then populate"
   hacks (inventory.js 160/259, sales load-for-edit) vanish — Angular binds synchronously once data arrives.
4. **Global singletons** — `contextPath`, `listUL`, `listItems`, `focusSetter` globals go away (router +
   services replace them).
5. **jQuery UI datepicker / custom dropdown / jQuery-UI CSS** — dropped in favor of PrimeNG `p-calendar`
   / `p-dropdown`; remove the CDN jQuery/jQuery-UI includes entirely.
6. **CSS reuse** — `CSS/style.css` and `customDropDown.css` can be carried over initially (scoped per
   component) so the look is preserved while markup is modernized; retire `customDropDown.css` once
   `custom_DD` is gone.

## 6.5 Verdict

**Yes — the JSPs are fully convertible, and easier than a typical JSP migration** because they contain
no server-side logic: they are static HTML fragments driven entirely by the (already-documented) jQuery.
The view layer becomes:
- **1 shell** → Angular app layout + router + login,
- **~7 menu/landing fragments** → nav config + a dashboard,
- **~17 form/list/report/approval fragments** → routed Angular components whose templates are the same
  markup and whose form controls map directly to the payload keys in Parts 1–5.

The heavy lifting remains the **behavior** in `sales.js`/`purchase.js` (Parts 1–2); the JSP-to-template
work is largely markup translation on top of the components those parts define.

## 6.6 Suggested first vertical slice (proves the whole pipeline)

**Inventory item screen** end-to-end:
`avginventorypage.jsp` + `avginventorytableviewpage.jsp` → `InventoryListComponent` + `InventoryItemFormComponent`,
using the shared `AlertService` + HTTP interceptor, calling `getInventoryDetails` / `saveInventoryDetails`.
It exercises routing, a table (`*ngFor`), a reactive form, the interceptor, and a save round-trip — with
low risk (simple CRUD, no money math) — before tackling the Sales POS screen.
