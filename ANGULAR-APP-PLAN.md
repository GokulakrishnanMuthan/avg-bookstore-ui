# AVG Bookstore — Angular Front-End: Full Application Plan

Companion to [SALES-PURCHASE-RULES.md](SALES-PURCHASE-RULES.md) (the front-end logic spec) and
[CLAUDE.md](CLAUDE.md) (the backend). This plan describes building a new Angular UI that consumes the
**existing Spring Boot JSON API**, replacing the JSP/jQuery front-end incrementally (strangler pattern).

Guiding principle: **the backend is already a JSON API.** We do not rewrite the server. We rebuild the
UI screen-by-screen, keeping the old JSP app running until each screen is replaced and verified.

---

## 1. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Angular 18** (standalone components + signals) | Current LTS; standalone removes NgModule boilerplate |
| UI kit | **PrimeNG** + PrimeIcons + PrimeFlex | Dense CRUD/tables/dialogs/date pickers out of the box (better fit than Material here) |
| Language | TypeScript (strict mode) | Compile-time safety the jQuery never had |
| Forms | **Reactive Forms** (+ `FormArray`) | Sales/purchase line items map naturally to `FormArray` |
| State | Signals + services | Simple, no heavy store needed for this app size |
| HTTP | `HttpClient` + interceptor | Central auth/error/spinner |
| Unit tests | **Jest** | Fast; used to lock the money-math against the old JS |
| E2E | Playwright (optional) | Critical-flow smoke tests |
| Lint/format | ESLint + Prettier | Consistency |
| Build | Angular CLI (esbuild) | Standard |

Node 20 LTS, npm. Angular CLI `ng`.

---

## 2. Where the code lives & how it deploys

- **Repo:** a new `frontend/` folder in the same repo (or a sibling repo). Keeps UI and API versioned together.
- **Dev:** `ng serve` on `:4200` with `proxy.conf.json` forwarding `/app` → backend `:8080/AVG`
  (cookies pass through → session works, no CORS).
- **Prod (strangler phase):** `ng build` → copy `dist/` into the Boot app's `src/main/resources/static`
  (or serve behind the same host/nginx). **Same-origin** keeps the `JSESSIONID` cookie working with zero
  CORS config. Users on Angular screens and remaining JSP screens share one session.
- **Prod (final phase):** once all screens are Angular, drop JSP/WAR and ship the backend as an
  executable Boot **jar**; serve the SPA as static files (or CDN).

```json
// proxy.conf.json
{ "/app": { "target": "http://localhost:8080/AVG", "secure": false, "changeOrigin": true } }
```

---

## 3. Architecture principles

- **Standalone components**, **lazy-loaded** feature routes.
- **core / shared / features** separation.
- **Smart vs. dumb** components: routed "container" components fetch data + hold form state; presentational
  components are pure inputs/outputs.
- **Typed models** mirror the backend VOs exactly — including the misspelled keys (`transcationValue`,
  `saveVenderDeatils`, `saveGRN_Details`, `puchaseId`) which the server deserializes verbatim.
- **Business math lives in tested services** (`SalesCalcService`, `PurchaseCalcService`), never in templates.
- **One interceptor** centralizes credentials, the `{valid,errorMsg,responseMsg}` convention, 401 handling,
  and the global spinner.

---

## 4. Folder structure

```
frontend/
  src/app/
    core/
      auth/            auth.service.ts, auth.guard.ts, login/login.component.ts
      http/            api.interceptor.ts (credentials, error unwrap, spinner)
      services/        alert.service.ts, download.service.ts, loading.service.ts
      layout/          shell.component.ts (header, logout, breadcrumb, router-outlet)
    shared/
      models/          inventory.model.ts, sales.model.ts, purchase.model.ts, common.model.ts …
      validators/      date-range.validator.ts, max-discount.validator.ts, email.validator.ts
      components/       data-table wrapper, confirm dialog, page-header
      calc/            sales-calc.service.ts (+ .spec), purchase-calc.service.ts (+ .spec)
    features/
      dashboard/       dashboard.component.ts               (avg_landing)
      auth/            (login lives in core/auth)
      inventory/       item-list, item-form, closing-stock + inventory.api.ts
      masters/         publisher-list/form, vendor-list/form + masters.api.ts
      purchase/        purchase-entry, grn, approval-list, approval-view, register + purchase.api.ts
      sales/           sales-entry (POS), sales-list, register + sales.api.ts
      reports/         (register reports may live under sales/purchase)
    app.routes.ts
    app.config.ts
  environments/        environment.ts / environment.prod.ts (apiBase)
  proxy.conf.json
```

