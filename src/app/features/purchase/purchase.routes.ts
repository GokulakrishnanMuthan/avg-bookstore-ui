import { Routes } from '@angular/router';

/**
 * Purchase feature routes (Phase D). The approval-email deep-link (?status=Prepared)
 * is resolved at login to /purchase/approvals.
 *
 * Note: reloading a Prepared order back into the entry form for edit (Prepared ->
 * editable) is not yet implemented; entry currently creates new orders. Approve/
 * reject and GRN receiving operate on existing orders.
 */
export const PURCHASE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'orders/new' },
  { path: 'orders', pathMatch: 'full', redirectTo: 'orders/new' },
  {
    path: 'orders/new',
    loadComponent: () =>
      import('./purchase-entry/purchase-entry.component').then((m) => m.PurchaseEntryComponent),
  },
  {
    path: 'grn/:id',
    loadComponent: () => import('./grn/grn.component').then((m) => m.GrnComponent),
  },
  {
    path: 'approvals',
    loadComponent: () =>
      import('./approval-list/approval-list.component').then((m) => m.ApprovalListComponent),
  },
  {
    path: 'approvals/:id',
    loadComponent: () =>
      import('./approval-view/approval-view.component').then((m) => m.ApprovalViewComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./purchase-register/purchase-register.component').then(
        (m) => m.PurchaseRegisterComponent,
      ),
  },
];
