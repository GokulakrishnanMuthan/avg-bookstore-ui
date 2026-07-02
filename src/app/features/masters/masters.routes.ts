import { Routes } from '@angular/router';

/**
 * Masters feature routes (Phase C). Publishers and vendors reuse the same list
 * and form components; route `data.kind` selects the face.
 */
export const MASTERS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'publishers' },

  {
    path: 'publishers',
    data: { kind: 'publisher' },
    loadComponent: () =>
      import('./masters-list/masters-list.component').then((m) => m.MastersListComponent),
  },
  {
    path: 'publishers/new',
    data: { kind: 'publisher' },
    loadComponent: () =>
      import('./master-form/master-form.component').then((m) => m.MasterFormComponent),
  },
  {
    path: 'publishers/:id',
    data: { kind: 'publisher' },
    loadComponent: () =>
      import('./master-form/master-form.component').then((m) => m.MasterFormComponent),
  },

  {
    path: 'vendors',
    data: { kind: 'vendor' },
    loadComponent: () =>
      import('./masters-list/masters-list.component').then((m) => m.MastersListComponent),
  },
  {
    path: 'vendors/new',
    data: { kind: 'vendor' },
    loadComponent: () =>
      import('./master-form/master-form.component').then((m) => m.MasterFormComponent),
  },
  {
    path: 'vendors/:id',
    data: { kind: 'vendor' },
    loadComponent: () =>
      import('./master-form/master-form.component').then((m) => m.MasterFormComponent),
  },
];
