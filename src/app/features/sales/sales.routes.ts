import { Routes } from '@angular/router';

/** Sales feature routes (Phase E). */
export const SALES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'invoices' },
  {
    path: 'invoices',
    loadComponent: () =>
      import('./sales-list/sales-list.component').then((m) => m.SalesListComponent),
  },
  {
    path: 'invoices/new',
    loadComponent: () =>
      import('./sales-entry/sales-entry.component').then((m) => m.SalesEntryComponent),
  },
  {
    path: 'invoices/:id',
    loadComponent: () =>
      import('./sales-entry/sales-entry.component').then((m) => m.SalesEntryComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./sales-register/sales-register.component').then((m) => m.SalesRegisterComponent),
  },
];