---

## 5. Core infrastructure — build FIRST (Phase A)

These are used by every screen; nothing else works cleanly without them.

1. **`AuthService` + `LoginComponent` + `authGuard`** — `POST /app/user/avgAuthentication`; success requires
   `valid && errorMsg == "match"` (preserve exactly); store `storeCompanyDetails` for invoice headers;
   guard protects all feature routes; handle the `?status=Prepared` deep-link → route to purchase approval.
2. **`ApiInterceptor`** — sets `withCredentials`; unwraps the VO envelope; on `valid == false` routes the
   `errorMsg` to `AlertService`; on HTTP 401 → redirect to login; toggles the global spinner
   (replaces `.loading_container`/`.Busyloader_container`).
3. **`AlertService`** — info/success/failure via PrimeNG Toast; confirm via `ConfirmationService`
   (replaces `showAlertBox`/`showConfirmAlertBox`); preserve the "Success → navigate back" behavior.
4. **`DownloadService`** — open PDF URL (`window.open`); Excel = hidden-anchor click + delayed
   `removeXlsxFile` cleanup (mirrors `salesTransaction.js`).
5. **Shared validators** — date-range (`from == to || from < to`), email regex, max-discount ceiling.
6. **`ShellComponent`** — header (store name, logout, company address), route-driven breadcrumb, `<router-outlet>`.
7. **Typed models** — interfaces for every VO (exact keys).
8. **`SalesCalcService` / `PurchaseCalcService` + unit tests** — port the Part-1/2 formulas; tests assert
   the same outputs as the current JS (the money-math safety net).

---

## 6. Feature modules → screens (from Part 6 mapping)

| Feature | Components | Backend endpoints | Old JSP / JS |
|---|---|---|---|
| **dashboard** | `DashboardComponent` (module tiles + KPIs) | (reuses others) | avg_landing.jsp |
| **auth** | `LoginComponent` | avgAuthentication | avghome.jsp / AVG-home.js |
| **inventory** | `ItemListComponent`, `ItemFormComponent`, `ClosingStockComponent` | getInventoryDetails, saveInventoryDetails, getInventoryclosingStockData, saveInventoryClosingStockDetails | avginventory*/inventoryclosingstock + inventory.js |
| **masters** | `PublisherListComponent`, `PublisherFormComponent`, `VendorFormComponent` | getPublisherDetails, saveVendorDetails | avgmasters*/modify pages + inventory.js |
| **purchase** | `PurchaseEntryComponent`, `GrnComponent`, `ApprovalListComponent`, `ApprovalViewComponent`, `PurchaseRegisterComponent` | savePurchaseDetails, getPurchaseProductList, viewTransactionReport, purchaseProductAppStatus, getPurchaseReportDetails | avgpurchasepage/purchaseapproved* + purchase.js |
| **sales** | `SalesEntryComponent` (POS), `SalesListComponent`, `SalesRegisterComponent` | saveSalesTrasantionDetails, viewSalesReport, getSalesDetails, getCustomerSalesDetails, getStoreCompanyDetails, getSalesregisterReportDetails | avgsalespage/salesregister + sales.js/salesTransaction.js |

---

## 7. Routing map (lazy)

`data-page` (old) → Angular route:

```
/login                         LoginComponent
/                              DashboardComponent           (avg_landing)
/inventory/items               ItemListComponent
/inventory/items/new|:id       ItemFormComponent
/inventory/closing-stock       ClosingStockComponent
/masters/publishers            PublisherListComponent
/masters/publishers/new|:id    PublisherFormComponent
/masters/vendors/...           VendorFormComponent
/purchase/orders               (list)  /purchase/orders/new|:id  PurchaseEntryComponent
/purchase/grn/:id              GrnComponent
/purchase/approvals            ApprovalListComponent  /purchase/approvals/:id ApprovalViewComponent
/purchase/register             PurchaseRegisterComponent
/sales/invoices                SalesListComponent
/sales/invoices/new|:id        SalesEntryComponent
/sales/register                SalesRegisterComponent
```
All feature routes behind `authGuard`. The old `?status=Prepared` deep-link → redirect to `/purchase/approvals`.

