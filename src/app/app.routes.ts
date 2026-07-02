import { Routes } from '@angular/router';

import { authGuard } from './core/auth/auth.guard';

/**
 * Root routes. /login is public; everything else renders inside the authenticated
 * ShellComponent behind authGuard. Feature routes (inventory, masters, purchase,
 * sales, reports) get lazy-loaded children as their phases (B-F) land.
 */
export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./core/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    loadComponent: () =>
      import('./core/layout/shell.component').then((m) => m.ShellComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'inventory',
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES),
      },
      {
        path: 'masters',
        loadChildren: () =>
          import('./features/masters/masters.routes').then((m) => m.MASTERS_ROUTES),
      },
      {
        path: 'purchase',
        loadChildren: () =>
          import('./features/purchase/purchase.routes').then((m) => m.PURCHASE_ROUTES),
      },
      {
        path: 'sales',
        loadChildren: () => import('./features/sales/sales.routes').then((m) => m.SALES_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
