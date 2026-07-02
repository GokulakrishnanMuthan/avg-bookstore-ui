import { Routes } from '@angular/router';

/** Inventory feature routes (Phase B). Lazy-loaded under /inventory. */
export const INVENTORY_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'items' },
  {
    path: 'items',
    loadComponent: () =>
      import('./item-list/item-list.component').then((m) => m.ItemListComponent),
  },
  {
    path: 'items/new',
    loadComponent: () =>
      import('./item-form/item-form.component').then((m) => m.ItemFormComponent),
  },
  {
    path: 'items/:id',
    loadComponent: () =>
      import('./item-form/item-form.component').then((m) => m.ItemFormComponent),
  },
  {
    path: 'closing-stock',
    loadComponent: () =>
      import('./closing-stock/closing-stock.component').then((m) => m.ClosingStockComponent),
  },
];