---

## 8. Backend integration rules

- All calls under **`/app`** (preserved via `spring.mvc.servlet.path=/app`).
- **Call clean URLs** (no `.do` suffix) — Spring 6 dropped suffix matching; new screens avoid the problem.
- Every request `withCredentials` (session cookie).
- **Do not change payload key names** (including misspellings) — the Java DTOs bind to them verbatim.
- The backend swallows exceptions and returns `valid:false` — the interceptor surfaces those as alerts,
  so the UI degrades gracefully rather than hanging.

---

## 9. Testing strategy

1. **Calc services (highest priority):** unit-test `SalesCalcService`/`PurchaseCalcService` against a table
   of inputs and the *exact outputs the current JS produces*. This is the money-math contract.
2. **Payload builders:** snapshot-test the JSON payloads to guarantee the key names/shape match the backend.
3. **Component tests:** forms validate and disable/enable correctly; tables render.
4. **Side-by-side acceptance:** for each migrated screen, run the same transaction through the old JSP and the
   new Angular screen; totals, discounts, and the saved payload must match before cutover.
5. **E2E (optional):** login → create sale → invoice; login → create purchase → approve → GRN.

---

## 10. Phased delivery roadmap (each phase ships a working app)

| Phase | Deliverable | Size | Risk |
|---|---|---|---|
| **A. Foundation** | Project setup, PrimeNG, proxy, core (auth, interceptor, alert, download, shell, models, calc services + tests) | L | Low |
| **B. Inventory slice** | Item list + item form + closing stock, end-to-end (proves the pipeline) | M | Low |
| **C. Masters** | Publisher + vendor list/forms | M | Low |
| **D. Purchase** | Purchase entry + GRN + approval + register | L | Medium |
| **E. Sales (POS)** | Sales entry + list + register — the hardest, most logic | L | **High** |
| **F. Dashboard & reports polish** | KPI dashboard, report screens, print styling | M | Low |
| **G. Cutover** | Remove JSP/WAR, ship executable Boot jar, retire jQuery/JSP | M | Medium |

Order rationale: build the safety net first (A), prove it on the simplest CRUD (B), then increasing
complexity, saving Sales POS for when the pattern is well-established.

---

## 11. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Money-math drift from the original | Unit tests asserting parity with the current JS outputs (Part 1/2 formulas) |
| Breaking the save contract | Typed models + payload snapshot tests; keep misspelled keys |
| Session/auth across old+new during strangler | Same-origin deploy; `withCredentials`; shared `JSESSIONID` |
| Undecided business rules (rounding, GST, bugs) | Resolve the Part 3 / Part 5.7 decisions **before** porting the affected screen |
| Scope creep | Strangler: one screen at a time, each verified against JSP before cutover |
| Backend swallowed errors mask failures | Interceptor surfaces `valid:false` as alerts; consider server-side fixes in parallel |

---

## 12. Decisions required before starting the affected screens

From [SALES-PURCHASE-RULES.md](SALES-PURCHASE-RULES.md) Parts 3 & 5.7 — these block the Sales/Purchase/Inventory ports:
1. Grand total whole-rupee rounding vs 2 decimals (Sales).
2. GST/tax — implement or confirm omitted.
3. Fix the `bookPrice_SubTotal = cheque number` bug (Sales).
4. Purchase line: sell price vs cost price.
5. GRN: enforce "receiving ≤ order qty"?
6. Inventory item save: reinstate required-field validation?

(Keep the misspelled payload keys as-is regardless.)

---

## 13. Definition of done (per screen)

A screen is "migrated" when: it renders from the API, forms validate, saves produce a byte-identical
payload, calculations match the old screen to the paisa, alerts/downloads work, and it passes side-by-side
acceptance — after which the corresponding JSP is removed and the route points at Angular.
